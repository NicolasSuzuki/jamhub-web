# Sprint 3 — Revisão e recomendações

## S3-01 — Rodadas de revisão

Implementada e validada localmente. Ao usar Quero revisar com os mesmos filtros, o JamHub percorre as faixas em Aprendendo ou Dominada antes de repetir. Primeiro vêm as faixas sem prática registrada, depois as com prática mais antiga. Quando há alternativa, a faixa selecionada é pulada. A rodada vive na sessão. O único dado de prática que continua salvo é a data registrada em Toquei hoje, agora visível no cartão.

Na biblioteca de teste, o navegador do Codex sugeriu três faixas distintas em sequência e reiniciou a rodada na quarta sugestão. Um filtro por artista restringiu o resultado à faixa esperada. A data apareceu ao marcar Toquei hoje e foi recuperada após recarregar. Os 34 testes, o typecheck e o build passaram.

## S3-02 — Recomendações por grupo

Implementada e validada localmente. Sugerir música e Quero aprender percorrem candidatas do recorte antes de repetir. Cada modo guarda a própria rodada. Uma única candidata pode se repetir. Quando não há candidatas, o aviso menciona o grupo e os filtros.

No navegador do Codex, Clássicos e MPB sem faixas mostrou o aviso, Internacional com uma faixa sugeriu Yellow e Emo e Rock apresentou três faixas diferentes em três sugestões.

## S3-03 — Modo roda

O Modo roda usa as faixas visíveis ao iniciar e percorre a ordem da biblioteca. O cartão mostra a posição, a cifra, Toquei hoje e os controles para avançar ou encerrar. A prática é registrada ao usar Toquei hoje.

**Retomada local.** Ao iniciar ou avançar, o JamHub salva a ordem, a posição e o nome do recorte no navegador. Ao reabrir na mesma origem e no mesmo perfil, use **Retomar roda**. O JamHub pula faixas removidas. Se a atual sumiu, a retomada passa para a próxima disponível na ordem original. Remover a amostra descarta a fila quando nenhuma das próximas faixas permanece e preserva a fila restante quando possível. **Concluir roda**, **Encerrar roda** e aplicar um backup dispensam a fila anterior. O arquivo de backup continua contendo apenas repertório e histórico.

Na prévia mobile de 390 px, a roda percorreu as três faixas de Emo e Rock, exibiu a posição de 1 de 3 a 3 de 3, manteve o acesso à cifra e exibiu a data depois de Toquei hoje. A sessão foi encerrada pela interface, sem rolagem horizontal. A rodada de desenvolvimento terminou com 35 testes, typecheck e build aprovados.

## Próxima validação

### Aceite no Android

1. Abra o site de produção e filtre um grupo com pelo menos duas faixas. Confira se Sugerir música respeita o grupo.
2. Inicie o Modo roda, abra uma cifra e volte ao app. Confira se a posição na roda permanece e use Toquei hoje. O cartão deve mostrar Tocada hoje.
3. Avance até a última faixa e use Concluir roda. Reabra o app e confira se a prática ficou registrada.

O Product Owner informou que o fluxo pareceu funcionar no Android e autorizou seguir para a próxima tarefa. O retorno é geral, sem confirmação individual da posição após voltar da cifra e da prática após reabrir. Os testes emulados constam na [revisão de UX](ux-review.md).

### Próxima prioridade

O PWA foi preparado localmente em paralelo ao piloto. Depois da publicação autorizada, o primeiro aceite será instalar pelo navegador que já contém a biblioteca, abrir pelo ícone e conferir o repertório. [Instalação na tela inicial](pwa.md).
