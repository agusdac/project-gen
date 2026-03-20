import { join } from 'pathe'
import type { Module, ProjectContext } from '../types.js'
import { injectNuxtConfig, injectNuxtModule } from '../../utils/nuxt-config.js'

export const nuxtImageModule: Module = {
  id: 'nuxt-image',
  name: '@nuxt/image',
  category: 'UI',
  description: 'Automatic image optimization: resize, WebP conversion, lazy loading',
  deps: ['@nuxt/image', 'ipx'],
  devDeps: ['satori', '@resvg/resvg-js'],
  nextSteps:
    'Replace <img> with <NuxtImg> / <NuxtPicture>. Default provider is **IPX** (local, uses sharp).\n' +
    '**Satori** + **@resvg/resvg-js** are preinstalled as devDependencies for lightweight Nuxt DevTools image preview (avoids Takumi/Browser prompts).\n' +
    'See https://image.nuxt.com for external providers.',

  async apply(ctx: ProjectContext) {
    const nuxtConfigPath = join(ctx.targetDir, 'nuxt.config.ts')
    injectNuxtModule(nuxtConfigPath, '@nuxt/image')
    injectNuxtConfig(
      nuxtConfigPath,
      `image: {
    provider: 'ipx',
  },`,
    )
  },
}
