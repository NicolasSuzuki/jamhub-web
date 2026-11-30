import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  server: {
    fs: {
      // Preserve Vite 7 defaults and keep local playlist exports off HTTP.
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/private-playlists/**'],
    },
  },
});
