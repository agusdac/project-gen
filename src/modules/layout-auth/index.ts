import { join } from 'pathe'
import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir, getTemplatesRoot } from '../../utils/files.js'

export const layoutAuthModule: Module = {
  id: 'layout-auth',
  name: 'Auth pages',
  description: 'Login, register, and forgot-password pages (requires auth module)',
  category: 'UI',
  layoutOnly: true,
  requires: ['auth'],
  deps: [],
  devDeps: [],
  nextSteps: 'Auth pages added. Use useAuth() in your app; protect routes with auth middleware.',

  async apply(ctx: ProjectContext) {
    const src = join(getTemplatesRoot(), 'layouts', 'auth')
    copyTemplateDir(src, ctx.targetDir, ctx.variables)
  },
}
