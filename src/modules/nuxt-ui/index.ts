import { join } from 'pathe'
import type { Module, ProjectContext } from '../types.js'
import { injectNuxtModule } from '../../utils/nuxt-config.js'

export const nuxtUiModule: Module = {
  id: 'nuxt-ui',
  name: '@nuxt/ui',
  category: 'UI',
  description: 'Nuxt UI component library (built on top of Tailwind CSS and Radix)',
  deps: ['@nuxt/ui'],
  devDeps: [],
  nextSteps: 'Browse the component library at https://ui.nuxt.com and start using components.',

  async apply(ctx: ProjectContext) {
    const nuxtConfigPath = join(ctx.targetDir, 'nuxt.config.ts')
    injectNuxtModule(nuxtConfigPath, '@nuxt/ui')
  },
}
