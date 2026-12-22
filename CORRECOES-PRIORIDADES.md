# Correções P0–P2

Escopo aprovado: P0–P2 da lista de 21/12/2026, mais busca ao adicionar e editar músicas em repertórios. P3 adiado.

- P0: consulta pública; escrita compartilhada exige sessão do líder responsável. API recusa visitantes, integrantes e líderes de outra banda. A leitura não altera histórico.
- P0: tom/capo do leitor são preferências locais, inclusive para o responsável. Alterações compartilhadas exigem salvar no editor. Pendências antigas sem autoria ficam guardadas e bloqueadas até revisão explícita.
- P0: tom soante, forma exibida e capo aparecem separados. Uma forma Bb com capo 3 soa Db (equivalente a C#). Ao editar, o resumo mostra a afinação que será aberta. Cadastros existentes são preservados.
- P1: favoritas locais acessíveis pelo filtro e pela tela Favoritos; estados vazios orientam o próximo passo. Início continua distinto de Louvores.
- P1: duplicatas por título/artista normalizados são recusadas antes de gravar, com opção de abrir a existente e preparar a cifra para mesclagem explícita. Nenhuma duplicata antiga é removida automaticamente; versões não editadas, áudios e anotações são preservados.
- P2: espaço inferior acompanha as barras fixas; leitura larga em desktop; rótulos curtos em todas as ferramentas, distinguindo Ouvir e Rolar.
- P2: listas compartilhadas em cache por 30 segundos, cópias isoladas por consumidor, invalidação após sincronização, skeleton e indicação ao abrir editor.
- P2: ordenação por título, recentes e tom; busca também na letra; renderização em blocos de 40 no catálogo e na biblioteca.
- Repertórios: busca por título/artista, tolerante a acentos e caixa, nos dois formulários. Seleção, versão e ordem permanecem disponíveis; sem resultados, não se pode adicionar uma seleção inválida.

Validação: suíte automatizada completa; navegador isolado com 1.000 músicas descartáveis; pesquisa por artista, título sem acentos e letra; seleção e ordem de repertório; favoritas; tom/forma/capo ao reabrir; última linha acima da navegação em 393 e 1440 px. Dados reais não foram alterados pelos testes.

Teste físico de pinça no iPhone/iPad e áudio no palco continuam dependentes do aparelho. As funções P3 não foram incluídas.
