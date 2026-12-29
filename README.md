# Louvor Livre

**Site:** https://louvor-livre.vercel.app · **Código:** https://github.com/huanbernardes/louvor-livre

Aplicativo open source para importar multitracks prontas, ensaiar, organizar repertórios e imprimir cifras. O uso normal é local, sem telas de entrar/criar conta, microfone ou criação manual de guia/partes. Aplicativo MIT; SoundTouchJS sob MPL-2.0 (vendor/README.md). Node.js 22 ou superior.

## Músicas publicadas

Em **Músicas**, abra a música e escolha **Publicar no site**. Informe a chave do responsável para enviar a cifra e as faixas. Na página inicial, qualquer visitante pode abrir **Músicas publicadas** e ouvir cada faixa sem conta. Publicar novamente a mesma música atualiza o mesmo endereço.

## Iniciar

Na pasta `site`, execute `npm start` e abra http://127.0.0.1:4176. Para verificar o código, use `npm test`. Ambos reconstruem o aplicativo primeiro.

Use **Importar multitrack → conferir dados → Tocar**. As guias e marcações são lidas do material fornecido; não são inventadas quando ausentes. Volume, Mudo, Solo, Remover e repetição continuam disponíveis. Mais opções mostra a linha do tempo para navegação, sem editores de partes ou gravação.

As músicas/áudios existentes são preservados. Uma sessão antiga que ainda esteja válida é retomada automaticamente para manter acesso aos dados privados existentes; as APIs de autenticação e seus controles de acesso permanecem compatíveis no servidor, sem formulários de conta na interface. Dados da nuvem não são tornados públicos nem copiados por cima da biblioteca local. Sem sessão, o aplicativo usa o armazenamento local do navegador.

Para executar na rede, defina HOST e PUBLIC_ORIGIN; localhost/HTTPS são necessários para escrita coordenada via Web Locks. No servidor Node, dados antigos compartilhados ficam em `.data/database.json` e `.data/audio/`: não apague essa pasta. Para backup completo do servidor, pare-o e copie `.data`. Em Docker, monte o volume persistente em `/app/.data`. Reiniciar o servidor local pode encerrar sessões antigas; o uso local permanece disponível.

## Importar uma multitrack pronta

1. Clique em **Importar multitrack** e escolha o ZIP ou os arquivos de áudio que você baixou.
2. Confira nome, artista, tom, BPM e compasso. Quando os nomes dos arquivos contêm esses dados, eles já vêm preenchidos.
3. Clique em **Importar música**. Na ficha, escolha **Ouvir multitrack/áudio**, depois **Tocar**. Ajuste os volumes, **Mudo** e **Solo**. A biblioteca abre os pacotes diretamente no estúdio. **Mais opções** mostra os controles adicionais.

A importação cria outra música, sem substituir as existentes. Sem conta, música e faixas ficam neste navegador; na banda, somente o líder importa e as faixas vão para o armazenamento compartilhado. O ZIP original permanece intacto. **O backup JSON não inclui os áudios**: guarde o ZIP original. Ao limpar os dados do navegador, os áudios locais podem ser removidos.

ZIP padrão, sem senha, com MP3, WAV, M4A, OGG ou FLAC reconhecido pelo navegador. Até 128 faixas, 1 GiB descompactado, 150 MiB por faixa no modo local e o limite da API no modo banda (atualmente 50 MB na nuvem). Cada áudio deve ter até uma hora. ZIP64/vários volumes não são aceitos. ZIPs Deflate exigem navegador com `DecompressionStream('deflate-raw')`. O índice é lido por fatias e a integridade CRC32 é verificada por arquivo; falha ou cancelamento tenta remover somente os arquivos recém-criados. No modo banda, um rascunho precisa existir antes dos uploads; fechar o navegador ou perder a sessão pode deixar esse rascunho/arquivos para conferência. Mudanças concorrentes nesse rascunho são preservadas.

**Pacotes ZIP usam reprodução leve no tom original**: áudio comprimido, volume/pan/mudo/solo, posição e velocidade com preservação de tom pelo navegador. As faixas usam elementos de mídia com correção periódica de desvio; isso **não garante precisão de amostra para palco**. Saltos e loops podem ter uma pausa. A reprodução leve usa o tom original. O fluxo por arquivos avulsos conserva transposição/velocidade e reproduz arranjos previamente salvos, mas não oferece mais criação manual de cortes, partes ou guia.

**Para tocar no culto**, abra a música pelo repertório e escolha **Preparar palco sincronizado**. A preparação decodifica uma faixa por vez. Todas passam a usar o mesmo relógio de áudio para início, saltos e repetição. O modo palco usa a velocidade original. A preparação usa 44,1 kHz. Para pacotes grandes, o estúdio guarda blocos comprimidos de dois segundos e carrega janelas de áudio conforme a reprodução avança. O tempo de preparação e o espaço temporário dependem do aparelho.

Com BPM, compasso e partes, escolha **No próximo compasso** e toque no destino. **Repetir esta parte** aguarda o final do trecho para retornar ao início. **Seguir após esta parte** sai do loop ao final da volta. **Conferir repertório** tenta decodificar cada faixa disponível no aparelho e lista arquivos ausentes ou ilegíveis. No repertório, cada música informa as faixas encontradas no aparelho, click e guia. Ao terminar, o estúdio abre a próxima música pausada.

Quando faltam marcadores, o estúdio procura chamadas que correspondam às amostras de guia guardadas no aparelho. **Reconhecer partes** também permite baixar um modelo de voz em português (Whisper multilíngue, executado localmente). O primeiro uso do modelo exige internet. A entrada é estimada no primeiro compasso após cada chamada identificada. Com o player pausado, use **Ouvir entrada** para conferir três segundos de cada lado do marcador. O resultado depende do áudio, do BPM e do alinhamento do primeiro compasso. As marcações do pacote têm prioridade.

No Estúdio, selecione **Saída de áudio → Duas saídas · igreja e retorno** para usar uma conexão estéreo dividida em dois canais mono. Envie a esquerda para a igreja e a direita exclusivamente para o retorno. Os instrumentos e vocais vão para ambos. Click, metrônomo e voz-guia reconhecidos vão só para a direita. Confira o destino indicado em cada faixa antes de tocar. O navegador lembra essa escolha. Para ouvir com fones em estéreo, selecione **Estéreo · ensaio**. Um click já misturado no arquivo de um instrumento acompanha aquele instrumento.

A guia é importada se vier como áudio identificado (`guide`/`guia`); `lead` significa instrumento solo. Não se inventa locução, cifra nem divisão em verso/refrão quando o pacote não contém isso. Os nomes `...-C# minor-70bpm-441hz.mp3` fornecem tom e BPM; o sufixo `441hz` não é tratado como frequência de amostragem. Compasso pode vir de `_4_4.zip`.

Ao importar uma música, o estúdio também reconhece capítulos nomeados em MP3 (ID3 CHAP) e rótulos do Audacity em um ZIP (labels.txt, markers.txt, marcadores.txt ou partes.txt). Um marcador de ponto vai até o próximo marcador ou o fim da música. As partes declaradas no manifesto têm prioridade, seguidas pelos rótulos e pelos capítulos.

Opcionalmente, um arquivo **louvor.json** dentro do ZIP pode fornecer dados explícitos e partes em segundos:

```json
{"title":"Minha música","artist":"Minha banda","key":"C#m","bpm":70,"timeSignature":"4/4","sections":[{"start":0,"end":20,"name":"Introdução","text":""}]}
```

Não há leitura de projetos proprietários do Playback/AppTrack, nem busca de arquivos comprados por um link público.

## Ficha da música, YouTube e multitrack

Ao concluir a importação, a biblioteca é aberta e a ficha da música aparece com capa, artista, álbum quando disponível, tom, BPM, duração e os conteúdos disponíveis. Clique em uma música na biblioteca ou na capa/título do repertório para abrir essa ficha novamente. No repertório, o tom mostrado na ficha respeita o tom escolhido para aquele encontro.

A ficha oferece **Ouvir a versão** (vídeo do YouTube vinculado), **Cifra**, **Letra** e **Ouvir multitrack/áudio**. Conteúdos ausentes aparecem como indisponíveis. Sem link de vídeo nos arquivos, há uma busca no YouTube com nome/artista; a aplicação não atribui automaticamente um vídeo desconhecido como a versão correta. Capa ausente usa a miniatura do vídeo vinculado, quando houver, ou o ícone da música.

Além de ZIP, o seletor aceita um áudio pronto ou vários arquivos de áudio da mesma música. Nos MP3, são lidos cabeçalhos ID3v2.3/v2.4 de até 2 MiB para título, artista, álbum, BPM, tom, letra, URL de vídeo e imagem embutida; cabeçalhos incompatíveis são ignorados e os nomes dos arquivos continuam como referência. Não há reconhecimento de áudio por serviço externo.

Dentro de ZIPs, a importação reconhece imagens JPG/PNG/WebP (`cover`, `capa`, `folder`, `artwork` ou uma única imagem), `youtube.txt`/`video.txt`/`.url` e `cifra.txt`/`letra.txt`/`lyrics.txt`. O `louvor.json` também aceita `albumTitle`, `youtube`, `lyrics` ou `chart` (texto simples) e `cover` (caminho de uma imagem dentro do ZIP). As capas são reduzidas e guardadas no backup; os links de vídeo são limitados aos formatos reconhecidos do YouTube. Nenhum arquivo do computador é lido por um caminho indicado nesses metadados.

## Remover faixas e usar amostras prontas

- Cada faixa que o usuário tem permissão para remover tem um botão **Remover** visível no modo simples e no avançado, inclusive nos pacotes ZIP. A confirmação identifica a faixa. No modo simples, as faixas aparecem em cartões; a linha do tempo continua em Mais opções. As demais faixas e o arquivo no seu computador são preservados. No modo banda, somente líder/autor podem remover; offline, a exclusão fica bloqueada.
- Abra **Biblioteca → Sons de guia e click**, escolha seu ZIP e importe **Português e click** (padrão) ou outro idioma. Também é possível abrir esse banco em **Mais opções** no estúdio. Um pacote grande de amostras como Click and Guide Samples é reconhecido e direcionado ao banco ao usar Importar multitrack.
- Busque por nome e use **Ouvir**. Os nomes reconhecidos em português aparecem como Introdução, Verso, Refrão, Teclado etc.; o arquivo original continua intacto. Reimportações do mesmo áudio/idioma/tipo não criam cópias. Arquivos auxiliares do macOS, análises `.asd` e projetos Ableton não são executados/importados como áudio.
- O banco fica em IndexedDB separado das músicas, neste navegador. Guarde o ZIP para importar em outro aparelho. Nenhum áudio desse pacote é incluído no repositório público ou enviado automaticamente à banda.
- O banco de amostras é para consulta e prévia. A interface não pede gravações, montagem de contagem nem marcação manual de tempos. Para reprodução com guia sincronizada, importe a guia pronta junto com as faixas da música.

## Editar e publicar

Na pasta `site`, execute `node build.js` para reconstruir o HTML autônomo, a versão do servidor e a pasta estática `dist/public`. Execute `npm start` para testar em http://127.0.0.1:4176.

Para publicar no Netlify, use a pasta `site` como diretório base, `node build.js` como comando de build e `dist/public` como diretório de publicação. A pasta contém um único index.html com o aplicativo completo.

## Dados e impressão

No modo local, as músicas, os encontros e a equipe ficam no armazenamento do navegador. Use Backup e restauração para transferir dados entre computadores ou antes de trocar de endereço. No modo banda, esses dados ficam no servidor. O uso do vídeo do YouTube e das buscas de referência depende de internet.

Na aba Imprimir, selecione de uma a oito músicas. As setas também permitem mudar a ordem pelo teclado ou celular. A prévia, a impressão e o PDF usam o mesmo cálculo de duas colunas em A4. No diálogo da impressora, use papel A4, escala de 100% e desative os cabeçalhos e rodapés do navegador, caso estejam ativos.

Use **Adicionar cifra** ou **Editar cifra** na própria fila para colar o texto ou carregar um TXT/HTML salvo. Ao salvar, a prévia mantém a seleção, a ordem, as configurações da folha e os tons de cada ocorrência no repertório. A alteração fica na versão escolhida da música. Um aviso lista as músicas que ainda estão sem cifra local e ficarão fora do PDF.
## Administração, páginas e categorias

Com a conta responsável, **Conta → Administração** reúne: categorizar músicas em lote (Louvor/Adoração/sem categoria, com busca e seleção de visíveis), páginas personalizadas do site (rascunho ou publicada, com formatação simples `# título`, `**negrito**`, `*itálico*`, listas e links https), lixeira de páginas excluídas com restauração, barra inferior configurável (ordem, nomes e ícones, com desfazer da última alteração) e exportação/importação em JSON das páginas e da barra. Páginas publicadas ficam em **Páginas** no menu e guardam cópia offline no aparelho. Na leitura da cifra e no palco, pedal Bluetooth que envia PageUp/PageDown ou setas rola a página; no palco, setas esquerda/direita trocam de música.

## Instalar como aplicativo

No Android e no computador, use o botão **Instalar aplicativo** no menu (ou a opção do navegador). No iPhone, Compartilhar → Adicionar à Tela de Início. Depois de instalar, abra uma vez com internet e prepare o repertório do culto para usar sem conexão. Em Administração, **Buscar cifra nova** aceita nome ou link do YouTube, confere se a música já existe e prepara o cadastro.

## GitHub e atualização por push

O repositório é https://github.com/huanbernardes/louvor-livre. A pasta do Git é `C:\Projetos\Musica igreja\site`.

Depois de alterar o projeto:

```powershell
cd "C:\Projetos\Musica igreja\site"
npm test
git add .
git commit -m "feat: descreva a melhoria"
git push origin main
```

O GitHub Actions verifica o build e os testes. Com a integração Git da Vercel conectada, os pushes na `main` criam deploys de produção; branches e PRs recebem previews. A publicação da Vercel e os testes do GitHub são checks independentes.

Dados de `.data`, chaves `.env*`, `.vercel` e arquivos gerados ficam fora do Git. O build recria `dist` e `Louvor.html`.
