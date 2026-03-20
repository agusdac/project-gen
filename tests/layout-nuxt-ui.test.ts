import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import { tmpdir } from 'os'
import { layoutDashboardModule } from '../src/modules/layout-dashboard/index.js'
import { layoutLandingModule } from '../src/modules/layout-landing/index.js'
import type { ProjectContext } from '../src/modules/types.js'

let tempDir: string

function makeLandingCtx(overrides: Partial<ProjectContext> = {}): ProjectContext {
  const base: ProjectContext = {
    name: 'test-project',
    targetDir: tempDir,
    selectedModules: ['base', 'nuxt-ui', 'layout-landing'],
    variables: {
      projectName: 'test-project',
      year: '2024',
    },
  }
  return Object.assign(base, overrides)
}

function makeDashboardCtx(overrides: Partial<ProjectContext> = {}): ProjectContext {
  const base: ProjectContext = {
    name: 'test-project',
    targetDir: tempDir,
    selectedModules: ['base', 'nuxt-ui', 'layout-dashboard'],
    variables: {
      projectName: 'test-project',
      year: '2024',
      dashboardNavHome: '/',
      layoutAuthSelected: '0',
    },
  }
  return Object.assign(base, overrides)
}

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-layout-nuxt-ui-'))
  writeFileSync(join(tempDir, 'package.json'), JSON.stringify({ name: 'test-project' }), 'utf-8')
})

afterEach(() => {
  try {
    if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true, force: true })
  } catch { /* ignore */ }
})

describe('layout modules with nuxt-ui', () => {
  it('landing uses Nuxt UI shell when nuxt-ui is selected', async () => {
    await layoutLandingModule.apply(makeLandingCtx())
    const layout = readFileSync(join(tempDir, 'app/layouts/landing.vue'), 'utf-8')
    expect(layout).toContain('<UHeader')
    expect(layout).toContain('<UMain')
    const page = readFileSync(join(tempDir, 'app/pages/index.vue'), 'utf-8')
    expect(page).toContain('UPageHero')
    expect(page).toContain('ScaffoldFeatureHighlight')
    expect(existsSync(join(tempDir, 'app/components/scaffold/FeatureHighlight.vue'))).toBe(true)
  })

  it('dashboard uses UDashboardGroup when nuxt-ui is selected', async () => {
    await layoutDashboardModule.apply(makeDashboardCtx())
    const layout = readFileSync(join(tempDir, 'app/layouts/dashboard.vue'), 'utf-8')
    expect(layout).toContain('<UDashboardGroup')
    expect(layout).toContain('<UDashboardSidebar')
  })
})
