import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import type {Plugin} from 'vite';

const digest = (data: string | Uint8Array) => createHash('sha256').update(data).digest('base64');

export function offline(): Plugin {
  return {
    name: 'jamhub-offline',
    apply: 'build',
    enforce: 'post',
    generateBundle: {
      order: 'post',
      handler(_, bundle) {
        const files: Record<string, string> = {};
        for (const item of Object.values(bundle)) {
          const name = item.fileName;
          if (name !== 'index.html' && !/^assets\/[\w.-]+\.(js|css|woff2?|png|svg|webp|jpe?g|avif)$/i.test(name)) continue;
          files[name === 'index.html' ? '/' : '/' + name] = digest(item.type === 'chunk' ? item.code : item.source);
        }
        if (!files['/']) this.error('JamHub offline requer index.html');
        for (const name of ['manifest.webmanifest', 'icons/jamhub-192.png', 'icons/jamhub-512.png', 'spotify-full-logo-white.svg']) {
          files['/' + name] = digest(readFileSync(new URL('../public/' + name, import.meta.url)));
        }
        const worker = readFileSync(new URL('../src/sw.js', import.meta.url), 'utf8');
        const manifest = JSON.stringify(files);
        const version = digest(worker + manifest);
        this.emitFile({type: 'asset', fileName: 'sw.js',
          source: `const files = ${manifest};\nconst version = "${version}";\n${worker}`});
      },
    },
  };
}
