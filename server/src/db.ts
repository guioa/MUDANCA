import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';

export type Db = DatabaseSync;

export const DESTINATIONS = ['mudanca', 'venda', 'indefinido'] as const;
export const MOVE_STATUSES = ['a_embalar', 'embalado', 'transportado', 'desembalado'] as const;
export const SALE_STATUSES = ['a_venda', 'reservado', 'vendido'] as const;

const SCHEMA = `
PRAGMA foreign_keys = ON;
PRAGMA journal_mode = WAL;

CREATE TABLE IF NOT EXISTS rooms (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL UNIQUE COLLATE NOCASE
);

CREATE TABLE IF NOT EXISTS boxes (
  id INTEGER PRIMARY KEY,
  number INTEGER NOT NULL UNIQUE,
  label TEXT NOT NULL DEFAULT '',
  dest_room TEXT,
  status TEXT NOT NULL DEFAULT 'a_embalar',
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);

CREATE TABLE IF NOT EXISTS items (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL,
  description TEXT NOT NULL DEFAULT '',
  category TEXT NOT NULL DEFAULT '',
  destination TEXT NOT NULL DEFAULT 'indefinido' CHECK (destination IN ('mudanca','venda','indefinido')),
  origin_room TEXT,
  -- mudança
  dest_room TEXT,
  box_id INTEGER REFERENCES boxes(id) ON DELETE SET NULL,
  move_status TEXT NOT NULL DEFAULT 'a_embalar',
  -- venda (valores em centavos)
  price_asked INTEGER,
  sale_status TEXT NOT NULL DEFAULT 'a_venda',
  price_sold INTEGER,
  buyer_name TEXT,
  buyer_contact TEXT,
  sold_at TEXT,
  created_at TEXT NOT NULL DEFAULT (datetime('now')),
  updated_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_items_destination ON items(destination);
CREATE INDEX IF NOT EXISTS idx_items_box ON items(box_id);

CREATE TABLE IF NOT EXISTS photos (
  id INTEGER PRIMARY KEY,
  item_id INTEGER NOT NULL REFERENCES items(id) ON DELETE CASCADE,
  file TEXT NOT NULL,
  thumb TEXT NOT NULL,
  position INTEGER NOT NULL DEFAULT 0,
  created_at TEXT NOT NULL DEFAULT (datetime('now'))
);
CREATE INDEX IF NOT EXISTS idx_photos_item ON photos(item_id, position);
`;

const DEFAULT_ROOMS = ['Sala', 'Cozinha', 'Quarto', 'Banheiro', 'Escritório', 'Área de serviço', 'Garagem'];

/** Colunas adicionadas depois da primeira versão (migração aditiva, preserva os dados). */
const ADDED_COLUMNS: Record<string, [string, string][]> = {
  rooms: [
    ['plan_x', 'REAL'],
    ['plan_y', 'REAL'],
    ['plan_w', 'REAL'],
    ['plan_d', 'REAL'],
  ],
  items: [
    ['width_cm', 'INTEGER'],
    ['depth_cm', 'INTEGER'],
    ['height_cm', 'INTEGER'],
    ['plan_x', 'REAL'],
    ['plan_y', 'REAL'],
    ['plan_rot', 'INTEGER'],
  ],
};

export function migrate(db: Db): void {
  db.exec('CREATE TABLE IF NOT EXISTS settings (key TEXT PRIMARY KEY, value TEXT)');
  for (const [table, columns] of Object.entries(ADDED_COLUMNS)) {
    const existing = new Set((db.prepare(`PRAGMA table_info(${table})`).all() as { name: string }[]).map((c) => c.name));
    for (const [name, type] of columns) {
      if (!existing.has(name)) db.exec(`ALTER TABLE ${table} ADD COLUMN ${name} ${type}`);
    }
  }
}

export function openDb(dataDir: string): Db {
  fs.mkdirSync(dataDir, { recursive: true });
  const db = new DatabaseSync(path.join(dataDir, 'banco.sqlite'));
  db.exec(SCHEMA);
  migrate(db);
  const { n } = db.prepare('SELECT COUNT(*) AS n FROM rooms').get() as { n: number };
  if (n === 0) {
    const insert = db.prepare('INSERT INTO rooms (name) VALUES (?)');
    for (const room of DEFAULT_ROOMS) insert.run(room);
  }
  return db;
}
