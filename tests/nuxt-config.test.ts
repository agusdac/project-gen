import { afterEach, beforeEach, describe, expect, it, spyOn } from 'bun:test'
import { existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import { tmpdir } from 'os'
import { appendEnvExample, injectNuxtConfig, injectNuxtModule, removeNuxtModule } from '../src/utils/nuxt-config.js'

let tempDir: string

const MODULES_PLACEHOLDER = '// GEN_MODULES_PLACEHOLDER'
const CONFIG_PLACEHOLDER = '// GEN_CONFIG_PLACEHOLDER'

function makeNuxtConfig(modules = '', extraContent = ''): string {
  return `export default defineNuxtConfig({
  modules: [
    ${modules ? modules + ',\n    ' : ''}${MODULES_PLACEHOLDER}
  ],

  ${extraContent ? extraContent + '\n\n  ' : ''}${CONFIG_PLACEHOLDER}
})`
}

beforeEach(() => {
  tempDir = mkdtempSync(join(tmpdir(), 'project-gen-nuxt-'))
})

afterEach(() => {
  try {
    if (tempDir && existsSync(tempDir)) rmSync(tempDir, { recursive: true, force: true })
  } catch { /* best-effort cleanup */ }
})

describe('appendEnvExample', () => {
  it('creates the file when it does not exist', () => {
    const path = join(tempDir, '.env.example')
    expect(existsSync(path)).toBe(false)
    appendEnvExample(tempDir, ['FOO=bar'])
    expect(existsSync(path)).toBe(true)
  })

  it('writes the provided lines', () => {
    appendEnvExample(tempDir, ['DATABASE_URL=postgres://localhost/db', 'SECRET=abc'])
    const content = readFileSync(join(tempDir, '.env.example'), 'utf-8')
    expect(content).toContain('DATABASE_URL=postgres://localhost/db')
    expect(content).toContain('SECRET=abc')
  })

  it('appends to an existing file', () => {
    const path = join(tempDir, '.env.example')
    writeFileSync(path, 'EXISTING=value\n', 'utf-8')
    appendEnvExample(tempDir, ['NEW=thing'])
    const content = readFileSync(path, 'utf-8')
    expect(content).toContain('EXISTING=value')
    expect(content).toContain('NEW=thing')
  })

  it('does not duplicate a line whose key already exists', () => {
    const path = join(tempDir, '.env.example')
    writeFileSync(path, 'DATABASE_URL=old_value\n', 'utf-8')
    appendEnvExample(tempDir, ['DATABASE_URL=new_value'])
    const content = readFileSync(path, 'utf-8')
    const matches = content.match(/DATABASE_URL/g) ?? []
    expect(matches.length).toBe(1)
  })

  it('does nothing when all lines already exist', () => {
    const path = join(tempDir, '.env.example')
    writeFileSync(path, 'FOO=bar\nBAZ=qux\n', 'utf-8')
    appendEnvExample(tempDir, ['FOO=anything', 'BAZ=anything'])
    const content = readFileSync(path, 'utf-8')
    expect(content).toBe('FOO=bar\nBAZ=qux\n')
  })
})

describe('injectNuxtModule', () => {
  it('inserts the module name before the placeholder', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    writeFileSync(configPath, makeNuxtConfig(), 'utf-8')
    injectNuxtModule(configPath, '@nuxtjs/i18n')
    const content = readFileSync(configPath, 'utf-8')
    expect(content).toContain("'@nuxtjs/i18n'")
  })

  it('keeps the placeholder after insertion', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    writeFileSync(configPath, makeNuxtConfig(), 'utf-8')
    injectNuxtModule(configPath, '@nuxtjs/i18n')
    const content = readFileSync(configPath, 'utf-8')
    expect(content).toContain(MODULES_PLACEHOLDER)
  })

  it('does not insert a duplicate when called twice with the same module', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    writeFileSync(configPath, makeNuxtConfig(), 'utf-8')
    injectNuxtModule(configPath, '@nuxt/ui')
    injectNuxtModule(configPath, '@nuxt/ui')
    const content = readFileSync(configPath, 'utf-8')
    const matches = content.match(/'@nuxt\/ui'/g) ?? []
    expect(matches.length).toBe(1)
  })

  it('does nothing when the config file does not exist', () => {
    const missing = join(tempDir, 'nonexistent.ts')
    expect(() => injectNuxtModule(missing, '@nuxt/ui')).not.toThrow()
  })

  it('can insert multiple different modules', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    writeFileSync(configPath, makeNuxtConfig(), 'utf-8')
    injectNuxtModule(configPath, '@nuxtjs/i18n')
    injectNuxtModule(configPath, '@nuxt/ui')
    const content = readFileSync(configPath, 'utf-8')
    expect(content).toContain("'@nuxtjs/i18n'")
    expect(content).toContain("'@nuxt/ui'")
  })

  it('falls back to regex when placeholder is missing and injects module', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    const configWithoutPlaceholder = `export default defineNuxtConfig({
  modules: ['@pinia/nuxt'],
  css: ['./app/assets/css/main.css'],
})`
    writeFileSync(configPath, configWithoutPlaceholder, 'utf-8')
    injectNuxtModule(configPath, '@nuxt/ui')
    const content = readFileSync(configPath, 'utf-8')
    expect(content).toContain("'@nuxt/ui'")
    expect(content).toContain("'@pinia/nuxt'")
  })

  it('falls back to regex for empty modules array when placeholder is missing', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    const configWithoutPlaceholder = `export default defineNuxtConfig({
  modules: [],
  css: [],
})`
    writeFileSync(configPath, configWithoutPlaceholder, 'utf-8')
    injectNuxtModule(configPath, '@nuxt/image')
    const content = readFileSync(configPath, 'utf-8')
    expect(content).toContain("'@nuxt/image'")
  })

  it('warns when placeholder is missing and modules array not found', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    writeFileSync(configPath, 'export default { foo: 1 }\n', 'utf-8')
    const warnSpy = spyOn(console, 'warn').mockImplementation(() => {})
    injectNuxtModule(configPath, '@nuxt/ui')
    expect(warnSpy).toHaveBeenCalledWith(
      expect.stringContaining('Could not add module'),
    )
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('GEN_MODULES_PLACEHOLDER'))
    warnSpy.mockRestore()
  })
})

describe('injectNuxtConfig', () => {
  it('inserts the config block after the placeholder', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    writeFileSync(configPath, makeNuxtConfig(), 'utf-8')
    injectNuxtConfig(configPath, `i18n: {\n  defaultLocale: 'en',\n},`)
    const content = readFileSync(configPath, 'utf-8')
    expect(content).toContain('defaultLocale:')
  })

  it('keeps the placeholder after insertion', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    writeFileSync(configPath, makeNuxtConfig(), 'utf-8')
    injectNuxtConfig(configPath, `myKey: true,`)
    const content = readFileSync(configPath, 'utf-8')
    expect(content).toContain(CONFIG_PLACEHOLDER)
  })

  it('does not insert a duplicate block when the first line already exists', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    writeFileSync(configPath, makeNuxtConfig(), 'utf-8')
    const block = `nitro: {\n  preset: 'node',\n},`
    injectNuxtConfig(configPath, block)
    injectNuxtConfig(configPath, block)
    const content = readFileSync(configPath, 'utf-8')
    const matches = content.match(/nitro:/g) ?? []
    expect(matches.length).toBe(1)
  })

  it('does nothing when the config file does not exist', () => {
    const missing = join(tempDir, 'nonexistent.ts')
    expect(() => injectNuxtConfig(missing, 'foo: true,')).not.toThrow()
  })

  it('indents the injected block correctly', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    writeFileSync(configPath, makeNuxtConfig(), 'utf-8')
    injectNuxtConfig(configPath, `myConfig: {\n  value: true,\n},`)
    const content = readFileSync(configPath, 'utf-8')
    expect(content).toContain('  myConfig: {')
  })

  it('does not treat a comment containing the key as a duplicate', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    // A comment mentioning "sentry" should NOT prevent real injection
    const src = makeNuxtConfig('', '// sentry config goes here')
    writeFileSync(configPath, src, 'utf-8')
    injectNuxtConfig(configPath, `sentry: {\n  dsn: process.env.SENTRY_DSN,\n},`)
    const content = readFileSync(configPath, 'utf-8')
    expect(content).toContain('sentry:')
    // The real key should appear exactly once (the comment line is not a key)
    const keyMatches = content.match(/^\s*sentry\s*:/gm) ?? []
    expect(keyMatches.length).toBe(1)
  })

  it('recognises a key with surrounding indentation as a duplicate', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    // Simulate a nuxt.config.ts that already has a nitro: block with different indentation
    const existing = makeNuxtConfig() + '\n  nitro: { ssr: true },\n'
    writeFileSync(configPath, existing, 'utf-8')
    injectNuxtConfig(configPath, `nitro: {\n  preset: 'node',\n},`)
    const content = readFileSync(configPath, 'utf-8')
    const count = (content.match(/nitro:/g) ?? []).length
    expect(count).toBe(1)
  })

  it('falls back to regex when placeholder is missing and injects config block', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    const configWithoutPlaceholder = `export default defineNuxtConfig({
  modules: ['@pinia/nuxt'],
  css: [],
})`
    writeFileSync(configPath, configWithoutPlaceholder, 'utf-8')
    injectNuxtConfig(configPath, `sentry: {\n  dsn: process.env.SENTRY_DSN,\n},`)
    const content = readFileSync(configPath, 'utf-8')
    expect(content).toContain('sentry:')
    expect(content).toContain('SENTRY_DSN')
  })

  it('warns when placeholder is missing and defineNuxtConfig not found', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    writeFileSync(configPath, 'export default { modules: [] }\n', 'utf-8')
    const warnSpy = spyOn(console, 'warn').mockImplementation(() => {})
    injectNuxtConfig(configPath, `foo: { bar: true },`)
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('Could not add'))
    expect(warnSpy).toHaveBeenCalledWith(expect.stringContaining('GEN_CONFIG_PLACEHOLDER'))
    warnSpy.mockRestore()
  })

  it('merges nitro config when redis and cron are both added', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    const configWithPlaceholder = `export default defineNuxtConfig({
  modules: ['@pinia/nuxt', ${CONFIG_PLACEHOLDER.replace('// ', '')}],
  ${CONFIG_PLACEHOLDER}
})`
    writeFileSync(configPath, makeNuxtConfig(), 'utf-8')
    injectNuxtConfig(
      configPath,
      `nitro: {
    storage: {
      cache: { driver: 'redis' },
    },
  },`,
    )
    injectNuxtConfig(
      configPath,
      `nitro: {
    experimental: { tasks: true },
    scheduledTasks: { '0 0 * * *': ['cleanup'] },
  },`,
    )
    const content = readFileSync(configPath, 'utf-8')
    expect(content).toContain('storage:')
    expect(content).toContain('scheduledTasks')
    expect(content).toContain('experimental')
    // No orphan "only comma" line (regression: merge used `,` before nitro `}` when storage already ended with `},`)
    expect(content).not.toMatch(/\n\s+,\s*\n\s+\w/)
    // Nested nitro blocks stay balanced (redis storage/cache + cron tasks)
    expect(content).toContain('cache: {')
    expect(content).toContain("driver: 'redis'")
  })

  it('merges nitro config when cron is applied before redis', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    writeFileSync(configPath, makeNuxtConfig(), 'utf-8')
    injectNuxtConfig(
      configPath,
      `nitro: {
    experimental: { tasks: true },
    scheduledTasks: { '0 0 * * *': ['cleanup'] },
  },`,
    )
    injectNuxtConfig(
      configPath,
      `nitro: {
    storage: {
      cache: { driver: 'redis' },
    },
  },`,
    )
    const content = readFileSync(configPath, 'utf-8')
    expect(content).toContain('storage:')
    expect(content).toContain('scheduledTasks')
    expect(content).not.toMatch(/\n\s+,\s*\n\s+\w/)
  })
})

describe('removeNuxtModule', () => {
  it('removes a module line when called', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    writeFileSync(configPath, makeNuxtConfig("'@nuxt/ui'"), 'utf-8')
    removeNuxtModule(configPath, '@nuxt/ui')
    const content = readFileSync(configPath, 'utf-8')
    expect(content).not.toContain('@nuxt/ui')
    expect(content).toContain(MODULES_PLACEHOLDER)
  })

  it('does nothing when target module does not exist', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    const original = makeNuxtConfig()
    writeFileSync(configPath, original, 'utf-8')
    removeNuxtModule(configPath, '@nuxt/image')
    expect(readFileSync(configPath, 'utf-8')).toBe(original)
  })

  it('does nothing when config file does not exist', () => {
    expect(() => removeNuxtModule(join(tempDir, 'nonexistent.ts'), '@nuxt/ui')).not.toThrow()
  })
})

describe('removeNuxtModule', () => {
  it('removes a module line from the config', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    writeFileSync(configPath, makeNuxtConfig("'@nuxt/ui'"), 'utf-8')
    removeNuxtModule(configPath, '@nuxt/ui')
    const content = readFileSync(configPath, 'utf-8')
    expect(content).not.toContain('@nuxt/ui')
    expect(content).toContain(MODULES_PLACEHOLDER)
  })

  it('does nothing when the target module is not in the config', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    const original = makeNuxtConfig()
    writeFileSync(configPath, original, 'utf-8')
    removeNuxtModule(configPath, '@nuxt/image')
    expect(readFileSync(configPath, 'utf-8')).toBe(original)
  })

  it('does nothing when the config file does not exist', () => {
    const missing = join(tempDir, 'nonexistent.ts')
    expect(() => removeNuxtModule(missing, '@nuxt/ui')).not.toThrow()
  })
})

describe('removeNuxtModule', () => {
  it('removes a module line from the config', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    writeFileSync(configPath, makeNuxtConfig("'@nuxt/ui'"), 'utf-8')
    removeNuxtModule(configPath, '@nuxt/ui')
    const content = readFileSync(configPath, 'utf-8')
    expect(content).not.toContain('@nuxt/ui')
    expect(content).toContain(MODULES_PLACEHOLDER)
  })

  it('does nothing when the target module is not present', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    const original = makeNuxtConfig()
    writeFileSync(configPath, original, 'utf-8')
    removeNuxtModule(configPath, '@nuxt/image')
    expect(readFileSync(configPath, 'utf-8')).toBe(original)
  })
})

describe('removeNuxtModule', () => {
  it('removes a module line when present', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    writeFileSync(configPath, makeNuxtConfig("'@nuxt/ui'"), 'utf-8')
    removeNuxtModule(configPath, '@nuxt/ui')
    const content = readFileSync(configPath, 'utf-8')
    expect(content).not.toContain('@nuxt/ui')
    expect(content).toContain(MODULES_PLACEHOLDER)
  })

  it('does nothing when target module is not present', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    const original = makeNuxtConfig()
    writeFileSync(configPath, original, 'utf-8')
    removeNuxtModule(configPath, '@nuxt/image')
    expect(readFileSync(configPath, 'utf-8')).toBe(original)
  })

  it('does nothing when config file does not exist', () => {
    expect(() => removeNuxtModule(join(tempDir, 'nonexistent.ts'), '@nuxt/ui')).not.toThrow()
  })
})

describe('removeNuxtModule', () => {
  it('removes a module line from the config', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    writeFileSync(configPath, makeNuxtConfig("'@nuxt/ui'"), 'utf-8')
    removeNuxtModule(configPath, '@nuxt/ui')
    const content = readFileSync(configPath, 'utf-8')
    expect(content).not.toContain('@nuxt/ui')
    expect(content).toContain(MODULES_PLACEHOLDER)
  })

  it('does nothing when the target module does not exist', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    const original = makeNuxtConfig()
    writeFileSync(configPath, original, 'utf-8')
    removeNuxtModule(configPath, '@nuxt/image')
    expect(readFileSync(configPath, 'utf-8')).toBe(original)
  })

  it('does nothing when the config file does not exist', () => {
    const missing = join(tempDir, 'nonexistent.ts')
    expect(() => removeNuxtModule(missing, '@nuxt/ui')).not.toThrow()
  })
})

describe('removeNuxtModule', () => {
  it('removes a module line when called', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    writeFileSync(configPath, makeNuxtConfig("'@nuxt/ui'"), 'utf-8')
    removeNuxtModule(configPath, '@nuxt/ui')
    const content = readFileSync(configPath, 'utf-8')
    expect(content).not.toContain('@nuxt/ui')
    expect(content).toContain(MODULES_PLACEHOLDER)
  })

  it('does nothing when target module does not exist', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    const original = makeNuxtConfig()
    writeFileSync(configPath, original, 'utf-8')
    removeNuxtModule(configPath, '@nuxt/image')
    expect(readFileSync(configPath, 'utf-8')).toBe(original)
  })

  it('does nothing when config file does not exist', () => {
    const missing = join(tempDir, 'nonexistent.ts')
    expect(() => removeNuxtModule(missing, '@nuxt/ui')).not.toThrow()
  })
})

describe('removeNuxtModule', () => {
  it('removes a module line when called', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    writeFileSync(configPath, makeNuxtConfig("'@nuxt/ui'"), 'utf-8')
    removeNuxtModule(configPath, '@nuxt/ui')
    const content = readFileSync(configPath, 'utf-8')
    expect(content).not.toContain('@nuxt/ui')
    expect(content).toContain(MODULES_PLACEHOLDER)
  })

  it('does nothing when the target module does not exist', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    const original = makeNuxtConfig()
    writeFileSync(configPath, original, 'utf-8')
    removeNuxtModule(configPath, '@nuxt/image')
    expect(readFileSync(configPath, 'utf-8')).toBe(original)
  })

  it('does nothing when the config file does not exist', () => {
    const missing = join(tempDir, 'nonexistent.ts')
    expect(() => removeNuxtModule(missing, '@nuxt/ui')).not.toThrow()
  })
})

describe('removeNuxtModule', () => {
  it('removes a module line from the config', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    writeFileSync(configPath, makeNuxtConfig("'@nuxt/ui'"), 'utf-8')
    removeNuxtModule(configPath, '@nuxt/ui')
    const content = readFileSync(configPath, 'utf-8')
    expect(content).not.toContain('@nuxt/ui')
    expect(content).toContain(MODULES_PLACEHOLDER)
  })

  it('does nothing when the target module does not exist', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    const original = makeNuxtConfig()
    writeFileSync(configPath, original, 'utf-8')
    removeNuxtModule(configPath, '@nuxt/image')
    expect(readFileSync(configPath, 'utf-8')).toBe(original)
  })

  it('does nothing when the config file does not exist', () => {
    expect(() => removeNuxtModule(join(tempDir, 'nonexistent.ts'), '@nuxt/ui')).not.toThrow()
  })
})

describe('removeNuxtModule', () => {
  it('removes a module line when present', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    writeFileSync(configPath, makeNuxtConfig("'@nuxt/ui'"), 'utf-8')
    removeNuxtModule(configPath, '@nuxt/ui')
    const content = readFileSync(configPath, 'utf-8')
    expect(content).not.toContain('@nuxt/ui')
    expect(content).toContain(MODULES_PLACEHOLDER)
  })

  it('does nothing when the target module does not exist', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    const original = makeNuxtConfig()
    writeFileSync(configPath, original, 'utf-8')
    removeNuxtModule(configPath, '@nuxt/image')
    expect(readFileSync(configPath, 'utf-8')).toBe(original)
  })

  it('does nothing when the config file does not exist', () => {
    const missing = join(tempDir, 'nonexistent.ts')
    expect(() => removeNuxtModule(missing, '@nuxt/ui')).not.toThrow()
  })
})

describe('removeNuxtModule', () => {
  it('removes a module line from the config', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    writeFileSync(configPath, makeNuxtConfig("'@nuxt/ui'"), 'utf-8')
    removeNuxtModule(configPath, '@nuxt/ui')
    const content = readFileSync(configPath, 'utf-8')
    expect(content).not.toContain('@nuxt/ui')
    expect(content).toContain(MODULES_PLACEHOLDER)
  })

  it('does nothing when the module is not present', () => {
    const configPath = join(tempDir, 'nuxt.config.ts')
    const original = makeNuxtConfig()
    writeFileSync(configPath, original, 'utf-8')
    removeNuxtModule(configPath, '@nuxt/image')
    expect(readFileSync(configPath, 'utf-8')).toBe(original)
  })

  it('does nothing when the config file does not exist', () => {
    const missing = join(tempDir, 'nonexistent.ts')
    expect(() => removeNuxtModule(missing, '@nuxt/ui')).not.toThrow()
  })
})
