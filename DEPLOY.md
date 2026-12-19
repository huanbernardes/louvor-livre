# Publicar e atualizar

O código está em https://github.com/huanbernardes/louvor-livre. O projeto Vercel se chama `louvor-livre`, no escopo `huanbernardes-projects`.

## Armazenamento na Vercel

O modo local permanece sem conta e usa o navegador. A banda online usa um **projeto Supabase dedicado ao Louvor**, sem compartilhar tabelas, usuários ou bucket com o sistema do Açaí.

1. Crie o recurso Supabase `louvor-livre-db`, plano Free, região São Paulo (`gru1`). Conecte aos ambientes Production e Development deste projeto Vercel. Previews podem usar somente o modo local até receberem um banco separado.
2. No projeto dedicado, execute `supabase/migrations/202612010001_louvor.sql`. A tabela tem RLS e a função de gravação só pode ser executada com `service_role`. O bucket `louvor-audio` é privado.
3. Configure `SUPABASE_URL`, `SUPABASE_SERVICE_ROLE_KEY` e, opcionalmente, `SUPABASE_AUDIO_BUCKET=louvor-audio` no servidor Vercel. A chave de serviço nunca deve aparecer no código, GitHub ou variáveis públicas.
4. Reimplante. `/api/health` informa se as variáveis estão presentes. O teste funcional de criar conta/entrar confirma também migração e conexão.

Na nuvem, os uploads vão do navegador diretamente para uma URL assinada do bucket. A API confirma tamanho e autoria antes de disponibilizar a faixa. Downloads privados também usam uma URL temporária. O limite inicial é **50 MB por faixa**, compatível com a configuração do bucket Free; o modo local continua com 150 MB. O provedor pode aplicar cotas de armazenamento e tráfego.

As contas continuam usando senhas derivadas com scrypt. As sessões na nuvem são persistidas por hash e os limites de tentativas são compartilhados entre instâncias. As atualizações do documento usam comparação de versão no PostgreSQL para evitar perda por gravações concorrentes. Esta estrutura é destinada a ministérios pequenos; mantenha a exportação de dados e acompanhe o tamanho do documento e as cotas. Vercel Functions têm limites de payload, então bibliotecas ou históricos muito grandes exigirão paginação/normalização adicionais.

## Publicação de músicas

**Repertórios** no link principal usa `GET/POST /api/band/open-plans` e `GET/PATCH /api/band/open-plans/:id`, sem sessão. Nome, data, horário, tipo e ordem de músicas são compartilhados. O editor mantém rascunho até **Salvar repertório**; revisões evitam sobrepor edições concorrentes. Ao reorganizar, os IDs dos itens e seus combinados anteriores são preservados; dados de escala, integrantes e observações internas não são expostos no retorno público. Há histórico das vinte últimas edições, sem exclusão anônima do repertório. Os dados locais antigos do navegador não são apagados ou substituídos. O leitor usa os tons e capos atuais da equipe e oferece Anterior/Próxima na ordem do repertório.

As configurações das faixas do estúdio compartilhado são persistidas no servidor: volume, mudo, solo, destino L/R e pan. Ajustes antigos do navegador são ignorados nesse estúdio. Volume e pan são enviados ao soltar o controle; botões e destino são enviados imediatamente, com indicador de salvamento. A saída Estéreo/L-R fica salva na música. Gravações são serializadas por faixa e usam revisão para impedir que um visitante sobrescreva silenciosamente a mudança de outro. A aba móvel Banda foi substituída por Multitracks; dados e programações existentes não foram apagados.

O tom escolhido pelo leitor da igreja é compartilhado: o leitor salva somente `song.target` por `PATCH /api/band/open-songs/:id/tone`. A cifra e seu tom de origem permanecem intactos; a transposição é aplicada na leitura. Ao reabrir a música, o leitor ignora preferências antigas de tom do aparelho e usa o tom da equipe, inclusive na versão simplificada. Uma gravação concorrente de tom é recusada para evitar sobrescrever a escolha de outra pessoa. O tom da cifra não altera a afinação dos arquivos de áudio.

O capotraste do leitor também é compartilhado, via `PATCH /api/band/open-songs/:id/capo`, de zero (sem capotraste) à 11ª casa. Salvar o capotraste preserva o tom da equipe e a cifra de origem. As preferências antigas de capo do aparelho são ignoradas na coleção da igreja; ambas as versões usam o ajuste compartilhado. Alterações concorrentes do mesmo campo são recusadas.

O botão **Abrir estúdio** da coleção principal carrega a música e suas faixas aprovadas diretamente do servidor sem sessão. Volume, Mudo, Solo e destino L/R são compartilhados por multitrack, sem alterar os arquivos de áudio. Em **L · Retorno / R · PA**, as faixas de guia/click são atribuídas ao L e os instrumentos ao R. O seletor de destino por faixa permite corrigir a classificação. No modo Estéreo, o pan L/R volta a funcionar como posicionamento comum. Na igreja, use saída estéreo física separada e teste os dois canais na mesa antes do culto; mono ou cabo que some canais desfaz essa separação.

Na coleção principal, **Adicionar música** e **Editar** funcionam sem conta. O editor altera somente título, artista, tom, capotraste e a versão selecionada da cifra. Mantém as outras versões, os áudios, vínculos, fonte privada e combinados. Cada edição guarda a versão anterior no histórico compartilhado (até vinte versões por música); registros antigos de `songHistory` continuam disponíveis. A revisão impede sobrescrever uma alteração concorrente; nesse caso, o usuário deve reabrir o editor. Não há exclusão anônima. Qualquer pessoa com o endereço principal pode adicionar e editar essas músicas.

Na coleção principal, **Enviar multitrack** aceita ZIPs ou áudios sem conta. Cada importação recebe um comprovante temporário de uma hora, restrito aos arquivos novos daquele envio. Após confirmar os tamanhos e todas as faixas, o servidor acrescenta a música à banda e publica suas referências de áudio automaticamente. Não há nova cópia dos arquivos. Esse fluxo não permite alterar ou excluir músicas existentes, consultar administração ou criar usuários. Limites: 50 MB por faixa, até dez importações simultâneas e vinte inícios por IP em quinze minutos. Envios interrompidos são cancelados pelo navegador quando possível; uploads abandonados precisam de manutenção dos objetos pendentes após a expiração.

Para este site da igreja, `churchHomeBandId` no documento do servidor seleciona a banda cujas músicas aparecem no endereço principal, em Início, Louvores e Minha biblioteca para visitantes sem sessão. Consulta e as ações compartilhadas de músicas, repertórios e mixagens ficam disponíveis sem sessão; administração de contas e bandas continua restrita. Nenhuma outra banda é incluída por padrão. O site envia `X-Robots-Tag: noindex, nofollow`. Qualquer pessoa que receber o endereço pode consultar a coleção, sem necessidade do link com token.

Em **Banda → Link das músicas sem login**, o líder obtém um link exclusivo para a coleção da igreja. Quem recebe abre as cifras completas e os áudios aprovados sem conta; o link não aparece no catálogo aberto e permite somente leitura. Novas músicas da banda aparecem automaticamente nesse mesmo link. O responsável pode renovar o acesso via `POST /api/band/church-link` com `{"renew":true}`; o link anterior deixa de funcionar. Não compartilhe esse link fora da igreja. Contas, convites, mensagens, escalas e anotações internas não são expostos por ele.

O líder conectado à banda envia ZIPs ou faixas uma única vez. Ao concluir a importação, os áudios entram no catálogo aberto e podem ser ouvidos sem login pelo link. O catálogo referencia os mesmos objetos da banda, sem novo upload e sem cópia no armazenamento. A opção local continua salvando somente no aparelho; o importador oferece entrar na banda antes de selecionar os arquivos.

O botão de publicação do líder conectado também reutiliza os arquivos existentes. Cifras com `privateChartSource` permanecem internas: compartilhar seus áudios publica apenas identificação e faixas aprovadas, sem letra ou acordes. Faixas pendentes, amostras de guia e gravações sem aprovação ficam fora do catálogo; remoção ou revogação impede novas reproduções públicas (URLs de áudio já assinadas expiram em até 60 segundos). Um pacote incompleto não pode ser publicado.

Configure LOUVOR_PUBLISH_KEY como segredo do servidor e entregue a chave somente ao responsável pelo repertório. Use uma chave aleatória de pelo menos 32 bytes. Na Vercel, reimplante após configurar ou trocar a chave. As faixas ficam no bucket privado e o servidor libera a reprodução das que constam no catálogo.

## Histórico e restauração compartilhados

Cifras e repertórios oferecem **Histórico e restaurar**; o estúdio oferece **Histórico da mixagem**. Tudo funciona pelo link principal, sem login. A pessoa escolhe uma versão, confere a prévia e restaura para todos. São mantidas até vinte versões por item em `recoveryHistory`, incluindo a versão anterior a cada restauração, permitindo desfazer. Históricos antigos disponíveis de músicas e repertórios são reutilizados. Alterações anteriores que não foram registradas não podem ser recuperadas.

As rotas `/api/band/open-history/{songs|plans|mixes}/:id` retornam a lista e carregam cada prévia separadamente. A restauração valida a revisão atual em uma transação; mudanças concorrentes exigem atualizar o histórico. Cifras recuperam texto, título, artista, versão, tom e capo, preservando áudios, anotações e versões adicionais. Repertórios recuperam identificação e sequência, preservando dados internos e os tons/capos atuais das músicas. Mixagens recuperam volume, mudo, solo, pan, destino e saída estéreo/L-R, sem substituir os arquivos de áudio; faixas adicionadas depois permanecem como estão e faixas antigas indisponíveis impedem a restauração. O estúdio pausa o áudio e aguarda gravações pendentes antes de abrir o histórico.

QA com dados descartáveis conferiu restauração nas três telas, desfazer pela versão anterior, ordem do repertório e recarga dos controles de mixagem. O modal foi medido em 320/393/430/1280 px sem campos ou botões fora do painel; o estado vazio também foi conferido no tema claro. A suíte inclui concorrência, retenção, preservação de dados internos e recusa de referências ausentes. Nenhum dado real foi restaurado nos testes.

## Pronto para o culto

Cada repertório do link principal oferece **Pronto para o culto → Preparar áudios**, sem sessão. A preparação percorre as músicas na ordem salva, evita repetir o download de músicas repetidas, baixa uma faixa de cada vez, confere tamanho e decodificação e guarda os arquivos aprovados em um cache próprio do navegador (`louvor-cult-audio-v1`). Mostra avanço por música e percentual por faixa, permite cancelar e reutiliza arquivos concluídos nas próximas tentativas. Arquivos incompletos, inválidos, indisponíveis ou sem espaço não recebem o estado pronto. A sequência e os arquivos são consultados novamente antes da conclusão para recusar uma conferência desatualizada.

O indicador **Pronto para tocar** exige cifra, tom e capo válidos e todos os áudios disponíveis preparados. Músicas sem multitrack aparecem explicitamente como **Ao vivo · sem multitrack**; pacotes com faixas ausentes continuam como pendência. Ao voltar ou recarregar, os arquivos retidos são conferidos sem download automático. A preparação vale para aquele navegador/aparelho, não para todos os visitantes, e não certifica a saída física de som.

O estúdio consulta o manifesto atual e a mixagem no servidor, então reutiliza os arquivos preparados por ID e tamanho; se não estiverem mais no aparelho, usa o carregamento normal. A abertura de telas e a consulta aos dados continuam exigindo conexão: este recurso não promete funcionamento totalmente offline. O navegador pode remover arquivos por falta de espaço ou limpeza de dados. O cache tem limite de 1 GB e o botão **Liberar áudios preparados deste aparelho** remove apenas essas cópias, preservando músicas e arquivos no site. Sessões e respostas de APIs privadas não entram nesse cache.

QA com dados descartáveis cobriu preparação, música repetida, música ao vivo, estúdio sem novo download (contagem das requisições no servidor), persistência após recarga, erro 503 com nova tentativa, cancelamento e repertório vazio. O painel foi medido em 320/393/430/1280 px sem rolagem horizontal nem controles cortados, nos temas claro e escuro. Testes automatizados também cobrem arquivo truncado, formato inválido, armazenamento indisponível, mudança de repertório/faixas durante a preparação e reaproveitamento no estúdio. Safari físico e áudio na mesa precisam de conferência no aparelho.

## Deploy por Git

**Imprimir cifras** carrega a coleção e os repertórios compartilhados em `/church/home/print`, sem substituir a biblioteca local. A resposta inclui somente dados de impressão: cifras, tom/capo atuais e sequência; notas internas, pessoas e dados de áudio ficam fora. **Preparar impressão** no repertório abre a seleção correspondente, mantendo o limite de oito músicas por impressão. A fila aceita botões Subir/Descer/Retirar no celular, e o modal **Cifra para imprimir** salva a versão selecionada e retorna à prévia preservando a fila. `print-studio-layout.css` ajusta campos, prévia e ações no celular/PC e exclui a navegação móvel da impressão. QA com exemplos cobriu 320/360/393/430/1280 px, dois temas, cifra ausente, edição/retorno, opções de fonte/conteúdo e PDF de três páginas A4 com ordem e tom/capo conferidos. Impressora e diálogo nativo do iPhone precisam de conferência no aparelho.

O envio usa `package-upload.css` para os modais de seleção e conferência: seletor amplo para ZIP ou múltiplos áudios, campos em coluna no celular e nomes longos com quebra. No fluxo anônimo, `uploadPackageAudio` faz o PUT com progresso real em bytes, percentual, faixa atual e cancelamento por `AbortSignal`. A finalização no servidor aparece como etapa separada; falhas preservam os dados para tentar novamente. O progresso fica em uma área própria enquanto os campos estão bloqueados. QA descartável cobriu áudios soltos, ZIP, envio completo, falha e nova tentativa, cancelamento durante o PUT, limpeza dos registros pendentes, 320/360/393/430 px e os dois temas. Os testes de rede local não medem a velocidade ou a recepção da igreja.

`song-editor-layout.css` ajusta os formulários de música/cifra compartilhados e locais: modal sem margens duplicadas, cabeçalho e ações acessíveis durante a rolagem, campos de 16 px e cifra com largura limitada ao painel. Enquanto o diálogo principal está aberto, a página de fundo não rola. A cifra mantém os espaços e rola dentro do próprio campo; correção e capitalização automáticas são desativadas nesse campo. QA com conteúdo sintético cobriu 320, 360, 393 e 430 px, temas claro/escuro, altura de 568 px, criação, edição, persistência, troca de versão, cancelamento e erro de cifra vazia. Nenhuma música real foi usada nas gravações de teste.

O editor de repertórios usa ações explícitas **Subir**, **Descer** e **Retirar**, sem exigir arrastar. Até 650 px, cada título ocupa uma linha própria acima das ações de 44 px, os campos usam fonte de 16 px e o painel respeita a altura disponível. Fechar e Salvar ficam acessíveis durante a rolagem. Reordenar mantém o foco na música e anuncia a atualização; a sequência só muda no servidor ao salvar. QA em 320, 360, 393 e 430 px conferiu títulos longos, criação, adição, ordenação, retirada, cancelamento e reabertura após recarga, com dados descartáveis.

`mobile-rehearsal.css` concentra os ajustes do leitor e do estúdio até 700 px: controles reorganizados, áreas de toque de mixagem com 44 px, painéis limitados à altura visível e respeito às áreas seguras. A página não deve rolar horizontalmente; cifras longas preservam o alinhamento em uma área própria, assim como a linha do tempo das faixas. QA com dados descartáveis cobriu 320, 360, 393 e 430 px, temas claro/escuro, painel de exibição/capo, estúdio com e sem repertório, visão compacta e saídas estéreo/L-R. Isso não substitui teste físico de áudio na igreja.

Cada repertório compartilhado mostra **Preparação do culto**, com resumo e avisos por música para cifra da versão ativa, tom da equipe, capo e multitrack. A conferência usa os dados atuais do servidor, exclui áudios pendentes ou sem aprovação e aponta faixas ausentes do pacote. **Sem capo** é válido; **Sem multitrack** permite tocar ao vivo. **Mostrar só pendências** filtra apenas a visualização, preservando a sequência, e **Atualizar conferência** consulta novamente o servidor. Os atalhos abrem a cifra ou o estúdio no contexto do repertório. A disponibilidade de material não confirma decodificação, ensaio ou saída física L/R.

Nos repertórios compartilhados, **Abrir sequência de multitracks** e **Abrir estúdio** abrem `#estudio/<songId>/<planId>/<itemId>` sem sessão. O estúdio oferece seleção, anterior e próxima multitrack na ordem salva, pulando músicas sem áudio aprovado. O ID do item mantém a posição correta mesmo quando a mesma música aparece mais de uma vez. A troca pausa a reprodução e aguarda as gravações de mixagem pendentes; cada música carrega novamente sua própria mixagem e saída do servidor.

Conecte `huanbernardes/louvor-livre` ao projeto Vercel. Configuração: Framework **Other**, raiz do repositório, build `npm run build`, saída `dist/public`. A configuração completa está em `vercel.json`.

```powershell
cd "C:\Projetos\Musica igreja\site"
npm test
git add .
git commit -m "feat: descreva a alteração"
git push origin main
```

Após a conexão Git, o push na `main` gera produção automaticamente. GitHub Actions roda os testes separadamente. Confira ambos os checks; um build da Vercel pode concluir antes da suíte do GitHub.

Arquivos `.env*`, `.data`, `.vercel`, ZIPs e saídas geradas são ignorados. `npm run build` reconstrói o HTML autônomo. Os dados do servidor local não são publicados no Git; uma migração desses dados precisa ser feita de forma privada para o banco e bucket dedicados.
