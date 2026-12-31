# 008: Limpeza e organização do repositório
status: rascunho

## Objetivo
Remover o que não é usado e organizar pastas, sem quebrar o app.

## Situação
Cerca de 250 arquivos soltos na raiz e 12 arquivos .md, vários de pesquisa antiga.

## Etapa 1: relatório (não apagar nada)
Tabela em `sdd/plan/limpeza.md` com: arquivo, para que serve, quem usa,
decisão sugerida (manter, mover, juntar, apagar) e risco.

Verificar `build.js`, imports, `api/`, `local.js`, `package.json`, `Dockerfile`,
`vercel.json`, service worker, testes e scripts antes de dizer que algo não é usado.

Suspeitos a investigar (não são prova de que sobram):
`cult-ready.js`, `cult-ready.css`, `studio-tools.js`,
`scripts/migrate-local-to-cloud.js`, `diagnosticos/`,
e os .md de pesquisa e piloto de importação.

## Etapa 2: execução, só dos itens que o Huan aprovar
- Primeiro apagar, depois mover, em commits separados.
- Documentos úteis vão para `docs/`.
- `npm test` e `npm run build` depois de cada grupo.

## Fora de escopo
Reescrever funções, mudar comportamento ou visual.

## Critérios de aceite
- [ ] Relatório aprovado antes de qualquer remoção
- [ ] `npm test` e `npm run build` sem falhas
- [ ] Site abre, faz login, abre cifra e funciona offline na prévia
- [ ] `PROJETO.md` e `sdd/README.md` atualizados
