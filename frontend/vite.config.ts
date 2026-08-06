import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'

// https://vite.dev/config/
export default defineConfig({
  plugins: [react()],
  server: {
    // In production the API is served from the same origin as the built frontend.
    // In dev they're two separate servers, so proxy /api straight to the backend —
    // keeps API calls in the app code identical ("/api/...") in both environments.
    proxy: {
      '/api': {
        target: 'http://localhost:5295',
        changeOrigin: true,
      },
    },
  },
})
