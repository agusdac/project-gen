import { cancel, confirm, intro, isCancel, multiselect, note, outro, select, text } from '@clack/prompts'
import pc from 'picocolors'
import { getOptionalModules } from '../modules/registry.js'
import {
  deletePreset,
  getPreset,
  listPresets,
  savePreset,
} from '../utils/presets.js'

export async function runPresetSave(nameArg?: string, modulesArg?: string): Promise<void> {
  intro(pc.bgCyan(pc.black(' project-gen preset save ')))

  const optional = getOptionalModules()
  const knownIds = new Set(optional.map((m) => m.id))

  let name: string
  let moduleIds: string[]

  if (nameArg && modulesArg) {
    name = nameArg
    moduleIds = modulesArg.split(',').map((s) => s.trim()).filter(Boolean)
    const unknown = moduleIds.filter((id) => !knownIds.has(id))
    if (unknown.length > 0) {
      note(
        `Unknown module IDs (ignored): ${unknown.join(', ')}. Run ${pc.cyan('project-gen list')} for valid options.`,
        'Warning',
      )
      moduleIds = moduleIds.filter((id) => knownIds.has(id))
    }
  } else {
    const nameAnswer = await text({
      message: 'Preset name?',
      placeholder: 'saas',
      validate(v) {
        if (!v) return 'Preset name is required'
        if (!/^[a-z0-9-_]+$/.test(v)) return 'Only lowercase letters, numbers, hyphens and underscores'
      },
    })
    if (isCancel(nameAnswer)) { cancel('Cancelled.'); process.exit(0) }
    name = nameAnswer as string

    const selected = await multiselect({
      message: 'Select modules for this preset:',
      options: optional.map((m) => ({
        value: m.id,
        label: m.name,
        hint: m.description,
      })),
      required: false,
    })
    if (isCancel(selected)) { cancel('Cancelled.'); process.exit(0) }
    moduleIds = selected as string[]
  }

  const existing = getPreset(name)
  if (existing) {
    const overwrite = await confirm({
      message: `Preset ${pc.yellow(name)} already exists. Overwrite?`,
    })
    if (isCancel(overwrite) || !overwrite) { cancel('Cancelled.'); process.exit(0) }
  }

  savePreset(name, moduleIds)
  note(
    `Saved preset ${pc.cyan(name)} with modules: ${moduleIds.join(', ') || '(none)'}`,
    'Done',
  )
  outro(pc.green('Preset saved!'))
}

export async function runPresetList(): Promise<void> {
  const presets = listPresets()

  if (presets.length === 0) {
    console.log('\nNo presets saved yet.\n')
    console.log('Create one with:')
    console.log('  project-gen preset save <name> <modules>')
    console.log('  project-gen preset save saas drizzle,auth,docker,resend,sentry\n')
    return
  }

  console.log('\nSaved presets:\n')
  for (const p of presets) {
    console.log(`  ${pc.cyan(p.name)}`)
    console.log(`    Modules: ${p.modules.join(', ') || '(none)'}\n`)
  }
}

export async function runPresetDelete(nameArg?: string): Promise<void> {
  intro(pc.bgCyan(pc.black(' project-gen preset delete ')))

  const presets = listPresets()
  if (presets.length === 0) {
    note('No presets saved.', 'Info')
    outro(pc.yellow('Nothing to delete.'))
    return
  }

  let name: string
  if (nameArg) {
    name = nameArg
    if (!getPreset(name)) {
      cancel(`Preset ${pc.yellow(name)} not found.`)
      process.exit(1)
    }
  } else {
    const answer = await select({
      message: 'Which preset do you want to delete?',
      options: presets.map((p) => ({
        value: p.name,
        label: p.name,
        hint: p.modules.join(', '),
      })),
    })
    if (isCancel(answer)) { cancel('Cancelled.'); process.exit(0) }
    name = answer as string
  }

  const proceed = await confirm({
    message: `Delete preset ${pc.yellow(name)}?`,
  })
  if (isCancel(proceed) || !proceed) { cancel('Cancelled.'); process.exit(0) }

  deletePreset(name)
  note(`Preset ${pc.cyan(name)} deleted.`, 'Done')
  outro(pc.green('Done!'))
}
