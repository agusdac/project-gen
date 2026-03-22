import {
  cancel,
  intro,
  isCancel,
  note,
  outro,
  select,
  spinner,
} from '@clack/prompts'
import { existsSync, readFileSync } from 'fs'
import { join, resolve } from 'pathe'
import pc from 'picocolors'
import { addDeps } from '../utils/deps.js'
import { requireBunForPackageOperations } from '../utils/bun-preflight.js'
import { getModule, getOptionalModules } from '../modules/registry.js'
import type { ProjectContext } from '../modules/types.js'

/**
 * Detects whether `dir` looks like a Nuxt project by checking for nuxt.config.ts
 * and a package.json that references nuxt.
 */
export function detectNuxtProject(dir: string): { name: string } | null {
  const configPath = join(dir, 'nuxt.config.ts')
  const pkgPath = join(dir, 'package.json')

  if (!existsSync(configPath)) return null
  if (!existsSync(pkgPath)) return null

  try {
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8')) as { name?: string }
    return { name: pkg.name ?? 'unknown' }
  } catch {
    return null
  }
}

/**
 * Checks whether a module is likely already installed in the given directory.
 *
 * Two detection strategies are used, in order:
 *
 * 1. **File markers** — most modules drop a distinctive file (e.g. `drizzle.config.ts`,
 *    `server/utils/auth.ts`). If any of those files exist the module is considered installed.
 *
 * 2. **nuxt.config.ts content** — modules that only modify `nuxt.config.ts` without
 *    creating their own files (redis, nuxt-ui) are detected by searching the config file
 *    for a characteristic string (e.g. `'ioredis'`, `'@nuxt/ui'`).
 *
 * This heuristic is intentionally loose: false-negatives are safe (the user sees a
 * harmless "files will be overwritten" warning), false-positives block the add flow.
 */
export function isModuleLikelyInstalled(moduleId: string, dir: string): boolean {
  const markers: Record<string, string[]> = {
    drizzle: ['drizzle.config.ts', 'server/db/client.ts'],
    auth: ['server/utils/auth.ts'],
    r2: ['server/utils/r2.ts'],
    docker: ['Dockerfile', 'docker-compose.yml', 'docker-compose.dev.yml'],
    i18n: ['i18n/i18n.config.ts', 'i18n/lang'],
    resend: ['server/utils/email.ts'],
    sentry: ['sentry.client.config.ts'],
    'password-reset': ['server/db/schema/password-reset-tokens.ts'],
    'rate-limit': ['server/middleware/rate-limit.ts'],
    lemonsqueezy: ['server/utils/lemonsqueezy.ts'],
    cron: ['server/tasks/cleanup.ts'],
    stripe: ['server/utils/stripe.ts'],
  }

  // Modules that leave no dedicated file — fall back to nuxt.config.ts content scan
  const configMarkers: Record<string, string> = {
    redis: 'REDIS_HOST',
    'nuxt-ui': '@nuxt/ui',
    'nuxt-image': '@nuxt/image',
    seo: '@nuxtjs/seo',
    pwa: '@vite-pwa/nuxt',
  }

  const files = markers[moduleId] ?? []
  if (files.some((f) => existsSync(join(dir, f)))) return true

  const configKey = configMarkers[moduleId]
  if (configKey) {
    const configPath = join(dir, 'nuxt.config.ts')
    if (existsSync(configPath)) {
      try {
        return readFileSync(configPath, 'utf-8').includes(configKey)
      } catch { /* ignore */ }
    }
  }

  // Layout modules: detected by marker comment in their main file
  const layoutMarkers: Record<string, { file: string; marker: string }> = {
    'layout-landing': { file: 'app/pages/index.vue', marker: 'project-gen:layout-landing' },
    'layout-auth': { file: 'app/pages/login.vue', marker: 'project-gen:layout-auth' },
    'layout-dashboard': { file: 'app/layouts/dashboard.vue', marker: 'project-gen:layout-dashboard' },
  }
  const layoutMarker = layoutMarkers[moduleId]
  if (layoutMarker) {
    const path = join(dir, layoutMarker.file)
    if (existsSync(path)) {
      try {
        return readFileSync(path, 'utf-8').includes(layoutMarker.marker)
      } catch { /* ignore */ }
    }
  }

  return false
}

export async function runAdd(moduleIdArg?: string): Promise<void> {
  const cwd = resolve(process.cwd())

  intro(pc.bgCyan(pc.black(' project-gen add ')))

  // ── 1. Detect Nuxt project ────────────────────────────────────────────────
  const project = detectNuxtProject(cwd)

  if (!project) {
    cancel(
      'No Nuxt project found in the current directory.\n' +
      'Run this command from the root of a Nuxt project.',
    )
    process.exit(1)
  }

  // ── 2. Determine which module to add ─────────────────────────────────────
  let moduleId: string

  if (moduleIdArg) {
    moduleId = moduleIdArg
  } else {
    const optional = getOptionalModules()
    const answer = await select({
      message: 'Which module do you want to add?',
      options: optional.map((m) => {
        const installed = isModuleLikelyInstalled(m.id, cwd)
        return {
          value: m.id,
          label: m.name,
          hint: installed ? `(already installed) ${m.description}` : m.description,
        }
      }),
    })
    if (isCancel(answer)) { cancel('Cancelled.'); process.exit(0) }
    moduleId = answer as string
  }

  const mod = getModule(moduleId)
  if (!mod) {
    cancel(`Unknown module: ${pc.yellow(moduleId)}`)
    process.exit(1)
  }

  // ── 3. Already installed? ─────────────────────────────────────────────────
  if (isModuleLikelyInstalled(moduleId, cwd)) {
    note(
      `Module ${pc.yellow(mod.name)} appears to already be installed.\n` +
      'Files will be overwritten.',
      'Warning',
    )
  }

  // ── 4. Check required dependencies ───────────────────────────────────────
  if (mod.requires && mod.requires.length > 0) {
    const missing = mod.requires.filter((dep) => !isModuleLikelyInstalled(dep, cwd))
    if (missing.length > 0) {
      const list = missing.map((dep) => `  project-gen add ${dep}`).join('\n')
      cancel(
        `Module ${pc.yellow(mod.name)} requires: ${missing.join(', ')}.\n` +
        `Add them first:\n${list}`,
      )
      process.exit(1)
    }
  }

  // ── 5. Per-module config prompts ──────────────────────────────────────────
  // Read project name from package.json
  let projectName = project.name
  try {
    const pkg = JSON.parse(readFileSync(join(cwd, 'package.json'), 'utf-8')) as { name?: string }
    if (pkg.name) projectName = pkg.name
  } catch { /* ignore */ }

  const variables: Record<string, string> = {
    projectName,
    year: String(new Date().getFullYear()),
    dbName: projectName.toLowerCase().replace(/[^a-z0-9]/g, '_'),
    defaultLocale: 'en',
    locales: 'en,es',
  }

  // Detect which other modules are already present so conditionals work
  const optionalModules = getOptionalModules()
  const alreadyInstalled = optionalModules
    .filter((m) => isModuleLikelyInstalled(m.id, cwd))
    .map((m) => m.id)

  const ctx: ProjectContext = {
    name: projectName,
    targetDir: cwd,
    selectedModules: [...alreadyInstalled, moduleId],
    variables,
  }

  if (mod.promptConfig) {
    await mod.promptConfig(ctx)
  }

  // ── 6. Pre-flight packages note ───────────────────────────────────────────
  const allDeps = [...(mod.deps ?? [])]
  const allDevDeps = [...(mod.devDeps ?? [])]

  if (allDeps.length > 0 || allDevDeps.length > 0) {
    const lines: string[] = []
    if (allDeps.length > 0) lines.push(`Dependencies:     ${allDeps.join(', ')}`)
    if (allDevDeps.length > 0) lines.push(`Dev dependencies: ${allDevDeps.join(', ')}`)
    note(lines.join('\n'), 'Packages to install')
  }

  // ── 7. Apply ─────────────────────────────────────────────────────────────
  const s = spinner()
  s.start(`Adding ${mod.name}...`)

  try {
    await mod.apply(ctx)
  } catch (err) {
    s.stop(pc.red(`Failed: ${String(err)}`))
    throw err
  }

  // Install new deps
  if (allDeps.length > 0 || allDevDeps.length > 0) {
    requireBunForPackageOperations()
    s.message('Installing packages...')
    try {
      if (allDeps.length > 0) addDeps(cwd, allDeps)
      if (allDevDeps.length > 0) addDeps(cwd, allDevDeps, true)
    } catch (e) {
      const msg = e instanceof Error ? e.message : String(e)
      s.stop(pc.yellow('Package install failed'))
      note(
        `Run manually in the project root:\n${allDeps.length > 0 ? `  bun add ${allDeps.join(' ')}\n` : ''}${allDevDeps.length > 0 ? `  bun add -d ${allDevDeps.join(' ')}\n` : ''}\n${pc.dim(`(${msg})`)}`,
        'Action required',
      )
      outro(pc.yellow(`${mod.name} was added, but dependencies need to be installed.`))
      return
    }
  }

  s.stop(pc.green('Done!'))

  note(
    [
      `Module ${pc.cyan(mod.name)} has been added to your project.`,
      '',
      mod.nextSteps ?? 'Check the new files and update your .env as needed.',
    ].join('\n'),
    'Next steps',
  )

  outro(pc.green(`${mod.name} added successfully!`))
}
