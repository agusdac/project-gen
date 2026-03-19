import { existsSync, readdirSync, readFileSync } from 'fs'
import { join, resolve } from 'pathe'
import pc from 'picocolors'
import { detectNuxtProject, isModuleLikelyInstalled } from './add.js'

function parseEnvFile(path: string): Record<string, string> {
  if (!existsSync(path)) return {}
  try {
    const content = readFileSync(path, 'utf-8')
    const result: Record<string, string> = {}
    for (const line of content.split('\n')) {
      const match = line.match(/^([A-Za-z_][A-Za-z0-9_]*)=(.*)$/)
      if (match) {
        const key = match[1]
        const value = match[2].replace(/^["']|["']$/g, '').trim()
        result[key] = value
      }
    }
    return result
  } catch {
    return {}
  }
}

export async function runDoctor(): Promise<void> {
  const cwd = resolve(process.cwd())

  const project = detectNuxtProject(cwd)
  if (!project) {
    console.error(pc.red('No Nuxt project found in the current directory.'))
    process.exit(1)
  }

  const issues: string[] = []
  const ok: string[] = []

  // Check .env vs .env.example
  const examplePath = join(cwd, '.env.example')
  const envPath = join(cwd, '.env')

  if (existsSync(examplePath)) {
    if (!existsSync(envPath)) {
      issues.push('Missing .env — copy from .env.example: cp .env.example .env')
    } else {
      ok.push('.env exists')
      const exampleVars = parseEnvFile(examplePath)
      const envVars = parseEnvFile(envPath)
      const missingOrEmpty: string[] = []
      for (const key of Object.keys(exampleVars)) {
        const val = envVars[key]
        if (val === undefined || val === '') {
          missingOrEmpty.push(key)
        }
      }
      if (missingOrEmpty.length > 0) {
        issues.push(`Unset or empty in .env: ${missingOrEmpty.join(', ')}`)
      } else {
        ok.push('All .env.example variables are set in .env')
      }
    }
  } else {
    ok.push('No .env.example (nothing to check)')
  }

  // Migration status when drizzle is present
  if (isModuleLikelyInstalled('drizzle', cwd)) {
    const migrationsDir = join(cwd, 'server', 'db', 'migrations')
    if (existsSync(migrationsDir)) {
      const files = readdirSync(migrationsDir).filter(
        (f) => f.endsWith('.sql') || f.endsWith('.ts'),
      )
      if (files.length === 0) {
        issues.push('Drizzle: no migrations yet — run bun run db:generate')
      } else {
        ok.push(`Drizzle: ${files.length} migration(s) — run bun run db:migrate to apply`)
      }
    } else {
      issues.push('Drizzle: migrations folder missing — run bun run db:generate')
    }
  }

  // Report
  console.log('\n' + pc.bold('project-gen doctor') + '\n')

  if (ok.length > 0) {
    console.log(pc.green('OK:') + '\n')
    for (const msg of ok) {
      console.log(`  ${pc.green('✓')} ${msg}`)
    }
    console.log()
  }

  if (issues.length > 0) {
    console.log(pc.yellow('Issues:') + '\n')
    for (const msg of issues) {
      console.log(`  ${pc.yellow('!')} ${msg}`)
    }
    console.log()
    process.exit(1)
  } else {
    console.log(pc.green('All checks passed.') + '\n')
  }
}
