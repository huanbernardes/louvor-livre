# Leitor de cifras e setlists

Implementação baseada no pedido e nas imagens de 21/12/2026. O texto irônico foi interpretado como funcionalidades desejadas. A revisão após o primeiro deploy dá prioridade à organização visual e aos fluxos mostrados nos prints.

## Navegação e rolagem

- Início tem ferramentas de ensaio, próximos encontros compartilhados da igreja e atalhos. Louvores mantém a coleção de músicas. A agenda anônima consulta os repertórios compartilhados, sem substituir a biblioteca local.
- A conexão de músicos para rolagem foi removida do leitor e do medley. Links antigos de sala retornam 410; dados salvos não são apagados.
- Ao iniciar a rolagem automática aparece um controle fixo à vista com 0,5x, 1x, 1,5x, 2x, 2,5x, 3x, 3,5x, 4x, 4,5x e 5x. É possível trocar a velocidade, pausar, continuar ou fechar. A preferência fica salva neste aparelho.

## Revisão conforme os prints

- No celular, ferramentas ficam ao lado do título, em quatro colunas; no tablet/PC, mantêm duas fileiras. A pinça com dois dedos sobre a cifra ajusta letra e acordes de 12 a 40 px, guarda o tamanho ao soltar e mantém a região tocada como referência. Um dedo continua rolando; a interface e o zoom geral do navegador ficam separados desse ajuste.
- Ferramentas organizadas em duas fileiras de ícones com nomes acessíveis, tom e Voltar acima do título, cifra ocupando a tela e navegação inferior também no tablet/PC durante a leitura.
- Acorde abre uma prévia compacta com nome, sonoridade, grau, notas e instrumento. **Ver detalhes** apresenta formação por intervalos, campo com grau destacado, função, caráter e sugestões com notas em comum. Clicar numa sugestão abre sua prévia sem editar a cifra.
- A escolha do instrumento fica guardada. Nome do grau (por exemplo, Superdominante) e função harmônica de referência (Tônica) são apresentados separadamente.
- Setlists permitem seleção múltipla, Selecionar todas, criação no mesmo painel e indicação das que já contêm a música. O botão Adicionar depende de uma seleção ou nome novo. As pastas mostram título, artista, ordem e busca; importação/compartilhamento fica recolhido.
- Anexar/trocar áudio fica recolhido; arquivo local reproduz num player compacto acima da navegação. Capo tem seleção direta das casas.
- Rótulos de seções ficam separados dos acordes da mesma linha no leitor. A fonte e os espaços dos acordes continuam preservados; outros renderizadores e impressão mantêm o comportamento anterior.

## Recursos

- Leitor compacto, sem publicidade própria, com temas claro/escuro e seções coloridas. Cifras mantêm fonte monoespaçada e rolagem horizontal interna.
- Acordes clicáveis na cifra e na faixa superior: teclado, diagrama e corda/casa para violão/guitarra e cavaquinho em Ré–Sol–Si–Ré, notas e áudio sintetizado.
- Contexto harmônico de referência no campo maior ou menor natural. Acordes externos são identificados sem afirmar uma função que depende da progressão. Notações sem suporte e posições sem solução completa confortável exibem aviso.
- Graus romanos, quatro cores e tamanho da letra persistidos neste navegador.
- Transposição, capo, simplificação, favoritos, edição, velocidade de rolagem e ferramentas de ensaio existentes acessíveis pelo leitor. Tom original continua no painel aberto ao tocar no tom.
- Player junto da cifra, referência do YouTube por música e arquivo de áudio local de até 150 MB guardado em IndexedDB. O estúdio continua disponível para multitracks e compartilhamento de áudio.
- Minhas setlists em Repertórios: pastas, subpastas, busca, ordem das músicas e compartilhamento/importação de arquivo JSON, sem substituir pastas existentes.

## Como conferir

1. Execute `npm start` em `site` e abra uma cifra. Confira os botões −/+, o tom, capo, Simplificada e Graus.
2. Toque em um acorde e escolha Teclado, Violão/guitarra ou Cavaquinho. Confira o contexto abaixo do diagrama.
3. Abra Exibir, altere cor/tamanho e recarregue. Abra Ouvir para anexar áudio; o arquivo local deve reaparecer ao reabrir o painel.
4. Use o ícone de pasta para adicionar músicas a setlists. Em Repertórios → Minhas pastas/setlists, crie subpastas, ordene e compartilhe o arquivo. Importe em outro navegador.
5. Ative Rolagem automática e escolha a velocidade no painel. Pause, continue e recarregue para conferir a preferência salva.

## Validação realizada

- `npm test`: 258 testes aprovados, incluindo rotas distintas para Início/Louvores, agenda compartilhada sem substituir dados locais, velocidades fracionárias de rolagem, pausa, fim da leitura e remoção das salas sem escrita no banco. Formação de acordes, graus, sugestões, seções e pinça continuam cobertos.
- Build aprovado e `git diff --check` sem erros de espaços.
- Chrome com dados descartáveis e servidor separado em diretório temporário: posições e campo harmônico, graus, transposição C → C#, capo 2 com forma em B, pastas/subpastas, preferências após recarga, áudio reproduzível e persistido, metrônomo encerrado ao fechar painel, Início/Louvores distintos e velocidades de rolagem em controle visível durante a leitura.
- Viewports de 320 e 393 px sem transbordamento lateral da página; cifra mantém sua área interna de rolagem. Temas claro e escuro inspecionados.
- Cabeçalho lateral conferido em 320/393 px. Eventos de dois toques simulados no Chrome confirmaram 17 → 25,5 px, tamanho salvo e escala geral da página em 1. O gesto real no Safari/iPhone ainda requer teste físico.

## Limites e publicação

- Publicação autorizada em 21/12/2026 pelo fluxo Git da `main` para a Vercel. Os dados reais da biblioteca não foram usados para testes de escrita.
- A reprodução do YouTube mantém o player visível e pode conter anúncios do próprio YouTube. Arquivos de áudio permitem ouvir sem vídeo.
- As pastas compartilhadas contêm referências, ordem e hierarquia. Cifras e áudios precisam estar disponíveis no acervo do destinatário; o JSON não distribui esses conteúdos nem sincroniza futuras edições das pastas.
- Áudio anexado ao leitor fica neste navegador. Para distribuir à banda, use o estúdio existente.
- iPhone, iPad, Android e equipamentos de palco físicos ainda precisam de teste. Não foi acrescentado sistema de cobrança ou licença; permanece o modelo aberto do projeto.

Arquivos principais: `react-song.jsx`, `song-screen.js`, `chart.js`, `reader-theory.js`, `reader-tools.js`, `reader-workbench.css`, `playlist-folders.js`, `reader-scroll.js`, `reader-zoom.js`, `reader-workbench.test.js`, `reader-scroll.test.js` e `home-routes.test.js`. A integração inclui `build.js`, `band-server.js`, `app.js`, `react-app-pages.jsx` e `shared-plans-ui.js`.
