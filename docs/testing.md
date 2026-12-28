# Testes do JamHub

Para o estado atual, consulte o [roadmap](roadmap.md) e o [checklist físico](#aceite-no-chrome-android-e-no-pwa-instalado). As execuções abaixo registram versões específicas do app.

## Sprint 0 — execução em 30/11/2026

Windows, Node 22.17.0, npm 10.9.2, Vite 7.3.8, React 19.3.1 e TypeScript 5.9.3. Interface validada no navegador próprio do Codex em `http://127.0.0.1:5173`. Primeira rodada com CSV demo e cadastro manual de Wonderwall / Oasis; rodada complementar com playlist pessoal fornecida pelo usuário e controles sintéticos em origem isolada. Os detalhes pessoais não foram incluídos nesta documentação.

| Verificação | Resultado |
|---|---|
| `npm install` | OK: 69 pacotes adicionados; lockfile v3 gerado; auditoria reportou zero vulnerabilidades |
| `npm test` | OK: 25 testes, zero falhas (20 de domínio, 4 de armazenamento e 1 da política de acesso do Vite) |
| `npm run typecheck` | OK: TypeScript estrito, sem erros |
| `npm run build` | OK: build de produção em `dist/` |
| Typecheck estrito da página de testes | OK: compilação avulsa de `tests/browser-harness.tsx` com as opções estritas do projeto |
| Isolamento do build limpo | OK: após `npm run build`, `dist/` contém somente entrada e assets do app; página/controles sintéticos ausentes |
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
- [x] Medição automatizada de cliques e tempo em uma busca da playlist pessoal e no favorito existente; resultados e limites abaixo. A busca pessoal não chegou a uma cifra útil nessa tentativa.
- [ ] Medir tempo humano até cifra utilizável e confirmar redução de atrito, incluindo escolha de versão, anúncios e bloqueios.

## Responsividade e acessibilidade

- [x] Desktop e larguras simuladas de 320, 390, 700, 701 e 1440 px: largura de rolagem igual à largura útil após correção; sem overflow horizontal.
- [x] Visual mobile: navegação inferior, controles e links com quebra de linha; painel selecionado legível.
- [x] Foco: Tab a partir do filtro da biblioteca chega à faixa; contorno verde de 2 px confirmado.
- [x] Teste básico aceito pelo usuário no Android: nove faixas do demo, painel da faixa selecionada e navegação inferior visíveis nas capturas.
- [ ] Teclado virtual, retorno das fontes e persistência após recarga não observados no aparelho.
- [ ] Teste completo com leitor de tela ainda não realizado.

## Privacidade e limites

- [x] Código revisado: CSV lido por `File.text()`, sem upload, telemetria, iframe ou incorporação de cifras/letras. Apenas metadados e progresso persistidos localmente.
- [x] Captura no Network do DevTools: nenhuma nova requisição na importação/reimportação do demo pelo importador do build, inclusive após recarga. Arquivo entregue ao campo por botão de ensaio; seletor nativo validado separadamente no Codex. Detalhes e limites abaixo.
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

Essa instrumentação começa após carregar os módulos do App e observa chamadas dessas três APIs. Não captura navegações, recursos HTML/CSS, WebSocket, workers, extensões ou tráfego anterior. É evidência complementar à revisão de código e à captura posterior no painel Network descrita abaixo. Nenhum dado pessoal foi usado nessa instrumentação.

## Captura no Network — build de produção

Executada no Chrome porque o navegador próprio do Codex não expõe o painel Network nessa sessão. Gravação ativa, filtro All, campo de filtro vazio, log limpo depois de carregar o ensaio. O carregamento capturou HTML, JS e CSS locais; o drawer What's New do próprio DevTools também carregou recursos. Nenhuma dessas requisições foi atribuída à importação.

O controle do seletor nativo ficou bloqueado pela ferramenta de navegador. Para manter a captura reproduzível, `tests/prepare-network-validation.mjs` usa apenas módulos Node já disponíveis, lê `dist/index.html` e `examples/playlist-demo.csv` e gera uma página temporária. O botão cria um File, preenche o input de arquivo do App real via DataTransfer e dispara change. Não substitui o parser, o merge nem a persistência; o CSV fica embutido no ensaio, sem requisição durante o clique. Não usa dados pessoais nem altera `src/`.

```bash
npm run build
node tests/prepare-network-validation.mjs
node node_modules/vite/bin/vite.js preview --host 127.0.0.1 --port 5182 --strictPort
```

Abra `http://127.0.0.1:5182/sprint-0-network.html`. No DevTools, selecione Network → All, mantenha a gravação ativa e limpe o log antes de clicar em Importar CSV demo no ensaio. Use uma biblioteca de teste nessa origem; os dados do navegador do Codex em 5173 ficam separados.

| Rodada | Resultado do App | Network após limpar o log |
|---|---|---|
| Primeira importação | 9 novas músicas, 0 linhas descartadas | Sem linhas de requisição; painel Currently recording network activity |
| Reimportação | 0 novas, 9 únicas no arquivo | Nenhuma nova requisição |
| Recarga e nova reimportação | 9 músicas recuperadas; 0 novas na importação | Nenhuma nova requisição após limpar o carregamento |

A captura cobre o importador executado com o demo nessa sessão. Não foi uma captura do seletor nativo nem do CSV pessoal; ambos já foram testados funcionalmente no Codex. O resultado não representa uma auditoria de todo o tráfego do sistema ou garantia sobre extensões. Não foram exportados HAR ou dados de navegação pessoais. `dist/` é ignorada pelo Git; execute `npm run build` novamente ao terminar para remover o ensaio. O build limpo repetido nesta rodada gerou apenas a entrada e os dois assets do app.

## Tempo e cliques — medição controlada

Medição no navegador do Codex, com biblioteca de 39 faixas já carregada. Relógio da automação iniciado imediatamente antes do primeiro clique e encerrado após inspecionar o destino. Inclui esperas e chamadas da ferramenta; não mede latência isolada do app nem velocidade humana. Não houve nova digitação de título/artista.

| Jornada | Cliques | Tempo observado | Resultado |
|---|---|---|---|
| Selecionar faixa da playlist pessoal → Cifra Club → inspecionar primeira página | 2 | 16,991 s | Termos corretos na pesquisa; nenhuma cifra útil identificada na primeira página. Tempo até cifra utilizável não obtido |
| Minha cifra na linha de uma faixa conhecida já favorita → verificar fonte | 1 | 11,642 s | URL, título da música/artista e menu de versões corretos no Cifra Club; sem etapa de login ou pagamento para abrir |

O favorito medido pertence a uma faixa de exemplo já existente no repertório, não a um novo favorito da playlist pessoal. As 20 buscas anteriores não foram repetidas; a medição pessoal acrescenta uma observação da mesma limitação já registrada. Não há evidência suficiente para declarar atingida a meta humana de escolher em até 20 s ou afirmar redução de atrito aceita pelo usuário.

## Aceite e próximos passos

CSV pessoal, persistência, concorrência, falhas controladas e Network do importador no ensaio de produção foram validados. Sprint 0 encerrada a pedido do usuário. A medição humana da redução de atrito segue para o piloto da Sprint 1. Busca externa apresentou resultados irregulares nesta execução; não há evidência para contratar API ou ampliar escopo.

Teste físico preparado com preview temporário do build na rede local, sem CSV pessoal, deploy ou alteração no firewall. O usuário abriu o preview no celular e aceitou o teste básico. As capturas confirmam a biblioteca com nove faixas e o painel de seleção. Para repetir, execute `node node_modules/vite/bin/vite.js preview --host IP-DO-PC --port 5184 --strictPort` e abra `http://IP-DO-PC:5184/` na mesma rede. Bibliotecas são distintas por dispositivo e origem.

Para facilitar a escolha de arquivo no celular, uma cópia idêntica de `examples/playlist-demo.csv` foi colocada temporariamente em `dist/playlist-demo.csv`; download local retornou HTTP 200 com tipo text/csv. Nenhum CSV pessoal foi disponibilizado. Para reproduzir no PowerShell, após o build use `Copy-Item examples/playlist-demo.csv dist/playlist-demo.csv`, baixe `http://IP-DO-PC:5184/playlist-demo.csv` no celular e selecione o arquivo em Importar playlist. Um novo `npm run build` remove essa cópia e qualquer ensaio; gere um build limpo antes de eventual distribuição autorizada.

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

Captura do importador no Network e medição controlada estão registradas acima. Leitor de tela completo e tempo humano até tocar continuam pendentes; as verificações acima não substituem esses testes.

## Atalhos diretos — Sprint 1

- 28 testes passaram. Typecheck e build concluídos sem erros. Os novos casos cobrem abertura nas duas fontes, correspondência normalizada e busca alternativa para outra fonte, artista ou versão.
- No navegador do Codex, Cedo ou Tarde abriu no Cifra Club e no Ultimate Guitar. Doomed abriu no Ultimate Guitar e acionou a busca preenchida no atalho do Cifra Club. Um favorito existente na biblioteca de teste continuou acessível após recarga.
- O piloto em Android físico foi aceito pelo Product Owner com sete aprovações em oito cenários. A busca do Cifra Club para Doomed abriu e não apresentou cifra útil. O teste de regressão compara a query decodificada e o destino direto do Ultimate Guitar. A abertura no app nativo e as métricas de tempo e toques não foram informadas. [Piloto e LIM-001](sprint-1.md).

## Backup e restauração — Sprint 2

32 testes passaram. Typecheck e build concluíram sem erros. Os testes do formato portátil cobrem ida e volta com todos os campos, biblioteca vazia, BOM, JSON inválido, formato externo, versão desconhecida, faixa inválida, favorito fora dos hosts permitidos, ID duplicado e descarte de campos fora do formato. Os testes de armazenamento cobrem falha de gravação sem alteração dos dados anteriores. A política do Vite também cobre backups no nome padrão.

No navegador do Codex, dois previews do build em `127.0.0.1:5191` e `127.0.0.1:5192` foram usados com uma faixa de teste. A primeira origem exportou um JSON real. Na segunda, a prévia mostrou uma música no arquivo e zero na biblioteca. Cancelar preservou a biblioteca vazia. Confirmar restaurou a faixa com grupo, domínio, favorito e prática. O arquivo reexportado após recarga foi idêntico byte por byte ao original. Uma edição de domínio feita depois de escolher o arquivo bloqueou a substituição. Uma nova seleção permitiu substituir a biblioteca de teste existente. Em viewport estreito de 320 px, a prévia permaneceu dentro da área útil, sem rolagem horizontal.

Deploy confirmado no painel do Cloudflare Pages e acesso verificado no navegador do Codex em [jamhub-web.pages.dev](https://jamhub-web.pages.dev/). A origem publicada abriu com biblioteca vazia. O mesmo backup sintético foi restaurado e a faixa apareceu com status Dominada. Após recarga, o grupo Emo e Rock continuou marcado e Minha cifra manteve o endereço original. Os dados dessa verificação ficaram no navegador de teste. O ZIP publicado continha apenas o HTML e os dois assets do build.

O usuário confirmou exportação e importação reais. Falta comparar totais, favoritos, domínio e última prática após reabrir no Android.

## Tocar agora e cifras — Sprint 6

Com o Chrome ou Chromium disponível, defina `JAMHUB_CHROME` com o caminho do executável e rode:

```powershell
npm run build
node --experimental-strip-types --test tests/home-track.browser.mjs
```

O teste usa o build local, uma biblioteca sintética e um perfil descartável do navegador. Em 320 e 390 px, aciona os caminhos de favorita, catálogo e busca pelo toque. Os destinos são conferidos antes de abrir páginas externas. O roteiro também cobre teclado, seleção repetida, filtros, **Sugerir outra**, prática, retomada da roda e o painel em 900 e 1440 px. Repita no Chrome Android e no PWA instalado para o aceite presencial e para medir o tempo em uso.

O mesmo teste conferiu **Cedo ou Tarde** sem corte e um título longo em duas linhas na barra com favorita a 320 px. Verificou a rejeição de raízes das duas fontes, a gravação de caminhos válidos, a preservação da favorita anterior, a remoção e o resultado de **Só com cifra salva** após recarregar. A prévia também restaurou um backup v1 sintético com link de raiz. Os testes de domínio, backup e armazenamento cobrem segurança da URL, leituras existentes e restauração e mesclagem de v1 e v2.

Em **Revisar**, o navegador conferiu os dois avisos. Com o repertório inteiro em **Quero tocar**, o app orientou usar **Tocar agora** ou alterar o domínio. Após classificar uma faixa e excluí-la por um filtro, orientou ajustar os filtros. Ao limpar o recorte, a faixa voltou a ser recomendada e **Sugerir outra** continuou indicando quando só havia uma opção ou nenhuma no recorte.

## Recuperação local, nomes de backup e CSV

Sobre o baseline `493521c`, a prévia do Chrome em perfis descartáveis conferiu recuperação de v1 a 320 px e v2 a 390 px, cópia exata em armazenamento separado e no download, edição após restaurar, histórico após recarregar e exportação normal do v2. Cancelar, mudar o valor antes da confirmação, simular bloqueio de leitura ou provocar falha de gravação preservaram o valor que estava no armazenamento. Duas seleções válidas de mesmo total foram distinguidas pelo nome, com quebra de nomes longos, foco na prévia, cancelamento e descarte de leituras atrasadas. A reimportação de um CSV com uma das duas faixas, no mesmo nome de playlist, manteve ambas, a favorita, o domínio e o histórico ao reabrir.

Para repetir a suíte completa de navegador, defina `JAMHUB_CHROME` com o executável do Chrome ou Chromium e rode:

```powershell
npm run build
node --experimental-strip-types --test tests/home-track.browser.mjs tests/library-data.browser.mjs tests/search-query.browser.mjs tests/evolution.browser.mjs tests/roda.browser.mjs
```

O Chrome de desktop recebe arquivos por automação. O bloqueio e a quota são simulados. Os atalhos de cifra têm os destinos interceptados para verificação de URL.

## Aceite no Chrome Android e no PWA instalado

Repita os passos no Chrome Android e no PWA instalado com a mesma versão do app, em uma origem de teste com dados descartáveis. Registre a versão do JamHub, do Chrome e do Android e qual ambiente está sendo testado.

1. Pelo seletor nativo de arquivos, escolha um CSV sintético com duas faixas e dê um nome à playlist. Marque domínio, favorita e prática em uma faixa. Reimporte um segundo CSV de um item com o mesmo nome de playlist, reabra o app e confira as duas faixas e o progresso.
2. Exporte um backup v3 pelo navegador e confira o JSON na pasta de downloads. Inicie a seleção de outro arquivo e cancele. Selecione JSONs sintéticos de mesmo total e nomes diferentes, confirme que a prévia mostra o nome escolhido e tente um JSON inválido. Para recuperação, use um v1 de exemplo (`examples/repertoire-default.json`) e um v3 exportado, cada um em um ensaio com dados descartáveis. Em uma origem de teste, pelo DevTools remoto, grave um texto inválido como `{` na chave `jamhub:v1:songs` e recarregue. Confira o aviso, cancele uma vez com original intacto e então confirme a recuperação pelo seletor nativo. Baixe a cópia original e confira o campo `dadosOriginais`. Verifique que o v1 restaura o repertório com histórico vazio e que o v3 mantém o catálogo e histórico exportados, e ensaie também a restauração de um backup v2 legado.
3. Toque duas vezes em **Toquei hoje** na mesma faixa e mude o domínio uma vez. Em **Sua evolução**, confira uma prática no dia e uma mudança de domínio. Compare calendário e resumos semanal e mensal após reabrir. Mescle o mesmo v2 duas vezes sem duplicar eventos. Ao substituir por v1, confira a última prática preservada e o histórico vazio. No **Modo roda**, avance, abra uma fonte e volte à mesma posição.
4. Com TalkBack, percorra o aviso de armazenamento, **Escolher backup**, nome e totais da prévia, cancelar e confirmação. Confira o anúncio do título da faixa, os nomes de **Minha cifra**, **Ver ficha** ou **Ver cifras** e a volta do foco ao fechar a ficha.
5. Repita os [cenários de grupos](#grupos-personalizados) com TalkBack. Confira nomes, estado de seleção, quantidade afetada e retorno do foco após cancelar a exclusão. Registre por ambiente e cenário o resultado, a falha observada ou o motivo de não execução.

### Cifras — Sprints 1 e 6

Faça três passagens por **Tocar agora**, com favorita, catálogo sem favorita e apenas busca. Desde a decisão de buscar no Início carregado, marque tempo e toques na seleção e continue até a cifra utilizável, incluindo resultados externos. Registre os dois acumulados e a diferença entre eles. Confira **Minha cifra** em um toque após selecionar. Anote fonte, navegador ou app, redigitação, trocas de app e retorno. Se desistir, anote motivo e tempo até parar, sem atribuir tempo de sucesso.

O [piloto Android](sprint-1.md) aprovou 7 de 8 cenários. A busca de Doomed no Cifra Club abriu sem cifra útil (LIM-001). A [conferência convencional](sprint-6.md) encontrou seis destinos diretos e dois pelo primeiro resultado. Para comparar o piloto sob demanda, use os mesmos pares de faixa e fonte, inclusive casos sem catálogo. Conte acertos no primeiro resultado, páginas úteis entre as três primeiras e falsos positivos. Correspondência de URL isolada não comprova utilidade.

### Spotify — Sprint 5

Em produção, a [medição parcial](sprint-5.md#medição-da-importação-em-produção--02122026) contou três ações desde o Início ou duas desde a Biblioteca até a tela de conexão. O piloto local de 101 itens verificou paginação. Falta medir o fluxo completo com conta real em cada ambiente.

1. Use uma playlist de teste com uma faixa inédita e outra com progresso. Confira o retorno do OAuth, seleção por nome ou link, total lido e ignorados. Escolha **Usar só nesta sessão**, confira a faixa na Biblioteca e exporte o primeiro backup. Verifique ausência da faixa no JSON e na Biblioteca após recarga.
2. Repita com **Salvar no repertório**. Desconecte, reabra e exporte o segundo backup. Confira título, artista, nome local, progresso preservado e ausência de tokens e IDs do Spotify. Guarde os arquivos fora do Git.
3. Por modalidade, anote estado inicial da conexão e toques por etapa de navegação, autenticação, seleção (incluindo busca e paginação) e confirmação. Cronometre do Início até ver as faixas na Biblioteca. Registre totais apenas para percursos concluídos.

### MusicBrainz — Sprint 8

- [ ] Sem chaves pessoais configuradas, abrir Sobre a música e conferir que os dados locais continuam acessíveis sem formulário de consulta. Com acesso habilitado, consultar uma faixa de origem independente, conferir a prévia e salvar. Reabrir a ficha e confirmar os dados. Nunca usar o token do servidor na interface.

Repita o [roteiro de homologação local](sprint-8.md#s87--homologação-do-enriquecimento-local) pelo seletor Android. Cancele a prévia mista e confira que nada mudou. Confirme apenas entradas válidas, preserve gravações em conflito e confira cobertura, década, lançamento e edição. Compare fichas com e sem metadados. Em paisagem, confira rolagem, link externo, rodapé da roda e retorno do foco com TalkBack. Restaure o v3 e confira metadados, grupos, favorita e histórico após reabrir.

A importação local deve funcionar sem consultar o provedor. No protótipo separado, verificar autenticação da Pages Function, consultas independentes, um único Durable Object privado, intervalo mínimo global de 1,1 s e respeito a `Retry-After` em 429/503. O protótipo não integra a publicação estática.

O aceite físico desses roteiros permanece pendente. A [revisão de UX](ux-review.md) registra QA local da Biblioteca com Spotify simulado.

## Linha, painel e barra do Início

A prévia foi comparada com o [Início desktop](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-680), o [Design System](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-864) e, para os atalhos, o [nó Cifras](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-306). Em desktop, foram conferidos os quatro modos, a miniatura da linha, a hierarquia e os ícones do painel. As ações seguem as decisões do PO e os dados reais da faixa. O link **Cifra ↗** aparece só com favorita, as fontes distinguem link de catálogo de busca no Google, e o painel inclui **Buscar outras versões** e **Detalhes da faixa**. O conector atingiu o limite do plano na leitura do [Início mobile](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-65). A comparação móvel usou as diretrizes do projeto e a captura anterior da implementação.

No Chrome emulado a 320 e 390 px, o teste verificou título longo em duas linhas na lista e na barra, alvos principais de 44 × 44 px, ausência de rolagem horizontal, abertura direta da favorita, busca preenchida, Escape e retorno do foco. O título completo fica disponível na ficha. Também foram conferidos **Continue praticando**, **Sugerir outra**, o Modo roda, a recuperação de backups e a reimportação de CSV.

## Buscar cifra a partir de uma consulta sem resultados

No Chrome, **Buscar cifra de outra música** abriu o formulário com foco em **Música**, reaproveitou o termo pesquisado e manteve o filtro de Buscar. Um filtro de domínio sem texto deixou os campos vazios. Uma nova consulta atualizou o preenchimento automático, e a edição manual protegeu o rascunho nos acionamentos seguintes. As URLs das duas fontes foram interceptadas para conferir os termos escolhidos de música e artista.

## Escuta e karaokê na ficha do repertório

A comparação com os quadros Cifras, Início desktop e Design System confirmou a cifra em destaque verde e as buscas em controles secundários neutros. Os dois novos grupos seguem essa hierarquia. A cota do conector impediu a conferência direta do Início mobile nesta rodada. [Cifras](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-306) · [Início desktop](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-680) · [Design System](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-864) · [Início mobile](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-65)

O roteiro `tests/home-track.browser.mjs` confere no Início, em Buscar, na Biblioteca e no Modo roda que **Ouvir a música** e **Tocar junto** ficam após as cifras e antes da prática. A prévia do Chrome cobre alvos de 44 × 44 px, ordem de teclado, foco visível e retorno à barra com Escape a 320 e 390 px, além de conferir a ficha em desktop a 1440 px. As URLs preservam os espaços, acentos e o caractere `&`. Apenas a busca de karaokê acrescenta `karaoke`.

Na roda, o Chrome abriu uma aba de teste no lugar do YouTube. Ao fechá-la, a ficha e a posição **2 de 3** continuaram abertas e foi possível avançar para **3 de 3**. O aceite de abertura ao vivo, retorno ao app e leitura dos atalhos com TalkBack segue pendente no Chrome Android e no PWA instalado.

## Ficha compartilhada no Início, em Buscar e na Biblioteca

Na prévia do Chrome, abra **Modo roda** com **Pontes Indestrutíveis** e mantenha essa faixa ao passar por **Buscar** e **Biblioteca**. A 320, 390 e 1440 px, o roteiro `tests/home-track.browser.mjs` conferiu **Minha cifra** em verde, as duas fontes com seus ícones e destinos, alvos de pelo menos 44 × 44 px, ausência de rolagem horizontal e o mesmo atalho secundário **Cifra ↗** na linha. As fontes ficaram empilhadas nas fichas estreitas e lado a lado nas fichas inline de desktop. **Próxima música** ficou após as cifras e antes da escuta, com posição preservada entre telas e avanço de uma faixa ao acionar o botão.

O navegador abriu os quatro quadros do Figma. A ficha usa a favorita em verde e os cartões com ícone e fonte primeiro, conforme Cifras e Início desktop, com as ações reais **Abrir cifra** e **Buscar no Google**. A comparação mobile confirmou a mesma hierarquia, com as fontes empilhadas e os rótulos da interface real. [Cifras](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-306) · [Início mobile](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-65) · [Início desktop](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-680) · [Design System](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-864)

## Ficha e rodapé do Modo roda

Na prévia do Chrome a 320, 390 e 1440 px, a roda passou por Cedo ou Tarde e Tempo Perdido com favorita, Doomed com catálogo e uma faixa fictícia de título longo só com busca. O roteiro conferiu destinos de cifra e escuta, outras versões, os controles em **Detalhes da faixa**, o registro manual e a posição dos botões do rodapé ao avançar e concluir. No Início, o conteúdo rolou dentro da ficha enquanto o rodapé permaneceu acessível. Em Buscar e Biblioteca, o rodapé ficou dentro da ficha e acima da navegação móvel.

O mesmo roteiro verificou alvos de pelo menos 44 × 44 px, ausência de rolagem horizontal, foco visível ao tabular, retorno do foco ao fechar a ficha e foco no título após avançar ou concluir. O teste móvel simulou 34 px de área segura. A conferência do recorte físico, do TalkBack e da navegação no Chrome Android e PWA instalado fica para o aceite no aparelho.

Os quadros oficiais serviram de referência para o botão verde, a superfície escura e os cartões de fonte com ícone. A ficha da roda adapta essa hierarquia com cabeçalho de progresso e rodapé de prática e avanço. [Início mobile](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-65) · [Início desktop](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-680) · [Cifras](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-306) · [Design System](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-864)

## Retomada persistente do Modo roda

O teste `tests/roda.browser.mjs` inicia cinco faixas e recarrega no mesmo clique que inicia ou avança. Abre uma aba de teste no lugar de **Minha cifra**, volta à mesma faixa, reabre a aplicação e confirma **Retomar roda · faixa 3 de 5**, seguida pela **4 de 5** na ordem original. Também cobre conclusão e encerramento seguidos de recarga, JSON inválido, IDs removidos, falhas simuladas de leitura, gravação e exclusão da fila e substituição da biblioteca com os mesmos IDs. A prática continuou gravando e o backup exportado manteve o formato v2, com repertório e histórico.

O mesmo roteiro abriu duas abas antes de iniciar a roda, avançou para **2 de 39** em uma delas e removeu os exemplos pela outra. Repor a amostra e recarregar ofereceu **Modo roda**, inclusive no ensaio em uma aba com a exclusão da chave bloqueada. Um avanço atrasado após o encerramento e uma tentativa de encerrar a partir de uma posição desatualizada foram recusados. Na remoção parcial, as duas faixas restantes conservaram a ordem. Uma falha ao copiar essa fila deixou o repertório e a fila anteriores intactos até a nova tentativa.

Em outro ensaio, o teste encerrou a roda na segunda aba entre a leitura da posição e a gravação do avanço pela primeira. A gravação atrasada chegou ao armazenamento e o teste bloqueou a limpeza dela. O marcador da sessão permaneceu removido e o JamHub mostrou **Modo roda** após recarregar. O avanço grava apenas a posição de uma sessão existente. Um novo início é a ação que publica o marcador de outra sessão.

Com o depurador do Chrome, a primeira aba pausou antes de gravar a segunda faixa. A outra aba avançou até **3 de 5**. Mesmo depois que a primeira gravou a posição **2 de 5**, a recarga retomou em **3 de 5**. Cada avanço grava uma entrada distinta na ordem original da sessão, e a retomada usa a posição mais adiante. O roteiro também confirmou que a gravação atrasada fica isolada quando outra roda já começou e que a remoção parcial mantém o avanço ocorrido durante a gravação da biblioteca.

Para o aceite no Chrome Android e no PWA instalado, use cinco faixas de teste. Avance à terceira, abra a cifra e volte. Feche o JamHub, reabra pela mesma origem e perfil, toque **Retomar roda** e confirme a terceira e a próxima faixa. Encerre a roda, reabra novamente e confira que o botão voltou a **Modo roda**. Repita no PWA com conexão e registre se o retorno veio do navegador ou de um app externo. Esse ensaio físico segue pendente.

## Grupos personalizados

Use um perfil Chrome descartável. Após um build local, defina `JAMHUB_CHROME` com o executável e execute `node --experimental-strip-types --test tests/*.browser.mjs`. Em PowerShell, passe os caminhos retornados por `Get-ChildItem tests -Filter "*.browser.mjs"`. Para capturas opcionais, defina `JAMHUB_SCREENSHOTS=.codex-attachments/jamhub-grupos`.

- Reabra uma biblioteca antiga, confira os três grupos e o progresso. Crie e renomeie grupos, confira limites de nomes e cores, associe e exclua um grupo confirmando que as músicas e o histórico permanecem.
- Combine grupos com Sem grupo, texto, domínio e playlist. Selecione faixas em páginas diferentes, altere filtros e confirme a quantidade selecionada que será afetada. Confira que as demais ficam intactas.
- Importe CSV com associações conhecidas, novas e inválidas; cancele, confirme e reimporte. Teste nomes equivalentes em backups v1, v2 e v3, conflito de identidade, substituição e falha de gravação. Em Spotify, ensaie a sessão temporária e o salvamento com e sem grupos.
- Com 5.000 músicas e 100 grupos, confira filtros, paginação de 100 linhas e seleção coletiva sem truncar o conjunto elegível. Repita os controles em 320, 390 e 1440 px, com teclado, foco, nomes longos e acesso à cifra.
- No Android/PWA, restaure um backup sintético v3, refaça as ações de grupos e teste TalkBack. OAuth e seletores nativos permanecem testes físicos.
