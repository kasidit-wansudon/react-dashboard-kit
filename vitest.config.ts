import { defineConfig, mergeConfig } from 'vitest/config'
import viteConfig from './vite.config.ts'

export default defineConfig((env) =>
  mergeConfig(viteConfig(env), {
    test: { environment: 'jsdom', include: ['test/*.test.{ts,tsx}'], setupFiles: './test/setup.ts' },
  }),
)
