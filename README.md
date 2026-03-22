# project-gen

A cross-platform CLI (Windows, macOS, Linux) that scaffolds production-ready **Nuxt 4** projects from modular templates.

## Features

Every project gets:

- **Nuxt 4** with compatibility version 4
- **Tailwind CSS 4** (direct `@tailwindcss/vite` Vite plugin — no module wrapper)
- **Pinia** stores
- **Health check** at `/api/health` for load balancers and orchestration
- **README**, `.gitignore`, `.env.example`, TypeScript config

Optional modules (prompted at creation time, or added later):


| ID               | What it adds                                                                                                      |
| ---------------- | ----------------------------------------------------------------------------------------------------------------- |
| `drizzle`        | PostgreSQL + Drizzle ORM (schema, migrations, pg Pool client, db:generate/migrate/push scripts)                   |
| `auth`           | Session-based auth (users/sessions tables, login/register/logout API, `useAuth` composable) — requires `drizzle`  |
| `r2`             | Cloudflare R2 file storage (pre-signed upload URLs via `@aws-sdk`)                                                |
| `docker`         | `Dockerfile`, `docker-compose.yml` (production), `docker-compose.dev.yml` (dev / hot reload), optional Postgres/Redis, GitHub Actions deploy workflow |
| `i18n`           | `@nuxtjs/i18n` with TypeScript locale files under `i18n/lang/`, async glob loading, and `useTypedI18n` composable |
| `redis`          | Redis-backed Nitro storage (`useStorage('cache')`) — env: REDIS_HOST, REDIS_PORT                                  |
| `nuxt-ui`        | `@nuxt/ui` component library                                                                                      |
| `nuxt-image`     | `@nuxt/image` — automatic image optimization, resize, WebP, lazy loading                                          |
| `rate-limit`     | IP-based rate limiting via Nitro storage middleware — env: RATE_LIMIT_MAX, RATE_LIMIT_WINDOW_MS                   |
| `resend`         | Transactional email via Resend (`sendEmail` helper, contact form API)                                             |
| `sentry`         | Error monitoring and performance tracing via `@sentry/nuxt`                                                       |
| `password-reset` | Forgot/reset password API + email tokens — requires `auth` and `resend`                                           |
| `seo`            | `@nuxtjs/seo` — sitemap, robots.txt, Schema.org, OG images                                                        |
| `pwa`            | `@vite-pwa/nuxt` — offline support, install prompt, service worker                                                |
| `lemonsqueezy`   | Lemon Squeezy payments (API client, webhook handler for orders/subscriptions)                                     |
| `stripe`         | Stripe Checkout + webhooks for checkout.session.completed, subscriptions, invoices                                |
| `cron`           | Nitro scheduled tasks (cleanup, digests) — cron expressions, Vercel/Cloudflare native support                    |

At create time you can also add **layouts** (landing page, auth pages, dashboard). If `nuxt-ui` is among the selected modules, those layouts and pages are scaffolded with **Nuxt UI** (`UHeader`, `UDashboardGroup`, `UCard`, `UFormField`, etc.); otherwise they use plain Tailwind using the same tokens in `main.css`.

## Requirements

- [Bun](https://bun.sh) ≥ 1.0

## Installation

### Global (recommended)

```bash
bunx project-gen create my-app
```

Or install globally:

```bash
bun add -g project-gen
project-gen create my-app
```

### Local development

```bash
git clone https://github.com/agusdac/project-gen
cd project-gen
bun install
bun link          # makes `project-gen` available globally from this clone
```

## Usage

### Create a new project

```bash
project-gen create [project-name]
```

You can also scaffold into the **current directory** using `.` as the name — the folder name is used as the project name:

```bash
mkdir my-app && cd my-app
project-gen create .
```

You will be interactively prompted to:

1. Enter a project name (if not passed as argument)
2. Select optional modules (multi-select)
3. Answer per-module questions (e.g. database name, default locale)
4. Confirm — the project is scaffolded and `bun install` is run automatically

### Add a module to an existing project

Run from the project root:

```bash
project-gen add [module-id]
```

If no module ID is provided, an interactive list is shown.

### List available modules

```bash
project-gen list
```

## Generated project structure

```
my-app/
├── app/
│   ├── assets/css/main.css
│   ├── composables/        # added by auth, i18n modules
│   ├── layouts/default.vue
│   ├── pages/index.vue
│   └── stores/
│       ├── app.ts          # always included
│       └── auth.ts         # added by auth module
├── server/
│   ├── api/auth/           # added by auth module
│   ├── db/                 # added by drizzle module
│   └── middleware/         # added by auth module
├── i18n/                   # added by i18n module
│   ├── i18n.config.ts
│   └── lang/
│       ├── en.ts
│       └── es.ts
├── .github/workflows/      # added by docker module
├── nuxt.config.ts
├── tailwind.config.ts
├── drizzle.config.ts       # added by drizzle module
├── Dockerfile              # added by docker module
├── docker-compose.yml      # added by docker module (production-style app image)
├── docker-compose.dev.yml  # added by docker module (local dev, bind-mount + nuxt dev)
├── .env.example
├── .gitignore
└── README.md
```

## How it works

project-gen injects modules and config blocks into `nuxt.config.ts` using well-defined placeholders. See [docs/nuxt-config.md](docs/nuxt-config.md) for the create vs add flow, placeholder behavior, and what happens when placeholders are missing.

## Adding a new module

1. **Create the module descriptor**
  ```
   src/modules/<name>/index.ts
  ```
   Implement the `Module` interface from `src/modules/types.ts`:
2. **Add template files** (optional)
  Create files under `templates/<name>/`. Use `.tmpl` suffix to prevent git from tracking them as project files. Use `{{variableName}}` for variable substitution.
3. **Register in the central registry**
  Open `src/modules/registry.ts` and add your module to the `ALL_MODULES` array. That's it — `create` and `add` commands pick it up automatically.

## Template variable reference


| Variable        | Description                                    |
| --------------- | ---------------------------------------------- |
| `projectName`   | Slug-safe project name                         |
| `year`          | Current year (4 digits)                        |
| `dbName`        | Database name (from drizzle prompt)            |
| `defaultLocale` | Default locale code (from i18n prompt)         |
| `locales`       | Comma-separated locale list (from i18n prompt) |


## Development

```bash
bun run dev           # watch mode
bun run start         # run once
bun run build         # compile to dist/project-gen binary
bun run typecheck     # type check
bun run test          # run test suite
bun run test:watch    # run tests in watch mode
```

## License

MIT