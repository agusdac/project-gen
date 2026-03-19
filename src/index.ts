#!/usr/bin/env bun
import { defineCommand, runMain } from 'citty'
import pc from 'picocolors'
import { runCreate } from './commands/create.js'
import { runAdd } from './commands/add.js'
import { runPresetSave, runPresetList, runPresetDelete } from './commands/preset.js'
import { runInfo } from './commands/info.js'
import { runDoctor } from './commands/doctor.js'
import { runRemove } from './commands/remove.js'
import { version } from '../package.json'

const createCommand = defineCommand({
  meta: {
    name: 'create',
    description: 'Scaffold a new Nuxt 4 project',
  },
  args: {
    name: {
      type: 'positional',
      description: 'Project name (directory will be created with this name)',
      required: false,
    },
    yes: {
      type: 'boolean',
      alias: 'y',
      description: 'Skip all prompts and use defaults (no optional modules)',
      default: false,
    },
    modules: {
      type: 'string',
      alias: 'm',
      description: 'Comma-separated list of module IDs to include (e.g. drizzle,auth,docker)',
    },
    preset: {
      type: 'string',
      alias: 'p',
      description: 'Use a saved preset (skips module selection)',
    },
    git: {
      type: 'boolean',
      description: 'Initialize git repo with initial commit (default: prompt in interactive)',
    },
    noEnv: {
      type: 'boolean',
      alias: 'no-env',
      description: 'Skip copying .env.example to .env',
      default: false,
    },
    layout: {
      type: 'string',
      alias: 'l',
      description: 'Comma-separated layouts: landing, auth, dashboard (e.g. --layout landing,auth)',
    },
  },
  async run({ args }) {
    await runCreate(args.name, {
      yes: args.yes,
      modules: args.modules,
      preset: args.preset,
      git: args.git,
      env: args.noEnv ? false : true,
      layout: args.layout,
    })
  },
})

const addCommand = defineCommand({
  meta: {
    name: 'add',
    description: 'Add a module to an existing Nuxt 4 project',
  },
  args: {
    module: {
      type: 'positional',
      description: 'Module ID to add (run `project-gen list` for all options)',
      required: false,
    },
  },
  async run({ args }) {
    await runAdd(args.module)
  },
})

const listCommand = defineCommand({
  meta: {
    name: 'list',
    description: 'List all available modules',
  },
  async run() {
    const { getOptionalModules } = await import('./modules/registry.js')
    const modules = getOptionalModules()
    const pad = '               '

    const byCategory = new Map<string, typeof modules>()
    for (const mod of modules) {
      const cat = mod.category ?? 'Other'
      if (!byCategory.has(cat)) byCategory.set(cat, [])
      byCategory.get(cat)!.push(mod)
    }

    const order = ['Database', 'Auth', 'Infra', 'Payments', 'UI', 'Email', 'Storage', 'Other']
    const categories = [...byCategory.keys()].sort(
      (a, b) => (order.indexOf(a) >= 0 ? order.indexOf(a) : 99) - (order.indexOf(b) >= 0 ? order.indexOf(b) : 99) || a.localeCompare(b),
    )

    console.log('\nAvailable modules:\n')
    for (const cat of categories) {
      const mods = byCategory.get(cat)!
      console.log(pc.bold(pc.cyan(`  ${cat}`)))
      for (const mod of mods) {
        console.log(`    ${mod.id.padEnd(12)} ${mod.name}`)
        console.log(`${pad}${mod.description}`)
        if (mod.requires?.length) {
          console.log(`${pad}Requires: ${mod.requires.join(', ')}`)
        }
        if (mod.deps?.length) {
          console.log(`${pad}Installs: ${mod.deps.join(', ')}`)
        }
        if (mod.devDeps?.length) {
          console.log(`${pad}Dev installs: ${mod.devDeps.join(', ')}`)
        }
        console.log()
      }
    }
  },
})

const presetSaveCommand = defineCommand({
  meta: {
    name: 'save',
    description: 'Save a preset with selected modules',
  },
  args: {
    name: {
      type: 'positional',
      description: 'Preset name',
      required: false,
    },
    modules: {
      type: 'positional',
      description: 'Comma-separated module IDs',
      required: false,
    },
  },
  async run({ args }) {
    await runPresetSave(args.name, args.modules)
  },
})

const presetListCommand = defineCommand({
  meta: {
    name: 'list',
    description: 'List all saved presets',
  },
  async run() {
    await runPresetList()
  },
})

const presetDeleteCommand = defineCommand({
  meta: {
    name: 'delete',
    description: 'Delete a saved preset',
  },
  args: {
    name: {
      type: 'positional',
      description: 'Preset name to delete',
      required: false,
    },
  },
  async run({ args }) {
    await runPresetDelete(args.name)
  },
})

const presetCommand = defineCommand({
  meta: {
    name: 'preset',
    description: 'Save and manage module presets',
  },
  subCommands: {
    save: presetSaveCommand,
    list: presetListCommand,
    delete: presetDeleteCommand,
  },
})

const main = defineCommand({
  meta: {
    name: 'project-gen',
    version,
    description: 'Scaffold Nuxt 4 projects with modular templates',
  },
  subCommands: {
    create: createCommand,
    add: addCommand,
    list: listCommand,
    preset: presetCommand,
    info: defineCommand({
      meta: { name: 'info', description: 'Show installed modules and project-gen version' },
      async run() { await runInfo() },
    }),
    doctor: defineCommand({
      meta: { name: 'doctor', description: 'Check project health (env, migrations)' },
      async run() { await runDoctor() },
    }),
    remove: defineCommand({
      meta: { name: 'remove', description: 'Remove a module (best-effort: deletes files, removes deps)' },
      args: {
        module: {
          type: 'positional',
          description: 'Module ID to remove',
          required: false,
        },
      },
      async run({ args }) { await runRemove(args.module) },
    }),
  },
})

runMain(main)
