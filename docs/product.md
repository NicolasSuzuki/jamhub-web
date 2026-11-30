# Produto — v0.1

## Problema e objetivo
O usuário toca violão quase todos os dias, utiliza Cifra Club e Ultimate Guitar e perde tempo decidindo o que tocar e repetindo buscas. A proposta é transformar playlists do Spotify em repertório praticável, sugerindo a próxima música conforme a situação e preservando sua versão favorita.

## Decisões confirmadas
Web responsivo; uso pessoal; recomendações a partir de playlists Spotify; estilo visual inspirado no Spotify; desenvolvimento com Codex; R$ 0/mês; nome indefinido.

## Persona inicial
Violão de aço, afinação padrão preferida, acordes abertos, pestanas, dedilhados e batidas abafadas. Exemplos já conhecidos: Pontes Indestrutíveis, Doomed e Se Eu For, Eu Vou Com Você; 11 Minutes exige mais prática. Grupos: Clássicos e MPB (faixa dos 40 anos, MPB/rock/pop), Emo e Rock (Fresno, NX Zero, pop), Internacional (MPB, rock e pop predominantemente internacional). Estas informações são referência para validação, não classificações automáticas das faixas.

## Fluxo
Importar CSV → filtrar ou pedir recomendação → abrir fonte → salvar versão → registrar domínio e última prática → retornar à biblioteca. Se música não existir na biblioteca, cadastrá-la manualmente ou buscar pelos atalhos.

## Escopo
- Sprint 0: prova de conceito local; CSV, deduplicação, biblioteca, busca por atalhos, link favorito, sugestões simples e classificação manual.
- MVP: validar experiência de busca, reduzir cliques, backup/exportação, interface responsiva revisada, filtros de afinação e dificuldade informados pelo usuário, recomendações e grupos editáveis.
- Adiável: OAuth Spotify, busca web agregada por API, instalação PWA, setlist.
- Futuro: sync multi-dispositivo, modo roda compartilhado, recomendação mais sofisticada.
- Fora de escopo: hospedar cifras/áudio/letras de terceiros, scraping, contornar bloqueios, cobrança, marketplace.

## Métricas de validação (metas, não resultados)
- Escolher uma música conhecida ou recomendada em até 20 segundos após abrir o app (playlist importada).
- Abrir uma fonte sem digitar título e artista novamente; abrir cifra favorita com um clique.
- Reimportar uma playlist sem duplicar faixas equivalentes nem perder progresso.
- Usar por 7 dias e registrar quais momentos ainda exigem alternar aplicativos ou repetir ações.
