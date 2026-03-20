import { join } from 'pathe'
import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir, getTemplatesRoot } from '../../utils/files.js'

export const baseModule: Module = {
  id: 'base',
  name: 'Base (Nuxt 4 + Tailwind 4 + Pinia)',
  description: 'Always included: Nuxt 4, Tailwind CSS 4, Pinia, README',
  alwaysIncluded: true,
  deps: ['nuxt', '@pinia/nuxt', 'pinia'],
  devDeps: ['tailwindcss', '@tailwindcss/vite', 'vue-tsc'],

  async apply(ctx: ProjectContext) {
    const src = join(getTemplatesRoot(), 'base')
    copyTemplateDir(src, ctx.targetDir, ctx.variables)
  },
}
