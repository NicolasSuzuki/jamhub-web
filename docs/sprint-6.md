# Sprint 6 — Descoberta automática de cifras

Planejamento. Encontrar links adequados para reduzir buscas repetidas. Usar nesta ordem cifra favorita, catálogo local, links aprovados, API de busca autorizada e busca externa convencional.

- Avaliar qualidade em uma amostra nacional e internacional antes de integrar um provedor. Uma Cloudflare Function só entra se a prova justificar uma chave de servidor, com controle de acesso e quota sem custo.
- Tratar resultados automáticos como candidatos. Verificar host HTTPS permitido e correspondência de artista e música. Medir links úteis, links errados e ausência de resultado antes de escolher provedor. Preservar o atalho manual por fonte, inclusive no caso LIM-001.
- Tela de detalhe mantém **Minha cifra** no topo, candidatas com **Abrir** e **Salvar**, e Cifra Club e Ultimate Guitar na seção de busca. Conteúdo permanece nas fontes originais.

Aceite proposto. Amostra real com link útil ou ausência sinalizada, favorito preservado e nenhum custo adicional. Sem scraping, incorporação ou reprodução de cifras e letras.

## Viabilidade em 30/11/2026

- O plano Researcher da Tavily anuncia 1.000 créditos por mês sem cartão. Uma busca básica usa um crédito. A cota interrompe as consultas se a cobrança por uso estiver desativada. A Tavily orienta manter a chave no servidor. Para medir a qualidade, basta uma execução local com chave de ambiente e cota própria para o teste. [Plano](https://www.tavily.com/pricing) · [Cobrança e limites](https://help.tavily.com/articles/8298987937-billing-credits-usage-limits) · [Uso permitido](https://help.tavily.com/articles/5880393096-permitted-use-customer-applications)
- O endpoint Search aceita restrição por domínio. Na prova, usar `search_depth: basic`, `auto_parameters: false`, `include_domains_mode: restrict` e limitar a três candidatos. Desativar respostas geradas, imagens e conteúdo bruto. Usar somente título e URL do resultado para avaliação, descartando trechos. A própria aplicação não consulta, incorpora nem extrai conteúdo das páginas de cifra. [Tavily Search](https://docs.tavily.com/documentation/api-reference/endpoint/search) · [Termos do Cifra Club](https://www.cifraclub.com.br/aviso-legal.html)
- A consulta de referência na web encontrou opções do Cifra Club para **Tempo Perdido** e **Yellow**, fora do catálogo atual do JamHub. Também retornou páginas de artista, partituras e tablaturas de gaita para Yellow. Isso justifica validar a versão e o instrumento, além do título e do artista. O ranking da Tavily ainda não foi medido. [Tempo Perdido](https://www.cifraclub.com.br/legiao-urbana/tempo-perdido/) · [Yellow · opção para violão](https://www.cifraclub.com.br/coldplay/yellow/indefinida-2.html) · [Yellow · exemplo de instrumento diferente](https://www.cifraclub.com.br/coldplay/yellow/tabs-gaita/shjh.html)

## Roteiro da prova local

1. Usar seis faixas do demo: Cedo ou Tarde, Alguém Que Te Faz Sorrir, Tempo Perdido, Doomed, Yellow e The Only Exception. Consultar cada fonte separadamente. O teto inicial é de 12 buscas básicas e 12 créditos previstos, sem repetição automática.
2. Classificar até três URLs por consulta como **cifra útil**, **resultado incorreto** ou **acesso indisponível**. Se nenhum resultado for útil, registrar **sem candidato útil**, sem inferir ausência no catálogo da fonte. Verificar manualmente os destinos na fonte original e registrar somente URL e classificação.
3. Comparar com o catálogo e as buscas convencionais. Medir acertos na primeira posição, presença de uma cifra útil entre as três e falsos positivos por versão, instrumento ou artista. Doomed no Cifra Club serve como caso em que o app deve preservar a alternativa do Ultimate Guitar se não houver candidato útil.
4. Só considerar integração após demonstrar ganho frente à busca convencional. O JamHub continuará a exigir confirmação do usuário para salvar como favorito e mantém os atalhos externos nas falhas e no fim de cota.

### Execução

Prévia sem rede, sem chave e sem consumo de créditos:

```powershell
node --experimental-strip-types tests/compare-chart-search.mjs
```

Após configurar `TAVILY_API_KEY` somente no ambiente local ou em `.env.local`, com cobrança por uso desativada no plano gratuito:

```powershell
node --env-file-if-exists=.env.local --experimental-strip-types tests/compare-chart-search.mjs --live
```

A execução usa apenas o demo versionado. Cada linha registra a referência atual e, no modo real, até três URLs candidatas do domínio correspondente, com suas posições originais. Os resultados são destinados à avaliação manual. O script para na primeira falha de API para evitar gasto em novas tentativas. A chave não faz parte do build e os atalhos do Cifra Club e do Ultimate Guitar continuam sendo as opções do produto.

### Primeiras buscas reais pelo CLI

O CLI oficial foi autenticado por OAuth e retornou candidatos nos dois domínios. Para **Tempo Perdido**, o primeiro resultado foi a página do artista e o segundo foi a página da faixa. Para **The Only Exception**, retornou três URLs de acordes no Ultimate Guitar. A qualidade das versões no Ultimate Guitar ainda não foi conferida. Essas chamadas confirmam a busca pelo CLI, enquanto a execução real do script REST continua dependendo de uma chave local.

### Prova REST com chave local

As 12 consultas básicas terminaram, com três URLs retornadas em cada uma e todas no domínio da fonte correspondente. Pelo endereço, 8 de 12 consultas tinham um candidato plausível na primeira posição e 10 de 12 tinham ao menos um entre as três. Isso mede correspondência aparente por URL, sem confirmar instrumento, acesso ou qualidade de cada versão. Em Tempo Perdido no Ultimate Guitar os três endereços tinham apenas IDs, sem identidade verificável pela URL. Em Cedo ou Tarde, a busca do Ultimate Guitar retornou aulas e outro artista, apesar de o catálogo local já ter a cifra correta.

O navegador do Codex confirmou a cifra de [Doomed no Cifra Club](https://www.cifraclub.com.br/bring-me-the-horizon/doomed/), que saiu em segundo depois de uma lista do artista. O achado atualiza a disponibilidade observada, sem invalidar o resultado do piloto original da LIM-001. Não houve alteração dos atalhos nesta etapa.

### Incremento local

- O catálogo aponta direto para as cifras confirmadas de **Doomed**, **Tempo Perdido**, **Yellow** e **The Only Exception** no Cifra Club. Os dois atalhos ficam disponíveis no cartão. Quando a cifra direta já é favorita, o botão daquela fonte abre a busca para encontrar outras versões.
- Para testar candidatos no JamHub, execute `node node_modules/vite/bin/vite.js --mode chart-pilot --host 127.0.0.1 --port 5198 --strictPort`, importe o CSV demo e selecione uma das seis faixas. A busca exige `TAVILY_API_KEY` no ambiente local. O servidor aceita somente origem local e envia somente os títulos e artistas fixos da amostra pública. Cada par faixa/fonte é consultado no máximo uma vez por execução do servidor. Falhas mantêm os atalhos manuais. A chave, o endpoint e a interface experimental ficam fora do build de produção.
- As URLs candidatas precisam identificar artista, título e formato. O filtro aceita a página principal ou simplificada do Cifra Club e páginas de acordes identificáveis do Ultimate Guitar. Mesmo após o filtro, o usuário escolhe se quer abrir ou salvar. A base precisa ser maior e conferida manualmente antes de avaliar abertura automática.
- Na prévia do navegador do Codex, o CSV demo foi importado, os dois atalhos de Doomed foram exibidos, a consulta real ao Cifra Club retornou um candidato e Minha cifra continuou disponível após recarregar. A largura configurada de 320 px apresentou 305 px úteis sem rolagem horizontal. Testes automatizados de domínio e filtragem, typecheck e build passaram. A inspeção do build confirmou a ausência da chave e do endpoint experimental.

### Acesso a outras versões

- O cartão ganhou **Buscar outras versões** quando uma fonte já tem um atalho direto. A seção envia título e artista para a busca externa na fonte escolhida. Fontes cujo botão principal já faz a busca não aparecem duplicadas. Minha cifra continua em destaque.
- No navegador do Codex, Cedo ou Tarde apresentou as buscas para os dois domínios com título e artista corretos. Página de Amigos exibiu as buscas nos botões principais, sem repetir a seção. A prévia de 320 px ficou sem rolagem horizontal.
- Os destinos de [Yellow](https://tabs.ultimate-guitar.com/tab/coldplay/yellow-chords-16492) e [The Only Exception](https://tabs.ultimate-guitar.com/tab/paramore/the-only-exception-chords-1203741) abriram como páginas de acordes dos artistas esperados no Ultimate Guitar. Foram adicionados ao catálogo local. Isso confirma a identidade e o tipo de página no navegador do Codex. A preferência de versão e a abertura no Android ainda precisam de validação.
- Próximas verificações: validar a nova seção no PWA após publicar, classificar o restante dos candidatos com destino verificável e comparar tempo e toques com os atalhos atuais antes de planejar integração pública.
- A sessão do Spotify também oferece **Buscar outras versões** para faixas do repertório com um destino direto no catálogo. A validação no Android segue pendente.
### Conferência das fontes originais · 02/12/2026

A prévia sem rede confirmou a configuração dos 12 pares de faixa e fonte. A rodada manual abaixo abriu oito destinos de quatro músicas a partir das URLs fornecidas pelo catálogo ou pela busca convencional. Cifra útil nesta rodada significa página acessível com título, artista e versão de acordes ou menu de cifras correspondente. A avaliação não inclui transcrição nem julgamento do arranjo.

| Faixa | Cifra Club | Ultimate Guitar |
|---|---|---|
| Alguém Que Te Faz Sorrir | Catálogo direto, versão simplificada confirmada. | Primeiro resultado da busca convencional, [cifra confirmada](https://tabs.ultimate-guitar.com/tab/fresno/alguem-que-te-faz-sorrir-chords-2173383). |
| Tempo Perdido | Catálogo direto, versão principal confirmada. | Primeiro resultado da busca convencional, [cifra confirmada](https://tabs.ultimate-guitar.com/tab/1480057). O endereço usa apenas o ID, o que explica por que a identidade não pôde ser confirmada pelo endereço na prova REST. |
| Yellow | Catálogo direto, página de cifra confirmada. | Catálogo direto, acordes para violão confirmados. |
| Doomed | Catálogo direto, página de cifra confirmada novamente. | Catálogo direto, acordes para violão confirmados. |

**Decisão técnica proposta.** Manter a busca sob demanda como piloto local. Nesta amostra, o fluxo convencional chegou a oito destinos úteis, seis por link direto e dois pelo primeiro resultado da busca. A prova REST anterior usou outro critério, correspondência aparente por URL, e esses números não são comparáveis. Antes de publicar, medir o ganho com os mesmos pares, incluindo casos sem link direto em ambas as fontes, e comparar acerto em primeiro lugar, utilidade nos três primeiros resultados e falsos positivos. Nenhuma consulta adicional à API foi executada nesta rodada.

### Tocar agora no celular

- Com favorita, **Tocar agora** mostra **Minha cifra** na barra da faixa. O próximo toque abre o link salvo. **Ver ficha** dá acesso às outras fontes e à prática.
- Sem favorita, **Tocar agora** abre a ficha e leva o foco ao título. O próximo toque em **Abrir cifra** segue para o link de catálogo ou, em **Buscar no Google**, abre a busca preenchida com música, artista e fonte. Fechar a ficha ou usar Escape devolve o foco a **Ver cifras**.
- Na prévia do Chrome, o teste automatizado emulou toques a 320 e 390 px e interceptou os links para conferir os destinos. Também verificou título longo, alvos de 44 px ou mais, ausência de rolagem horizontal, foco visível pelo teclado, seleção repetida, filtros, **Sugerir outra**, prática e retomada da roda. A 900 e 1440 px, a seleção continuou no painel de desktop.
- A medição de tempo em uso e o aceite presencial no Chrome Android e no PWA instalado seguem pendentes.

### Salvamento de Minha cifra

- Novos favoritos exigem uma URL HTTPS de uma fonte aceita com caminho além da raiz. Query e fragmento na página inicial também recebem o aviso **Cole o link da página da música** junto ao campo. A verificação usa o endereço colado. Favoritos antigos continuam legíveis e os backups v1 e v2 preservam esses links na restauração e na mesclagem.
- Na prévia do Chrome a 320 px, **Cedo ou Tarde** coube na barra com favorita após a retirada do ícone decorativo e da seta em **Ver ficha**. Um título longo ocupou até duas linhas e **Minha cifra** continuou a um toque da barra. Os controles permaneceram com alvos de pelo menos 44 px.
