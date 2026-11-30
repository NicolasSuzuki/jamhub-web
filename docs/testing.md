# Testes da Sprint 0

## Execução em 30/11/2026

Windows, Node 22.17.0, npm 10.9.2, Vite 7.3.8, React 19.3.1 e TypeScript 5.9.3. Interface validada no navegador próprio do Codex em `http://127.0.0.1:5173`. Primeira rodada com CSV demo e cadastro manual de Wonderwall / Oasis; rodada complementar com playlist pessoal fornecida pelo usuário e controles sintéticos em origem isolada. Os detalhes pessoais não foram incluídos nesta documentação.

| Verificação | Resultado |
|---|---|
| `npm install` | OK: 69 pacotes adicionados; lockfile v3 gerado; auditoria reportou zero vulnerabilidades |
| `npm test` | OK: 25 testes, zero falhas (20 de domínio, 4 de armazenamento e 1 da política de acesso do Vite) |
| `npm run typecheck` | OK: TypeScript estrito, sem erros |
| `npm run build` | OK: build de produção em `dist/` |
| Typecheck estrito da página de testes | OK: compilação avulsa de `tests/browser-harness.tsx` com as opções estritas do projeto |
| Isolamento do build | OK: `dist/` contém somente entrada e assets do app; página/controles sintéticos ausentes |
| Console no navegador | Nenhum erro/aviso capturado ao fim do fluxo |

O Node emitiu somente o aviso de que a remoção de tipos é experimental. O servidor no sandbox não ficou acessível; a validação funcionou com Vite fora do sandbox, restrito a loopback. Isso não é deploy.

Cobertura unitária: BOM, delimitadores, cabeçalhos entre aspas, aspas escapadas, quebras de linha, arquivo vazio/inválido, linhas incompletas, demo, deduplicação normalizada, origens e preservação de todo o progresso; busca por título/artista/playlist; codificação dos atalhos; URLs favoritas seguras; grupos e modos de sugestão; prioridade de revisão e exclusão da faixa atual; persistência v1, dados corrompidos, armazenamento bloqueado e quota excedida.

## Validação de CSV

- [x] Demo: 9 faixas únicas; acentos e artista múltiplo `YUNGBLUD;Halsey` preservados.
- [x] Reimportação: 0 novas músicas; total continua 9; status Dominada, dois grupos e favorito mantidos após recarregar e reimportar.
- [x] Cabeçalho inválido: mensagem explicativa, biblioteca continua com 9 faixas.
- [x] Arquivo sintético acima de 5 MB: recusado, biblioteca continua com 9 faixas.
- [x] Cadastro manual: Wonderwall / Oasis elevou o total de teste a 10.
- [x] CSV pessoal gerado com os metadados retornados pela conexão Spotify do Codex: 30 faixas, resposta READY, sem cursor seguinte ou indicação de filtragem. Retidos somente título/artista; nenhuma API ou autenticação adicionada ao app.
- [x] Parser: 30 faixas únicas, 0 descartadas, 10 com artistas múltiplos e 1 com acento no nome do artista. Aspas no título e nome de playlist com emoji preservados.
- [x] UI real: biblioteca anterior de 10 faixas recebeu 29 novas; a faixa já existente preservou status Aprendendo e grupo Internacional. Total final 39; reimportação após recarga adicionou 0 faixas. Filtro da playlist mostrou 30; busca por artista sem acento e por participante de faixa com artistas múltiplos encontrou 1 faixa cada.
- [x] CSV pessoal em `private-playlists/playlist-validacao.csv`, ignorado pelo Git. Nenhuma lista pessoal ou identificador da playlist incluído em arquivos versionáveis.
- [x] Arquivo pessoal bloqueado também no HTTP do Vite: 403 nas rotas normal, `?raw` e `/@fs/`. Reimportação pelo seletor local após o bloqueio continuou com 0 novas e total 39.

Arquivos sintéticos de erro/tamanho foram temporários e não fazem parte do projeto.

## Persistência e deduplicação

- [x] Dominada, dois grupos e URL favorita recuperados ao recarregar.
- [x] Reimportação sem duplicatas/perda de progresso; testes também conferem última prática e combinação de playlists sem repetir origens.
- [x] Formato v1 mantido; leitura e escrita de todo o progresso cobertas por testes.
- [x] Dados inválidos não apagados durante leitura; indisponibilidade e quota sinalizadas nos testes de armazenamento.
- [x] Falhas reproduzidas no App real com métodos instrumentados na origem sintética 5180: quota excedida, leitura bloqueada e dados corrompidos. Avisos corretos e dados preservados; detalhes na rodada complementar abaixo. Não equivale a esgotar fisicamente o armazenamento do navegador.

## Busca por música e artista

- [x] `legiao` encontra Tempo Perdido / Legião Urbana; `pagina` encontra Página de Amigos.
- [x] Testes cobrem acentos, caixa, espaços, título, artista e playlist.
- [x] Navegação Início / Buscar / Biblioteca e cadastro manual funcionam.
- [x] Busca informa que abre pesquisas externas, sem prometer resultados agregados.

## Recomendações e filtros por grupo

- [x] Clássicos e MPB: Pontes Indestrutíveis elegível; Emo e Rock: Pontes e Cedo ou Tarde; Internacional: Yellow.
- [x] Sugerir música respeita cada grupo; filtro Dominada mostra somente Pontes no conjunto preparado.
- [x] Quero aprender e Quero revisar selecionam Yellow em Internacional (Aprendendo).
- [x] Quero aprender em grupo com apenas uma faixa Dominada mostra aviso de ausência de elegíveis.
- [x] Revisão em Emo e Rock priorizou Cedo ou Tarde, nunca tocada. Após Toquei hoje e seleção de outra faixa, priorizou Pontes, cuja prática era anterior.
- [x] Biblioteca inicialmente vazia mostra orientação; revisão sem elegíveis mostra aviso.
- [x] Testes cobrem evitar faixa atual quando há alternativa e repetição quando existe só uma elegível.

## Atalhos para Cifra Club e Ultimate Guitar

As 20 URLs foram obtidas da interface para 5 músicas nacionais e 5 internacionais e abertas no navegador próprio do Codex. Os links preservaram título/artista e filtro de domínio. Os atalhos abrem pesquisas no Google; a fonte original só abre quando um resultado é escolhido. A tabela registra a primeira página, sem concluir que uma cifra inexistia.

| Música / artista | Busca Cifra Club | Busca Ultimate Guitar |
|---|---|---|
| Pontes Indestrutíveis / Charlie Brown Jr. | Sem resultado da fonte identificado na primeira página | Sem resultado da fonte identificado na primeira página |
| Cedo ou Tarde / NX Zero | Resultado correto; cifra aberta na fonte | Resultado CHORDS correto; cifra aberta na fonte |
| Alguém Que Te Faz Sorrir / Fresno | Resultado correto; versão simplificada aberta na fonte | Resultado do Cifra Club apareceu; nenhum resultado UG identificado |
| Tempo Perdido / Legião Urbana | Sem resultado da fonte identificado na primeira página | Sem resultado da fonte identificado na primeira página |
| Página de Amigos / Chitãozinho & Xororó | Sem resultado da fonte identificado na primeira página | Sem resultado da fonte identificado na primeira página |
| Yellow / Coldplay | Sem resultado da fonte identificado na primeira página | Sem resultado da fonte identificado na primeira página |
| The Only Exception / Paramore | Sem resultado da fonte identificado na primeira página | Sem resultado da fonte identificado na primeira página |
| Doomed / Bring Me The Horizon | Sem resultado da fonte identificado na primeira página | Resultado CHORDS correto; cifra aberta na fonte |
| 11 Minutes / YUNGBLUD;Halsey | Sem resultado da fonte identificado na primeira página | Sem resultado da fonte identificado na primeira página |
| Wonderwall / Oasis | Sem resultado da fonte identificado na primeira página | Sem resultado da fonte identificado na primeira página |

Quatro jornadas chegaram à cifra em duas ações a partir da música selecionada: abrir pesquisa e escolher resultado. As outras chegaram somente à pesquisa (uma ação), sem cifra utilizável confirmada nesse percurso. Não houve login ou pagamento nos quatro acessos confirmados. Um redirecionamento transitório do Google para `/sorry/` foi observado; a pesquisa depois carregou sem intervenção. Tempos da automação não foram usados como medida de tempo humano até tocar.

Páginas originais verificadas, sem copiar cifras para o app:

- [Cedo ou Tarde — Cifra Club](https://www.cifraclub.com.br/nx-zero/cedo-ou-tarde/)
- [Cedo ou Tarde — Ultimate Guitar](https://tabs.ultimate-guitar.com/tab/nx-zero/cedo-ou-tarde-chords-3779402)
- [Alguém Que Te Faz Sorrir — Cifra Club](https://www.cifraclub.com.br/fresno/alguem-que-te-faz-sorrir/simplificada.html)
- [Doomed — Ultimate Guitar](https://tabs.ultimate-guitar.com/tab/bring-me-the-horizon/doomed-chords-1766049)

- [x] Favorito de [Pontes Indestrutíveis](https://www.cifraclub.com.br/charlie-brown-jr/pontes-indestrutiveis/) salvo, persistido e aberto diretamente com uma ação; página correta do Cifra Club confirmada.
- [x] Campo vazio remove favorito; URL válida pode ser salva novamente.
- [x] Host enganoso `cifraclub.com.br.evil.com` rejeitado na UI; protocolos, credenciais e portas indevidos rejeitados nos testes.
- [ ] Medir tempo até cifra utilizável e cliques na playlist real, incluindo versões, anúncios e bloqueios.

## Responsividade e acessibilidade

- [x] Desktop e larguras simuladas de 320, 390, 700, 701 e 1440 px: largura de rolagem igual à largura útil após correção; sem overflow horizontal.
- [x] Visual mobile: navegação inferior, controles e links com quebra de linha; painel selecionado legível.
- [x] Foco: Tab a partir do filtro da biblioteca chega à faixa; contorno verde de 2 px confirmado.
- [ ] Celular físico: testar toque, teclado virtual, rolagem e alternância entre app e fontes.
- [ ] Teste completo com leitor de tela ainda não realizado.

## Privacidade e limites

- [x] Código revisado: CSV lido por `File.text()`, sem upload, telemetria, iframe ou incorporação de cifras/letras. Apenas metadados e progresso persistidos localmente.
- [ ] Confirmar ausência de envio do CSV pelo Network do DevTools; revisão do código não substitui captura de rede.
- [x] Nenhuma dependência nova declarada, backend, autenticação, API paga ou credencial introduzida.
- [x] Git local em main, origin configurado. Remoto inicialmente vazio; commit 94d7c01 enviado com autorização do usuário. CSV pessoal fora do Git e nenhum deploy.

## Problemas encontrados e correções

1. Overflow a 320 px por tamanho mínimo implícito da grade: coluna de `main` ajustada para `minmax(0,1fr)`; título selecionado pode quebrar palavras longas. Revalidado nos cinco breakpoints.
2. Importação usava biblioteca capturada antes de `await File.text()`: merge agora usa biblioteca mais recente para preservar edições/importações concorrentes. Reimportação e progresso cobertos por testes; leitura artificialmente atrasada validada na rodada complementar da UI.
3. Arquivo grande não limpava seletor: validação movida para dentro do `try/finally` existente.
4. Aviso de erro podia continuar após salvar: gravação bem-sucedida limpa aviso anterior.
5. Armazenamento sem testes: adicionados quatro cenários do formato v1; extensão `.ts` no import permite executá-los no Node sem biblioteca nova.
6. CSV ignorado pelo Git ainda era servido pelo Vite: status HTTP 200 observado sem ler o corpo. Adicionada negação de `private-playlists/`, preservando os padrões de proteção instalados. Após reiniciar automaticamente, CSV retornou 403 nas três rotas verificadas e `.git/config` também retornou 403; app e demo continuaram com 200. Teste automatizado usa a política resolvida real do Vite e cobre caminhos privados aninhados, segredos e acesso ao app/demo. O teste inicialmente falhou por exigir caminhos normalizados no Windows; ajustado com `normalizePath` da própria API Vite, depois passou.

## Rodada complementar — falhas, concorrência e rede

Página de teste `tests/browser-harness.html`, com App real e dependências existentes, sem biblioteca nova. Recusa origens diferentes de `http://127.0.0.1:5180` e bibliotecas preexistentes sem marcador sintético. Não prepara dados automaticamente. A recusa ao abri-la em 5173 foi confirmada; a biblioteca pessoal não é usada pelo teste.

Para reproduzir:

```bash
node node_modules/vite/bin/vite.js --host 127.0.0.1 --port 5180 --strictPort
```

Abra `http://127.0.0.1:5180/tests/browser-harness.html` e use apenas o CSV demo. Os controles de falha ficam nessa página de desenvolvimento, fora da entrada de produção.

| Cenário | Ações no navegador Codex | Evidência observada |
|---|---|---|
| Quota excedida | Preparar biblioteca, selecionar faixa, bloquear gravação, mudar status | Aviso de falha; 1 tentativa e 0 gravações bem-sucedidas; 209 bytes e fingerprint idênticos; status anterior mantido |
| Recuperar gravação | Restaurar acesso e mudar status | Status Dominada persistido; aviso anterior removido |
| Leitura bloqueada | Bloquear leitura e remontar App | Aviso de biblioteca ilegível; após restaurar acesso, tentativa de cadastrar faixa continua protegida até remonte; nenhuma nova gravação |
| Dados corrompidos | Corromper JSON sintético, remontar e tentar cadastrar | JSON inválido de 1 byte preservado; aviso de recuperação; snapshot sintético anterior restaurado pelo controle de teste |
| Importação concorrente com edição | Segurar File.text, escolher demo, alterar status/grupo/favorito/prática e cadastrar outra faixa antes de liberar | Leitura pendente confirmada; após liberar, 11 faixas (1 inicial + 1 cadastro + 9 demo); todo progresso e cadastro intermediário mantidos |
| Reimportação após concorrência | Escolher demo novamente | 0 novas faixas, total 11; nenhum erro de console |
| Chamadas de rede da importação | Instrumentar fetch, XMLHttpRequest e sendBeacon e executar os fluxos acima | 0 tentativas registradas, inclusive importação e reimportação |

Essa instrumentação começa após carregar os módulos do App e observa chamadas dessas três APIs. Não captura navegações, recursos HTML/CSS, WebSocket, workers, extensões ou tráfego anterior. Portanto, é evidência de execução complementar à revisão de código; a captura completa no painel Network do DevTools continua pendente. Nenhum dado pessoal foi usado nessa instrumentação.

## Aceite e próximos passos

CSV pessoal, persistência, concorrência e falhas controladas foram validados. Sprint 0 permanece aberta até celular físico, captura no Network e medição/confirmação da redução de atrito na jornada real. Busca externa apresentou resultados irregulares nesta execução; não há evidência para contratar API ou ampliar escopo.

No piloto, registrar música, utilidade da sugestão, tempo, cliques, trocas de app e pesquisas repetidas. O registro de 7 dias proposto no produto pode orientar a próxima sprint. Backup/exportação continua no backlog, sem implementação nesta sprint.

## Jornada de busca e favoritos — 30/11/2026

Cinco testes de domínio novos cobrem playlist exata e múltiplas origens, combinação AND dos filtros, cifra salva sem deduzir disponibilidade, ordem/imutabilidade e recomendações no conjunto filtrado. Não houve alteração no modelo Song nem no formato local v1.

Validação no navegador próprio do Codex:

- [x] Filtro de playlist pessoal mostrou 30 faixas; busca sem acento restringiu a 1; troca de aba preservou a busca. Combinar grupo incompatível resultou em 0, com aviso de sugestão sem elegíveis.
- [x] Só com cifra salva mostrou a faixa com favorito existente. Sugerir música respeitou o conjunto filtrado. Limpar filtros pelo teclado recuperou as 39 faixas, sem alterar progresso.
- [x] Minha cifra na linha abriu a página correta em uma ação, mantendo outra faixa selecionada no app; link separado do botão selecionar.
- [x] Seleção e sugestão repetida da única elegível focaram o h2 do painel e o deixaram visível a 320 px. Edição de grupo manteve foco no checkbox.
- [x] Larguras de 320, 390, 700, 701 e 1440 px sem overflow horizontal; status e atalho da cifra continuam visíveis no mobile.
- [x] Em origem sintética 5180: Enter cadastrou uma faixa; repetição após recarga não duplicou nem perdeu status Aprendendo, grupo e favorito. Biblioteca pessoal de 5173 preservada.
- [x] Enter salvou/removeu favorito, com feedback junto ao campo. javascript: e host enganoso recusados; aria-invalid e aria-describedby conferidos. A 320 px, erro local visível entre 452 e 500 px de altura, acima da navegação inferior.
- [x] Cadastro incompleto exibiu erro junto ao formulário, identificando campo inválido. Nenhum erro/aviso de console capturado ao fim do teste.
- [x] Reimportação do CSV pessoal após as mudanças adicionou 0 faixas e manteve o total 39.

Captura completa de rede, leitor de tela completo, celular físico e tempo até tocar continuam pendentes; as verificações acima não substituem esses aceites.
