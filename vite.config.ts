import { dirname } from 'node:path'

import { defineConfig } from 'vite'
import { execSync } from 'node:child_process'
import { fileURLToPath } from 'node:url'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/

const projectRoot = dirname(fileURLToPath(import.meta.url))

function resolveGitSha(): string {
  if (process.env.VITE_GIT_SHA) {
    return process.env.VITE_GIT_SHA
  }
  try {
    return execSync('git rev-parse --short HEAD', { cwd: projectRoot })
      .toString()
      .trim()
  } catch {
    return 'unknown'
  }
}

export default defineConfig({
  plugins: [react()],
  define: {
    // The deploy workflows set this from the git tag. The repo itself stores no version.
    __APP_VERSION__: JSON.stringify(process.env.VITE_APP_VERSION || '0.0.0-dev'),
    __BUILD_SHA__: JSON.stringify(resolveGitSha()),
    __BUILD_TIMESTAMP__: JSON.stringify(new Date().toISOString()),
    __BUILD_ENVIRONMENT__: JSON.stringify(
      process.env.VITE_ENVIRONMENT ?? 'development',
    ),
  },
})
