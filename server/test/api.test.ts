import { afterAll, beforeAll, describe, expect, it } from 'vitest';
import request from 'supertest';
import sharp from 'sharp';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import type { Express } from 'express';
import type { Db } from '../src/db.js';
import { createApp } from '../src/app.js';

let app: Express;
let db: Db;
let dataDir: string;

beforeAll(() => {
  dataDir = fs.mkdtempSync(path.join(os.tmpdir(), 'mudanca-test-'));
  ({ app, db } = createApp({ dataDir }));
});
afterAll(() => {
  db.close();
  fs.rmSync(dataDir, { recursive: true, force: true });
});

const jpeg = (): Promise<Buffer> =>
  sharp({ create: { width: 2400, height: 1200, channels: 3, background: '#888' } }).jpeg().toBuffer();

describe('itens', () => {
  it('cria item a decidir e exige nome', async () => {
    const bad = await request(app).post('/api/items').send({ name: ' ' });
    expect(bad.status).toBe(400);
    const res = await request(app).post('/api/items').send({ name: 'Sofá', origin_room: 'Sala' });
    expect(res.status).toBe(201);
    expect(res.body.destination).toBe('indefinido');
    expect(res.body.photos).toEqual([]);
  });

  it('envia fotos, gera miniatura e define capa', async () => {
    const { body: item } = await request(app).post('/api/items').send({ name: 'Mesa', destination: 'venda' });
    const res = await request(app)
      .post(`/api/items/${item.id}/photos`)
      .attach('photos', await jpeg(), 'a.jpg')
      .attach('photos', await jpeg(), 'b.jpg');
    expect(res.status).toBe(201);
    expect(res.body.photos).toHaveLength(2);
    const meta = await sharp(path.join(dataDir, 'uploads', res.body.photos[0].file)).metadata();
    expect(meta.width).toBe(1600);
    expect(res.body.cover_thumb).toBe(res.body.photos[0].thumb);

    const [p1, p2] = res.body.photos;
    const reordered = await request(app).put(`/api/items/${item.id}/photos/order`).send({ ids: [p2.id, p1.id] });
    expect(reordered.body.cover_thumb).toBe(p2.thumb);

    const removed = await request(app).delete(`/api/items/${item.id}/photos/${p2.id}`);
    expect(removed.body.photos).toHaveLength(1);
    expect(fs.existsSync(path.join(dataDir, 'uploads', p2.file))).toBe(false);
  });

  it('rejeita arquivo que não é imagem válida', async () => {
    const { body: item } = await request(app).post('/api/items').send({ name: 'X' });
    const res = await request(app)
      .post(`/api/items/${item.id}/photos`)
      .attach('photos', Buffer.from('not an image'), { filename: 'x.jpg', contentType: 'image/jpeg' });
    expect(res.status).toBe(400);
  });

  it('move item entre Mudança e Venda e filtra por destino', async () => {
    const { body: item } = await request(app).post('/api/items').send({ name: 'Geladeira', destination: 'mudanca' });
    await request(app).patch(`/api/items/${item.id}`).send({ destination: 'venda', price_asked: 150000 });
    const vendas = await request(app).get('/api/items?destination=venda');
    expect(vendas.body.map((i: { name: string }) => i.name)).toContain('Geladeira');
    const mudanca = await request(app).get('/api/items?destination=mudanca');
    expect(mudanca.body.map((i: { name: string }) => i.name)).not.toContain('Geladeira');
  });

  it('marca data de venda ao vender', async () => {
    const { body: item } = await request(app).post('/api/items').send({ name: 'TV', destination: 'venda', price_asked: 80000 });
    const sold = await request(app).patch(`/api/items/${item.id}`).send({ sale_status: 'vendido', price_sold: 70000 });
    expect(sold.body.sold_at).toBeTruthy();
    const back = await request(app).patch(`/api/items/${item.id}`).send({ sale_status: 'a_venda' });
    expect(back.body.sold_at).toBeNull();
    await request(app).patch(`/api/items/${item.id}`).send({ sale_status: 'vendido' });
  });
});

describe('caixas', () => {
  it('numera caixas automaticamente e propaga status para os itens', async () => {
    const { body: b1 } = await request(app).post('/api/boxes').send({ label: 'Cozinha - pratos' });
    const { body: b2 } = await request(app).post('/api/boxes').send({});
    expect(b2.number).toBe(b1.number + 1);
    const { body: item } = await request(app)
      .post('/api/items')
      .send({ name: 'Pratos', destination: 'mudanca', box_id: b1.id });
    await request(app).patch(`/api/boxes/${b1.id}`).send({ status: 'embalado' });
    const { body: after } = await request(app).get(`/api/items/${item.id}`);
    expect(after.move_status).toBe('embalado');
    expect(after.box_number).toBe(b1.number);
    const { body: box } = await request(app).get(`/api/boxes/${b1.id}`);
    expect(box.item_count).toBe(1);
  });
});

describe('resumo e exportação', () => {
  it('calcula o resumo financeiro das vendas', async () => {
    const { body: s } = await request(app).get('/api/summary');
    // Mesa (sem preço), Geladeira 1500,00 à venda, TV 800,00 vendida por 700,00
    expect(s.sale.expected_cents).toBe(230000);
    expect(s.sale.sold_cents).toBe(70000);
    expect(s.sale.remaining_cents).toBe(150000);
    expect(s.move.boxes).toBe(2);
    expect(s.undecided).toBeGreaterThanOrEqual(1);
  });

  it('exporta CSV de vendas protegido contra fórmulas', async () => {
    await request(app).post('/api/items').send({ name: '=HYPERLINK("x")', destination: 'venda' });
    const res = await request(app).get('/api/export/vendas.csv');
    expect(res.status).toBe(200);
    expect(res.text).toContain('TV;');
    expect(res.text).toContain(`"'=HYPERLINK(""x"")"`);
  });

  it('gera backup zip', async () => {
    const res = await request(app).get('/api/export/backup.zip').buffer(true).parse((r, cb) => {
      const chunks: Buffer[] = [];
      r.on('data', (c: Buffer) => chunks.push(c));
      r.on('end', () => cb(null, Buffer.concat(chunks)));
    });
    expect(res.status).toBe(200);
    expect((res.body as Buffer).subarray(0, 2).toString()).toBe('PK');
  });
});

describe('cômodos', () => {
  it('renomeia o cômodo nos itens e caixas e exclui deixando "sem cômodo"', async () => {
    const { body: room } = await request(app).post('/api/rooms').send({ name: 'Quarto do bebê' });
    const { body: item } = await request(app)
      .post('/api/items')
      .send({ name: 'Berço', destination: 'mudanca', origin_room: 'Quarto do bebê', dest_room: 'Quarto do bebê' });
    const { body: box } = await request(app).post('/api/boxes').send({ dest_room: 'Quarto do bebê' });

    const dup = await request(app).patch(`/api/rooms/${room.id}`).send({ name: 'sala' });
    expect(dup.status).toBe(409);

    const renamed = await request(app).patch(`/api/rooms/${room.id}`).send({ name: 'Quarto das crianças' });
    expect(renamed.body).toMatchObject({ name: 'Quarto das crianças', item_count: 1 });
    const { body: after } = await request(app).get(`/api/items/${item.id}`);
    expect([after.origin_room, after.dest_room]).toEqual(['Quarto das crianças', 'Quarto das crianças']);
    expect((await request(app).get(`/api/boxes/${box.id}`)).body.dest_room).toBe('Quarto das crianças');

    expect((await request(app).delete(`/api/rooms/${room.id}`)).status).toBe(204);
    const { body: orphan } = await request(app).get(`/api/items/${item.id}`);
    expect([orphan.origin_room, orphan.dest_room]).toEqual([null, null]);
    const { body: rooms } = await request(app).get('/api/rooms');
    expect(rooms.map((r: { name: string }) => r.name)).not.toContain('Quarto das crianças');
  });
});

describe('planta', () => {
  it('salva e tira o cômodo da planta', async () => {
    const { body: room } = await request(app).post('/api/rooms').send({ name: 'Varanda' });
    expect(room.plan_w).toBeNull();
    const placed = await request(app).put(`/api/rooms/${room.id}/plan`).send({ x: 1, y: 2, w: 3.5, d: 2.4 });
    expect(placed.body).toMatchObject({ plan_x: 1, plan_y: 2, plan_w: 3.5, plan_d: 2.4 });
    expect((await request(app).put(`/api/rooms/${room.id}/plan`).send({ x: 0, y: 0, w: 0.1, d: 3 })).status).toBe(400);
    const removed = await request(app).delete(`/api/rooms/${room.id}/plan`);
    expect(removed.body.plan_x).toBeNull();
  });

  it('guarda medidas, posição e rotação do móvel', async () => {
    const { body: item } = await request(app).post('/api/items').send({ name: 'Cama', destination: 'mudanca' });
    const res = await request(app)
      .patch(`/api/items/${item.id}`)
      .send({ width_cm: 160, depth_cm: 200, height_cm: 50, plan_x: 2.5, plan_y: 1.75, plan_rot: 90 });
    expect(res.body).toMatchObject({ width_cm: 160, depth_cm: 200, height_cm: 50, plan_x: 2.5, plan_y: 1.75, plan_rot: 90 });
    expect((await request(app).patch(`/api/items/${item.id}`).send({ plan_rot: 45 })).status).toBe(400);
  });
});

describe('migração', () => {
  it('adiciona as colunas novas em um banco antigo sem perder dados', async () => {
    const { DatabaseSync } = await import('node:sqlite');
    const { migrate } = await import('../src/db.js');
    const old = new DatabaseSync(':memory:');
    old.exec("CREATE TABLE rooms (id INTEGER PRIMARY KEY, name TEXT); CREATE TABLE items (id INTEGER PRIMARY KEY, name TEXT); INSERT INTO items (name) VALUES ('Sofá');");
    migrate(old);
    migrate(old); // idempotente
    const row = old.prepare('SELECT name, width_cm, plan_rot FROM items').get();
    expect(row).toEqual({ name: 'Sofá', width_cm: null, plan_rot: null });
    old.close();
  });
});

describe('ações em vários itens', () => {
  it('muda o status de vários itens e marca a data de venda', async () => {
    const a = (await request(app).post('/api/items').send({ name: 'Cadeira A', destination: 'venda' })).body;
    const b = (await request(app).post('/api/items').send({ name: 'Cadeira B', destination: 'venda' })).body;
    const res = await request(app).post('/api/items/bulk').send({ ids: [a.id, b.id], patch: { sale_status: 'vendido' } });
    expect(res.body).toEqual({ updated: 2 });
    const after = (await request(app).get(`/api/items/${b.id}`)).body;
    expect(after.sale_status).toBe('vendido');
    expect(after.sold_at).toBeTruthy();
  });

  it('recusa alteração vazia, campo não permitido e item inexistente', async () => {
    const a = (await request(app).post('/api/items').send({ name: 'Mesa' })).body;
    expect((await request(app).post('/api/items/bulk').send({ ids: [a.id], patch: {} })).status).toBe(400);
    expect((await request(app).post('/api/items/bulk').send({ ids: [], patch: { move_status: 'embalado' } })).status).toBe(400);
    expect((await request(app).post('/api/items/bulk').send({ ids: [a.id, 999999], patch: { move_status: 'embalado' } })).status).toBe(404);
    // nada mudou no item válido (tudo ou nada)
    expect((await request(app).get(`/api/items/${a.id}`)).body.move_status).toBe('a_embalar');
  });

  it('exclui vários itens com as fotos', async () => {
    const a = (await request(app).post('/api/items').send({ name: 'Vaso' })).body;
    await request(app).post(`/api/items/${a.id}/photos`).attach('photos', await jpeg(), 'v.jpg');
    const b = (await request(app).post('/api/items').send({ name: 'Quadro' })).body;
    const res = await request(app).post('/api/items/bulk-delete').send({ ids: [a.id, b.id] });
    expect(res.body).toEqual({ deleted: 2 });
    expect((await request(app).get(`/api/items/${a.id}`)).status).toBe(404);
  });
});

describe('ajustes e backups', () => {
  it('salva e limpa a data da mudança', async () => {
    expect((await request(app).get('/api/settings')).body).toEqual({ move_date: null });
    expect((await request(app).patch('/api/settings').send({ move_date: '2027-01-15' })).body.move_date).toBe('2027-01-15');
    expect((await request(app).patch('/api/settings').send({ move_date: '15/01/2027' })).status).toBe(400);
    expect((await request(app).patch('/api/settings').send({ theme: 'x' })).status).toBe(400);
    expect((await request(app).patch('/api/settings').send({ move_date: null })).body.move_date).toBeNull();
  });

  it('faz backup, lista, baixa e protege o nome do arquivo', async () => {
    const made = await request(app).post('/api/backups');
    expect(made.status).toBe(201);
    expect(made.body.name).toMatch(/^banco-\d{4}-\d{2}-\d{2}\.sqlite$/);
    const list = (await request(app).get('/api/backups')).body;
    expect(list[0].size).toBeGreaterThan(0);
    expect((await request(app).get(`/api/backups/${made.body.name}`)).status).toBe(200);
    expect((await request(app).get('/api/backups/..%2Fbanco.sqlite')).status).toBe(400);
    expect((await request(app).get('/api/backups/banco-1999-01-01.sqlite')).status).toBe(404);
  });

  it('não repete o backup do dia e guarda só os 7 mais recentes', async () => {
    const { runBackup, listBackups } = await import('../src/backup.js');
    const dir = fs.mkdtempSync(path.join(os.tmpdir(), 'mudanca-bkp-'));
    for (let day = 1; day <= 9; day++) runBackup(db, dir, { now: new Date(2027, 0, day) });
    expect(runBackup(db, dir, { now: new Date(2027, 0, 9) })).toBeNull();
    const names = listBackups(dir).map((b) => b.name);
    expect(names).toHaveLength(7);
    expect(names[0]).toBe('banco-2027-01-09.sqlite');
    expect(names).not.toContain('banco-2027-01-02.sqlite');
    fs.rmSync(dir, { recursive: true, force: true });
  });
});
