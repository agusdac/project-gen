import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import { tmpdir } from 'os'
import { cronModule } from '../src/modules/cron/index.js'
import type { ProjectContext } from '../src/modules/types.js'

let tempDir: string

const CONFIG_PLACEHOLDER = '// GEN_CONFIG_PLACEHOLDER'

function makeNuxtConfig(): string {
  return `export default defineNuxtConfig({
  modules: ['@pinia/nuxt'],

  ${CONFIG_PLACEHOLDER}
})`
}

function makeCtx(overrides: Partial<ProjectContext> = {}): ProjectContext {
  const base: ProjectContext = {
    name: 'test-project',
    targetDir: tempDir,
    selectedModules: ['base', 'cron'],
    variables: {
      projectName: 'test-project',
      year: '2024',
    },
  }
  return Object.assign(base, overrides)
}

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-cron-'))
  writeFileSync(join(tempDir, 'nuxt.config.ts'), makeNuxtConfig(), 'utf-8')
})

afterEach(() => {
  try {
    if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true, force: true })
  } catch { /* best-effort cleanup */ }
})

describe('cronModule', () => {
  it('has the correct id and metadata', () => {
    expect(cronModule.id).toBe('cron')
    expect(typeof cronModule.name).toBe('string')
    expect(typeof cronModule.description).toBe('string')
  })

  it('has category Infra', () => {
    expect(cronModule.category).toBe('Infra')
  })

  it('has a nextSteps string', () => {
    expect(typeof cronModule.nextSteps).toBe('string')
  })

  it('apply() creates server/tasks/cleanup.ts', async () => {
    await cronModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'server', 'tasks', 'cleanup.ts'))).toBe(true)
  })

  it('apply() injects nitro config with scheduledTasks', async () => {
    await cronModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, 'nuxt.config.ts'), 'utf-8')
    expect(content).toContain('scheduledTasks')
    expect(content).toContain("'cleanup'")
  })
})
