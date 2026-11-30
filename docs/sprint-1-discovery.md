# Sprint 1 — Viabilidade da abertura direta de cifras

Para a S1-02, usar um catálogo local de links selecionados manualmente. A amostra cobre quatro faixas do demo e cinco destinos já abertos na validação da Sprint 0. As células vazias devem acionar a busca externa da respectiva fonte.

| Faixa | Artista | Cifra Club | Ultimate Guitar |
|---|---|---|---|
| Pontes Indestrutíveis | Charlie Brown Jr. | [Cifra](https://www.cifraclub.com.br/charlie-brown-jr/pontes-indestrutiveis/) | |
| Cedo ou Tarde | NX Zero | [Cifra](https://www.cifraclub.com.br/nx-zero/cedo-ou-tarde/) | [Chords](https://tabs.ultimate-guitar.com/tab/nx-zero/cedo-ou-tarde-chords-3779402) |
| Alguém Que Te Faz Sorrir | Fresno | [Versão simplificada](https://www.cifraclub.com.br/fresno/alguem-que-te-faz-sorrir/simplificada.html) | |
| Doomed | Bring Me The Horizon | | [Chords](https://tabs.ultimate-guitar.com/tab/bring-me-the-horizon/doomed-chords-1766049) |

Na implementação, usar a identidade normalizada de título e artista já usada na deduplicação e verificar o destino por fonte. Uma versão diferente, um artista diferente ou uma faixa fora do catálogo segue para a busca. O favorito pessoal continua editável em Minha cifra. O catálogo contém apenas endereços das páginas originais e nomes de músicas e artistas do demo. A abertura no app Android segue para validação na S1-03.

## Descoberta automática

- **Cifra Club e Ultimate Guitar.** A pesquisa em fontes oficiais não encontrou documentação pública de uma API apropriada para pesquisar cifras. [Central Cifra Club](https://suporte.cifraclub.com.br/) · [Suporte Ultimate Guitar](https://support.ultimate-guitar.com/)
- **Google Custom Search JSON API.** Fechada a novos clientes e com encerramento anunciado para 1º de janeiro de 2027. [Documentação do Google](https://developers.google.com/custom-search/v1/overview)
- **Brave Search API.** Oferece créditos mensais e exige cartão no cadastro para usá-los, mesmo com recarga de US$ 0. O JamHub mantém o catálogo local como opção inicial de custo zero. [Perguntas frequentes da Brave](https://api-dashboard.search.brave.com/documentation/resources/help-feedback)

Para retomar a busca automática, confirmar acesso autorizado, custo máximo zero, proteção de credenciais e qualidade da correspondência de música e artista. A posição de um resultado na busca, por si só, é insuficiente para abrir a cifra diretamente.
