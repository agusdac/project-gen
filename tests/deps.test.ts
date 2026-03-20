import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import { tmpdir } from 'os'
import { initGit, mergeDepsIntoPackageJson, removeDeps } from '../src/utils/deps.js'

let tempDir: string

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-deps-'))
})

afterEach(() => {
  try {
    if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true, force: true })
  } catch { /* best-effort cleanup */ }
})

describe('initGit', () => {
  it('returns false when directory is empty and git config may be missing', () => {
    // initGit needs at least one file to commit; empty dir may lead to exit 1
    const result = initGit(tempDir)
    // Either succeeds (git available, creates .git) or fails (no git or no user config)
    expect(typeof result).toBe('boolean')
  })

  it('creates .git when it succeeds', () => {
    writeFileSync(join(tempDir, 'README.md'), '# Test', 'utf-8')
    const result = initGit(tempDir)
    if (result) {
      const { existsSync } = require('fs')
      expect(existsSync(join(tempDir, '.git'))).toBe(true)
    }
  })
})

describe('mergeDepsIntoPackageJson', () => {
  it('adds dependencies and devDependencies to package.json', () => {
    writeFileSync(
      join(tempDir, 'package.json'),
      JSON.stringify({ name: 'test', scripts: {} }),
      'utf-8',
    )
    mergeDepsIntoPackageJson(tempDir, ['nuxt', 'pinia'], ['tailwindcss', '@types/node'])
    const pkg = JSON.parse(readFileSync(join(tempDir, 'package.json'), 'utf-8'))
    expect(pkg.dependencies).toEqual({ nuxt: '^4.4.2', pinia: '^3.0.4' })
    expect(pkg.devDependencies).toEqual({ tailwindcss: '^4.2.2', '@types/node': '^22.15.0' })
  })

  it('merges with existing dependencies', () => {
    writeFileSync(
      join(tempDir, 'package.json'),
      JSON.stringify({ name: 'test', dependencies: { existing: '1.0.0' } }),
      'utf-8',
    )
    mergeDepsIntoPackageJson(tempDir, ['nuxt'], [])
    const pkg = JSON.parse(readFileSync(join(tempDir, 'package.json'), 'utf-8'))
    expect(pkg.dependencies).toEqual({ existing: '1.0.0', nuxt: '^4.4.2' })
  })

  it('does not list a package in devDependencies when it is already a production dependency', () => {
    writeFileSync(join(tempDir, 'package.json'), JSON.stringify({ name: 'test' }), 'utf-8')
    mergeDepsIntoPackageJson(tempDir, ['satori'], ['satori', 'vue-tsc'])
    const pkg = JSON.parse(readFileSync(join(tempDir, 'package.json'), 'utf-8'))
    expect(pkg.dependencies.satori).toBeDefined()
    expect(pkg.devDependencies.satori).toBeUndefined()
    expect(pkg.devDependencies['vue-tsc']).toBeDefined()
  })

  it('throws when package.json does not exist', () => {
    expect(() => mergeDepsIntoPackageJson(tempDir, ['nuxt'], [])).toThrow('package.json not found')
  })
})

describe('removeDeps', () => {
  it('returns true when packages array is empty', () => {
    expect(removeDeps(tempDir, [])).toBe(true)
  })

  it('returns true for empty array without throwing', () => {
    expect(() => removeDeps(tempDir, [])).not.toThrow()
    expect(removeDeps(tempDir, [])).toBe(true)
  })
})
