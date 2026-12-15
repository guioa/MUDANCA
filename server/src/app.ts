import express, { type Express } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { openDb, type Db } from './db.js';
import { errorHandler } from './http.js';
import { itemsRouter } from './routes/items.js';
import { boxesRouter, getSummary, roomsRouter } from './routes/catalog.js';
import { exportRouter } from './routes/export.js';
import { suggestPrice } from './pricing.js';
import { backupsRouter, settingsRouter } from './routes/settings.js';
import { scheduleDailyBackup } from './backup.js';

export interface AppOptions {
  dataDir: string;
  /** Pasta com o build do web (servida em produção). */
  webDist?: string;
  /** Endereço usado nas etiquetas QR. */
  publicUrl?: string;
  /** Faz backup diário do banco em data/backups (ligado no servidor real, desligado nos testes). */
  autoBackup?: boolean;
}

export function createApp({ dataDir, webDist, publicUrl, autoBackup = false }: AppOptions): { app: Express; db: Db } {
  const db = openDb(dataDir);
  const uploadsDir = path.join(dataDir, 'uploads');
  fs.mkdirSync(uploadsDir, { recursive: true });

  if (autoBackup) {
    scheduleDailyBackup(db, dataDir, (e) => process.stderr.write(`Falha no backup automático: ${String(e)}\n`));
  }

  const app = express();
  app.disable('x-powered-by');
  app.use(express.json({ limit: '1mb' }));

  app.use('/uploads', express.static(uploadsDir, { maxAge: '30d', immutable: true }));
  app.use('/api/items', itemsRouter(db, uploadsDir));
  app.use('/api/boxes', boxesRouter(db));
  app.use('/api/rooms', roomsRouter(db));
  app.get('/api/info', (req, res) => res.json({ publicUrl: publicUrl ?? `${req.protocol}://${req.get('host')}` }));
  app.get('/api/summary', (_req, res) => res.json(getSummary(db)));
  app.get('/api/price-suggestion', async (req, res) => {
    const q = String(req.query.q ?? '').trim().slice(0, 120);
    if (q.length < 3) {
      res.status(400).json({ error: 'Digite pelo menos 3 letras do nome do item' });
      return;
    }
    res.json(await suggestPrice(q));
  });
  app.use('/api/export', exportRouter(db, dataDir));
  app.use('/api/settings', settingsRouter(db));
  app.use('/api/backups', backupsRouter(db, dataDir));
  app.use('/api', (_req, res) => res.status(404).json({ error: 'Rota não encontrada' }));

  if (webDist && fs.existsSync(webDist)) {
    app.use(express.static(webDist));
    app.get(/^\/(?!api|uploads).*/, (_req, res) => res.sendFile(path.join(webDist, 'index.html')));
  }

  app.use(errorHandler);
  return { app, db };
}
