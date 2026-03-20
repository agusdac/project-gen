import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import { tmpdir } from 'os'
import { resendModule } from '../src/modules/resend/index.js'
import type { ProjectContext } from '../src/modules/types.js'

let tempDir: string

function makeCtx(overrides: Partial<ProjectContext> = {}): ProjectContext {
  const base: ProjectContext = {
    name: 'test-project',
    targetDir: tempDir,
    selectedModules: ['base', 'resend'],
    variables: { projectName: 'test-project', year: '2024' },
  }
  return Object.assign(base, overrides)
}

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-resend-'))
})

afterEach(() => {
  try {
    if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true, force: true })
  } catch { /* best-effort cleanup */ }
})

describe('resendModule', () => {
  it('has id "resend"', () => {
    expect(resendModule.id).toBe('resend')
  })

  it('has a name and description', () => {
    expect(typeof resendModule.name).toBe('string')
    expect(resendModule.name.length).toBeGreaterThan(0)
    expect(typeof resendModule.description).toBe('string')
    expect(resendModule.description.length).toBeGreaterThan(0)
  })

  it('has resend as a dependency', () => {
    expect(resendModule.deps).toContain('resend')
  })

  it('has a nextSteps string', () => {
    expect(typeof resendModule.nextSteps).toBe('string')
    expect(resendModule.nextSteps!.length).toBeGreaterThan(0)
  })

  it('apply() creates server/utils/email.ts', async () => {
    await resendModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'server', 'utils', 'email.ts'))).toBe(true)
  })

  it('apply() creates server/api/contact.post.ts', async () => {
    await resendModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'server', 'api', 'contact.post.ts'))).toBe(true)
  })

  it('email.ts imports from resend', async () => {
    await resendModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, 'server', 'utils', 'email.ts'), 'utf-8')
    expect(content).toContain("from 'resend'")
  })

  it('email.ts exports sendEmail function', async () => {
    await resendModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, 'server', 'utils', 'email.ts'), 'utf-8')
    expect(content).toContain('sendEmail')
  })

  it('contact.post.ts imports sendEmail', async () => {
    await resendModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, 'server', 'api', 'contact.post.ts'), 'utf-8')
    expect(content).toContain('sendEmail')
  })

  it('apply() appends RESEND_API_KEY to .env.example', async () => {
    await resendModule.apply(makeCtx())
    const env = readFileSync(join(tempDir, '.env.example'), 'utf-8')
    expect(env).toContain('RESEND_API_KEY=')
  })

  it('apply() appends EMAIL_FROM to .env.example', async () => {
    await resendModule.apply(makeCtx())
    const env = readFileSync(join(tempDir, '.env.example'), 'utf-8')
    expect(env).toContain('EMAIL_FROM=')
  })

  it('apply() does not duplicate env vars when called twice', async () => {
    const ctx = makeCtx()
    await resendModule.apply(ctx)
    await resendModule.apply(ctx)
    const env = readFileSync(join(tempDir, '.env.example'), 'utf-8')
    const count = (env.match(/RESEND_API_KEY/g) ?? []).length
    expect(count).toBe(1)
  })
})
