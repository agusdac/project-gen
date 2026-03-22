import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import { tmpdir } from 'os'
import { authModule } from '../src/modules/auth/index.js'
import { ensureDir } from '../src/utils/files.js'
import type { ProjectContext } from '../src/modules/types.js'

let tempDir: string

const DRIZZLE_SCHEMA_STUB =
  '// Export all schema tables from this file.\n// Add lines like: export * from \'./your-table.js\'\n'

function makeCtx(overrides: Partial<ProjectContext> = {}): ProjectContext {
  const base: ProjectContext = {
    name: 'test-project',
    targetDir: tempDir,
    selectedModules: ['base', 'drizzle', 'auth'],
    variables: { projectName: 'test-project', year: '2024', dbName: 'test_db' },
  }
  return Object.assign(base, overrides)
}

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-auth-'))
  // Pre-create the drizzle schema index as it would exist after drizzle.apply()
  ensureDir(join(tempDir, 'server', 'db', 'schema'))
  writeFileSync(join(tempDir, 'server', 'db', 'schema', 'index.ts'), DRIZZLE_SCHEMA_STUB, 'utf-8')
})

afterEach(() => {
  try {
    if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true, force: true })
  } catch { /* best-effort cleanup */ }
})

describe('authModule', () => {
  it('has id "auth"', () => {
    expect(authModule.id).toBe('auth')
  })

  it('requires drizzle', () => {
    expect(authModule.requires).toContain('drizzle')
  })

  it('has a nextSteps string', () => {
    expect(typeof authModule.nextSteps).toBe('string')
    expect(authModule.nextSteps!.length).toBeGreaterThan(0)
  })

  it('apply() creates server/utils/auth.ts', async () => {
    await authModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'server', 'utils', 'auth.ts'))).toBe(true)
  })

  it('apply() creates server/middleware/auth.ts', async () => {
    await authModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'server', 'middleware', 'auth.ts'))).toBe(true)
  })

  it('apply() creates app/composables/useAuth.ts', async () => {
    await authModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'app', 'composables', 'useAuth.ts'))).toBe(true)
  })

  it('apply() creates app/composables/useAppToast.ts and app/utils/fetch-error.ts', async () => {
    await authModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'app', 'composables', 'useAppToast.ts'))).toBe(true)
    expect(existsSync(join(tempDir, 'app', 'utils', 'fetch-error.ts'))).toBe(true)
    expect(existsSync(join(tempDir, 'app', 'components', 'AuthToastHost.vue'))).toBe(true)
    const toastSrc = readFileSync(join(tempDir, 'app', 'composables', 'useAppToast.ts'), 'utf-8')
    expect(toastSrc).toContain('useState')
    expect(toastSrc).not.toContain('useToast')
  })

  it('apply() uses Nuxt UI toast implementation when nuxt-ui is selected', async () => {
    await authModule.apply(
      makeCtx({ selectedModules: ['base', 'drizzle', 'auth', 'nuxt-ui'] }),
    )
    const toastSrc = readFileSync(join(tempDir, 'app', 'composables', 'useAppToast.ts'), 'utf-8')
    expect(toastSrc).toContain('useToast')
    expect(toastSrc).not.toContain('TOAST_STATE_KEY')
  })

  it('apply() creates app/plugins/auth-session.ts', async () => {
    await authModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'app', 'plugins', 'auth-session.ts'))).toBe(true)
  })

  it('apply() creates server/db/schema/users.ts', async () => {
    await authModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'server', 'db', 'schema', 'users.ts'))).toBe(true)
  })

  it('apply() creates server/db/schema/sessions.ts', async () => {
    await authModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'server', 'db', 'schema', 'sessions.ts'))).toBe(true)
  })

  it('apply() appends users export to existing schema index', async () => {
    await authModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, 'server', 'db', 'schema', 'index.ts'), 'utf-8')
    expect(content).toContain("export * from './users.js'")
  })

  it('apply() appends sessions export to existing schema index', async () => {
    await authModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, 'server', 'db', 'schema', 'index.ts'), 'utf-8')
    expect(content).toContain("export * from './sessions.js'")
  })

  it('apply() preserves the existing drizzle stub content in schema index', async () => {
    await authModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, 'server', 'db', 'schema', 'index.ts'), 'utf-8')
    expect(content).toContain('Export all schema tables')
  })

  it('apply() does not duplicate exports when called twice', async () => {
    const ctx = makeCtx()
    await authModule.apply(ctx)
    await authModule.apply(ctx)
    const content = readFileSync(join(tempDir, 'server', 'db', 'schema', 'index.ts'), 'utf-8')
    const usersCount = (content.match(/export \* from '\.\/users\.js'/g) ?? []).length
    expect(usersCount).toBe(1)
  })

  it('apply() creates the schema index if it does not already exist', async () => {
    rmSync(join(tempDir, 'server', 'db', 'schema', 'index.ts'))
    await authModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, 'server', 'db', 'schema', 'index.ts'), 'utf-8')
    expect(content).toContain("export * from './users.js'")
    expect(content).toContain("export * from './sessions.js'")
  })

  it('apply() appends AUTH_SESSION_DURATION_DAYS to .env.example', async () => {
    await authModule.apply(makeCtx())
    const env = readFileSync(join(tempDir, '.env.example'), 'utf-8')
    expect(env).toContain('AUTH_SESSION_DURATION_DAYS=')
  })

  it('apply() does not duplicate env vars when called twice', async () => {
    const ctx = makeCtx()
    await authModule.apply(ctx)
    await authModule.apply(ctx)
    const env = readFileSync(join(tempDir, '.env.example'), 'utf-8')
    const count = (env.match(/AUTH_SESSION_DURATION_DAYS/g) ?? []).length
    expect(count).toBe(1)
  })
})
