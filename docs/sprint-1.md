# Sprint 1 — Encerramento funcional

O Product Owner aceitou o piloto em um Android físico. Sete de oito cenários foram aprovados. A ocorrência inicialmente chamada BUG-001 foi reclassificada como LIM-001 após a verificação da URL e o esclarecimento de que a pesquisa abriu, mas não apresentou cifra útil. Sprint 1 encerrada funcionalmente. As métricas de uso seguem pendentes.

| Cenário | Resultado informado pelo Product Owner |
|---|---|
| Cedo ou Tarde no Cifra Club | Aprovado |
| Cedo ou Tarde no Ultimate Guitar | Aprovado |
| Doomed no Ultimate Guitar | Aprovado |
| Doomed na busca alternativa do Cifra Club | Reprovado por falta de resultado útil |
| Encontrar e salvar cifra sem link cadastrado | Aprovado |
| Abrir cifra favorita | Aprovado |
| Sugestão aleatória | Aprovado |
| Persistência após reabertura | Aprovado |

## LIM-001 — Disponibilidade externa de Doomed

- A função de domínio retorna `https://www.google.com/search?q=site%3Acifraclub.com.br%20Doomed%20Bring%20Me%20The%20Horizon`. O parâmetro decodificado é `site:cifraclub.com.br Doomed Bring Me The Horizon`. A busca já havia aberto no navegador do Codex e o Product Owner confirmou que ela abriu no Android.
- O mecanismo externo não apresentou uma cifra útil na execução. A evidência não distingue falta de indexação ou posicionamento de ausência de publicação no Cifra Club. A construção e a codificação da URL estão corretas.
- O Ultimate Guitar continua disponível por [link direto](https://tabs.ultimate-guitar.com/tab/bring-me-the-horizon/doomed-chords-1766049), aprovado no piloto. Foi adicionado um teste de regressão para a busca e o destino direto. O código de produção foi preservado nesta consolidação.

## Roteiro curto de medição no Android

1. Comece na tela inicial do JamHub com a biblioteca já carregada. Inicie o cronômetro ao decidir procurar uma faixa e anote o tempo ao selecioná-la.
2. Continue o mesmo cronômetro até conseguir ver uma cifra utilizável. Conte os toques desde o começo e registre separadamente os toques até selecionar a música. Se não encontrar uma cifra, anote onde parou e o tempo até desistir.
3. Repita com um link direto, uma faixa que exija busca e uma cifra favorita. Anote se foi preciso redigitar título ou artista, a fonte de chegada, se abriu no navegador ou app e qualquer problema.

| Percurso | Tempo até a música | Tempo até cifra útil | Toques até música / total | Fonte efetiva | Redigitação | Problemas |
|---|---|---|---|---|---|---|
| Atalho direto | Pendente | Pendente | Pendente | A registrar | A registrar | A registrar |
| Busca alternativa | Pendente | Pendente | Pendente | A registrar | A registrar | A registrar |
| Minha cifra | Pendente | Pendente | Pendente | A registrar | A registrar | A registrar |

O piloto funcional registra os oito resultados acima. A abertura no app nativo e os valores de tempo e toques não foram informados. As medições automatizadas da Sprint 0 ficam como evidência separada.

## Relatório de andamento

- **Sprint 0 encerrada.** CSV real e demo, deduplicação, progresso local, busca, recomendações, responsividade e favoritos validados. [Resultados técnicos](testing.md)
- **Sprint 1 encerrada funcionalmente.** Cinco atalhos em quatro faixas, busca alternativa por fonte, sete aprovações no Android e uma limitação externa registrada.
- **Próxima etapa planejada.** Backup e restauração antes de migrar para um endereço estável. [Plano da Sprint 2](sprint-2-plan.md)
