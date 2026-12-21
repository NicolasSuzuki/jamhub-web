# Operação do Codex no JamHub

O [AGENTS.md](../AGENTS.md) define as regras obrigatórias. Comece pelo pedido, estado do Git, seção relevante do README e backlog vigente. Leia os trechos abaixo conforme a necessidade. O histórico de testes e sprints serve como evidência consultável.

## Índice de contexto

| Tarefa | Fontes |
|---|---|
| Produto e escopo | [Produto](product.md), [roadmap](roadmap.md), [regras](business-rules.md), sprint pertinente. Antes de mudar escopo leia também [arquitetura](architecture.md) e [Sprint 0](sprint-0.md). |
| Desenvolvimento e bug | Diff, código, testes afetados, arquitetura e regra aplicável. [Testes](testing.md) pela seção do fluxo. |
| Interface | [Design System](design-system.md), [diretrizes](ui-guidelines.md), nós Figma oficiais da entrega; [revisão UX](ux-review.md) quando pertinente. |
| Importação, dados, Spotify | Código de domínio, armazenamento, backup e testes; [Sprint 2](sprint-2-plan.md), [Sprint 5](sprint-5.md) ou [Sprint 8](sprint-8.md), conforme integração. |
| Cifras, prática, roda | [Sprint 6](sprint-6.md), [Sprint 7](sprint-7.md) ou [Sprint 3](sprint-3.md), conforme fluxo. |
| QA e revisão | Critérios, diff/build identificado, resultados do desenvolvedor e seção pertinente de testing.md. |
| Infraestrutura | [Deploy](deploy.md), workflow, package.json, [PWA](pwa.md) quando aplicável. |
| Operação e tokens | Este índice e [medição](codex-usage.md). |

Fontes de verdade: AGENTS.md para limites; produto e regras aprovadas para intenção; roadmap para prioridades e status; sprint/PBI aprovada para aceite; código para comportamento real; Design System e nós oficiais para visual; testing.md e registros da entrega para evidências. Registre conflitos e consulte o responsável quando necessário. Abra primeiro os índices e seções relevantes; amplie a leitura quando houver lacunas. O histórico é consultado por referência, sem replicá-lo no checkpoint.

## Modos adaptativos

| Modo | Seleção | Execução |
|---|---|---|
| ECO | Leitura, correção localizada ou tarefa reversível de baixo risco | Agente único, contexto mínimo e validação pertinente. |
| STANDARD | Mudança moderada, dependências delimitadas ou revisão funcional | Especialistas necessários e validações proporcionais ao impacto. |
| DEEP | Dados, migrações, integrações críticas, segurança, múltiplas dependências ou risco relevante | Plano detalhado, especialistas, QA independente e revisão técnica conforme riscos. |

O responsável seleciona o modo por complexidade, impacto, risco e dependências. Cada agente existente pode aplicar essa seleção ao receber uma tarefa, independentemente do papel. Amplie se surgir risco novo e registre a decisão no checkpoint. As verificações obrigatórias do AGENTS.md permanecem em todos os modos de mudança de produto. Acione o GP quando houver planejamento ou coordenação necessária. Use agentes e skills quando contribuírem para o objetivo e houver autorização no ambiente.

## Handoff

| Papel | Entrega |
|---|---|
| GP | Objetivo, prioridade, dependências, critérios de aceite e decisões pendentes. |
| Ideias | Hipóteses de produto com teste de valor. |
| Design | Referências, hierarquia e critérios visuais. |
| Revisão crítica | Achados de experiência com evidência e impacto. |
| Desenvolvimento | Implementação, diff, validações e limitações. |
| QA | Aceite funcional independente, cenário, ambiente, evidência e falhas. |
| Revisão técnica | Parecer independente do diff, defeitos, riscos e correções. |

Encaminhe **ID/objetivo; escopo; referências/arquivos; revisão e estado local; critérios de aceite; resultados/evidências; pendências e responsável.** O destinatário consulta a fonte para detalhes. Evite delegações recursivas, reprodução integral de relatórios e consultas sem mudança relevante. Em chats, use espera que retorne quando concluir ou precisar de atenção, com cursor se disponível. Coordene edições nos mesmos arquivos. QA e revisão técnica mantêm independência.

## Continuidade e checkpoint

Recomende renovar a sessão ao concluir a entrega, mudar significativamente de escopo ou perceber compactações repetidas, leitura redundante ou perda de referência. O usuário decide se encerra a antiga. Guarde o checkpoint no chat ou na seção existente da entrega quando houver necessidade de retomada.

```text
Objetivo / PBI:
Modo e decisão atual:
Versão, branch/worktree, alterações locais relevantes:
Referências e critérios de aceite:
Entregue / evidências (links ou caminhos):
Pendências, bloqueios e próximo passo:
Métricas incrementais disponíveis / referência ao snapshot:
```

Na retomada, confirme Git e critérios, leia o checkpoint e abra apenas as fontes pertinentes. Proponha melhorias relevantes de contexto, instruções, skills, padrões reutilizáveis ou validações de forma objetiva e amigável. Mudanças permanentes exigem aprovação humana.

## Reutilização de evidências — proposta futura

Antes de reaproveitar evidência, conferir revisão, diff local, dependências/lockfile, configuração/ambiente, comando, objetivo e resultado. Reexecutar se fator relevante mudar, a evidência não puder ser verificada ou a independência do QA exigir novo ensaio. Esta proposta aguarda aprovação. A automação e as validações existentes seguem o fluxo atual.
