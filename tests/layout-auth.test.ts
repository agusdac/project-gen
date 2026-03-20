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
  try {
    if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true, force: true })
  } catch { /* best-effort cleanup */ }
})

describe('layoutAuthModule', () => {
  it('has id "layout-auth"', () => {
    expect(layoutAuthModule.id).toBe('layout-auth')
  })

  it('requires auth and password-reset modules', () => {
    expect(layoutAuthModule.requires).toEqual(expect.arrayContaining(['auth', 'password-reset']))
  })

  it('apply() creates app pages, logout, and auth layout', async () => {
    await layoutAuthModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'app/pages/login.vue'))).toBe(true)
    expect(existsSync(join(tempDir, 'app/pages/register.vue'))).toBe(true)
    expect(existsSync(join(tempDir, 'app/pages/forgot-password.vue'))).toBe(true)
    expect(existsSync(join(tempDir, 'app/pages/reset-password.vue'))).toBe(true)
    expect(existsSync(join(tempDir, 'app/pages/logout.vue'))).toBe(true)
    expect(existsSync(join(tempDir, 'app/layouts/auth.vue'))).toBe(true)
  })

  it('apply() adds layout marker to login.vue', async () => {
    await layoutAuthModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, 'app/pages/login.vue'), 'utf-8')
    expect(content).toContain('project-gen:layout-auth')
  })

  it('apply() uses auth layout in login page meta', async () => {
    await layoutAuthModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, 'app/pages/login.vue'), 'utf-8')
    expect(content).toContain("layout: 'auth'")
  })
})
