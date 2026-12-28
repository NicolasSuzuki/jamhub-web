# Roadmap do JamHub

Uso pessoal, orçamento adicional de R$ 0/mês, React + TypeScript + Vite e Cloudflare Pages. A sequência prioriza decidir o que tocar, achar uma cifra, acompanhar a prática e escolher repertório para uma roda.

| Sprint | Entrega | Estado documentado |
|---|---|---|
| 0 | Prova de conceito · CSV, deduplicação, busca e repertório local | Encerrada com teste básico no celular. [Evidências](sprint-0.md) |
| 1 | Acesso às cifras · catálogo local, busca alternativa e favorito | Encerrada funcionalmente com sete de oito cenários no Android. LIM-001 documentada. Tempo e toques seguem sem medição humana. [Piloto](sprint-1.md) |
| 2 | Backup, restauração e hospedagem | Entregue. Usuário confirmou exportação e importação. A conferência de totais, favoritos e progresso após reabertura no Android segue sem registro. [Evidências](sprint-2-plan.md) |
| 3 | Revisão, sugestões por grupo e Modo roda | Publicada. Retorno geral positivo no Android e avanço solicitado pelo PO. [Roteiro](sprint-3.md#aceite-no-android) |
| 4 | Instalação como app web no celular | Publicada. Retorno geral positivo do PO no Android e avanço solicitado. [Roteiro](pwa.md) |
| 5 | [Spotify](sprint-5.md) | Sessão temporária e salvamento explícito publicados. Piloto local com 101 itens e nenhum ignorado. Faltam medição completa e comparação de backups com conta real. Retenção após desconexão e exportação ainda sem confirmação do Spotify. |
| 6 | [Descoberta de cifras](sprint-6.md) | Catálogo ampliado. O fluxo convencional chegou a oito destinos úteis. Busca sob demanda em piloto local, sem comparação equivalente. |
| 7 | [Histórico e Sua evolução](sprint-7.md) | Registro diário, mudanças de domínio, resumos, calendário e ranking implementados. Migração v1 e mesclagem v2 verificadas localmente. Aceite físico pendente. |
| 8 | [Enriquecimento local](sprint-8.md#s87--homologação-do-enriquecimento-local) | Importação de JSON MusicBrainz e fichas homologadas localmente. Publicação estática autorizada em 11/12/2026. Aceite físico pendente. Consultas independentes via Cloudflare disponíveis somente com chaves pessoais configuradas. |

A numeração segue os documentos de cada sprint. O [histórico](historico-sprints.md.txt) desloca as entregas 2 a 6 em uma posição. O backup v1 da Sprint 2 evoluiu para v2 com histórico e v3 com catálogo de grupos.

## Grupos personalizados e Biblioteca

Biblioteca após a Sprint 8. Migração, gestão de grupos, filtros, seleção, paginação, importação e backup v3 passaram pela revisão e pelo [QA da Biblioteca](ux-review.md). Faltam Android físico, PWA, TalkBack e Spotify real. [Checklist de aceite](testing.md#aceite-no-chrome-android-e-no-pwa-instalado).

## Propostas e pilotos

Comparar a busca de cifras com o fluxo convencional antes de decidir sobre integração. Recomendações por artistas semelhantes e cache do ListenBrainz continuam propostas.
