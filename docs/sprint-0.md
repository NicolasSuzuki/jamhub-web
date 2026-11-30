# Sprint 0 — prova de conceito e validação

Objetivo: importar uma playlist real, encontrar uma música, abrir a fonte sem redigitação e recuperar o progresso após recarregar.

## Status verificado em 30/11/2026

| ID | Tarefa | Critério de aceite | Estado real |
|---|---|---|---|
| S0-01 | Definir escopo e arquitetura | Produto, ADRs, regras e backlog documentados | Feito; escopo mantido |
| S0-02 | Starter React + TS | Código, scripts e estrutura presentes | Validado: app executa, tipos e build passam |
| S0-03 | Ambiente e Git | npm install, lockfile, dev server, build OK; conectar repositório informado pelo usuário e versionar arquivos | Feito: commit inicial 94d7c01 enviado para origin/main com autorização do usuário; dados pessoais excluídos |
| S0-04 | CSV e deduplicação | Importar amostra real e reimportar sem perder dados; unitários verdes | Validado com CSV pessoal de 30 faixas, demo e sintéticos; reimportação após recarga sem duplicatas/perda de progresso; leitura concorrente validada na UI |
| S0-05 | Acesso às fontes | Testar 5 nacionais e 5 internacionais em Cifra Club/UG; registrar cliques e falhas | 20 buscas verificadas; 4 cifras abertas pelos resultados e 1 por favorito; resultados irregulares registrados; tempo/atrito no repertório pessoal pendentes |
| S0-06 | Biblioteca e recomendações | Status, grupo, favorito e sugestões funcionam e persistem | Validado com dados de teste na UI e unitários, incluindo prioridade após prática |
| S0-07 | Responsividade | Testar desktop e celular de verdade | Desktop e 5 larguras simuladas validados; overflow corrigido; celular físico pendente |
| S0-08 | Go/no-go | Registrar atritos e decisão sobre busca agregada | GO para piloto pessoal; encerramento depende do aceite; busca agregada adiada até evidência de uso |

Evidências e limitações em [testing.md](testing.md). `npm install`, 25 testes, typecheck e build concluídos sem erros. Nenhuma API, cobrança, autenticação, backend ou dependência nova declarada. Commit inicial e push autorizados realizados; nenhum deploy. CSV pessoal excluído do Git e bloqueado no servidor de desenvolvimento.

## Definition of Done
Instalação e build sem erros, testes verdes, checklist manual preenchido, nenhuma credencial/custo, README revisado. Usuário confirma que consegue tocar com menos atrito. Sprint 0 ainda não encerrada: critérios com dados/dispositivo reais e aceite pessoal não foram substituídos por simulação.

## Pendências para encerrar

1. Testar em celular físico, incluindo teclado virtual e retorno das fontes externas.
2. Conferir importação no painel Network do DevTools; a instrumentação sintética registrou 0 chamadas de fetch/XHR/sendBeacon, mas não cobre todo o tráfego do navegador.
3. Medir tempo/cliques até cifra utilizável no repertório real e confirmar redução de atrito. As buscas testadas não garantem resultado para todas as músicas.

Sem nova estimativa de esforço validada para essas pendências; dependem do usuário e do dispositivo. Falhas de armazenamento foram reproduzidas na UI do App real em origem sintética isolada, preservando dados e exibindo os avisos esperados.

## Jornada de busca e favoritos — continuação autorizada

O usuário escolheu essa frente em 30/11/2026. Implementação local: filtro por playlist e cifra salva, combinação com texto/grupo/domínio, sugestões no mesmo conjunto, atalho direto da cifra na biblioteca, foco no painel ao selecionar/sugerir e formulários com Enter/avisos próximos ao campo. Validado no navegador do Codex com dados pessoais preservados e dados sintéticos para alterações de teste. Detalhes em [testing.md](testing.md).

Esta entrega inicia a frente de jornada da Sprint 1, sem declarar encerrada a Sprint 0 ou acrescentar busca agregada, API, autenticação ou backup.

## Próximas sprints (proposta)
Sprint 1: colher aceite da jornada implementada e medir atrito de busca/favoritos; avaliar busca agregada somente após evidência de necessidade e viabilidade de custo. Aceite: abrir uma fonte sem nova digitação e recuperar a favorita com uma ação.
Sprint 2: backup/exportação e importação de biblioteca, edição de grupos, filtros informados de dificuldade/afinação. Aceite: recuperar dados de backup sem perdas. Estimativa 4–7h.
Sprint 3: personalizar recomendações, priorizar revisões e modo roda; usar playlists como universo de músicas, não dados de popularidade inventados. Aceite: sugestão útil em cada grupo. Estimativa 4–6h.
Sprint 4 opcional: PWA, deploy estático e OAuth Spotify se elegível. Reavaliar custo e políticas antes.
