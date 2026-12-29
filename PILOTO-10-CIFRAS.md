# Piloto de obtenção de cifras — 10 músicas

**Resultado posterior:** a integração por botão está implementada e a lista completa foi consultada, com 66 cifras obtidas e 134 pendentes. Veja [estado atual](INTEGRACAO-CIFRALIZE.md). Os resultados abaixo preservam a evolução do piloto inicial.

Atualização após a autorização apresentada na conversa: nove das dez cifras foram coletadas do HTML do Cifralize e importadas no Louvor local isolado. A Vitória Chegou ficou pendente por falta de correspondência na busca. Veja [resultado e validação](IMPORTACAO-CIFRALIZE.md). As seções abaixo preservam os testes anteriores de consulta e acesso ao Cifra Club.

Data: 16/12/2026. Seleção: dez primeiros registros de `../Repertorio das 200 musicas/Conferencia das 200 musicas.csv`.

## Atualização: teste pelo navegador

Em 16/12/2026, as dez páginas foram acessadas com sucesso no navegador integrado. Todas exibiram o título da música, tom e conteúdo de letra com acordes até a área de informações da música. O teste confirma acesso e presença da cifra na página; não é uma validação musical nota a nota, nem teste de download, importação ou autorização de republicação. Nenhuma letra/cifra foi copiada para o repositório ou importada no Louvor.

Os nove links principais já presentes no CSV abriram. A décima página foi localizada pela página de Anderson Freire: [Acalma o Meu Coração](https://www.cifraclub.com.br/anderson-freire/acalma-o-meu-coracao/). O título do site inclui “o”, ausente no CSV.

Portanto, a falha anterior era da ferramenta de consulta usada naquela etapa; ela não demonstrava indisponibilidade das páginas no navegador. As versões simplificadas continuam sem teste neste piloto.

## Resultado da consulta anterior (antes do navegador)

Nenhuma cifra foi importada ou publicada. Uma fonte alternativa com cifra completa foi localizada; ela não comprova o arranjo solicitado. Duas fontes oficiais oferecem apenas letra, sem acordes. Os outros sete títulos permanecem sem fonte de cifra completa confirmada nesta pesquisa. Não foi criado CSV de importação com links no lugar de cifras.

| Nº | Música da lista | Resultado |
| --- | --- | --- |
| 1 | Bênçãos Que Não Têm Fim — Isadora Pompeo | Cifra completa em português localizada no Worship Together, creditada a Seph Schlueter. Arranjo Isadora não confirmado; download não testado. |
| 2 | Deserto — Maria Marçal | Fonte alternativa de cifra completa não confirmada. |
| 3 | Raridade — Anderson Freire | Fonte alternativa de cifra completa não confirmada. |
| 4 | Bondade de Deus — Isaías Saad | PDF oficial de tradução da letra encontrado; sem acordes. Não comprova arranjo Isaías. |
| 5 | A Vitória Chegou — Luanna Dourado e Aurelina Dourado | Fonte alternativa de cifra completa não confirmada. |
| 6 | Ousado Amor — Isaías Saad | PDF oficial de tradução da letra encontrado; sem acordes. |
| 7 | Quem É Esse? — Julliany Souza | Fonte alternativa de cifra completa não confirmada. |
| 8 | Se Eu Não Te Ouvir — Sarah Farias | Fonte alternativa de cifra completa não confirmada. |
| 9 | Acalma Meu Coração — Anderson Freire | Sem URL no CSV original. Fonte alternativa de cifra completa não confirmada. |
| 10 | Um Novo Dia — Get Worship | Fonte alternativa de cifra completa não confirmada. |

## Evidências e limites

- Os nove links principais do Cifra Club disponíveis nesses registros foram consultados pela ferramenta web. Todos retornaram `Internal Error` / `not accessible via this tool`. Isso comprova falha de acesso pela ferramenta nesta sessão; não comprova página inexistente, HTTP 403 ou impossibilidade de acesso pelo navegador do usuário. Os links de versões simplificadas não foram testados.
- As buscas públicas no SongSelect não confirmaram diretamente os dez itens. Ausência de resultado público não significa ausência no catálogo. Nenhuma sessão autenticada, assinatura, download ou API SongSelect foi testada.
- Uma cifra legível em uma fonte externa não demonstra licença para republicá-la no catálogo público do Louvor. Este piloto contém somente metadados e links, sem reprodução das letras/cifras.

## Fontes oficiais alternativas

- [Bênçãos Que Não Têm Fim — Worship Together](https://worshiptogether.com/pt/cancoes/bencaos-que-nao-tem-fim-seph-schlueter/): letra e cifra em português, transposição e botões de download. A página indica cadastro/login para recursos gratuitos. CCLI 7226534. Crédito Seph Schlueter; correspondência com o arranjo de Isadora não validada.
- [Bondade de Deus — PDF oficial Bethel](https://cdn.bethelmusic.com/20190514101304/Goodness-of-God_Portuguese_Official-Translation_Adorando.pdf): tradução Adorando, sem acordes.
- [Ousado Amor — PDF oficial da tradução Bethel](https://daz19uf2q56ul.cloudfront.net/20180322150301/Translations_Portuguese_Reckless-Love.pdf): letra traduzida, sem acordes.

O objetivo de trazer dez cifras completas para dentro do aplicativo não foi atingido. O próximo teste depende de uma fonte que forneça arquivos utilizáveis e permita o uso pretendido; não há integração automática validada neste piloto.
