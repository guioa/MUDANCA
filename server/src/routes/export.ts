import { Router } from 'express';
import { ZipArchive } from 'archiver';
import path from 'node:path';
import type { Db } from '../db.js';

const MOVE_LABEL: Record<string, string> = {
  a_embalar: 'A embalar',
  embalado: 'Embalado',
  transportado: 'Transportado',
  desembalado: 'Desembalado',
};
const SALE_LABEL: Record<string, string> = { a_venda: 'À venda', reservado: 'Reservado', vendido: 'Vendido' };

function csvCell(v: unknown): string {
  const s = v === null || v === undefined ? '' : String(v);
  // evita injeção de fórmula ao abrir no Excel
  const safe = /^[=+\-@]/.test(s) ? `'${s}` : s;
  return /[";\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

const reais = (c: unknown): string => (typeof c === 'number' ? (c / 100).toFixed(2).replace('.', ',') : '');

export function toCsv(rows: unknown[][]): string {
  // ponto e vírgula + BOM: abre certo no Excel em português
  return '﻿' + rows.map((r) => r.map(csvCell).join(';')).join('\r\n');
}

export function exportRouter(db: Db, dataDir: string): Router {
  const router = Router();

  router.get('/mudanca.csv', (_req, res) => {
    const items = db
      .prepare(
        `SELECT i.*, b.number AS box_number FROM items i LEFT JOIN boxes b ON b.id = i.box_id
         WHERE destination = 'mudanca' ORDER BY b.number, i.name`,
      )
      .all() as Record<string, unknown>[];
    const rows = [
      ['Item', 'Descrição', 'Cômodo de origem', 'Cômodo de destino', 'Caixa', 'Status'],
      ...items.map((i) => [i.name, i.description, i.origin_room, i.dest_room, i.box_number, MOVE_LABEL[String(i.move_status)]]),
    ];
    res.attachment('mudanca.csv').type('text/csv; charset=utf-8').send(toCsv(rows));
  });

  router.get('/vendas.csv', (_req, res) => {
    const items = db.prepare("SELECT * FROM items WHERE destination = 'venda' ORDER BY sale_status, name").all() as Record<
      string,
      unknown
    >[];
    const rows = [
      ['Item', 'Descrição', 'Preço pedido (R$)', 'Status', 'Vendido por (R$)', 'Comprador', 'Contato', 'Data da venda'],
      ...items.map((i) => [
        i.name,
        i.description,
        reais(i.price_asked),
        SALE_LABEL[String(i.sale_status)],
        reais(i.price_sold),
        i.buyer_name,
        i.buyer_contact,
        i.sold_at ? new Date(String(i.sold_at)).toLocaleDateString('pt-BR') : '',
      ]),
    ];
    res.attachment('vendas.csv').type('text/csv; charset=utf-8').send(toCsv(rows));
  });

  /** Zip com o banco (cópia consistente) e todas as fotos. */
  router.get('/backup.zip', async (_req, res) => {
    const snapshot = path.join(dataDir, `backup-${Date.now()}.sqlite`);
    db.exec(`VACUUM INTO '${snapshot.replace(/'/g, "''")}'`);
    const stamp = new Date().toISOString().slice(0, 10);
    res.attachment(`backup-mudanca-${stamp}.zip`);
    const zip = new ZipArchive({ zlib: { level: 1 } });
    zip.pipe(res);
    zip.file(snapshot, { name: 'banco.sqlite' });
    zip.directory(path.join(dataDir, 'uploads'), 'uploads');
    await zip.finalize();
    const { rm } = await import('node:fs/promises');
    await rm(snapshot, { force: true });
  });

  return router;
}
