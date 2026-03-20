import { afterEach, beforeEach, describe, expect, it } from 'bun:test'
import { existsSync, mkdtempSync, rmSync } from 'fs'
import { join } from 'pathe'
import { tmpdir } from 'os'
import {
  deletePreset,
  getPreset,
  getPresetsFilePath,
  listPresets,
  savePreset,
} from '../src/utils/presets.js'

const originalEnv = process.env

let tempDir: string

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-presets-'))
  process.env.PROJECT_GEN_PRESETS_FILE = join(tempDir, 'presets.json')
})

afterEach(() => {
  process.env = { ...originalEnv }
  try {
    if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true, force: true })
  } catch { /* best-effort cleanup */ }
})

describe('presets', () => {
  it('listPresets returns empty when no presets exist', () => {
    const presets = listPresets()
    expect(Array.isArray(presets)).toBe(true)
    expect(presets.length).toBe(0)
  })

  it('getPreset returns null for unknown preset', () => {
    expect(getPreset('nonexistent')).toBeNull()
  })

  it('savePreset and getPreset work', () => {
    savePreset('saas', ['drizzle', 'auth', 'docker'])
    const mods = getPreset('saas')
    expect(mods).not.toBeNull()
    expect(mods).toEqual(['drizzle', 'auth', 'docker'])
  })

  it('savePreset filters empty module names', () => {
    savePreset('test', ['a', '', 'b', '  ', 'c'])
    expect(getPreset('test')).toEqual(['a', 'b', 'c'])
  })

  it('listPresets returns saved presets', () => {
    savePreset('saas', ['drizzle', 'auth'])
    savePreset('blog', ['seo', 'nuxt-image'])
    const presets = listPresets()
    expect(presets.length).toBe(2)
    const saas = presets.find((p) => p.name === 'saas')
    const blog = presets.find((p) => p.name === 'blog')
    expect(saas?.modules).toEqual(['drizzle', 'auth'])
    expect(blog?.modules).toEqual(['seo', 'nuxt-image'])
  })

  it('deletePreset removes a preset', () => {
    savePreset('todelete', ['drizzle'])
    expect(getPreset('todelete')).not.toBeNull()
    const removed = deletePreset('todelete')
    expect(removed).toBe(true)
    expect(getPreset('todelete')).toBeNull()
  })

  it('deletePreset returns false for unknown preset', () => {
    expect(deletePreset('unknown')).toBe(false)
  })

  it('getPresetsFilePath returns a string path', () => {
    const path = getPresetsFilePath()
    expect(typeof path).toBe('string')
    expect(path).toContain('presets.json')
  })
})
