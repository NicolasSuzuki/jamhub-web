import {readFile, writeFile} from 'node:fs/promises';

// Build-only rehearsal. Reads exactly these two public project files.
const root = new URL('../', import.meta.url);
const [html, csv] = await Promise.all([
  readFile(new URL('dist/index.html', root), 'utf8'),
  readFile(new URL('examples/playlist-demo.csv', root), 'utf8'),
]);
const modulePattern = /<script\b(?=[^>]*\btype="module")(?=[^>]*\bsrc="([^"]+)")[^>]*>\s*<\/script>/g;
const modules = [...html.matchAll(modulePattern)].map(match => match[1]);
if (modules.length !== 1 || !modules[0].startsWith('/assets/')) {
  throw new Error('Entrada de produção não reconhecida. Execute npm run build antes do ensaio.');
}
const literal = value => JSON.stringify(value).replaceAll('<', '\\u003c');
const panel = `
<section aria-label="Ensaio de rede da Sprint 0" style="padding:16px;border-bottom:2px solid #d9b65e">
  <h1>Ensaio de rede da Sprint 0</h1>
  <p>Ensaio sem seletor nativo, apenas dados demo; observar resultado do App.
  O botão usa o mesmo campo de arquivo e evento change da importação normal.</p>
  <button id="demo-import" type="button" disabled>Importar CSV demo no ensaio</button>
  <p id="demo-status" role="status" aria-live="polite">Envios ao campo do App: 0. Carregando ensaio.</p>
</section>
<script type="module">
const status = document.getElementById('demo-status');
const button = document.getElementById('demo-import');
const allowedOrigin = 'http://127.0.0.1:5182';
if (location.origin !== allowedOrigin) {
  status.textContent = 'Ensaio recusado. Abra somente ' + allowedOrigin + '/sprint-0-network.html. Nenhum dado foi alterado.';
} else {
  const csv = ${literal(csv)};
  let count = 0;
  button.addEventListener('click', () => {
    const input = document.querySelector('#playlist-import input[type="file"]');
    if (!input) {
      status.textContent = 'Abra Biblioteca e tente novamente. Nenhum arquivo foi enviado ao campo.';
      return;
    }
    const transfer = new DataTransfer();
    transfer.items.add(new File([csv], 'playlist-demo.csv', {type: 'text/csv'}));
    input.files = transfer.files;
    input.dispatchEvent(new Event('change', {bubbles: true}));
    count++;
    status.textContent = 'Envios ao campo do App: ' + count + '. Confira a mensagem e o total de músicas no App; este contador não confirma o resultado da importação.';
  });
  try {
    await import(${literal(modules[0])});
    button.disabled = false;
    status.textContent = 'Envios ao campo do App: 0. Abra Biblioteca e limpe o Network antes de importar.';
  } catch {
    status.textContent = 'Falha ao carregar o build. Execute npm run build e gere o ensaio novamente.';
  }
}
</script>`;
if (!/<body(?:\s[^>]*)?>/.test(html) || !html.includes('id="root"')) {
  throw new Error('HTML de produção não reconhecido; arquivo de ensaio não gerado.');
}
const output = html.replace(modulePattern, '').replace(/<body(?:\s[^>]*)?>/, match => match + panel);
await writeFile(new URL('dist/sprint-0-network.html', root), output, 'utf8');
console.log('Ensaio gerado: http://127.0.0.1:5182/sprint-0-network.html');
console.log('Apenas CSV demo embutido; arquivos pessoais não foram lidos. dist/ permanece fora do Git.');
