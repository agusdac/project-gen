import { join } from 'pathe'
import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir, getTemplatesRoot } from '../../utils/files.js'
import { appendEnvExample, injectNuxtConfig, injectNuxtModule } from '../../utils/nuxt-config.js'

export const seoModule: Module = {
  id: 'seo',
  name: '@nuxtjs/seo',
  category: 'SEO',
  description: 'Technical SEO: sitemap, robots.txt, Schema.org, OG images',
  deps: ['@nuxtjs/seo'],
  devDeps: [],
  nextSteps: 'Set NUXT_PUBLIC_SITE_URL in .env. See docs/seo.md for full guide.',

  async apply(ctx: ProjectContext) {
    const src = join(getTemplatesRoot(), 'seo')
    copyTemplateDir(src, ctx.targetDir, ctx.variables)

    const nuxtConfigPath = join(ctx.targetDir, 'nuxt.config.ts')
    injectNuxtModule(nuxtConfigPath, '@nuxtjs/seo')

    const siteUrl = ctx.variables.siteUrl ?? 'https://example.com'
    injectNuxtConfig(
      nuxtConfigPath,
      `site: {
    url: process.env.NUXT_PUBLIC_SITE_URL || '${siteUrl}',
    name: '${ctx.name}',
  },`,
    )

    appendEnvExample(ctx.targetDir, ['NUXT_PUBLIC_SITE_URL=https://example.com'])
  },
}
