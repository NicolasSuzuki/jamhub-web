# Sprint 0 — prova de conceito e validação

Objetivo: importar uma playlist real, encontrar uma música, abrir a fonte sem redigitação e recuperar o progresso após recarregar.

## Status verificado em 30/11/2026

| ID | Tarefa | Critério de aceite | Estado real |
|---|---|---|---|
| S0-01 | Definir escopo e arquitetura | Produto, ADRs, regras e backlog documentados | Feito; escopo mantido |
| S0-02 | Starter React + TS | Código, scripts e estrutura presentes | Validado: app executa, tipos e build passam |
| S0-03 | Ambiente e Git | npm install, lockfile, dev server, build OK; conectar repositório informado pelo usuário e versionar arquivos | Feito: commit inicial 94d7c01 enviado para origin/main com autorização do usuário; dados pessoais excluídos |
| S0-04 | CSV e deduplicação | Importar amostra real e reimportar sem perder dados; unitários verdes | Validado com CSV pessoal de 30 faixas, demo e sintéticos; reimportação após recarga sem duplicatas/perda de progresso; leitura concorrente validada na UI |
| S0-05 | Acesso às fontes | Testar 5 nacionais e 5 internacionais em Cifra Club/UG; registrar cliques e falhas | 20 buscas verificadas; 4 cifras abertas pelos resultados e 1 por favorito; medição controlada de busca pessoal e favorito registrada; tempo humano e aceite de menor atrito pendentes |
| S0-06 | Biblioteca e recomendações | Status, grupo, favorito e sugestões funcionam e persistem | Validado com dados de teste na UI e unitários, incluindo prioridade após prática |
| S0-07 | Responsividade | Testar desktop e celular de verdade | Desktop e 5 larguras simuladas validados; overflow corrigido; teste básico no celular aceito pelo usuário, com nove faixas e painel selecionado visíveis |
| S0-08 | Go/no-go | Registrar atritos e decisão sobre busca agregada | GO para piloto pessoal; Sprint 0 encerrada a pedido do usuário |

Evidências e limitações em [testing.md](testing.md). `npm install`, 25 testes, typecheck e build concluídos sem erros; testes, tipos e build repetidos nesta rodada com sucesso. Network do DevTools sem novas requisições nas importações do demo pelo importador do build real, com entrega do arquivo por botão de ensaio. Nenhuma API, cobrança, autenticação, backend ou dependência nova declarada. Commit inicial e push autorizados realizados; nenhum deploy. CSV pessoal excluído do Git e bloqueado no servidor de desenvolvimento.

## Encerramento

Sprint 0 encerrada a pedido do usuário com a prova de conceito validada e o teste básico no celular aceito. A medição de tempo humano e de redução de atrito passa ao piloto da Sprint 1.

Captura de rede concluída para o importador no ensaio de produção: demo importado e reimportado sem novas requisições, inclusive após recarga. Limitação: o arquivo foi entregue ao campo por um botão de teste; o seletor nativo foi validado separadamente no navegador Codex. O usuário aceitou o teste básico no celular. As capturas mostram nove faixas e o painel da música selecionada. Teclado virtual, retorno das fontes e persistência após recarga não foram observados no aparelho.

## Jornada de busca e favoritos — continuação autorizada

O usuário escolheu essa frente em 30/11/2026. Implementação local: filtro por playlist e cifra salva, combinação com texto/grupo/domínio, sugestões no mesmo conjunto, atalho direto da cifra na biblioteca, foco no painel ao selecionar/sugerir e formulários com Enter/avisos próximos ao campo. Validado no navegador do Codex com dados pessoais preservados e dados sintéticos para alterações de teste. Detalhes em [testing.md](testing.md).

Esta entrega inicia a frente de jornada da Sprint 1, sem declarar encerrada a Sprint 0 ou acrescentar busca agregada, API, autenticação ou backup.

## Próximas sprints (proposta)
Sprint 1: colher aceite da jornada implementada e medir atrito de busca/favoritos; avaliar busca agregada somente após evidência de necessidade e viabilidade de custo. Aceite: abrir uma fonte sem nova digitação e recuperar a favorita com uma ação.
Sprint 2: backup/exportação e importação de biblioteca, edição de grupos, filtros informados de dificuldade/afinação. Aceite: recuperar dados de backup sem perdas. Estimativa 4–7h.
Sprint 3: personalizar recomendações, priorizar revisões e modo roda; usar playlists como universo de músicas, não dados de popularidade inventados. Aceite: sugestão útil em cada grupo. Estimativa 4–6h.
Sprint 4 opcional: PWA, deploy estático e OAuth Spotify se elegível. Reavaliar custo e políticas antes.
