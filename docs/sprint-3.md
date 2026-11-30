# Sprint 3 — Revisão e recomendações

## S3-01 — Rodadas de revisão

Implementada e validada localmente. Ao usar Quero revisar com os mesmos filtros, o JamHub percorre as faixas em Aprendendo ou Dominada antes de repetir. Primeiro vêm as faixas sem prática registrada, depois as com prática mais antiga. Quando há alternativa, a faixa selecionada é pulada. A rodada vive na sessão. O único dado de prática que continua salvo é a data registrada em Toquei hoje, agora visível no cartão.

Na biblioteca de teste, o navegador do Codex sugeriu três faixas distintas em sequência e reiniciou a rodada na quarta sugestão. Um filtro por artista restringiu o resultado à faixa esperada. A data apareceu ao marcar Toquei hoje e foi recuperada após recarregar. Os 34 testes, o typecheck e o build passaram.

## S3-02 — Recomendações por grupo

Implementada e validada localmente. Sugerir música e Quero aprender percorrem candidatas do recorte antes de repetir. Cada modo guarda a própria rodada. Uma única candidata pode se repetir. Quando não há candidatas, o aviso menciona o grupo e os filtros.

No navegador do Codex, Clássicos e MPB sem faixas mostrou o aviso, Internacional com uma faixa sugeriu Yellow e Emo e Rock apresentou três faixas diferentes em três sugestões.

## S3-03 — Modo roda

Implementada e validada localmente. O Modo roda usa as faixas visíveis ao iniciar e percorre a ordem da biblioteca. O cartão mostra a posição, a cifra, Toquei hoje e os controles para avançar ou encerrar. A fila fica na sessão e a prática só é registrada ao usar Toquei hoje.

Na prévia mobile de 390 px, a roda percorreu as três faixas de Emo e Rock, exibiu a posição de 1 de 3 a 3 de 3, manteve o acesso à cifra e exibiu a data depois de Toquei hoje. A sessão foi encerrada pela interface, sem rolagem horizontal. A rodada de desenvolvimento terminou com 35 testes, typecheck e build aprovados.

## Próxima validação

Pilotar recomendações e Modo roda com o repertório real no Android após publicação autorizada. PWA e Spotify permanecem como opções futuras.
