import { existsSync, mkdirSync, readFileSync, writeFileSync } from 'fs'
import { dirname, join } from 'pathe'
import { homedir } from 'os'

const PRESETS_DIR = process.env.XDG_CONFIG_HOME
  ? join(process.env.XDG_CONFIG_HOME, 'project-gen')
  : join(homedir(), '.config', 'project-gen')

/** Override for testing (e.g. PROJECT_GEN_PRESETS_FILE=/tmp/test/presets.json) */
function getPresetsFilePathInternal(): string {
  return process.env.PROJECT_GEN_PRESETS_FILE ?? join(PRESETS_DIR, 'presets.json')
}

export interface Preset {
  name: string
  modules: string[]
}

export function getPresetsFilePath(): string {
  return getPresetsFilePathInternal()
}

function loadPresets(): Record<string, string[]> {
  const path = getPresetsFilePathInternal()
  if (!existsSync(path)) return {}
  try {
    const raw = readFileSync(path, 'utf-8')
    const data = JSON.parse(raw) as Record<string, string[]>
    return typeof data === 'object' && data !== null ? data : {}
  } catch {
    return {}
  }
}

function savePresets(presets: Record<string, string[]>): void {
  const path = getPresetsFilePathInternal()
  const dir = dirname(path)
  if (!existsSync(dir)) {
    mkdirSync(dir, { recursive: true })
  }
  writeFileSync(path, JSON.stringify(presets, null, 2), 'utf-8')
}

export function listPresets(): Preset[] {
  const raw = loadPresets()
  return Object.entries(raw).map(([name, modules]) => ({ name, modules }))
}

export function getPreset(name: string): string[] | null {
  const raw = loadPresets()
  const modules = raw[name]
  return modules ? [...modules] : null
}

export function savePreset(name: string, modules: string[]): void {
  const raw = loadPresets()
  raw[name] = modules.filter((m) => m.trim().length > 0)
  savePresets(raw)
}

export function deletePreset(name: string): boolean {
  const raw = loadPresets()
  if (!(name in raw)) return false
  delete raw[name]
  savePresets(raw)
  return true
}
