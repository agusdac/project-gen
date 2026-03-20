import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import { tmpdir } from 'os'
import { layoutDashboardModule } from '../src/modules/layout-dashboard/index.js'
import type { ProjectContext } from '../src/modules/types.js'
import { ensureDir } from '../src/utils/files.js'

let tempDir: string

function makeCtx(overrides: Partial<ProjectContext> = {}): ProjectContext {
  const base: ProjectContext = {
    name: 'test-project',
    targetDir: tempDir,
    selectedModules: ['base', 'layout-dashboard'],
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
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-layout-dashboard-'))
  writeFileSync(join(tempDir, 'package.json'), JSON.stringify({ name: 'test-project' }), 'utf-8')
})

afterEach(() => {
  try {
    if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true, force: true })
  } catch { /* best-effort cleanup */ }
})

describe('layoutDashboardModule', () => {
  it('has id "layout-dashboard"', () => {
    expect(layoutDashboardModule.id).toBe('layout-dashboard')
  })

  it('apply() creates app/pages/index.vue, settings, and app/layouts/dashboard.vue (dashboard-only)', async () => {
    await layoutDashboardModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'app/pages/index.vue'))).toBe(true)
    expect(existsSync(join(tempDir, 'app/pages/settings.vue'))).toBe(true)
    expect(existsSync(join(tempDir, 'app/layouts/dashboard.vue'))).toBe(true)
    expect(existsSync(join(tempDir, 'app/pages/dashboard/index.vue'))).toBe(false)
  })

  it('apply() adds layout marker to dashboard.vue', async () => {
    await layoutDashboardModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, 'app/layouts/dashboard.vue'), 'utf-8')
    expect(content).toContain('project-gen:layout-dashboard')
  })

  it('apply() keeps app/pages/dashboard/index.vue when landing index is already present', async () => {
    ensureDir(join(tempDir, 'app/pages'))
    writeFileSync(
      join(tempDir, 'app/pages/index.vue'),
      '<!-- project-gen:layout-landing -->\n<template><div/></template>',
      'utf-8',
    )
    await layoutDashboardModule.apply(
      makeCtx({
        variables: {
          projectName: 'test-project',
          year: '2024',
          dashboardNavHome: '/dashboard',
          layoutAuthSelected: '0',
        },
      }),
    )
    expect(existsSync(join(tempDir, 'app/pages/dashboard/index.vue'))).toBe(true)
    expect(readFileSync(join(tempDir, 'app/pages/index.vue'), 'utf-8')).toContain('layout-landing')
  })
})
