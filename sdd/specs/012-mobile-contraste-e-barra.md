# 012 — Contraste, barra inferior e sobreposições no celular
status: aprovada (correções autorizadas por Huan via BOSS, 31/12/2026) — implementação local, sem publicação
Nota: esta spec cobre as correções focais de contraste/sobreposição. O gate de exemplo da spec 007 permanece como está; a aprovação atual não declara o exemplo da spec 007 aprovado.

## Objetivo
Corrigir contraste, truncamento, foco e sobreposições da barra inferior e do botão de voz no celular, preservando o leitor de cifra (cifra longa, acordes, rolagem, palco, Tom/Forma/Capo, dock, PDF).

## Usuários
Músicos usando o site no celular em tema claro e escuro, incluindo zoom 200% e navegação por teclado.

## Critérios do Designer (obrigatórios)
- Contraste de texto >= 4,5:1 e de ícones/indicador de foco >= 3:1 contra o fundo real, nos temas claro e escuro, para itens padrão, ativo, hover/foco e menu “Mais”. Medir os valores computados no build local; registrar razões encontradas. O estado atual deve ser indicado além da cor (marcador/barra/forma visível) **e** por `aria-current="page"`; não depender só de cor.
- Barra inferior padrão (`react-navigation.jsx`/`site-navigation-model.js`): nomes completos visíveis em até duas linhas, altura do item conforme o conteúdo, sem `white-space:nowrap` que force corte; nomes longos só podem truncar após 2 linhas, mantendo nome acessível completo (`title`/`aria-label`/texto acessível). Ícone da lupa (“Buscar”) inteiro, sem recorte, e botão central preservado.
- Barra personalizada (navegação configurável): preservar ordem, nome, ícone, URL/href, seleção/`aria-current` e o botão “Mais” com seus links. Não trocar itens nem URLs.
- Larguras CSS px: 320, 360, 390, 768, 1024, 1440; e zoom real 200% (avaliar largura útil e capturas). Não pode haver rolagem horizontal da página em nenhuma dessas larguras/zoom. Se a barra não couber, o excedente rola **somente dentro da barra**; todos os alvos de toque >= 44×44 px; item focado por teclado fica totalmente exposto (não cortado pelo contêiner/dock/teclado virtual).
- Reservar a altura real da barra/área segura no conteúdo (incluindo nomes em 2 linhas, barra de gestos e zoom), sem cobrir o último link/cartão. Atualizar `reader-insets.js`/variáveis conforme necessário.
- Teclado: Tab/Shift+Tab percorrem itens visíveis na ordem; Enter/Espaço ativam links/botões; “Mais” expande (`aria-expanded`) e mostra os links; Escape fecha o menu e devolve o foco ao botão “Mais”; foco visível em todos. O menu “Mais” não pode ser cortado pela borda/viewport em 320 px nem com zoom.
- Botão de voz (`#llFab`): não pode sobrepor barra inferior, links, dock do leitor nem conteúdo acionável em 390 px (e demais larguras); deve ficar acima da barra real usando a altura medida, não um valor fixo menor que a barra; reservar espaço no conteúdo para ele. Não ativar microfone ao carregar; rótulo acessível mantido.
- Regressão do leitor: cifra longa, acordes alinhados, modo palco, Tom/Forma/Capo, rolagem automática, dock de áudio e impressão/PDF continuam funcionando. Não alterar dados nem funções.

## Comportamento / implementação esperada
- `app-shell.css`: remover corte em linha única; permitir 2 linhas no rótulo; alvos >=44×44; rolagem horizontal interna com `scroll-padding`/foco visível interno; altura automática; indicador não-cromático no ativo; menu “Mais” posicionado dentro da viewport e com itens >=44 px.
- `design.css`/`app-pages.css`/`visual.css`: ajustar tokens de contraste que não atinjam as razões (conferir `--shell-muted`, `--shell-accent`, `--shell-selected`, botão de busca, menu Mais nos dois temas) sem quebrar o restante da UI.
- `qa-fixes.js` (FAB) + `reader-insets.js`/`visual.css`: publicar a altura real ocupada pela barra (e dock, quando houver) e posicionar `#llFab` e o espaçamento inferior a partir dela; impedir sobreposição em 390 px e zoom.
- `react-navigation.jsx`: manter marcação/ordem/URLs e `aria-current`; garantir expansão/Escape com retorno de foco e nomes acessíveis completos; se necessário, foco no primeiro item ao abrir “Mais”.
- Evitar `!important` novo desnecessário e não reescrever telas fora do escopo.

## Fora de escopo
- Aplicar a spec 007 inteira, trocar navegação, renomear/reordenar destinos ou mudar regras de dados.
- Redesign do leitor ou do modo palco.

## Critérios de aceite
- [ ] Medições de contraste (texto >=4,5:1; ícones/foco >=3:1) registradas para claro e escuro, com pares de cores e valores.
- [ ] Capturas/medições em 320, 360, 390, 768, 1024, 1440 e zoom 200% sem rolagem horizontal da página, sem truncamento antes de 2 linhas, sem lupa cortada, sem sobreposição da voz/barra e com alvos >=44×44.
- [ ] Navegação por teclado verificada (Tab/Shift+Tab, Enter/Espaço, Mais, Escape devolvendo foco); estado atual visível além da cor + `aria-current`.
- [ ] Barra personalizada preservada (ordem/nome/ícone/URL/seleção/Mais); navegação padrão com nomes completos em até 2 linhas.
- [ ] Regressão verificada em leitor longo/palco/Tom/Forma/Capo/rolagem/dock/PDF com dados descartáveis; sem alteração de dados reais.
- [ ] `npm test` sem falhas; testes de contrato/rota existentes preservados.
- [ ] Evidência visual no build local (URL/rota/versão) enviada ao Designer; limitações registradas (não alegar validação física).

## Evidências de origem
- Critérios do Designer repassados pelo BOSS em 31/12/2026 (mensagem 70d9f82a); achados em produção: barra escura 2,16:1 ativo / 3,42:1 inativos, truncamento/overflow em 320 px, lupa cortada e voz sobrepondo link em 390 px; `app-shell.css:12–82`; `visual.css:85–87`; `reader-insets.js:1–9`; `react-navigation.jsx:68–84`.
