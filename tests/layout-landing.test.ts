import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import { tmpdir } from 'os'
import { layoutLandingModule } from '../src/modules/layout-landing/index.js'
import type { ProjectContext } from '../src/modules/types.js'

let tempDir: string

function makeCtx(overrides: Partial<ProjectContext> = {}): ProjectContext {
  const base: ProjectContext = {
    name: 'test-project',
    targetDir: tempDir,
    selectedModules: ['base', 'layout-landing'],
    variables: {
      projectName: 'test-project',
      year: '2024',
    },
  }
  return Object.assign(base, overrides)
}

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-layout-landing-'))
  writeFileSync(join(tempDir, 'package.json'), JSON.stringify({ name: 'test-project' }), 'utf-8')
})

afterEach(() => {
  try {
    if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true, force: true })
  } catch { /* best-effort cleanup */ }
})

describe('layoutLandingModule', () => {
  it('has id "layout-landing"', () => {
    expect(layoutLandingModule.id).toBe('layout-landing')
  })

  it('has category UI', () => {
    expect(layoutLandingModule.category).toBe('UI')
  })

  it('has layoutOnly true', () => {
    expect(layoutLandingModule.layoutOnly).toBe(true)
  })

  it('apply() creates app/pages/index.vue and app/layouts/landing.vue', async () => {
    await layoutLandingModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'app/pages/index.vue'))).toBe(true)
    expect(existsSync(join(tempDir, 'app/layouts/landing.vue'))).toBe(true)
  })

  it('apply() adds layout marker to index.vue', async () => {
    await layoutLandingModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, 'app/pages/index.vue'), 'utf-8')
    expect(content).toContain('project-gen:layout-landing')
  })

  it('apply() scaffolds landing layout with definePageMeta', async () => {
    await layoutLandingModule.apply(makeCtx())
    const page = readFileSync(join(tempDir, 'app/pages/index.vue'), 'utf-8')
    expect(page).toContain("layout: 'landing'")
  })
})
