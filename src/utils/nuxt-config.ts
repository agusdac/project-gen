import { existsSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import pc from 'picocolors'

/**
 * A lightweight, regex-free helper that appends or merges blocks into an
 * existing nuxt.config.ts.  Rather than parsing TypeScript AST (which would
 * require a heavy dependency), we work with two well-defined insertion points
 * that the base template always includes:
 *
 *   // GEN_MODULES_PLACEHOLDER   ← module name strings go here
 *   // GEN_CONFIG_PLACEHOLDER    ← top-level config keys go here
 *
 * Each module calls `injectNuxtModule` / `injectNuxtConfig` as needed.
 * When placeholders are missing, a regex fallback is attempted; if that fails,
 * a warning is shown instead of failing silently.
 */

const MODULES_PLACEHOLDER = '// GEN_MODULES_PLACEHOLDER'
const CONFIG_PLACEHOLDER = '// GEN_CONFIG_PLACEHOLDER'

const PLACEHOLDER_DOCS =
  'https://github.com/agusdac/project-gen/blob/main/docs/nuxt-config.md#adding-modules-to-non-project-gen-projects'

function warnConfigMissing(configPath: string, action: string): void {
  console.warn(
    pc.yellow('Warning:') +
      ` ${action} — nuxt.config.ts not found at ${configPath}`,
  )
}

function escapeRegex(str: string): string {
  return str.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
}

function safeRead(path: string): string | null {
  try {
    return readFileSync(path, 'utf-8')
  } catch (err) {
    console.warn(
      pc.yellow('Warning:') +
        ` Could not read ${path}: ${err instanceof Error ? err.message : String(err)}`,
    )
    return null
  }
}

function safeWrite(path: string, content: string): boolean {
  try {
    writeFileSync(path, content, 'utf-8')
    return true
  } catch (err) {
    console.warn(
      pc.yellow('Warning:') +
        ` Could not write ${path}: ${err instanceof Error ? err.message : String(err)}`,
    )
    return false
  }
}

/**
 * Find the position of the matching closing bracket for an opening `[` or `{` at startIndex.
 * Returns -1 if not found.
 */
function findMatchingBracket(src: string, startIndex: number, open: '[' | '{'): number {
  const close = open === '[' ? ']' : '}'
  let depth = 1
  for (let i = startIndex + 1; i < src.length; i++) {
    const c = src[i]
    if (c === open) depth++
    else if (c === close) {
      depth--
      if (depth === 0) return i
    }
  }
  return -1
}

function tryFallbackInjectModule(src: string, moduleName: string): string | null {
  const modulesMatch = src.match(/modules:\s*\[/)
  if (!modulesMatch || modulesMatch.index === undefined) return null

  const openBracketIdx = modulesMatch.index + modulesMatch[0].length - 1
  const closeBracketIdx = findMatchingBracket(src, openBracketIdx, '[')
  if (closeBracketIdx === -1) return null

  const arrayContent = src.slice(openBracketIdx + 1, closeBracketIdx).trimEnd()
  const isEmpty = arrayContent.length === 0
  const hasTrailingComma = /,\s*$/.test(arrayContent)
  const prefix = isEmpty ? '' : hasTrailingComma ? '' : ', '
  const insertion = `${prefix}'${moduleName}'`
  const before = src.slice(0, closeBracketIdx)
  const after = src.slice(closeBracketIdx)
  return before + insertion + after
}

function tryFallbackInjectConfig(src: string, block: string): string | null {
  const defineMatch = src.match(/defineNuxtConfig\s*\(\s*\{/)
  if (!defineMatch || defineMatch.index === undefined) return null

  const openBraceIdx = src.indexOf('{', defineMatch.index)
  const closeBraceIdx = findMatchingBracket(src, openBraceIdx, '{')
  if (closeBraceIdx === -1) return null

  const indented = block
    .trim()
    .split('\n')
    .map((l) => `  ${l}`)
    .join('\n')
  const insertion = `,\n${indented}\n`
  const before = src.slice(0, closeBraceIdx)
  const after = src.slice(closeBraceIdx)
  return before + insertion + after
}

/**
 * Detect indentation used for the first property inside an existing nitro `{ ... }` body.
 */
function detectNitroBodyIndent(src: string, openBraceIdx: number, closeBraceIdx: number): string {
  const body = src.slice(openBraceIdx + 1, closeBraceIdx)
  for (const line of body.split('\n')) {
    const m = line.match(/^(\s+)\S/)
    if (m) return m[1]
  }
  return '    '
}

/**
 * Re-indent a block's inner lines to sit under `baseIndent` while preserving relative nesting.
 */
function reindentPreservingStructure(blockInner: string, baseIndent: string): string {
  const lines = blockInner.split('\n')
  const leads: number[] = []
  for (const line of lines) {
    const t = line.trimEnd()
    if (!t.trim()) continue
    const m = t.match(/^(\s*)\S/)
    leads.push(m ? m[1].length : 0)
  }
  if (leads.length === 0) return ''
  const minLead = Math.min(...leads)

  const out: string[] = []
  for (const line of lines) {
    const t = line.trimEnd()
    if (!t.trim()) continue
    const m = t.match(/^(\s*)(.*)$/)
    if (!m) continue
    const lead = m[1].length
    const rest = m[2]
    const extra = Math.max(0, lead - minLead)
    out.push(`${baseIndent}${' '.repeat(extra)}${rest}`)
  }
  return out.join('\n')
}

/**
 * Try to merge a nitro block into an existing nitro config.
 * Returns new source string or null if merge fails.
 */
function tryMergeNitroConfig(src: string, block: string): string | null {
  const nitroMatch = src.match(/\bnitro\s*:\s*\{/)
  if (!nitroMatch || nitroMatch.index === undefined) return null

  const openBraceIdx = src.indexOf('{', nitroMatch.index)
  const closeBraceIdx = findMatchingBracket(src, openBraceIdx, '{')
  if (closeBraceIdx === -1) return null

  const blockOpenBrace = block.indexOf('{')
  if (blockOpenBrace === -1) return null
  const blockCloseBrace = findMatchingBracket(block, blockOpenBrace, '{')
  if (blockCloseBrace === -1) return null

  // Do not use .trim() — it strips leading spaces from the first line and breaks relative indent.
  const blockInner = block
    .slice(blockOpenBrace + 1, blockCloseBrace)
    .replace(/^\n+/, '')
    .trimEnd()
  if (!blockInner.trim()) return null

  const baseIndent = detectNitroBodyIndent(src, openBraceIdx, closeBraceIdx)
  const innerContent = reindentPreservingStructure(blockInner, baseIndent)
  if (!innerContent) return null

  const before = src.slice(0, closeBraceIdx)
  const trimmedBefore = before.trimEnd()
  // Avoid `    ,` orphan lines: the last property inside nitro usually ends with `},` or `,`.
  const needsComma =
    trimmedBefore.length > 0 &&
    !trimmedBefore.endsWith(',') &&
    !trimmedBefore.endsWith('{') &&
    !trimmedBefore.endsWith('[')

  const insertion = `${needsComma ? ',' : ''}\n${innerContent}\n`
  const after = src.slice(closeBraceIdx)
  return before + insertion + after
}

export function injectNuxtModule(configPath: string, moduleName: string): void {
  if (!existsSync(configPath)) {
    warnConfigMissing(configPath, `Could not add module ${moduleName}`)
    return
  }

  const src = safeRead(configPath)
  if (src === null) return

  if (src.includes(`'${moduleName}'`) || src.includes(`"${moduleName}"`)) return

  if (src.includes(MODULES_PLACEHOLDER)) {
    const newSrc = src.replace(
      MODULES_PLACEHOLDER,
      `'${moduleName}',\n    ${MODULES_PLACEHOLDER}`,
    )
    safeWrite(configPath, newSrc)
    return
  }

  const fallbackSrc = tryFallbackInjectModule(src, moduleName)
  if (fallbackSrc) {
    safeWrite(configPath, fallbackSrc)
    return
  }

  console.warn(
    pc.yellow('Warning:') +
      ` Could not add module ${pc.cyan(moduleName)} to nuxt.config.ts.\n` +
      `  Add ${pc.cyan(MODULES_PLACEHOLDER)} in your modules array, or add the module manually.\n` +
      `  See: ${PLACEHOLDER_DOCS}`,
  )
}

export function injectNuxtConfig(configPath: string, block: string): void {
  if (!existsSync(configPath)) {
    warnConfigMissing(
      configPath,
      `Could not add config block (${block.trim().split(':')[0]?.trim() ?? 'unknown'})`,
    )
    return
  }

  const src = safeRead(configPath)
  if (src === null) return

  const key = block.trim().split(':')[0].trim()
  const escapedKey = escapeRegex(key)
  if (new RegExp(`^\\s*${escapedKey}\\s*:`, 'm').test(src)) {
    if (key === 'nitro') {
      const mergedSrc = tryMergeNitroConfig(src, block)
      if (mergedSrc) {
        safeWrite(configPath, mergedSrc)
      }
    }
    return
  }

  const indented = block
    .trim()
    .split('\n')
    .map((l) => `  ${l}`)
    .join('\n')

  if (src.includes(CONFIG_PLACEHOLDER)) {
    const newSrc = src.replace(CONFIG_PLACEHOLDER, `${CONFIG_PLACEHOLDER}\n${indented}`)
    safeWrite(configPath, newSrc)
    return
  }

  const fallbackSrc = tryFallbackInjectConfig(src, block)
  if (fallbackSrc) {
    safeWrite(configPath, fallbackSrc)
    return
  }

  console.warn(
    pc.yellow('Warning:') +
      ` Could not add ${pc.cyan(key)} config to nuxt.config.ts.\n` +
      `  Add ${pc.cyan(CONFIG_PLACEHOLDER)} in your config object, or add the block manually.\n` +
      `  See: ${PLACEHOLDER_DOCS}`,
  )
}

/**
 * Removes a module from the modules array in nuxt.config.ts.
 * Removes lines containing 'moduleName' or "moduleName" (with optional trailing comma).
 * @returns true if the module was found and removed, false otherwise.
 */
export function removeNuxtModule(configPath: string, moduleName: string): boolean {
  if (!existsSync(configPath)) return false

  const src = safeRead(configPath)
  if (src === null) return false

  const escaped = moduleName.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')
  const re = new RegExp(`\\s*['"]${escaped}['"],?\\n?`, 'g')
  const newSrc = src.replace(re, '')
  if (newSrc === src) return false

  return safeWrite(configPath, newSrc)
}

/**
 * Check if an env key already exists in the content (as a line starting with KEY=).
 */
function envKeyExists(content: string, key: string): boolean {
  const escaped = escapeRegex(key)
  return new RegExp(`(^|\\n)\\s*${escaped}\\s*=`, 'm').test(content)
}

/**
 * Appends lines to a .env.example file in the project root.
 * Creates the file if it does not exist.
 * Uses KEY= style matching to avoid false positives from comments.
 */
export function appendEnvExample(projectDir: string, lines: string[]): void {
  const filePath = join(projectDir, '.env.example')
  let existing: string
  try {
    existing = existsSync(filePath) ? readFileSync(filePath, 'utf-8') : ''
  } catch (err) {
    console.warn(
      pc.yellow('Warning:') +
        ` Could not read .env.example: ${err instanceof Error ? err.message : String(err)}`,
    )
    return
  }

  const toAdd = lines.filter((l) => {
    const eqIdx = l.indexOf('=')
    const key = eqIdx >= 0 ? l.slice(0, eqIdx).trim() : l.trim()
    return key.length > 0 && !envKeyExists(existing, key)
  })
  if (toAdd.length === 0) return

  const newContent = existing + (existing.endsWith('\n') ? '' : '\n') + toAdd.join('\n') + '\n'
  try {
    writeFileSync(filePath, newContent, 'utf-8')
  } catch (err) {
    console.warn(
      pc.yellow('Warning:') +
        ` Could not write .env.example: ${err instanceof Error ? err.message : String(err)}`,
    )
  }
}
