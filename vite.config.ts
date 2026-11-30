import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
export default defineConfig({
  plugins: [react()],
  server: {
    fs: {
      // Preserve Vite defaults and keep local playlists and backups off HTTP.
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/private-playlists/**', '**/jamhub-backup-*.json'],
    },
  },
});
