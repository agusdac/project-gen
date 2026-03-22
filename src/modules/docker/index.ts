import { join } from 'pathe'
import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir, getTemplatesRoot, writeFile, readFile } from '../../utils/files.js'

export const dockerModule: Module = {
  category: 'Infra',
  id: 'docker',
  name: 'Docker + GitHub Actions',
  description:
    'Dockerfile, docker-compose.yml (production), docker-compose.dev.yml (local dev + hot reload), conditionally Postgres/Redis, and a GitHub Actions deploy workflow',
  deps: [],
  devDeps: [],
  nextSteps:
    'Production: set DEPLOY_HOST, DEPLOY_USER, DEPLOY_SSH_KEY in GitHub secrets. Local dev in Docker: docker compose -f docker-compose.dev.yml up.',

  async apply(ctx: ProjectContext) {
    const hasDrizzle = ctx.selectedModules.includes('drizzle')
    const hasRedis = ctx.selectedModules.includes('redis')

    // Build an extended variables map that controls conditional blocks
    const vars: Record<string, string> = {
      ...ctx.variables,
      hasDrizzle: hasDrizzle ? 'true' : '',
      hasRedis: hasRedis ? 'true' : '',
    }

    const src = join(getTemplatesRoot(), 'docker')
    copyTemplateDir(src, ctx.targetDir, vars)

    // Post-process docker-compose.yml to strip Handlebars-like conditional blocks
    // Our template uses {{#if key}}...{{/if}} which we resolve here since we're
    // not using a full Handlebars engine.
    const flags = { hasDrizzle, hasRedis }

    const composePath = join(ctx.targetDir, 'docker-compose.yml')
    const raw = readFile(composePath)
    if (raw) {
      writeFile(composePath, resolveConditionalBlocks(raw, flags))
    }

    const composeDevPath = join(ctx.targetDir, 'docker-compose.dev.yml')
    const rawDev = readFile(composeDevPath)
    if (rawDev) {
      writeFile(composeDevPath, resolveConditionalBlocks(rawDev, flags))
    }

    const workflowPath = join(ctx.targetDir, '.github', 'workflows', 'deploy.yml')
    const workflowRaw = readFile(workflowPath)
    if (workflowRaw) {
      // docker/metadata-action uses `{{is_default_branch}}` as a Bake variable in
      // the `tags` input. Our template engine would leave it as-is (unknown var),
      // but we replace it with an explicit GitHub Actions expression to be explicit
      // and avoid any confusion with the template engine's own `{{}}` syntax.
      const resolved = workflowRaw.replace(/\{\{is_default_branch\}\}/g, "${{ github.ref == 'refs/heads/main' }}")
      writeFile(workflowPath, resolved)
    }
  },
}

/**
 * Resolves simple `{{#if key}}...{{/if}}` conditional blocks in a template string.
 *
 * This is a minimal alternative to a full Handlebars engine: blocks whose flag is
 * `true` are kept (the wrapper tags are removed), blocks whose flag is `false` are
 * removed entirely. Any run of 3+ blank lines left behind is collapsed to 2.
 *
 * Only the flags explicitly passed are processed; unknown `{{#if}}` blocks are
 * left untouched.
 */
export function resolveConditionalBlocks(
  content: string,
  flags: Record<string, boolean>,
): string {
  let result = content

  for (const [key, enabled] of Object.entries(flags)) {
    const regex = new RegExp(
      `\\{\\{#if ${key}\\}\\}([\\s\\S]*?)\\{\\{/if\\}\\}`,
      'g',
    )
    result = result.replace(regex, enabled ? '$1' : '')
  }

  // Collapse excess blank lines left behind by removed blocks
  result = result.replace(/\n{3,}/g, '\n\n')

  return result
}
