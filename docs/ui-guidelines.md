# Diretrizes de interface

O JamHub usa tema escuro, listas de música compactas e hierarquia orientada a tocar. O verde destaca a ação principal. Configurações, importação e backup ficam acessíveis fora da navegação principal. Mantenha a barra inferior dentro da área segura no celular e a sidebar no desktop. Histórico e uma entrada dedicada ao Modo roda podem entrar na navegação quando seus destinos estiverem prontos.

## Início · referência futura

```text
JamHub                               Configurações
O que vamos tocar hoje?
[ Tocar agora ] [ Descobrir ]
[ Revisar     ] [ Modo roda ]

Sua próxima música
Título da faixa · Artista
[ Abrir cifra ] [ Sugerir outra ] [ Salvar ]

Porque você gosta de…
Continue praticando
```

Use os fundos de categoria do [Design System](design-system.md) com ícone e título. Uma descrição curta cabe quando ajuda a distinguir ações. Use a seção contextual de descoberta quando a fonte estiver disponível. Mostre dificuldade, afinação ou gênero somente com dados confiáveis. Salvar deve indicar o que será salvo quando houver ambiguidade. No Modo roda, mantenha cifra, avanço e prática acima dos detalhes de edição.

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
