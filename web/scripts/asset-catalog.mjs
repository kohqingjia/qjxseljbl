import { readdir } from 'node:fs/promises';
import { resolve, relative, sep } from 'node:path';

const manifestPath = 'daylings/asset-catalog.json';
const mediaPattern = /\.(?:png|jpe?g|webp|gif|avif|svg|ico|bmp|apng|mp3|wav|ogg|m4a|flac|aac|webm|mp4|woff2?|ttf|otf)$/i;

async function scan(root, dir = root) {
  const entries = await readdir(dir, { withFileTypes: true }).catch(error => {
    if (error.code === 'ENOENT') return [];
    throw error;
  });
  const files = await Promise.all(entries.map(async entry => {
    const path = resolve(dir, entry.name);
    if (entry.isDirectory()) return scan(root, path);
    if (entry.isFile() && mediaPattern.test(entry.name)) return [relative(root, path).split(sep).join('/')];
    return [];
  }));
  return files.flat();
}

function item(path, source) {
  const name = path.split('/').pop();
  return {
    name,
    path: '/' + path.split('/').map(encodeURIComponent).join('/'),
    source,
    type: /\.(mp3|wav|ogg|m4a|flac|aac)$/i.test(path) ? 'audio' :
      /\.(mp4|webm)$/i.test(path) ? 'video' :
      /\.(woff2?|ttf|otf)$/i.test(path) ? 'font' : 'image'
  };
}
async function catalog(publicDir, bundle = {}) {
  const files = publicDir ? await scan(publicDir) : [];
  const items = files.map(path => item(path, 'public'));
  for (const [path, entry] of Object.entries(bundle)) {
    if (entry.type === 'asset' && mediaPattern.test(path) && !files.includes(path)) items.push(item(path, 'bundle'));
  }
  items.sort((a,b) => a.path.localeCompare(b.path));
  return JSON.stringify({ version: 1, items }, null, 2);
}

export function assetCatalog() {
  let publicDir;
  return {
    name: 'daylings-asset-catalog',
    configResolved(config) { publicDir = config.publicDir; },
    configureServer(server) {
      server.middlewares.use('/' + manifestPath, async (req, res, next) => {
        if (req.method !== 'GET') return next();
        try {
          res.setHeader('Content-Type', 'application/json; charset=utf-8');
          res.setHeader('Cache-Control', 'no-store');
          res.end(await catalog(publicDir));
        } catch (error) {
          server.config.logger.error(String(error));
          res.statusCode = 500;
          res.end('{"error":"Could not list assets"}');
        }
      });
    },
    async generateBundle(_, bundle) {
      this.emitFile({ type: 'asset', fileName: manifestPath, source: await catalog(publicDir, bundle) });
    }
  };
}
