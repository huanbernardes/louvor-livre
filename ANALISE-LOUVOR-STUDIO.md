# Análise do Louvor Studio e cobertura do Louvor Livre

Referências públicas consultadas em 1 e 2 de dezembro de 2026:

- https://louvorstudio.app.br/
- https://louvorstudio.app.br/ls-live/
- https://louvorstudio.app.br/blog/ensaio-com-multitrack-em-casa/
- https://louvorstudio.app.br/blog/click-e-grade/
- https://louvorstudio.app.br/blog/tom-e-andamento-para-ensaiar/
- https://louvorstudio.app.br/blog/multitrack-da-banda/
- https://louvorstudio.app.br/blog/ensaio-sem-internet/

A análise usa as telas públicas e a descrição funcional desses endereços. Não foi disponibilizado o código-fonte do Louvor Studio nem acesso a uma conta autenticada. A implementação amplia o projeto do usuário nesta pasta. O código, a marca, as imagens e as faixas comerciais do serviço de referência não foram importados.

## Recursos

| Função anunciada no serviço | Implementação nesta versão |
| --- | --- |
| Repertório com título, artista, tom, BPM, cifra e letra | Biblioteca existente preservada; busca por nome, artista e tom; filtro por momento do culto |
| Cifras em diferentes tons | Transposição de acordes, inversões e capotraste já existentes |
| Escalas, equipe e repertório por encontro | Cadastro existente integrado ao servidor da banda |
| Criar banda e convidar integrantes | Contas com e-mail/senha; uma banda por conta; código de convite renovável |
| Confirmação, recusa e pedido de troca | Respostas individuais com observação; líder acompanha o estado de cada integrante; troca é uma solicitação, a atribuição é feita pelo líder |
| Indisponibilidade por data | Integrante registra e remove; líder consulta |
| Criar agenda mensal fixa | Geração pelo dia da semana, mês, horário e equipe; ignora encontros já existentes e pessoas indisponíveis |
| Faixas separadas por instrumento | Importação de arquivos; IndexedDB no modo local; bucket privado Supabase na Vercel ou disco no servidor próprio |
| Mixer multitrack | Um relógio de Web Audio para todas as faixas; volume, pan, mudo e solo |
| Partes e repetição | Marcadores em segundos, salto, repetição e letra por parte |
| Click e grade | Click no relógio do mixer; grade manual ou tempos extraídos de faixa de click após revisão, incluindo andamento variável. Encaixe, régua e contador usam a grade salva |
| Exportar mix | WAV estéreo da música ou de uma parte, com edições e mixer, velocidade escolhida, click opcional e redução de picos; até dez minutos por exportação |
| Forma de onda | Prévia desenhada a partir do áudio decodificado |
| Estudo por velocidade | 0,5× a 1,5×, mantendo afinação; tom separado de −6 a +6 semitons. Preparação local com SoundTouchJS 2.1.1 em worker, para estudo |
| Gravar voz sobre a música | MediaRecorder do navegador, desde o início da música; exige microfone e contexto seguro; usar fones. Sem compensação automática da latência do dispositivo |
| Vozes por naipe e liberação pelo líder | Naipe e cantor na faixa; no servidor, autor e líder acessam a voz pendente; outros integrantes somente após aprovação |
| Conversa geral, de escala e mural | Mensagens separadas por encontro ou banda; líder fixa avisos; autor/líder excluem |
| Avisos | Novas mensagens detectadas a cada 8 segundos na tela Banda; notificações do navegador por adesão. Sem push em segundo plano, e-mail ou serviço de envio |
| Baixar faixas | Download dos arquivos disponíveis; navegador pode pedir permissão para múltiplos downloads |
| Usar no celular e computador | Interface responsiva no navegador; gravação requer localhost ou HTTPS |
| Cifras e ensaio sem internet | HTML autônomo e áudio importado no navegador; a conta compartilhada precisa de conexão ao servidor |
| Impressão/PDF, guia de guitarra e combinados | Recursos existentes preservados |
| Backup | JSON local de cifras/equipe/programações/partes; exportação dos dados da banda; backup completo depende da instalação: `.data` no servidor próprio; banco e bucket na nuvem |
| LS Live / REAPER | Exportação de repertório em `.rpp` e WAV, com faixas sequenciadas, intervalo de 12 segundos e marcadores das partes. Não equivale à extensão LS Live |

## Diferenças ainda abertas

- A equipe importa seu próprio conteúdo; não foi incorporado catálogo de áudio ou imagens de terceiros. O serviço de referência também informa que não vende multitracks.
- Não há aplicativo nativo/lojas. Há download offline pelo navegador para estudo, sem fila automática de envio de gravações nem edição compartilhada offline.
- Há transposição independente para estudo, com limites de memória e processamento. Não há compensação automática de latência nem validação de timbre/transientes com multitracks reais.
- A exportação REAPER não implementa download automático no REAPER, controle MIDI, fila de partes no fim do compasso, saídas físicas por instrumento, pads de transição, controle remoto ou sincronização de volta ao site.
- O projeto REAPER é gerado pelo código e testado estruturalmente; reprodução no REAPER e saídas da mesa precisam de validação com o equipamento real.
- As contas usam uma banda por conta. Não há recuperação de senha por e-mail, transferência de liderança ou painel administrativo de contas nesta versão.
- Na Vercel, banco e áudios usam Supabase separado do Açaí, sessões persistidas e concorrência com CAS. No servidor próprio, o JSON é gravado atomicamente e exige uma instância Node por pasta `.data`. Não há recuperação automática de conta. Há download offline de áudios autorizados, com leitura e revalidação ao reconectar.
- A exportação JSON da banda não inclui os arquivos de áudio. Para recuperação integral, guarde também o bucket da nuvem ou a pasta `.data` da instalação própria. O importador JSON local espera o formato local v3.

Esta é a versão 0.2.0: uma base funcional aberta, com a cobertura acima, e não uma equivalência integral certificada com as áreas privadas do produto de referência.

## Complemento das seis imagens enviadas

| Elemento observado nas fotos | Implementação na versão 0.2.0 |
| --- | --- |
| Faixas alinhadas na mesma régua e coloridas | Linha do tempo horizontal compartilhada, com posição de reprodução em todas as faixas |
| M/S e volume em cada instrumento | Controles de mudo, solo, volume, pan e saída geral; preferências locais por usuário/navegador |
| Cursor, Repetir, Mover, Cortar, Aparar, Volume | Ferramentas funcionais para posição, intervalo de loop e edição não destrutiva dos trechos |
| Zoom e ímã | Zoom por botões e encaixe opcional na batida conforme o BPM; não há gesto de pinça personalizado |
| Partes da música | Marcadores na régua, salto, formulário de edição e letra sincronizada por parte |
| Início, voltar e tocar | Transporte com início, ±5 segundos, tocar/pausar, repetição e velocidade; teclas Espaço e setas fora dos campos |
| Preparando o estúdio / áudio de N faixas | Progresso real de leitura/download e decodificação, faixa por faixa |
| Capa, tom, BPM, referência, cifra, letra e áudio | Visão da música com capa enviada, indicadores e abas Cifra/Letra; referência YouTube preservada e acesso ao estúdio |
| Multitrack disponível | Contagem das faixas que o usuário pode acessar, respeitando a privacidade das vozes |
| Banda pronta / Ensaiei | Marcação individual por música e progresso agregado no encontro; no servidor, alterações em tom, cifra ou partes invalidam marcações anteriores |
| Você está como instrumento | Função cadastrada do integrante no painel de preparação |
| Gerar equipe | Sugestão por função, disponibilidade e distribuição de carga mensal, com revisão antes de aplicar. Não usa IA nem inventa músicos |

Os cortes e deslocamentos são metadados, sem substituir o arquivo de áudio. A exportação RPP inclui posições, recortes e ganhos. Os downloads individuais entregam os arquivos originais. O botão Exportar mix WAV gera um mix estéreo com as edições, volumes, pan, solo e mudo, da música inteira ou de uma parte. O histórico de desfazer fica na sessão atual, e a restauração do original funciona também depois de reabrir o estúdio. As imagens foram usadas como referência; não foram incorporadas como artes do aplicativo.

## Validação

Execute `npm test` para reconstruir e rodar os testes. A suíte cobre regressões de armazenamento e guia de guitarra, autenticação, origem das requisições, papéis, conflitos de edição, isolamento de bandas, aprovação de vozes e funcionamento do relógio/solo/loop do mixer. A validação visual e de interação é feita separadamente no navegador. Testes automatizados não substituem escuta, gravação em um microfone real ou uso de REAPER e mesa de som.

## Continuidade multitrack — 2 de dezembro de 2026

A comparação abaixo cruza o código atual com os textos públicos do produto. Funções anunciadas não equivalem a testes na área privada. Não houve login na conta do serviço de referência. O artigo de tom/andamento descreve o recurso no Android; o LS Live descreve processamento independente no REAPER.

| Prioridade | Lacuna ou etapa | Estado após esta entrega |
| --- | --- | --- |
| Entregue | Click para músicas sem faixa de metrônomo | Síntese local com acento por compasso; segue pausa, salto, loop e velocidade no mesmo relógio das faixas. Sai pelo master e não separa saídas físicas |
| Entregue | Ajustar BPM e primeira batida | Grade manual salva por música; líder edita no modo banda, integrantes usam a grade compartilhada. Uma alteração da grade invalida a preparação anterior no servidor |
| Entregue | Mix para estudo fora do aplicativo | WAV PCM estéreo 44,1 kHz/16 bits, intervalo ou música, proteção de pico opcional. Não depende de downloads múltiplos nem altera originais |
| Entregue | Robustez ao preparar o ensaio | Falha em uma faixa não impede carregar as demais; aviso identifica o que não entrou no mix. Importação respeita o limite retornado pelo servidor (50 MB na nuvem atual) |
| Entregue | Gravação sobre a base original | Começa sem loop, em 1×, desde o início. Não compensa a latência do microfone |
| Entregue em 03/12 | Tom independente da velocidade | SoundTouchJS 2.1.1 (MPL-2.0), preparação cancelável em worker, aplicação conjunta às faixas, exportação com tom/velocidade independentes e opção não transpor click/guia. A qualidade em material real ainda requer escuta; não deduz o tom dos arquivos pela cifra |
| Entregue em 03/12 | Grade extraída da faixa de click | Detecção de transientes em faixa escolhida, limiar ajustável, lista editável antes de salvar, andamento variável e revisão obrigatória. Não identifica automaticamente o arranjo nem o primeiro tempo musical |
| Entregue em 03/12 | Cache offline da banda | Download por música/repertório, página pública via Service Worker, mídia privada em IndexedDB por conta, gestão de cópias e revalidação de permissões. Falta fila automática de envio de gravações |
| P2 | Gerenciar stems | Há importação, exclusão, edições e restauração do arranjo. Falta renomear/substituir áudio preservando vínculos e desfazer exclusão |
| P2 | Compressão antes do envio | Mantém o arquivo enviado. A referência anuncia WAV/M4A para MP3 no site; falta conversão opcional e estimativa de espaço, respeitando o limite da nuvem |
| P2 | Voz com melhor alinhamento | Falta medir/ajustar atraso de gravação e validar com microfone/fone reais; o início original corrigido não elimina latência |
| P3 | Fluxo ao vivo equivalente ao LS Live | RPP básico já existe. Faltam fila de partes na virada, MIDI, saídas por instrumento, pads, controle remoto e sincronização REAPER/site |

### Evidências desta etapa

- Testes automatizados do click: entrada com silêncio, posições das batidas e acentos, mesmo início/loop/velocidade das faixas, interrupção na pausa e fechamento.
- Testes do WAV: regras de solo/mudo, limites de intervalo, pan, ganho geral, velocidade, PCM estéreo e proteção de picos. No navegador, áudio sintético confirmou silêncio antes do trecho movido, canal direito zerado com pan à esquerda e amplitude esperada no canal esquerdo.
- Interface testada em 390 px, sem overflow horizontal da página e com os novos botões de 44 px. Conferidos formulário de BPM, persistência ao recarregar e exportação de uma passagem do loop.
- Os testes usam dados e sons descartáveis. Não comprovam escuta humana, gravação com microfone físico, qualidade em mesas de som ou execução no REAPER.

## Continuidade — 3 de dezembro de 2026

A primeira prioridade de processamento foi implementada. A preparação mantém a quantidade de amostras e a linha do tempo original de cada stem; a velocidade continua sendo agendada no mesmo relógio de Web Audio. O processamento de afinação compensa a mudança de velocidade. Cada faixa pode excluir a transposição musical, preservando click e guia. Acentos/transientes podem mudar pelo algoritmo WSOLA; não se afirma equivalência de qualidade com DAWs ou coerência de fase entre stems separados.

Os testes medem frequências, silêncio inicial/final, cauda, estéreo, cancelamento, cache e aplicação conjunta. No navegador, uma senoide de 440 Hz, a +3 semitons e 0,75×, gerou WAV de quatro segundos a aproximadamente 523 Hz, a partir de três segundos de fonte. Isso comprova a separação entre os ajustes nesse sinal, não a qualidade perceptiva em repertório real.

### Ordem seguinte

1. Fila de gravações feitas offline para envio posterior.
2. Gerenciamento de stems e alinhamento de gravações.
3. Pré-roll, roteamento de guia/click e fluxo ao vivo/REAPER.

Grade detectada e download offline foram implementados na etapa abaixo.

### Voz guia solicitada pelo usuário (roteiro inicial; implementação descrita ao final)

- Comandos como “intro”, “1, 2, 3, 4”, “verso 1” e “só teclado” são exemplos de conteúdo editável por música/parte, sem inventar o arranjo da banda.
- Definir antecedência do aviso e contagem pelo BPM/grade, incluindo entrada no começo e antes de mudanças de seção. Saltos e loops precisam reposicionar os comandos.
- Renderizar ou importar os avisos como áudio numa faixa própria, com volume, mudo e opção não transpor. Vozes de navegador disparadas por timers não garantem sincronismo e não serão tratadas como guia de palco pronta.
- Prever prévia e exportação da guia, e depois roteamento separado de guia/click para o fone. Hoje todas as faixas saem pelo master; marcar não transpor não isola a saída física.
- Locução pode começar por áudio gravado/importado pelo usuário; síntese automática será avaliada com vozes/licenças e funcionamento offline definidos. Não foi contratado serviço de voz nem usada voz clonada.

## Grade e cache offline — 3 de dezembro de 2026

- Detecção de pulsos em áudio mono/estéreo por envelope de pico, sem misturar canais em oposição de fase. A lista é revisada antes de gravar; os tempos detectados não são preenchidos automaticamente em lacunas. Batidas com sons sobrepostos ou fracas exigem conferência.
- A grade registra faixa e revisão do arranjo. Editar ou perder a faixa invalida seu uso no ensaio; mantém-se a cópia para referência e pede-se nova análise. Os tempos persistem no backup e no estado compartilhado.
- O cache de ensaio guarda áudios somente após as verificações de acesso do servidor. O download publica cada música apenas quando suas faixas terminam; uma falha no meio preserva o download anterior. Troca de conta/saída invalida transações pendentes por uma marca no IndexedDB, inclusive entre abas.
- O Service Worker guarda apenas a página pública, sem interceptar APIs/áudio. A cópia privada fica separada dos áudios locais, sem credenciais ou convite. Ao reconectar, a lista de mídia é revalidada; vozes removidas/revogadas são eliminadas do cache. Não há atualização de permissões enquanto o aparelho está sem rede.
- O modo offline é para estudo e leitura. Gravações podem ser baixadas como arquivo; a fila de envio ainda está pendente. Alterações e confirmações compartilhadas não são simuladas como enviadas.

### Validação desta etapa

Testes de unidade e integração exercitam detecção em 120→150 BPM, estéreo invertido, silêncio/áudio contínuo, cancelamento, encaixe e síntese por tempos reais; persistência e invalidação de grade; transações IndexedDB com fake-indexeddb (dependência apenas de teste), falha parcial, isolamento de contas, revogação de voz, novos áudios ausentes e bloqueio de escrita offline; exclusão seletiva das versões de shell e ausência de interceptação de APIs privadas.

No navegador, uma conta/banda descartável no servidor temporário foi usada para baixar um repertório, desligar a rede, recarregar a página pelo Service Worker, tocar o áudio e reconectar. Sair sem rede removeu o cache privado, preservou o banco de áudios locais e agendou o encerramento da sessão para a reconexão. Em 390 px, não houve overflow horizontal. Os dados reais do usuário e o Supabase de produção não foram usados nesses testes.

## Voz guia por partes e contagem — 3 de dezembro de 2026

- Editor de falas por música, com importação e microfone com prévia/guardar explícito. Amostras são identificadas separadamente e não entram sozinhas no mix. Não há TTS, voz clonada ou locução comercial incluída.
- Contagem com quatro amostras escolhidas nas batidas anteriores à entrada, respeitando a grade fixa/variável; avisos manuais com tempo, recorte e ganho. Sobreposição, falta de espaço e fonte ausente são rejeitadas antes de gerar áudio. Ainda falta pré-roll para contar antes de faixas sem silêncio inicial.
- Roteiro gera um WAV mono de 24 kHz, guardado no IndexedDB ou na banda. O mixer usa o mesmo relógio das faixas, e a guia conserva o tom ao transpor os instrumentos. O limite do roteiro é de dez minutos/500 avisos; amostras até 30 segundos/10 MB, com até 32 pelo editor.
- Roteiro e referências são validados no cliente e servidor. Somente o líder publica amostras/guia compartilhada; vozes pendentes não podem se fazer passar por amostras públicas. Arquivos da guia seguem o isolamento de bandas e os downloads autorizados já existentes.
- Ao mudar partes, grade ou revisões do arranjo, a guia exige revisão e é excluída da audição/exportação até ser regenerada. A faixa gerada não é transposta; amostras originais são preservadas. Falha de persistência mantém roteiro anterior e rascunho; o arquivo novo não é ativado.
- Mix WAV e exportação RPP usam a guia válida e ignoram amostras avulsas/versões antigas. O download offline inclui a guia e suas amostras, com os mesmos controles de acesso do restante das faixas. Continua saindo pelo master; saídas físicas de fone/mesa permanecem pendentes.

### Validação desta etapa

Os testes cobrem posição de cada aviso, silêncio inicial e entre falas, recorte/ganho, sobreposição, amostra ausente, contagem fixa/variável, validação de backup, revisão após mudança de arranjo, relógio/loop comum e exclusão de guia desatualizada. A API foi testada quanto a papéis, tipos de mídia, acesso por outra banda e contagem de faixas.

No navegador, arquivos sintéticos representaram as falas, com tempos conferidos no buffer/WAV. Importação, prévia de microfone simulado e guardar gravação funcionaram; falha simulada ao persistir manteve guia anterior e rascunho. Uma banda descartável publicou a guia, baixou a música, recarregou sem rede e reproduziu/exportou a guia. As falas ficaram fora da transposição dos instrumentos. Isso não confirma qualidade de locução nem captação por microfone físico, que precisam de escuta real. Dados reais e banco Supabase de produção não foram usados nesses testes.


## Pacotes prontos e uso simplificado

A prioridade informada pelo usuário passou a ser importar o material pronto, incluindo a guia que já venha no pacote. O editor de locução fica em opções adicionais do fluxo anterior, sem ser exigido para importar multitracks.

Implementados: ZIP por fatias e CRC32, reconhecimento por nome de arquivo, revisão dos metadados, música sem cifra obrigatória, associação dos arquivos originais, guia/click quando presentes, importação local/banda e abertura direta no estúdio. Modo simples destaca reprodução, volume, Mudo e Solo; ferramentas anteriores permanecem em Mais opções. Pacotes usam mídia comprimida para evitar decodificar simultaneamente centenas de MB de MP3 em vários GB de PCM. Limites de reprodução e formatos estão no README.

Validação: pacote fornecido pelo usuário de aproximadamente 411 MB, 17 MP3s de 605,1004 segundos cada. Reconhecidos Reacende a Chama, Sued Silva, C#m, 70 BPM e 4/4. Havia metrônomo, vocais e instrumentos; nenhuma faixa explicitamente identificada como guia e nenhum arquivo de marcações. O teste ocorreu em origem e IndexedDB locais descartáveis, sem subir os áudios para GitHub ou Supabase. Reprodução das 17 faixas, pausa, salto e loop foram exercitados; uma amostragem curta observou desvio máximo de cerca de 3 ms entre os tempos dos elementos. Isso não comprova sincronismo no palco, latência de equipamento ou qualidade de escuta. Falha simulada na segunda gravação e cancelamento após a primeira preservaram músicas e arquivos anteriores. Em viewport de 360 px, controles principais visíveis e sem overflow horizontal.

## Referência adicional: Trilha, de Marcos Vinícius

Fonte pública consultada: https://trilha-multitracks.pages.dev/ . Trata-se da apresentação de um aplicativo Windows; as descrições e imagens públicas não equivalem a testar o programa instalado. O código e as contas dessa aplicação não foram acessados.

A página apresenta biblioteca com tom/BPM/duração, cenas/repertórios, botões por parte com salto na virada do compasso, arranjos por versões, controle por celular na rede local com PIN, MIDI, identificação de partes a partir da voz guia, cifra sincronizada, pad contínuo e saídas separadas por faixa.

Próximas prioridades, após a importação simples:

1. Motor de playback para pacotes grandes com sincronismo garantido em relógio único e trocas por compasso; o modo leve atual é para ensaio e não entrega essa garantia.
2. Separar click e guia da saída da banda, com configuração clara de canais/dispositivos e teste em interface física.
3. Revisão rápida das partes trazidas em metadados e estudo de reconhecimento da guia já existente. Não gerar partes falsas quando não há guia.
4. Arranjos por versão e sequência de músicas do culto, aproveitando o repertório existente.
5. Controle remoto local protegido, MIDI/pedal e pad contínuo.

Essas funções do Trilha são referências de uso, não recursos já implementados no Louvor. A interface será própria para a igreja do usuário.

Validação adicional: 119 testes automatizados aprovados. Na API Node com banda descartável, importar duas faixas vinculou os IDs reais ao pacote; uma falha no segundo envio removeu o rascunho e a faixa recém-enviada, preservando a música anterior. O Supabase de produção não recebeu arquivos de teste.


## Remoção visível e banco de amostras

Correção do modo simples: Remover agora fica fora do menu avançado e não depende da disponibilidade de edição PCM. O botão também está presente nos pacotes grandes, respeitando líder/autor e bloqueio offline. Exige confirmação, pausa o áudio e propaga falhas do armazenamento; nenhuma faixa real do usuário foi removida durante o desenvolvimento.

O ZIP fornecido Click_and_Guide_Samples contém 65 WAVs na pasta de português, 29 arquivos de click e falas em inglês, espanhol e francês, além de caches/macOS e projeto Ableton. Foi adicionado um banco local separado: importação por idioma, busca, prévia e reutilização de uma fala no editor de guia. SHA-256 evita duplicar o mesmo áudio/idioma/tipo; a publicação do lote ocorre numa transação única e o cancelamento não deixa um banco parcial. Não se somam falas de intro/contagem ao mix como faixas alinhadas no início da canção, nem se inferem os tempos de uma música a partir dessas amostras.

Teste com o ZIP real em servidor e navegador descartáveis: português + click processou 94 arquivos, guardando 92 sons distintos (65 em português e 27 clicks). Houve duas duplicatas de conteúdo entre os arquivos de click. Importar uma fala de Introdução na música criou mídia guide-sample sem adicioná-la às faixas normais. Remover Teclas da demonstração preservou Pulso e Baixo. O banco de produção não recebeu amostras de teste; arquivos fornecidos não foram publicados no GitHub.

A importação de todos os idiomas processou 267 arquivos e guardou 265 sons distintos, nos cinco grupos português, inglês, espanhol, francês e click. Uma prévia de áudio real abriu sem erro no navegador (não equivale a validação auditiva das falas). Reabrir a janela enquanto um evento de fechamento antigo está pendente não cancela a nova importação.

Validação final desta etapa: 127 testes automatizados aprovados. A remoção também funcionou em um pacote com reprodução leve; ao apagar sua última faixa, nenhuma outra mídia foi alterada. Em 360 px, Remover permaneceu visível com 44 px de altura e sem overflow horizontal. A linha do tempo fica em Mais opções para liberar espaço aos nomes e controles no modo simples.


## Fluxo somente com material pronto — atualização de 4 de dezembro de 2026

O usuário dispensou gravações, configuração manual de guia/partes e telas de entrar/criar conta. Foram removidos do estúdio os formulários de microfone, naipe, roteiro de guia, criação/edição de partes, cortes manuais e geração de demonstrações. O editor de voz não é mais empacotado no aplicativo. Partes já salvas/importadas continuam como botões de navegação e repetição; guias geradas anteriormente continuam sujeitas à validação de origem, e amostras soltas continuam fora do mix. Os arquivos e os arranjos existentes não são apagados.

A navegação não oferece mais Banda e conversas nem formulários de autenticação. Links antigos dessa área levam à tela inicial. O uso sem sessão continua local; sessões privadas antigas válidas são retomadas automaticamente para preservar acesso aos dados que já existiam. O servidor conserva autenticação e isolamento dos dados privados: remover a tela de conta não abre a nuvem para acesso anônimo. Não houve exclusão de contas, migração automática ou sobrescrita da biblioteca real.

Ajuda, banco de amostras e README foram alinhados ao fluxo atual. O banco de sons é para consulta/prévia; os tempos de entrada vêm do material da música, sem pedir que o usuário os monte manualmente.

Validação desta simplificação: 128 testes automatizados aprovados. No navegador, uma faixa descartável com recorte e parte previamente salvos tocou, pausou e manteve os mesmos dados após abrir Mais opções; o botão Remover continuou visível. O HTML gerado não inclui chamadas de microfone nem formulários de gravação/guia/partes/conta. As telas de preparação manual não foram apenas escondidas por CSS: foram retiradas do código empacotado.


## Identidade e versões da música — referência das fotos

A biblioteca e a lista do repertório agora exibem capa e identificação dos áudios reais. Clicar na música abre uma ficha com título, artista, álbum, tom, BPM, duração e atalhos separados para versão no YouTube, cifra, letra e áudio/multitrack. O fim da importação abre essa ficha na biblioteca; o estúdio também oferece o atalho de detalhes. No repertório, a ficha usa o tom daquele item sem sobrescrever o tom padrão da música.

Importação ampliada para áudio avulso e conjunto de faixas prontas. Metadados ID3 limitados a 2 MiB, capa local/embutida, link e texto no ZIP ou no manifesto preenchem os dados existentes. As capas são normalizadas para imagem WebP e as referências do YouTube são validadas/canonicalizadas. Não há busca externa que associe automaticamente um vídeo por similaridade; quando o arquivo não traz o link, a ação é uma busca explícita. Tampouco são inventadas capas, letras ou cifras faltantes.

Validação local: um ZIP descartável com dois WAVs, capa e manifesto abriu a ficha preenchida; o botão Letra abriu a aba de letra; a lista do culto exibiu a capa e o estado das faixas. Uma ficha aberta pelo item do repertório mostrou Dm, preservando C#m como tom padrão. Os arquivos reais do usuário e o banco de produção não receberam dados de teste.

A importação de áudio avulso também abriu a ficha corretamente: uma faixa de áudio, busca do YouTube quando não havia link e cifra/letra indisponíveis, sem criar conteúdo. Em 360 px não houve overflow na página ou na ficha. Os testes automatizados de ID3, URLs, arte escapada e persistência de álbum completaram a suíte com 134 casos aprovados.
