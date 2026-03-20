import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir } from '../../utils/files.js'
import { getLayoutTemplatesPath } from '../../utils/layout-variants.js'

export const layoutLandingModule: Module = {
  id: 'layout-landing',
  name: 'Landing page',
  description:
    'Hero, features, and CTA for marketing pages (Nuxt UI components when @nuxt/ui is enabled)',
  category: 'UI',
  layoutOnly: true,
  deps: [],
  devDeps: [],

  async apply(ctx: ProjectContext) {
    copyTemplateDir(getLayoutTemplatesPath('landing', ctx), ctx.targetDir, ctx.variables)
  },
}
