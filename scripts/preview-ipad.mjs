// Preview only the built app. Supply a valid certificate for the host
// the iPad will open. Never publish a development server or its sources.
import { existsSync, readFileSync, realpathSync } from 'node:fs';
import { resolve, sep } from 'node:path';
import { isIP } from 'node:net';
import { build, preview } from 'vite';

const { IPAD_HOST: host = '127.0.0.1', IPAD_TLS_CERT: cert, IPAD_TLS_KEY: key } = process.env;
const port = Number(process.env.IPAD_PORT ?? 4175);
if (!cert || !key) throw new Error('Indiquez les chemins IPAD_TLS_CERT et IPAD_TLS_KEY hors du dossier public.');
if (!isIP(host) || host === '0.0.0.0' || host === '::') throw new Error('Indiquez l’adresse IP du Mac sur le réseau local dans IPAD_HOST.');
if (!Number.isInteger(port) || port < 1024 || port > 65535) throw new Error('IPAD_PORT doit être compris entre 1024 et 65535.');
// Check both the supplied name and the symlink target before the build
// copies public assets and clears dist. Some PEM files combine cert and key.
const roots = ['public', 'dist'].map(dir => existsSync(dir) ? realpathSync(dir) : resolve(dir));
function readPem(file) {
  const path = realpathSync(file);
  if (roots.some(dir => path.startsWith(dir + sep) || resolve(file).startsWith(dir + sep))) {
    throw new Error('Déplacez le certificat et la clé privée hors de public et de dist avant de lancer l’aperçu.');
  }
  return readFileSync(path);
}
const https = { cert: readPem(cert), key: readPem(key) };
await build({ logLevel: 'warn' });
const server = await preview({
  preview: { host, port, strictPort: true, https },
});
server.printUrls();
