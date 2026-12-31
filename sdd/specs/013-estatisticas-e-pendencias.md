# 013 — Estatísticas corretas e pendências de preparação visíveis
status: entregue (31/12/2026) — implementada pelo DEV do OpenBot, validada e publicada por Muse a pedido de Huan

## Objetivo
Mostrar na Administração os números reais do acervo compartilhado e deixar visíveis as pendências de preparação, sem confundir falha de leitura com acervo vazio.

## Usuários
Líder/administrador que confere o acervo e prepara os próximos encontros.

## Comportamento
- Corrigir a leitura em `statsPage` (`team-schedule.js`): `sharedList('/church/home')` devolve envelope `{data:{title,uploads,songs}, offline, ...}`; extrair as músicas de `data.data.songs` (aceitando também `data.songs` caso algum caminho legado devolva direto, sem duplicar). Se não houver lista válida (payload ausente/malformado), mostrar mensagem de erro (“Não foi possível ler o acervo…”), **não** “0 músicas”. Lista vazia real (`[]`) pode mostrar 0 músicas.
- Totais e rankings calculados só a partir dessa lista: total de músicas (igual ao tamanho da lista retornada), por categoria (agrupando “Sem categoria” quando faltar), tons mais usados, artistas mais presentes, contagem de músicas com áudio/multitrack (`audioCount > 0`). Funcionar também com a cópia em cache quando offline, como `sharedList` já faz.
- Seção visível **“Pendências de preparação”** (título/ação claros, não apenas uma linha de rodapé):
  - **Sem tom**: músicas sem `key`/tom definido (impacta transposição/leitura). Mostrar quantidade; listar nomes (até 10) com link para a música no acervo (rota compatível com o acervo compartilhado, ex.: `#musicas/<id>`; usar o mesmo padrão que abre a música no contexto do acervo). Se zero, dizer que não há pendência nesse grupo.
  - **Sem artista**: músicas sem `artist` (ou vazio). Quantidade + lista com links (até 10).
  - **Sem categoria**: músicas sem `category` válida (aparecem como “Sem categoria”). Quantidade + lista com links (até 10).
  - Se houver mais que o limite, indicar o total real (“e mais N…”), sem omitir a contagem total.
- “Com áudio/multitrack” aparece como informação separada; **não** tratar música sem áudio como pendência de cadastro/erro (o acervo pode não ter multitracks). O total de “Sem tom”/“Sem artista”/“Sem categoria” deve bater com o payload; nada de números fixos.
- Quando não houver nenhuma pendência, mostrar estado positivo explícito (“Nenhuma pendência de preparação encontrada.”). Manter acessibilidade: títulos `h3`, listas `ul`, links com nome da música, sem depender só de cor.
- Carregamento/erro com `role="status"`/`aria-live` para leitor de tela; não mostrar “Carregando…” indefinidamente após erro.

## Fora de escopo
- Alterar o endpoint `/api/band/church/home` ou dados do acervo.
- Criar gráficos novos, persistir estatísticas ou alterar o painel de preparação do repertório (checklist de materiais já existente em `shared-plans-ui.js`).

## Critérios de aceite
- [ ] Teste automatizado (fixture com envelope `{data:{songs:[...]}}`) confirma total e contagens por categoria/tom/artista/áudio; um payload com 128 músicas (ex.: 1 sem tom, 0 com áudio) mostra 128 músicas e 1 sem tom, não 0.
- [ ] Teste confirma que payload ausente/malformado gera erro e não “0 músicas”; lista vazia gera 0.
- [ ] Pendências de preparação (sem tom, sem artista, sem categoria) renderizadas com contagem e links; áudio ausente não entra como pendência; “Sem tom” reflete o payload real.
- [ ] `npm test` sem falhas; nenhum teste apagado/afrouxado.
- [ ] Limitação registrada: números verificados com fixtures/cópia local; contagem contra produção depende de deploy e não é feita nesta missão.

## Evidências de origem
- `team-schedule.js:101–102,118–120`; `shared-list-cache.js:13–32`; `app.js:125`; protocolo observado pelo CMO em produção (0 músicas na tela contra 128 no GET público `/api/band/church/home`, 1 sem tom, 0 com `audioCount>0`), 31/12/2026.
