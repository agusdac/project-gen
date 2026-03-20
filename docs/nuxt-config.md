# Nuxt config: module and config injection

project-gen injects Nuxt modules and config blocks into `nuxt.config.ts` via well-defined placeholders. This document explains how that works for both `create` and `add`, and what happens when placeholders are missing.

## Placeholder-based approach

Rather than parsing TypeScript AST (which would require a heavy dependency), project-gen uses two insertion points that the base template includes:

| Placeholder | Role |
| ----------- | ---- |
| `// GEN_MODULES_PLACEHOLDER` | Module name strings go here (inside the `modules` array) |
| `// GEN_CONFIG_PLACEHOLDER` | Top-level config keys go here (e.g. i18n, sentry) |

Each module calls the helpers in `src/utils/nuxt-config.ts`:

- `injectNuxtModule(configPath, moduleName)` — inserts module strings into the `modules` array
- `injectNuxtConfig(configPath, block)` — appends top-level config blocks

## Base template notes

- **`typescript.typeCheck`** defaults to `false` so Vite does not run `vite-plugin-checker` during dev/build (avoids missing `vue-tsc` errors). The scaffold still includes `vue-tsc` so `bun run typecheck` works. Set `typeCheck: true` if you want live type checking in the browser.
- **Dependency versions** for `create` come from [src/utils/package-versions.ts](../src/utils/package-versions.ts) (caret ranges), not the `latest` tag.

## Create flow

1. The base template [templates/base/nuxt.config.ts.tmpl](templates/base/nuxt.config.ts.tmpl) is applied first (via `copyTemplateDir` when the base module runs).
2. That template includes both placeholders: `// GEN_MODULES_PLACEHOLDER` and `// GEN_CONFIG_PLACEHOLDER`.
3. Each optional module's `apply()` calls `injectNuxtModule` and/or `injectNuxtConfig` as needed.
4. Placeholders are always present on `create` because the base template defines them.

## Add flow

1. No base scaffolding runs — the command assumes a Nuxt project already exists.
2. The same `injectNuxtModule` / `injectNuxtConfig` functions are called.
3. Placeholders are only present if the project's `nuxt.config.ts` was created by project-gen or includes them manually.
4. Manually created projects or custom configs typically do **not** have these placeholders.

## Missing placeholders

When the placeholder is missing, project-gen uses a **regex fallback** to locate insertion points:

- **Modules:** Looks for `modules: [` and finds the matching `]`, then inserts the new module before it.
- **Config blocks:** Looks for `defineNuxtConfig({` and finds the matching `}`, then inserts the block before it.

If the fallback cannot find a valid insertion point (e.g. the config file uses an unusual structure), injection fails and a **warning** is shown instead of failing silently. The user is told to add the placeholders manually or edit the config themselves.

Standard Nuxt configs that use `defineNuxtConfig({ modules: [...] })` typically work without placeholders.

### Nitro config merging

When both redis and cron modules are added, they both inject `nitro` config. project-gen merges these into a single `nitro` block instead of overwriting, so you get both `storage` and `scheduledTasks`. The merge inserts new keys before the closing `}` of `nitro`, adds a comma only when the existing body does not already end with `,`, preserves **relative** indentation from the incoming block (avoid `.trim()` on the whole block, which used to strip the first line’s spaces and break nesting), and aligns new lines to the same base indent as existing nitro properties.

### Known limitations

- **Bracket counting:** The regex fallback counts `[` and `]` (or `{` and `}`) without skipping string literals. Config with brackets inside strings may cause incorrect insertion. This is rare for typical Nuxt configs.
- **Config path:** Only `nuxt.config.ts` in the project root is supported. Alternative locations (e.g. `.config/nuxt.config.ts`, `nuxt.config.js`) are not detected.

### Adding modules to non-project-gen projects

If you prefer explicit control, add these comments to your `nuxt.config.ts` before running `project-gen add`:

```ts
modules: [
  '@pinia/nuxt',
  // GEN_MODULES_PLACEHOLDER
],
// ...
// GEN_CONFIG_PLACEHOLDER
```
