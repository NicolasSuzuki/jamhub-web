import {test} from 'node:test';
import assert from 'node:assert/strict';
import {fileURLToPath} from 'node:url';
import {resolveConfig, isFileLoadingAllowed, normalizePath} from 'vite';
import projectConfig from '../vite.config.ts';

test('servidor bloqueia playlists locais e segredos sem bloquear app ou CSV demo', async () => {
  const config = await resolveConfig({...projectConfig, configFile: false, envFile: false}, 'serve');
  const path = (relative: string) => normalizePath(fileURLToPath(new URL(relative, new URL('../', import.meta.url))));
  for (const relative of ['private-playlists/exemplo.csv', 'private-playlists/subpasta/exemplo.csv', '.env', '.env.local', 'segredo.pem', '.git/config']) {
    assert.equal(isFileLoadingAllowed(config, path(relative)), false, relative);
  }
  for (const relative of ['src/App.tsx', 'examples/playlist-demo.csv']) {
    assert.equal(isFileLoadingAllowed(config, path(relative)), true, relative);
  }
});
