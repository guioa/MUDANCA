import fs from 'node:fs';
import path from 'node:path';
import type { Db } from './db.js';

/** Quantos backups diários manter (os mais antigos são apagados). */
export const BACKUPS_TO_KEEP = 7;
export const BACKUP_NAME = /^banco-\d{4}-\d{2}-\d{2}\.sqlite$/;
const CHECK_INTERVAL_MS = 60 * 60 * 1000; // confere de hora em hora se já tem o backup do dia

export interface BackupInfo {
  name: string;
  size: number;
  created_at: string;
}

export const backupsDir = (dataDir: string): string => path.join(dataDir, 'backups');

/** Data local no formato AAAA-MM-DD (o backup é "do dia" no fuso do PC). */
function localDate(d: Date): string {
  const pad = (n: number): string => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

/**
 * Cópia do banco em data/backups/banco-AAAA-MM-DD.sqlite.
 * Sem `force`, não faz nada se o backup de hoje já existe. Retorna o nome criado (ou null).
 */
export function runBackup(db: Db, dataDir: string, { now = new Date(), force = false, keep = BACKUPS_TO_KEEP } = {}): string | null {
  const dir = backupsDir(dataDir);
  fs.mkdirSync(dir, { recursive: true });
  const name = `banco-${localDate(now)}.sqlite`;
  const file = path.join(dir, name);
  if (fs.existsSync(file)) {
    if (!force) return null;
    fs.rmSync(file);
  }
  db.exec(`VACUUM INTO '${file.replace(/'/g, "''")}'`);
  pruneBackups(dataDir, keep);
  return name;
}

export function listBackups(dataDir: string): BackupInfo[] {
  const dir = backupsDir(dataDir);
  if (!fs.existsSync(dir)) return [];
  return fs
    .readdirSync(dir)
    .filter((n) => BACKUP_NAME.test(n))
    .sort()
    .reverse()
    .map((name) => {
      const stat = fs.statSync(path.join(dir, name));
      return { name, size: stat.size, created_at: stat.mtime.toISOString() };
    });
}

function pruneBackups(dataDir: string, keep: number): void {
  for (const old of listBackups(dataDir).slice(keep)) fs.rmSync(path.join(backupsDir(dataDir), old.name));
}

/** Backup ao ligar e depois uma vez por dia. O timer não segura o processo aberto. */
export function scheduleDailyBackup(db: Db, dataDir: string, onError: (e: unknown) => void): void {
  const tick = (): void => {
    try {
      runBackup(db, dataDir);
    } catch (e) {
      onError(e);
    }
  };
  tick();
  setInterval(tick, CHECK_INTERVAL_MS).unref();
}
