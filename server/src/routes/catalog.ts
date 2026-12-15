import { Router } from 'express';
import { z } from 'zod';
import type { Db } from '../db.js';
import { MOVE_STATUSES } from '../db.js';
import { HttpError, parseId } from '../http.js';

// ---------------- Caixas ----------------
const boxSchema = z.object({
  number: z.number().int().positive().optional(),
  label: z.string().trim().max(200).optional(),
  dest_room: z.string().trim().max(100).nullish(),
  status: z.enum(MOVE_STATUSES).optional(),
});

const BOX_SELECT = `
  SELECT b.*, COUNT(i.id) AS item_count,
    (SELECT json_group_array(t) FROM (
       SELECT (SELECT thumb FROM photos p WHERE p.item_id = i2.id ORDER BY position, id LIMIT 1) AS t
       FROM items i2 WHERE i2.box_id = b.id AND t IS NOT NULL LIMIT 4)) AS thumbs
  FROM boxes b LEFT JOIN items i ON i.box_id = b.id`;

function getBox(db: Db, id: number): Record<string, unknown> {
  const box = db.prepare(`${BOX_SELECT} WHERE b.id = ? GROUP BY b.id`).get(id) as Record<string, unknown> | undefined;
  if (!box) throw new HttpError(404, 'Caixa não encontrada');
  return { ...box, thumbs: JSON.parse(String(box.thumbs ?? '[]')) };
}

export function boxesRouter(db: Db): Router {
  const router = Router();

  router.get('/', (_req, res) => {
    const rows = db.prepare(`${BOX_SELECT} GROUP BY b.id ORDER BY b.number`).all() as Record<string, unknown>[];
    res.json(rows.map((b) => ({ ...b, thumbs: JSON.parse(String(b.thumbs ?? '[]')) })));
  });

  router.get('/:id', (req, res) => res.json(getBox(db, parseId(req.params.id))));

  router.post('/', (req, res) => {
    const data = boxSchema.parse(req.body ?? {});
    const number =
      data.number ?? (db.prepare('SELECT COALESCE(MAX(number), 0) + 1 AS n FROM boxes').get() as { n: number }).n;
    const result = db
      .prepare('INSERT INTO boxes (number, label, dest_room, status) VALUES (?, ?, ?, ?)')
      .run(number, data.label ?? '', data.dest_room ?? null, data.status ?? 'a_embalar');
    res.status(201).json(getBox(db, Number(result.lastInsertRowid)));
  });

  router.patch('/:id', (req, res) => {
    const id = parseId(req.params.id);
    getBox(db, id);
    const data = boxSchema.parse(req.body ?? {});
    const keys = Object.keys(data) as (keyof typeof data)[];
    if (keys.length) {
      db.prepare(`UPDATE boxes SET ${keys.map((k) => `${k} = ?`).join(', ')} WHERE id = ?`).run(
        ...keys.map((k) => data[k] ?? null),
        id,
      );
    }
    // status da caixa vale para os itens dentro dela
    if (data.status) {
      db.prepare("UPDATE items SET move_status = ?, updated_at = datetime('now') WHERE box_id = ?").run(data.status, id);
    }
    res.json(getBox(db, id));
  });

  router.delete('/:id', (req, res) => {
    const id = parseId(req.params.id);
    getBox(db, id);
    db.prepare('DELETE FROM boxes WHERE id = ?').run(id);
    res.status(204).end();
  });

  return router;
}

// ---------------- Cômodos ----------------
const roomSchema = z.object({ name: z.string().trim().min(1, 'Informe o nome do cômodo').max(100) });
const roomPlanSchema = z
  .object({
    x: z.number().min(-100).max(200),
    y: z.number().min(-100).max(200),
    w: z.number().min(0.5, 'Cômodo muito pequeno').max(30, 'Cômodo muito grande'),
    d: z.number().min(0.5, 'Cômodo muito pequeno').max(30, 'Cômodo muito grande'),
  })
  .nullable();

const ROOM_SELECT = `
  SELECT r.id, r.name, r.plan_x, r.plan_y, r.plan_w, r.plan_d,
    (SELECT COUNT(*) FROM items i WHERE i.origin_room = r.name COLLATE NOCASE OR i.dest_room = r.name COLLATE NOCASE) AS item_count
  FROM rooms r`;

type RoomRow = { id: number; name: string; item_count: number };

function getRoom(db: Db, id: number): RoomRow {
  const room = db.prepare(`${ROOM_SELECT} WHERE r.id = ?`).get(id) as RoomRow | undefined;
  if (!room) throw new HttpError(404, 'Cômodo não encontrado');
  return room;
}

/** Os itens e caixas guardam o nome do cômodo; renomear/excluir atualiza todos eles juntos. */
export function roomsRouter(db: Db): Router {
  const router = Router();
  router.get('/', (_req, res) => res.json(db.prepare(`${ROOM_SELECT} ORDER BY r.name`).all()));

  router.post('/', (req, res) => {
    const { name } = roomSchema.parse(req.body);
    const r = db.prepare('INSERT INTO rooms (name) VALUES (?)').run(name);
    res.status(201).json(getRoom(db, Number(r.lastInsertRowid)));
  });

  router.patch('/:id', (req, res) => {
    const id = parseId(req.params.id);
    const old = getRoom(db, id);
    const { name } = roomSchema.parse(req.body);
    db.exec('BEGIN');
    try {
      db.prepare('UPDATE rooms SET name = ? WHERE id = ?').run(name, id);
      db.prepare('UPDATE items SET origin_room = ? WHERE origin_room = ? COLLATE NOCASE').run(name, old.name);
      db.prepare('UPDATE items SET dest_room = ? WHERE dest_room = ? COLLATE NOCASE').run(name, old.name);
      db.prepare('UPDATE boxes SET dest_room = ? WHERE dest_room = ? COLLATE NOCASE').run(name, old.name);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    res.json(getRoom(db, id));
  });

  /** Posição e tamanho do cômodo na planta (metros); null tira da planta. */
  router.put('/:id/plan', (req, res) => {
    const id = parseId(req.params.id);
    getRoom(db, id);
    const plan = roomPlanSchema.parse(req.body ?? null);
    db.prepare('UPDATE rooms SET plan_x = ?, plan_y = ?, plan_w = ?, plan_d = ? WHERE id = ?').run(
      plan?.x ?? null,
      plan?.y ?? null,
      plan?.w ?? null,
      plan?.d ?? null,
      id,
    );
    res.json(getRoom(db, id));
  });

  router.delete('/:id/plan', (req, res) => {
    const id = parseId(req.params.id);
    getRoom(db, id);
    db.prepare('UPDATE rooms SET plan_x = NULL, plan_y = NULL, plan_w = NULL, plan_d = NULL WHERE id = ?').run(id);
    res.json(getRoom(db, id));
  });

  /** Exclui o cômodo; os itens e caixas que estavam nele ficam "sem cômodo". */
  router.delete('/:id', (req, res) => {
    const id = parseId(req.params.id);
    const old = getRoom(db, id);
    db.exec('BEGIN');
    try {
      db.prepare('DELETE FROM rooms WHERE id = ?').run(id);
      db.prepare('UPDATE items SET origin_room = NULL WHERE origin_room = ? COLLATE NOCASE').run(old.name);
      db.prepare('UPDATE items SET dest_room = NULL WHERE dest_room = ? COLLATE NOCASE').run(old.name);
      db.prepare('UPDATE boxes SET dest_room = NULL WHERE dest_room = ? COLLATE NOCASE').run(old.name);
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    res.status(204).end();
  });
  return router;
}

// ---------------- Resumo ----------------
export interface Summary {
  total_items: number;
  undecided: number;
  move: { total: number; boxes: number; by_status: Record<string, number> };
  sale: {
    total: number;
    by_status: Record<string, number>;
    expected_cents: number;
    sold_cents: number;
    reserved_cents: number;
    remaining_cents: number;
  };
  by_room: { room: string; mudanca: number; venda: number }[];
}

export function getSummary(db: Db): Summary {
  const count = (sql: string, ...p: string[]): number => (db.prepare(sql).get(...p) as { n: number }).n;
  const groupBy = (dest: string, col: string): Record<string, number> =>
    Object.fromEntries(
      (db.prepare(`SELECT ${col} AS k, COUNT(*) AS n FROM items WHERE destination = ? GROUP BY ${col}`).all(dest) as {
        k: string;
        n: number;
      }[]).map((r) => [r.k, r.n]),
    );
  const money = db
    .prepare(
      `SELECT
         COALESCE(SUM(price_asked), 0) AS expected,
         COALESCE(SUM(CASE WHEN sale_status = 'vendido' THEN COALESCE(price_sold, price_asked, 0) END), 0) AS sold,
         COALESCE(SUM(CASE WHEN sale_status = 'reservado' THEN COALESCE(price_asked, 0) END), 0) AS reserved,
         COALESCE(SUM(CASE WHEN sale_status <> 'vendido' THEN COALESCE(price_asked, 0) END), 0) AS remaining
       FROM items WHERE destination = 'venda'`,
    )
    .get() as { expected: number; sold: number; reserved: number; remaining: number };
  const byRoom = db
    .prepare(
      `SELECT COALESCE(origin_room, 'Sem cômodo') AS room,
         SUM(destination = 'mudanca') AS mudanca, SUM(destination = 'venda') AS venda
       FROM items GROUP BY 1 ORDER BY (SUM(destination = 'mudanca') + SUM(destination = 'venda')) DESC`,
    )
    .all() as { room: string; mudanca: number; venda: number }[];

  return {
    total_items: count('SELECT COUNT(*) AS n FROM items'),
    undecided: count("SELECT COUNT(*) AS n FROM items WHERE destination = 'indefinido'"),
    move: {
      total: count("SELECT COUNT(*) AS n FROM items WHERE destination = 'mudanca'"),
      boxes: count('SELECT COUNT(*) AS n FROM boxes'),
      by_status: groupBy('mudanca', 'move_status'),
    },
    sale: {
      total: count("SELECT COUNT(*) AS n FROM items WHERE destination = 'venda'"),
      by_status: groupBy('venda', 'sale_status'),
      expected_cents: money.expected,
      sold_cents: money.sold,
      reserved_cents: money.reserved,
      remaining_cents: money.remaining,
    },
    by_room: byRoom,
  };
}
