import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';
import { lanAddresses, publicBaseUrl } from './network.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// chaves opcionais (ex.: Mercado Livre) ficam em .env na raiz do projeto
try {
  process.loadEnvFile(path.join(root, '.env'));
} catch {
  /* sem .env: tudo funciona, só sem sugestão automática de preço */
}
const dataDir = process.env.DATA_DIR ?? path.join(root, 'data');
const port = Number(process.env.API_PORT ?? 3000);

const publicUrl = publicBaseUrl(port);
const { app } = createApp({ dataDir, webDist: path.join(root, 'web', 'dist'), publicUrl, autoBackup: true });

app.listen(port, '0.0.0.0', () => {
  const lines = [
    `\n  Mudança & Vendas rodando`,
    `  PC:      http://localhost:${port}`,
    ...lanAddresses().map((ip) => `  Celular: http://${ip}:${port}`),
    `  QR code: ${publicUrl}`,
    `  Dados:   ${dataDir}\n`,
  ];
  process.stdout.write(lines.join('\n') + '\n');
});
