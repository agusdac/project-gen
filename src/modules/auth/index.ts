import { join } from 'pathe'
import { existsSync, readFileSync, writeFileSync } from 'fs'
import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir, getTemplatesRoot } from '../../utils/files.js'
import { appendEnvExample } from '../../utils/nuxt-config.js'

export const authModule: Module = {
  id: 'auth',
  name: 'Auth (sessions in PostgreSQL)',
  description: 'Session-based authentication: users table, sessions table, login/register/logout API routes, auth composable',
  category: 'Auth',
  requires: ['drizzle'],
  deps: [],
  devDeps: [],
  nextSteps: 'Run a migration to create the users and sessions tables:\n  bun run db:generate\n  bun run db:migrate',

  async apply(ctx: ProjectContext) {
    const src = join(getTemplatesRoot(), 'auth')
    copyTemplateDir(src, ctx.targetDir, ctx.variables)

    // Append auth table exports to the existing drizzle schema index without
    // overwriting it (avoids losing user-added table exports)
    const schemaIndexPath = join(ctx.targetDir, 'server', 'db', 'schema', 'index.ts')
    const existing = existsSync(schemaIndexPath) ? readFileSync(schemaIndexPath, 'utf-8') : ''
    const toAppend = [
      "export * from './users.js'",
      "export * from './sessions.js'",
    ].filter((line) => !existing.includes(line))
    if (toAppend.length > 0) {
      const newContent = existing + (existing.endsWith('\n') ? '' : '\n') + toAppend.join('\n') + '\n'
      writeFileSync(schemaIndexPath, newContent, 'utf-8')
    }

    appendEnvExample(ctx.targetDir, [
      'AUTH_SESSION_DURATION_DAYS=7',
    ])
  },
}
