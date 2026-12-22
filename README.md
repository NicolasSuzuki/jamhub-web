# JamHub (nome provisório)

Web app pessoal para descobrir o que tocar no violão usando suas playlists e acessar fontes externas de cifras sem repetir a digitação. Prova de conceito da Sprint 0 concluída.

## Pré-requisitos e execução

- Node.js 22.12+ (recomendado Node 22 LTS), npm e Git.
- Nenhuma API, conta de desenvolvedor, cartão, servidor ou variável de ambiente exigidos.

```bash
npm install
npm run dev
```

Abra http://localhost:5173. No celular, conectado à mesma rede Wi-Fi, use o endereço Network exibido pelo Vite. Não exponha o servidor de desenvolvimento à internet. No Windows, talvez seja necessário permitir acesso na rede privada no firewall.

```bash
npm test         # domínio, armazenamento e proteção do servidor; requer npm install
npm run typecheck
npm run build
npm run preview
```

## Primeiro teste

1. No Início vazio, use **Experimentar com músicas de exemplo** para carregar 39 faixas e 20 links de cifras, sem conta ou arquivo. A amostra começa sem histórico, domínio registrado ou grupos pessoais. Para usar uma playlist sua, abra **Biblioteca → Importar playlist** e escolha CSV ou Spotify, quando configurado.
2. Selecione uma faixa, defina seu nível, marque um ou mais grupos e abra uma fonte externa.
3. Copie a URL da página da música no Cifra Club ou Ultimate Guitar e salve em **Minha cifra**. Depois, abra diretamente por esse atalho.
4. Filtre por música/artista, playlist, grupo, domínio ou **Só com cifra salva**. As sugestões usam os filtros do Início. A consulta em Buscar e Biblioteca fica em um conjunto separado. No celular, a faixa recolhida dá acesso direto à cifra favorita quando ela existir.
5. Recarregue a página; confirme a persistência. Reimporte o mesmo CSV e confira que o progresso não foi perdido.

## Grupos personalizados

Em **Biblioteca → Gerenciar grupos**, crie, renomeie ou exclua grupos, escolha cores e confira quantas músicas estão associadas. Em cada ficha ou cadastro, selecione zero ou mais grupos. Os filtros combinam os grupos selecionados e **Sem grupo** por alternativa, junto aos outros critérios. Na Biblioteca, **Selecionar músicas** permite adicionar ou remover em lote as faixas selecionadas que correspondem aos filtros atuais, inclusive em outras páginas. Excluir um grupo preserva as músicas e o progresso.

## CSV

Cabeçalhos aceitos incluem `Track Name,Artist Name(s)`, `title,artist`, `Título;Artista`. BOM, vírgula/ponto e vírgula, aspas e quebras de linha entre aspas são aceitos. Cada arquivo vira uma playlist, com nome opcional digitado no app. Apenas título, artista e nome da playlist são retidos. Arquivos acima de 5 MB são recusados. Deduplicação por título e artista normalizados; remixes e grafias divergentes podem continuar como registros separados. A importação não é sincronização com Spotify. Não adicione CSVs pessoais ao Git.

A reimportação adiciona faixas e preserva as músicas anteriores e o progresso, inclusive quando o novo CSV da mesma playlist tem menos faixas. Use a coluna opcional `grupos` ou `groups` com nomes separados por `|`. Uma barra invertida antes de `|` ou de outra barra invertida permite incluí-los no nome. A prévia mostra grupos reconhecidos, novos e inválidos. A criação de novos grupos requer seleção expressa antes de confirmar. O Spotify aplica os grupos opcionais somente ao salvar no repertório.

## Arquitetura

React + TypeScript + Vite, CSS puro, localStorage, funções de domínio puras. Sem backend, login, banco remoto ou IA. O app abre diretamente as cifras do catálogo local e usa buscas externas com termos preenchidos para os demais casos; não lista cifras encontradas, não verifica se uma versão existe e não incorpora conteúdo de terceiros. URLs favoritas só aceitam HTTPS em hosts do Cifra Club ou Ultimate Guitar.

## Backup e restauração

1. Na origem que contém o repertório, abra **Biblioteca → Backup e repertório de exemplo → Exportar backup** e guarde o JSON baixado. Ele inclui playlists, grupos, domínio, última prática e favoritos.
2. No destino, use **Escolher backup** na mesma seção ou **Restaurar backup** no Início vazio. Confira o nome do JSON selecionado e os totais na prévia.
3. Para combinar as bibliotecas, clique em **Mesclar backup**. Se houver cifras favoritas diferentes na mesma faixa, escolha qual manter. Para restaurar exatamente o conteúdo do arquivo, abra **Substituir em vez de mesclar** e confirme.

A mesclagem adiciona faixas sem duplicar, reúne grupos e playlists e mantém a prática mais recente e o domínio mais avançado. Grupos de nomes equivalentes são unificados mantendo a identidade e a cor locais. Em caso de conflito ambíguo entre identificadores e nomes, a mesclagem é bloqueada. Uma faixa ausente no arquivo continua na biblioteca atual. [Transferência entre aparelhos](docs/sprint-2-plan.md#mesclagem-entre-aparelhos).

O arquivo é processado no navegador. O limite é de 20 MB e a gravação depende do espaço disponível no armazenamento do navegador. O backup v3 inclui o catálogo personalizado, as associações, o histórico e os metadados musicais locais existentes. Arquivos v1 e v2 continuam restauráveis, com os três grupos legados e o histórico disponível no formato original. Guarde o JSON como um arquivo pessoal, fora de `public/` e do Git.

Se a biblioteca local estiver corrompida, abra a restauração, selecione um backup válido e confirme **Preservar original e restaurar**. O JamHub guarda e confere uma cópia exata do valor original antes de substituir. Depois, use **Cópias dos dados originais** para baixar o conteúdo guardado. Se o armazenamento estiver inacessível, permita o armazenamento do site e recarregue o app.

## Sua evolução

Marque **Toquei hoje** na ficha da música para registrar uma prática por faixa e por dia. **Sua evolução** exibe o resumo semanal ou mensal, a sequência, o calendário, as mais praticadas e as mudanças de domínio. A atividade começa no primeiro registro feito nessa versão e permanece local. [Sprint 7](docs/sprint-7.md)

## Deploy opcional

`npm run build` gera `dist/` para hospedagem estática. A versão publicada está em [jamhub-web.pages.dev](https://jamhub-web.pages.dev/) no Cloudflare Pages. Localhost, IP da rede e URL de produção têm bibliotecas distintas. Exporte antes de trocar de endereço ou limpar dados do navegador. [Plano de hospedagem e migração](docs/sprint-2-plan.md).

## Status e limitações

- Validação em 30/11/2026: `npm install` concluído, `package-lock.json` gerado, 25 testes passaram (domínio, armazenamento e bloqueio de arquivos privados no servidor), `npm run typecheck` e `npm run build` sem erros. Node 22.17.0, npm 10.9.2; instalação reportou zero vulnerabilidades.
- Navegador próprio do Codex: CSV demo com 9 faixas, reimportação sem duplicação/perda de progresso, busca sem acentos, grupos, sugestões, revisão após prática, favoritos e erros de CSV/tamanho validados. Overflow mobile corrigido; sem overflow nas larguras de 320, 390, 700, 701 e 1440 px.
- Testadas 20 buscas externas (5 músicas nacionais e 5 internacionais, duas fontes por música). Quatro cifras abertas pelos resultados e uma pelo favorito. Várias buscas não exibiram resultado da fonte esperada na primeira página; isso não prova ausência de cifra. Detalhes em [testes](docs/testing.md).
- CSV pessoal obtido da playlist fornecida via conexão do Spotify no Codex e validado localmente: 30 músicas, 0 linhas descartadas, 29 novas e 1 já existente; biblioteca ficou com 39 faixas. Reimportação após recarga não duplicou músicas nem perdeu progresso. Arquivo em `private-playlists/`, ignorado pelo Git. Não foi adicionada integração Spotify ao app.
- O servidor de desenvolvimento também bloqueia `private-playlists/`: acesso HTTP ao CSV retorna 403, inclusive por `/@fs/` e `?raw`. A importação pelo seletor local continua funcionando. Mantenha arquivos pessoais nessa pasta, fora de `public/`.
- Validações complementares no navegador do Codex: quota excedida, leitura bloqueada, dados corrompidos e alterações durante leitura atrasada de CSV preservaram os dados. A importação/reimportação sintética registrou 0 chamadas de fetch/XHR/sendBeacon; isso é instrumentação de teste, não captura completa de rede. Reprodução em [tests/browser-harness.html](tests/browser-harness.html), somente em `http://127.0.0.1:5180`.
- Network do DevTools (Chrome, filtro All, gravação ativa): importação e reimportação do demo sem novas requisições, inclusive após recarga. Ensaio usa o importador do build real, com arquivo demo entregue ao campo por um botão de teste; o seletor nativo não fez parte dessa captura. Reprodução e limites em [testes](docs/testing.md).
- Medição controlada: uma busca da playlist pessoal chegou à primeira página em 2 cliques e 16,991 s, sem cifra utilizável confirmada; favorito existente abriu a fonte correta em 1 clique e 11,642 s. Tempos incluem a automação e não comprovam a meta de tempo humano. O teste básico em celular físico foi aceito pelo usuário, com nove músicas do demo e a faixa selecionada visíveis. A Sprint 0 foi encerrada a pedido do usuário. A Sprint 1 foi encerrada funcionalmente com sete de oito cenários aprovados no Android. A busca de Doomed no Cifra Club abriu sem cifra útil e foi registrada como LIM-001. A alternativa direta pelo Ultimate Guitar foi aprovada. As métricas de tempo e toques seguem pendentes.
- Commit inicial `94d7c01` enviado, com autorização do usuário, para `main` em [NicolasSuzuki/jamhub-web](https://github.com/NicolasSuzuki/jamhub-web). O CSV pessoal fica fora do versionamento. A publicação da Sprint 2 usou envio direto do build estático e ocorreu sem push.
- Jornada de busca e favoritos: filtros combinados e contador de resultados no topo, preservados ao trocar de aba; Minha cifra abre direto pela linha da biblioteca; seleção e sugestão levam foco ao painel; formulários aceitam Enter e mostram avisos próximos aos campos.
- Sprint 2: backup validado em laboratório e em produção com dados de teste. O usuário confirmou exportação e restauração do backup real. A conferência de totais, favoritos e progresso após reabrir no Android segue pendente. [Evidências](docs/sprint-2-plan.md).
- Sprint 3: revisão, sugestões por grupo e Modo roda publicados. O Product Owner informou que o fluxo pareceu funcionar no Android e pediu para avançar. [Roteiro](docs/sprint-3.md#aceite-no-android).
- Sprint 4: PWA publicado com retorno geral positivo do Product Owner no Android. [Instalação na tela inicial](docs/pwa.md).
- Sprint 5: piloto Spotify publicado. O Product Owner aprovou o fluxo no Android em retorno geral. No piloto local, a segunda consulta leu 101 itens com metadados e zero ignorados. A importação permanente segue em avaliação. [Sprint 5](docs/sprint-5.md).
- Seleção de playlists Spotify por nome validada localmente com respostas sintéticas, inclusive em largura mobile. A consulta por link segue disponível. [Roteiro do seletor](docs/sprint-5.md#seleção-pelo-nome).
- Na prévia local, **Biblioteca → Playlists do Spotify → escolher playlist → Importar para a sessão** leva as faixas à Biblioteca. Elas ficam disponíveis em **Sessão Spotify**, inclusive na busca, até sair, recarregar ou desconectar. [Importação para a Biblioteca](docs/sprint-5.md#importação-para-a-biblioteca).
- A revisão local de UX cobre primeiro acesso, busca, cifras favoritas, prática, Modo roda, backup e prévia do Spotify. [Auditoria e verificações](docs/ux-review.md#revisão-da-jornada-completa).
- Sprint 6: catálogo de cifras ampliado em desenvolvimento, com piloto local de candidatos por fonte usando o CSV demo. [Sprint 6](docs/sprint-6.md).

## Documentação

- [Roadmap Sprint 0–8](docs/roadmap.md)
- [Design System](docs/design-system.md) e [diretrizes de interface](docs/ui-guidelines.md)
- [Produto](docs/product.md)
- [Arquitetura e decisões](docs/architecture.md)
- [Regras](docs/business-rules.md)
- [Sprint 0 e backlog](docs/sprint-0.md)
- [Plano de testes](docs/testing.md)
- [Encerramento da Sprint 1 e roteiro Android](docs/sprint-1.md)
- [Planejamento da Sprint 2](docs/sprint-2-plan.md)
- [CI e publicação no Cloudflare Pages](docs/deploy.md)
- [Instalação na tela inicial](docs/pwa.md)
- [Revisão e recomendações da Sprint 3](docs/sprint-3.md)
- [Nomes](docs/naming.md)
- [Operação do Codex e índice de contexto](docs/codex-start.md) · [Medição local de utilização](docs/codex-usage.md)
- [Instruções permanentes do agente](AGENTS.md)
