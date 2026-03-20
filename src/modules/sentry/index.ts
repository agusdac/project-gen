import { join } from 'pathe'
import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir, getTemplatesRoot } from '../../utils/files.js'
import { appendEnvExample, injectNuxtConfig, injectNuxtModule } from '../../utils/nuxt-config.js'

export const sentryModule: Module = {
  id: 'sentry',
  name: 'Sentry (error monitoring)',
  category: 'Monitoring',
  description: 'Capture errors and performance data with @sentry/nuxt',
  deps: ['@sentry/nuxt'],
  devDeps: [],
  nextSteps:
    'Set SENTRY_DSN in .env. For client-side errors in production you may need NUXT_PUBLIC_SENTRY_DSN — see docs/sentry.md. Optional: SENTRY_AUTH_TOKEN for source maps.',

  async apply(ctx: ProjectContext) {
    const src = join(getTemplatesRoot(), 'sentry')
    copyTemplateDir(src, ctx.targetDir, ctx.variables)

    const nuxtConfigPath = join(ctx.targetDir, 'nuxt.config.ts')
    injectNuxtModule(nuxtConfigPath, '@sentry/nuxt/module')
    injectNuxtConfig(
      nuxtConfigPath,
      `sentry: {
    dsn: process.env.SENTRY_DSN,
  },`,
    )

    appendEnvExample(ctx.targetDir, [
      'SENTRY_DSN=https://xxxx@oXXXX.ingest.sentry.io/XXXX',
      'SENTRY_AUTH_TOKEN=',
    ])
  },
}
