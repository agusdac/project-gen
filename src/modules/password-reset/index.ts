import { join } from 'pathe'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir, getTemplatesRoot } from '../../utils/files.js'
import { appendEnvExample } from '../../utils/nuxt-config.js'

export const passwordResetModule: Module = {
  id: 'password-reset',
  name: 'Password Reset (email token flow)',
  description: 'Forgot-password / reset-password API routes + password_reset_tokens table; requires auth and resend',
  category: 'Auth',
  requires: ['auth', 'resend'],
  deps: [],
  devDeps: [],
  nextSteps:
    'Run a migration to create the password_reset_tokens table:\n  bun run db:generate\n  bun run db:migrate\n\nConfigure RESEND_API_KEY, EMAIL_FROM, and NUXT_PUBLIC_APP_URL. If you use the auth layout from project-gen, /forgot-password and /reset-password pages are already wired to these APIs.',

  async apply(ctx: ProjectContext) {
    const src = join(getTemplatesRoot(), 'password-reset')
    copyTemplateDir(src, ctx.targetDir, ctx.variables)

    // Append the token table export to the schema index (same safe-append pattern as auth)
    const schemaIndexPath = join(ctx.targetDir, 'server', 'db', 'schema', 'index.ts')
    const existing = existsSync(schemaIndexPath) ? readFileSync(schemaIndexPath, 'utf-8') : ''
    const exportLine = "export * from './password-reset-tokens.js'"
    if (!existing.includes(exportLine)) {
      const newContent = existing + (existing.endsWith('\n') ? '' : '\n') + exportLine + '\n'
      writeFileSync(schemaIndexPath, newContent, 'utf-8')
    }

    appendEnvExample(ctx.targetDir, [
      'RESET_TOKEN_EXPIRY_MINUTES=60',
    ])
  },
}
