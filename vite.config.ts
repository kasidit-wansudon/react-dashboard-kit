import tailwindcss from '@tailwindcss/vite'
import react from '@vitejs/plugin-react'
import { defineConfig, loadEnv } from 'vite'
import { demoApi } from './mock/plugin.ts'

export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, import.meta.dirname)
  return {
    // With a real backend in VITE_API_URL the demo API is not started.
    plugins: [react(), tailwindcss(), !env.VITE_API_URL && demoApi()],
    resolve: { alias: { '@': `${import.meta.dirname}/src` } },
  }
})
