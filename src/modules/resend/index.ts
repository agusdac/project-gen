import { join } from 'pathe'
import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir, getTemplatesRoot } from '../../utils/files.js'
import { appendEnvExample } from '../../utils/nuxt-config.js'

export const resendModule: Module = {
  id: 'resend',
  name: 'Resend (transactional email)',
  description: 'Send transactional emails via Resend with a typed sendEmail helper',
  category: 'Email',
  deps: ['resend'],
  devDeps: [],
  nextSteps:
    'Set RESEND_API_KEY and EMAIL_FROM in .env (verified sender / domain). Example contact route and usage: docs/resend.md.',

  async apply(ctx: ProjectContext) {
    const src = join(getTemplatesRoot(), 'resend')
    copyTemplateDir(src, ctx.targetDir, ctx.variables)

    appendEnvExample(ctx.targetDir, [
      'RESEND_API_KEY=re_xxxxxxxxxxxx',
      'EMAIL_FROM=noreply@yourdomain.com',
    ])
  },
}
