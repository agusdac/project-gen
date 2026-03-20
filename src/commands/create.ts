import {
  cancel,
  confirm,
  intro,
  isCancel,
  multiselect,
  note,
  outro,
  spinner,
  text,
} from '@clack/prompts'
import { existsSync, readdirSync } from 'fs'
import { basename, join, resolve } from 'pathe'
import pc from 'picocolors'
import { requireBunForPackageOperations } from '../utils/bun-preflight.js'
import { initGit, installDeps, mergeDepsIntoPackageJson } from '../utils/deps.js'
import { copyEnvExample, ensureDir } from '../utils/files.js'
import { version as cliVersion } from '../../package.json'
import { layoutAuthModule } from '../modules/layout-auth/index.js'
import { layoutDashboardModule } from '../modules/layout-dashboard/index.js'
import { layoutLandingModule } from '../modules/layout-landing/index.js'
import {
  getModule,
  getOptionalModules,
  resolveModules,
  stripLayoutOnlyFromModuleSelection,
} from '../modules/registry.js'
import { getPreset } from '../utils/presets.js'
import type { ProjectContext } from '../modules/types.js'

interface CreateOptions {
  /** Skip all interactive prompts and use built-in defaults. Requires a project name argument. */
  yes?: boolean
  /**
   * Comma-separated list of optional module IDs to pre-select (e.g. `'drizzle,auth,docker'`).
   * Only meaningful when `yes` is also true; otherwise the multiselect prompt is shown normally.
   */
  modules?: string
  /** Use a saved preset — skips module multiselect and uses preset modules instead */
  preset?: string
  /** Initialize git repo with initial commit. Default: true in interactive, false in --yes unless passed */
  git?: boolean
  /** Copy .env.example to .env. Default: true. Use --no-env to skip. */
  env?: boolean
  /** Comma-separated layouts to apply: landing, auth (requires auth), dashboard */
  layout?: string
}

export async function runCreate(projectNameArg?: string, opts: CreateOptions = {}): Promise<void> {
  /**
   * Non-interactive mode: all prompts are bypassed, defaults are used for per-module
   * config (dbName derived from project name, locale defaults to 'en'/'en,es').
   * The directory-exists and confirmation prompts are also skipped.
   */
  const nonInteractive = opts.yes === true
  intro(pc.bgCyan(pc.black(' project-gen ')))
  requireBunForPackageOperations()

  // ── 1. Project name ──────────────────────────────────────────────────────
  let projectName: string
  let targetDir: string
  const usingCurrentDir = projectNameArg === '.'

  if (usingCurrentDir) {
    const rawName = basename(process.cwd())
    const slugged = rawName.toLowerCase().replace(/[^a-z0-9-_]/g, '-').replace(/-+/g, '-').replace(/^-|-$/g, '')
    if (slugged !== rawName) {
      note(
        `Folder name ${pc.yellow(rawName)} contains invalid characters.\nUsing ${pc.cyan(slugged)} as the project name.`,
        'Name sanitized',
      )
    }
    projectName = slugged || 'my-nuxt-app'
    targetDir = process.cwd()
  } else if (projectNameArg) {
    if (!/^[a-z0-9-_]+$/.test(projectNameArg)) {
      cancel(`Invalid project name "${projectNameArg}". Use only lowercase letters, numbers, hyphens and underscores.`)
      process.exit(1)
    }
    projectName = projectNameArg
    targetDir = resolve(process.cwd(), projectName)
  } else if (nonInteractive) {
    cancel('A project name is required when using --yes. Usage: project-gen create <name> --yes')
    process.exit(1)
  } else {
    const answer = await text({
      message: 'Project name?',
      placeholder: 'my-nuxt-app',
      validate(v) {
        if (!v) return 'Project name is required'
        if (!/^[a-z0-9-_]+$/.test(v)) return 'Only lowercase letters, numbers, hyphens and underscores'
      },
    })
    if (isCancel(answer)) { cancel('Cancelled.'); process.exit(0) }
    projectName = answer as string
    targetDir = resolve(process.cwd(), projectName)
  }

  if (!usingCurrentDir && existsSync(targetDir) && !nonInteractive) {
    const overwrite = await confirm({
      message: `Directory ${pc.yellow(projectName)} already exists. Continue anyway?`,
    })
    if (isCancel(overwrite) || !overwrite) { cancel('Cancelled.'); process.exit(0) }
  }

  // When scaffolding into current dir, warn if it looks like an existing project
  if (usingCurrentDir && !nonInteractive) {
    const hasProject =
      existsSync(join(targetDir, 'package.json')) || existsSync(join(targetDir, 'nuxt.config.ts'))
    if (hasProject) {
      const overwrite = await confirm({
        message: 'This directory already contains a project (package.json or nuxt.config.ts). Overwrite?',
      })
      if (isCancel(overwrite) || !overwrite) { cancel('Cancelled.'); process.exit(0) }
    }
  }

  // ── 2. Optional modules ──────────────────────────────────────────────────
  const optional = getOptionalModules()
  const knownIds = new Set(optional.map((m) => m.id))
  let selectedIds: string[]

  if (opts.preset) {
    const presetModules = getPreset(opts.preset)
    if (!presetModules) {
      cancel(`Preset ${pc.yellow(opts.preset)} not found. Run ${pc.cyan('project-gen preset list')} to see saved presets.`)
      process.exit(1)
    }
    selectedIds = presetModules.filter((id) => knownIds.has(id))
    const unknown = presetModules.filter((id) => !knownIds.has(id))
    if (unknown.length > 0) {
      note(
        `Preset "${opts.preset}" contains unknown module IDs (ignored): ${unknown.join(', ')}`,
        'Warning',
      )
    }
    if (!nonInteractive) {
      note(`Using preset ${pc.cyan(opts.preset)}: ${selectedIds.join(', ') || '(none)'}`, 'Preset')
    }
  } else if (nonInteractive) {
    // --modules flag takes precedence; --yes alone means no optional modules
    selectedIds = opts.modules
      ? opts.modules.split(',').map((s) => s.trim()).filter(Boolean)
      : []
    // Warn about unknown module IDs (typos in --modules)
    const unknown = selectedIds.filter((id) => !knownIds.has(id))
    if (unknown.length > 0) {
      note(
        `Unknown module IDs (ignored): ${unknown.join(', ')}. Run ${pc.cyan('project-gen list')} for valid options.`,
        'Warning',
      )
      selectedIds = selectedIds.filter((id) => knownIds.has(id))
    }
  } else {
    const createModules = optional.filter((m) => !m.layoutOnly)
    const selected = await multiselect({
      message: 'Select optional features:',
      options: createModules.map((m) => ({
        value: m.id,
        label: m.name,
        hint: m.description,
      })),
      required: false,
    })
    if (isCancel(selected)) { cancel('Cancelled.'); process.exit(0) }
    selectedIds = selected as string[]
  }

  const { ids: strippedModuleIds, stripped: strippedLayoutModules } =
    stripLayoutOnlyFromModuleSelection(selectedIds)
  selectedIds = strippedModuleIds
  if (strippedLayoutModules.length > 0) {
    note(
      `These IDs are layout bundles, not feature modules — they were removed from your selection:\n${strippedLayoutModules.map((id) => `  • ${id}`).join('\n')}\n` +
        `Use layout prompts (interactive) or ${pc.cyan('--layout landing,auth,dashboard')} instead.`,
      'Layouts vs modules',
    )
  }

  const invalidIds = selectedIds.filter((id) => !getModule(id))
  if (invalidIds.length > 0) {
    cancel(
      `Unknown module IDs: ${invalidIds.join(', ')}.\nRun ${pc.cyan('project-gen list')} for valid options.`,
    )
    process.exit(1)
  }

  // ── 2b. Layout selection (before resolving modules so we can add password-reset) ──
  let layouts: string[] = []
  if (opts.layout !== undefined && opts.layout !== '') {
    layouts = opts.layout.split(',').map((s) => s.trim()).filter(Boolean)
    const validLayout = new Set(['landing', 'auth', 'dashboard'])
    const bad = layouts.filter((l) => !validLayout.has(l))
    if (bad.length > 0) {
      note(
        `Unknown layout names (ignored): ${bad.join(', ')}. Valid: ${pc.cyan('landing')}, ${pc.cyan('auth')}, ${pc.cyan('dashboard')}.`,
        'Warning',
      )
      layouts = layouts.filter((l) => validLayout.has(l))
    }
  } else if (!nonInteractive) {
    const addLanding = await confirm({
      message: 'Add landing page (hero, features, CTA)?',
      initialValue: false,
    })
    if (isCancel(addLanding)) { cancel('Cancelled.'); process.exit(0) }
    if (addLanding) layouts.push('landing')

    const hasAuth = selectedIds.includes('auth')
    if (hasAuth) {
      const addAuthPages = await confirm({
        message: 'Add auth pages (login, register, forgot/reset-password, logout)?',
        initialValue: false,
      })
      if (isCancel(addAuthPages)) { cancel('Cancelled.'); process.exit(0) }
      if (addAuthPages) layouts.push('auth')
    }

    const addDashboard = await confirm({
      message: 'Add dashboard layout (sidebar, header, placeholder)?',
      initialValue: false,
    })
    if (isCancel(addDashboard)) { cancel('Cancelled.'); process.exit(0) }
    if (addDashboard) layouts.push('dashboard')
  }

  if (layouts.includes('auth') && !selectedIds.includes('auth')) {
    cancel(
      `The ${pc.cyan('auth')} layout requires the ${pc.cyan('auth')} module.\n` +
        `Include ${pc.cyan('auth')} in ${pc.cyan('--modules')} / your preset, or omit ${pc.cyan('auth')} from ${pc.cyan('--layout')}.`,
    )
    process.exit(1)
  }

  if (
    layouts.includes('auth') &&
    selectedIds.includes('auth') &&
    !selectedIds.includes('password-reset')
  ) {
    selectedIds.push('password-reset')
    note(
      `Forgot/reset password pages need the ${pc.cyan('password-reset')} and ${pc.cyan('resend')} modules.\n` +
        `They were added automatically. Set ${pc.cyan('RESEND_API_KEY')}, ${pc.cyan('EMAIL_FROM')}, and ${pc.cyan('NUXT_PUBLIC_APP_URL')} in .env after create.`,
      'Password reset email',
    )
  }

  const modulesPreResolve = [...selectedIds]
  const modules = resolveModules(selectedIds)
  const autoadded = modules
    .filter((m) => !m.alwaysIncluded && !modulesPreResolve.includes(m.id))
    .map((m) => m.name)

  if (autoadded.length > 0) {
    note(
      `Auto-included because of dependencies:\n${autoadded.map((n) => `  • ${n}`).join('\n')}`,
      'Dependencies',
    )
  }

  // ── 3. Per-module config prompts ─────────────────────────────────────────
  const variables: Record<string, string> = {
    projectName,
    projectGenVersion: cliVersion,
    year: String(new Date().getFullYear()),
    // defaults used in non-interactive mode
    dbName: projectName.toLowerCase().replace(/[^a-z0-9]/g, '_'),
    defaultLocale: 'en',
    locales: 'en,es',
    layout: layouts.length > 0 ? layouts.join(',') : 'default',
    hasLandingLayout: layouts.includes('landing') ? 'true' : '',
    dashboardNavHome:
      layouts.includes('landing') && layouts.includes('dashboard') ? '/dashboard' : '/',
    layoutAuthSelected: layouts.includes('auth') ? '1' : '0',
  }

  const ctx: ProjectContext = {
    name: projectName,
    targetDir,
    selectedModules: modules.map((m) => m.id),
    variables,
  }

  if (!nonInteractive) {
    for (const mod of modules) {
      if (mod.promptConfig) {
        await mod.promptConfig(ctx)
      }
    }
  }

  // ── 4. Git and env preferences ───────────────────────────────────────────
  let doGit: boolean
  if (opts.git !== undefined) {
    doGit = opts.git
  } else if (nonInteractive) {
    doGit = false // --yes: no git unless --git is passed
  } else {
    const gitAnswer = await confirm({
      message: 'Initialize git repository with initial commit?',
      initialValue: true,
    })
    if (isCancel(gitAnswer)) { cancel('Cancelled.'); process.exit(0) }
    doGit = gitAnswer as boolean
  }

  const doEnv = opts.env !== false // default true; --no-env sets false

  if (nonInteractive) {
    if (!usingCurrentDir) {
      if (existsSync(targetDir)) {
        try {
          if (readdirSync(targetDir).length > 0) {
            cancel(
              `Directory ${pc.yellow(targetDir)} already exists and is not empty.\n` +
                `Delete it, choose another name, or run without ${pc.cyan('--yes')} to confirm overwriting.`,
            )
            process.exit(1)
          }
        } catch {
          cancel(`Cannot read directory ${pc.yellow(targetDir)}.`)
          process.exit(1)
        }
      }
    } else if (
      existsSync(join(targetDir, 'package.json')) ||
      existsSync(join(targetDir, 'nuxt.config.ts'))
    ) {
      cancel(
        `This folder already looks like a Nuxt project (${pc.cyan('package.json')} or ${pc.cyan('nuxt.config.ts')} is present).\n` +
          `Run without ${pc.cyan('--yes')} to confirm overwriting, or scaffold in an empty directory.`,
      )
      process.exit(1)
    }
  }

  // ── 5. Confirm ───────────────────────────────────────────────────────────
  if (!nonInteractive) {
    const proceed = await confirm({
      message: `Create project at ${pc.cyan(targetDir)}?`,
    })
    if (isCancel(proceed) || !proceed) { cancel('Cancelled.'); process.exit(0) }
  }

  // ── 6. Scaffold ───────────────────────────────────────────────────────────
  ensureDir(targetDir)

  const s = spinner()
  s.start('Scaffolding project...')

  for (const mod of modules) {
    s.message(`Applying ${mod.name}...`)
    try {
      await mod.apply(ctx)
    } catch (err) {
      s.stop(pc.red(`Failed while applying module: ${mod.name}`))
      throw err
    }
  }

  // Apply layouts in order: auth → landing → dashboard (dashboard may hoist home to / or keep /dashboard)
  const layoutModules = {
    auth: layoutAuthModule,
    landing: layoutLandingModule,
    dashboard: layoutDashboardModule,
  } as const
  const layoutOrder = ['auth', 'landing', 'dashboard'] as const
  for (const layout of layoutOrder) {
    if (layouts.includes(layout)) {
      s.message(`Applying ${layout} layout...`)
      try {
        await layoutModules[layout].apply(ctx)
      } catch (err) {
        s.stop(pc.red(`Failed while applying layout: ${layout}`))
        throw err
      }
    }
  }

  s.message('Installing dependencies...')

  let installOk = true
  let installError: string | null = null
  try {
    const allDeps = [...new Set(modules.flatMap((m) => m.deps ?? []))]
    const allDevDeps = [
      ...new Set([...modules.flatMap((m) => m.devDeps ?? []), '@types/node', 'bun-types']),
    ]
    mergeDepsIntoPackageJson(targetDir, allDeps, allDevDeps)
    installDeps(targetDir)
  } catch (e) {
    installOk = false
    installError = e instanceof Error ? e.message : String(e)
  }

  if (!installOk) {
    note(
      [
        `${pc.yellow('bun install')} did not finish successfully.`,
        '',
        'Install manually after fixing the issue above:',
        usingCurrentDir ? '  bun install' : `  cd ${projectName}\n  bun install`,
        installError ? `\n${pc.dim(`(${installError})`)}` : '',
      ].join('\n'),
      'Action required',
    )
  }

  // Git init and initial commit
  if (doGit) {
    s.message('Initializing git...')
    const gitOk = initGit(targetDir)
    if (!gitOk) {
      note(
        `Git could not create the initial commit (is ${pc.cyan('git')} installed? Is ${pc.cyan('user.name')} / ${pc.cyan('user.email')} set?).\n` +
          'Run from the project folder:\n  git init && git add . && git commit -m "Initial commit"',
        'Git',
      )
    }
  }

  // Copy .env.example to .env
  let envCopied = false
  if (doEnv) {
    envCopied = copyEnvExample(targetDir)
  }

  if (installOk) {
    s.stop(pc.green('Done!'))
  } else {
    s.stop(pc.yellow('Scaffold finished with warnings'))
  }

  // ── 7. Summary ───────────────────────────────────────────────────────────
  const moduleList = modules
    .filter((m) => !m.alwaysIncluded)
    .map((m) => `  • ${m.name}`)
    .join('\n')

  const moduleNextSteps = modules
    .filter((m) => !m.alwaysIncluded && m.nextSteps)
    .map((m) => `${pc.bold(m.name)}:\n${m.nextSteps!.split('\n').map((l) => `  ${l}`).join('\n')}`)
    .join('\n\n')

  const nextSteps = [
    moduleList ? `Modules included:\n${moduleList}\n` : '',
    'Next steps:',
    usingCurrentDir ? '' : `  cd ${projectName}`,
    envCopied ? '' : '  cp .env.example .env',
    '  bun run dev',
    moduleNextSteps ? `\n${moduleNextSteps}` : '',
  ].filter(Boolean).join('\n')

  if (nonInteractive && layouts.length === 0) {
    note(
      `No layouts were applied (${pc.cyan('--yes')} default). Add pages with ${pc.cyan('project-gen add')} or pass e.g. ${pc.cyan('--layout landing,dashboard')}.`,
      'Tip',
    )
  }

  note(nextSteps, 'Done')

  outro(
    installOk
      ? pc.green('Your Nuxt 4 project is ready!')
      : pc.yellow('Project files are in place — fix install, then run bun run dev.'),
  )
}
