import { join } from 'pathe'
import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir, getTemplatesRoot } from '../../utils/files.js'

export const layoutDashboardModule: Module = {
  id: 'layout-dashboard',
  name: 'Dashboard layout',
  description: 'Sidebar, header, and placeholder dashboard pages',
  category: 'UI',
  layoutOnly: true,
  deps: [],
  devDeps: [],

  async apply(ctx: ProjectContext) {
    const src = join(getTemplatesRoot(), 'layouts', 'dashboard')
    copyTemplateDir(src, ctx.targetDir, ctx.variables)
  },
}
