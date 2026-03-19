import { join } from 'pathe'
import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir, getTemplatesRoot } from '../../utils/files.js'

export const layoutLandingModule: Module = {
  id: 'layout-landing',
  name: 'Landing page',
  description: 'Hero, features, and CTA section for marketing pages',
  category: 'UI',
  layoutOnly: true,
  deps: [],
  devDeps: [],

  async apply(ctx: ProjectContext) {
    const src = join(getTemplatesRoot(), 'layouts', 'landing')
    copyTemplateDir(src, ctx.targetDir, ctx.variables)
  },
}
