import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import { tmpdir } from 'os'
import { sentryModule } from '../src/modules/sentry/index.js'
import type { ProjectContext } from '../src/modules/types.js'

let tempDir: string

const MODULES_PLACEHOLDER = '// GEN_MODULES_PLACEHOLDER'
const CONFIG_PLACEHOLDER = '// GEN_CONFIG_PLACEHOLDER'

function makeNuxtConfig(): string {
  return `export default defineNuxtConfig({
  modules: [
    ${MODULES_PLACEHOLDER}
  ],

  ${CONFIG_PLACEHOLDER}
})`
}

function makeCtx(overrides: Partial<ProjectContext> = {}): ProjectContext {
  const base: ProjectContext = {
    name: 'test-project',
    targetDir: tempDir,
    selectedModules: ['base', 'sentry'],
    variables: { projectName: 'test-project', year: '2024' },
  }
  return Object.assign(base, overrides)
}

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-sentry-'))
  writeFileSync(join(tempDir, 'nuxt.config.ts'), makeNuxtConfig(), 'utf-8')
})

afterEach(() => {
  try {
    if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true, force: true })
  } catch { /* best-effort cleanup */ }
})

describe('sentryModule', () => {
  it('has id "sentry"', () => {
    expect(sentryModule.id).toBe('sentry')
  })

  it('has a name and description', () => {
    expect(typeof sentryModule.name).toBe('string')
    expect(sentryModule.name.length).toBeGreaterThan(0)
    expect(typeof sentryModule.description).toBe('string')
    expect(sentryModule.description.length).toBeGreaterThan(0)
  })

  it('has @sentry/nuxt as a dependency', () => {
    expect(sentryModule.deps).toContain('@sentry/nuxt')
  })

  it('has a nextSteps string', () => {
    expect(typeof sentryModule.nextSteps).toBe('string')
    expect(sentryModule.nextSteps!.length).toBeGreaterThan(0)
  })

  it('apply() creates sentry.client.config.ts', async () => {
    await sentryModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'sentry.client.config.ts'))).toBe(true)
  })

  it('apply() creates sentry.server.config.ts', async () => {
    await sentryModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'sentry.server.config.ts'))).toBe(true)
  })

  it('sentry.client.config.ts initialises Sentry with the DSN', async () => {
    await sentryModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, 'sentry.client.config.ts'), 'utf-8')
    expect(content).toContain('Sentry.init')
    expect(content).toContain('SENTRY_DSN')
  })

  it('sentry.server.config.ts uses process.env for the DSN', async () => {
    await sentryModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, 'sentry.server.config.ts'), 'utf-8')
    expect(content).toContain('process.env.SENTRY_DSN')
  })

  it('apply() injects @sentry/nuxt/module into nuxt.config.ts', async () => {
    await sentryModule.apply(makeCtx())
    const config = readFileSync(join(tempDir, 'nuxt.config.ts'), 'utf-8')
    expect(config).toContain('@sentry/nuxt/module')
  })

  it('apply() injects sentry config block into nuxt.config.ts', async () => {
    await sentryModule.apply(makeCtx())
    const config = readFileSync(join(tempDir, 'nuxt.config.ts'), 'utf-8')
    expect(config).toContain('sentry:')
    expect(config).toContain('SENTRY_DSN')
  })

  it('apply() does not duplicate the sentry config block when called twice', async () => {
    const ctx = makeCtx()
    await sentryModule.apply(ctx)
    await sentryModule.apply(ctx)
    const config = readFileSync(join(tempDir, 'nuxt.config.ts'), 'utf-8')
    const count = (config.match(/sentry:/g) ?? []).length
    expect(count).toBe(1)
  })

  it('apply() appends SENTRY_DSN to .env.example', async () => {
    await sentryModule.apply(makeCtx())
    const env = readFileSync(join(tempDir, '.env.example'), 'utf-8')
    expect(env).toContain('SENTRY_DSN=')
  })

  it('apply() appends SENTRY_AUTH_TOKEN to .env.example', async () => {
    await sentryModule.apply(makeCtx())
    const env = readFileSync(join(tempDir, '.env.example'), 'utf-8')
    expect(env).toContain('SENTRY_AUTH_TOKEN=')
  })

  it('apply() does not duplicate env vars when called twice', async () => {
    const ctx = makeCtx()
    await sentryModule.apply(ctx)
    await sentryModule.apply(ctx)
    const env = readFileSync(join(tempDir, '.env.example'), 'utf-8')
    const count = (env.match(/SENTRY_DSN/g) ?? []).length
    expect(count).toBe(1)
  })
})
