import { spawnSync } from 'node:child_process'
import pc from 'picocolors'

/**
 * Ensures `bun` is available for dependency installs (`bun install`, `bun add`, etc.).
 * Exits the process with a clear message if not.
 */
export function requireBunForPackageOperations(): void {
  const result = spawnSync('bun', ['--version'], {
    encoding: 'utf-8',
    stdio: ['ignore', 'pipe', 'ignore'],
  })
  const v = result.stdout?.trim()
  if (result.status !== 0 || !v) {
    console.error(
      pc.red('\nproject-gen needs Bun on your PATH to install packages in generated projects.'),
    )
    console.error(pc.dim('  Install Bun: https://bun.sh\n'))
    process.exit(1)
  }
}
