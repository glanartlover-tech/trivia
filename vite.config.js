import { defineConfig } from 'vite'
import react from '@vitejs/plugin-react'
import tw from '@tailwindcss/vite'
const to = 'http://localhost:3001'
export default defineConfig({ plugins: [react(), tw()], server: { host: true, allowedHosts: true, proxy: {
  '/api': to, '/uploads': to, '/socket.io': { target: to, ws: true } } } })
