import { existsSync, readFileSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import { spawnSync } from 'child_process'
import { SCAFFOLD_PACKAGE_VERSIONS } from './package-versions.js'

function resolvePackageRange(name: string): string {
  const pinned = SCAFFOLD_PACKAGE_VERSIONS[name]
  if (pinned) return pinned
  const result = spawnSync('npm', ['view', name, 'version'], {
    encoding: 'utf-8',
    stdio: ['ignore', 'pipe', 'ignore'],
  })
  const v = result.stdout?.trim()
  if (result.status === 0 && v && /^\d+\.\d+\.\d+/.test(v)) {
    const [major, minor] = v.split('.')
    return `^${major}.${minor}.0`
  }
  console.warn(
    `[project-gen] No pinned version for "${name}" and npm version lookup failed (network or npm unavailable). ` +
      `Using "^1.0.0" — this may be wrong. Pin a version in src/utils/package-versions.ts or ensure npm is available.`,
  )
  return '^1.0.0'
}

/**
 * Merges dependencies and devDependencies into package.json without running install.
 * Use this when you need all packages in place before postinstall runs (e.g. nuxt prepare
 * requires @tailwindcss/vite from devDeps to load nuxt.config.ts).
 */
export function mergeDepsIntoPackageJson(
  cwd: string,
  deps: string[],
  devDeps: string[],
): void {
  const pkgPath = join(cwd, 'package.json')
  if (!existsSync(pkgPath)) {
    throw new Error(`package.json not found in ${cwd}`)
  }
  const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8')) as Record<string, unknown>
  const depNames = new Set(deps)
  const devOnly = devDeps.filter((d) => !depNames.has(d))
  pkg.dependencies = {
    ...(pkg.dependencies as Record<string, string>),
    ...Object.fromEntries(deps.map((d) => [d, resolvePackageRange(d)])),
  }
  pkg.devDependencies = {
    ...(pkg.devDependencies as Record<string, string>),
    ...Object.fromEntries(devOnly.map((d) => [d, resolvePackageRange(d)])),
  }
  writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n', 'utf-8')
}

/**
 * Initializes a git repository and creates an initial commit.
 * Returns true on success, false if git is not available or the command fails.
 */
export function initGit(cwd: string): boolean {
  const init = spawnSync('git', ['init'], { cwd, stdio: 'pipe' })
  if (init.status !== 0) return false

  spawnSync('git', ['add', '.'], { cwd, stdio: 'pipe' })
  const commit = spawnSync('git', ['commit', '-m', 'Initial commit'], {
    cwd,
    stdio: 'pipe',
  })
  return commit.status === 0
}

/**
 * Runs `bun add` inside the given directory.
 * Falls back gracefully if bun is not on PATH (should not happen in normal use).
 */
export function addDeps(cwd: string, packages: string[], dev = false): void {
  if (packages.length === 0) return
  const args = ['add', dev ? '-d' : '', ...packages].filter(Boolean)
  const result = spawnSync('bun', args, { cwd, stdio: 'inherit' })
  if (result.status !== 0) {
    throw new Error(`bun add failed for: ${packages.join(', ')}`)
  }
}

export function installDeps(cwd: string): void {
  const result = spawnSync('bun', ['install'], { cwd, stdio: 'inherit' })
  if (result.status !== 0) {
    throw new Error('bun install failed')
  }
}

/**
 * Runs `bun remove` inside the given directory.
 * Returns true on success, false if bun is not available or the command fails.
 */
export function removeDeps(cwd: string, packages: string[]): boolean {
  if (packages.length === 0) return true
  const result = spawnSync('bun', ['remove', ...packages], { cwd, stdio: 'inherit' })
  return result.status === 0
}
