# Limpeza do repositório — etapa 1 (relatório)

Gerado por análise de referências em build.js, imports, testes e configs. `Louvor.html` e `dist/` são gerados pelo build e ignorados pelo Git — fora da tabela. Nenhum arquivo foi apagado ou movido.

| Arquivo | Para que serve | Quem usa | Decisão sugerida | Risco |
|---|---|---|---|---|
| `.dockerignore` | Configuração da ferramenta/plataforma | ferramenta correspondente | manter | alto se apagar |
| `.env.example` | Configuração da ferramenta/plataforma | ferramenta correspondente | manter | alto se apagar |
| `.gitattributes` | Configuração da ferramenta/plataforma | ferramenta correspondente | manter | alto se apagar |
| `.gitignore` | Configuração da ferramenta/plataforma | ferramenta correspondente | manter | alto se apagar |
| `.npmrc` | Configuração da ferramenta/plataforma | ferramenta correspondente | manter | alto se apagar |
| `.vercelignore` | Configuração da ferramenta/plataforma | ferramenta correspondente | manter | alto se apagar |
| `AGENTS.md` | Documentação | ninguém encontrado | mover para docs/ (exceto README/PROJETO/AGENTS) | baixo |
| `ANALISE-LOUVOR-STUDIO.md` | Documentação | ninguém encontrado | mover para docs/ (exceto README/PROJETO/AGENTS) | baixo |
| `Abrir-Louvor.cmd` | Sem referência encontrada | ninguém encontrado | investigar/apagar (aprovar antes) | médio |
| `CORRECOES-PRIORIDADES.md` | Documentação | ninguém encontrado | mover para docs/ (exceto README/PROJETO/AGENTS) | baixo |
| `DEPLOY.md` | Documentação | INTEGRACAO-CIFRALIZE.md | mover para docs/ (exceto README/PROJETO/AGENTS) | baixo |
| `DESIGN.md` | Documentação | app-pages.css, medley.css, song-screen.css | mover para docs/ (exceto README/PROJETO/AGENTS) | baixo |
| `Dockerfile` | Usado por outros arquivos | sdd/specs/008-limpeza-repositorio.md | manter | médio |
| `FONTES-GRATUITAS-CIFRAS.md` | Documentação | ninguém encontrado | mover para docs/ (exceto README/PROJETO/AGENTS) | baixo |
| `IMPORTACAO-CIFRALIZE.md` | Documentação | FONTES-GRATUITAS-CIFRAS.md, PILOTO-10-CIFRAS.md | mover para docs/ (exceto README/PROJETO/AGENTS) | baixo |
| `INTEGRACAO-CIFRALIZE.md` | Documentação | FONTES-GRATUITAS-CIFRAS.md, IMPORTACAO-CIFRALIZE.md, PILOTO-10-CIFRAS.md | mover para docs/ (exceto README/PROJETO/AGENTS) | baixo |
| `LEITOR-RECURSOS.md` | Documentação | ninguém encontrado | mover para docs/ (exceto README/PROJETO/AGENTS) | baixo |
| `LICENSE` | Usado por outros arquivos | vendor/soundtouch-core/README.md, vendor/soundtouch-core/package.json, vendor/soundtouch-lanczos/package.json | manter | médio |
| `PESQUISA-IMPORTACAO-CIFRAS.md` | Documentação | ninguém encontrado | mover para docs/ (exceto README/PROJETO/AGENTS) | baixo |
| `PILOTO-10-CIFRAS.md` | Documentação | ninguém encontrado | mover para docs/ (exceto README/PROJETO/AGENTS) | baixo |
| `PROJETO.md` | Documentação | AGENTS.md, sdd/specs/008-limpeza-repositorio.md | mover para docs/ (exceto README/PROJETO/AGENTS) | baixo |
| `README.md` | Documentação | AGENTS.md, vendor/soundtouch-core/README.md, vendor/soundtouch-core/package.json | mover para docs/ (exceto README/PROJETO/AGENTS) | baixo |
| `account-auth.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `account-page.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `api.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `app-pages-service.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `app-pages.css` | Estilos | build.js | juntar (spec 007) | médio |
| `app-screen.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `app-shell.css` | Estilos | build.js | juntar (spec 007) | médio |
| `app.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `apple-touch-icon.png` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `audio-edit.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `audio-edit.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `audio-metadata.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `audio-metadata.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `band-dashboard.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `band-notes.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `band-publication.js` | Usado por outros arquivos | band-publication.test.js, catalog-server.js, church-sharing.js | manter | médio |
| `band-publication.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `band-server.js` | Usado por outros arquivos | LEITOR-RECURSOS.md, account-auth.test.js, band-publication.test.js | manter | médio |
| `band-server.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `band-session-regression.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `batch-charts.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `batch-charts.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `build.js` | Usado por outros arquivos | LEITOR-RECURSOS.md, package.json, ui-contract.test.js | manter | médio |
| `catalog-server.js` | Usado por outros arquivos | private-publication.test.js, band-server.js | manter | médio |
| `category-bulk.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `chart.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `chord-finder.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `church-access.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `church-collection.css` | Estilos | build.js | juntar (spec 007) | médio |
| `church-sharing.js` | Usado por outros arquivos | church-sharing.test.js, band-server.js | manter | médio |
| `church-sharing.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `cifralize-repertoire.json` | Usado por outros arquivos | cifralize-server.js | manter | médio |
| `cifralize-server.js` | Usado por outros arquivos | cifralize-server.test.js, band-server.js | manter | médio |
| `cifralize-server.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `cifralize-ui.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `cloud-storage.js` | Usado por outros arquivos | cloud-storage.test.js, api/index.js, scripts/migrate-local-to-cloud.js | manter | médio |
| `cloud-storage.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `community.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `cult-audio.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `cult-audio.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `cult-offline.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `cult-offline.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `cult-plan-server.js` | Usado por outros arquivos | band-server.js | manter | médio |
| `cult-plan-sync.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `cult-plan-sync.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `cult-print.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `cult-print.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `cult-ready.css` | Estilos | sdd/specs/008-limpeza-repositorio.md | juntar (spec 007) | médio |
| `cult-ready.js` | Usado por outros arquivos | sdd/specs/008-limpeza-repositorio.md | manter | médio |
| `cult-song-server.js` | Usado por outros arquivos | band-server.js | manter | médio |
| `cult-song-sync.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `cult-song-sync.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `cult-sync-server.js` | Usado por outros arquivos | band-server.js | manter | médio |
| `cult-sync-ui.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `cult-sync.css` | Estilos | build.js | juntar (spec 007) | médio |
| `cult-sync.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `cult-sync.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `design.css` | Estilos | build.js | juntar (spec 007) | médio |
| `editor.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `guide-api.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `guide-contract.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `guide-recognition.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `guide-recognition.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `guitar-guide.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `guitar-lesson.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `home-routes.test.js` | Teste automatizado | LEITOR-RECURSOS.md | manter | baixo |
| `icon-192.png` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `icon-512.png` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `import-paste.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `import-paste.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `index.html` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `live-sync.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `local.js` | Usado por outros arquivos | package.json, sdd/specs/008-limpeza-repositorio.md | manter | médio |
| `manifest.webmanifest` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `medley-service.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `medley-service.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `medley.css` | Estilos | build.js | juntar (spec 007) | médio |
| `mobile-rehearsal.css` | Estilos | build.js | juntar (spec 007) | médio |
| `music-practice.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `musician-panel.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `offline-band.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `offline-band.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `offline-sw.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `offline-sw.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `open-import.js` | Usado por outros arquivos | band-server.js | manter | médio |
| `open-import.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `open-plans.js` | Usado por outros arquivos | cult-plan-server.js, band-server.js | manter | médio |
| `open-plans.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `open-songs.js` | Usado por outros arquivos | band-server.js | manter | médio |
| `open-songs.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `package-core.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `package-lock.json` | Configuração da ferramenta/plataforma | ferramenta correspondente | manter | alto se apagar |
| `package-ui.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `package-upload.css` | Estilos | build.js | juntar (spec 007) | médio |
| `package-upload.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `package-upload.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `package.json` | Usado por outros arquivos | vendor/soundtouch-core/package.json, sdd/specs/008-limpeza-repositorio.md | manter | médio |
| `package.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `plan-materials.js` | Usado por outros arquivos | open-plans.js, plan-materials.test.js | manter | médio |
| `plan-materials.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `playlist-folders.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `portable-service.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `portal.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `preparation.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `preparation.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `print-chart.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `print-collection.js` | Usado por outros arquivos | church-sharing.js, print-collection.test.js | manter | médio |
| `print-collection.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `print-layout.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `print-layout.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `print-source.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `print-studio-layout.css` | Estilos | build.js | juntar (spec 007) | médio |
| `print-studio.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `private-publication.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `public-catalog.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `public-catalog.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `pwa-chord-finder.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `pwa-install.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `qa-fixes.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `react-app-pages.jsx` | Usado por outros arquivos | LEITOR-RECURSOS.md | manter | médio |
| `react-medley.jsx` | Sem referência encontrada | ninguém encontrado | investigar/apagar (aprovar antes) | médio |
| `react-navigation.jsx` | Sem referência encontrada | ninguém encontrado | investigar/apagar (aprovar antes) | médio |
| `react-slot.jsx` | Sem referência encontrada | ninguém encontrado | investigar/apagar (aprovar antes) | médio |
| `react-song.jsx` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `reader-insets.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `reader-local-settings.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `reader-routes.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `reader-scroll.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `reader-scroll.test.js` | Teste automatizado | LEITOR-RECURSOS.md | manter | baixo |
| `reader-theory.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `reader-tone.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `reader-tools.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `reader-workbench.css` | Estilos | build.js | juntar (spec 007) | médio |
| `reader-workbench.test.js` | Teste automatizado | LEITOR-RECURSOS.md | manter | baixo |
| `reader-zoom.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `reader-zoom.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `reaper.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `reconcile.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `recovery-history.css` | Estilos | build.js | juntar (spec 007) | médio |
| `recovery-history.js` | Usado por outros arquivos | cult-plan-server.js, cult-song-server.js, cult-sync-server.js | manter | médio |
| `recovery-history.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `recovery-ui.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `rehearsal.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `repertoire-performance.css` | Estilos | build.js | juntar (spec 007) | médio |
| `repertoire-performance.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `repertoire-performance.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `sample-bank.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `sample-bank.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `search-account.css` | Estilos | build.js | juntar (spec 007) | médio |
| `search-history-server.js` | Usado por outros arquivos | band-server.js | manter | médio |
| `search-history-server.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `search-page.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `setlist-copies.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `setlist-copies.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `setlist-model.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `setlist-server.js` | Usado por outros arquivos | band-server.js | manter | médio |
| `setlist-store.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `setlist-sync.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `shared-access.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `shared-list-cache.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `shared-list-cache.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `shared-mix.js` | Usado por outros arquivos | open-songs.js | manter | médio |
| `shared-mix.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `shared-plans-ui.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `shared-plans.css` | Estilos | build.js | juntar (spec 007) | médio |
| `shared-studio-sequence.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `shared-studio-sequence.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `shared-studio.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `simplified-chart.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `site-admin-recovery.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `site-navigation-admin.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `site-navigation-model.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `site-navigation-server.js` | Usado por outros arquivos | band-server.js, site-pages-server.js | manter | médio |
| `site-pages-server.js` | Usado por outros arquivos | band-server.js | manter | médio |
| `site-pages-server.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `site-pages.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `song-categories-server.js` | Usado por outros arquivos | band-server.js | manter | médio |
| `song-categories-server.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `song-details.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `song-details.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `song-editor-layout.css` | Estilos | build.js | juntar (spec 007) | médio |
| `song-identity.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `song-identity.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `song-links.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `song-order.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `song-order.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `song-screen.css` | Estilos | build.js | juntar (spec 007) | médio |
| `song-screen.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `song-search.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `song-search.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `storage-recovery.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `store.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `studio-beat-grid.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `studio-beat-grid.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `studio-blocks.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `studio-blocks.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `studio-click.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `studio-core.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `studio-export.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `studio-media.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `studio-media.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `studio-pitch-ui.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `studio-pitch.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `studio-pitch.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `studio-removal.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `studio-sharing.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `studio-timeline.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `studio-tools.js` | Usado por outros arquivos | sdd/specs/008-limpeza-repositorio.md | manter | médio |
| `studio-tools.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `studio.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `studio.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `style.css` | Estilos | build.js | juntar (spec 007) | médio |
| `supabase-auth.js` | Usado por outros arquivos | DEPLOY.md, api/index.js | manter | médio |
| `team-schedule.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `team-schedule.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `test-editor-helper.js` | Usado por outros arquivos | cult-plan-sync.test.js, cult-song-sync.test.js, cult-sync.test.js | manter | médio |
| `ui-contract.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `vercel.json` | Usado por outros arquivos | DEPLOY.md, sdd/specs/008-limpeza-repositorio.md | manter | médio |
| `visual-effects.css` | Estilos | build.js | juntar (spec 007) | médio |
| `visual.css` | Estilos | build.js | juntar (spec 007) | médio |
| `voice-commands.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `voice-commands.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `voice-guide-core.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `voice-guide.test.js` | Teste automatizado | node --test (npm test) | manter | baixo |
| `worker.js` | Módulo do cliente (entra no build) | build.js | manter | alto se apagar |
| `workspace-polish.css` | Estilos | build.js | juntar (spec 007) | médio |
