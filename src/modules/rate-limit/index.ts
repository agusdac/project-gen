import { join } from 'pathe'
import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir, getTemplatesRoot } from '../../utils/files.js'
import { appendEnvExample } from '../../utils/nuxt-config.js'

export const rateLimitModule: Module = {
  id: 'rate-limit',
  name: 'Rate Limiting (Nitro middleware)',
  description: 'IP-based rate limiting via Nitro storage. Uses Redis automatically if the Redis module is installed, in-memory otherwise.',
  category: 'Infra',
  deps: [],
  devDeps: [],
  nextSteps: 'Tune RATE_LIMIT_MAX (requests per window) and RATE_LIMIT_WINDOW_MS (window in ms) in your .env.',

  async apply(ctx: ProjectContext) {
    const src = join(getTemplatesRoot(), 'rate-limit')
    copyTemplateDir(src, ctx.targetDir, ctx.variables)

    appendEnvExample(ctx.targetDir, [
      'RATE_LIMIT_MAX=100',
      'RATE_LIMIT_WINDOW_MS=60000',
    ])
  },
}
