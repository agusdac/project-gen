import { readFileSync } from 'node:fs'
import { join } from 'pathe'
import { text } from '@clack/prompts'
import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir, getTemplatesRoot, writeFile } from '../../utils/files.js'
import { injectNuxtConfig, injectNuxtModule } from '../../utils/nuxt-config.js'

const LOCALE_META: Record<string, { iso: string; name: string }> = {
  en: { iso: 'en-UK', name: 'English' },
  es: { iso: 'es-ES', name: 'Español' },
  fr: { iso: 'fr-FR', name: 'Français' },
  de: { iso: 'de-DE', name: 'Deutsch' },
  pt: { iso: 'pt-PT', name: 'Português' },
  it: { iso: 'it-IT', name: 'Italiano' },
  zh: { iso: 'zh-CN', name: '中文' },
  ja: { iso: 'ja-JP', name: '日本語' },
}

export const i18nModule: Module = {
  id: 'i18n',
  category: 'i18n',
  name: 'i18n (vue-i18n)',
  description: 'Internationalization with @nuxtjs/i18n: TypeScript locale files under i18n/lang/ with async glob loading',
  deps: ['@nuxtjs/i18n'],
  devDeps: [],
  nextSteps: 'Add your translations to i18n/lang/. Each file exports a default object with translation keys.',

  async promptConfig(ctx: ProjectContext) {
    const defaultLocale = await text({
      message: 'Default locale?',
      placeholder: 'en',
      defaultValue: 'en',
    })
    if (typeof defaultLocale === 'symbol') return
    ctx.variables.defaultLocale = defaultLocale || 'en'

    const localesInput = await text({
      message: 'Comma-separated list of locales to scaffold?',
      placeholder: 'en,es',
      defaultValue: 'en,es',
    })
    if (typeof localesInput === 'symbol') return
    ctx.variables.locales = localesInput || 'en,es'
  },

  async apply(ctx: ProjectContext) {
    const partials = join(getTemplatesRoot(), 'partials', 'i18n')
    ctx.variables.layoutFragmentEn = readFileSync(join(partials, 'layout-fragment-en.tsfragment'), 'utf-8')
    ctx.variables.layoutFragmentEs = readFileSync(join(partials, 'layout-fragment-es.tsfragment'), 'utf-8')

    const src = join(getTemplatesRoot(), 'i18n')
    copyTemplateDir(src, ctx.targetDir, ctx.variables)

    const locales = (ctx.variables.locales ?? 'en,es')
      .split(',')
      .map((l) => l.trim())
      .filter(Boolean)

    const layoutEn = ctx.variables.layoutFragmentEn as string

    // Scaffold any extra locale files beyond en/es with a TypeScript default export
    for (const locale of locales) {
      if (locale === 'en' || locale === 'es') continue
      writeFile(
        join(ctx.targetDir, 'i18n', 'lang', `${locale}.ts`),
        `export default {\n  welcome: 'Welcome',\n  home: 'Home',\n  about: 'About',\n${layoutEn}}\n`,
      )
    }

    const nuxtConfigPath = join(ctx.targetDir, 'nuxt.config.ts')
    injectNuxtModule(nuxtConfigPath, '@nuxtjs/i18n')

    const defaultLocale = ctx.variables.defaultLocale ?? 'en'
    const localeObjects = locales
      .map((code) => {
        const meta = LOCALE_META[code] ?? { iso: code, name: code }
        return `{ code: '${code}', iso: '${meta.iso}', name: '${meta.name}', file: '${code}.ts' }`
      })
      .join(',\n      ')

    injectNuxtConfig(
      nuxtConfigPath,
      `i18n: {
    vueI18n: './i18n/i18n.config.ts',
    strategy: 'no_prefix',
    defaultLocale: '${defaultLocale}',
    langDir: 'lang',
    locales: [
      ${localeObjects}
    ],
  },`,
    )
  },
}
