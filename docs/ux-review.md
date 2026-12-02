# Revisão de design e uso do JamHub

Avaliação da versão publicada no navegador do Codex, em desktop e viewport de celular. A sessão usou uma faixa de teste já restaurada. Esta é uma revisão de interface por inspeção, com medidas do navegador. A observação de uso no Android físico segue como parte da migração.

## O que funciona

- Tema escuro consistente, com contraste visual entre a navegação, o cartão de sugestão e a faixa selecionada. O verde dá destaque a ações de prática e descoberta.
- No celular, a navegação inferior mantém Início, Buscar e Biblioteca ao alcance. Na largura útil inspecionada de 375 px, não houve rolagem horizontal.
- O texto **Abrir** versus **Buscar** sinaliza se o toque leva à cifra ou a uma pesquisa. **Minha cifra** fica próxima ao título e também aparece na lista.
- Em Biblioteca, o backup tem ações com nomes claros. Os totais e a confirmação antes de restaurar ajudam a evitar a substituição acidental.

## Melhorias em ordem de prioridade

| Prioridade | Observação | Mudança proposta e como avaliar |
|---|---|---|
| Alta | No celular, o cartão de sugestão inicia cerca de 383 px abaixo do topo, depois de quatro controles de filtro e da contagem. | Colocar **Sugerir música** perto do título no Início. Manter a busca por texto acessível e recolher filtros avançados com indicação dos filtros ativos. Conferir que a ação aparece na primeira tela em 320 e 390 px, inclusive com filtros selecionados. |
| Alta | Em uma biblioteca vazia, o Início ainda exibe filtros e sugestões, enquanto importar exige rolar ou trocar de aba. O domínio novo também começa vazio. | Oferecer **Restaurar backup** e **Importar CSV** logo no estado vazio, com acesso direto aos formulários. Conferir em uma origem vazia e em outra com repertório existente. |
| Média | **Minha cifra**, fontes de cifra, YouTube, Spotify e o formulário da URL aparecem juntos no cartão. Salvar um favorito pode repetir um destino que já aparece na mesma área. | Dar prioridade ao favorito ou às fontes de cifra. Agrupar escuta e edição do link em ações secundárias, preservando os atalhos e o foco por teclado. |
| Média | Os atalhos das fontes mediram 39 px de altura no viewport testado. O exemplar com uma faixa mostra “1 músicas”. | Aumentar a área de toque dos atalhos mais usados e acertar a flexão das contagens. Verificar zoom, quebra de texto e foco visível. |

## Ajustes implementados

- **Sugestão e filtros.** A sugestão fica acima dos filtros. A busca por texto continua visível, os filtros avançados mostram quantos estão ativos e Limpar filtros fica fora da área recolhida.
- **Primeiro acesso.** Biblioteca vazia oferece Restaurar backup e Importar CSV no Início. Os atalhos focam a seção correspondente. Restaurar leva à Biblioteca e mantém a mensagem de sucesso visível.
- **Cartão da faixa.** Minha cifra e as fontes ficaram no grupo principal. O mesmo link aparece uma só vez no cartão. YouTube, Spotify e o formulário ficam em Ouvir e editar favorito. Os atalhos de cifra têm altura mínima de 44 px e a contagem trata uma única música no singular.

Na prévia local do navegador do Codex, a sugestão ficou visível na primeira tela com um filtro ativo e recolhido nas larguras configuradas de 320 e 390 px. Não houve rolagem horizontal. Foram verificados o foco dos dois atalhos de primeiro acesso, a restauração de teste, a navegação por teclado nos detalhes e o salvamento do favorito com Enter. 32 testes, typecheck e build passaram. O build publicado não foi substituído nesta rodada.

## Revisão complementar da Biblioteca no celular

A captura do Android mostra a versão pública anterior aos três ajustes. A prévia local foi conferida na Biblioteca com uma faixa selecionada e largura útil de 375 px, sem rolagem horizontal. Filtros avançados ficam recolhidos, Minha cifra permanece junto das fontes e o campo de URL fica dentro de Ouvir e editar favorito.

Antes do ajuste seguinte, com uma faixa selecionada, o painel de backup ocupava cerca de 273 px antes da lista, que começava a aproximadamente 923 px do topo.

## Biblioteca e navegação inferior

A lista agora vem logo após os filtros. Ao selecionar uma música na Biblioteca, o cartão abre abaixo da faixa e recebe foco no título. Backup e importação ficam em uma seção recolhível ao fim da jornada. Os atalhos do primeiro acesso levam aos formulários, e a restauração mantém a mensagem de confirmação visível.

No celular, a barra inferior mostra ícones de casa, lupa e biblioteca. Os nomes das ações permanecem acessíveis e a seção atual mantém o destaque. O menu de desktop mantém os textos. No navegador do Codex, foram conferidas as larguras de 320 e 390 px, os botões de 48 px, os nomes na árvore de acessibilidade, o foco ao selecionar com Enter, o CSV demo e a restauração a partir da biblioteca vazia. Os 32 testes, o typecheck e o build passaram. As mudanças estão na prévia local.
## Cartão da faixa no Modo roda

A captura no Android mostrou dois botões de sessão com destaque parecido antes das cifras e controles de edição sempre abertos. O cartão agora começa com a posição na roda e uma barra de progresso. As fontes aparecem lado a lado no celular, com o destino indicado por Abrir cifra ou Buscar cifra. Minha cifra vem primeiro quando houver favorito.

Próxima música recebe o destaque principal da roda. Toquei hoje fica ao lado e muda para Tocada hoje após registrar a prática. Encerrar roda fica separado das ações frequentes. Na última faixa, Concluir roda ocupa a ação principal. Domínio, grupos, links para ouvir e edição do favorito ficam em Detalhes da faixa.

Na prévia do navegador do Codex, Tempo Perdido na quarta posição exibiu as duas buscas e as ações da roda acima da barra inferior em 320 e 390 px, sem rolagem horizontal. Foram verificados o registro pelo teclado, a persistência após recarga, a abertura dos detalhes e a conclusão na nona faixa. A inspeção foi emulada e as alterações estão no workspace local.

## Backup e importação no Android

A captura do PWA mostrou campos de arquivo vazando do painel. Na revisão local, o nome opcional passou a ter rótulo fixo acima do campo, e os seletores receberam ações próprias para CSV e backup. Os alvos mantêm o seletor nativo, com foco visível. O build do CI inclui a revisão abreviada no rodapé para ajudar a distinguir a versão aberta no celular.

No navegador do Codex, o painel aberto coube nas larguras de 320, 390 e 1366 px. Selecionar novamente o CSV demo preservou as nove faixas, com zero novas. A exportação de backup acionou o download, a seleção abriu a prévia e Cancelar fechou a restauração. Reteste no PWA físico pendente após publicação.

## Início · primeiro incremento da atualização visual

As ações Tocar agora, Quero aprender, Revisar e Modo roda ganharam cartões com as cores do Design System. A grade usa duas colunas no celular e quatro no desktop. Os filtros continuam valendo para as sugestões e para a fila inicial da roda. O estado vazio continua com importação e restauração em destaque.

Na prévia do Codex, 320, 390 e 1366 px ficaram sem rolagem horizontal. Com o filtro Doomed, Enter em Tocar agora selecionou a faixa, e o Modo roda abriu com posição 1 de 1. Catálogo e layout das demais telas seguem para as próximas rodadas.

## Buscar, Biblioteca e faixa · segundo incremento

Buscar começa pelo filtro do repertório. A opção **Buscar cifras para outra música** abre um formulário com rótulos fixos, acesso às fontes e salvamento manual. Em Buscar e Biblioteca, a faixa selecionada expande abaixo da própria linha. A lista distingue título, artista, playlist e domínio. O cartão mostra o domínio junto ao cabeçalho, prioriza Minha cifra e as duas fontes, e reúne ajustes e links de escuta em **Editar faixa e ouvir**.

Na prévia do navegador do Codex, a busca por Doomed abriu o cartão inline pelo teclado, com Minha cifra visível. O formulário recolhível mostrou corretamente o atalho de Cedo ou Tarde antes do cadastro. A troca para Biblioteca preservou o filtro. O layout ficou sem rolagem horizontal em 320, 390 e 1366 px. Passaram 44 testes, typecheck e build. As mudanças estão locais.

## Cartão da recomendação

O cartão aberto por uma recomendação no Início permite **Sugerir outra** sem voltar aos atalhos do topo. A ação usa o mesmo modo, os filtros atuais e a rodada já iniciada. Quando só há uma faixa elegível, o aviso fica junto do botão. O Modo roda continua usando seus próprios controles de avanço.

No navegador do Codex, Enter em Sugerir outra trocou a faixa, o caso de uma única elegível mostrou um aviso e o botão ficou ausente no Modo roda. A 320 px, a tela ficou sem rolagem horizontal. Passaram 44 testes, typecheck e build.

## Revisão da jornada completa

A revisão percorreu primeiro acesso, busca e cadastro, acesso a cifras, prática, roda, importação e backup. A interface já distinguia os destinos diretos das buscas externas e mantinha as três áreas principais acessíveis. Os principais atritos estavam nas transições entre essas áreas, na visibilidade do favorito e nas etapas após uma consulta ao Spotify.

| Jornada | Problema encontrado | Correção |
|---|---|---|
| Primeiro acesso | Restaurar tinha o maior destaque, e os formulários de backup e CSV competiam com os atalhos. | O Início vazio mostra CSV, Spotify, cadastro manual e restauração. Cada ação leva para seu destino e coloca o foco no ponto de entrada. |
| Busca e cadastro | A faixa anterior podia aparecer acima de uma busca sem resultados. O formulário de cadastro ocupava a área anterior aos resultados. | Os detalhes seguem a linha visível. O estado sem resultados abre a busca externa ou o cadastro. Salvar uma música limpa os filtros somente quando eles ocultariam essa faixa. |
| Cifras e prática | Salvar a favorita exigia abrir um controle genérico de edição. | A faixa tem ação própria para salvar, editar ou remover a favorita. Cifra Club e Ultimate Guitar continuam visíveis. O registro de prática mostra a atividade do dia. |
| Modo roda | Selecionar outra faixa em Buscar ou Biblioteca podia descartar a fila. | O atalho Retomar roda mostra a posição e volta à mesma faixa. A fila continua em memória durante a sessão. |
| Importação e backup | Na Biblioteca, o acesso à importação ficava abaixo da lista. A confirmação da restauração usava o mesmo verbo que a entrada inicial. | A seção recolhível fica antes da lista. A prévia recebe foco e a confirmação diz Substituir repertório. Cancelar volta o foco ao seletor. |
| Spotify | A prévia ficava abaixo do formulário, com contagens difíceis de escanear e um botão que sugeria importação. | O foco segue para o resumo e para as faixas disponíveis na sessão. As contagens ficam agrupadas e a volta do Spotify abre os controles de importação. |

No navegador do Codex, Biblioteca e os controles de dados couberam em viewports de 320, 390 e 1366 px sem rolagem horizontal. O CSV demo adicionou nove faixas, a reimportação adicionou zero e a recarga preservou as nove. Foram verificados o foco de navegação e do cadastro, a faixa ocultada pelo filtro, o favorito salvo com Enter, os destinos das duas fontes, a troca de sugestão, a retomada da roda na posição 2 de 10 e a prática registrada. A exportação iniciou o download. A prévia de um backup sintético recebeu foco, Cancelar voltou ao seletor e a confirmação posterior substituiu apenas a biblioteca de teste.

A URL de favorito fora das fontes aceitas foi recusada com mensagem junto ao campo. O modo Revisar selecionou a faixa em Aprendendo, e o domínio e grupo marcados continuaram após recarregar. Os 46 testes automatizados, a verificação de tipos e o build passaram.

Com uma resposta sintética do Spotify, foram verificados o seletor, as contagens, o foco na prévia, o acesso temporário à faixa que já estava no JamHub, o descarte da sessão e o retorno à importação. A revisão está local. O aceite no Android/PWA com conta Spotify real, o retorno dos aplicativos externos e os tempos e toques de uso continuam pendentes.

## Spotify e Biblioteca no mobile

- **Uma etapa, uma ação principal.** A confirmação mostra a quantidade de faixas e uma ação de importação. As cifras ficam na Biblioteca. Isso elimina a lista de músicas que ocupava tanto a consulta quanto a área de uso. [Nielsen Norman Group, design minimalista](https://www.nngroup.com/articles/ten-usability-heuristics/)
- **Opções sob demanda.** Detalhes técnicos e conexão ficam em controles recolhíveis com rótulos claros. No repertório, apenas uma faixa pode ficar expandida de cada vez, com os atalhos lado a lado. [Nielsen Norman Group, divulgação progressiva](https://www.nngroup.com/articles/progressive-disclosure/)
- **Controles de toque e reflow.** Mantivemos 44 px como referência para os controles principais. O seletor de origem ficou lado a lado em 320 px, e os nomes longos podem quebrar linha. [W3C, tamanho do alvo](https://www.w3.org/WAI/WCAG22/Understanding/target-size-enhanced.html) · [W3C, reflow](https://www.w3.org/WAI/WCAG22/Understanding/reflow.html)

Os testes com respostas sintéticas e os pontos pendentes do Android estão no [roteiro da Sprint 5](sprint-5.md#importação-para-a-biblioteca).

## Faixa selecionada no Início

Em desktop amplo, o cartão ocupa uma coluna lateral e acompanha a rolagem. Em desktop mais estreito, fica no canto e pode ser recolhido. No celular, o título e o artista aparecem em uma barra acima da navegação. Abrir a barra mostra as cifras, a prática e os controles da roda em tela cheia. Fechar devolve o foco à barra.

No navegador do Codex, o painel lateral abriu a 1366 px sem rolagem horizontal. A 320 px, o diálogo ocupou o viewport, recebeu foco no título, permitiu avançar a roda e devolveu o foco à barra ao fechar.

### Correções da auditoria responsiva

O Início destaca Tocar agora e mostra até cinco faixas com acesso à Biblioteca completa. Na prévia local, os 40 itens do ensaio apareceram integralmente na Biblioteca. O atalho desktop exibe Minha cifra com espaço entre as palavras.

Na Biblioteca, a remoção da demonstração exige revisão da quantidade antes de confirmar. Em 320 px, remover 38 exemplos preservou uma faixa com prática registrada e outra adicionada pelo Spotify simulado, inclusive após recarga. No ensaio Spotify, a faixa ficou associada ao nome escolhido no JamHub; o nome original da playlist simulada ficou fora da biblioteca salva.

Entre 701 e 1079 px, o painel recolhível fica logo abaixo das ações do Início. No navegador do Codex, com o painel aberto, ele ficou fora da área da lista em 701, 768 e 1079 px. O painel lateral foi conferido em 1080 e 1366 px. A 320 px, a faixa fechou com Escape e o botão Fechar aviso mediu 44 × 44 px. Nenhuma das seis larguras apresentou rolagem horizontal. Os estilos do painel e da barra usam tokens para o estado selecionado e o tamanho de toque.
# Verificação da revisão de navegação e importação

- [ ] Com o repertório preenchido, faça uma busca sem resultados, volte ao Início e confirme que **Tocar agora** ainda sugere uma faixa. Volte a Buscar e confira se a consulta foi preservada.
- [ ] Aplique um filtro no Início, confira a indicação junto de **Tocar agora** e limpe o filtro pelo mesmo bloco.
- [ ] No mobile, selecione uma faixa com cifra favorita e abra a cifra pela barra recolhida. Abra a ficha em seguida, confirme os atalhos para Cifra Club e Ultimate Guitar e feche com Escape para conferir o retorno do foco.
- [ ] Na Biblioteca, confira as opções de importação CSV e Spotify sob **Importar playlist**. Com uma conta conectada, meça as ações da escolha do Spotify até salvar. Teste também a opção de sessão e confira o conteúdo do backup.
