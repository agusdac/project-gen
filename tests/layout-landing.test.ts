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
  rmSync(tempDir, { recursive: true, force: true })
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

  it('apply() creates pages/index.vue', async () => {
    await layoutLandingModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'pages', 'index.vue'))).toBe(true)
  })

  it('apply() adds layout marker to index.vue', async () => {
    await layoutLandingModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, 'pages', 'index.vue'), 'utf-8')
    expect(content).toContain('project-gen:layout-landing')
  })
})
