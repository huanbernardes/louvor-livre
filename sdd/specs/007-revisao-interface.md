# 007: Interface consistente e responsiva
status: rascunho

## Objetivo
Deixar o site bonito, padronizado e bom de usar no celular, sem mudar funções.

## Usuários
Músicos no celular e no tablet (ensaio e palco) e o líder no computador.

## Comportamento
- Um único conjunto de variáveis: cores, espaçamentos, fontes, raios e sombras.
- Três tipos de botão (principal, secundário, perigo), com a mesma altura.
  Área de toque de pelo menos 44 px.
- Larguras de referência: 360, 390, 768, 1024 e 1440 px.
- Sem rolagem horizontal na página. Cifra longa não pode desalinhar os acordes.
- Barra inferior sem cobrir conteúdo.
- Modo palco escuro legível.

## Método
1. Inventário: telas, tipos de botão, cores e regras de CSS repetidas
   (hoje: 21 arquivos .css, cerca de 2181 linhas, 127 `!important`).
2. Proposta de padrão com exemplo de uma tela. Esperar aprovação.
3. Aplicar uma tela por vez: Início, Biblioteca, Leitor de cifra, Repertórios,
   Conta, Administração.

## Fora de escopo
Funções novas, troca de framework, mudança de dados.

## Critérios de aceite
- [ ] Cada tela conferida nas cinco larguras, com captura antes e depois
- [ ] Botões de mesmo tipo com mesma altura e estilo
- [ ] Nenhuma rolagem horizontal em 360 px
- [ ] Impressão/PDF e modo palco continuam funcionando
- [ ] `npm test` sem falhas
