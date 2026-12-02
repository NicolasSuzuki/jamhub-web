# Sprint 5 — Importação direta do Spotify

Em 30/11/2026, o Product Owner confirmou o Premium ativo e concluiu duas leituras reais no piloto local. A primeira captura mostra 39 itens lidos e a segunda mostra 101. Em ambas, todos os itens tinham metadados, nenhum foi ignorado e a playlist apareceu na listagem da conta. A segunda leitura passou pelo limite de 50 itens por página. A captura não informa o total exibido pelo Spotify para comparação independente. O fluxo de importação definitiva depende dos testes no Android/PWA, do tratamento dos dados e dos aceites das Sprints 3 e 4.

## Viabilidade e limites confirmados na documentação

- O proprietário deve manter Premium ativo para o Development Mode funcionar. São até cinco usuários autorizados por app. A atualização de julho ampliou o limite para 25 Client IDs por conta de desenvolvedor e tornou a cota de requisições compartilhada por conta. Um Premium já ativo permite avaliar a integração sem contratar assinatura adicional. [Modo e usuários](https://developer.spotify.com/documentation/web-api/concepts/quota-modes) · [Atualização de julho](https://developer.spotify.com/blog/2026-07-23-web-api-quota-updates)
- `GET /v1/me/playlists` lista playlists próprias ou seguidas. `GET /v1/playlists/{id}/items` retorna o conteúdo para o dono ou colaborador e pode responder 403 nas demais. A prova usa `playlist-read-private` e `playlist-read-collaborative`, segue `next` até o final com páginas de até 50 itens e verifica o destino antes de enviar o bearer. Confirme o campo `items[].item` na resposta real do app novo. [Listagem](https://developer.spotify.com/documentation/web-api/reference/get-a-list-of-current-users-playlists) · [Itens](https://developer.spotify.com/documentation/web-api/reference/get-playlists-items) · [Migração de fevereiro](https://developer.spotify.com/documentation/web-api/tutorials/february-2026-migration-guide)
- O 429 pode indicar limite em janela móvel de 30 segundos ou cota da conta. O piloto aguarda `Retry-After`, quando acessível ao navegador, e indica cota excedida quando o Spotify envia `QUOTA_EXCEEDED`. A renovação usa o refresh token em memória; se expirar ou for revogado, pede nova conexão. O Spotify limita a vida do refresh token a seis meses. [Rate limits](https://developer.spotify.com/documentation/web-api/concepts/rate-limits) · [Expiração](https://developer.spotify.com/blog/2026-06-18-refresh-token-expiration)
- Os termos limitam o armazenamento e pedem exclusão dos dados pessoais na desconexão. A política prevê transferência solicitada de dados próprios ou metadados de playlists, sujeita às demais obrigações. O piloto mantém a listagem e os totais em memória. O Product Owner autorizou o logotipo oficial exclusivamente para atribuição no seletor, com link para abrir a playlist na fonte. Antes da persistência, definir origem, retenção, exclusão e efeito no backup, inclusive para faixas já existentes. Confirmar o tratamento de sugestões e estatísticas, pois a política restringe análise de Spotify Content. [Termos](https://developer.spotify.com/terms) · [Política](https://developer.spotify.com/policy) · [Diretrizes de design e atribuição](https://developer.spotify.com/documentation/design)

## Cadastro pelo Product Owner

1. No [Spotify Developer Dashboard](https://developer.spotify.com/dashboard), crie **JamHub** em sua conta Premium e selecione **Web API**. Website `https://jamhub-web.pages.dev/`. Mantenha em Development Mode e autorize o usuário de teste na lista do app quando exigido.
2. Cadastre `http://127.0.0.1:5173/callback` e `https://jamhub-web.pages.dev/callback` exatamente. Abra o ambiente local por `127.0.0.1`, pois `localhost` e HTTP no IP da rede não são callbacks elegíveis. [Regras de redirect URI](https://developer.spotify.com/documentation/web-api/concepts/redirect_uri)
3. Copie apenas o **Client ID**, identificador público, para `VITE_SPOTIFY_CLIENT_ID` em `.env.local`, usando `.env.example` como referência. Rode `npm run dev -- --host 127.0.0.1 --port 5173 --strictPort` e abra `http://127.0.0.1:5173/spotify`. O Client Secret fica fora do app.
4. Configure o mesmo Client ID como variável de repositório no GitHub para o build. A publicação usa o fallback de SPA do Cloudflare Pages, sem `404.html` na raiz, para servir `/callback` e `/spotify` mantendo o endereço. Na revisão local, o seletor fica em **Biblioteca → Importar e fazer backup → Consultar playlist do Spotify** quando o build possui o Client ID. [Roteamento de SPA no Pages](https://developers.cloudflare.com/pages/configuration/serving-pages/#single-page-application-spa-rendering)

## Decisões técnicas

- SPA estática. Web Crypto gera `state` e o desafio PKCE `S256`; o navegador guarda só a transação temporária por aba. O retorno remove a query da URL, consome a transação uma vez e valida estado, origem de retorno e tempo antes de trocar o código. Depois da troca, tokens ficam na memória da página. Sair ou recarregar encerra a sessão local. [Fluxo PKCE](https://developer.spotify.com/documentation/web-api/tutorials/code-pkce-flow)
- Listagem e leitura por link são ações explícitas. A consulta descarta episódios, itens nulos, locais e faixas sem metadados/URL válidos. Desconectar descarta sessão e resultados. A tela fornece o caminho para revogar a permissão na conta Spotify.
- Uma eventual importação permanente deve preservar grupos, domínio, última prática e favorito. A deduplicação atual pode servir de base depois de distinguir as origens. Coletar todas as páginas antes de confirmar a gravação e preservar a versão anterior em falhas.

## Roteiro e critérios de aceite

1. Em desktop, autorize em uma aba e confirme que `/callback` termina em `/spotify`, sem query com código ou estado. Confira que o consentimento solicita leitura de playlists.
2. Clique **Listar playlists**, escolha uma playlist própria ou colaborativa com mais de 50 itens e clique **Prévia da importação**. Compare o total lido com o total esperado. Registre totais, status HTTP em caso de falha e se a paginação chegou ao fim, sem nomes pessoais, identificadores ou tokens. Quando possível, teste também uma playlist privada e uma apenas seguida para verificar recusa de acesso.
3. Teste voltar, cancelar, reconectar e desconectar. Confira que os resultados são eliminados ao sair e que CSV, favoritos, grupos, domínio, prática e backup continuam acessíveis.
4. Com publicação autorizada no domínio final, repita o fluxo no Chrome Android e no PWA instalado. Verifique se o retorno conclui no mesmo contexto em que a conexão começou. Se o Android abrir o callback em outra aba, a verificação da transação deve rejeitar a troca. Registre o comportamento para decidir ajuste e reteste.

O piloto foi publicado em 30/11/2026 no commit `1812b17`. O navegador do Codex confirmou a abertura de `/spotify` e a rejeição de um callback sintético inválido. O Product Owner informou que o teste no Android deu certo e pediu para avançar, sem detalhar separadamente o comportamento no Chrome e na janela instalada. [Publicação](https://github.com/NicolasSuzuki/jamhub-web/actions/runs/46489887938)

## Retenção, desconexão e backup

O modelo atual combina músicas pela identidade normalizada e agrupa origens pelo nome da playlist. Gravar o retorno do Spotify diretamente com `mergeSongs` misturaria metadados da API e dados do usuário sem permitir distinguir sua origem ao desconectar ou exportar. A possibilidade de transferir metadados de playlists a pedido do usuário deve ser avaliada junto das regras de retenção, cache e exclusão. [Termos do Spotify, seções IV e V](https://developer.spotify.com/terms) · [Política do Spotify, seção III](https://developer.spotify.com/policy)

**Decisão de 30/11/2026.** A conexão Spotify fica em modo de leitura por sessão. A biblioteca permanente continua sendo alimentada por cadastro manual e arquivos fornecidos pelo usuário. A exceção de transferência solicitada pelo usuário não esclarece, por si só, se o próprio JamHub pode usar a API para montar um repertório permanente que sobrevive à desconexão e circula em backups JSON.

**Fluxo desejado pelo Product Owner.** Conectar, escolher uma playlist própria e clicar **Importar para meu repertório**, sem baixar ou reenviar arquivo. Tecnicamente, o JamHub pode converter os itens da API em título e artista em memória. Esses campos são os mesmos que o parser CSV entrega. A leitura pode reaproveitar as regras de deduplicação e preservação de progresso, desde que a origem Spotify seja rastreável. A exceção de transferência da política não exige arquivo intermediário. Gerar um CSV automático não altera a origem dos dados nem as condições de retenção. [Política do Spotify, seção III.9](https://developer.spotify.com/policy) · [Termos do Spotify, seções IV e V](https://developer.spotify.com/terms)

| Dado | Durante a conexão | Ao desconectar ou sair | Backup v1 |
|---|---|---|---|
| Código, `state` e verificador PKCE | Código tratado no callback. `state` e verificador são temporários por aba | Retorno consome a transação. Tentativas antigas são rejeitadas | Excluídos |
| Tokens de acesso e renovação | Em memória | Descartados. Requisições pendentes são canceladas | Excluídos |
| IDs, nomes de playlists, títulos, artistas, links, capas e totais obtidos pela API | Respostas processadas na sessão. A tela mostra os totais da consulta | Dados temporários descartados | Excluídos |
| Faixas adicionadas manualmente ou por CSV, favoritas, grupos, domínio e última prática | Biblioteca local independente da conexão | Preservados, inclusive quando a mesma música estiver no Spotify | Incluídos como antes |

### Condições para reabrir a importação permanente

- Obter esclarecimento do Spotify sobre retenção, exclusão e backup para a transferência iniciada pelo titular da playlist. Não gerar CSV a partir do piloto como forma de contornar essa análise.
- Se houver persistência permitida, registrar a procedência por vínculo com a playlist. Uma reimportação deve manter favorito, grupos, domínio e prática existentes. Uma playlist via CSV e outra via API com o mesmo nome não podem ser tratadas como a mesma origem.
- Na desconexão, limpar sessão e dados cuja remoção seja exigida. Preservar faixas já cadastradas manualmente ou por CSV e o progresso correspondente. Para faixas que só existem via API, definir com o PO o que a interface fará com o progresso antes de remover o vínculo.
- Validar biblioteca mista, reimportação, desconexão, falha na última página e restauração de backup v1. Qualquer novo formato deve restaurar backups anteriores. Tokens e metadados restritos ficam fora do backup. Definir a atribuição oficial antes de exibir nomes ou capas recebidos da API.

Consulta a encaminhar ao Spotify Developer Support ou canal oficial indicado pelo Spotify:

> JamHub é um app pessoal de repertório de violão. Queremos permitir que o titular solicite a transferência de títulos e artistas das próprias playlists da Web API para sua biblioteca local, mantendo favoritos e anotações criados no JamHub. A exceção da seção III.9 permite manter esses metadados após a desconexão? Existe prazo ou condição de atualização? Eles podem integrar um JSON de backup baixado e restaurado pelo próprio titular? Em uma faixa que já existia por cadastro manual ou CSV, podemos remover o vínculo Spotify e preservar os dados independentes e o progresso do usuário?

Em 30/11/2026, a pergunta sobre retenção e backup foi enviada ao chat privado de suporte do Spotify. O atendimento automatizado informou que não encaminha dúvidas de conformidade da Web API nem indica um contato privado da equipe técnica. Nenhuma confirmação sobre o uso foi recebida. O portal oficial encaminha dúvidas técnicas para o [fórum público Spotify for Developers](https://community.spotify.com/forum/en/categories/spotify-for-developers).

Com autorização do Product Owner, a consulta foi publicada em inglês no fórum em 30/11/2026, sem mencionar o projeto, o repositório ou playlists pessoais. Ela pede esclarecimentos sobre retenção após revogação, backup e atribuição. Aguardando resposta da equipe Spotify. [Consulta pública](https://community.spotify.com/forum/en/discussion/7564454/playlist-transfer-policy-local-track-metadata-after-disconnect-and-in-backups)

## Próxima rodada de aceite no Android

1. Confira a posição da roda ao retornar de uma cifra, registre uma prática e verifique a data após reabrir. [Roteiro da Sprint 3](sprint-3.md#aceite-no-android)
2. Após a publicação autorizada, instale pelo Chrome que já contém a biblioteca. Abra pelo ícone e confira total, favorito e progresso. [Roteiro da Sprint 4](pwa.md)
3. No Chrome e depois no PWA, conecte o Spotify, consulte uma playlist e desconecte. Registre onde o callback abriu e se ele concluiu em `/spotify`. Confirme que os totais da consulta somem ao desconectar e que os dados do repertório permanecem.

## Encerramento da sessão · publicado

- Desconectar cancela leituras e renovação de token em andamento. Ao sair da tela, o piloto limpa a sessão e os resultados. A volta pelo histórico também inicia desconectada se o navegador reutilizar a página anterior. A transação temporária de autorização continua disponível para o callback do Spotify.
- A regressão automatizada cancela uma renovação em andamento e verifica que nenhuma chamada seguinte à Web API ocorre. Os 42 testes, typecheck e build passaram. O commit `046b97a` foi publicado e verificado no domínio final. Após a publicação, o Product Owner informou que o fluxo no Android pareceu funcionar, sem confirmar separadamente cada passo do roteiro. [GitHub Actions](https://github.com/NicolasSuzuki/jamhub-web/actions/runs/46495808316)

## Verificação local em 30/11/2026

- `npm test` passou com 41 testes, seis novos para o piloto. Entre os cenários estão estado inválido, transação expirada, destino de paginação inválido, renovação após 401, paginação e descarte de itens não suportados. Os testes de rede do piloto usam respostas sintéticas.
- `npm run typecheck` e `npm run build` passaram. O build contém as rotas do Pages, o manifesto e os ícones. O callback do domínio hospedado será verificado no workflow após publicação autorizada.
- Navegador integrado do Codex, prévia local, sem overflow horizontal a 320, 390 e 1366 px. Um callback sintético inválido mostrou mensagem de erro e deixou a URL em `/spotify`, sem query. O CSV demo adicionou nove faixas, persistiu após recarga e adicionou zero faixas na reimportação. A origem local cadastrável em `127.0.0.1:5173` exibiu o botão de conexão.

## Prévia de importação direta

O piloto local ganhou **Prévia da importação**. O navegador compara título e artista pela mesma normalização do CSV e informa faixas novas, já no repertório, repetidas na playlist e itens ignorados. A comparação usa uma cópia em memória das identidades locais no início da leitura. Os dados da API não são gravados no repertório ou incluídos no backup. Se a biblioteca estiver ilegível, a consulta ainda informa os totais da playlist e indica que a comparação não está disponível.

O teste automatizado cobre duplicatas em páginas diferentes, comparação sem acentos e descarte de título em branco. Os 46 testes, typecheck e build passaram. A tela inicial da prévia abriu no navegador do Codex. A comparação com uma playlist real ainda precisa ser repetida nesta versão. A discussão no fórum continuava sem resposta quando foi conferida nesta etapa.

## Repertório temporário da playlist

A prévia permite abrir, sem CSV, uma lista temporária com as músicas da playlist que já estão no JamHub. A lista usa os registros locais e mantém os atalhos para Cifra Club, Ultimate Guitar e a cifra favorita. As músicas novas aparecem na contagem da prévia. A lista fica em memória e é descartada ao desconectar, sair ou recarregar a tela.

No navegador do Codex, uma resposta sintética com uma faixa nova e uma faixa cadastrada confirmou a contagem, a presença da faixa cadastrada com seus três atalhos e o descarte da lista ao desconectar. A validação desta etapa com uma playlist real e no Android está pendente.

## Seleção pelo nome

1. Em **Consultar playlist do Spotify**, conecte a conta e toque em **Listar playlists**.
2. Escolha a playlist pelo nome e toque em **Prévia da importação**. **Abrir no Spotify** leva à playlist selecionada. **Consultar por link** permite tentar uma playlist fora da listagem.
3. Teste uma playlist própria, uma colaborativa e, se disponível, uma apenas seguida. Uma playlist pode aparecer na lista e ter a leitura recusada pelo Spotify. Ao desconectar, confira que a lista e a prévia desaparecem.

O seletor mantém apenas nomes e IDs das playlists em memória, sem solicitar permissões adicionais. No navegador do Codex, com respostas sintéticas, a seleção da segunda página chegou à prévia e exibiu o logotipo e o link corretos. A consulta por link e a limpeza ao desconectar passaram. Na prévia de 320 px, o conteúdo ocupou os 305 px úteis sem rolagem horizontal. O teste com uma conta real no Android está pendente.

## Jornada Spotify com menos toques

Em 01/12/2026, o Product Owner informou que a consulta publicada funcionou e mostrou no Android uma playlist com 30 itens lidos, zero ignorados e nenhuma faixa no repertório. O fluxo anterior exigia abrir a seção da Biblioteca, conectar, pedir a listagem, abrir o seletor, escolher uma playlist e pedir a prévia. Se houvesse faixas em comum, ainda era preciso abrir a lista da sessão.

Na revisão local, **Playlists do Spotify** ganhou um atalho direto na Biblioteca. A lista carrega após a autorização. Um toque no nome mostra as cifras das faixas em comum. Os totais técnicos ficam em Detalhes da leitura. Quando houver faixas novas, **Ir para importação CSV** abre o painel do JamHub e coloca o foco na importação. A biblioteca permanente continua sendo alimentada por CSV e cadastro manual.

No caminho direto, da Biblioteca até o resultado são três toques no JamHub: abrir Spotify, conectar e escolher a playlist. A autorização do Spotify pode exigir interações adicionais. A contagem foi feita com base nas ações da interface e ainda precisa ser medida no Android após publicação.

No navegador do Codex, com respostas sintéticas, a lista carregou automaticamente e um toque exibiu os três atalhos da faixa de teste. Foram verificados o resultado com 30 faixas novas, o retorno ao CSV, a busca por nome sem acentos, a paginação, a consulta por link, a recusa de acesso, a nova tentativa após falha e a limpeza ao desconectar. A tela coube em 320 e 390 px sem rolagem horizontal.

### Faixas novas na sessão

A seleção da playlist também torna as faixas novas disponíveis na própria sessão do Spotify, com atribuição, link para a faixa original e atalhos para Cifra Club e Ultimate Guitar. O teste automatizado confere que a lista nova exclui as faixas locais e as duplicatas normalizadas. Os dados desta sessão não são gravados na biblioteca nem no backup. A importação permanente depende da decisão de retenção registrada nesta sprint.

## Importação para a Biblioteca

Em desenvolvimento local. Após escolher a playlist, **Importar para a sessão** abre a Biblioteca com a origem **Sessão Spotify** ativa. A mesma origem está disponível em Buscar, com busca por música ou artista. A lista usa a ordem da playlist, elimina duplicatas normalizadas e reaproveita a cifra favorita de uma faixa salva quando houver correspondência. **Repertório salvo** abre a biblioteca que contém progresso e ferramentas de backup. Trocar playlist substitui a seleção temporária somente após confirmar a importação.

As faixas ficam em memória, sem entrar no localStorage ou no backup. Desconectar ou recarregar retorna ao repertório salvo. O logotipo liga à playlist original e cada faixa expandida oferece um link para a gravação no Spotify, Cifra Club e Ultimate Guitar.

Na prévia local do navegador do Codex, 32 itens sintéticos resultaram em 31 faixas únicas, das quais uma já estava salva. Foram conferidos o foco após importar, a busca sem acento, a cifra favorita, a troca de playlist, a alternância entre origens, a limpeza após desconectar ou recarregar e a ausência de rolagem horizontal em 320 e 390 px. A validação com Spotify real no Android/PWA segue pendente.

### Salvamento solicitado pelo Product Owner

A revisão local oferece **Salvar no repertório** como ação explícita. A opção converte apenas título e artista para o modelo de faixa já utilizado pelo CSV. A mesclagem preserva favoritos, domínio e prática existentes. As novas faixas passam a integrar a biblioteca local e o backup, sem guardar IDs ou URLs do Spotify, nomes das playlists da conta ou credenciais. **Usar só nesta sessão** continua disponível. A decisão de produto não representa confirmação do Spotify sobre retenção. A validação com conta real segue pendente.
### Medição da importação em produção · 02/12/2026

Na versão `d4941ed`, o navegador do Codex percorreu três ações desde o Início até a tela desconectada: **Biblioteca → Importar playlist → Escolher playlist do Spotify**. A partir de uma Biblioteca aberta, foram duas ações. A área exibiu **Conectar minha conta**, sem sessão ativa. A contagem observada termina nessa tela e não inclui login, consentimento, escolha da playlist ou confirmação.

No código, **Salvar no repertório** mescla título, artista e o nome local escolhido para a playlist com o repertório existente. A exportação usa os campos do repertório salvo. **Usar só nesta sessão** mantém as faixas em memória e não usa a gravação da biblioteca. Isso confirma os caminhos implementados. A inspeção de dois backups produzidos pela interface com conta real ainda está pendente.

Para o aceite, use uma playlist de teste com uma faixa ausente do repertório. Comece pela sessão temporária, exporte e confira que a faixa não entrou no JSON. Depois salve a mesma playlist, exporte novamente e confira que a faixa aparece sem tokens ou IDs do Spotify. Conte separadamente ações de navegação, autenticação e seleção, incluindo busca ou paginação quando necessárias. Registre o total e o tempo somente após completar cada cenário. Preserve o backup pessoal fora do Git.
