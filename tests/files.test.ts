import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import { tmpdir } from 'os'
import { copyEnvExample, copyTemplateDir, ensureDir, getTemplatesRoot, readFile, writeFile } from '../src/utils/files.js'

let tempDir: string

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-test-'))
})

afterEach(() => {
  try {
    if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true, force: true })
  } catch { /* best-effort cleanup */ }
})

describe('ensureDir', () => {
  it('creates a directory that does not exist', () => {
    const dir = join(tempDir, 'new-dir')
    expect(existsSync(dir)).toBe(false)
    ensureDir(dir)
    expect(existsSync(dir)).toBe(true)
  })

  it('does nothing when the directory already exists', () => {
    ensureDir(tempDir)
    expect(existsSync(tempDir)).toBe(true)
  })

  it('creates nested directories recursively', () => {
    const dir = join(tempDir, 'a', 'b', 'c')
    ensureDir(dir)
    expect(existsSync(dir)).toBe(true)
  })
})

describe('writeFile', () => {
  it('writes content to a new file', () => {
    const filePath = join(tempDir, 'hello.txt')
    writeFile(filePath, 'hello world')
    expect(readFileSync(filePath, 'utf-8')).toBe('hello world')
  })

  it('creates parent directories if they do not exist', () => {
    const filePath = join(tempDir, 'nested', 'dir', 'file.txt')
    writeFile(filePath, 'content')
    expect(existsSync(filePath)).toBe(true)
  })

  it('overwrites an existing file', () => {
    const filePath = join(tempDir, 'file.txt')
    writeFile(filePath, 'first')
    writeFile(filePath, 'second')
    expect(readFileSync(filePath, 'utf-8')).toBe('second')
  })
})

describe('readFile', () => {
  it('returns file content when file exists', () => {
    const filePath = join(tempDir, 'file.txt')
    writeFileSync(filePath, 'test content', 'utf-8')
    expect(readFile(filePath)).toBe('test content')
  })

  it('returns null when file does not exist', () => {
    expect(readFile(join(tempDir, 'nonexistent.txt'))).toBeNull()
  })
})

describe('copyTemplateDir', () => {
  it('copies files and strips .tmpl suffix', () => {
    const srcDir = join(tempDir, 'src')
    const destDir = join(tempDir, 'dest')
    ensureDir(srcDir)
    writeFileSync(join(srcDir, 'hello.txt.tmpl'), 'Hello!', 'utf-8')

    copyTemplateDir(srcDir, destDir, {})

    expect(existsSync(join(destDir, 'hello.txt'))).toBe(true)
    expect(existsSync(join(destDir, 'hello.txt.tmpl'))).toBe(false)
  })

  it('renders template variables during copy', () => {
    const srcDir = join(tempDir, 'src')
    ensureDir(srcDir)
    writeFileSync(join(srcDir, 'name.txt.tmpl'), 'Project: {{projectName}}', 'utf-8')

    copyTemplateDir(srcDir, join(tempDir, 'dest'), { projectName: 'my-app' })

    const content = readFileSync(join(tempDir, 'dest', 'name.txt'), 'utf-8')
    expect(content).toBe('Project: my-app')
  })

  it('copies non-.tmpl files without renaming', () => {
    const srcDir = join(tempDir, 'src')
    ensureDir(srcDir)
    writeFileSync(join(srcDir, 'README.md'), '# Hello', 'utf-8')

    copyTemplateDir(srcDir, join(tempDir, 'dest'), {})

    expect(existsSync(join(tempDir, 'dest', 'README.md'))).toBe(true)
  })

  it('recursively copies nested directories', () => {
    const srcDir = join(tempDir, 'src')
    ensureDir(join(srcDir, 'nested'))
    writeFileSync(join(srcDir, 'nested', 'deep.ts.tmpl'), 'export {}', 'utf-8')

    copyTemplateDir(srcDir, join(tempDir, 'dest'), {})

    expect(existsSync(join(tempDir, 'dest', 'nested', 'deep.ts'))).toBe(true)
  })

  it('does nothing when source directory does not exist', () => {
    const destDir = join(tempDir, 'dest')
    copyTemplateDir(join(tempDir, 'nonexistent'), destDir, {})
    expect(existsSync(destDir)).toBe(false)
  })
})

describe('copyEnvExample', () => {
  it('returns false when .env.example does not exist', () => {
    expect(copyEnvExample(tempDir)).toBe(false)
    expect(existsSync(join(tempDir, '.env'))).toBe(false)
  })

  it('returns false when .env already exists', () => {
    writeFileSync(join(tempDir, '.env.example'), 'FOO=bar', 'utf-8')
    writeFileSync(join(tempDir, '.env'), 'EXISTING=value', 'utf-8')
    expect(copyEnvExample(tempDir)).toBe(false)
    expect(readFileSync(join(tempDir, '.env'), 'utf-8')).toBe('EXISTING=value')
  })

  it('copies .env.example to .env and returns true', () => {
    writeFileSync(join(tempDir, '.env.example'), 'DATABASE_URL=postgres://localhost\nSECRET=abc', 'utf-8')
    expect(copyEnvExample(tempDir)).toBe(true)
    expect(existsSync(join(tempDir, '.env'))).toBe(true)
    expect(readFileSync(join(tempDir, '.env'), 'utf-8')).toBe('DATABASE_URL=postgres://localhost\nSECRET=abc')
  })
})

describe('getTemplatesRoot', () => {
  it('returns a path that ends with "templates"', () => {
    const root = getTemplatesRoot()
    expect(root.endsWith('templates')).toBe(true)
  })

  it('the templates root directory exists', () => {
    expect(existsSync(getTemplatesRoot())).toBe(true)
  })

  it('contains the base template directory', () => {
    expect(existsSync(join(getTemplatesRoot(), 'base'))).toBe(true)
  })

  it('contains the drizzle template directory', () => {
    expect(existsSync(join(getTemplatesRoot(), 'drizzle'))).toBe(true)
  })
})
