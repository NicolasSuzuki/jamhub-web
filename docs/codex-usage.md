# Medição operacional local do Codex

## Baseline preservada da auditoria

Período registrado: 30/11/2026–21/12/2026. 38 sessões com contadores. Entrada 774.541.914; cache de entrada 755.146.404; entrada fora do cache 19.395.510; saída 1.233.783; raciocínio 306.036; total 775.775.697. Cache 97,50% da entrada; cinco maiores sessões 89,72% do total; mediana 338.895,5 tokens.

Marco da metodologia nova: 21/12/2026, aprovação e consolidação operacional. As próximas entregas usam modos adaptativos e métricas incrementais. A baseline acima permanece histórica; não execute sprints antigas apenas para gerar métricas.

### Diagnóstico complementar

| Sessão (ID inicial) | Finalidade | Modelo | Total | Turnos | Duração acumulada de turnos (min, aprox.) | Chamadas / marcadores de delegação |
|---|---|---|---:|---:|---:|---:|
| 01a22ae1 | Validar e concluir Sprint 0 | gpt-6.1-sol, gpt-6.2-sol | 281.028.533 | 110 | 280 | 1022 / 9 |
| 01a236d5 | GP JamHub | gpt-6.2-sol | 178.741.346 | 36 | 162 | 643 / 1 |
| 01a23735 | Desenvolvimento JamHub | gpt-6.2-sol | 117.159.339 | 20 | 128 | 506 / 0 |
| 01a28438 | GP Workshop B3 | gpt-6.2-sol | 84.620.532 | 59 | 142 | 898 / 59 |
| 01a236d3 | Design JamHub | gpt-6.2-sol | 34.450.894 | 18 | 44 | 133 / 0 |

Os máximos de entrada por chamada ficaram entre 392.225 e 450.597 tokens; marcadores de compactação ocorreram em três sessões. A Sprint 0 registrou 68, 66 e 77 chamadas contendo os comandos test, typecheck e build, respectivamente; Desenvolvimento, 29, 29 e 35. Isso confirma repetição de chamadas e contexto volumoso. A necessidade de cada validação depende da versão e objetivo; os registros agregados não provam desperdício individual.

### Estruturas do workshop

O worktree `workshop/b3` (HEAD observado `1c119e0`) contém seis skills em `.agents/skills`: planejamento, implementação, investigação de bugs, QA, revisão e análise de performance; cinco configurações em `.codex/agents`: GP, desenvolvimento, QA, revisão e infraestrutura. O checkout principal usa AGENTS.md e chats especializados, sem essas pastas locais. Foram reaproveitados os princípios de entradas, procedimento e entregáveis no índice operacional. As configurações do workshop contêm restrições de uma fase específica e ficam no ambiente isolado.

## Executar localmente

```powershell
python scripts/codex-usage.py --project .
python scripts/codex-usage.py --project . --top 0 --titles
```

Python padrão; JSON na saída padrão. Títulos opcionais podem conter informação pessoal; mantenha-os locais. Use --codex-dir para indicar outra pasta de registros. O filtro compara o cwd ao caminho do projeto ou seus subdiretórios. Execute com o caminho do worktree separadamente para comparar ambientes.

## Medir uma entrega sem repetir o histórico

No início da entrega, crie um snapshot acumulado completo em pasta ignorada pelo Git. Ao final, subtraia esse snapshot. Use `--session` repetidamente para selecionar os IDs das sessões participantes quando houver atividade concorrente.

```powershell
New-Item -ItemType Directory -Force .codex-attachments/metrics | Out-Null
python scripts/codex-usage.py --project . --top 0 > .codex-attachments/metrics/inicio.json
python scripts/codex-usage.py --project . --since .codex-attachments/metrics/inicio.json --top 0
```

O relatório acumulado representa os maiores contadores desde o começo de cada sessão. O relatório incremental representa a diferença entre snapshots, por ID, e inclui sessões novas iniciadas após o primeiro snapshot. Uma sessão retomada contribui apenas com seu delta. Sessões sem contador inicial comparável, reinícios e perdas de logs são sinalizados em `issues` e excluídos do subtotal incremental. Contadores novos em arquivos retomados são conferidos contra os arquivos anteriores; reinícios indistinguíveis de continuidade podem deixar a medição parcial. Não some linhas filhas novamente ao total e inclua seus IDs quando selecionar uma entrega. A métrica por entrega é uma aproximação temporal: a coleta pode incluir parte dos turnos de medição ou ainda não refletir a última resposta.

Registre no checkpoint, quando disponível, modo, IDs das sessões, intervalo, tokens de entrada/cache/fora do cache/saída/raciocínio, chamadas, delegações, duração e limitações. Se o snapshot inicial estiver ausente, reporte a indisponibilidade do delta em vez de usar o acumulado como consumo da tarefa. A reutilização automatizada de evidências de testes continua pendente.

## Metodologia e limites

- Lê JSONL sequencialmente, selecionando eventos de metadados, contexto, consumo, chamadas e turnos. Não exporta argumentos nem mensagens completas.
- Agrupa por ID de sessão e usa o snapshot de maior contador acumulado total. Sessões retomadas podem aparecer em mais de um arquivo; contadores repetidos não são somados. Quedas de contador são sinalizadas. Segmentos realmente independentes com o mesmo ID podem ficar subcontados; o consumo registrado não equivale a faturamento.
- Sessões filhas com cwd correspondente aparecem como linhas distintas. Quando informado, registra ID do pai e papel. Atribuição a chats criados separadamente pode ser incompleta; não some subtotais hierárquicos ao total geral. Sessões sem uso não entram no total.
- Cache integra entrada; entrada fora do cache = entrada menos cache. Raciocínio integra saída quando assim contabilizado no registro. Usa total informado pelo evento; cache de escrita zero indica o contador registrado. Logs podem estar parciais, atualizados durante a leitura ou ter campos ausentes.
- Chamadas, delegações e validações são marcadores de invocações deduplicados por ID quando disponível. Comandos agrupados, menções em argumentos e invocações encapsuladas podem alterar a contagem. Não equivalem necessariamente a execuções concluídas ou redundantes. Duração é soma dos turnos com duração disponível, não tempo corrido. Pico de entrada é o maior last_token_usage observado, não o tamanho de uma mensagem.

## Comparação

Escolha tarefas equivalentes, mesma base, modelo/nível de raciocínio, dados e critérios de aceite. Use sessões novas identificáveis e registre IDs e intervalo. Compare entrada total e fora do cache, cache, saída, raciocínio, chamadas, delegações, turnos, duração disponível, correções e critérios atendidos. Use deltas entre contadores quando retomar sessões, com ressalva de reinícios. A baseline histórica representa operação acumulada; não é experimento controlado. Meça antes de estimar economia.
