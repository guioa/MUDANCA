# Progresso

## Feito (14/12/2026)
- Etapa 0: git (origin = github.com/guioa/MUDANCA), regras/agentes do everything-claude-code em `.claude/`, hook de contexto `.claude/hooks/context-guard.js`, CLAUDE.md.
- Etapas 1–3: servidor Express + SQLite (`server/src`): itens, fotos (sharp, 1600px + miniatura), caixas, cômodos, resumo, CSV, backup zip. 9 testes em `server/test/api.test.ts`.
- Etapa 4: interface React + Tailwind (`web/src`) no estilo de `docs/design-referencia.jpg`: Painel, Mudança, Caixas, Vendas, A decidir, Novo item (cadastro em sequência), Detalhe do item.
- Testado no navegador (desktop 1440 e celular 375) com base de teste: cadastro com foto, venda, resumo, caixas.

- Enviado para o GitHub (origin/main) em 14/12/2026.

## Próximos passos possíveis
- Testar no celular real pela Wi‑Fi (pode precisar liberar a porta no Firewall do Windows).
- Ideias: etiquetas com QR para caixas, texto pronto de anúncio.

## Notas
- `launch.json` tem `mudanca-teste` (DATA_DIR no scratchpad) para testar sem mexer nos dados reais.
- API usa `API_PORT` (padrão 3000), não `PORT`.
