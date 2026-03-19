/**
 * End-to-end test for `project-gen add`.
 *
 * Creates a base project, adds a module (resend), and verifies the module
 * was applied correctly (files created, deps installed, env vars appended).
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
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-add-e2e-'))
})

afterEach(() => {
  try {
    if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true, force: true })
  } catch { /* best-effort cleanup */ }
})

describe('project-gen add (e2e)', () => {
  it(
    'adds resend module: creates files, installs deps, appends env',
    () => {
    // 1. Create base project
    const createResult = spawnSync('bun', ['run', cliPath, 'create', 'my-app', '--yes'], {
      cwd: tempDir,
      stdio: 'pipe',
      encoding: 'utf-8',
    })
    expect(createResult.status).toBe(0)

    const projectDir = join(tempDir, 'my-app')
    expect(existsSync(projectDir)).toBe(true)

    // 2. Add resend module
    const addResult = spawnSync('bun', ['run', cliPath, 'add', 'resend'], {
      cwd: projectDir,
      stdio: 'pipe',
      encoding: 'utf-8',
    })
    expect(addResult.status).toBe(0)

    // 3. Verify module files
    expect(existsSync(join(projectDir, 'server', 'utils', 'email.ts'))).toBe(true)
    expect(existsSync(join(projectDir, 'server', 'api', 'contact.post.ts'))).toBe(true)

    // 4. Verify resend in dependencies
    const pkg = JSON.parse(readFileSync(join(projectDir, 'package.json'), 'utf-8'))
    expect(pkg.dependencies?.resend).toBeDefined()

    // 5. Verify .env.example has resend vars
    const envExample = readFileSync(join(projectDir, '.env.example'), 'utf-8')
    expect(envExample).toContain('RESEND_API_KEY')
    expect(envExample).toContain('EMAIL_FROM')
    },
    { timeout: 60000 },
  )
})
