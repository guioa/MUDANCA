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

- Tela de cômodos (`/comodos`): criar, renomear (atualiza itens e caixas) e excluir.
- Planta 3D (`/planta`, 14/12/2026): editor 2D em SVG (`web/src/plan/PlanEditor.tsx`) para desenhar cômodos em metros e arrastar móveis (toque, pinça, encaixe de 10 cm, girar 90°); vista 3D com three.js / @react-three/fiber / drei (`web/src/plan/Plan3D.tsx`, carregada só quando aberta). Medidas do móvel (cm) no formulário do item. Banco: colunas `plan_*` em rooms e `width_cm/depth_cm/height_cm/plan_x/plan_y/plan_rot` em items, criadas por migração automática (`migrate` em `server/src/db.ts`). Rotas `PUT`/`DELETE /api/rooms/:id/plan`. Testes: 23 no server + 9 de geometria no web.
- Decisão: plugins de planta 3D do catálogo (Simple House Planner, WalkMyPlan) não foram usados — rodam nos sites deles e não ligam aos itens.

- Temas e funções úteis (14/12/2026):
  - Tela **Ajustes** (`/ajustes`, `web/src/pages/Settings.tsx`): tema claro/escuro/automático e 7 cores de destaque. Fica em cada aparelho (localStorage `mudanca-tema`, `web/src/theme.ts`); o `index.html` aplica antes de desenhar. Cores em tokens CSS (`--color-accent`, `--color-on-accent`, `--color-surface`, `--color-panel`, escala neutral invertida no escuro) em `web/src/index.css`; gráfico, planta 2D e 3D leem as cores por `useThemeColors()`.
  - Dia da mudança (tabela `settings`, `GET/PATCH /api/settings`): contagem e barra "% embalado" no Painel (`web/src/progress.ts`).
  - Selecionar vários itens nas listas (`BulkBar.tsx`): status, caixa, cômodo, mover de aba, excluir. Rotas `POST /api/items/bulk` (tudo ou nada) e `/api/items/bulk-delete`.
  - Backup automático diário do banco em `data/backups` (guarda 7; `server/src/backup.ts`), lista e download em Ajustes (`/api/backups`).

- Remodelação com animações (15/12/2026): biblioteca `motion` (`motion/react`), tokens em `web/src/motion/tokens.ts`, peças prontas em `web/src/motion/Motion.tsx` (AnimatedOutlet, Reveal, CountUp, ProgressBar, Notice). Troca de tela suave, pílula do menu e das abas deslizando, cartões e listas entrando em sequência, contagem e barra animadas, avisos e barra de seleção deslizando, caixas abrindo animadas, foto em tela cheia (Esc fecha), esqueleto de carregamento. `MotionConfig reducedMotion="user"` + CSS respeitam "Reduzir movimento". Skills em `.claude/skills/` (frontend-design-direction, motion-*, design-system).

- Galeria com gestos (16/12/2026): `web/src/gallery/` — `PhotoGallery.tsx` (tela cheia, contador, miniaturas, setas no computador), `usePhotoGestures.ts` (deslizar troca, pinça e roda ampliam, toque/clique duplo alterna zoom 2,5×, arrastar a foto ampliada, arrastar para baixo fecha, toque no fundo fecha; teclado ← → + − 0 Esc) e `gestures.ts` (contas puras, 11 testes). Na tela do item, deslizar a foto do cartão também troca. Detalhe: trocar de foto muda o índice primeiro (flushSync) e anima a faixa até 0 — animar até ±largura e zerar depois falhava porque o motion grava o valor final por último.
- Vila dos Agentes: usuário pediu (16/12/2026) para abrir a vila (http://localhost:3210, `D:\CLAUDE\PROJETINHO 3`) em toda sessão deste projeto.

## Próximos passos possíveis
- Decisão (14/12/2026): usuário não vai usar a API do Mercado Livre; os atalhos Enjoei/ML bastam. O código da API continua, inativo sem `.env`.
- Testar no celular real pela Wi‑Fi (pode precisar liberar a porta no Firewall do Windows).
- Ideias restantes: nenhuma da lista antiga (galeria com gestos feita em 16/12/2026). Falta testar no celular real — pinça só dá para testar com dedos de verdade.

## Notas
- `launch.json` tem `mudanca-teste` (DATA_DIR no scratchpad) para testar sem mexer nos dados reais.
- API usa `API_PORT` (padrão 3000), não `PORT`.

> Compactação de contexto (auto) em 14/12/2026, 20:58:08.

> Compactação de contexto (auto) em 14/12/2026, 23:01:35.

> Compactação de contexto (auto) em 15/12/2026, 21:34:50.
