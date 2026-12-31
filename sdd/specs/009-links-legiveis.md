# Spec 009 — Links legíveis das músicas

Status: em implementação (2026-12-31)

## Objetivo
Cada música tem endereço `/artista/titulo` (ex.: `/thalles-roberto/arde-outra-vez`).

## Regras
- Slug: sem acentos, minúsculas, hífen no lugar de espaços e símbolos.
- Links antigos `#musicas/:id` continuam abrindo e passam a mostrar o endereço novo; o id segue como identificação interna.
- Mesmo artista+título: desambiguação com sufixo do id, nunca abrir uma no lugar da outra.
- Sem artista: `/sem-artista/titulo`.
- Reservados (não são música): api, arquivos do site (sw.js, manifest, ícones), telas existentes.
- Recarregar, offline (service worker), local.js, Vercel, compartilhamento e QR funcionam.
- Título mudou: link antigo por id continua valendo (resolve pelo id).
- Sem mudança de dados no Supabase: slug é derivado de artista+título.

## Aceite
Testes automatizados das regras + conferência no navegador (local e produção).
