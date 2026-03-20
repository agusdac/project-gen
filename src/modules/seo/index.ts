import { existsSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir, getTemplatesRoot } from '../../utils/files.js'
import { appendEnvExample, injectNuxtConfig, injectNuxtModule } from '../../utils/nuxt-config.js'

/** @nuxtjs/seo pulls in nuxt-og-image; Satori + resvg satisfy its renderer probe and avoid interactive onboarding. */
const OG_IMAGE_DEPS = ['satori', '@resvg/resvg-js'] as const

function patchPostinstallSkipOgImageOnboarding(targetDir: string): void {
  const pkgPath = join(targetDir, 'package.json')
  if (!existsSync(pkgPath)) return
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8')) as Record<string, unknown>
  const scripts = (pkg.scripts as Record<string, string> | undefined) ?? {}
  const post = scripts.postinstall ?? 'nuxt prepare'
  if (post.includes('NUXT_OG_IMAGE_SKIP_ONBOARDING')) return
  // bunx cross-env works on `project-gen add seo` before cross-env is in node_modules (avoids ordering bugs vs bun add).
  scripts.postinstall = `bunx cross-env@10.1.0 NUXT_OG_IMAGE_SKIP_ONBOARDING=1 ${post}`
  pkg.scripts = scripts
  writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf-8')
}

export const seoModule: Module = {
  id: 'seo',
  name: '@nuxtjs/seo',
  category: 'SEO',
  description: 'Technical SEO: sitemap, robots.txt, Schema.org, OG images',
  deps: ['@nuxtjs/seo', ...OG_IMAGE_DEPS],
  devDeps: [],
  nextSteps:
    'Set NUXT_PUBLIC_SITE_URL in .env. OG images (nuxt-og-image via @nuxtjs/seo) use Satori + resvg — already in dependencies. See docs/seo.md.',

  async apply(ctx: ProjectContext) {
    const src = join(getTemplatesRoot(), 'seo')
    copyTemplateDir(src, ctx.targetDir, ctx.variables)

    patchPostinstallSkipOgImageOnboarding(ctx.targetDir)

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
