import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { join, resolve } from 'pathe'
import { tmpdir } from 'os'
import { spawnSync } from 'child_process'

const projectRoot = resolve(import.meta.dir, '..')
const cliPath = join(projectRoot, 'src', 'index.ts')

let tempDir: string

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-info-doctor-'))
  writeFileSync(join(tempDir, 'nuxt.config.ts'), "export default defineNuxtConfig({})", 'utf-8')
  writeFileSync(join(tempDir, 'package.json'), JSON.stringify({ name: 'my-app', projectGen: '0.1.0' }), 'utf-8')
})

afterEach(() => {
  try {
    if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true, force: true })
  } catch { /* best-effort cleanup */ }
})

describe('project-gen info', () => {
  it('exits 0 when run in a Nuxt project', () => {
    const result = spawnSync('bun', ['run', cliPath, 'info'], {
      cwd: tempDir,
      stdio: 'pipe',
      encoding: 'utf-8',
    })
    expect(result.status).toBe(0)
    expect(result.stdout).toContain('Project:')
  })

  it('exits 1 when no Nuxt project found', () => {
    const emptyDir = mkdtempSync(join(tmpdir(), 'project-gen-empty-'))
    const result = spawnSync('bun', ['run', cliPath, 'info'], {
      cwd: emptyDir,
      stdio: 'pipe',
      encoding: 'utf-8',
    })
    try { rmSync(emptyDir, { recursive: true, force: true }) } catch { /* cleanup */ }
    expect(result.status).toBe(1)
  })
})

describe('project-gen doctor', () => {
  it('reports missing .env when .env.example exists', () => {
    writeFileSync(join(tempDir, '.env.example'), 'DATABASE_URL=postgres://localhost\n', 'utf-8')
    const result = spawnSync('bun', ['run', cliPath, 'doctor'], {
      cwd: tempDir,
      stdio: 'pipe',
      encoding: 'utf-8',
    })
    expect(result.status).toBe(1)
    expect(result.stdout).toContain('Missing .env')
  })

  it('passes when .env exists and has required vars', () => {
    writeFileSync(join(tempDir, '.env.example'), 'DATABASE_URL=postgres://localhost\n', 'utf-8')
    writeFileSync(join(tempDir, '.env'), 'DATABASE_URL=postgres://localhost\n', 'utf-8')
    const result = spawnSync('bun', ['run', cliPath, 'doctor'], {
      cwd: tempDir,
      stdio: 'pipe',
      encoding: 'utf-8',
    })
    expect(result.status).toBe(0)
  })

  it('exits 1 when no Nuxt project found', () => {
    const emptyDir = mkdtempSync(join(tmpdir(), 'project-gen-empty-'))
    const result = spawnSync('bun', ['run', cliPath, 'doctor'], {
      cwd: emptyDir,
      stdio: 'pipe',
      encoding: 'utf-8',
    })
    try { rmSync(emptyDir, { recursive: true, force: true }) } catch { /* cleanup */ }
    expect(result.status).toBe(1)
  })
})
