# Louvor Livre

**Site:** https://louvor-livre.vercel.app · **Código:** https://github.com/huanbernardes/louvor-livre

Aplicativo open source para ministérios de louvor. Amplia este projeto com estúdio multitrack, gravação de vozes, contas da banda, convites, mensagens, mural, confirmações e geração mensal de escalas. Aplicativo MIT; motor de áudio SoundTouchJS sob MPL-2.0 (veja vendor/README.md). Sem assinatura e sem instalação de dependências npm de produção. Node.js 22 ou superior.

## Iniciar

Na pasta `site`, execute:

```powershell
npm start
```

Abra http://127.0.0.1:4176. O comando reconstrói o aplicativo antes de iniciar. Para verificar o código, use `npm test` (também reconstrói primeiro).

1. Sem conta, suas cifras continuam no navegador e os áudios importados ficam em IndexedDB.
2. Em **Banda e conversas**, crie a conta e o nome da banda. O criador é o líder.
3. O líder compartilha o endereço do servidor e o código de convite. Cada integrante cria a própria conta com esse código.
4. Use **Trazer cifras locais** para adicionar a biblioteca deste navegador à banda. As cifras locais permanecem preservadas; os áudios locais precisam ser importados no modo banda.
5. Cadastre os encontros no Repertório, adicione músicas e escale os integrantes das contas cadastradas. Cada pessoa responde com a própria conta. Em **Programar o mês**, escolha um dia fixo da semana e a equipe.
6. No **Estúdio**, selecione a música e importe os arquivos MP3, WAV ou outros formatos aceitos pelo navegador, todos alinhados desde o começo. Defina as partes em segundos e a letra opcional. Use fones ao gravar.

Os dados compartilhados ficam em `.data/database.json` e os áudios em `.data/audio/`. Não apague essa pasta. Para backup completo, pare o servidor e copie `.data` para outro local. Restaure a pasta com o servidor parado. Reiniciar encerra as sessões: as contas entram novamente. A exportação da banda é para consulta; o restaurador local aceita backups locais no formato v3.

Para executar em outro computador ou compartilhar na rede, defina `HOST=0.0.0.0`. Para um domínio público, configure `PUBLIC_ORIGIN` com a URL completa, por exemplo `https://louvor.suaigreja.org`, e coloque um proxy HTTPS na frente do Node. Use apenas uma instância do processo por pasta `.data`. Em rede local sem HTTPS, a gravação do microfone e as gravações locais por Web Locks podem ser bloqueadas pelo navegador; localhost funciona.

```powershell
$env:HOST = '0.0.0.0'
$env:PUBLIC_ORIGIN = 'https://louvor.suaigreja.org'
npm start
```

Para Docker: `docker build -t louvor-livre .` e `docker run --rm -p 4176:4176 -v louvor-dados:/app/.data louvor-livre`. Configure `PUBLIC_ORIGIN` quando usar um domínio público. A imagem não contém os dados locais nem chaves.

O HTML autônomo continua disponível. Hospedagem estática oferece o modo local; contas, conversas e compartilhamento de faixas exigem o servidor Node. Os arquivos gerados em `dist/server` devem ser reconstruídos ao editar os fontes.

## Importar uma multitrack pronta

1. Clique em **Importar multitrack** e escolha o ZIP que você baixou.
2. Confira nome, artista, tom, BPM e compasso. Quando os nomes dos arquivos contêm esses dados, eles já vêm preenchidos.
3. Clique em **Importar e abrir estúdio**, depois em **Tocar**. Ajuste os volumes, **Mudo** e **Solo**. A biblioteca abre os pacotes diretamente no estúdio. **Mais opções** mostra os controles adicionais.

A importação cria outra música, sem substituir as existentes. Sem conta, música e faixas ficam neste navegador; na banda, somente o líder importa e as faixas vão para o armazenamento compartilhado. O ZIP original permanece intacto. **O backup JSON não inclui os áudios**: guarde o ZIP original. Ao limpar os dados do navegador, os áudios locais podem ser removidos.

ZIP padrão, sem senha, com MP3, WAV, M4A, OGG ou FLAC reconhecido pelo navegador. Até 128 faixas, 1 GiB descompactado, 150 MiB por faixa no modo local e o limite da API no modo banda (atualmente 50 MB na nuvem). Cada áudio deve ter até uma hora. ZIP64/vários volumes não são aceitos. ZIPs Deflate exigem navegador com `DecompressionStream('deflate-raw')`. O índice é lido por fatias e a integridade CRC32 é verificada por arquivo; falha ou cancelamento tenta remover somente os arquivos recém-criados. No modo banda, um rascunho precisa existir antes dos uploads; fechar o navegador ou perder a sessão pode deixar esse rascunho/arquivos para conferência. Mudanças concorrentes nesse rascunho são preservadas.

**Pacotes ZIP usam reprodução leve no tom original**: áudio comprimido, volume/pan/mudo/solo, posição e velocidade com preservação de tom pelo navegador. As faixas usam elementos de mídia com correção periódica de desvio; isso **não garante precisão de amostra para palco**. Saltos e loops podem ter uma pausa. Cortes, transposição, renderização de guia e exportação de mix não ficam habilitados nesse modo; continuam disponíveis no fluxo anterior de importação por faixa, que decodifica os áudios e tem um custo de memória maior. Click e guia importados continuam no master, sem saída física separada.

A guia é importada se vier como áudio identificado (`guide`/`guia`); `lead` significa instrumento solo. Não se inventa locução, cifra nem divisão em verso/refrão quando o pacote não contém isso. Os nomes `...-C# minor-70bpm-441hz.mp3` fornecem tom e BPM; o sufixo `441hz` não é tratado como frequência de amostragem. Compasso pode vir de `_4_4.zip`.

Opcionalmente, um arquivo **louvor.json** dentro do ZIP pode fornecer dados explícitos e partes em segundos:

```json
{"title":"Minha música","artist":"Minha banda","key":"C#m","bpm":70,"timeSignature":"4/4","sections":[{"start":0,"end":20,"name":"Introdução","text":""}]}
```

Não há leitura de projetos proprietários do Playback/AppTrack, transcrição automática da guia nem busca de arquivos comprados por um link público.

## Remover faixas e usar amostras prontas

- Cada faixa que o usuário tem permissão para remover tem um botão **Remover** visível no modo simples e no avançado, inclusive nos pacotes ZIP. A confirmação identifica a faixa. No modo simples, as faixas aparecem em cartões; a linha do tempo continua em Mais opções. As demais faixas e o arquivo no seu computador são preservados. No modo banda, somente líder/autor podem remover; offline, a exclusão fica bloqueada.
- Abra **Biblioteca → Sons de guia e click**, escolha seu ZIP e importe **Português e click** (padrão) ou outro idioma. Também é possível abrir esse banco em **Mais opções** no estúdio. Um pacote grande de amostras como Click and Guide Samples é reconhecido e direcionado ao banco ao usar Importar multitrack.
- Busque por nome e use **Ouvir**. Os nomes reconhecidos em português aparecem como Introdução, Verso, Refrão, Teclado etc.; o arquivo original continua intacto. Reimportações do mesmo áudio/idioma/tipo não criam cópias. Arquivos auxiliares do macOS, análises `.asd` e projetos Ableton não são executados/importados como áudio.
- O banco fica em IndexedDB separado das músicas, neste navegador. Guarde o ZIP para importar em outro aparelho. Nenhum áudio desse pacote é incluído no repositório público ou enviado automaticamente à banda.
- Para usar uma fala no editor opcional de guia: **Mais opções → Configurar guia → Usar sons guardados → Adicionar fala à música**. Só a fala escolhida é copiada para a música/banda. As amostras soltas ficam fora do mix. Elas não contêm os tempos de entrada de uma canção; uma guia pronta alinhada à música continua sendo importada pelo ZIP normal.

## Cobertura e limites

### Novidades da versão 0.2.0

- Visual renovado em azul, com navegação responsiva, temas claro/escuro e estúdio com faixas coloridas.
- Linha do tempo com cursor, zoom, encaixe nas batidas, repetição de intervalo, mover, cortar, aparar e volume por trecho. Os originais ficam preservados; as edições são salvas como arranjo. **Ajustar trecho** oferece os mesmos valores pelo teclado. **Desfazer** vale durante a sessão; **Restaurar original** continua disponível ao reabrir.
- Barra de reprodução com início, voltar/avançar 5 segundos, velocidade e volume geral. Preferências de volume, pan, mudo e solo ficam neste navegador por faixa.
- Demonstração instrumental original de 12 segundos, gerada localmente. **Ouvir demonstração** adiciona três faixas à música selecionada; elas podem ser removidas nas opções de cada faixa.
- Partes com formulário de início/fim, nome e letra. O editor de tempos em texto continua disponível em opções avançadas.
- Capa da música, abas Cifra/Letra e atalho para áudio e vozes. As capas enviadas são reduzidas no navegador e seguem no backup.
- **Ensaiei** por música do repertório, percentual de preparação e progresso por integrante. No modo banda, cada integrante marca a própria preparação; mudanças de tom, cifra ou partes invalidam a marcação anterior.
- **Sugerir equipe** considera funções, indisponibilidades e carga mensal. A sugestão é revisada antes de substituir a escala.
- Exportação REAPER leva também os cortes, posições e volumes dos trechos editados.

Consulte [ANALISE-LOUVOR-STUDIO.md](ANALISE-LOUVOR-STUDIO.md) para o levantamento das funções públicas do software de referência e as diferenças desta versão 0.2.0. A exportação REAPER gera RPP e WAV; não é uma implementação completa do LS Live. O mixer oferece tom e velocidade independentes para estudo, com preparação local em segundo plano. Gravações podem exigir ajuste manual de latência; não há processamento automático de voz.

O código está sob [MIT](LICENSE). Letras, gravações e multitracks importadas mantêm suas próprias licenças. O guia de IA existente é opcional e depende da API configurada pelo operador; os demais recursos funcionam sem serviços pagos.

## Recursos originais preservados

Abra `Abrir-Louvor.cmd` no Windows para usar o aplicativo no navegador. Com Node.js instalado, o atalho usa o endereço local fixo. Também é possível abrir `Louvor.html` diretamente. Use sempre a mesma forma de abrir para acessar os dados que salvou.

## Editar e publicar

Na pasta `site`, execute `node build.js` para reconstruir o HTML autônomo, a versão do servidor e a pasta estática `dist/public`. Execute `npm start` para testar em http://127.0.0.1:4176.

Para publicar no Netlify, use a pasta `site` como diretório base, `node build.js` como comando de build e `dist/public` como diretório de publicação. A pasta contém um único index.html com o aplicativo completo.

## Dados e impressão

No modo local, as músicas, os encontros e a equipe ficam no armazenamento do navegador. Use Backup e restauração para transferir dados entre computadores ou antes de trocar de endereço. No modo banda, esses dados ficam no servidor. O uso do vídeo do YouTube e das buscas de referência depende de internet.

Na aba Imprimir, selecione de uma a oito músicas. As setas também permitem mudar a ordem pelo teclado ou celular. A prévia, a impressão e o PDF usam o mesmo cálculo de duas colunas em A4. No diálogo da impressora, use papel A4, escala de 100% e desative os cabeçalhos e rodapés do navegador, caso estejam ativos.

Use **Adicionar cifra** ou **Editar cifra** na própria fila para colar o texto ou carregar um TXT/HTML salvo. Ao salvar, a prévia mantém a seleção, a ordem, as configurações da folha e os tons de cada ocorrência no repertório. A alteração fica na versão escolhida da música. Um aviso lista as músicas que ainda estão sem cifra local e ficarão fora do PDF.
## Click e exportação multitrack

No Estúdio, abra o botão de **BPM e grade**, informe o BPM original, quantas batidas há em cada compasso e o segundo da primeira batida. No modo banda, o líder salva esses ajustes. O encaixe, as linhas e os números dos compassos usam essa grade manual; para andamento variável, use Detectar click e revise os pulsos. Ative **Click** e ajuste seu volume para ensaiar com o metrônomo. O click acompanha início, salto, pausa, loop e velocidade, e sai junto com as faixas no master/fone.

Em **Exportar mix WAV**, escolha a música inteira, uma parte ou o intervalo em repetição (exportado uma vez). O arquivo respeita edições, pan, volume, mudo, solo e saída geral. O padrão usa velocidade original e proteção contra saturação; você pode escolher a velocidade do ensaio e incluir o click gerado. A exportação é estéreo PCM 16 bits/44,1 kHz, com até dez minutos por vez, feita no aparelho. O botão **Baixar faixas** continua baixando os originais separados. Os controles de tom e velocidade são independentes. Consulte os detalhes abaixo.

A gravação de voz começa desde o início, sem loop e em 1×. Isso preserva a linha de tempo original, mas a latência do microfone ainda precisa de validação/ajuste manual. No carregamento, uma faixa inválida é indicada sem bloquear as demais; ela fica fora da reprodução e da exportação.

## Grade detectada pela faixa de click

No Estúdio, use **Detectar click**, selecione uma faixa com pulsos isolados e clique em **Analisar faixa**. O resultado mostra a contagem e os tempos, que você pode corrigir antes de **Salvar grade revisada**. A primeira linha representa o tempo 1 do compasso 1; confira o número de batidas por compasso. Não é necessário BPM constante: encaixe, régua, contador e click gerado seguem os tempos salvos, sem inventar batidas em pausas.

A análise oferece três limiares de sensibilidade. Ela detecta transientes e não identifica musicalmente qualquer áudio; não use o mix inteiro como se fosse uma faixa de click. Batidas fracas, sons sobrepostos e intervalos ausentes precisam de revisão. O limite é de uma hora/24 mil batidas. Ao mudar ou perder acesso à faixa de origem, a grade detectada é marcada para revisão e o estúdio usa a grade manual provisória. Salvar **BPM e grade** retorna ao andamento fixo e substitui a detecção.

## Ensaio offline da banda

Com internet e a conta da banda aberta, use **Baixar repertório offline** no encontro ou **Baixar para ensaio offline** no Estúdio. Aguarde a conclusão. O aplicativo salva a página pública e guarda os áudios autorizados e uma cópia dos dados no IndexedDB, separados por conta. Depois, abra o **mesmo endereço, navegador e perfil** sem internet. Não é preciso abrir o HTML separado para usar esse download.

O ensaio offline permite estudar, alterar o mix local, usar tom/velocidade e exportar WAV. Edições compartilhadas, conversas, confirmações e envio de áudio exigem internet. Uma gravação feita sem rede é baixada como arquivo; ainda não há fila automática de envio. **Banda → Downloads offline** mostra músicas, número de faixas guardadas, data da cópia e espaço ocupado; remover uma cópia não apaga nada da nuvem.

Use **Reconectar** para voltar ao servidor. Ao entrar com conexão, o aplicativo revalida as permissões dos áudios baixados, remove arquivos cujo acesso foi retirado e indica faixas novas ainda não baixadas. Se essa verificação falhar, a cópia fica desativada até nova validação/download. Sem rede, as permissões refletem a última validação, como em qualquer cópia já baixada. Sair da banda apaga os downloads; se sair sem internet, o encerramento no servidor fica pendente até a reconexão. Não são guardadas senhas, cookies, tokens ou códigos de convite no cache offline.

O navegador pode remover dados locais por falta de espaço ou limpeza. O modo offline não substitui backup. A página usa Service Worker em HTTPS/localhost; áudios privados não entram no Cache Storage do Service Worker. Seus áudios locais anteriores ficam no banco local separado e não são apagados ao sair da banda.

## Tom e velocidade independentes

No Estúdio, escolha **Tom do áudio** (−6 a +6 semitons) e **Velocidade** (0,5×, 0,75×, 1×, 1,25× ou 1,5×). O aplicativo prepara as faixas em segundo plano, mostra o progresso e retoma a reprodução se ela estava tocando. O botão **Cancelar processamento** interrompe a preparação e mantém o ajuste anterior, com a reprodução pausada. **Tom e velocidade originais** restaura 0 semitons/1×.

Nas opções de cada faixa, marque **Não transpor (click/guia)** para preservar seu tom ao mudar os instrumentos. A preferência é local, por faixa, como volume e solo. Essa opção não identifica nem cria voz guia automaticamente. Mudanças de velocidade preservam a afinação dessa faixa também.

A exportação WAV permite escolher tom original ou do ensaio, além da velocidade, independentemente. A gravação de voz volta a 0 semitons/1× e sem loop. Nenhum desses ajustes substitui os arquivos enviados, muda os acordes da cifra ou altera o tom combinado do culto. O controle é relativo ao áudio importado; não deduz o tom real das multitracks a partir da cifra.

O processamento usa SoundTouchJS 2.1.1 incorporado no HTML, sem CDN, e aceita áudio mono/estéreo. Precisa de Web Workers e memória adicional; cada preparação é limitada a 256 MiB de novos buffers e a dois minutos de execução por faixa. O cache é da sessão. Em erro/cancelamento, não aplica metade das faixas; ao editar um arranjo, a faixa alterada é preparada novamente. Mudanças grandes podem alterar timbre e transientes; os testes sintéticos não substituem escuta das multitracks reais. Fontes, versões e licença: [vendor/README.md](vendor/README.md).

## Voz guia e contagem da banda

Em **Estúdio → Voz guia e contagem → Configurar guia**, importe pequenas falas ou use **Gravar fala**. A gravação tem prévia e só é enviada ao clicar em **Guardar gravação**. Cada música aceita até 32 amostras, de até 30 segundos/10 MB; a captura pelo microfone para em 15 segundos. No modo banda, o líder administra a guia. Os demais integrantes podem ouvir e ajustar o mix; a configuração exige conexão.

Escolha a parte ou informe o segundo da entrada. Associe os áudios que dizem “1”, “2”, “3” e “4” e clique em **Adicionar 1, 2, 3, 4**. Os avisos ocupam as quatro batidas anteriores à entrada, usando BPM fixo ou a grade detectada. Exemplo: em 120 BPM, para entrada em 4 s, as falas começam em 2 / 2,5 / 3 / 3,5 s. É preciso espaço antes da entrada nas faixas. O aplicativo ainda não cria pré-roll nem desloca a música automaticamente para contar antes de um áudio que começa em 0 s.

Use **Adicionar aviso** para posicionar frases como “intro”, “verso 1” ou “só teclado”. Os rótulos não são convertidos automaticamente em fala: o áudio é a amostra que você grava/importa. O roteiro é seu, por música e arranjo. Cada aviso permite escolher a amostra, tempo na música, recorte e volume. Falas sobrepostas ou maiores que o intervalo da contagem são bloqueadas para revisão; não são cortadas automaticamente.

**Gerar e salvar guia** cria uma faixa WAV mono de 24 kHz, com até dez minutos de avisos na linha do tempo. A faixa **Voz guia** usa o mesmo relógio, saltos e loop das multitracks; tem M/S, volume e pan e preserva o tom da fala ao transpor os instrumentos. As amostras não tocam soltas no início. A guia entra no mix WAV e no RPP/arquivos do REAPER quando válida, e pode ser baixada sozinha pelo menu da faixa. Ela também acompanha o download offline da música.

Alterações nas partes, na grade ou no arranjo das faixas pedem revisão: a guia antiga fica sem som e fora do mix/exportação até ser gerada novamente. Falta de amostras/arquivo também é indicada. **Desativar guia** retira-a do ensaio sem apagar as amostras. Amostras não usadas podem ser excluídas no editor; as usadas pelo roteiro precisam ser retiradas dele antes. Cancelar o roteiro não apaga amostras que já foram guardadas. Falha ao gravar o roteiro preserva o anterior; o arquivo novo não é ativado.

A saída continua sendo o master junto com a banda. Não há roteamento físico separado nem síntese automática de locução nesta etapa. Confira os avisos com fones e as multitracks reais antes de usar ao vivo; as medições automatizadas usam áudio sintético e não avaliam inteligibilidade ou microfone físico.

## Guia de guitarra por seção

Abra uma música ou inicie um ensaio e expanda **Guia de guitarra**. As sugestões locais funcionam inclusive no HTML offline. Use marcas como `[Introdução]`, `[Verso]`, `[Refrão]`, `[Ponte]` e `[Solo]` na cifra. Os modos Simplificado e Completo respeitam o tom, o capotraste e as mudanças de acorde. Na programação, as sugestões usam o tom escolhido para aquele culto.

Para habilitar **Personalizar com IA** no servidor local, defina `OPENAI_API_KEY` no ambiente do processo Node e reinicie o app. A geração exige uma conta autenticada da banda. É possível configurar `OPENAI_MODEL` com um modelo que aceite JSON Schema em Chat Completions. O padrão é `gpt-4.1-mini`. A chave fica no servidor. Faça a configuração no seu computador, sem incluir a chave no código ou no HTML.

Ao clicar no botão, o servidor envia a cifra, o título, os tons, o modo, o capo, o BPM e a sequência de seções à API. A resposta validada fica salva junto à versão da música e segue no backup. Uma alteração na cifra ou nos ajustes permite gerar um guia atualizado. A publicação estática oferece as sugestões locais e exibe guias de IA previamente salvos em backup.
## Cifra Club e combinados

Em Nova música, cole o endereço de uma música para sugerir título e artista e criar o vínculo. No painel Cifra Club, escolha Principal, Guitarra, Baixo ou Simplificada. A opção Guitarra usa a cifra principal até você associar um link específico da mesma música. Para cadastrar uma variação, cole seu endereço em Editar música e escolha a versão correspondente.

O painel tenta mostrar a página oficial dentro do Louvor. A disponibilidade de cada versão e a exibição incorporada dependem do Cifra Club. O botão externo abre o mesmo endereço. Para usar transposição, impressão em duas colunas e orientações, escolha Adicionar cifra local na versão desejada e carregue um TXT ou um HTML da página salvo no aparelho. Somente o arquivo escolhido é lido.

Em Combinados da banda, escolha uma seção da cifra ou escreva o nome dela. Ocorrências repetidas podem ter combinados diferentes. Os registros ficam na versão local da música e aparecem durante os ensaios e nos backups.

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
