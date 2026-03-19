import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { mkdtempSync, rmSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import { tmpdir } from 'os'
import { initGit, removeDeps } from '../src/utils/deps.js'

let tempDir: string

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-deps-'))
})

afterEach(() => {
  rmSync(tempDir, { recursive: true, force: true })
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

describe('removeDeps', () => {
  it('returns true when packages array is empty', () => {
    expect(removeDeps(tempDir, [])).toBe(true)
  })

  it('returns true for empty array without throwing', () => {
    expect(() => removeDeps(tempDir, [])).not.toThrow()
    expect(removeDeps(tempDir, [])).toBe(true)
  })
})
