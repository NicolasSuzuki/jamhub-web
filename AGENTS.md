# JamHub
Use jamhub-ui para interfaces e jamhub-dados para importação, persistência e progresso.
React, TypeScript estrito, Vite e CSS puro. Sem novas libs, APIs pagas ou segredos no cliente. Dados do usuário só em localStorage. Preserve progresso nas reimportações.
Único backend permitido: MusicBrainz via Cloudflare Pages Function autenticada e Durable Object privado único. Só consultas independentes. Respeite Retry-After e 1,1 s entre requisições ao provedor.
Cifras só por links externos seguros ao Cifra Club ou Ultimate Guitar. Sem scraping, iframe ou proxy.
Leia só arquivos relevantes. Nunca leia README.md ou package-lock.json. docs/, Figma, navegador e screenshots só a pedido explícito. Diff e resposta curtos.
Valide só com npm run typecheck e node --experimental-strip-types --test tests/<arquivo>.test.ts para os testes afetados. Build (npm run build), suíte completa (npm test), commit, push e deploy só a pedido explícito.
