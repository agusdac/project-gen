import { existsSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import type { Module, ProjectContext } from '../types.js'
import { injectNuxtModule } from '../../utils/nuxt-config.js'

function patchMainCssForNuxtUi(targetDir: string): void {
  const cssPath = join(targetDir, 'app/assets/css/main.css')
  if (!existsSync(cssPath)) return
  let css = readFileSync(cssPath, 'utf-8')
  if (css.includes('@nuxt/ui')) return
  if (css.includes('@import "tailwindcss"')) {
    css = css.replace('@import "tailwindcss";', '@import "tailwindcss";\n@import "@nuxt/ui";')
  } else {
    css = `@import "@nuxt/ui";\n${css}`
  }
  writeFileSync(cssPath, css, 'utf-8')
}

function patchAppVueForUApp(targetDir: string): void {
  const appPath = join(targetDir, 'app.vue')
  if (!existsSync(appPath)) return
  let app = readFileSync(appPath, 'utf-8')
  if (app.includes('<UApp')) return
  const wrapped = app.replace(
    /<div data-theme="dark">\s*\n\s*<NuxtLayout>\s*\n\s*<NuxtPage\s*\/?>\s*\n\s*<\/NuxtLayout>\s*\n\s*<\/div>/,
    '<UApp>\n    <NuxtLayout>\n      <NuxtPage />\n    </NuxtLayout>\n  </UApp>',
  )
  if (wrapped.includes('<UApp')) {
    writeFileSync(appPath, wrapped, 'utf-8')
    return
  }
  const fallback = app
    .replace('<div data-theme="dark">', '<UApp>')
    .replace('</div>\n</template>', '</UApp>\n</template>')
  if (fallback.includes('<UApp')) {
    writeFileSync(appPath, fallback, 'utf-8')
  }
}

export const nuxtUiModule: Module = {
  id: 'nuxt-ui',
  name: '@nuxt/ui',
  category: 'UI',
  description: 'Nuxt UI component library (built on top of Tailwind CSS and Radix)',
  deps: ['@nuxt/ui'],
  /** Local Lucide metadata for `i-lucide-*` icons; avoids @nuxt/icon install warnings at dev startup. */
  devDeps: ['@iconify-json/lucide'],
  nextSteps:
    'Browse the component library at https://ui.nuxt.com and start using components.\n' +
    'main.css includes @import "@nuxt/ui"; app.vue wraps the app with <UApp>.',

  async apply(ctx: ProjectContext) {
    const nuxtConfigPath = join(ctx.targetDir, 'nuxt.config.ts')
    injectNuxtModule(nuxtConfigPath, '@nuxt/ui')
    patchMainCssForNuxtUi(ctx.targetDir)
    patchAppVueForUApp(ctx.targetDir)
  },
}
