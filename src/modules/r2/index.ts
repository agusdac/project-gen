import { join } from 'pathe'
import type { Module, ProjectContext } from '../types.js'
import { copyTemplateDir, getTemplatesRoot } from '../../utils/files.js'
import { appendEnvExample } from '../../utils/nuxt-config.js'

export const r2Module: Module = {
  category: 'Storage',
  id: 'r2',
  name: 'Cloudflare R2 (file storage)',
  description: 'S3-compatible file storage via Cloudflare R2 with pre-signed upload URLs',
  deps: ['@aws-sdk/client-s3', '@aws-sdk/s3-request-presigner'],
  devDeps: [],
  nextSteps: 'Fill in the R2 credentials in your .env:\n  CLOUDFLARE_ACCOUNT_ID, R2_ACCESS_KEY_ID, R2_SECRET_ACCESS_KEY, R2_BUCKET_NAME',

  async apply(ctx: ProjectContext) {
    const src = join(getTemplatesRoot(), 'r2')
    copyTemplateDir(src, ctx.targetDir, ctx.variables)

    appendEnvExample(ctx.targetDir, [
      'CLOUDFLARE_ACCOUNT_ID=your_cloudflare_account_id',
      'R2_ACCESS_KEY_ID=your_r2_access_key_id',
      'R2_SECRET_ACCESS_KEY=your_r2_secret_access_key',
      `R2_BUCKET_NAME=${ctx.variables.projectName}`,
    ])
  },
}
