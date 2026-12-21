# Arquitetura e decisões

## Inicial
```text
CSV local --> parser --> merge/dedup --> localStorage
                              |              |
                              +---- UI React + filtros e recomendação
                                        |
                                        +-- links externos HTTPS
```
- src/domain.ts: modelos, importador CSV, dedup, busca, validação de links e recomendação.
- src/storage.ts: validação de dados locais e persistência.
- src/backup.ts e src/BackupPanel.tsx: arquivo JSON portátil e interface de exportação, prévia e confirmação da substituição.
- src/App.tsx: interface e orquestração.
- src/style.css: responsividade, tema próprio.
- tests/domain.test.ts: testes de domínio sem dependências externas.
- tests/storage.test.ts: persistência v1, recuperação e falhas de armazenamento com armazenamento simulado.
- tests/dev-server.test.ts: política real do Vite para bloquear playlists privadas e segredos, mantendo app/demo acessíveis; usa apenas as dependências já instaladas.
- tests/browser-harness.html e tests/browser-harness.tsx: App real com controles de falha e leitura atrasada, restritos à origem sintética `http://127.0.0.1:5180`; não fazem parte da entrada de produção.
- tests/prepare-network-validation.mjs: gera ensaio temporário em `dist/`, somente para `http://127.0.0.1:5182`, com o bundle de produção e CSV demo embutido. Serve para observar o importador no Network sem HMR ou seletor nativo. Um novo build remove o ensaio; não é uma funcionalidade do app.

A chave `jamhub:v1:songs` é mantida. O formato v3 reúne músicas, catálogo de grupos, eventos e escopo da roda na mesma gravação. A leitura reconhece o array original e v2, deduplica vínculos legados e fornece os três grupos originais com IDs estáveis. O catálogo vazio em v3 também é válido.

`src/groups.ts` valida catálogo e associações, `src/GroupControls.tsx` reúne os controles de gestão e edição, e `src/csv-group-import.ts` analisa a prévia do CSV. A confirmação de importação revalida o snapshot e grava catálogo e faixas juntos. A sessão Spotify temporária permanece independente.

O backup usa `{format: "jamhub-backup", version: 3, groups: [...], songs: [...], events: [...]}`, separado da chave local. V1 e v2 continuam legíveis. A fila da roda permanece local e separada do backup. A restauração valida todas as faixas e rejeita IDs repetidos antes de apresentar a prévia. Ao confirmar, o app compara a biblioteca revisada com o estado em memória e com o armazenamento. Se detectar alteração, exige nova leitura do arquivo. A UI é atualizada após a gravação bem-sucedida pelo mesmo caminho usado para outras alterações da biblioteca.

`filterSongs` combina grupos selecionados e Sem grupo por OR, em conjunto com texto, domínio, playlist exata e presença de cifra salva. Buscar e Biblioteca renderizam até 100 linhas por página. Seleção em massa e sugestões operam sobre o conjunto filtrado inteiro. A UI usa o resultado tanto para a lista quanto para as sugestões. Filtros ficam na sessão da interface e são preservados entre abas; não alteram a biblioteca persistida. O atalho da cifra salva é irmão do botão da faixa, sem controles interativos aninhados. Foco e rolagem respondem somente à ação de selecionar/sugerir, inclusive seleção repetida, sem roubar foco durante edição.

`server.fs.deny` em vite.config.ts preserva os padrões da versão instalada e bloqueia `private-playlists/` e arquivos com o nome padrão `jamhub-backup-*.json`. O `.gitignore` exclui esses caminhos do versionamento. Arquivos pessoais devem ficar fora de `public/`, que é copiada para o build.

## Decisões (propostas técnicas)
ADR-001: Vite SPA, sem backend para reduzir custo e complexidade. Uma instância por origem/navegador. Node 22.12+ para compatibilidade. React e TypeScript porque stack conhecida.
ADR-002: CSV como fonte inicial das playlists. Spotify Web API em development mode exige Premium do proprietário; integração direta futura somente se não elevar custo e após validar endpoints e políticas. Para OAuth em SPA, avaliar Authorization Code com PKCE e armazenamento de tokens; não inserir client secret em frontend.
ADR-003: links externos e favoritos, sem iframe/scraping. Termos do Cifra Club restringem extração e enquadramento; não prometer visualização interna. Uma busca gera links parametrizados, não resultados verificados. Para reduzir troca de abas, futuro estudo de extensão do navegador, sem extrair/reproduzir conteúdo e respeitando termos.
ADR-004: busca agregada real só após validar fornecedor de pesquisa, condições de créditos e teto de custo. Brave tem créditos condicionais e cadastro de pagamento; não é requisito. Caso adicionada, função de servidor guarda chave, valida domínios e limita consumo. R$ 0 é meta rígida: não habilitar cobrança automaticamente.
ADR-005: localStorage suficiente para prova de conceito. Backup/exportação antes de uso contínuo; IndexedDB apenas quando volume ou necessidades justificarem. Dados separados por origem; não há sync.

## Referências oficiais consultadas em 30/11/2026
- Vite: https://vite.dev/guide/
- Spotify: https://developer.spotify.com/documentation/web-api/tutorials/february-2026-migration-guide
- Spotify: https://developer.spotify.com/documentation/web-api/concepts/quota-modes
- Cifra Club: https://www.cifraclub.com.br/aviso-legal.html
- Brave: https://brave.com/search/api/

## Riscos
Links externos podem não retornar cifra; anúncios, login, paywall ou redirecionamentos podem ocorrer. Dificuldade/afinação não são dedutíveis com segurança dos metadados da playlist. Dedup por título/artista não identifica todas as versões de uma gravação. Armazenamento local pode ser apagado. Não usar scraping para contornar limitações.
