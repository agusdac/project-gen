/**
 * End-to-end test for `project-gen create`.
 *
 * Creates a full project with --yes (non-interactive), verifies that:
 * - package.json has dependencies and devDependencies (nuxt, pinia, tailwindcss, etc.)
 * - bun.lock exists
 * - nuxt can be run (e.g. nuxt prepare)
 *
 * This guards against regressions like the bug where create only ran `bun install`
 * without first adding deps, resulting in empty package.json and "No packages!".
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
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-create-e2e-'))
})

afterEach(() => {
  try {
    if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true, force: true })
  } catch { /* best-effort cleanup */ }
})

describe('project-gen create (e2e)', () => {
  it(
    'creates project with dependencies, devDependencies, and bun.lock',
    () => {
    const result = spawnSync('bun', ['run', cliPath, 'create', 'my-project', '--yes'], {
      cwd: tempDir,
      stdio: 'pipe',
      encoding: 'utf-8',
    })

    expect(result.status).toBe(0)

    const projectDir = join(tempDir, 'my-project')
    expect(existsSync(projectDir)).toBe(true)

    const pkgPath = join(projectDir, 'package.json')
    expect(existsSync(pkgPath)).toBe(true)

    const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'))
    expect(pkg.dependencies).toBeDefined()
    expect(pkg.dependencies.nuxt).toBeDefined()
    expect(pkg.dependencies['@pinia/nuxt']).toBeDefined()
    expect(pkg.dependencies.pinia).toBeDefined()
    expect(pkg.devDependencies).toBeDefined()
    expect(pkg.devDependencies.tailwindcss).toBeDefined()
    expect(pkg.devDependencies['@tailwindcss/vite']).toBeDefined()
    expect(pkg.devDependencies['vue-tsc']).toBeDefined()
    expect(pkg.devDependencies['@types/node']).toBeDefined()
    expect(pkg.devDependencies['bun-types']).toBeDefined()
    expect(pkg.dependencies.nuxt).toMatch(/^\^?\d+\.\d+/)
    expect(pkg.devDependencies.tailwindcss).toMatch(/^\^?\d+\.\d+/)

    expect(existsSync(join(projectDir, 'bun.lock'))).toBe(true)
    },
    { timeout: 60000 },
  )

  it(
    'nuxt prepare runs successfully after create (project is runnable)',
    () => {
      const createResult = spawnSync('bun', ['run', cliPath, 'create', 'nuxt-project', '--yes'], {
        cwd: tempDir,
        stdio: 'pipe',
        encoding: 'utf-8',
      })
      expect(createResult.status).toBe(0)

      const projectDir = join(tempDir, 'nuxt-project')
      const prepareResult = spawnSync('bun', ['x', 'nuxt', 'prepare'], {
        cwd: projectDir,
        stdio: 'pipe',
        encoding: 'utf-8',
      })
      expect(prepareResult.status).toBe(0)
    },
    { timeout: 60000 },
  )
})
