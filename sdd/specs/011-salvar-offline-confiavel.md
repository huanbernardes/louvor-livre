# 011 — Salvar offline confiável
status: aprovada (autorização de Huan via BOSS, 31/12/2026) — implementação local, sem publicação

## Objetivo
Só confirmar “salvo offline” quando cifras, ajustes e áudios aplicáveis estiverem realmente persistidos no aparelho; mostrar erros sem mensagem de sucesso e dizer explicitamente o que aconteceu com o áudio.

## Usuários
Músicos que preparam um repertório/culto no celular para usar sem internet.

## Comportamento
- Remover de `qa-fixes.js` o botão “Salvar offline” que apenas registra o service worker e faz três `fetch` sem conferir `response.ok` nem persistência; ele não pode existir em `#cultos` nem `#setlists`.
- Expor a preparação real já existente (`cult-ready.js` + `prepareCult` + `cultOffline.prepare` + `cultAudioCache` + `offlineEnsureShell`) na página de detalhe do repertório compartilhado (`#cultos/<id>`), montada uma vez por render, com `disposeCultPreparation()` ao sair. Incluir `cult-ready.js` e `cult-ready.css` no build (`build.js`). Não criar um segundo fluxo de cópia offline nem alterar o formato dos dados/snapshots.
- O painel “Pronto para o culto” deve mostrar, por música, estado textual e visual: aguardando, conferindo, baixando (progresso quando houver), **com áudio** (N faixas carregadas e conferidas), **sem multitrack** (letra/cifra pronta, explicitando que não há áudio), ou **erro** com o motivo. “Ao vivo · sem multitrack” pode ser mantido como estado `live`, desde que o texto deixe claro que não há áudio para baixar.
- Fluxo ativo (“Preparar para usar offline”/“Atualizar preparação offline”): buscar o plano e manifestos atuais na rede; baixar, verificar e gravar cada faixa com `cultAudioCache`; gravar o snapshot (`cultOffline.prepare`) conferindo leituras/assinaturas; só então mostrar “Pronto para tocar — disponível sem internet neste aparelho.” e `data-ready="true"`.
- Nenhum sucesso parcial ou total pode ser anunciado se: algum `fetch`/manifesto/plano falhar (`!response.ok`), alguma faixa faltar/estiver truncada/inválida, o limite de 1 GB for atingido, a gravação IndexedDB/cache falhar, o plano/faixas/tom/capo mudarem durante o processo, o repertório estiver vazio, ou houver ajustes locais pendentes de sincronizar que impeçam a atualização. Nesses casos o painel fica `data-ready="false"` e mostra mensagem de erro/estado pendente, sem a frase de sucesso.
- Áudio explícito: o resumo final e cada linha dizem se há áudio preparado, se a música não tem multitrack ou se o áudio falhou. Não afirmar “áudio salvo” para estado `live` ou erro.
- Ao abrir a página do repertório, a inspeção (`inspect`) só pode confirmar “disponível sem internet” após verificar que o snapshot salvo corresponde ao plano e que os manifestos/arquivos continuam íntegros (comportamento existente); não baixa áudios nessa inspeção. Se não houver cópia, mostrar que ainda precisa preparar.
- Cancelamento interrompe o que falta e não apaga o já concluído; a mensagem não pode dizer que ficou pronto. Erros de permissão/HTTPS/service worker aparecem com texto claro, sem sucesso.
- “Remover cópias offline deste aparelho” continua removendo apenas as cópias de culto/áudio e informando o resultado real.
- Mensagens e estados devem ser acessíveis (`role="status"` no status, botões com tipo, foco visível) e caber em 320–390 px sem rolagem horizontal.

## Fora de escopo
- Offline de setlists pessoais/locais que não têm plano compartilhado no servidor; não simular sucesso para elas. Não criar novos fluxos de conta/offline.
- Aumentar limite de 1 GB, mudar formato de snapshot ou sincronização de conflitos (spec 014 cobre validação dos fluxos existentes).

## Critérios de aceite
- [ ] Botão falso removido; página `#cultos/<id>` monta o painel real; `cult-ready.js`/`cult-ready.css` entram no build; teste automatizado confirma presença no HTML gerado e ausência do antigo confirm/fetch em `qa-fixes.js`.
- [ ] Testes existentes de `prepareCult`/`cultOffline` continuam passando e cobrem os casos de áudio pronto, sem multitrack, erro/arquivo inválido e cancelamento; adicionar teste para distinção explícita de estado com/sem áudio se necessário.
- [ ] Revisão mostra que qualquer falha de rede/HTTP/gravação/validação termina com `data-ready="false"` e sem mensagem de sucesso; sucesso só depois de `cultOffline.prepare` concluir.
- [ ] `npm test` sem falhas; nenhum teste apagado/afrouxado.
- [ ] Limitação registrada: persistência/Service Worker reais dependem de HTTPS/localhost e navegador; não alegar teste em aparelho físico.

## Evidências de origem
- `qa-fixes.js:85–115`; `cult-ready.js:3–39`; `cult-audio.js:38–76`; `cult-offline.js:35–50`; `offline-band.js:18–24`; `offline-sw.js:4–10`; `build.js:6` (cult-ready ausente); achado CMO/QA/CTO de 31/12/2026.
