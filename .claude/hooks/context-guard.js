#!/usr/bin/env node
/**
 * Context guard — inspirado no suggest-compact / context-monitor do everything-claude-code,
 * reescrito sem dependências para este projeto.
 *
 * Modos (argumento 1):
 *   check        UserPromptSubmit/PostToolUse: lê o uso de contexto no transcript e,
 *                acima dos limites, pede ao Claude para salvar o andamento em
 *                docs/PROGRESSO.md e sugerir um chat novo.
 *   precompact   PreCompact: registra no PROGRESSO.md que houve compactação.
 *   start        SessionStart: injeta docs/PROGRESSO.md no início de um chat novo.
 *   statusline   Status line: mostra "ctx 42%".
 *
 * Limites ajustáveis por env: CTX_WARN_PCT (padrão 60), CTX_CRIT_PCT (padrão 80),
 * CTX_WINDOW_TOKENS (padrão: 200k, ou 1M se o uso já passou de 200k).
 */
'use strict';

const fs = require('fs');
const os = require('os');
const path = require('path');

const mode = process.argv[2] || 'check';
const projectDir = process.env.CLAUDE_PROJECT_DIR || process.cwd();
const progressFile = path.join(projectDir, 'docs', 'PROGRESSO.md');
const WARN = Number(process.env.CTX_WARN_PCT) || 60;
const CRIT = Number(process.env.CTX_CRIT_PCT) || 80;

function readStdin() {
  try {
    return JSON.parse(fs.readFileSync(0, 'utf8') || '{}');
  } catch {
    return {};
  }
}

/** Soma de tokens de entrada do último registro de uso do transcript (= tamanho do contexto). */
function contextTokens(transcriptPath) {
  if (!transcriptPath || !fs.existsSync(transcriptPath)) return 0;
  const stat = fs.statSync(transcriptPath);
  const size = Math.min(stat.size, 2 * 1024 * 1024); // lê só o final do arquivo
  const buf = Buffer.alloc(size);
  const fd = fs.openSync(transcriptPath, 'r');
  fs.readSync(fd, buf, 0, size, stat.size - size);
  fs.closeSync(fd);
  const lines = buf.toString('utf8').split('\n').reverse();
  for (const line of lines) {
    if (!line.includes('"usage"')) continue;
    try {
      const u = JSON.parse(line)?.message?.usage;
      if (!u) continue;
      const t = (u.input_tokens || 0) + (u.cache_read_input_tokens || 0) + (u.cache_creation_input_tokens || 0);
      if (t > 0) return t;
    } catch {
      /* linha parcial no início do bloco lido */
    }
  }
  return 0;
}

function percent(input) {
  const tokens = contextTokens(input.transcript_path);
  const win =
    Number(process.env.CTX_WINDOW_TOKENS) ||
    Number(input.context_window?.context_window_size) ||
    (tokens > 200000 ? 1000000 : 200000);
  return { tokens, pct: Math.round((tokens / win) * 100) };
}

function statePath(sessionId) {
  return path.join(os.tmpdir(), `mudanca-ctx-${String(sessionId || 'x').replace(/[^\w-]/g, '')}.json`);
}

function check(input) {
  const { pct } = percent(input);
  const level = pct >= CRIT ? 'crit' : pct >= WARN ? 'warn' : null;
  if (!level) return;
  // avisa só uma vez por nível em cada sessão
  const sp = statePath(input.session_id);
  let state = {};
  try { state = JSON.parse(fs.readFileSync(sp, 'utf8')); } catch { /* primeiro aviso */ }
  if (state[level]) return;
  state[level] = true;
  fs.writeFileSync(sp, JSON.stringify(state));

  const msg =
    level === 'crit'
      ? `CONTEXTO EM ${pct}%. Termine o passo atual, atualize docs/PROGRESSO.md (feito, próximo passo, arquivos tocados, decisões) e recomende ao usuário abrir um chat novo — o hook SessionStart carrega o PROGRESSO.md automaticamente.`
      : `Contexto em ${pct}%. Num ponto natural de pausa, atualize docs/PROGRESSO.md com o andamento, para que um chat novo possa continuar dali.`;
  const event = input.hook_event_name || 'UserPromptSubmit';
  process.stdout.write(JSON.stringify({ hookSpecificOutput: { hookEventName: event, additionalContext: msg } }));
}

function precompact(input) {
  fs.mkdirSync(path.dirname(progressFile), { recursive: true });
  const stamp = new Date().toLocaleString('pt-BR');
  fs.appendFileSync(progressFile, `\n> Compactação de contexto (${input.trigger || 'auto'}) em ${stamp}.\n`);
}

function start() {
  if (!fs.existsSync(progressFile)) return;
  const text = fs.readFileSync(progressFile, 'utf8').slice(-8000);
  process.stdout.write(
    JSON.stringify({
      hookSpecificOutput: {
        hookEventName: 'SessionStart',
        additionalContext: `Andamento salvo do projeto (docs/PROGRESSO.md):\n\n${text}`,
      },
    }),
  );
}

function statusline(input) {
  const { pct } = percent(input);
  const model = input.model?.display_name || '';
  process.stdout.write(`${model} · ctx ${pct}%${pct >= CRIT ? ' ⚠ abrir chat novo' : pct >= WARN ? ' · salvar progresso' : ''}`);
}

try {
  const input = readStdin();
  ({ check, precompact, start, statusline })[mode]?.(input);
} catch {
  /* hooks nunca devem travar a sessão */
}
process.exit(0);
