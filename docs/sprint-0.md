# Sprint 0 — prova de conceito e validação

Objetivo: importar uma playlist real, encontrar uma música, abrir a fonte sem redigitação e recuperar o progresso após recarregar.

## Status verificado em 30/11/2026

| ID | Tarefa | Critério de aceite | Estado real |
|---|---|---|---|
| S0-01 | Definir escopo e arquitetura | Produto, ADRs, regras e backlog documentados | Feito; escopo mantido |
| S0-02 | Starter React + TS | Código, scripts e estrutura presentes | Validado: app executa, tipos e build passam |
| S0-03 | Ambiente e Git | npm install, lockfile, dev server, build OK; conectar repositório informado pelo usuário e versionar arquivos | Ambiente validado; Git local em main com origin configurado; remoto existente público e vazio; commit/push ainda não solicitados |
| S0-04 | CSV e deduplicação | Importar amostra real e reimportar sem perder dados; unitários verdes | Validado com CSV pessoal de 30 faixas, demo e sintéticos; reimportação após recarga sem duplicatas/perda de progresso; leitura concorrente validada na UI |
| S0-05 | Acesso às fontes | Testar 5 nacionais e 5 internacionais em Cifra Club/UG; registrar cliques e falhas | 20 buscas verificadas; 4 cifras abertas pelos resultados e 1 por favorito; resultados irregulares registrados; tempo/atrito no repertório pessoal pendentes |
| S0-06 | Biblioteca e recomendações | Status, grupo, favorito e sugestões funcionam e persistem | Validado com dados de teste na UI e unitários, incluindo prioridade após prática |
| S0-07 | Responsividade | Testar desktop e celular de verdade | Desktop e 5 larguras simuladas validados; overflow corrigido; celular físico pendente |
| S0-08 | Go/no-go | Registrar atritos e decisão sobre busca agregada | GO para piloto pessoal; encerramento depende do aceite; busca agregada adiada até evidência de uso |

Evidências e limitações em [testing.md](testing.md). `npm install`, 20 testes, typecheck e build concluídos sem erros. Nenhuma API, cobrança, autenticação, backend ou dependência nova declarada. Sem deploy, commit ou push. Arquivos do projeto e lockfile preparados no índice do Git; CSV pessoal excluído e bloqueado no servidor de desenvolvimento.

## Definition of Done
Instalação e build sem erros, testes verdes, checklist manual preenchido, nenhuma credencial/custo, README revisado. Usuário confirma que consegue tocar com menos atrito. Sprint 0 ainda não encerrada: critérios com dados/dispositivo reais e aceite pessoal não foram substituídos por simulação.

## Pendências para encerrar

1. Testar em celular físico, incluindo teclado virtual e retorno das fontes externas.
2. Conferir importação no painel Network do DevTools; a instrumentação sintética registrou 0 chamadas de fetch/XHR/sendBeacon, mas não cobre todo o tráfego do navegador.
3. Medir tempo/cliques até cifra utilizável no repertório real e confirmar redução de atrito. As buscas testadas não garantem resultado para todas as músicas.
4. Solicitar commit/push do projeto e lockfile conforme S0-03, quando desejar publicar o código. O Git local já está conectado ao remoto informado; a visibilidade pública existente foi mantida. Nenhum repositório remoto foi criado por esta validação.

Sem nova estimativa de esforço validada para essas pendências; dependem do usuário e do dispositivo. Falhas de armazenamento foram reproduzidas na UI do App real em origem sintética isolada, preservando dados e exibindo os avisos esperados.

## Próximas sprints (proposta)
Sprint 1: melhorar a jornada da busca; favoritos e navegação mais rápidos, avaliar API com limite de custo e busca agregada. Aceite: abrir uma fonte sem nova digitação. Estimativa 4–7h.
Sprint 2: backup/exportação e importação de biblioteca, edição de grupos, filtros informados de dificuldade/afinação. Aceite: recuperar dados de backup sem perdas. Estimativa 4–7h.
Sprint 3: personalizar recomendações, priorizar revisões e modo roda; usar playlists como universo de músicas, não dados de popularidade inventados. Aceite: sugestão útil em cada grupo. Estimativa 4–6h.
Sprint 4 opcional: PWA, deploy estático e OAuth Spotify se elegível. Reavaliar custo e políticas antes.
