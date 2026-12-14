# Mudança & Vendas

Sistema para catalogar os itens da casa durante uma mudança, com fotos:
- **Mudança** — itens que vão para a casa nova: cômodo de origem → destino, caixas numeradas, status (a embalar / embalado / transportado / desembalado).
- **Vendas** — itens que serão vendidos: preço pedido, status (à venda / reservado / vendido), valor vendido, comprador e contato, resumo financeiro.
- **A decidir** — itens ainda sem destino.

Roda no PC e é aberto no celular pela Wi‑Fi de casa (fotos pela câmera do celular).

## Stack
- `server/` — Express + TypeScript, SQLite nativo (`node:sqlite`, Node ≥ 22), multer (upload), sharp (redimensiona e gera miniaturas), zod (validação).
- `web/` — React + Vite + TypeScript + Tailwind, lucide-react (ícones), Recharts (gráfico).
- `data/` — `banco.sqlite` + `uploads/`. **Fora do git** (fotos e dados pessoais ficam só no PC).

## Comandos
- `npm install` — instala tudo (workspaces).
- `npm run dev` — servidor (porta 3000) + Vite (porta 5173, `--host`, abre no celular pelo IP da rede).
- `npm start` — compila o web e serve tudo pela porta 3000.
- `npm test` — testes da API (vitest + supertest).

## Convenções
- Interface 100% em **português do Brasil**; código (nomes de variáveis/funções) em inglês, campos do banco em inglês.
- Valores em reais guardados em **centavos** (inteiro); formatar com `Intl.NumberFormat('pt-BR', { style: 'currency', currency: 'BRL' })`.
- Regras de código em `.claude/rules/` (vindas do everything-claude-code: common, typescript, react, web).
- Agentes em `.claude/agents/`: planner, code-reviewer, tdd-guide, typescript-reviewer, react-reviewer, security-reviewer, database-reviewer.

## Design (referência: `docs/design-referencia.jpg`)
Dashboard minimalista monocromático:
- Fundo `#F2F2F2`, painel principal branco, cantos arredondados (~24px), sombras suaves; paleta preto/branco/cinzas, destaque em preto. Fonte Plus Jakarta Sans.
- Sidebar com item ativo em pílula preta (no celular vira barra inferior).
- Linha de "Quick Stats": cartões brancos com ícone em círculo cinza (um em destaque com círculo preto), número grande, legenda.
- Gráfico de barras preto/cinza; painel lateral com lista curta (miniatura, nome, data, selo).
- Tabela com miniatura, status em pílula cinza, menu "…"; botões "Status ▾" (contorno) e "Exportar" (preto).

## Contexto / sessões longas
`.claude/hooks/context-guard.js` mede o uso de contexto. Ao passar de 60% (aviso) e 80% (crítico), atualize **`docs/PROGRESSO.md`** (feito, próximo passo, arquivos, decisões) e, no crítico, sugira abrir um chat novo — o hook `SessionStart` injeta o PROGRESSO.md automaticamente. Limites ajustáveis pelas variáveis `CTX_WARN_PCT`, `CTX_CRIT_PCT`, `CTX_WINDOW_TOKENS`.
