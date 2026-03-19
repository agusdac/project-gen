import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { existsSync, mkdirSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import { tmpdir } from 'os'
import { layoutAuthModule } from '../src/modules/layout-auth/index.js'
import type { ProjectContext } from '../src/modules/types.js'

let tempDir: string

function makeCtx(overrides: Partial<ProjectContext> = {}): ProjectContext {
  const base: ProjectContext = {
    name: 'test-project',
    targetDir: tempDir,
    selectedModules: ['base', 'auth', 'layout-auth'],
    variables: {
      projectName: 'test-project',
      year: '2024',
    },
  }
  return Object.assign(base, overrides)
}

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-layout-auth-'))
  writeFileSync(join(tempDir, 'package.json'), JSON.stringify({ name: 'test-project' }), 'utf-8')
  mkdirSync(join(tempDir, 'server', 'utils'), { recursive: true })
  writeFileSync(join(tempDir, 'server', 'utils', 'auth.ts'), '// auth', 'utf-8')
})

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true })
})

describe('layoutAuthModule', () => {
  it('has id "layout-auth"', () => {
    expect(layoutAuthModule.id).toBe('layout-auth')
  })

  it('requires auth module', () => {
    expect(layoutAuthModule.requires).toContain('auth')
  })

  it('apply() creates pages/login.vue, register.vue, forgot-password.vue', async () => {
    await layoutAuthModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'pages', 'login.vue'))).toBe(true)
    expect(existsSync(join(tempDir, 'pages', 'register.vue'))).toBe(true)
    expect(existsSync(join(tempDir, 'pages', 'forgot-password.vue'))).toBe(true)
  })

  it('apply() adds layout marker to login.vue', async () => {
    await layoutAuthModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, 'pages', 'login.vue'), 'utf-8')
    expect(content).toContain('project-gen:layout-auth')
  })
})
