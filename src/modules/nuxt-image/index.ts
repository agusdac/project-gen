import { join } from 'pathe'
import type { Module, ProjectContext } from '../types.js'
import { injectNuxtModule } from '../../utils/nuxt-config.js'

export const nuxtImageModule: Module = {
  id: 'nuxt-image',
  name: '@nuxt/image',
  category: 'UI',
  description: 'Automatic image optimization: resize, WebP conversion, lazy loading',
  deps: ['@nuxt/image'],
  devDeps: [],
  nextSteps: 'Replace <img> tags with <NuxtImg> or <NuxtPicture>.\nSee https://image.nuxt.com for providers (Cloudflare, Cloudinary, imgix, etc.).',

  async apply(ctx: ProjectContext) {
    const nuxtConfigPath = join(ctx.targetDir, 'nuxt.config.ts')
    injectNuxtModule(nuxtConfigPath, '@nuxt/image')
  },
}
