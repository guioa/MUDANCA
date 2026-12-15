import { Router } from 'express';
import multer from 'multer';
import { z } from 'zod';
import type { Db } from '../db.js';
import { DESTINATIONS, MOVE_STATUSES, SALE_STATUSES } from '../db.js';
import { deleteImage, saveImage } from '../images.js';
import { HttpError, parseId } from '../http.js';

const optText = z.string().trim().max(2000).nullish();
const cents = z.number().int().min(0).max(1_000_000_000).nullish();

const itemFields = z.object({
  name: z.string().trim().min(1, 'Informe o nome do item').max(200),
  description: z.string().trim().max(5000).optional(),
  category: z.string().trim().max(100).optional(),
  destination: z.enum(DESTINATIONS).optional(),
  origin_room: optText,
  dest_room: optText,
  box_id: z.number().int().positive().nullish(),
  move_status: z.enum(MOVE_STATUSES).optional(),
  price_asked: cents,
  sale_status: z.enum(SALE_STATUSES).optional(),
  price_sold: cents,
  buyer_name: optText,
  buyer_contact: optText,
  // planta: medidas do móvel (cm) e posição (metros, centro) / rotação
  width_cm: z.number().int().min(1).max(1000).nullish(),
  depth_cm: z.number().int().min(1).max(1000).nullish(),
  height_cm: z.number().int().min(1).max(1000).nullish(),
  plan_x: z.number().min(-100).max(200).nullish(),
  plan_y: z.number().min(-100).max(200).nullish(),
  plan_rot: z.union([z.literal(0), z.literal(90), z.literal(180), z.literal(270)]).nullish(),
});
const createSchema = itemFields;
const updateSchema = itemFields.partial();
type ItemInput = z.infer<typeof updateSchema>;

/** Campos que podem mudar em vários itens de uma vez. */
const bulkPatch = itemFields
  .pick({ destination: true, origin_room: true, dest_room: true, box_id: true, move_status: true, sale_status: true })
  .partial()
  .refine((p) => Object.keys(p).length > 0, 'Escolha o que alterar');
const idList = z.array(z.number().int().positive()).min(1, 'Selecione pelo menos um item').max(500);
const bulkUpdateSchema = z.object({ ids: idList, patch: bulkPatch });
const bulkDeleteSchema = z.object({ ids: idList });

const listQuery = z.object({
  destination: z.enum(DESTINATIONS).optional(),
  room: z.string().optional(),
  box_id: z.coerce.number().int().optional(),
  move_status: z.enum(MOVE_STATUSES).optional(),
  sale_status: z.enum(SALE_STATUSES).optional(),
  q: z.string().trim().optional(),
});

const ITEM_SELECT = `
  SELECT i.*, b.number AS box_number,
    (SELECT thumb FROM photos p WHERE p.item_id = i.id ORDER BY position, id LIMIT 1) AS cover_thumb,
    (SELECT COUNT(*) FROM photos p WHERE p.item_id = i.id) AS photo_count
  FROM items i LEFT JOIN boxes b ON b.id = i.box_id`;

export interface PhotoRow {
  id: number;
  item_id: number;
  file: string;
  thumb: string;
  position: number;
}

export function getItem(db: Db, id: number): Record<string, unknown> {
  const item = db.prepare(`${ITEM_SELECT} WHERE i.id = ?`).get(id);
  if (!item) throw new HttpError(404, 'Item não encontrado');
  const photos = db.prepare('SELECT * FROM photos WHERE item_id = ? ORDER BY position, id').all(id);
  return { ...item, photos };
}

/** Ajusta campos dependentes: data da venda quando vira "vendido". */
function withDerived(input: ItemInput, current?: Record<string, unknown>): ItemInput & { sold_at?: string | null } {
  const out: ItemInput & { sold_at?: string | null } = { ...input };
  if (input.sale_status === 'vendido' && !current?.sold_at) out.sold_at = new Date().toISOString();
  if (input.sale_status && input.sale_status !== 'vendido') out.sold_at = null;
  return out;
}

export function itemsRouter(db: Db, uploadsDir: string): Router {
  const router = Router();
  const upload = multer({
    storage: multer.memoryStorage(),
    limits: { fileSize: 25 * 1024 * 1024, files: 20 },
    fileFilter: (_req, file, cb) => cb(null, file.mimetype.startsWith('image/')),
  });

  router.get('/', (req, res) => {
    const f = listQuery.parse(req.query);
    const where: string[] = [];
    const params: (string | number)[] = [];
    if (f.destination) { where.push('i.destination = ?'); params.push(f.destination); }
    if (f.room) { where.push('(i.origin_room = ? OR i.dest_room = ?)'); params.push(f.room, f.room); }
    if (f.box_id !== undefined) {
      if (f.box_id === 0) where.push('i.box_id IS NULL');
      else { where.push('i.box_id = ?'); params.push(f.box_id); }
    }
    if (f.move_status) { where.push('i.move_status = ?'); params.push(f.move_status); }
    if (f.sale_status) { where.push('i.sale_status = ?'); params.push(f.sale_status); }
    if (f.q) {
      where.push('(i.name LIKE ? OR i.description LIKE ? OR i.category LIKE ?)');
      const like = `%${f.q}%`;
      params.push(like, like, like);
    }
    const sql = `${ITEM_SELECT} ${where.length ? `WHERE ${where.join(' AND ')}` : ''} ORDER BY i.updated_at DESC, i.id DESC`;
    res.json(db.prepare(sql).all(...params));
  });

  /** Altera vários itens de uma vez (tudo ou nada). */
  router.post('/bulk', (req, res) => {
    const { ids, patch } = bulkUpdateSchema.parse(req.body);
    const items = ids.map((id) => getItem(db, id)); // 404 se algum não existir
    db.exec('BEGIN');
    try {
      for (const current of items) {
        const data = withDerived(patch, current);
        const keys = Object.keys(data) as (keyof typeof data)[];
        db.prepare(`UPDATE items SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ?`).run(
          ...keys.map((k) => data[k] ?? null),
          current.id as number,
        );
      }
      db.exec('COMMIT');
    } catch (e) {
      db.exec('ROLLBACK');
      throw e;
    }
    res.json({ updated: items.length });
  });

  /** Exclui vários itens (e as fotos deles). */
  router.post('/bulk-delete', async (req, res) => {
    const { ids } = bulkDeleteSchema.parse(req.body);
    const marks = ids.map(() => '?').join(', ');
    const photos = db.prepare(`SELECT * FROM photos WHERE item_id IN (${marks})`).all(...ids) as unknown as PhotoRow[];
    const result = db.prepare(`DELETE FROM items WHERE id IN (${marks})`).run(...ids);
    await Promise.all(photos.map((p) => deleteImage(uploadsDir, p)));
    res.json({ deleted: Number(result.changes) });
  });

  router.get('/:id', (req, res) => {
    res.json(getItem(db, parseId(req.params.id)));
  });

  router.post('/', (req, res) => {
    const data = withDerived(createSchema.parse(req.body));
    const keys = Object.keys(data) as (keyof typeof data)[];
    const result = db
      .prepare(`INSERT INTO items (${keys.join(', ')}) VALUES (${keys.map(() => '?').join(', ')})`)
      .run(...keys.map((k) => data[k] ?? null));
    res.status(201).json(getItem(db, Number(result.lastInsertRowid)));
  });

  router.patch('/:id', (req, res) => {
    const id = parseId(req.params.id);
    const current = getItem(db, id);
    const data = withDerived(updateSchema.parse(req.body), current);
    const keys = Object.keys(data) as (keyof typeof data)[];
    if (keys.length) {
      db.prepare(`UPDATE items SET ${keys.map((k) => `${k} = ?`).join(', ')}, updated_at = datetime('now') WHERE id = ?`).run(
        ...keys.map((k) => data[k] ?? null),
        id,
      );
    }
    res.json(getItem(db, id));
  });

  router.delete('/:id', async (req, res) => {
    const id = parseId(req.params.id);
    getItem(db, id);
    const photos = db.prepare('SELECT * FROM photos WHERE item_id = ?').all(id) as unknown as PhotoRow[];
    db.prepare('DELETE FROM items WHERE id = ?').run(id);
    await Promise.all(photos.map((p) => deleteImage(uploadsDir, p)));
    res.status(204).end();
  });

  // ---- fotos ----
  router.post('/:id/photos', upload.array('photos', 20), async (req, res) => {
    const id = parseId(req.params.id);
    getItem(db, id);
    const files = (req.files as Express.Multer.File[] | undefined) ?? [];
    if (!files.length) throw new HttpError(400, 'Nenhuma imagem enviada');
    const { maxPos } = db.prepare('SELECT COALESCE(MAX(position), -1) AS maxPos FROM photos WHERE item_id = ?').get(id) as {
      maxPos: number;
    };
    const insert = db.prepare('INSERT INTO photos (item_id, file, thumb, position) VALUES (?, ?, ?, ?)');
    let pos = maxPos;
    for (const f of files) {
      let saved;
      try {
        saved = await saveImage(f.buffer, uploadsDir);
      } catch {
        throw new HttpError(400, `Não foi possível ler a imagem "${f.originalname}"`);
      }
      insert.run(id, saved.file, saved.thumb, ++pos);
    }
    db.prepare("UPDATE items SET updated_at = datetime('now') WHERE id = ?").run(id);
    res.status(201).json(getItem(db, id));
  });

  /** Define a ordem das fotos; a primeira é a capa. */
  router.put('/:id/photos/order', (req, res) => {
    const id = parseId(req.params.id);
    const ids = z.array(z.number().int()).parse(req.body?.ids);
    const update = db.prepare('UPDATE photos SET position = ? WHERE id = ? AND item_id = ?');
    ids.forEach((photoId, index) => update.run(index, photoId, id));
    res.json(getItem(db, id));
  });

  router.delete('/:id/photos/:photoId', async (req, res) => {
    const id = parseId(req.params.id);
    const photoId = parseId(req.params.photoId);
    const photo = db.prepare('SELECT * FROM photos WHERE id = ? AND item_id = ?').get(photoId, id) as unknown as PhotoRow | undefined;
    if (!photo) throw new HttpError(404, 'Foto não encontrada');
    db.prepare('DELETE FROM photos WHERE id = ?').run(photoId);
    await deleteImage(uploadsDir, photo);
    res.json(getItem(db, id));
  });

  return router;
}
