import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir } from '../../utils/files.js'
import { getLayoutTemplatesPath } from '../../utils/layout-variants.js'

export const layoutAuthModule: Module = {
  id: 'layout-auth',
  name: 'Auth pages',
  description:
    'Login, register, forgot/reset-password, and logout with auth layout (Nuxt UI when @nuxt/ui is enabled; requires auth + password-reset)',
  category: 'UI',
  layoutOnly: true,
  requires: ['auth', 'password-reset'],
  deps: [],
  devDeps: [],
  nextSteps:
    'Auth pages are under app/pages with the auth layout. Successful login/register redirects to /dashboard — add the Dashboard layout module so that route exists. Configure Resend + .env (RESEND_API_KEY, EMAIL_FROM, NUXT_PUBLIC_APP_URL), run db:generate && db:migrate for password_reset_tokens, then use useAuth() and auth middleware as needed.',

  async apply(ctx: ProjectContext) {
    copyTemplateDir(getLayoutTemplatesPath('auth', ctx), ctx.targetDir, ctx.variables)
  },
}
