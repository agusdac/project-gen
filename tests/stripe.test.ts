import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import { tmpdir } from 'os'
import { stripeModule } from '../src/modules/stripe/index.js'
import type { ProjectContext } from '../src/modules/types.js'

let tempDir: string

function makeCtx(overrides: Partial<ProjectContext> = {}): ProjectContext {
  const base: ProjectContext = {
    name: 'test-project',
    targetDir: tempDir,
    selectedModules: ['base', 'stripe'],
    variables: {
      projectName: 'test-project',
      year: '2024',
    },
  }
  return Object.assign(base, overrides)
}

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-stripe-'))
  writeFileSync(join(tempDir, 'package.json'), JSON.stringify({ name: 'test-project' }), 'utf-8')
})

afterEach(() => {
  try {
    if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true, force: true })
  } catch { /* best-effort cleanup */ }
})

describe('stripeModule', () => {
  it('has id "stripe"', () => {
    expect(stripeModule.id).toBe('stripe')
  })

  it('has a name and description', () => {
    expect(typeof stripeModule.name).toBe('string')
    expect(typeof stripeModule.description).toBe('string')
  })

  it('has stripe as a dependency', () => {
    expect(stripeModule.deps).toContain('stripe')
  })

  it('has a nextSteps string', () => {
    expect(typeof stripeModule.nextSteps).toBe('string')
  })

  it('apply() creates server/utils/stripe.ts', async () => {
    await stripeModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'server', 'utils', 'stripe.ts'))).toBe(true)
  })

  it('apply() creates server/api/webhooks/stripe.post.ts', async () => {
    await stripeModule.apply(makeCtx())
    expect(existsSync(join(tempDir, 'server', 'api', 'webhooks', 'stripe.post.ts'))).toBe(true)
  })

  it('stripe.ts exports getStripe', async () => {
    await stripeModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, 'server', 'utils', 'stripe.ts'), 'utf-8')
    expect(content).toContain('getStripe')
  })

  it('apply() appends STRIPE_SECRET_KEY to .env.example', async () => {
    await stripeModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, '.env.example'), 'utf-8')
    expect(content).toContain('STRIPE_SECRET_KEY')
  })

  it('apply() appends STRIPE_WEBHOOK_SECRET to .env.example', async () => {
    await stripeModule.apply(makeCtx())
    const content = readFileSync(join(tempDir, '.env.example'), 'utf-8')
    expect(content).toContain('STRIPE_WEBHOOK_SECRET')
  })
})
