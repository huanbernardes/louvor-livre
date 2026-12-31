# Regras para agentes: Louvor Livre

## Projeto
App de cifras e repertórios para ministério de louvor. JavaScript sem framework
na maior parte do cliente (há componentes em React nos arquivos `.jsx`),
build pelo `build.js`, API em Node, Supabase, Vercel, PWA offline.

## Método (SDD)
1. Ler `PROJETO.md`, `sdd/README.md` e a spec da tarefa.
2. Sem spec, escrever uma (modelo em `sdd/specs/_modelo.md`) e esperar o Huan aprovar.
3. Implementar só o que está na spec.
4. Rodar `npm test`. Nenhum teste pode ser apagado ou afrouxado para passar.
5. Marcar os critérios de aceite apenas depois de verificados.

## Limites
- Publicar direto na `main` está autorizado (2026-12-31), sem aprovação a cada tela. Antes de cada publicação: `npm test` e `npm run build` sem falhas e conferir se nada fica sobreposto.
- Limpeza de arquivos (apagar/mover) continua exigindo aprovação do Huan. Mudanças em dados, Supabase e variáveis de ambiente também.
- Não mexer em dados de usuários, no esquema do Supabase nem em variáveis de ambiente sem pedir.
- Cifras com `privateChartSource` são de uso interno e nunca entram no catálogo público.
- Não contornar bloqueios de sites de terceiros.
- Uma mudança por commit, com mensagem que explique o motivo.
- Ao terminar, dizer o que mudou, o que foi testado e o que não foi.
