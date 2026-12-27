import { defineConfig, loadEnv } from 'vite'
import react from '@vitejs/plugin-react'
import tailwindcss from '@tailwindcss/vite'
import { fileURLToPath, URL } from 'node:url'

// Env comes from the single root .env. VITE_API_URL / VITE_COMMERCE_URL win;
// otherwise derive them from PERCEPTRON_PORT / COMMERCE_PORT on localhost.
export default defineConfig(({ mode }) => {
  const env = loadEnv(mode, '../..', '')
  const apiUrl = env.VITE_API_URL || `http://localhost:${env.PERCEPTRON_PORT || 4002}`
  const commerceUrl = env.VITE_COMMERCE_URL || `http://localhost:${env.COMMERCE_PORT || 4001}`
  return {
    envDir: '../..',
    envPrefix: ['VITE_'],
    define: {
      'import.meta.env.VITE_API_URL': JSON.stringify(apiUrl),
      'import.meta.env.VITE_COMMERCE_URL': JSON.stringify(commerceUrl),
    },
    plugins: [react(), tailwindcss()],
    resolve: { alias: { '@': fileURLToPath(new URL('./src', import.meta.url)) } },
    server: { port: 5173 },
  }
})
