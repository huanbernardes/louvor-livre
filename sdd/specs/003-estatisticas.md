# 003 — Estatísticas do acervo
status: entregue (31/12/2026) — correção das estatísticas publicada na main; testes verdes. Complementada pela spec 013 (prevalece no escopo atual).
## Objetivo
Mostrar ao líder o retrato do acervo: total, categorias, tons mais usados,
artistas mais presentes, músicas com áudio e pendências de cadastro, sem
confundir falha de leitura com acervo vazio nem exibir cópia antiga como atual.

## Comportamento e definições (spec 013)
- Rota `#admin/estatisticas`; lê `/church/home` via `sharedList(..., {fresh:true})`,
  que aguarda a resposta atual e só cai para cópia armazenada em falha real,
  marcada como `offline`/`stale`. O envelope `{data:{songs}}` é extraído de
  `data.songs` (aceita também `{songs}` legado, sem duplicar). Qualquer coisa
  que não seja `Array.isArray(songs)` (campo ausente, `null`, JSON inválido,
  resposta não-ok, rede caída) é erro, nunca zero.
- Carregamento com `role="status"`/`aria-live="polite"` e `aria-busy`; erro com
  mensagem "Não foi possível ler o acervo…" e botão "Tentar novamente" que
  repete a carga; após um erro não fica "Carregando…".
- Se já havia cópia válida, erro ou cópia armazenada mantêm os últimos números
  identificados como desatualizados, com nova tentativa disponível.
- Evento `louvor-shared-updated` recarrega a tela somente se ela ainda estiver
  montada; respostas antigas de uma carga anterior não sobrescrevem a atual e
  outra rota nunca é alterada.
- **Total**: entradas válidas de `songs`, com IDs únicos quando presentes.
- **Por categoria**: agrupa `category` não vazio; vazio conta como
  `Sem categoria`; ordem por contagem decrescente e nome em `pt-BR`.
- **Tons mais usados**: agrupa `key` não vazio; sem tom fica fora da lista e em
  pendências; mesma ordem.
- **Artistas mais presentes**: agrupa `artist` não vazio; sem artista fica fora
  da lista e em pendências; mesma ordem. Rankings acima de 10 são rotulados
  como top 10.
- **Com áudio/multitrack**: `Number(audioCount) > 0`. É informação separada,
  não pendência de cadastro.
- **Pendências de preparação** (seção visível, títulos `h3`, listas `ul`, links
  `#musicas/<id>` com o nome por `textContent`): **Sem tom** (`!key.trim()`),
  **Sem artista** (`!artist.trim()`), **Sem categoria** (`!category.trim()`).
  Cada grupo mostra a contagem real, até 10 links e "e mais N…" quando houver
  mais; grupo zerado diz que não há pendência nele. Se não houver nenhuma,
  exibe "Nenhuma pendência de preparação encontrada." Também mostra quantas
  músicas têm ao menos uma pendência (contagem sobre os IDs únicos; os grupos
  se sobrepõem).
- O payload continua sem dados de conta; nenhum dado é persistido ou alterado.

## Critérios de aceite
- [x] Página na Administração com números reais do acervo (fixtures com envelope `{data:{songs}}`, inclusive 128 músicas → 128, 1 sem tom, 0 com áudio; `stats-page.test.js`).
- [x] Sem expor dados de conta.
- [x] Payload ausente/malformado e HTTP 403/500/rede geram erro e botão de nova tentativa, nunca "0 músicas"; lista vazia real mostra 0 e estado positivo (`stats-page.test.js`).
- [x] Pendências sem tom, sem artista e sem categoria com contagem e links; áudio ausente não é pendência; limite de 10 + total real (`stats-page.test.js`).
- [x] Cópia armazenada/antiga identificada, snapshot anterior preservado em falha e resposta atual válida substitui a contagem antiga (`stats-page.test.js`, `shared-list-cache.test.js`).
- [x] Sem HTML injetado: títulos com `<` e `&` aparecem como texto (`stats-page.test.js`).
- [ ] Limitação: números verificados apenas com fixtures/cópia local; contagem contra produção depende de deploy e não foi feita nesta missão. Conferência visual em navegador fica para QA/UI-UX.
