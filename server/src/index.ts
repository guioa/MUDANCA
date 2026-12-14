import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { createApp } from './app.js';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../..');
// chaves opcionais (ex.: Mercado Livre) ficam em .env na raiz do projeto
try {
  process.loadEnvFile(path.join(root, '.env'));
} catch {
  /* sem .env: tudo funciona, só sem sugestão automática de preço */
}
const dataDir = process.env.DATA_DIR ?? path.join(root, 'data');
const port = Number(process.env.API_PORT ?? 3000);

const { app } = createApp({ dataDir, webDist: path.join(root, 'web', 'dist') });

function lanAddresses(): string[] {
  return Object.values(os.networkInterfaces())
    .flat()
    .filter((n): n is os.NetworkInterfaceInfo => !!n && n.family === 'IPv4' && !n.internal)
    .map((n) => n.address);
}

app.listen(port, '0.0.0.0', () => {
  const lines = [
    `\n  Mudança & Vendas rodando`,
    `  PC:      http://localhost:${port}`,
    ...lanAddresses().map((ip) => `  Celular: http://${ip}:${port}`),
    `  Dados:   ${dataDir}\n`,
  ];
  process.stdout.write(lines.join('\n') + '\n');
});
