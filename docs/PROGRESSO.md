# Progresso

## Feito (14/12/2026)
- Etapa 0: git (origin = github.com/guioa/MUDANCA), regras/agentes do everything-claude-code em `.claude/`, hook de contexto `.claude/hooks/context-guard.js`, CLAUDE.md.
- Etapas 1–3: servidor Express + SQLite (`server/src`): itens, fotos (sharp, 1600px + miniatura), caixas, cômodos, resumo, CSV, backup zip. 9 testes em `server/test/api.test.ts`.
- Etapa 4: interface React + Tailwind (`web/src`) no estilo de `docs/design-referencia.jpg`: Painel, Mudança, Caixas, Vendas, A decidir, Novo item (cadastro em sequência), Detalhe do item.
- Testado no navegador (desktop 1440 e celular 375) com base de teste: cadastro com foto, venda, resumo, caixas.

- Enviado para o GitHub (origin/main) em 14/12/2026.

- Sugestão de preço nas vendas (`server/src/pricing.ts`, `web/src/components/PriceSuggestion.tsx`): mediana de anúncios usados do Mercado Livre (API oficial, precisa ML_CLIENT_ID/ML_CLIENT_SECRET no `.env`) + atalhos de busca na Enjoei e no ML. Enjoei não é consultada automaticamente (sem API pública; robots.txt bloqueia a busca).
- Acesso remoto via Tailscale: http://100.78.106.11:3000.

## Próximos passos possíveis
- Usuário criar app no developers.mercadolivre.com.br e preencher o `.env`; depois testar a busca real (não confirmado se o ML aceita token client_credentials na busca).
- Testar no celular real pela Wi‑Fi (pode precisar liberar a porta no Firewall do Windows).
- Ideias: etiquetas com QR para caixas, texto pronto de anúncio.

## Notas
- `launch.json` tem `mudanca-teste` (DATA_DIR no scratchpad) para testar sem mexer nos dados reais.
- API usa `API_PORT` (padrão 3000), não `PORT`.
