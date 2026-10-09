import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { defineConfig } from 'vite'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react(), tailwindcss()],
  build: {
    chunkSizeWarningLimit: 2000,
    // Flags are fetched one at a time on country pages; never inline ~270 of them into the main bundle.
    assetsInlineLimit: (file) => (file.includes('flag-icons') ? false : undefined),
  },
})
