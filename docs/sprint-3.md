# Sprint 3 — Revisão e recomendações

## S3-01 — Rodadas de revisão

Implementada e validada localmente. Ao usar Quero revisar com os mesmos filtros, o JamHub percorre as faixas em Aprendendo ou Dominada antes de repetir. Primeiro vêm as faixas sem prática registrada, depois as com prática mais antiga. Quando há alternativa, a faixa selecionada é pulada. A rodada vive na sessão. O único dado de prática que continua salvo é a data registrada em Toquei hoje, agora visível no cartão.

Na biblioteca de teste, o navegador do Codex sugeriu três faixas distintas em sequência e reiniciou a rodada na quarta sugestão. Um filtro por artista restringiu o resultado à faixa esperada. A data apareceu ao marcar Toquei hoje e foi recuperada após recarregar. Os 34 testes, o typecheck e o build passaram.

## S3-02 — Recomendações por grupo

Próxima tarefa: definir e validar o comportamento com grupos de tamanhos diferentes, incluindo ausência de candidatas, uma única candidata e sugestões repetidas. Usar as playlists e classificações locais. Critério de aceite: sugestão útil em cada grupo disponível no repertório do piloto.

## S3-03 — Modo roda

Depois da validação por grupo, definir um fluxo de sessão para selecionar e avançar faixas de um grupo. Validar a transição entre músicas e o acesso rápido à cifra e ao registro de prática no celular.
