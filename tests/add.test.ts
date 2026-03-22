import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { existsSync, mkdtempSync, rmSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import { tmpdir } from 'os'
import { detectNuxtProject, isModuleLikelyInstalled } from '../src/commands/add.js'
import { ensureDir } from '../src/utils/files.js'

let tempDir: string

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-add-'))
})

afterEach(() => {
  try {
    if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true, force: true })
  } catch { /* best-effort cleanup */ }
})

describe('detectNuxtProject', () => {
  it('returns null when nuxt.config.ts is missing', () => {
    writeFileSync(join(tempDir, 'package.json'), JSON.stringify({ name: 'my-app' }), 'utf-8')
    expect(detectNuxtProject(tempDir)).toBeNull()
  })

  it('returns null when package.json is missing', () => {
    writeFileSync(join(tempDir, 'nuxt.config.ts'), 'export default {}', 'utf-8')
    expect(detectNuxtProject(tempDir)).toBeNull()
  })

  it('returns null for an empty directory', () => {
    expect(detectNuxtProject(tempDir)).toBeNull()
  })

  it('returns the project name when both files exist', () => {
    writeFileSync(join(tempDir, 'nuxt.config.ts'), 'export default {}', 'utf-8')
    writeFileSync(join(tempDir, 'package.json'), JSON.stringify({ name: 'my-nuxt-app' }), 'utf-8')
    const result = detectNuxtProject(tempDir)
    expect(result).not.toBeNull()
    expect(result?.name).toBe('my-nuxt-app')
  })

  it('returns "unknown" when package.json has no name field', () => {
    writeFileSync(join(tempDir, 'nuxt.config.ts'), 'export default {}', 'utf-8')
    writeFileSync(join(tempDir, 'package.json'), JSON.stringify({ version: '1.0.0' }), 'utf-8')
    const result = detectNuxtProject(tempDir)
    expect(result?.name).toBe('unknown')
  })

  it('returns null when package.json is invalid JSON', () => {
    writeFileSync(join(tempDir, 'nuxt.config.ts'), 'export default {}', 'utf-8')
    writeFileSync(join(tempDir, 'package.json'), 'not valid json {{{', 'utf-8')
    expect(detectNuxtProject(tempDir)).toBeNull()
  })
})

describe('isModuleLikelyInstalled', () => {
  it('returns false for an empty directory', () => {
    expect(isModuleLikelyInstalled('drizzle', tempDir)).toBe(false)
  })

  it('detects drizzle via drizzle.config.ts', () => {
    writeFileSync(join(tempDir, 'drizzle.config.ts'), 'export default {}', 'utf-8')
    expect(isModuleLikelyInstalled('drizzle', tempDir)).toBe(true)
  })

  it('detects drizzle via server/db/client.ts', () => {
    ensureDir(join(tempDir, 'server', 'db'))
    writeFileSync(join(tempDir, 'server', 'db', 'client.ts'), '', 'utf-8')
    expect(isModuleLikelyInstalled('drizzle', tempDir)).toBe(true)
  })

  it('detects auth via server/utils/auth.ts', () => {
    ensureDir(join(tempDir, 'server', 'utils'))
    writeFileSync(join(tempDir, 'server', 'utils', 'auth.ts'), '', 'utf-8')
    expect(isModuleLikelyInstalled('auth', tempDir)).toBe(true)
  })

  it('returns false for auth when marker is absent', () => {
    expect(isModuleLikelyInstalled('auth', tempDir)).toBe(false)
  })

  it('returns false for redis when nuxt.config.ts is absent', () => {
    expect(isModuleLikelyInstalled('redis', tempDir)).toBe(false)
  })

  it('detects redis via REDIS_HOST in nuxt.config.ts', () => {
    writeFileSync(join(tempDir, 'nuxt.config.ts'), "nitro: { storage: { cache: { host: process.env.REDIS_HOST } } }", 'utf-8')
    expect(isModuleLikelyInstalled('redis', tempDir)).toBe(true)
  })

  it('returns false for nuxt-ui when nuxt.config.ts is absent', () => {
    expect(isModuleLikelyInstalled('nuxt-ui', tempDir)).toBe(false)
  })

  it('detects nuxt-ui via @nuxt/ui string in nuxt.config.ts', () => {
    writeFileSync(join(tempDir, 'nuxt.config.ts'), "modules: ['@nuxt/ui']", 'utf-8')
    expect(isModuleLikelyInstalled('nuxt-ui', tempDir)).toBe(true)
  })

  it('detects resend via server/utils/email.ts', () => {
    ensureDir(join(tempDir, 'server', 'utils'))
    writeFileSync(join(tempDir, 'server', 'utils', 'email.ts'), '', 'utf-8')
    expect(isModuleLikelyInstalled('resend', tempDir)).toBe(true)
  })

  it('returns false for resend when marker is absent', () => {
    expect(isModuleLikelyInstalled('resend', tempDir)).toBe(false)
  })

  it('detects sentry via sentry.client.config.ts', () => {
    writeFileSync(join(tempDir, 'sentry.client.config.ts'), '', 'utf-8')
    expect(isModuleLikelyInstalled('sentry', tempDir)).toBe(true)
  })

  it('returns false for sentry when marker is absent', () => {
    expect(isModuleLikelyInstalled('sentry', tempDir)).toBe(false)
  })

  it('detects r2 via server/utils/r2.ts', () => {
    ensureDir(join(tempDir, 'server', 'utils'))
    writeFileSync(join(tempDir, 'server', 'utils', 'r2.ts'), '', 'utf-8')
    expect(isModuleLikelyInstalled('r2', tempDir)).toBe(true)
  })

  it('detects docker via Dockerfile', () => {
    writeFileSync(join(tempDir, 'Dockerfile'), '', 'utf-8')
    expect(isModuleLikelyInstalled('docker', tempDir)).toBe(true)
  })

  it('detects docker via docker-compose.yml', () => {
    writeFileSync(join(tempDir, 'docker-compose.yml'), '', 'utf-8')
    expect(isModuleLikelyInstalled('docker', tempDir)).toBe(true)
  })

  it('detects docker via docker-compose.dev.yml', () => {
    writeFileSync(join(tempDir, 'docker-compose.dev.yml'), '', 'utf-8')
    expect(isModuleLikelyInstalled('docker', tempDir)).toBe(true)
  })

  it('detects i18n via i18n/i18n.config.ts', () => {
    ensureDir(join(tempDir, 'i18n'))
    writeFileSync(join(tempDir, 'i18n', 'i18n.config.ts'), '', 'utf-8')
    expect(isModuleLikelyInstalled('i18n', tempDir)).toBe(true)
  })

  it('detects i18n via i18n/lang directory', () => {
    ensureDir(join(tempDir, 'i18n', 'lang'))
    expect(isModuleLikelyInstalled('i18n', tempDir)).toBe(true)
  })

  it('detects password-reset via server/db/schema/password-reset-tokens.ts', () => {
    ensureDir(join(tempDir, 'server', 'db', 'schema'))
    writeFileSync(join(tempDir, 'server', 'db', 'schema', 'password-reset-tokens.ts'), '', 'utf-8')
    expect(isModuleLikelyInstalled('password-reset', tempDir)).toBe(true)
  })

  it('detects nuxt-image via @nuxt/image in nuxt.config.ts', () => {
    writeFileSync(join(tempDir, 'nuxt.config.ts'), "modules: ['@nuxt/image']", 'utf-8')
    expect(isModuleLikelyInstalled('nuxt-image', tempDir)).toBe(true)
  })

  it('detects rate-limit via server/middleware/rate-limit.ts', () => {
    ensureDir(join(tempDir, 'server', 'middleware'))
    writeFileSync(join(tempDir, 'server', 'middleware', 'rate-limit.ts'), '', 'utf-8')
    expect(isModuleLikelyInstalled('rate-limit', tempDir)).toBe(true)
  })

  it('detects seo via @nuxtjs/seo in nuxt.config.ts', () => {
    writeFileSync(join(tempDir, 'nuxt.config.ts'), "modules: ['@nuxtjs/seo']", 'utf-8')
    expect(isModuleLikelyInstalled('seo', tempDir)).toBe(true)
  })

  it('detects pwa via @vite-pwa/nuxt in nuxt.config.ts', () => {
    writeFileSync(join(tempDir, 'nuxt.config.ts'), "modules: ['@vite-pwa/nuxt']", 'utf-8')
    expect(isModuleLikelyInstalled('pwa', tempDir)).toBe(true)
  })

  it('detects lemonsqueezy via server/utils/lemonsqueezy.ts', () => {
    ensureDir(join(tempDir, 'server', 'utils'))
    writeFileSync(join(tempDir, 'server', 'utils', 'lemonsqueezy.ts'), '', 'utf-8')
    expect(isModuleLikelyInstalled('lemonsqueezy', tempDir)).toBe(true)
  })

  it('returns false for an unknown module id', () => {
    expect(isModuleLikelyInstalled('unknown-module', tempDir)).toBe(false)
  })

  it('detects cron via server/tasks/cleanup.ts', () => {
    ensureDir(join(tempDir, 'server', 'tasks'))
    writeFileSync(join(tempDir, 'server', 'tasks', 'cleanup.ts'), '', 'utf-8')
    expect(isModuleLikelyInstalled('cron', tempDir)).toBe(true)
  })

  it('returns false for cron when marker is absent', () => {
    expect(isModuleLikelyInstalled('cron', tempDir)).toBe(false)
  })

  it('detects stripe via server/utils/stripe.ts', () => {
    ensureDir(join(tempDir, 'server', 'utils'))
    writeFileSync(join(tempDir, 'server', 'utils', 'stripe.ts'), '', 'utf-8')
    expect(isModuleLikelyInstalled('stripe', tempDir)).toBe(true)
  })

  it('returns false for stripe when marker is absent', () => {
    expect(isModuleLikelyInstalled('stripe', tempDir)).toBe(false)
  })

  it('detects layout-landing via marker in app/pages/index.vue', () => {
    ensureDir(join(tempDir, 'app/pages'))
    writeFileSync(join(tempDir, 'app/pages', 'index.vue'), '<!-- project-gen:layout-landing -->\n<template>', 'utf-8')
    expect(isModuleLikelyInstalled('layout-landing', tempDir)).toBe(true)
  })

  it('returns false for layout-landing when marker is absent', () => {
    ensureDir(join(tempDir, 'app/pages'))
    writeFileSync(join(tempDir, 'app/pages', 'index.vue'), '<template><div>base page</div></template>', 'utf-8')
    expect(isModuleLikelyInstalled('layout-landing', tempDir)).toBe(false)
  })

  it('detects layout-auth via marker in app/pages/login.vue', () => {
    ensureDir(join(tempDir, 'app/pages'))
    writeFileSync(join(tempDir, 'app/pages', 'login.vue'), '<!-- project-gen:layout-auth -->\n<template>', 'utf-8')
    expect(isModuleLikelyInstalled('layout-auth', tempDir)).toBe(true)
  })

  it('returns false for layout-auth when marker is absent', () => {
    expect(isModuleLikelyInstalled('layout-auth', tempDir)).toBe(false)
  })

  it('detects layout-dashboard via marker in app/layouts/dashboard.vue', () => {
    ensureDir(join(tempDir, 'app/layouts'))
    writeFileSync(join(tempDir, 'app/layouts', 'dashboard.vue'), '<!-- project-gen:layout-dashboard -->\n<template>', 'utf-8')
    expect(isModuleLikelyInstalled('layout-dashboard', tempDir)).toBe(true)
  })

  it('returns false for layout-dashboard when marker is absent', () => {
    expect(isModuleLikelyInstalled('layout-dashboard', tempDir)).toBe(false)
  })
})
