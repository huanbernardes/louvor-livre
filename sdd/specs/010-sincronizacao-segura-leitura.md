# 010 — Sincronização segura durante leitura e ensaio
status: aprovada (autorização de Huan via BOSS, 31/12/2026) — implementação local, sem publicação

## Objetivo
Aplicar mudanças do acervo sem interromper quem está lendo ou ensaiando e sem perder atualizações recebidas enquanto um diálogo está aberto.

## Usuários
Músicos lendo cifra, tocando, ensaiando ou com o estúdio/ensaio aberto; líder que acabou de editar o acervo.

## Comportamento
- `GET /api/band/church/home` passa a expor `revision` por música, calculada no servidor a partir do conteúdo público relevante ao leitor: título, artista, categoria, tom (`target`/`key`), `capo`, versão e todas as versões (`key` + cifra `pre`). A revisão muda se apenas a cifra ou apenas o capo mudar (inclusive mudança que vem do editor/sincronização) e não muda em leituras repetidas. Não inclui nem expõe `privateChartSource`, cifra privada ou dados internos; não muda o formato dos demais campos.
- `live-sync.js` usa `revision` na assinatura (além de id, título, tom, `capo` se presente, categoria e `audioCount`). Se `revision` não vier (servidor antigo em transição), a assinatura continua usando os campos disponíveis, sem quebrar.
- Ao detectar diferença: invalida os caches compartilhados e remove a cópia local de `/church/home`, registra a atualização como **pendente** e mostra um aviso discreto, não modal, sem roubar foco e sem repetir a cada 15 s. `invalidateSharedLists()` pode ser chamado já na detecção para que a próxima tela/navegação busque dados novos; a tela atual não é alterada.
- Aplicar automaticamente só quando for seguro: nenhum `dialog[open]` e a rota não é uma sessão ativa. São protegidas: `#musicas/<id>`, `#estudio...`, `#palco...`, `#publicada...`, `#setlist-song...`, `#sequencia...`, `#medley...`, `#montar-medley...`, `#medley-palco...`, `#imprimir...`, `#cultos/<id>/musica/<item>`, `#igreja/<token>/<songId>` e qualquer rota com leitor montado. Páginas de lista/início/busca/admin continuam aplicando automaticamente.
- Em página segura: invalida, `render()` uma vez e só então avança a assinatura aplicada. Aviso de atualização aplicada aparece uma vez.
- Em sessão ativa ou diálogo aberto: **não** chama `render()`/`disposeStudio()`; mantém a assinatura aplicada inalterada e guarda a última assinatura pendente. Deve haver nova tentativa em cada verificação periódica, ao fechar qualquer diálogo (`close` em captura) e ao navegar.
- Atualização recebida com diálogo aberto não se perde: ao fechar o diálogo em página segura, a atualização é aplicada (cache invalidado + render). Se outra atualização chegar antes de aplicar, a pendência é atualizada para a mais recente.
- Ao navegar (hashchange) com pendência, o `render()` da nova rota já usa o cache invalidado; `live-sync` não deve chamar `render()` duplicado. Se a rota de destino ainda for uma sessão ativa recém-montada, ela busca a versão atual e a pendência pode ser considerada aplicada; se a navegação não renderizar (ex.: mesmo hash), a pendência continua.
- Se os dados voltarem à assinatura aplicada antes de aplicar, a pendência é cancelada e o aviso removido. Falha de rede/não-ok mantém a assinatura anterior sem aviso de erro.
- `qa-fixes.js` e outros scripts não podem continuar fazendo `render()` próprio em mudança de acervo. O comportamento de continuidade da spec 005 (aviso discreto, sem interromper) passa a valer também para mudança de cifra e capo.

## Fora de escopo
- Atualizar em tempo real sem polling; WebSocket; mudar o intervalo de 15 s.
- Substituir a sessão aberta por outra versão da cifra mantendo rolagem/ensaio; a sessão atual permanece intacta até sair/aplicar com segurança.
- Refatorar sincronização de repertórios ou cult-sync.

## Critérios de aceite
- [ ] Revisão da lista muda só com alteração de cifra e só com alteração de capo; teste de servidor cobre os dois casos e garante que cifra privada não aparece na lista.
- [ ] Teste automatizado de `live-sync` com ambiente falso cobre: mudança em página segura aplica uma vez; em leitor/estúdio/palco não chama `render()` nem descarta sessão; diálogo aberto adia e aplica ao fechar; duas mudanças enquanto adiado resultam na mais recente; voltar ao estado original cancela pendência.
- [ ] Assinatura não avança enquanto a atualização está apenas pendente; falha de rede não altera estado.
- [ ] Nenhum teste existente apagado/afrouxado; `npm test` sem falhas.
- [ ] Limitações registradas: validação é por simulação/ambiente de teste; conferência visual/física fica com Designer/QA.

## Evidências de origem
- `live-sync.js:11–18,21`; `app.js:105–115`; `studio.js:53`; spec 005 `sdd/specs/005-visual-leitura-sync.md:8–9`; `church-sharing.js:37`; `cult-song-server.js:8–9`; achados QA/CTO no diagnóstico de 31/12/2026.
