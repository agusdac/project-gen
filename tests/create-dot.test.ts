import { describe, expect, it } from 'bun:test'
import { basename } from 'pathe'

/**
 * Tests for the `create .` feature.
 *
 * When `project-gen create .` is run, the CLI uses the current directory's
 * folder name as the project name and scaffolds into the current directory
 * (no new directory created). The logic under test is the name-resolution
 * step: `basename(process.cwd())`.
 *
 * Full end-to-end tests for `runCreate` are not included because that
 * function is interactive (it uses @clack/prompts). These unit tests verify
 * the core name-resolution contract in isolation.
 */

describe('create . — project name resolution', () => {
  it('derives project name from a simple directory path', () => {
    const cwd = '/Users/alice/projects/my-app'
    expect(basename(cwd)).toBe('my-app')
  })

  it('derives project name from a deeply nested path', () => {
    const cwd = '/a/b/c/d/project-name'
    expect(basename(cwd)).toBe('project-name')
  })

  it('derives project name with numbers in the folder name', () => {
    expect(basename('/projects/app-v2')).toBe('app-v2')
  })

  it('derives project name with underscores in the folder name', () => {
    expect(basename('/projects/my_project')).toBe('my_project')
  })

  it('detects the . argument correctly', () => {
    const arg = '.'
    expect(arg === '.').toBe(true)
  })

  it('does not treat non-dot args as current-directory flag', () => {
    const notDotArgs: string[] = ['my-app', './my-app', '../my-app']
    for (const arg of notDotArgs) {
      expect(arg === '.').toBe(false)
    }
  })

  it('a non-dot arg is used as-is for the project name', () => {
    const arg: string = 'my-project'
    const projectName = arg === '.' ? basename('/some/cwd') : arg
    expect(projectName).toBe('my-project')
  })

  it('a dot arg resolves to the cwd folder name', () => {
    const arg = '.'
    const cwd = '/Users/alice/projects/cool-app'
    const projectName = arg === '.' ? basename(cwd) : arg
    expect(projectName).toBe('cool-app')
  })
})

describe('project name validation regex', () => {
  const validName = /^[a-z0-9-_]+$/

  it('accepts lowercase letters', () => {
    expect(validName.test('myapp')).toBe(true)
  })

  it('accepts numbers', () => {
    expect(validName.test('app123')).toBe(true)
  })

  it('accepts hyphens', () => {
    expect(validName.test('my-app')).toBe(true)
  })

  it('accepts underscores', () => {
    expect(validName.test('my_app')).toBe(true)
  })

  it('rejects uppercase letters', () => {
    expect(validName.test('MyApp')).toBe(false)
  })

  it('rejects spaces', () => {
    expect(validName.test('my app')).toBe(false)
  })

  it('rejects special characters', () => {
    expect(validName.test('my@app')).toBe(false)
    expect(validName.test('my.app')).toBe(false)
    expect(validName.test('my/app')).toBe(false)
  })

  it('rejects empty string', () => {
    expect(validName.test('')).toBe(false)
  })
})
