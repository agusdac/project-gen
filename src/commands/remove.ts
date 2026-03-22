import { cancel, confirm, intro, isCancel, note, outro, select, spinner } from '@clack/prompts'
import { existsSync, rmSync } from 'fs'
import { join, resolve } from 'pathe'
import pc from 'picocolors'
import { requireBunForPackageOperations } from '../utils/bun-preflight.js'
import { removeDeps } from '../utils/deps.js'
import { removeNuxtModule } from '../utils/nuxt-config.js'
import { getModule, getOptionalModules } from '../modules/registry.js'
import { detectNuxtProject, isModuleLikelyInstalled } from './add.js'

/**
 * Files to delete when removing a module. Paths are relative to project root.
 * Best-effort: custom edits may be lost.
 */
const MODULE_REMOVE_FILES: Record<string, string[]> = {
  drizzle: [
    'drizzle.config.ts',
    'server/db/client.ts',
    'server/db/migrate.ts',
    'server/db/schema/index.ts',
    'server/db/migrations',
  ],
  auth: [
    'server/utils/auth.ts',
    'server/middleware/auth.ts',
    'app/plugins/auth-session.ts',
    'app/composables/useAuth.ts',
    'app/composables/useAppToast.ts',
    'app/components/AuthToastHost.vue',
    'app/utils/fetch-error.ts',
    'app/stores/auth.ts',
    'server/api/auth',
  ],
  r2: ['server/utils/r2.ts', 'server/api/upload.post.ts', 'docs/r2.md'],
  docker: [
    'Dockerfile',
    'docker-compose.yml',
    'docker-compose.dev.yml',
    '.dockerignore',
    '.github/workflows/deploy.yml',
  ],
  i18n: ['i18n', 'app/composables/useTypedI18n.ts'],
  redis: [],
  'nuxt-ui': [],
  resend: ['server/utils/email.ts', 'server/api/contact.post.ts'],
  sentry: ['sentry.client.config.ts', 'sentry.server.config.ts', 'docs/sentry.md'],
  'password-reset': [
    'server/api/auth/forgot-password.post.ts',
    'server/api/auth/reset-password.post.ts',
    'server/db/schema/password-reset-tokens.ts',
  ],
  'nuxt-image': [],
  'rate-limit': ['server/middleware/rate-limit.ts'],
  seo: ['docs/seo.md'],
  pwa: ['docs/pwa.md'],
  lemonsqueezy: [
    'server/utils/lemonsqueezy.ts',
    'server/api/webhooks/lemonsqueezy.post.ts',
    'docs/lemonsqueezy.md',
  ],
  cron: ['server/tasks/cleanup.ts'],
  stripe: [
    'server/utils/stripe.ts',
    'server/api/webhooks/stripe.post.ts',
    'docs/stripe.md',
  ],
  'layout-landing': ['app/pages/index.vue', 'app/layouts/landing.vue'],
  'layout-auth': [
    'app/pages/login.vue',
    'app/pages/register.vue',
    'app/pages/forgot-password.vue',
    'app/pages/reset-password.vue',
    'app/pages/logout.vue',
    'app/layouts/auth.vue',
  ],
  'layout-dashboard': [
    'app/pages/dashboard/index.vue',
    'app/pages/settings.vue',
    'app/layouts/dashboard.vue',
  ],
}

/** Nuxt module names for config removal (module id -> nuxt package name) */
const NUXT_MODULE_NAMES: Record<string, string> = {
  i18n: '@nuxtjs/i18n',
  'nuxt-ui': '@nuxt/ui',
  'nuxt-image': '@nuxt/image',
  seo: '@nuxtjs/seo',
  pwa: '@vite-pwa/nuxt',
  sentry: '@sentry/nuxt/module',
}
// Note: cron does not inject a Nuxt module, only nitro config

export async function runRemove(moduleIdArg?: string): Promise<void> {
  const cwd = resolve(process.cwd())

  intro(pc.bgCyan(pc.black(' project-gen remove ')))

  const project = detectNuxtProject(cwd)
  if (!project) {
    cancel('No Nuxt project found in the current directory.')
    process.exit(1)
  }

  let moduleId: string

  if (moduleIdArg) {
    moduleId = moduleIdArg
  } else {
    const optional = getOptionalModules()
    const installed = optional.filter((m) => isModuleLikelyInstalled(m.id, cwd))
    if (installed.length === 0) {
      note('No removable modules found.', 'Info')
      outro(pc.yellow('Nothing to remove.'))
      return
    }
    const answer = await select({
      message: 'Which module do you want to remove?',
      options: installed.map((m) => ({
        value: m.id,
        label: m.name,
        hint: m.description,
      })),
    })
    if (isCancel(answer)) { cancel('Cancelled.'); process.exit(0) }
    moduleId = answer as string
  }

  const mod = getModule(moduleId)
  if (!mod) {
    cancel(`Unknown module: ${pc.yellow(moduleId)}`)
    process.exit(1)
  }

  if (!isModuleLikelyInstalled(moduleId, cwd)) {
    cancel(`Module ${pc.yellow(mod.name)} does not appear to be installed.`)
    process.exit(1)
  }

  note(
    'Best-effort removal: files will be deleted and deps removed. ' +
      'nuxt.config.ts and .env.example may need manual cleanup.',
    'Warning',
  )

  const proceed = await confirm({
    message: `Remove ${pc.yellow(mod.name)}?`,
  })
  if (isCancel(proceed) || !proceed) { cancel('Cancelled.'); process.exit(0) }

  const s = spinner()
  s.start(`Removing ${mod.name}...`)

  const files = MODULE_REMOVE_FILES[moduleId] ?? []
  for (const file of files) {
    const path = join(cwd, file)
    if (existsSync(path)) {
      try {
        rmSync(path, { recursive: true })
      } catch { /* ignore */ }
    }
  }

  const nuxtModuleName = NUXT_MODULE_NAMES[moduleId]
  let nuxtConfigUpdated = false
  if (nuxtModuleName) {
    nuxtConfigUpdated = removeNuxtModule(join(cwd, 'nuxt.config.ts'), nuxtModuleName)
  }

  const allDeps = [...(mod.deps ?? []), ...(mod.devDeps ?? [])]
  if (allDeps.length > 0) {
    requireBunForPackageOperations()
    s.message('Removing packages...')
    const ok = removeDeps(cwd, allDeps)
    if (!ok) {
      note(`Could not run bun remove. Run manually: bun remove ${allDeps.join(' ')}`, 'Warning')
    }
  }

  s.stop(pc.green('Done!'))

  note(
    `Module ${pc.cyan(mod.name)} has been removed. ` +
      'Check nuxt.config.ts and .env.example for any leftover config.',
    'Next steps',
  )

  outro(pc.green(`${mod.name} removed.`))
}
