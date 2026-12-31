import react from '@vitejs/plugin-react'
import { defineConfig } from 'vite'
import { mamaPwa } from './build/pwa.ts'

// https://vite.dev/config/
export default defineConfig({
  server: {
    host: true,
  },
  resolve: {
    dedupe: ['three'],
  },
  devtools: {
    // Remove this `apply` property to enable devtools for build as well
    apply: 'serve',
  },
  plugins: [react(), mamaPwa()],
})
