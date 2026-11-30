import fs from 'fs'
import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'

const pkg = JSON.parse(fs.readFileSync(new URL('./package.json', import.meta.url), 'utf-8'))

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  define: {
    __PARCHMENT_VERSION__: JSON.stringify(pkg.version || '1.0.0'),
  },
  server: {
    proxy: {
      '/api/miro': {
        target: 'https://api.miro.com',
        changeOrigin: true,
        rewrite: (path) => path.replace(/^\/api\/miro/, ''),
      },
    },
  },
})
