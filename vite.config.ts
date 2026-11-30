import { defineConfig } from 'vite';
import react from '@vitejs/plugin-react';
import {localChartSearch} from './dev/chart-search.ts';
export default defineConfig({
  plugins: [react(), localChartSearch()],
  server: {
    fs: {
      // Preserve Vite defaults and keep local playlists and backups off HTTP.
      deny: ['.env', '.env.*', '*.{crt,pem}', '**/.git/**', '**/private-playlists/**', '**/jamhub-backup-*.json'],
    },
  },
});
