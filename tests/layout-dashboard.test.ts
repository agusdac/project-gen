import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import { tmpdir } from 'os'
import { layoutDashboardModule } from '../src/modules/layout-dashboard/index.js'
import type { ProjectContext } from '../src/modules/types.js'

let tempDir: string

function makeCtx(overrides: Partial<ProjectContext> = {}): ProjectContext {
  const base: ProjectContext = {
    name: 'test-project',
    targetDir: tempDir,
    selectedModules: ['base', 'layout-dashboard'],
    variables: {
      projectName: 'test-project',
      year: '2024',
    },
  }
  return Object.assign(base, overrides)
}

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-layout-dashboard-'))
  writeFileSync(join(tempDir, 'package.json'), JSON.stringify({ name: 'test-project' }), 'utf-8')
})

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true })
})

describe('layoutDashboardModule', () => {
  it('has id "layout-dashboard"', () => {
    expect(layoutDashboardModule.id).toBe('layout-dashboard')
  })

  it('apply() creates pages/index.vue, settings.vue, layouts/dashboard.vue', async () => {
    await layoutDashboardModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'pages', 'index.vue'))).toBe(true)
    expect(existsSync(join(tempDir, 'pages', 'settings.vue'))).toBe(true)
    expect(existsSync(join(tempDir, 'layouts', 'dashboard.vue'))).toBe(true)
  })

  it('apply() adds layout marker to dashboard.vue', async () => {
    await layoutDashboardModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, 'layouts', 'dashboard.vue'), 'utf-8')
    expect(content).toContain('project-gen:layout-dashboard')
  })
})
