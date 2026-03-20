import { join } from 'pathe'
import type { ProjectContext } from '../modules/types.js'
import { getTemplatesRoot } from './files.js'

/** Tailwind-only vs @nuxt/ui component variants under templates/layouts/<name>/. */
export function layoutTemplateVariant(ctx: ProjectContext): 'default' | 'nuxt-ui' {
  return ctx.selectedModules.includes('nuxt-ui') ? 'nuxt-ui' : 'default'
}

/** Resolved folder: `default` | `default-i18n` | `nuxt-ui` | `nuxt-ui-i18n`. */
export function layoutTemplatesFolder(ctx: ProjectContext): string {
  const ui = layoutTemplateVariant(ctx)
  return ctx.selectedModules.includes('i18n') ? `${ui}-i18n` : ui
}

export function getLayoutTemplatesPath(layoutId: string, ctx: ProjectContext): string {
  return join(getTemplatesRoot(), 'layouts', layoutId, layoutTemplatesFolder(ctx))
}
