/**
 * Caret-pinned semver ranges for packages we merge into generated projects.
 * Update periodically when upgrading the Nuxt stack (run `npm view <pkg> version`).
 * Unknown package names fall back to `npm view` at scaffold time (sync, requires network).
 */
export const SCAFFOLD_PACKAGE_VERSIONS: Record<string, string> = {
  nuxt: '^4.4.2',
  '@pinia/nuxt': '^0.11.3',
  pinia: '^3.0.4',
  tailwindcss: '^4.2.2',
  '@tailwindcss/vite': '^4.2.2',
  '@types/node': '^22.15.0',
  '@nuxt/image': '^2.0.0',
  ipx: '^3.1.1',
  satori: '^0.26.0',
  '@resvg/resvg-js': '^2.6.2',
  'bun-types': '^1.3.11',
  '@nuxtjs/i18n': '^10.2.3',
  stripe: '^20.4.0',
  resend: '^6.9.0',
  '@lemonsqueezy/lemonsqueezy.js': '^4.0.0',
  '@vite-pwa/nuxt': '^1.1.1',
  '@nuxtjs/seo': '^4.0.2',
  '@sentry/nuxt': '^10.45.0',
  '@nuxt/ui': '^4.5.1',
  ioredis: '^5.10.0',
  '@aws-sdk/client-s3': '^3.1012.0',
  '@aws-sdk/s3-request-presigner': '^3.1012.0',
  'drizzle-orm': '^0.45.0',
  pg: '^8.20.0',
  'drizzle-kit': '^0.31.10',
  '@types/pg': '^8.18.0',
  'vue-tsc': '^3.2.0',
  argon2: '^0.44.0',
}
