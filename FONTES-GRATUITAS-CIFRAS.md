# Fontes gratuitas para integrar letras e acordes

**Resultado atual:** integração HTML autorizada disponível por botão no Louvor, 66 cifras únicas da lista de 200 obtidas e importadas no ambiente local privado. Veja [integração e limites](INTEGRACAO-CIFRALIZE.md). As pesquisas e o piloto abaixo são históricos.

Atualização após autorização apresentada pelo usuário: a coleta HTML foi implementada e o piloto obteve nove de dez cifras no Cifralize, importadas no Louvor local isolado. Veja [resultado, execução e limites](IMPORTACAO-CIFRALIZE.md). As conclusões abaixo registram a pesquisa anterior à autorização e os limites dos endpoints públicos.

Pesquisa em 16/12/2026. Escopo: fonte gratuita, conteúdo completo, acesso automático e condições de reutilização, com atenção ao repertório brasileiro já listado. Nenhuma cifra protegida foi copiada/importada, nenhum contato foi enviado e nenhum código da aplicação foi alterado.

## Conclusão

Não foi confirmada uma fonte que satisfaça simultaneamente esses requisitos para o repertório moderno brasileiro da lista. WorshipCommons oferece catálogo técnico consumível e direitos registrados por música, mas cobertura portuguesa cifrada muito limitada. Cifralize tem cobertura mais próxima e integração anunciada oficialmente, mas incorporação externa não validada e licença para copiar o acervo não encontrada.

## WorshipCommons

- [Documentação oficial](https://support.churchapps.org/docs/worship-commons/) descreve biblioteca gratuita, cifras, letras e exportação.
- [Repositório de conteúdo](https://github.com/ChurchApps/WorshipCommonsContent), [guia do acervo](https://github.com/ChurchApps/WorshipCommonsContent/blob/main/LIBRARY.md) e [catálogo JSON](https://raw.githubusercontent.com/ChurchApps/WorshipCommonsContent/main/catalog.json) fornecem base concreta para importação automática sem copiar/colar. GET do catálogo testado sem login pelo agente de pesquisa.
- Amostra desta consulta: 1.346 registros, 32 em português. Apenas dois dos 32 possuem marcações de acordes inline no campo ChordPro (heurística de presença de acordes, não auditoria musical): Marchando vem Jesus! e Tú És Fiel, Senhor. Os demais 30 não têm essas marcações.
- Não foram encontrados no catálogo os títulos/artistas modernos verificados: Bênçãos Que Não Têm Fim/Isadora, Deserto/Maria Marçal, Raridade/Anderson Freire, Bondade de Deus, Ousado Amor, Gratidão/FHOP.
- Direitos devem ser filtrados por música, tradução e arranjo, consultando [registro de licenças](https://github.com/ChurchApps/WorshipCommonsContent/blob/main/licenses/licenses.json) e song.json. A licença MIT do software não libera todas as músicas.
- O projeto avisa que avaliações de domínio público são baseadas nos EUA. Nos dois exemplos portugueses cifrados, a documentação consultada não demonstrou liberação específica da tradução para o Brasil; não aprová-los automaticamente apenas pela etiqueta PD.

## Cifralize

### Verificação da API sem iframe — 16/12/2026

Teste HTTP dos endpoints documentados, usando Gratidão/FHOP; nenhuma letra/cifra foi salva:

| Requisição | Resposta observada |
| --- | --- |
| `/search?q=Gratidao&format=json` | HTTP 200, JSON; grupos songs/artists/playlists. |
| `/autocomplete?q=Gratidao` | HTTP 200, JSON com os mesmos grupos. |
| `/florianopolis-house-of-prayer-fhop-music/gratidao` com `Accept: application/json` | HTTP 406; representação JSON da música não disponibilizada nesse teste. |
| `/embed/florianopolis-house-of-prayer-fhop-music/gratidao` com `Accept: text/html` | HTTP 200, HTML, X-Frame-Options SAMEORIGIN. |

Os resultados de música na busca/autocomplete contêm somente os campos `artist_name`, `bpm`, `embed_url`, `genre`, `id`, `key`, `title`, `url`, `views`. Não contêm letra, acordes completos ou ChordPro. A busca encontrou Gratidão/FHOP corretamente.

A ausência de cabeçalho CORS nas respostas consultadas também significa que uma chamada fetch direta de outro site não foi demonstrada; uma chamada servidor-servidor não depende de CORS. X-Frame-Options não bloqueia chamadas de API. Portanto, o bloqueio do iframe não demonstra impossibilidade de API, mas o contrato documentado e as respostas testadas não fornecem o conteúdo completo como dados. Não foram enumeradas rotas privadas/não documentadas. Ler e extrair o HTML completo da página seria um extrator de página, não o endpoint de conteúdo JSON documentado que se pretendia verificar.

### Validação real no navegador — 16/12/2026

- Documentação aberta no navegador e oferta de incorporação confirmada visualmente.
- O endereço `https://www.cifralize.com.br/embed/florianopolis-house-of-prayer-fhop-music/gratidao` abriu diretamente no navegador e exibiu título, artista e conteúdo da cifra.
- Uma página HTTP local isolada em `http://127.0.0.1:4189/`, sem CSP, tentou carregar a cifra por iframe. O navegador exibiu `chrome-error://chromewebdata/` no quadro e “A conexão com www.cifralize.com.br foi recusada”.
- Repetido com dois quadros: domínio sem www, exatamente como a documentação, e domínio com www. Ambos exibiram a conexão recusada. O Louvor não participava do teste; portanto, alterar seu leitor não resolve essa reprodução mínima.
- Após o teste visual, GET independente retornou HTTP 200 e `X-Frame-Options: SAMEORIGIN`, sem `Content-Security-Policy` na resposta consultada. Esse cabeçalho explica o bloqueio de incorporação em origem diferente.
- Resultado: acesso direto funciona, incorporação externa não funciona no teste atual. Não foi implementada uma integração de produção nem raspagem/proxy para contornar o bloqueio. O servidor temporário de diagnóstico foi encerrado. Nenhum dado real do Louvor foi alterado.
- Reprodutor sem letras/cifras copiadas: `diagnosticos/cifralize-embed.html`. Na pasta `site`, execute `python -m http.server 4189 --bind 127.0.0.1 --directory diagnosticos` e abra `http://127.0.0.1:4189/cifralize-embed.html`. A evidência de sucesso futuro será ver a cifra dentro do quadro, não apenas abrir a página externa.
- Para avançar na modalidade documentada, o provedor precisa permitir a incorporação externa no endpoint `/embed` (configuração coerente dos cabeçalhos de resposta). Não foi enviado contato ao provedor. Mesmo com o embed liberado, isso seria leitura online; armazenamento local/offline depende de autorização e interface próprias.

- [Sobre](https://www.cifralize.com.br/about) apresenta plataforma gratuita e convida integrações. [Documentação](https://www.cifralize.com.br/docs) anuncia busca JSON, autocomplete e incorporação por iframe, sem autenticação.
- Teste real por requisição HTTP, sem salvar conteúdo: `/search?q=...&format=json` retornou HTTP 200 e metadados de correspondências para Gratidão/FHOP, Deserto/Maria Marçal e Bondade de Deus/Isaías Saad. A consulta web isolada falhou; as requisições HTTP feitas em Python responderam.
- Teste do endereço de incorporação de Gratidão retornou HTTP 200, título correto e `X-Frame-Options: SAMEORIGIN`. Esse cabeçalho impede incorporação em origem diferente nos navegadores que o aplicam. Requisições posteriores com cliente padrão retornaram HTTP 403. Portanto não declarar integração funcional, nem remover/contornar as restrições do serviço.
- A documentação confirma a oferta de incorporação, mas não foi encontrada licença explícita para baixar/copiar o catálogo inteiro e armazená-lo offline em outro aplicativo. A página de código-fonte aponta genericamente para github.com, sem repositório específico verificável por esse link.
- Candidato mais próximo em cobertura: precisa confirmar com o responsável o funcionamento externo do embed e as condições de armazenamento, caso se deseje importar. Nenhum contato foi enviado.

## Outras fontes verificadas

- [Saltério de Genebra em português](https://salteriodegenebra.com.br/): material declarado CC0, letras DOCX e partituras MusicXML/MuseScore/PDF. Não foi confirmado acervo de cifras com acordes alinhados; não equivale ao repertório moderno solicitado.
- [Open Hymnal](https://openhymnal.org/) oferece fontes ABC e partituras em lote. [Condições](https://openhymnal.org/copying.html) variam por obra e partem do domínio público dos EUA. É material de hinário; não foi validado como fonte de cifras brasileiras modernas prontas.
- [SongSelect](https://ccli.com/global/en/songselect): acesso gratuito não libera cifras do catálogo moderno inteiro; recursos gratuitos de domínio público não comprovam integração automática gratuita para o Louvor.

## Próxima decisão técnica

WorshipCommons pode servir como fonte complementar com filtro de licença, idioma e acordes reais. Cifralize merece avaliação como leitor online incorporado se o provedor corrigir/liberar a incorporação externa; esse fluxo dependeria de internet e não equivale a biblioteca local offline. Nenhuma das alternativas está implementada no Louvor nesta pesquisa.
