# Sprint 8 — Recomendações por artistas semelhantes

Planejamento. Recomendar artistas e faixas com explicação simples, preferências declaradas e fontes autorizadas. Separar sugestões de descoberta daquelas que já fazem parte do repertório.

- Avaliar Last.fm e MusicBrainz quanto a adequação da API, dados disponíveis, atribuição, credenciais, limites, custos e política antes de escolher. MusicBrainz deve demonstrar que fornece relações úteis para o caso, além de metadados. Não contar com Related Artists do Spotify em Development Mode. [Restrições anunciadas pelo Spotify](https://developer.spotify.com/blog/2024-11-27-changes-to-the-web-api)
- Organizar a tela **Descubra novos sons** em fileiras com contexto, como **Porque você gosta de Fresno** e **Para sua roda de clássicos**. Usar capas somente quando autorizadas. Só mostrar dificuldade ou afinação documentada.
- Usar o [perfil inicial e grupos](product.md#persona-inicial) para montar uma amostra com MPB e rock nacional, emo nacional e rock alternativo, rock e pop internacional. Priorizar teste de relevância com o usuário e revisar permissões de cada fonte antes de combinar dados.

Aceite proposto. Identificar a origem e explicar o motivo de cada sugestão, validar relevância no repertório real e manter custo adicional zero.
