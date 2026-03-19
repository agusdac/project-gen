export interface ProjectContext {
  name: string
  targetDir: string
  selectedModules: string[]
  variables: Record<string, string>
}

export interface Module {
  id: string
  name: string
  description: string
  /** Category for grouping in `list` (e.g. Database, Auth, Infra) */
  category?: string
  /** Other module IDs this module depends on (auto-selected if missing) */
  requires?: string[]
  /** If true the module is always applied and never shown in prompts */
  alwaysIncluded?: boolean
  /** If true the module is addable via `project-gen add` but not shown in create's module multiselect */
  layoutOnly?: boolean
  /** Production dependencies to install */
  deps?: string[]
  /** Dev dependencies to install */
  devDeps?: string[]
  /** Shown in `add` command after the module is applied */
  nextSteps?: string
  /**
   * Called once during `create` after basic project info is collected.
   * Use this to prompt for module-specific config values that get merged
   * into ctx.variables.
   */
  promptConfig?: (ctx: ProjectContext) => Promise<void>
  /** Applies all templates and side-effects for this module */
  apply: (ctx: ProjectContext) => Promise<void>
}
