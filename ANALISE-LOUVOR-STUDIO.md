# Análise do Louvor Studio e cobertura do Louvor Livre

Referências consultadas em 1 de dezembro de 2026:

- https://louvorstudio.app.br/
- https://louvorstudio.app.br/ls-live/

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
| Faixas separadas por instrumento | Importação de arquivos; IndexedDB no modo local, armazenamento em disco no modo banda |
| Mixer multitrack | Um relógio de Web Audio para todas as faixas; volume, pan, mudo e solo |
| Partes e repetição | Marcadores em segundos, salto, repetição e letra por parte |
| Forma de onda | Prévia desenhada a partir do áudio decodificado |
| Estudo por velocidade | 0,5× a 1,5×; altera também a afinação. Não há algoritmo de time stretching independente |
| Gravar voz sobre a música | MediaRecorder do navegador, desde o início da música; exige microfone e contexto seguro; usar fones. Sem compensação automática da latência do dispositivo |
| Vozes por naipe e liberação pelo líder | Naipe e cantor na faixa; no servidor, autor e líder acessam a voz pendente; outros integrantes somente após aprovação |
| Conversa geral, de escala e mural | Mensagens separadas por encontro ou banda; líder fixa avisos; autor/líder excluem |
| Avisos | Novas mensagens detectadas a cada 8 segundos na tela Banda; notificações do navegador por adesão. Sem push em segundo plano, e-mail ou serviço de envio |
| Baixar faixas | Download dos arquivos disponíveis; navegador pode pedir permissão para múltiplos downloads |
| Usar no celular e computador | Interface responsiva no navegador; gravação requer localhost ou HTTPS |
| Cifras e ensaio sem internet | HTML autônomo e áudio importado no navegador; a conta compartilhada precisa de conexão ao servidor |
| Impressão/PDF, guia de guitarra e combinados | Recursos existentes preservados |
| Backup | JSON local de cifras/equipe/programações/partes; exportação dos dados da banda; backup completo do servidor é a pasta `.data` |
| LS Live / REAPER | Exportação de repertório em `.rpp` e WAV, com faixas sequenciadas, intervalo de 12 segundos e marcadores das partes. Não equivale à extensão LS Live |

## Diferenças ainda abertas

- Não há biblioteca licenciada de multitracks, capas ou catálogo do serviço original. A equipe importa seu próprio conteúdo.
- Não há aplicativo nativo para iOS/Android, publicação em lojas ou sincronização offline da banda.
- Não há transposição de áudio independente da velocidade nem ajuste automático de latência das gravações.
- A exportação REAPER não implementa download automático no REAPER, controle MIDI, fila de partes no fim do compasso, saídas físicas por instrumento, pads de transição, controle remoto ou sincronização de volta ao site.
- O projeto REAPER é gerado pelo código e testado estruturalmente; reprodução no REAPER e saídas da mesa precisam de validação com o equipamento real.
- As contas usam uma banda por conta. Não há recuperação de senha por e-mail, transferência de liderança ou painel administrativo de contas nesta versão.
- O servidor grava JSON atomicamente e atende uma instância de Node por pasta de dados. Não é uma arquitetura distribuída; backups e HTTPS são responsabilidade da instalação.
- A exportação completa da banda serve para consulta; para recuperação integral do servidor, restaure `.data` com o processo parado. O importador JSON local espera o formato local v3.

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

Os cortes e deslocamentos são metadados, sem substituir o arquivo de áudio. A exportação RPP inclui posições, recortes e ganhos. Os downloads individuais ainda entregam os arquivos originais; não há exportação de um mix estéreo renderizado. O histórico de desfazer fica na sessão atual, e a restauração do original funciona também depois de reabrir o estúdio. As imagens foram usadas como referência; não foram incorporadas como artes do aplicativo.

## Validação

Execute `npm test` para reconstruir e rodar os testes. A suíte cobre regressões de armazenamento e guia de guitarra, autenticação, origem das requisições, papéis, conflitos de edição, isolamento de bandas, aprovação de vozes e funcionamento do relógio/solo/loop do mixer. A validação visual e de interação é feita separadamente no navegador. Testes automatizados não substituem escuta, gravação em um microfone real ou uso de REAPER e mesa de som.
