# Sprint 7 — Histórico de prática

Implementado em 02/12/2026. Registra eventos reais de prática e mudanças manuais de domínio. O histórico começa na primeira ação registrada pela versão nova.

- Mostrar histórico cronológico, dias consecutivos, calendário, estatísticas semanais/mensais, faixas mais tocadas e total de dominadas. Distinguir as estatísticas de ações no JamHub de métricas de reprodução.
- No calendário, exibir data e contagem em texto acessível além da intensidade de verde. Na tela **Sua evolução**, colocar resumo do período antes do calendário, ranking e histórico.
- Preservar o progresso atual de última prática e domínio. Migrar backups com compatibilidade testada e manter o histórico novo vazio até o primeiro evento real em vez de preencher lacunas antigas.

Aceite proposto. Registrar eventos reais, conferir agrupamentos e datas-limite, restaurar backups antigos e novos sem perda de progresso e validar desktop e Android.

## Plano técnico proposto · 02/12/2026

### Registro e métricas

- Registrar a ação explícita **Toquei hoje** no repertório salvo. Um registro representa uma faixa praticada em um dia, identificado por `songId` e `localDate` em ISO `AAAA-MM-DD`. Guardar também `recordedAt` em UTC. Repetir a ação no mesmo dia ou mesclar o mesmo backup preserva um único registro para o par.
- Fixar a data local no momento do registro. Uma viagem ou mudança posterior de fuso não move eventos entre dias. Usar a data atual do dispositivo para calcular a sequência e iterar por datas de calendário, inclusive em meses de comprimentos diferentes.
- A sequência atual termina hoje ou ontem, se ainda não houve prática hoje. Um dia inteiro sem prática zera a sequência atual. A maior sequência considera todos os dias registrados. Semana de segunda a domingo. Mês civil. Ranking por quantidade de dias de prática por faixa e desempate pelo título.
- Registrar alterações manuais de domínio como eventos com identificador próprio, horário, faixa e valores anterior e novo. Importar, mesclar ou restaurar é transporte de estado e de eventos existentes. As estatísticas de prática contam apenas eventos de **Toquei hoje**. O total de dominadas usa o domínio atual.

### Armazenamento e backup

1. Introduzir um formato local versionado com músicas e eventos no mesmo documento, para atualizar `lastPlayed` e o registro de prática na mesma gravação. Utilizar o armazenamento existente como origem da migração. Se a leitura falhar, preservar os dados de origem e sinalizar o erro.
2. Exportar um backup v2 com repertório e eventos. Restaurar v1 com histórico vazio e preservar **Minha cifra**, grupos, playlists, domínio e última prática. A data antiga da última prática continua visível na faixa sem criar registros retroativos.
3. Mesclar registros de prática por faixa e dia, mantendo o primeiro horário válido. Mesclar mudanças de domínio por ID do evento. Reutilizar as regras atuais para resolução de favoritos, domínio e última prática. **Substituir** restaura exatamente o repertório e os eventos do arquivo após confirmação. Na prévia, informar quantos eventos existem no destino e serão removidos.
4. Validar os registros antes de gravar. Eventos de faixas removidas ficam fora do histórico dessa biblioteca e do backup. A sessão temporária do Spotify fica fora da coleção de eventos.

### Ordem de entrega

1. Testar formato, migração, falha de gravação e mesclagem repetida, incluindo duplicatas de dois aparelhos e mudança de fuso.
2. Integrar o registro à ficha da música. Testar clique repetido, virada do dia e atualização da última prática, inclusive no Modo roda.
3. Implementar **Sua evolução**, com resumo, calendário, ranking e histórico. Cada dia do calendário deve mostrar ou anunciar data e contagem. Conferir estado vazio, foco e navegação em desktop e Android.
4. Validar exportação e restauração de v1 e v2 e conferir os totais após reabrir a biblioteca.

## Validação

- Testes automatizados cobrem leitura v1 preservando progresso, gravação e leitura v2, rejeição de registros inválidos, mesclagem repetida, datas locais com horário UTC em outro dia, virada de mês e ano, ano bissexto e início da semana. A suíte completa passou com 53 testes, além de typecheck e build.
- Para o aceite, em uma biblioteca de teste, marque uma prática e altere o domínio de uma faixa. Confira um único registro de prática no dia e uma mudança de domínio no histórico. Alterne o resumo semanal e mensal, recarregue e confira os mesmos valores. Exporte um v2 e mescle duas vezes para conferir que o total não duplica. Restaure um v1 de teste para conferir a última prática e o estado vazio do histórico após substituição. Repita no PWA do Android.
- Linha de base no HEAD `dad1d6d`, conferida antes do incremento de cifras. Os 53 testes, a checagem de tipos e o build passaram. Na prévia do Chrome desktop, com 39 faixas de exemplo, repetir **Toquei hoje** gerou um único registro diário. A mudança de domínio, os resumos semanal e mensal, o calendário e o histórico apareceram e persistiram após recarga. A exportação v2 manteve os dois eventos e duas mesclagens preservaram os totais. A substituição por um v1 sintético preservou a última prática, a favorita, o grupo e o domínio da faixa e deixou o histórico vazio.
- Aceite presencial pendente no Chrome Android e no PWA instalado. Repetir nesses dois ambientes o registro diário, a mudança de domínio, os resumos e a recarga ou reabertura. Conferir também o download, a seleção do arquivo pelo dispositivo, a mesclagem repetida de v2 e a substituição por v1.

## Refinamento visual · 03/12/2026

- A tela dá destaque a **Práticas no período** e **Sequência atual**. O calendário mostra dia, contagem e intensidade de atividade. O ranking mostra dias de prática e barras proporcionais à primeira faixa. Em desktop amplo, calendário e ranking ficam lado a lado, com o histórico abaixo.
- Os quadros oficiais foram conferidos no navegador. O app aplica a paleta, a tipografia e a hierarquia dos cartões e mantém o seletor de período, as cinco métricas reais e os números no calendário. [Histórico mobile](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-405) · [Design System](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-864)
- O ensaio da prévia usa eventos fictícios e um mês que ocupa seis linhas no calendário. Cobre o primeiro viewport de 844 px a 320 e 390 px, o layout a 1440 px, o seletor por teclado, o dia atual e a data e contagem na árvore de acessibilidade. Em **Mostrar mais atividades**, o foco vai ao primeiro registro recém-exibido. Para repetir, defina `JAMHUB_CHROME`, rode `npm run build` e depois `node --experimental-strip-types --test tests/evolution.browser.mjs`.
