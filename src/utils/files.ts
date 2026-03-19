import { existsSync, mkdirSync, readdirSync, readFileSync, statSync, writeFileSync } from 'fs'
import { join, dirname } from 'pathe'
import { renderTemplate } from './template.js'

/**
 * Recursively copies every file from `src` into `dest`, running each file's
 * content through the template engine.
 *
 * Files named `*.tmpl` have that suffix stripped in the output so the
 * template directory can safely contain e.g. `.gitignore.tmpl` without
 * accidentally being picked up by git itself.
 */
export function copyTemplateDir(
  src: string,
  dest: string,
  variables: Record<string, string>,
): void {
  if (!existsSync(src)) return

  for (const entry of readdirSync(src)) {
    const srcPath = join(src, entry)
    const stat = statSync(srcPath)

    if (stat.isDirectory()) {
      copyTemplateDir(srcPath, join(dest, entry), variables)
    } else {
      const destName = entry.endsWith('.tmpl') ? entry.slice(0, -5) : entry
      const destPath = join(dest, destName)
      ensureDir(dirname(destPath))

      const raw = readFileSync(srcPath, 'utf-8')
      const rendered = renderTemplate(raw, variables)
      writeFileSync(destPath, rendered, 'utf-8')
    }
  }
}

/**
 * Writes `content` to `filePath`, creating parent directories as needed.
 * If the file already exists it is overwritten.
 */
export function writeFile(filePath: string, content: string): void {
  ensureDir(dirname(filePath))
  writeFileSync(filePath, content, 'utf-8')
}

/**
 * Reads a file and returns its content, or `null` if the file does not exist.
 */
export function readFile(filePath: string): string | null {
  if (!existsSync(filePath)) return null
  return readFileSync(filePath, 'utf-8')
}

export function ensureDir(dir: string): void {
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
}

/**
 * Copies .env.example to .env in the given directory.
 * Does nothing if .env.example does not exist or .env already exists.
 * Returns true if the copy was performed.
 */
export function copyEnvExample(projectDir: string): boolean {
  const examplePath = join(projectDir, '.env.example')
  const envPath = join(projectDir, '.env')
  if (!existsSync(examplePath) || existsSync(envPath)) return false
  const content = readFileSync(examplePath, 'utf-8')
  writeFileSync(envPath, content, 'utf-8')
  return true
}

/**
 * Returns the absolute path to a template directory bundled with gen-cli.
 * Works whether running from source (`bun src/index.ts`) or as a compiled
 * binary, since templates live alongside the source.
 */
export function getTemplatesRoot(): string {
  // import.meta.dir is available in Bun; fall back to __dirname for Node compat.
  const meta = import.meta as unknown as { dir?: string }
  const base =
    typeof meta.dir === 'string'
      ? meta.dir
      : dirname(new URL(import.meta.url).pathname)

  // Walk up from src/utils → src → project root, then into templates/
  return join(base, '..', '..', 'templates')
}
