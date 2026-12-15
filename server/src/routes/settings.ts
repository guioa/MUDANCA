import { Router } from 'express';
import path from 'node:path';
import { z } from 'zod';
import type { Db } from '../db.js';
import { BACKUP_NAME, backupsDir, listBackups, runBackup } from '../backup.js';
import { HttpError } from '../http.js';

/** Ajustes compartilhados entre PC e celular (o tema fica em cada aparelho). */
const settingsSchema = z
  .object({
    move_date: z
      .string()
      .regex(/^\d{4}-\d{2}-\d{2}$/, 'Data inválida')
      .nullable(),
  })
  .partial()
  .strict();
export type Settings = { move_date: string | null };

export function getSettings(db: Db): Settings {
  const rows = db.prepare('SELECT key, value FROM settings').all() as { key: string; value: string | null }[];
  const map = Object.fromEntries(rows.map((r) => [r.key, r.value]));
  return { move_date: map.move_date ?? null };
}

export function settingsRouter(db: Db): Router {
  const router = Router();
  router.get('/', (_req, res) => res.json(getSettings(db)));
  router.patch('/', (req, res) => {
    const input = settingsSchema.parse(req.body);
    const upsert = db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value');
    for (const [key, value] of Object.entries(input)) upsert.run(key, value ?? null);
    res.json(getSettings(db));
  });
  return router;
}

export function backupsRouter(db: Db, dataDir: string): Router {
  const router = Router();
  router.get('/', (_req, res) => res.json(listBackups(dataDir)));
  router.post('/', (_req, res) => {
    const name = runBackup(db, dataDir, { force: true });
    res.status(201).json({ name, backups: listBackups(dataDir) });
  });
  router.get('/:name', (req, res) => {
    const { name } = req.params;
    if (!BACKUP_NAME.test(name)) throw new HttpError(400, 'Nome de backup inválido');
    if (!listBackups(dataDir).some((b) => b.name === name)) throw new HttpError(404, 'Backup não encontrado');
    res.download(path.join(backupsDir(dataDir), name), name);
  });
  return router;
}
