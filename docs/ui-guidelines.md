# Diretrizes de interface

O [Figma oficial do JamHub](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi) define a identidade visual. O JamHub usa tema escuro, listas compactas e hierarquia orientada a tocar. Mantenha a barra inferior dentro da área segura no celular e a navegação lateral no desktop. Use as regras do aplicativo para decidir quais ações, estados e dados aparecem.

## Referências por entrega

| Entrega | Referência |
|---|---|
| Início e fundamentos | [Início mobile](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-65), [Início desktop](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-680) e [Design System](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-864) |
| Sprint 5 · Importação Spotify | [Importação Spotify](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-202) |
| Sprint 6 · Descoberta de cifras | [Cifras](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-306) |
| Sprint 7 · Prática | [Histórico](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-405) |
| Sprint 8 · Descoberta musical | [Descobrir](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-555) |

## Início

O protótipo aprovado orienta o Início e a ficha. Use carvão quente, texto marfim, linhas finas no repertório e verde na ação principal. O Início dá destaque a **Tocar agora** e reúne **Aprender**, **Revisar** e **Modo roda** em uma fileira de ações secundárias. A ficha aparece no painel lateral em desktop, é recolhível em larguras intermediárias e abre em tela cheia no celular. [Desktop](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=28-108) · [Mobile](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=28-503)

**Sua próxima música** aparece após uma sugestão do repertório. Em desktop, a ação de cifra fica na ficha. No mobile, a sugestão oferece a favorita, a cifra de catálogo ou **Ver opções de busca**. **Outra música** usa a mesma rodada de sugestões. O coração abre o editor de cifra favorita. **Continue praticando** aparece quando há faixas já praticadas entre os resultados. Os atalhos para grupo e importação no desktop acionam filtros e ações existentes.

O atalho **Aprender** usa as músicas do repertório que ainda podem ser aprendidas. A seção **Porque você gosta de…** depende da entrega da Sprint 8. O ícone de configurações e os dados ilustrativos do Figma ficam fora desta entrega.

- A linha seleciona a faixa e mostra miniatura, título e artista. Em **Continue praticando**, **Tocada hoje** aparece quando há registro do dia. **Cifra ↗** é o mesmo link secundário em Início, Buscar e Biblioteca quando existe uma favorita.
- Na ficha do repertório salvo, use o padrão de **Sua música** em Início, Buscar e Biblioteca. Priorize **Minha cifra** ou o link direto de catálogo. Cada cartão mostra o ícone, a fonte e o destino explícito, **Abrir cifra** ou **Buscar no Google**. Empilhe as fontes em fichas estreitas e use duas colunas quando houver espaço. Na ficha do Início, indique a origem do destaque com **Link salvo** ou **Catálogo**, acompanhado do provedor. Quando houver apenas busca, explique que a versão deve ser conferida nos resultados.
- Na ficha do Início, mostre **Prática** após as fontes de cifra. Mantenha **Ouvir a música**, com buscas no YouTube e no Spotify, e **Tocar junto**, com a busca de karaokê no YouTube, com um toque por link. Agrupe os controles de edição em **Detalhes da faixa** no Início.
- No **Modo roda**, mostre o contexto, a posição, o progresso e **Fechar** acima do título da faixa. Priorize **Minha cifra**, depois o catálogo ou a busca preenchida. Reúna última prática, edição da favorita, domínio, grupos e playlists em **Detalhes da faixa**. Mantenha **Encerrar roda** separado. Fixe **Toquei hoje** ou **Tocada hoje** ao lado de **Próxima música**, substituída por **Concluir roda** na última faixa. O rodapé acompanha os limites da ficha e respeita a área segura e a navegação inferior. Ao avançar, mantenha a ficha aberta e leve o foco ao título da faixa seguinte.
- No celular, título, artista e seta abrem a ficha quando há favorita. **Minha cifra ↗** leva ao link salvo. Sem favorita, a barra diz **Ver cifras** e **Tocar agora** abre a ficha automaticamente. **Sugerir outra** fica na ficha móvel aberta a partir de uma recomendação.

## Grupos e listas do repertório

Use nome visível e cor nas etiquetas. O verde saturado fica reservado à confirmação principal e à seleção; as cores do catálogo são informativas. Os controles de grupos usam carvão, superfícies quentes e texto marfim. Nas listas de Buscar e Biblioteca, mantenha linhas de pelo menos 64 px, miniatura de 32 a 40 px, divisórias finas, espaço para nomes longos e o atalho de cifra como controle independente. A seleção coletiva informa o total selecionado e a quantidade visível nos filtros.

## Importação · piloto Spotify

Na Biblioteca, **Importar playlist** reúne o CSV e o Spotify quando configurado. Backup e gerenciamento da amostra ficam em **Backup e repertório de exemplo**. Na prévia do Spotify, explique junto de cada ação se os dados ficam salvos no dispositivo ou disponíveis durante a sessão.

```text
Conectar Spotify
[ Conectar minha conta Spotify ]
Escolha uma playlist
[ Nome da playlist → ]
[ Consultar por link ]
Nome da playlist
[ Importar para a sessão ]
Biblioteca
[ Repertório salvo ] [ Sessão Spotify ]
[ Buscar na playlist ]
```

Liste automaticamente após conectar. Selecionar a playlist inicia a consulta e leva o foco à confirmação. Depois de importar, abra a Biblioteca. Use uma linha por faixa e revele as fontes de cifra ao expandir a faixa. Deixe métricas técnicas e opções da conexão recolhidas. Preserve a consulta por link e indique falhas de acesso ou leitura.

## Telas previstas

- [Sprint 6 · Fontes de cifra](sprint-6.md). Favorito no topo, candidatos com fonte e ação explícita, buscas manuais ao final.
- [Sprint 7 · Evolução](sprint-7.md). Resumo do período, atividade, faixas mais tocadas e histórico recente. Cada célula de atividade tem data e contagem acessíveis.
- [Sprint 8 · Descoberta](sprint-8.md). Fileiras com motivo da sugestão, artista ou faixa e indicação de repertório ou descoberta.
