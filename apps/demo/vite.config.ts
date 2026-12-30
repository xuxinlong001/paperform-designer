import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

export default defineConfig({
  base: process.env.DEMO_BASE ?? '/',
  plugins: [vue()],
  resolve: {
    alias: [
      {
        find: /^paperform-designer\/style\.css$/,
        replacement: fileURLToPath(
          new URL('../../packages/designer/src/styles/index.css', import.meta.url)
        )
      },
      {
        find: /^paperform-designer$/,
        replacement: fileURLToPath(new URL('../../packages/designer/src/index.ts', import.meta.url))
      }
    ]
  },
  server: {
    host: '127.0.0.1',
    port: 5173,
    strictPort: true
  }
})
