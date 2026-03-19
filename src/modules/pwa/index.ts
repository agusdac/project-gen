import { join } from 'pathe'
import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir, getTemplatesRoot } from '../../utils/files.js'
import { injectNuxtConfig, injectNuxtModule } from '../../utils/nuxt-config.js'

export const pwaModule: Module = {
  id: 'pwa',
  name: '@vite-pwa/nuxt',
  category: 'PWA',
  description: 'Progressive Web App: offline support, install prompt, service worker',
  deps: ['@vite-pwa/nuxt'],
  devDeps: [],
  nextSteps: 'See docs/pwa.md for how to customize manifest and workbox behavior.',

  async apply(ctx: ProjectContext) {
    const src = join(getTemplatesRoot(), 'pwa')
    copyTemplateDir(src, ctx.targetDir, ctx.variables)

    const nuxtConfigPath = join(ctx.targetDir, 'nuxt.config.ts')
    injectNuxtModule(nuxtConfigPath, '@vite-pwa/nuxt')

    injectNuxtConfig(
      nuxtConfigPath,
      `pwa: {
    registerType: 'autoUpdate',
    manifest: {
      name: '${ctx.name}',
      short_name: '${ctx.name}',
      theme_color: '#18181b',
    },
    workbox: {
      globPatterns: ['**/*.{js,css,html,png,svg,ico}'],
    },
  },`,
    )
  },
}
