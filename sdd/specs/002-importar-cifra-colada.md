# 002 — Importar cifra colada
status: entregue (29/12/2026)

## Objetivo
O músico cola o texto de uma cifra que ele mesmo obteve e o app formata:
detecta seções [Intro]/[Verso], acordes, tom provável e simplificada.
## Usuários
Líder e músicos com permissão de cadastro.
## Comportamento
- Campo "Colar cifra" no editor; prévia formatada antes de salvar.
- Detecta tom pelos acordes; sugere título/artista editáveis.
- Gera simplificada automaticamente da principal.
## Fora de escopo
Coleta automática de sites de terceiros.
## Critérios de aceite
- [x] Colar texto gera prévia com seções e acordes alinhados
- [x] Salvar cria música com principal + simplificada conciliadas
