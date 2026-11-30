# Sprint 2 — Plano de backup e hospedagem

Objetivo: levar o repertório atual a um endereço que abra no celular mesmo com o computador desligado. A implementação da Sprint 2 ainda não começou.

1. **S2-01 — Exportar backup local.** Definir um JSON versionado com as músicas, origens, grupos, domínio, última prática e favorito. Baixar o arquivo no navegador em que a biblioteca já existe.
2. **S2-02 — Restaurar com segurança.** Ler o arquivo no próprio navegador, validar dados e versão antes de gravar, mostrar o total e confirmar antes de substituir uma biblioteca existente. Cobrir arquivos inválidos, versões não suportadas e falhas de armazenamento. O aceite é restaurar o repertório em outra origem sem perder progresso ou favoritos.
3. **S2-03 — Hospedar o build estático.** Preferir Cloudflare Pages Free com subdomínio estável `pages.dev`, saída `dist/` e nenhuma função de servidor. GitHub Pages é alternativa se o repositório permanecer público e a base do Vite for ajustada para o caminho do projeto. Publicação depende de autorização. [Limites do Cloudflare Pages](https://developers.cloudflare.com/pages/platform/limits/) · [GitHub Pages](https://docs.github.com/en/pages/getting-started-with-github-pages)
4. **S2-04 — Validar a migração.** Exportar no endereço e no navegador antigos enquanto ainda estiverem acessíveis. Abrir o endereço estável no celular, restaurar o arquivo local, comparar totais e conferir favoritos, grupos, progresso e prática após reabrir. Guardar a cópia até conferir a recuperação.

O build atual é estático e pode ser hospedado antes do backup para um piloto com dados descartáveis. Para **migrar o repertório real**, a recomendação é entregar exportação e restauração primeiro. O navegador separa o `localStorage` por protocolo, host e porta. Assim, localhost, IP da rede, URL de preview e domínio hospedado terão bibliotecas distintas, inclusive no mesmo aparelho. O CSV original permite reimportar faixas e deixa de fora favoritos e progresso. [Documentação de localStorage](https://developer.mozilla.org/en-US/docs/Web/API/Window/localStorage)

Somente os arquivos do build limpo irão para o host. O backup circula como arquivo pessoal e é lido localmente. A hospedagem torna o app acessível pela internet, enquanto cada navegador mantém seu próprio repertório.
