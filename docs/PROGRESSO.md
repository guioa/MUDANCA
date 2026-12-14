# Progresso

## Feito (14/12/2026)
- Etapa 0: git (origin = github.com/guioa/MUDANCA), regras/agentes do everything-claude-code em `.claude/`, hook de contexto `.claude/hooks/context-guard.js`, CLAUDE.md.
- Etapas 1–3: servidor Express + SQLite (`server/src`): itens, fotos (sharp, 1600px + miniatura), caixas, cômodos, resumo, CSV, backup zip. 9 testes em `server/test/api.test.ts`.
- Etapa 4: interface React + Tailwind (`web/src`) no estilo de `docs/design-referencia.jpg`: Painel, Mudança, Caixas, Vendas, A decidir, Novo item (cadastro em sequência), Detalhe do item.
- Testado no navegador (desktop 1440 e celular 375) com base de teste: cadastro com foto, venda, resumo, caixas.

- Enviado para o GitHub (origin/main) em 14/12/2026.

- Sugestão de preço nas vendas (`server/src/pricing.ts`, `web/src/components/PriceSuggestion.tsx`): mediana de anúncios usados do Mercado Livre (API oficial, precisa ML_CLIENT_ID/ML_CLIENT_SECRET no `.env`) + atalhos de busca na Enjoei e no ML. Enjoei não é consultada automaticamente (sem API pública; robots.txt bloqueia a busca).
- Acesso remoto via Tailscale: http://100.78.106.11:3000.

- Etiquetas QR (`/caixas/etiquetas`, QR → `/caixa/:id` no endereço do Tailscale, `server/src/network.ts`), anúncio para compartilhar (`ShareAd.tsx`), PWA (manifest + ícones de `scripts/gerar-icones.mjs`), início automático (`scripts/instalar-inicio-automatico.ps1`, instalado na pasta Inicializar em 14/12/2026).
- HTTPS ativo: https://desktop-sb299u8.tail9da7e8.ts.net via `tailscale serve --bg 3000`; `.env` (fora do git) tem PUBLIC_URL para os QR. Compartilhar com fotos funciona nesse endereço.

## Próximos passos possíveis
- Decisão (14/12/2026): usuário não vai usar a API do Mercado Livre; os atalhos Enjoei/ML bastam. O código da API continua, inativo sem `.env`.
- Testar no celular real pela Wi‑Fi (pode precisar liberar a porta no Firewall do Windows).
- Ideias restantes: ações em vários itens, backup automático, carregamento suave, galeria com gestos.

## Notas
- `launch.json` tem `mudanca-teste` (DATA_DIR no scratchpad) para testar sem mexer nos dados reais.
- API usa `API_PORT` (padrão 3000), não `PORT`.
