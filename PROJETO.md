# Louvor Livre — resumo do projeto

Aplicativo de cifras, repertórios e multitracks para ministério de louvor,
feito pelo Huan. No ar em https://louvor-livre.vercel.app/ ·
Código em https://github.com/huanbernardes/louvor-livre

## Stack

| Camada | Tecnologia |
|---|---|
| Linguagem | JavaScript (ES Modules), HTML, CSS — sem framework de UI no cliente |
| Runtime | Node.js 22.x |
| Build | `build.js` próprio: empacota os módulos do cliente num único `index.html` |
| Hospedagem | Vercel (deploy automático a cada push na `main`) |
| Banco/contas | Supabase (auth, sincronização de setlists entre aparelhos) |
| Dados compartilhados | API própria em Node (`band-server.js` e módulos `*-server.js`) com controle de revisão |
| Offline | PWA instalável + service worker + cache local (localStorage/IndexedDB) |
| Testes | `node --test` — 305 testes passando |
| CI | GitHub Actions (build + testes a cada push) |
| Processo | SDD (Spec-Driven Development) em `sdd/` — spec antes do código |

Dependências principais: `@supabase/supabase-js`, `parse5`, `esbuild` (dev),
`fake-indexeddb` (testes). O cliente roda sem dependências de runtime:
é HTML/CSS/JS puro servido estático, o que mantém a abertura rápida.

## Arquitetura

- **Cliente modular**: ~190 arquivos JS pequenos por função
  (`search-page.js`, `song-screen.js`, `rehearsal.js`, `voice-commands.js`…),
  unidos no build. Rotas por hash (`#inicio`, `#buscar`, `#musicas/:id`,
  `#admin/...`).
- **Servidor**: funções serverless na Vercel (`/api/band/*`) com módulos
  separados por domínio (páginas, navegação, categorias, mix compartilhado),
  escrita restrita ao líder, leitura pública, histórico de recuperação.
- **Sincronização**: um atualiza, todos veem — conferência periódica do
  acervo, cache stale-while-revalidate e fila offline de alterações.
- **Visual**: camada de design própria (`visual.css`) — fundo claro, cartões
  brancos, azul como destaque, acordes azuis, modo palco escuro com letra
  branca, barra inferior com busca central elevada.

## Funcionalidades

### Cifras (foco atual)
- 126 músicas categorizadas (Louvor/Adoração), busca sem acento por título,
  artista e trecho da letra, com relevância
- Tom × forma × capo separados, transposição local, simplificada gerada
  automaticamente da principal (conciliadas)
- Leitura estilo app moderno: título/artista, pílulas de Tom/Forma/Capo,
  seções em selos, diagramas de acordes, graus
- Modo palco escuro, rolagem automática 0.5x–3x, rolagem sincronizada com
  áudio, comandos de voz, pedal Bluetooth, exportar letra (.txt)
- Importar cifra colada em lote (detecta tom, seções, duplicidade),
  Buscar cifra nova por nome/YouTube, Conciliar cifras, categorizar em lote
- Fluidez: catálogo instantâneo do cache, pré-carregamento ocioso,
  listas leves, PWA offline

### Repertórios e conta
- Repertórios da igreja e setlists pessoais sincronizadas (Supabase),
  pastas, favoritos, QR da sala dos músicos, impressão/PDF, backup JSON
- Contas com papéis (visitante/músico/líder), login, cadastro e recuperação

### Multitracks (próxima fase)
- Estúdio para envio de faixas, player com canais e mix salvo por música,
  sequência do repertório pulando música sem áudio — infraestrutura pronta,
  acervo de áudios ainda vazio

### Administração
- Páginas do site com formatação e offline, barra inferior configurável
  com desfazer, lixeira com restauração, exportar/importar backup,
  estatísticas do acervo, escala da equipe com confirmação e WhatsApp

## SDD — specs entregues

1. `001` Escala da equipe com lembretes
2. `002` Importar cifra colada
3. `003` Estatísticas do acervo
4. `004` Fluidez das cifras
5. `005` Leitura estilo MeuSet + atualizar para todos

## Decisões de produto

- Foco em **cifras primeiro, multitracks depois**; coordenação de equipe e
  repertório segue no WhatsApp.
- Termos de músico em inglês ficam (setlist, backup, capo, multitracks).
- Referências visuais (SmartCifra, MeuSet) inspiram layout e função, com
  implementação própria — sem copiar marca, textos, código ou acervo alheio.
- Cadastro de cifras é feito pela equipe (colar/importar), sem coleta
  automática de sites de terceiros.

## Como publicar

Push na `main` → GitHub Actions testa → Vercel publica.
Muse publica as melhorias via GitHub; o Huan só sincroniza no VS Code.
