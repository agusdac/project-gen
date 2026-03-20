import { existsSync, readFileSync, rmSync, writeFileSync } from 'fs'
import { join } from 'pathe'
import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir } from '../../utils/files.js'
import { getLayoutTemplatesPath } from '../../utils/layout-variants.js'

function fileHasLandingMarker(path: string): boolean {
  return existsSync(path) && readFileSync(path, 'utf-8').includes('project-gen:layout-landing')
}

export const layoutDashboardModule: Module = {
  id: 'layout-dashboard',
  name: 'Dashboard layout',
  description:
    'Sidebar, header, and dashboard placeholder pages (Nuxt UI dashboard shell when @nuxt/ui is enabled)',
  category: 'UI',
  layoutOnly: true,
  deps: [],
  devDeps: [],

  async apply(ctx: ProjectContext) {
    const appIndex = join(ctx.targetDir, 'app/pages/index.vue')

    const hasLanding =
      ctx.variables.hasLandingLayout === 'true' || fileHasLandingMarker(appIndex)

    if (ctx.variables.dashboardNavHome === undefined || ctx.variables.dashboardNavHome === '') {
      ctx.variables.dashboardNavHome = hasLanding ? '/dashboard' : '/'
    }

    if (ctx.variables.layoutAuthSelected === undefined || ctx.variables.layoutAuthSelected === '') {
      const login = join(ctx.targetDir, 'app/pages/login.vue')
      const authScaffolded =
        existsSync(login) && readFileSync(login, 'utf-8').includes('project-gen:layout-auth')
      ctx.variables.layoutAuthSelected = authScaffolded ? '1' : '0'
    }

    copyTemplateDir(getLayoutTemplatesPath('dashboard', ctx), ctx.targetDir, ctx.variables)

    if (!hasLanding) {
      const nested = join(ctx.targetDir, 'app/pages/dashboard/index.vue')
      const root = join(ctx.targetDir, 'app/pages/index.vue')
      if (existsSync(nested)) {
        const body = readFileSync(nested, 'utf-8')
        writeFileSync(root, body, 'utf-8')
        rmSync(nested)
        try {
          rmSync(join(ctx.targetDir, 'app/pages/dashboard'), { recursive: true })
        } catch {
          /* ignore */
        }
      }
    }
  },
}
