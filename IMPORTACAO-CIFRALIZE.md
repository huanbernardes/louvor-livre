# Importação autorizada do Cifralize

**Atualização:** o aplicativo agora tem busca/importação por botão, importação da lista de 200 e leitor único com Simplificada. A coleta consolidada obteve 66 cifras. Veja [como usar e validação atual](INTEGRACAO-CIFRALIZE.md). O restante deste arquivo registra o piloto anterior de nove cifras e o coletor de linha de comando.

O piloto coleta o HTML das páginas, preserva espaços e quebras de linha do bloco de cifra, gera um CSV privado e usa o importador existente do Louvor. Não utiliza iframe nem exige copiar cada música.

Escopo informado pelo usuário: coleta e armazenamento de letra e acordes para uso interno dos músicos da igreja, sem publicação aberta. Os prints de autorização foram apresentados na conversa; não estão no repositório. O fluxo pressupõe essa autorização para a lista processada.

## Resultado do piloto

Das dez primeiras músicas de `../Repertorio das 200 musicas/Conferencia das 200 musicas.csv`, nove foram obtidas e importadas no ambiente local isolado. **A Vitória Chegou — Luanna Dourado e Aurelina Dourado** ficou pendente: a busca não retornou correspondência de título e artista. Nenhuma outra música a substituiu.

- Bênçãos Que Não Têm Fim — Isadora Pompeo: C, 60 marcações de acordes na fonte.
- Deserto — Maria Marçal: B, 94.
- Raridade — Anderson Freire: D, 144.
- Bondade de Deus — Isaías Saad: C, 123.
- Ousado Amor — Isaías Saad: F#, 128.
- Quem É Esse? — Julliany Souza: F#, 105.
- Se Eu Não Te Ouvir — Sarah Farias: C, 153.
- Acalma Meu Coração — Anderson Freire: B, 93. A equivalência com “Acalma o Meu Coração” está explícita no coletor.
- Um Novo Dia — Get Worship: F#, 253. Resultados duplicados com o mesmo endereço contam uma vez.

Os números são marcações HTML, não uma auditoria musical. O leitor pode reconhecer acordes adicionais que estavam como texto na fonte. Foi trazido o conteúdo completo disponível em cada bloco da fonte; não foi conferida equivalência nota a nota com outros arranjos/gravações, nem disponibilidade de versões simplificadas.

## Arquivos privados gerados

Fora do checkout e do deploy:

- `C:\Users\HUAN\AppData\Local\LouvorLivre\importacoes\piloto-cifralize-10-autorizado.csv`
- `C:\Users\HUAN\AppData\Local\LouvorLivre\importacoes\piloto-cifralize-10-autorizado.relatorio.json`

O CSV contém as nove cifras, metadados e fonte. O relatório contém apenas resultados, motivos de pendência e contagens. Não são backups de substituição do acervo.

## Repetir com outra lista autorizada

Na pasta `site`, com Python 3.9+ e acesso à internet:

```powershell
python scripts/importar_cifralize.py --lista "..\Repertorio das 200 musicas\Conferencia das 200 musicas.csv" --saida "C:\Users\HUAN\AppData\Local\LouvorLivre\importacoes\novo-lote.csv" --limite 10 --autorizado
```

Escolha um nome novo: o comando não sobrescreve saídas existentes. Aceita CSV UTF-8 separado por ponto e vírgula, colunas `titulo` e `artista` (ou `artista conforme o PDF`). O limite é de até 500 registros por execução, mas não amplie o piloto sem conferir a lista e seu escopo de autorização. As chamadas são sequenciais, com pausa; falhas e casos ambíguos viram pendências, sem troca automática de artista. Menções a capotraste exigem conferência antes de importar; o coletor não inventa tom ou formas.

No Louvor: **Minha biblioteca → Importar e organizar músicas → Importar cifras em lote**. Selecione o CSV e confira a prévia. É uma seleção por lote, não por música. Cifras completas existentes são preservadas; referências com título e artista iguais podem ser completadas. Ao completar referência com cifra da fonte, o capo é zerado para não herdar uma posição incompatível.

## Uso privado e atribuição

O importador salva `privateChartSource` com a URL original e o escopo `church-private`. O leitor apresenta a fonte e o uso interno. As cifras marcadas são excluídas das opções de publicação em lote, e a função de publicação individual/compartilhada recusa essas músicas antes de enviar conteúdo. O lote totalmente privado não oferece publicação após importar. Os dados continuam compatíveis com backup e estado privado da banda; não foi feito deploy nem importação em banda de produção.

## Validação executada

- `python -m unittest discover -s scripts -p test_importar_cifralize.py`: 4 testes passando, incluindo espaços/acentos, HTML truncado, correspondência por artista e restrição de origem.
- `npm.cmd test`: build e 154 testes passando no primeiro ciclo da implementação, incluindo CSV com fonte e recusa de publicação privada.
- Navegador: nove registros selecionados na prévia e nove importados. Biblioteca isolada passou de três exemplos para doze músicas; nenhuma música real anterior foi substituída.
- Todas as nove páginas do leitor renderizaram o conteúdo sem iframe. A soma de caracteres e checksum FNV-1a do texto renderizado corresponderam ao CSV em nove de nove casos, desconsiderando apenas separadores de linha e linhas vazias que o leitor representa estruturalmente. Isso confere a integridade do transporte do texto, não a correção musical da fonte.
- Deserto: transposição de B para C e retorno a B testados na interface.
- Recarga: as doze músicas permaneceram. Repetir o mesmo CSV deixou as nove já existentes desmarcadas. A tela de publicação em lote ofereceu apenas os três exemplos locais, sem as nove cifras privadas.

O ambiente de teste usa origem local separada da biblioteca habitual. O coletor e o CSV permitem repetir o procedimento sem coleta manual, mas ainda não foi criado um botão de busca/coleta dentro do aplicativo.
