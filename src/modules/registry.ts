import pc from 'picocolors'
import type { Module } from './types.js'
import { baseModule } from './base/index.js'
import { drizzleModule } from './drizzle/index.js'
import { authModule } from './auth/index.js'
import { r2Module } from './r2/index.js'
import { dockerModule } from './docker/index.js'
import { i18nModule } from './i18n/index.js'
import { redisModule } from './redis/index.js'
import { nuxtUiModule } from './nuxt-ui/index.js'
import { resendModule } from './resend/index.js'
import { sentryModule } from './sentry/index.js'
import { passwordResetModule } from './password-reset/index.js'
import { nuxtImageModule } from './nuxt-image/index.js'
import { rateLimitModule } from './rate-limit/index.js'
import { seoModule } from './seo/index.js'
import { pwaModule } from './pwa/index.js'
import { lemonsqueezyModule } from './lemonsqueezy/index.js'
import { cronModule } from './cron/index.js'
import { stripeModule } from './stripe/index.js'
import { layoutLandingModule } from './layout-landing/index.js'
import { layoutAuthModule } from './layout-auth/index.js'
import { layoutDashboardModule } from './layout-dashboard/index.js'

/**
 * The central registry of all available modules.
 *
 * To add a new module:
 *   1. Create `src/modules/<name>/index.ts` implementing the Module interface
 *   2. Add template files to `templates/<name>/`
 *   3. Import and add it to this array — the create and add commands pick it up automatically
 */
export const ALL_MODULES: Module[] = [
  baseModule,
  drizzleModule,
  authModule,
  r2Module,
  dockerModule,
  i18nModule,
  redisModule,
  nuxtUiModule,
  resendModule,
  sentryModule,
  passwordResetModule,
  nuxtImageModule,
  rateLimitModule,
  seoModule,
  pwaModule,
  lemonsqueezyModule,
  cronModule,
  stripeModule,
  layoutLandingModule,
  layoutAuthModule,
  layoutDashboardModule,
]

export function getModule(id: string): Module | undefined {
  return ALL_MODULES.find((m) => m.id === id)
}

/** Returns only the modules the user can choose from (not always-included ones) */
export function getOptionalModules(): Module[] {
  return ALL_MODULES.filter((m) => !m.alwaysIncluded)
}

/**
 * Resolves the full ordered set of modules to apply given a user selection.
 *
 * Resolution rules:
 * - Modules flagged `alwaysIncluded` (i.e. `base`) are prepended unconditionally.
 * - For each selected ID, `requires` dependencies are recursively resolved and
 *   inserted *before* the module that needs them (depth-first).
 * - Duplicates are silently dropped via a `Set`; the first insertion wins.
 * - Unknown IDs are silently ignored (no error thrown).
 *
 * The result preserves a stable topological order: a module always appears after
 * all of its `requires` dependencies, which ensures `apply()` calls run in the
 * correct sequence.
 */
/** Module IDs that are only applied via `create` layouts or `add`; not valid in `--modules` / presets meant as feature modules. */
export const LAYOUT_ONLY_MODULE_IDS = new Set<string>([
  'layout-landing',
  'layout-auth',
  'layout-dashboard',
])

export function stripLayoutOnlyFromModuleSelection(ids: string[]): { ids: string[]; stripped: string[] } {
  const stripped: string[] = []
  const out = ids.filter((id) => {
    if (LAYOUT_ONLY_MODULE_IDS.has(id)) {
      stripped.push(id)
      return false
    }
    return true
  })
  return { ids: out, stripped }
}

export function resolveModules(selectedIds: string[]): Module[] {
  const resolved = new Set<string>()

  function add(id: string) {
    if (resolved.has(id)) return
    const mod = getModule(id)
    if (!mod) {
      console.warn(
        pc.yellow(`[project-gen] Unknown module "${id}" — skipped. Run ${pc.cyan('project-gen list')} for valid IDs.`),
      )
      return
    }
    // Recurse into dependencies before adding this module
    for (const dep of mod.requires ?? []) {
      add(dep)
    }
    resolved.add(id)
  }

  // Always-included modules go first, before any user selection
  for (const mod of ALL_MODULES) {
    if (mod.alwaysIncluded) resolved.add(mod.id)
  }

  for (const id of selectedIds) {
    add(id)
  }

  return [...resolved].map((id) => getModule(id)!).filter(Boolean)
}
