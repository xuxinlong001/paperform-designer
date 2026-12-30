import { fileURLToPath, URL } from 'node:url'
import { defineConfig } from 'vite'
import vue from '@vitejs/plugin-vue'

const externalIds = [
  'vue',
  'pinia',
  'element-plus',
  'jsbarcode',
  'qrcode',
  '@worm-print-platform/core',
  '@worm-print-platform/core/designer'
]

export default defineConfig({
  plugins: [vue()],
  build: {
    lib: {
      entry: fileURLToPath(new URL('./src/index.ts', import.meta.url)),
      formats: ['es'],
      fileName: 'paperform-designer',
      cssFileName: 'paperform-designer'
    },
    rollupOptions: {
      external: (id) => externalIds.includes(id) || id.startsWith('element-plus/')
    }
  }
})
