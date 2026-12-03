# Design System do JamHub

O [Design System no Figma](https://www.figma.com/design/jqTu9zeKz2t7lObo1eyLLi?node-id=1-864) é a referência visual oficial. O arquivo [tokens.css](../src/tokens.css) centraliza a paleta, o espaçamento, a tipografia e os estados compartilhados. O CSS usa nomes semânticos, como `--surface-elevated` para `color/card` e `--text-secondary` para `color/muted` no modo escuro do Figma. As regras de negócio vêm do aplicativo.

| Tokens CSS | Valores | Uso |
|---|---|---|
| `--background`, `--surface`, `--surface-elevated`, `--surface-hover` | `#121212`, `#181818`, `#252525`, `#303030` | Fundo, cards, controles e hover |
| `--primary`, `--primary-hover`, `--on-primary` | `#1ED760`, `#2EE773`, `#121212` | Ação principal e seu texto |
| `--text-primary`, `--text-secondary` | `#FFFFFF`, `#A7A7A7` | Títulos, metadados e informação auxiliar |
| `--border` | `#333333` | Divisórias e limites de superfícies |
| `--category-green`, `--category-blue`, `--category-purple`, `--category-amber` | `#193B2A`, `#203944`, `#32243D`, `#3B3121` | Tocar agora, Descobrir, Modo roda e Revisar |
| `--category-blue-text`, `--category-purple-text`, `--category-amber-text` | `#91C8ED`, `#C8A0E8`, `#EBC27A` | Acentos das categorias sobre fundo escuro |
| `--source-orange`, `--source-yellow`, `--heat-low`, `--heat-high` | `#F38C34`, `#E0B64A`, `#164A2D`, `#21894A` | Acentos de fontes e escala de atividade |
| `--radius-sm`, `--radius-md`, `--radius-lg`, `--radius-xl`, `--radius-pill` | `6px`, `8px`, `12px`, `16px`, `999px` | Ícones, controles, cards e chips |

- **Tipografia.** Use `Inter, system-ui, -apple-system, BlinkMacSystemFont, "Segoe UI", sans-serif`. O subconjunto latino da Inter é servido pelo próprio JamHub. Título principal 24–32 px/700, seção 18–22 px/600–700, faixa 14–16 px/600, metadados 12–14 px e botões 14–16 px/600. [Licença SIL OFL](../public/fonts/Inter-OFL.txt)
- **Espaçamento e toque.** Use passos de 4, 8, 12, 16, 24, 32 e 48 px. Reserve pelo menos 44 px para alvos de toque principais e espaço para a área segura da navegação inferior.
- **Componentes.** Aproveite o shell, a navegação, a linha de faixa, os filtros, os atalhos de cifra e os formulários existentes. Extraia um componente quando houver uso real compartilhado. Use botão para ação e link para navegação.
- **Ícones.** Os SVGs do Início ficam em [src/assets/ui](../src/assets/ui) e vêm dos nós do Figma. Reutilize os ícones disponíveis nas telas seguintes. Marque ícones decorativos como ocultos e dê nome acessível aos controles que só contêm ícone.
- **Estados.** Inclua foco visível, hover, ativo, alterando, desabilitado, vazio, sucesso e erro conforme a interação. Mensagens devem explicar o que ocorreu junto da ação, usar `aria-live` quando apropriado e independer da cor para comunicar o estado.
- **Contraste e teclado.** Confira contraste nos estados reais, mantenha a ordem de foco e garanta que o indicador de foco esteja visível sobre superfícies e categorias. A borda decorativa pode ser discreta. Quando um controle depender do contorno para ser reconhecido, use um limite com contraste suficiente.
- **Layout e CSS.** Comece pela coluna única. Use superfícies para separar blocos, deixe títulos longos quebrarem e permita duas colunas somente com espaço suficiente. Preserve a sidebar quando couber. Verifique 320 e 390 px e desktop com teclado e zoom. Reutilize classes e variáveis antes de adicionar regras específicas, sem duplicar estados.
