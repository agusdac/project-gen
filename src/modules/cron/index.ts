import { join } from 'pathe'
import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir, getTemplatesRoot } from '../../utils/files.js'
import { injectNuxtConfig } from '../../utils/nuxt-config.js'

export const cronModule: Module = {
  id: 'cron',
  name: 'Cron (Nitro scheduled tasks)',
  description: 'Nitro scheduled tasks for cleanup, digests, etc. Uses cron expressions.',
  category: 'Infra',
  deps: [],
  devDeps: [],
  nextSteps:
    'Edit server/tasks/cleanup.ts with your logic. Schedules are in nuxt.config (nitro.scheduledTasks). ' +
    'Supports Vercel Cron, Cloudflare Cron Triggers, and croner in dev.',

  async apply(ctx: ProjectContext) {
    const src = join(getTemplatesRoot(), 'cron')
    copyTemplateDir(src, ctx.targetDir, ctx.variables)

    const nuxtConfigPath = join(ctx.targetDir, 'nuxt.config.ts')
    injectNuxtConfig(
      nuxtConfigPath,
      `nitro: {
    experimental: { tasks: true },
    scheduledTasks: {
      '0 0 * * *': ['cleanup'],  // Daily at midnight — customize cron as needed
    },
  },`,
    )
  },
}
