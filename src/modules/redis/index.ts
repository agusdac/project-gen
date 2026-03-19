import { join } from 'pathe'
import type { Module, ProjectContext } from '../types.js'
import { appendEnvExample, injectNuxtConfig } from '../../utils/nuxt-config.js'

export const redisModule: Module = {
  category: 'Infra',
  id: 'redis',
  name: 'Redis + Nuxt Storage',
  description: 'Redis-backed nitro storage (host/port config). Use useStorage(\'cache\') in server routes.',
  deps: ['ioredis'],
  devDeps: [],
  nextSteps: 'Set REDIS_HOST and REDIS_PORT in your .env. Use useStorage(\'cache\') in server routes.',

  async apply(ctx: ProjectContext) {
    appendEnvExample(ctx.targetDir, [
      'REDIS_HOST=127.0.0.1',
      'REDIS_PORT=6379',
    ])

    const nuxtConfigPath = join(ctx.targetDir, 'nuxt.config.ts')
    injectNuxtConfig(
      nuxtConfigPath,
      `nitro: {
    storage: {
      cache: {
        driver: 'redis',
        host: process.env.REDIS_HOST || '127.0.0.1',
        port: parseInt(process.env.REDIS_PORT || '6379'),
        ttl: 3600,
      },
    },
  },`,
    )
  },
}
