import { join } from 'pathe'
import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir, getTemplatesRoot } from '../../utils/files.js'
import { appendEnvExample } from '../../utils/nuxt-config.js'

export const stripeModule: Module = {
  id: 'stripe',
  name: 'Stripe (payments)',
  description: 'Stripe Checkout, webhooks for checkout.session.completed, subscriptions, invoices',
  category: 'Payments',
  deps: ['stripe'],
  devDeps: [],
  nextSteps:
    'Set STRIPE_SECRET_KEY and STRIPE_WEBHOOK_SECRET in .env. Register webhook URL /api/webhooks/stripe (use Stripe CLI locally). Details: docs/stripe.md.',

  async apply(ctx: ProjectContext) {
    const src = join(getTemplatesRoot(), 'stripe')
    copyTemplateDir(src, ctx.targetDir, ctx.variables)

    appendEnvExample(ctx.targetDir, [
      'STRIPE_SECRET_KEY=sk_...',
      'STRIPE_WEBHOOK_SECRET=whsec_...',
    ])
  },
}
