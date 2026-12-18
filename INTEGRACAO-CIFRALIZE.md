# Busca integrada, acervo privado e leitor único

## Usar pelo aplicativo

Na **Minha biblioteca**, toque em **Buscar e importar do Cifralize**. Procure por música ou artista, confira o artista no resultado e toque em Importar. A letra e os acordes são lidos no servidor e salvos na biblioteca privada, sem iframe e sem script executado pelo usuário.

Na mesma janela, **Importar minha lista de 200 músicas** processa a lista já fornecida. Mostra progresso e pendências, preserva cifras completas e pode ser parada. Reabrir e repetir retoma o trabalho sem duplicar músicas completas. A seleção automática exige correspondência de título e artista; não troca uma música por outro intérprete para preencher a lista.

No servidor online, somente o responsável autenticado pode buscar/importar para a banda. No servidor local, a aquisição também funciona sem conta para acesso pelo próprio computador (loopback). Respostas de aquisição são privadas e não armazenáveis em cache compartilhado. A busca exige internet.

## Resultado da coleta da lista

- Lista: 200 registros de `Conferencia das 200 musicas.csv`.
- Primeira passagem: 60 cifras completas da fonte.
- Revisão com nome do artista, nomes equivalentes conferidos e leitura de metadados do HTML: mais 6.
- Resultado consolidado: **66 cifras únicas obtidas e 134 pendentes**, sem correspondência única confirmada.
- A biblioteca local de avaliação foi atualizada: **66 cifras privadas e 3 exemplos preexistentes**. As nove do piloto anterior foram preservadas. A importação de Gratidão pelo botão foi testada; o lote posterior reconheceu a mesma URL com o nome FHOP Music e não a duplicou.

Arquivos privados fora do checkout/deploy:

- `C:\Users\HUAN\AppData\Local\LouvorLivre\importacoes\repertorio-cifralize-consolidado.csv`
- `C:\Users\HUAN\AppData\Local\LouvorLivre\importacoes\repertorio-cifralize-consolidado.relatorio.json`

O relatório identifica as 134 pendências. Não foram inventadas cifras para completá-las. Foram obtidas as cifras disponíveis na fonte; isso não representa uma conferência musical nota a nota contra as gravações de todos os artistas.

## Cifra simplificada

Cada leitor tem um botão **Simplificada**, que alterna com a original e mantém o tom escolhido. Uma versão simplificada já existente é preservada. Quando não existe, o Louvor reduz extensões dos acordes da original, preservando menor/maior, suspensões, diminutos e baixos de acordes invertidos. O texto e a posição dos próximos acordes são preservados.

Essa versão gerada é uma simplificação harmônica do próprio Louvor; não é apresentada como arranjo simplificado oficial da fonte. A cifra original permanece intacta. Membros podem alternar a leitura sem obter permissão de edição dos dados compartilhados.

## Um único leitor

Biblioteca e antiga rota `#palco/...` abrem o mesmo leitor, com transposição, capotraste, letra/cifra, rolagem e ferramentas de leitura. Nos repertórios, são preservados sequência, anterior/próxima, observação do item e tom do repertório. Ações de editar/imprimir recebem a música exibida, mesmo quando a rota contém o ID do repertório.

Pad e Clique foram retirados dos controles e das opções do leitor. O link para um segundo modo palco foi removido. A opção de foco do estúdio de áudio tem nome de foco na reprodução, sem criar outro leitor de cifras.

A frase visível “Cifra do Cifralize · uso interno da igreja” foi retirada. A origem e `privateChartSource` continuam nos dados. Cifras com essa marcação ficam fora da publicação pública; o servidor também recusa a publicação de uma música identificada como privada no estado da banda, inclusive quando um cliente antigo omite a marcação do pedido.

## Validação

- `npm.cmd test`: build e **165 testes passando**, incluindo transporte HTML com espaços/acentos, seleção por artista, redirecionamentos, acesso local versus líder/membro, separação de tom/capo, duplicata por URL, preservação de combinados ao completar referências, simplificação e recusa de publicação pública.
- Busca e importação reais de Gratidão/FHOP pelos botões do aplicativo.
- Importação dos lotes consolidados: 66 cifras únicas, sem duplicar as nove antigas nem a Gratidão com nome de artista diferente.
- Importação da lista iniciada na interface, identificando as quatro primeiras músicas como já salvas; parada segura testada no quinto item, preservando o acervo.
- Rota antiga de palco exibindo o leitor novo, com botão Simplificada e sem Pad/Clique/frase da fonte.
- Alternância normal/simplificada de Deserto mantendo G# escolhido previamente pelo usuário; retorno à original funcionando.
- Leitor inspecionado no navegador a 390 × 844 px. Não é teste em aparelho físico nem de impressão em papel.

A biblioteca e a página local de avaliação usam `http://127.0.0.1:4188/`. O deploy do código segue `DEPLOY.md` e não transfere os arquivos privados nem a biblioteca local para o catálogo aberto. Para obter as cifras na banda online, o responsável autenticado usa os botões de busca/importação, que salvam no estado privado da banda.
