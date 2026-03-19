import { join } from 'pathe'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import { text } from '@clack/prompts'
import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir, getTemplatesRoot } from '../../utils/files.js'
import { appendEnvExample } from '../../utils/nuxt-config.js'

export const drizzleModule: Module = {
  id: 'drizzle',
  name: 'PostgreSQL + Drizzle ORM',
  description: 'Postgres database with Drizzle ORM, schema, migrations, and db client',
  category: 'Database',
  deps: ['drizzle-orm', 'pg'],
  devDeps: ['drizzle-kit', '@types/pg'],
  nextSteps: 'Update DATABASE_URL in .env, then run:\n  bun run db:generate\n  bun run db:migrate',

  async promptConfig(ctx: ProjectContext) {
    const dbName = await text({
      message: 'Database name?',
      placeholder: ctx.name.toLowerCase().replace(/[^a-z0-9]/g, '_'),
      defaultValue: ctx.name.toLowerCase().replace(/[^a-z0-9]/g, '_'),
    })
    if (typeof dbName === 'symbol') return
    ctx.variables.dbName = dbName || ctx.name.toLowerCase().replace(/[^a-z0-9]/g, '_')
  },

  async apply(ctx: ProjectContext) {
    const src = join(getTemplatesRoot(), 'drizzle')
    copyTemplateDir(src, ctx.targetDir, ctx.variables)

    appendEnvExample(ctx.targetDir, [
      `DATABASE_URL=postgresql://postgres:postgres@localhost:5432/${ctx.variables.dbName}`,
      'POSTGRES_USER=postgres',
      'POSTGRES_PASSWORD=postgres',
      `POSTGRES_DB=${ctx.variables.dbName}`,
    ])

    const pkgPath = join(ctx.targetDir, 'package.json')
    if (!existsSync(pkgPath)) {
      throw new Error(`package.json not found in ${ctx.targetDir}. Make sure the base template was applied first.`)
    }
    const pkg = JSON.parse(readFileSync(pkgPath, 'utf-8'))
    pkg.scripts = {
      ...pkg.scripts,
      'db:generate': 'drizzle-kit generate',
      'db:migrate': 'bun run server/db/migrate.ts',
      'db:push': 'drizzle-kit push',
    }
    writeFileSync(pkgPath, JSON.stringify(pkg, null, 2) + '\n')
  },
}
