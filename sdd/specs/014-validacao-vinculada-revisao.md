# 014 — Validação reproduzível vinculada à revisão
status: aprovada (autorização de Huan via BOSS, 31/12/2026) — implementação local, sem publicação

## Objetivo
Ter um comando único, reproduzível e sem dependências novas que execute a validação crítica por área (sessões concorrentes, offline/conflitos, contas/publicação privada e PWA) e produza um relatório vinculado exatamente à revisão e ao estado da árvore de trabalho.

## Usuários
CTO/QA/DEV e CI, para saber qual revisão foi realmente testada e com qual resultado.

## Comportamento
- Criar `scripts/validar-revisao.js` (ESM, Node 22, apenas builtins `node:child_process`, `node:crypto`, `node:fs`, `node:path`, `node:url`), executável por `npm run validar:revisao` (`node scripts/validar-revisao.js`). Sem instalar dependências novas.
- O script, a partir da raiz do repositório:
  1. Captura a revisão: `git rev-parse HEAD`, branch atual (`git rev-parse --abbrev-ref HEAD`) e um digest da árvore de trabalho que represente também alterações locais não commitadas (status porcelain, hash de `git diff --binary` e conteúdo dos arquivos não rastreados não ignorados). Se `dirty`, registrar `revision` como `<sha>+dirty` (ou campos separados `commit`, `dirty`, `worktreeDigest`), nunca apresentar um checkout sujo como revisão limpa. Se git não estiver disponível, registrar `commit:null` e `dirty:true` sem quebrar.
  2. Executa `node build.js` e falha se o build falhar; calcula SHA-256 dos artefatos gerados (`dist/public/index.html`, `dist/public/sw.js`, `Louvor.html`) e extrai a versão do shell (`const offlineShellVersion='<hex>'`) para o relatório.
  3. Descobre os `*.test.js` da raiz e particiona em grupos, sem duplicar arquivos, exigindo que estes arquivos existam nos grupos indicados:
     - **sessoes-concorrentes**: `band-server.test.js`, `cloud-storage.test.js`, `band-session-regression.test.js`, `shared-list-cache.test.js`, `setlist-sync.test.js`, `setlist-copies.test.js`, `live-sync.test.js` (o último criado pela spec 010).
     - **offline-conflitos**: `cult-offline.test.js`, `cult-audio.test.js`, `cult-sync.test.js`, `cult-plan-sync.test.js`, `cult-song-sync.test.js`, `offline-band.test.js`, `storage-recovery.test.js`.
     - **contas-publicacao-privada**: `account-auth.test.js`, `private-publication.test.js`, `band-publication.test.js`, `public-catalog.test.js`, `church-sharing.test.js`, `shared-access.test.js`, `batch-charts.test.js`.
     - **pwa**: `offline-sw.test.js`, `pwa-chord-finder.test.js`.
     - **demais**: todos os outros `*.test.js` da raiz (inclui o teste unitário do próprio script).
     Arquivo listado em um grupo não entra em “demais”; se um arquivo obrigatório faltar, o relatório marca falha explícita desse grupo.
  4. Para cada grupo executa `node --test --test-reporter=tap <arquivos do grupo>` (um processo por grupo), mede código de saída e faz parse do resumo TAP (últimas linhas `# tests`, `# pass`, `# fail`, `# skipped`, `# cancelled`); grupo sem nenhum teste ou com falha/cancelamento é falha. Usa o Node corrente (`process.execPath`), cwd na raiz.
  5. Depois dos testes, recalcula o digest da árvore e os hashes dos artefatos; se a árvore de origem ou os artefatos mudaram durante a execução, marca falha (“revisão/árvore alterada durante a validação”) para que o relatório nunca certifique outra revisão.
  6. Grava `dist/validacao-revisao.json` (sempre, inclusive em falha; `dist/` é descartável/ignorado) com: `schemaVersion`, `startedAt`, `durationMs`, `node`, `commit`, `branch`, `dirty`, `worktreeDigest`, `artifacts` (hashes + `shellVersion`), `areas` (id, label, arquivos, código de saída, contagens TAP), `totals` (soma de tests/pass/fail/skipped), `ok`. Imprime resumo legível e sai com código 0 só se tudo passou e a árvore/artefatos não mudaram.
- Exportar as funções puras do script (ex.: `parseTap`, `computeWorktreeDigest`, `groupTestFiles`) e só executar o fluxo principal quando chamado como script (`import.meta.url` vs `pathToFileURL(process.argv[1]).href`), para permitir teste unitário sem recursão.
- Criar `validacao-revisao.test.js` cobrindo, com arquivos temporários/fixtures descartáveis: parse TAP (pass/fail/skip), particionamento sem duplicatas e obrigatórios presentes, e que alteração de conteúdo de arquivo rastreado ou não rastreado muda o digest (em repo git temporário ou função injetável; sem tocar no repositório real).
- `.github/workflows/ci.yml`: substituir o passo de teste por `npm run validar:revisao` (o script já roda build + todos os `*.test.js`) e publicar o relatório como artefato de CI mesmo em falha (`actions/upload-artifact@v4`, caminho `dist/validacao-revisao.json`), mantendo permissões atuais.
- `npm test` continua funcionando como antes (não alterar `pretest`/`test`).

## Fora de escopo
- Instalar Playwright/Cypress ou serviços externos; rodar produção, Supabase real ou APIs pagas.
- Garantir que os testes existentes cubram tudo: o relatório certifica os testes que existem/forem adicionados nesta missão, não cobertura total.
- Commits, push, publicação ou alteração de branches remotas.

## Critérios de aceite
- [ ] `npm run validar:revisao` executa build e todos os `*.test.js` uma vez por grupo, gera `dist/validacao-revisao.json` com commit, `dirty`, `worktreeDigest`, hashes dos artefatos e resultados por área; sai 0 só com tudo aprovado.
- [ ] Rodar em árvore suja (situação desta missão) registra `dirty:true` e digest do diff/untracked, sem chamar de limpo; execução repetida sem mudanças mantém mesmos `commit`/`worktreeDigest`/hashes.
- [ ] Se um teste falha, o relatório marca `ok:false` e a área correta, com código de saída diferente de 0.
- [ ] Teste unitário do script passa e não dispara recursão; workflow de CI atualizado com upload do relatório.
- [ ] `npm test` continua passando sem alteração de semântica.

## Evidências de origem
- `package.json` (`pretest`/`test` com `build.js` e `node --test *.test.js`), `.github/workflows/ci.yml`, `build.js:1–40`; recomendação 5 do parecer CTO/QA e autorização de Huan via BOSS (31/12/2026).
