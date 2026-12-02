# Sprint 2 — Plano de backup e hospedagem

Objetivo: levar o repertório atual a um endereço que abra no celular mesmo com o computador desligado. Exportação, restauração e hospedagem estão disponíveis. O usuário confirmou que executou a exportação e a importação do backup.

1. **S2-01 — Exportar backup local. Validada.** O JSON v1 inclui músicas, origens, grupos, domínio, última prática e favorito. Download real conferido no navegador do Codex.
2. **S2-02 — Restaurar com segurança. Validada em origens locais.** Validação integral do JSON, prévia dos totais e confirmação antes de substituir. A restauração preservou o conteúdo em outro endereço e após recarga. [Resultados](testing.md#backup-e-restauração--sprint-2).
3. **S2-03 — Hospedar o build estático. Concluída.** Projeto `jamhub-web` publicado via Direct Upload no Cloudflare Pages. O ZIP continha apenas o HTML, o CSS e o JavaScript de `dist/`. O acesso público por HTTPS e a restauração de um backup de teste foram verificados no navegador do Codex. Esse projeto recebe atualizações por envio direto de um novo build. [JamHub publicado](https://jamhub-web.pages.dev/) · [Direct Upload](https://developers.cloudflare.com/pages/get-started/direct-upload/)
4. **S2-04 — Validar a migração. Transferência confirmada pelo usuário.** O usuário informou que realizou a exportação e a restauração conforme o roteiro. A checagem individual de totais, favoritos e progresso no repertório real após reabrir não foi relatada. No ensaio em produção, o backup sintético preservou favorito, grupo e domínio após recarga.

O build atual é estático e pode ser hospedado antes do backup para um piloto com dados descartáveis. Para **migrar o repertório real**, a recomendação é entregar exportação e restauração primeiro. O navegador separa o `localStorage` por protocolo, host e porta. Assim, localhost, IP da rede, URL de preview e domínio hospedado terão bibliotecas distintas, inclusive no mesmo aparelho. O CSV original permite reimportar faixas e deixa de fora favoritos e progresso. [Documentação de localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)

Somente os arquivos do build limpo irão para o host. O backup circula como arquivo pessoal e é lido localmente. A hospedagem torna o app acessível pela internet, enquanto cada navegador mantém seu próprio repertório.

A [revisão de design e uso](ux-review.md) registra os três ajustes feitos e validados em prévia local. A versão pública ainda usa o build anterior.

## Mesclagem entre aparelhos

**Biblioteca → Importar e fazer backup → Escolher backup → Mesclar backup** combina a biblioteca atual com o arquivo JSON v1. Reúne grupos e playlists, mantém a prática mais recente e o domínio mais avançado, e pede escolha quando há duas cifras favoritas diferentes. Ausência de faixa ou de favorita em um aparelho não propaga remoção. A opção de substituir o repertório permanece disponível. Se a biblioteca mudar durante a revisão, é preciso selecionar o arquivo novamente.

No navegador do Codex, dois backups sintéticos resultaram em duas músicas únicas. A confirmação ficou desabilitada até resolver a cifra favorita. A cifra escolhida e o domínio mais avançado permaneceram após recarregar. Cancelar e mesclar o mesmo arquivo novamente mantiveram o total. A prévia a 320 px não teve rolagem horizontal. Mudança validada localmente.

## Recuperação de biblioteca local corrompida

A prévia identifica o nome do backup validado e os totais. Quando o JamHub consegue ler o valor bruto de uma biblioteca corrompida, oferece **Preservar original e restaurar** para substituir por um backup v1 ou v2. Antes de gravar, guarda e verifica o valor bruto em uma chave separada e volta a conferir o original. As cópias ficam em **Backup do repertório → Cópias dos dados originais**. O JSON baixado guarda a string exata no campo `dadosOriginais`, preservando inclusive caracteres inválidos para um backup normal.

Cancelamento, alteração do valor desde a prévia e falha na cópia impedem a substituição. Se a gravação final falhar, o original e a cópia já conferida ficam disponíveis. Se o navegador bloquear a leitura, permita armazenar dados do site e recarregue antes de restaurar. A recuperação e o download foram verificados em um perfil descartável do Chrome. [Roteiro de aceite](testing.md#aceite-no-chrome-android-e-no-pwa-instalado)
