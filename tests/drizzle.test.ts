import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import { tmpdir } from 'os'
import { drizzleModule } from '../src/modules/drizzle/index.js'
import type { ProjectContext } from '../src/modules/types.js'

let tempDir: string

function makeCtx(overrides: Partial<ProjectContext> = {}): ProjectContext {
  const base: ProjectContext = {
    name: 'test-project',
    targetDir: tempDir,
    selectedModules: ['base', 'drizzle'],
    variables: {
      projectName: 'test-project',
      year: '2024',
      dbName: 'test_db',
    },
  }
  return Object.assign(base, overrides)
}

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-drizzle-'))
  // The drizzle module reads/writes package.json — provide a minimal one
  writeFileSync(
    join(tempDir, 'package.json'),
    JSON.stringify({
      name: 'test-project',
      scripts: { dev: 'nuxt dev', build: 'nuxt build' },
    }, null, 2),
    'utf-8',
  )
})

afterEach(() => {
  try {
    if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true, force: true })
  } catch { /* best-effort cleanup */ }
})

describe('drizzleModule', () => {
  it('has the correct id and metadata', () => {
    expect(drizzleModule.id).toBe('drizzle')
    expect(typeof drizzleModule.name).toBe('string')
    expect(typeof drizzleModule.description).toBe('string')
  })

  it('depends on pg (not postgres)', () => {
    expect(drizzleModule.deps).toContain('pg')
    expect(drizzleModule.deps).not.toContain('postgres')
  })

  it('has @types/pg as a devDep', () => {
    expect(drizzleModule.devDeps).toContain('@types/pg')
  })

  it('apply() creates server/db/client.ts', async () => {
    await drizzleModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'server', 'db', 'client.ts'))).toBe(true)
  })

  it('apply() creates server/db/migrate.ts', async () => {
    await drizzleModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'server', 'db', 'migrate.ts'))).toBe(true)
  })

  it('apply() creates drizzle.config.ts', async () => {
    await drizzleModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'drizzle.config.ts'))).toBe(true)
  })

  it('apply() creates server/db/schema/index.ts', async () => {
    await drizzleModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'server', 'db', 'schema', 'index.ts'))).toBe(true)
  })

  it('client.ts uses pg Pool, not postgres package', async () => {
    await drizzleModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, 'server', 'db', 'client.ts'), 'utf-8')
    expect(content).toContain("from 'pg'")
    expect(content).toContain('Pool')
    expect(content).not.toContain("from 'postgres'")
  })

  it('client.ts uses drizzle-orm/node-postgres', async () => {
    await drizzleModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, 'server', 'db', 'client.ts'), 'utf-8')
    expect(content).toContain("drizzle-orm/node-postgres")
  })

  it('migrate.ts uses pg Pool', async () => {
    await drizzleModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, 'server', 'db', 'migrate.ts'), 'utf-8')
    expect(content).toContain('Pool')
    expect(content).toContain("from 'pg'")
  })

  it('apply() injects db:generate script into package.json', async () => {
    await drizzleModule.apply(makeCtx())
    const pkg = JSON.parse(readFileSync(join(tempDir, 'package.json'), 'utf-8'))
    expect(pkg.scripts['db:generate']).toBe('drizzle-kit generate')
  })

  it('apply() injects db:migrate script into package.json', async () => {
    await drizzleModule.apply(makeCtx())
    const pkg = JSON.parse(readFileSync(join(tempDir, 'package.json'), 'utf-8'))
    expect(pkg.scripts['db:migrate']).toBe('bun run server/db/migrate.ts')
  })

  it('apply() injects db:push script into package.json', async () => {
    await drizzleModule.apply(makeCtx())
    const pkg = JSON.parse(readFileSync(join(tempDir, 'package.json'), 'utf-8'))
    expect(pkg.scripts['db:push']).toBe('drizzle-kit push')
  })

  it('apply() preserves existing scripts in package.json', async () => {
    await drizzleModule.apply(makeCtx())
    const pkg = JSON.parse(readFileSync(join(tempDir, 'package.json'), 'utf-8'))
    expect(pkg.scripts['dev']).toBe('nuxt dev')
    expect(pkg.scripts['build']).toBe('nuxt build')
  })

  it('apply() appends DATABASE_URL to .env.example', async () => {
    await drizzleModule.apply(makeCtx())
    const env = readFileSync(join(tempDir, '.env.example'), 'utf-8')
    expect(env).toContain('DATABASE_URL=')
    expect(env).toContain('test_db')
  })

  it('apply() does not add duplicate db scripts when called twice', async () => {
    const ctx = makeCtx()
    await drizzleModule.apply(ctx)
    await drizzleModule.apply(ctx)
    const pkg = JSON.parse(readFileSync(join(tempDir, 'package.json'), 'utf-8'))
    const keys = Object.keys(pkg.scripts).filter((k) => k.startsWith('db:'))
    const dbGenerateCount = keys.filter((k) => k === 'db:generate').length
    expect(dbGenerateCount).toBe(1)
  })
})
