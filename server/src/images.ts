import sharp from 'sharp';
import crypto from 'node:crypto';
import fs from 'node:fs/promises';
import path from 'node:path';

export interface SavedImage {
  file: string;
  thumb: string;
}

/** Corrige a rotação (EXIF), reduz para 1600px e gera miniatura de 400px, ambos em JPEG. */
export async function saveImage(buffer: Buffer, uploadsDir: string): Promise<SavedImage> {
  await fs.mkdir(uploadsDir, { recursive: true });
  const id = `${Date.now().toString(36)}-${crypto.randomBytes(5).toString('hex')}`;
  const file = `${id}.jpg`;
  const thumb = `${id}_t.jpg`;
  const base = sharp(buffer, { failOn: 'error' }).rotate();
  await base
    .clone()
    .resize({ width: 1600, height: 1600, fit: 'inside', withoutEnlargement: true })
    .jpeg({ quality: 82, mozjpeg: true })
    .toFile(path.join(uploadsDir, file));
  await base
    .clone()
    .resize({ width: 400, height: 400, fit: 'cover' })
    .jpeg({ quality: 75, mozjpeg: true })
    .toFile(path.join(uploadsDir, thumb));
  return { file, thumb };
}

export async function deleteImage(uploadsDir: string, img: SavedImage): Promise<void> {
  await Promise.all(
    [img.file, img.thumb].map((f) => fs.rm(path.join(uploadsDir, path.basename(f)), { force: true })),
  );
}
