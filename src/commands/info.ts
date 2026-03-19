import { existsSync, readFileSync } from 'fs'
import { join, resolve } from 'pathe'
import pc from 'picocolors'
import { getOptionalModules } from '../modules/registry.js'
import { detectNuxtProject, isModuleLikelyInstalled } from './add.js'
import { version as cliVersion } from '../../package.json'

export async function runInfo(): Promise<void> {
  const cwd = resolve(process.cwd())

  const project = detectNuxtProject(cwd)
  if (!project) {
    console.error(pc.red('No Nuxt project found in the current directory.'))
    process.exit(1)
  }

  let projectGenVersion: string | undefined
  const pkgPath = join(cwd, 'package.json')
  if (existsSync(pkgPath)) {
    try {
      const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8')) as { projectGen?: string }
      projectGenVersion = pkg.projectGen
    } catch { /* ignore */ }
  }

  const optional = getOptionalModules()
  const installed = optional.filter((m) => isModuleLikelyInstalled(m.id, cwd))

  console.log('\n' + pc.bold('Project info') + '\n')
  console.log(`  Project:     ${pc.cyan(project.name)}`)
  console.log(`  project-gen: ${projectGenVersion ? pc.cyan(projectGenVersion) : pc.gray('Unknown (not created by project-gen)')}`)
  console.log(`  CLI version: ${pc.cyan(cliVersion)}`)
  console.log()
  console.log(pc.bold('Installed modules:') + '\n')
  if (installed.length === 0) {
    console.log('  (none)\n')
  } else {
    for (const m of installed) {
      console.log(`  • ${m.name} ${pc.gray(`(${m.id})`)}`)
    }
    console.log()
  }
}
