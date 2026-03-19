import { join } from 'pathe'
import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir, getTemplatesRoot } from '../../utils/files.js'
import { appendEnvExample } from '../../utils/nuxt-config.js'

export const lemonsqueezyModule: Module = {
  id: 'lemonsqueezy',
  name: 'Lemon Squeezy (payments)',
  description: 'Accept payments and subscriptions via Lemon Squeezy: API client, webhook handler',
  category: 'Payments',
  deps: ['@lemonsqueezy/lemonsqueezy.js'],
  devDeps: [],
  nextSteps: 'Set LEMONSQUEEZY_API_KEY, LEMONSQUEEZY_STORE_ID, LEMONSQUEEZY_WEBHOOK_SECRET in .env. See docs/lemonsqueezy.md.',

  async apply(ctx: ProjectContext) {
    const src = join(getTemplatesRoot(), 'lemonsqueezy')
    copyTemplateDir(src, ctx.targetDir, ctx.variables)

    appendEnvExample(ctx.targetDir, [
      'LEMONSQUEEZY_API_KEY=',
      'LEMONSQUEEZY_STORE_ID=',
      'LEMONSQUEEZY_WEBHOOK_SECRET=',
    ])
  },
}
