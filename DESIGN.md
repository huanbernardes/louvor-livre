# Direção visual — Louvor Livre 0.2

Aplicativo de trabalho e ensaio musical: leitura clara, controles previsíveis e espaço para a música. A referência funcional é o conjunto de seis imagens fornecido pelo usuário. A interface foi refeita em CSS local para preservar o HTML autônomo e evitar dependências de rede.

A coleção, o leitor, o estúdio e as demais telas compartilham agora a direção de `church-collection.css` e `workspace-polish.css`: cabeçalhos azul escuro, cartões com bordas suaves, controles sem gradientes e hierarquia consistente nos temas claro e escuro. A partitura preserva fonte monoespaçada, espaçamento e rolagem horizontal; a linha do tempo preserva geometria, ordem e cores dos instrumentos. As mudanças atuam somente em tela e mantêm as regras de impressão.

- Fonte de interface: Inter, com fallback Segoe UI e Arial, sem carregamento externo. Cifras, régua e relógio usam fonte monoespaçada.
- Estrutura: navegação lateral em azul escuro no computador; menu expansível no celular; conteúdo em superfícies claras ou escuras conforme o tema.
- Paleta: azul de ação `#2468dc`, navegação `#111b2f`, fundo claro `#f4f6fa`, fundo escuro `#0e1522`. Cores de instrumentos ajudam a acompanhar as faixas, sem substituir nomes.
- Estúdio: superfície de alto contraste, régua única, faixa de controles fixa à esquerda e rolagem horizontal somente na linha do tempo.
- Estados: foco visível, rótulos acessíveis para os ícones, progresso real de carregamento, seleção por `aria-pressed` e abas com navegação por teclado.
- Movimento: transições curtas; `prefers-reduced-motion` desativa as animações e transições.
- Impressão: o arquivo `design.css` atua apenas na tela. A impressão de cifras e o cálculo A4 continuam no CSS e nos módulos originais.

A skill ui-ux-pro-max foi usada para pesquisar direção de interface. Foram aproveitadas as recomendações de aplicação plana, hierarquia e interação; os padrões de landing page retornados pela busca não se aplicam às telas de trabalho.
