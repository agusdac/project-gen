/**
 * End-to-end test for `project-gen remove`.
 *
 * Creates a project with a module (resend), then removes it and verifies
 * the module was removed (files deleted, deps removed from package.json).
 */
import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { existsSync, readFileSync } from 'fs'
import { mkdtempSync, rmSync } from 'fs'
import { join, resolve } from 'pathe'
import { tmpdir } from 'os'
import { spawnSync } from 'child_process'

const projectRoot = resolve(import.meta.dir, '..')
const cliPath = join(projectRoot, 'src', 'index.ts')

let tempDir: string

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-remove-e2e-'))
})

afterEach(() => {
  try {
    if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true, force: true })
  } catch { /* best-effort cleanup */ }
})

describe('project-gen remove (e2e)', () => {
  it(
    'removes resend module: deletes files and removes deps',
    () => {
    // 1. Create project with resend
    const createResult = spawnSync(
      'bun',
      ['run', cliPath, 'create', 'my-app', '--yes', '--modules', 'resend'],
      {
        cwd: tempDir,
        stdio: 'pipe',
        encoding: 'utf-8',
      },
    )
    expect(createResult.status).toBe(0)

    const projectDir = join(tempDir, 'my-app')
    expect(existsSync(projectDir)).toBe(true)
    expect(existsSync(join(projectDir, 'server', 'utils', 'email.ts'))).toBe(true)
    expect(existsSync(join(projectDir, 'server', 'api', 'contact.post.ts'))).toBe(true)

    // 2. Remove resend module (pipe 'y' to confirm prompt)
    const removeResult = spawnSync('bun', ['run', cliPath, 'remove', 'resend'], {
      cwd: projectDir,
      stdio: ['pipe', 'pipe', 'pipe'],
      input: 'y\n',
      encoding: 'utf-8',
    })
    expect(removeResult.status).toBe(0)

    // 3. Verify module files are gone
    expect(existsSync(join(projectDir, 'server', 'utils', 'email.ts'))).toBe(false)
    expect(existsSync(join(projectDir, 'server', 'api', 'contact.post.ts'))).toBe(false)

    // 4. Verify resend removed from dependencies
    const pkg = JSON.parse(readFileSync(join(projectDir, 'package.json'), 'utf-8'))
    expect(pkg.dependencies?.resend).toBeUndefined()
    },
    { timeout: 90000 },
  )
})
