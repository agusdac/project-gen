import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { existsSync, mkdtempSync, mkdirSync, rmSync, writeFileSync } from 'fs'
import { join, resolve } from 'pathe'
import { tmpdir } from 'os'
import { spawnSync } from 'child_process'

const projectRoot = resolve(import.meta.dir, '..')
const cliPath = join(projectRoot, 'src', 'index.ts')

let tempDir: string

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-remove-'))
  writeFileSync(join(tempDir, 'nuxt.config.ts'), "export default defineNuxtConfig({})", 'utf-8')
  writeFileSync(join(tempDir, 'package.json'), JSON.stringify({ name: 'my-app', projectGen: '0.1.0' }), 'utf-8')
})

afterEach(() => {
  try {
    if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true, force: true })
  } catch { /* best-effort cleanup */ }
})

function runRemove(args: string[] = []) {
  return spawnSync('bun', ['run', cliPath, 'remove', ...args], {
    cwd: tempDir,
    stdio: 'pipe',
    encoding: 'utf-8',
  })
}

describe('project-gen remove', () => {
  it('exits 1 when no Nuxt project found', () => {
    const emptyDir = mkdtempSync(join(tmpdir(), 'project-gen-remove-empty-'))
    const result = spawnSync('bun', ['run', cliPath, 'remove'], {
      cwd: emptyDir,
      stdio: 'pipe',
      encoding: 'utf-8',
    })
    try { rmSync(emptyDir, { recursive: true, force: true }) } catch { /* cleanup */ }
    expect(result.status).toBe(1)
  })

  it('exits 0 with "Nothing to remove" when no installed modules', () => {
    const result = runRemove()
    expect(result.status).toBe(0)
    expect(result.stdout + result.stderr).toContain('Nothing to remove')
  })

  it('exits 1 with "Unknown module" when given unknown module id', () => {
    mkdirSync(join(tempDir, 'server', 'utils'), { recursive: true })
    writeFileSync(join(tempDir, 'server', 'utils', 'email.ts'), "// resend marker\n", 'utf-8')
    const result = runRemove(['fake-module'])
    expect(result.status).toBe(1)
    expect(result.stdout + result.stderr).toContain('Unknown module')
  })
})
