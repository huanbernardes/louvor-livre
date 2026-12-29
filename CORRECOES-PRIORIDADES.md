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

## Ajustes dos prints de 22/12

Player de repertório reduzido a uma faixa de 64 px (antes ~202 px em 393 px), com tocar/pausar, anterior/próxima, tempo, progresso, mixagem e recolher/reabrir. Conferência de materiais recolhida por padrão e linhas de música mais simples.

Alças com seis pontos para arrastar a ordem, com alternativa de teclado pelas setas, em repertórios, no editor compartilhado e em setlists locais. As ocorrências repetidas mantêm IDs, tom e anotações.

Adicionar música oferece pesquisa por título/artista e botões por resultado consultando o acervo existente, nos repertórios e nas pastas pessoais. O botão também aparece na consulta pública e solicita a conta responsável para modificar um repertório compartilhado.

Validação: 266 testes; testes de navegador com dados descartáveis para adicionar e salvar, buscar sem acentos/por artista, reordenar por arraste e teclado, reabrir a ordem e recolher o player. Layout conferido em 320, 393 e 1440 px; a última linha da cifra permanece acima do player.


## Navegação, busca, conta e cópias de cifras

Barra aprovada com seis destinos: Início, Setlists, Buscar, Repertórios, Multitracks e Conta. Buscar recebe destaque; Louvores permanece como endereço antigo que abre a busca. Preferências continuam acessíveis pela Conta/menu. Painel de conferência de materiais removido.

Busca por título, artista e letra no acervo, com histórico público de músicas abertas pela busca. Não inclui identificação de quem pesquisou. Conta permite login comum, login de administrador, cadastro com confirmação por e-mail e recuperação. O administrador é o responsável já cadastrado; cadastro público não promove ninguém.

Cifras salvas em setlists passam a ter cópias independentes. Ao editar, escolha as pastas que receberão a alteração. Cópias antigas sem snapshot são preservadas antes de uma edição do acervo neste navegador, ou materializadas quando abertas. Edições passadas que não tenham sido copiadas não podem ser reconstruídas retroativamente. Exportação/importação conserva os snapshots.

Validação: 270 testes; duas sessões isoladas confirmaram histórico compartilhado; conta comum sem permissão de administração e conta responsável com liderança preservada; duas pastas com edição aplicada só à selecionada e fonte inalterada. SDK Supabase testado no projeto real usando usuário temporário, removido ao final; migração por senha atual, confirmação de conta e recuperação de senha verificadas sem envio de e-mail de teste. Layout conferido em 320/393/1024 px. Configuração de URLs concluída pelo responsável e verificada no provedor.


## Setlists da conta em vários aparelhos

Setlists autenticadas agora são salvas no Supabase, com pastas/subpastas, ordem e cópias das cifras. O navegador importa suas pastas anteriores para a conta preservando os registros originais. Cache e rascunhos ficam separados por usuário; visitantes continuam podendo guardar pastas locais e transferi-las ao entrar.

A conta comum e o administrador têm o mesmo direito às próprias pastas. Outra conta não consegue ler ou modificar essas setlists. Edições concorrentes geram aviso e podem ser guardadas em uma nova pasta; nenhuma versão é silenciosamente substituída. Alterações offline retomam ao reconectar, inclusive após restauração de sessão offline.

Validação: 278 testes. Sincronização entre duas sessões isoladas do navegador, edição de cifra no tablet recebida no celular, migração de pasta local com hidratação da cifra, tratamento de IDs em conflito e preservação da hierarquia; reconexão, resposta perdida, alteração durante envio e troca de conta. Supabase real confirmou persistência entre duas sessões da mesma conta e negou acesso a outra conta. Dados temporários removidos ao final.

## Repertórios pessoais, categorias, páginas e barra inferior (23–24/12)

Navegação e busca de repertórios unificadas; busca de cifras e subpastas nos repertórios pessoais, com renomear/mover pastas, navegar nas cifras na ordem salva e mover músicas entre pastas da conta mantendo cifra e tom, inclusive com fila offline. A busca de músicas ganhou ações de adicionar ao repertório/setlist e favoritar.

Categorias de música (Louvor, Adoração ou sem categoria) editáveis no editor, com agrupamento na busca. Páginas personalizadas do site (rascunho/publicada) e barra inferior configurável pelo administrador, com ordem, nomes e ícones personalizados; escrita restrita à conta responsável no servidor, com controle de revisão. O menu Mais preserva o acesso a Início e Conta quando eles saem da barra.

## Categorização em lote (28/12)

Administração → Categorizar músicas (`#admin/categorias`): lista o acervo com busca por título/artista e filtro por categoria (abre em Sem categoria), seleção individual ou de todas as visíveis e aplicação de Louvor, Adoração ou remoção de categoria em uma única operação no servidor. Somente a conta responsável acessa; cada música alterada guarda uma cópia no histórico de recuperação antes da mudança, e músicas já na categoria escolhida não são reescritas.

Validação: 293 testes automatizados, incluindo permissão de visitante/membro/outra banda, validações de entrada, contagens, histórico de recuperação e aplicação sem alteração.

## Páginas completas, recuperação e pedal (28/12)

Páginas ganharam formatação segura (títulos, negrito, itálico, listas e links https, sem HTML cru), cópia offline no aparelho e entradas de Páginas e Administração no menu lateral do desktop. Excluir página move para a lixeira do painel, com restauração como rascunho ou apagar definitivo. A barra inferior guarda as últimas configurações e pode desfazer a última alteração. Administração exporta/importa JSON com páginas, lixeira e barra. Pedal Bluetooth (PageUp/PageDown e setas) rola a cifra na leitura e no palco.

Validação: 295 testes automatizados, incluindo lixeira/restauração, desfazer da barra, ida e volta do backup, permissões e contrato de interface do painel, do editor da barra e das ações da busca.

## PWA, busca de cifra e modelos (28/12, noite)

O app virou PWA instalável: manifesto, ícones, botão de instalar (com orientação no iPhone) e registro do modo offline já na abertura, com manifesto e ícones no cache. Administração ganhou **Buscar cifra nova** (`#admin/buscar-cifra`): por nome ou link do YouTube, confere duplicidade no acervo, identifica título/artista pelo vídeo, abre referências (Cifra Club, Songsterr, YouTube) e cadastra já preenchido, sem copiar banco de cifra de outro site. O painel também cria página de avisos a partir de modelo (rascunho) e aplica uma barra inferior sugerida, com desfazer disponível.

Validação: 296 testes automatizados. Teste físico pendente: instalar no celular e abrir o repertório em modo avião.
