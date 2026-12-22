# Roadmap do JamHub

Uso pessoal, orçamento adicional de R$ 0/mês, React + TypeScript + Vite e Cloudflare Pages. A sequência prioriza decidir o que tocar, achar uma cifra, acompanhar a prática e escolher repertório para uma roda.

| Sprint | Entrega | Estado em 30/11/2026 |
|---|---|---|
| 0 | Prova de conceito · CSV, deduplicação, busca e repertório local | Encerrada com teste básico no celular. [Evidências](sprint-0.md) |
| 1 | Acesso às cifras · catálogo local, busca alternativa e favorito | Encerrada funcionalmente com sete de oito cenários no Android. LIM-001 documentada. Tempo e toques seguem sem medição humana. [Piloto](sprint-1.md) |
| 2 | Backup, restauração e hospedagem | Entregue. Usuário confirmou exportação e importação. A conferência de totais, favoritos e progresso após reabertura no Android segue sem registro. [Evidências](sprint-2-plan.md) |
| 3 | Revisão, sugestões por grupo e Modo roda | Publicada. Retorno geral positivo no Android e avanço solicitado pelo PO. [Roteiro](sprint-3.md#aceite-no-android) |
| 4 | Instalação como app web no celular | Publicada. Retorno geral positivo do PO no Android e avanço solicitado. [Roteiro](pwa.md) |
| 5 | Importação direta do Spotify | Piloto publicado. Retorno geral positivo no Android. Leitura e paginação verificadas no piloto local com 101 itens e zero ignorados. Seletor pelo nome validado localmente com respostas sintéticas. Importação permanente depende da validação do tratamento dos dados. [Decisão e aceite](sprint-5.md) |
| 6 | Descoberta de cifras | Catálogo ampliado e busca sob demanda validada no piloto local. Integração pública ainda em avaliação. [Plano](sprint-6.md) |
| 7 | Histórico e estatísticas de prática | Planejada. Formato de eventos e migração a validar. [Plano](sprint-7.md) |
| 8 | Enriquecimento musical local | Homologação técnica concluída e publicação estática autorizada em 11/12/2026. Aceite em Android físico pendente. Enriquecimento online desabilitado. Recomendações, cache persistente do ListenBrainz e endpoints autenticados seguem pendentes. [Homologação](sprint-8.md#s87--homologação-do-enriquecimento-local) |

A integração da sessão Spotify à Biblioteca foi validada localmente com respostas sintéticas. A publicação da opção de salvar é uma decisão de produto. O esclarecimento sobre retenção após desconexão e exportação em backup continua pendente. [Importação para a Biblioteca](sprint-5.md#importação-para-a-biblioteca)

## Grupos personalizados

Integração local do Workshop B3 sobre a Sprint 8. Catálogo v3, migração, gestão, associação, filtros, importações e backups compatíveis, com paginação no repertório. Revisão e QA da versão oficial, publicação e aceite físico pendentes. [Roteiro de testes](testing.md#grupos-personalizados).

## Atualização de 02/12/2026

- **Sprint 5.** A versão publicada oferece as duas modalidades. A medição em produção chegou à tela de conexão. A importação e a comparação dos backups com uma conta real seguem pendentes. [Medição](sprint-5.md#medição-da-importação-em-produção--02122026)
- **Sprint 6.** Foram confirmados oito destinos nas fontes originais. A busca sob demanda permanece em piloto local até uma comparação equivalente com a busca convencional. [Conferência](sprint-6.md#conferência-das-fontes-originais--02122026)
- **Sprint 7.** Registro diário, tela Sua evolução e backups v1/v2 implementados. Testes automatizados de datas, mesclagem e migração passaram. Aceite no Android/PWA pendente. [Plano e aceite](sprint-7.md)
