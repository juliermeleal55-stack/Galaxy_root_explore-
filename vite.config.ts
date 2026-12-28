import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';

export default defineConfig({
  plugins: [react()],
  server: {
    // Keep LAN access for phone testing, but retain Vite's Host-header checks.
    // Do not set allowedHosts=true: it disables protection against DNS rebinding.
    host: '0.0.0.0',
  },
  preview: {
    host: '0.0.0.0',
  },
  build: {
    target: 'es2022',
  },
});
