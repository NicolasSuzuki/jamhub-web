# Instruções do repositório

## Produto
JamHub é nome provisório. Projeto web responsivo, pessoal, PT-BR, orçamento R$ 0/mês. O objetivo é escolher o que tocar usando playlists do usuário e encontrar cifras sem redigitar música/artista. Leia docs/product.md, docs/architecture.md e docs/sprint-0.md antes de mudar escopo.

## Regras técnicas
- React + TypeScript estrito + Vite + CSS. Não introduza backend, ORM, banco remoto, Redux, autenticação ou libs novas sem justificar necessidade.
- Sem scraping, iframe, proxy de cifras, cópia de letras/tablaturas ou bypass de bloqueios. Mantenha links para fontes originais. Não invente resultados ou disponibilidade de cifras.
- Não habilite API paga, cobrança por consumo ou cartão. Nunca exponha segredos no cliente (inclusive VITE_*). Para a Sprint 5, siga [a prova de conceito e os critérios de avanço](docs/sprint-5.md) antes de implementar OAuth Authorization Code com PKCE no app.
- Dados de playlists e progresso são locais. Não faça upload, telemetria ou commit de arquivos pessoais. Preserve progresso em reimportações. Mantenha compatibilidade com dados existentes ou faça migração testada.
- UI acessível, mobile-first, sem copiar marca ou assets do Spotify. Estados vazios, erro e foco visível. Não confunda busca externa com busca integrada.
- Siga o [Design System](docs/design-system.md) e as [diretrizes de interface](docs/ui-guidelines.md) em telas novas e mudanças pontuais. Consulte o [roadmap](docs/roadmap.md) antes de antecipar funcionalidades.
- Use o [Figma oficial do JamHub](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi) como referência visual e o código existente como fonte das regras de negócio. Trabalhe uma sprint ou entrega visual por vez. Antes de concluí-la, compare com os nós da entrega, execute os testes e apresente capturas desktop e mobile.
- Não crie repositório remoto, faça deploy ou commit/push sem solicitação.

## Fluxo de trabalho
1. Consulte o [índice operacional](docs/codex-start.md), escolha ECO, STANDARD ou DEEP e leia as seções pertinentes do README e backlog. Inspecione o diff e carregue contexto progressivamente.
2. Em mudanças de produto, execute npm install (se necessário), npm test, npm run typecheck e npm run build. Gere package-lock.json e mantenha-o no Git quando possível. Em mudanças exclusivamente operacionais/documentais, valide os artefatos alterados.
3. Corrija erros com o menor diff. Preserve trabalho do usuário. Adicione testes para regras alteradas.
4. Execute testes manuais pertinentes de docs/testing.md quando houver navegador disponível. Reporte limitações. Preserve a independência do QA e da revisão técnica quando acionados.
5. Atualize README/backlog apenas com fatos verificados. Informe arquivos alterados, testes executados, limitações e próximos passos. Use checkpoint compacto e registre métricas incrementais por entrega quando disponíveis, conforme [medição](docs/codex-usage.md). Proponha melhorias permanentes de instruções para aprovação humana.
