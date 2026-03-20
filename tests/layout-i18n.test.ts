import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import { tmpdir } from 'os'
import { layoutLandingModule } from '../src/modules/layout-landing/index.js'
import { layoutAuthModule } from '../src/modules/layout-auth/index.js'
import type { ProjectContext } from '../src/modules/types.js'
import { getTemplatesRoot } from '../src/utils/files.js'
import { getLayoutTemplatesPath } from '../src/utils/layout-variants.js'

let tempDir: string

function makeCtx(mods: string[], overrides: Partial<ProjectContext> = {}): ProjectContext {
  const base: ProjectContext = {
    name: 'test-project',
    targetDir: tempDir,
    selectedModules: mods,
    variables: {
      projectName: 'test-project',
      year: '2024',
    },
  }
  return Object.assign(base, overrides)
}

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-layout-i18n-'))
  writeFileSync(join(tempDir, 'package.json'), JSON.stringify({ name: 'test-project' }), 'utf-8')
})

afterEach(() => {
  try {
    if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true, force: true })
  } catch { /* ignore */ }
})

describe('getLayoutTemplatesPath with i18n', () => {
  it('resolves default-i18n when i18n is selected without nuxt-ui', () => {
    const ctx = makeCtx(['base', 'i18n', 'layout-landing'])
    expect(getLayoutTemplatesPath('landing', ctx)).toBe(
      join(getTemplatesRoot(), 'layouts', 'landing', 'default-i18n'),
    )
  })

  it('resolves nuxt-ui-i18n when both i18n and nuxt-ui are selected', () => {
    const ctx = makeCtx(['base', 'nuxt-ui', 'i18n', 'layout-landing'])
    expect(getLayoutTemplatesPath('landing', ctx)).toBe(
      join(getTemplatesRoot(), 'layouts', 'landing', 'nuxt-ui-i18n'),
    )
  })
})

describe('layout templates with i18n scaffold', () => {
  it('tailwind landing uses $t and LanguageSwitcher', async () => {
    await layoutLandingModule.apply(makeCtx(['base', 'i18n', 'layout-landing']))
    const page = readFileSync(join(tempDir, 'app/pages/index.vue'), 'utf-8')
    expect(page).toContain("$t('layout.landing.hero.title')")
    const shell = readFileSync(join(tempDir, 'app/layouts/landing.vue'), 'utf-8')
    expect(shell).toContain('<LayoutLanguageSwitcher')
    expect(existsSync(join(tempDir, 'app/components/layout/LanguageSwitcher.vue'))).toBe(true)
  })

  it('nuxt-ui landing uses UDropdownMenu switcher and title-key features', async () => {
    await layoutLandingModule.apply(
      makeCtx(['base', 'nuxt-ui', 'i18n', 'layout-landing']),
    )
    const shell = readFileSync(join(tempDir, 'app/layouts/landing.vue'), 'utf-8')
    expect(shell).toContain('<LayoutLanguageSwitcher')
    const page = readFileSync(join(tempDir, 'app/pages/index.vue'), 'utf-8')
    expect(page).toContain('title-key=')
    const switcher = readFileSync(join(tempDir, 'app/components/layout/LanguageSwitcher.vue'), 'utf-8')
    expect(switcher).toContain('UDropdownMenu')
  })

  it('tailwind auth layout includes corner LanguageSwitcher', async () => {
    await layoutAuthModule.apply(makeCtx(['base', 'i18n', 'layout-auth']))
    const layout = readFileSync(join(tempDir, 'app/layouts/auth.vue'), 'utf-8')
    expect(layout).toContain('<LayoutLanguageSwitcher')
    const login = readFileSync(join(tempDir, 'app/pages/login.vue'), 'utf-8')
    expect(login).toContain("$t('layout.auth.login.title')")
  })
})
