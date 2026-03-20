import { describe, expect, it } from 'bun:test'
import {
  ALL_MODULES,
  getModule,
  getOptionalModules,
  resolveModules,
  stripLayoutOnlyFromModuleSelection,
} from '../src/modules/registry.js'

describe('getModule', () => {
  it('returns a module by id', () => {
    const mod = getModule('drizzle')
    expect(mod).toBeDefined()
    expect(mod?.id).toBe('drizzle')
  })

  it('returns undefined for unknown id', () => {
    expect(getModule('does-not-exist')).toBeUndefined()
  })
})

describe('getOptionalModules', () => {
  it('does not include always-included modules', () => {
    const optional = getOptionalModules()
    const hasAlwaysIncluded = optional.some((m) => m.alwaysIncluded)
    expect(hasAlwaysIncluded).toBe(false)
  })

  it('includes drizzle, auth, r2, docker, i18n, redis, nuxt-ui', () => {
    const ids = getOptionalModules().map((m) => m.id)
    expect(ids).toContain('drizzle')
    expect(ids).toContain('auth')
    expect(ids).toContain('r2')
    expect(ids).toContain('docker')
    expect(ids).toContain('i18n')
    expect(ids).toContain('redis')
    expect(ids).toContain('nuxt-ui')
  })
})

describe('stripLayoutOnlyFromModuleSelection', () => {
  it('removes layout module ids and reports what was stripped', () => {
    const { ids, stripped } = stripLayoutOnlyFromModuleSelection(['auth', 'layout-landing', 'i18n'])
    expect(ids).toEqual(['auth', 'i18n'])
    expect(stripped).toEqual(['layout-landing'])
  })
})

describe('resolveModules', () => {
  it('always includes base as the first module', () => {
    const resolved = resolveModules([])
    expect(resolved[0].id).toBe('base')
  })

  it('returns only base when no modules are selected', () => {
    const resolved = resolveModules([])
    expect(resolved.map((m) => m.id)).toEqual(['base'])
  })

  it('includes drizzle when drizzle is selected', () => {
    const ids = resolveModules(['drizzle']).map((m) => m.id)
    expect(ids).toContain('drizzle')
  })

  it('auto-adds drizzle when auth is selected (auth requires drizzle)', () => {
    const ids = resolveModules(['auth']).map((m) => m.id)
    expect(ids).toContain('drizzle')
    expect(ids).toContain('auth')
  })

  it('resolves drizzle before auth when auth is selected', () => {
    const ids = resolveModules(['auth']).map((m) => m.id)
    expect(ids.indexOf('drizzle')).toBeLessThan(ids.indexOf('auth'))
  })

  it('does not produce duplicate modules', () => {
    const ids = resolveModules(['drizzle', 'auth', 'drizzle']).map((m) => m.id)
    const drizzleCount = ids.filter((id) => id === 'drizzle').length
    expect(drizzleCount).toBe(1)
  })

  it('ignores unknown module ids gracefully', () => {
    const resolved = resolveModules(['unknown-module'])
    expect(resolved.map((m) => m.id)).toEqual(['base'])
  })

  it('ignores unknown IDs but resolves valid ones when mixed', () => {
    const resolved = resolveModules(['invalid-module', 'auth', 'typo'])
    const ids = resolved.map((m) => m.id)
    expect(ids).toContain('base')
    expect(ids).toContain('drizzle')
    expect(ids).toContain('auth')
    expect(ids).not.toContain('invalid-module')
    expect(ids).not.toContain('typo')
  })

  it('resolves multiple independent modules', () => {
    const ids = resolveModules(['drizzle', 'redis', 'i18n']).map((m) => m.id)
    expect(ids).toContain('drizzle')
    expect(ids).toContain('redis')
    expect(ids).toContain('i18n')
  })

  it('base is always first even when other modules are selected', () => {
    const ids = resolveModules(['redis', 'drizzle', 'i18n']).map((m) => m.id)
    expect(ids[0]).toBe('base')
  })
})

describe('ALL_MODULES', () => {
  it('every module has a unique id', () => {
    const ids = ALL_MODULES.map((m) => m.id)
    const unique = new Set(ids)
    expect(unique.size).toBe(ids.length)
  })

  it('every module has a name and description', () => {
    for (const mod of ALL_MODULES) {
      expect(typeof mod.name).toBe('string')
      expect(mod.name.length).toBeGreaterThan(0)
      expect(typeof mod.description).toBe('string')
      expect(mod.description.length).toBeGreaterThan(0)
    }
  })

  it('every module has an apply function', () => {
    for (const mod of ALL_MODULES) {
      expect(typeof mod.apply).toBe('function')
    }
  })

  it('every module has deps and devDeps as arrays', () => {
    for (const mod of ALL_MODULES) {
      expect(Array.isArray(mod.deps ?? [])).toBe(true)
      expect(Array.isArray(mod.devDeps ?? [])).toBe(true)
    }
  })
})
