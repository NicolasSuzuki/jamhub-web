# Regras de negócio

| ID / Nome | Condição | Resultado | Exceção / limite |
|---|---|---|---|
| RN01 — Importação | CSV com colunas título e artista reconhecidas | Cria faixas e associa playlist | Cabeçalho inválido ou arquivo vazio: erro; linha incompleta ignorada; limite 5 MB na UI |
| RN02 — Identidade | Mesmo título e artista normalizados (caixa, acentos e espaços) | Uma faixa, origens combinadas | Versões com títulos/artistas diferentes permanecem separadas |
| RN03 — Preservar progresso | Reimportação de faixa existente | Mantém status, vínculos anteriores, favorito e última prática; adiciona associações explicitamente confirmadas | Não há sincronização de exclusões do Spotify |
| RN04 — Domínio | Usuário seleciona estado | Quero tocar, Aprendendo ou Dominada | Não é avaliado automaticamente |
| RN05 — Grupos | Usuário marca grupos da música | Uma faixa pode ter zero ou múltiplos grupos personalizados. Nomes equivalentes são únicos e exclusão remove apenas vínculos | Sem grupo é reservado; nomes até 30 caracteres; seis cores |
| RN06 — Sugestão | Usuário seleciona filtros e modo | Usa o conjunto filtrado da biblioteca e percorre as elegíveis antes de repetir | Sem elegíveis: aviso contextual. Pode repetir se houver uma faixa |
| RN-017 — Modo roda | Usuário inicia uma roda | Percorre as faixas visíveis na ordem da biblioteca, com posição e acesso à cifra | A fila fica na sessão. Avançar não registra prática |
| RN07 — Revisão | Modo revisar | Aprendendo e Dominada, com prioridade para faixas nunca tocadas e depois para a prática mais antiga. Em cada rodada, prioriza faixas ainda não sugeridas | Pula a faixa atual quando há alternativa. A rodada é da sessão e usa os filtros da sugestão |
| RN08 — Prática | Clica Toquei hoje | Atualiza data ISO de última prática | Sem histórico de sessões ainda |
| RN09 — Fonte | Música/artista disponíveis | Links externos com termos codificados | Não afirma que cifra existe; sem resultado agregado |
| RN10 — Favorito | URL HTTPS de domínio permitido | Guarda link para acesso direto | URL inválida rejeitada; campo vazio remove favorito |
| RN11 — Persistência | Alteração de dados | Salva no navegador local | Falha é sinalizada; biblioteca não é sincronizada |
| RN12 — Privacidade | CSV importado | Processado localmente | Ao abrir links, termos da busca são enviados ao serviço externo |
| RN-014 — Filtros (antes RN13) | Texto, grupo, domínio, playlist e cifra salva selecionados | Combina grupos e Sem grupo por OR, e os demais critérios por AND. Playlist corresponde a uma origem exata; Limpar filtros restaura a lista completa | Cifra salva significa URL favorita cadastrada, sem inferir disponibilidade; filtros não apagam dados |
| RN-013 — Disponibilidade de cifras externas | Usuário abre uma fonte para uma faixa | Com link no catálogo, abre a página da fonte. Nos demais casos, abre a busca com título e artista | Conteúdo, indexação, ordenação, acesso e abertura no app dependem de terceiros. Ausência de resultado útil é uma limitação externa quando a URL está correta. Outra fonte ou um favorito podem oferecer uma versão útil. |
| RN-015 — Exportar backup | Usuário pede backup em Biblioteca | Gera JSON v3 da biblioteca salva, incluindo catálogo, vínculos, favoritos, histórico e metadados locais | Leitura bloqueada ou inválida é sinalizada. Arquivo acima de 20 MB é recusado |
| RN-016 — Restaurar backup | Usuário escolhe backup válido e confirma a substituição | Grava toda a biblioteca do arquivo no endereço atual | Versão desconhecida, dados inválidos, IDs repetidos, alteração detectada após a seleção ou falha de gravação impedem a substituição |
| RN-018 — Grupos em importações | CSV ou salvamento no repertório via Spotify | Associações confirmadas são adicionadas preservando o progresso; grupos novos, vínculos e músicas gravados juntos | Cancelamento, falha e sessão Spotify temporária preservam os dados |
| RN-019 — Associação em massa | Usuário confirma operação com seleção e filtros ativos | Aplica apenas às músicas selecionadas no resultado filtrado, em todas as páginas | Selecionadas fora dos filtros não são alteradas |
| RN-020 — Mesclagem de catálogo | Dois backups com nomes equivalentes | Preserva grupo local e remapeia os vínculos recebidos | Um ID comum com nomes diferentes bloqueia a mesclagem para revisão |
