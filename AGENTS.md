# Instruções do repositório

## Produto
JamHub é nome provisório. Projeto web responsivo, pessoal, PT-BR, orçamento R$ 0/mês. O objetivo é escolher o que tocar usando playlists do usuário e encontrar cifras sem redigitar música/artista. Leia docs/product.md, docs/architecture.md e docs/sprint-0.md antes de mudar escopo.

## Regras técnicas
- React + TypeScript estrito + Vite + CSS. Não introduza backend, ORM, banco remoto, Redux, autenticação ou libs novas sem justificar necessidade.
- Sem scraping, iframe, proxy de cifras, cópia de letras/tablaturas ou bypass de bloqueios. Mantenha links para fontes originais. Não invente resultados ou disponibilidade de cifras.
- Não habilite API paga ou cartão por padrão. Nunca exponha chaves no cliente (inclusive VITE_*). OAuth futuro deve seguir documentação oficial e PKCE; não implemente nesta sprint.
- Dados de playlists e progresso são locais. Não faça upload, telemetria ou commit de arquivos pessoais. Preserve progresso em reimportações. Mantenha compatibilidade com dados existentes ou faça migração testada.
- UI acessível, mobile-first, sem copiar marca ou assets do Spotify. Estados vazios, erro e foco visível. Não confunda busca externa com busca integrada.
- Não crie repositório remoto, faça deploy ou commit/push sem solicitação.

## Fluxo de trabalho
1. Leia README e backlog. Inspecione o diff e arquivos existentes.
2. Execute npm install (se necessário), npm test, npm run typecheck, npm run build. Gere package-lock.json e mantenha-o no Git quando possível.
3. Corrija erros com o menor diff. Não sobrescreva trabalho do usuário. Adicione testes para regras alteradas.
4. Execute testes manuais de docs/testing.md quando houver navegador disponível. Reporte o que não puder testar.
5. Atualize README/backlog apenas com fatos verificados. Informe arquivos alterados, testes executados, limitações e próximos passos.
