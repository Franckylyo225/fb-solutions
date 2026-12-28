// Serveur local : pages, réécritures de vercel.json et fonctions /api, avec un Postgres embarqué (.dev-db).
import { createServer } from 'node:http';
import { existsSync, readFileSync, statSync } from 'node:fs';
import { extname, join, normalize } from 'node:path';
import { fileURLToPath } from 'node:url';

const root = fileURLToPath(new URL('..', import.meta.url));
const port = Number(process.env.PORT || 8080);
const DEV_ADMIN = { email: 'admin@local.test', password: 'local-seulement' };

if (!process.env.DATABASE_URL) {
  const { PGlite } = await import('@electric-sql/pglite');
  const { PGLiteSocketServer } = await import('@electric-sql/pglite-socket');
  const db = await PGlite.create(process.env.DEV_DB || join(root, '.dev-db'));
  const dbPort = port + 1000;
  await new PGLiteSocketServer({ db, port: dbPort, host: '127.0.0.1' }).start();
  process.env.DATABASE_URL = `postgres://postgres@127.0.0.1:${dbPort}/postgres?sslmode=disable`;
  process.env.PG_POOL_MAX = '1';
  const { query } = await import('../api/_lib/db.js');
  const { setup } = await import('./setup.mjs');
  await setup();
  const [admin] = await query('select 1 from admins');
  if (!admin) await setup(DEV_ADMIN.email, DEV_ADMIN.password);
  console.log(`Base locale. Compte de test : ${DEV_ADMIN.email} / ${DEV_ADMIN.password}`);
}

const TYPES = {
  '.html': 'text/html; charset=utf-8', '.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json',
  '.jpg': 'image/jpeg', '.png': 'image/png', '.svg': 'image/svg+xml', '.webp': 'image/webp', '.ico': 'image/x-icon', '.txt': 'text/plain',
};
const rewrites = JSON.parse(readFileSync(join(root, 'vercel.json'))).rewrites.map(({ source, destination }) => ({
  pattern: new RegExp(`^${source.replace(/:(\w+)/g, '(?<$1>[^/]+)')}/?$`), destination,
}));
const isFile = path => existsSync(path) && statSync(path).isFile();

function staticFile(pathname) {
  const path = normalize(join(root, pathname));
  if (!path.startsWith(root) || /\/(\.|api\/|node_modules\/|scripts\/)/.test(path.slice(root.length - 1))) return null;
  return [path, `${path.replace(/\/$/, '')}.html`, join(path, 'index.html')].find(isFile);
}

async function callFunction(req, url, target) {
  const file = join(root, `${target.pathname}.js`);
  if (!/^\/api\/[\w/-]+$/.test(target.pathname) || !isFile(file)) return null;
  const fn = (await import(file))[req.method];
  if (!fn) return new Response('Method Not Allowed', { status: 405 });
  const chunks = [];
  for await (const chunk of req) chunks.push(chunk);
  const full = new URL(url);
  for (const [key, value] of target.searchParams) full.searchParams.set(key, value);
  return fn(new Request(full, {
    method: req.method, headers: req.headers, body: ['GET', 'HEAD'].includes(req.method) ? undefined : Buffer.concat(chunks),
  }));
}

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, `http://localhost:${port}`);
    const pathname = decodeURIComponent(url.pathname);
    const file = staticFile(pathname);
    if (file) {
      res.writeHead(200, { 'Content-Type': TYPES[extname(file)] || 'application/octet-stream', 'Cache-Control': 'no-store' });
      return res.end(readFileSync(file));
    }
    const rule = rewrites.map(r => ({ ...r, match: pathname.match(r.pattern) })).find(r => r.match);
    const target = rule
      ? new URL(rule.destination.replace(/:(\w+)/g, (_, k) => encodeURIComponent(rule.match.groups[k])), url)
      : url;
    const response = await callFunction(req, url, target);
    if (!response) {
      res.writeHead(404, { 'Content-Type': TYPES['.html'] });
      return res.end(readFileSync(join(root, '404.html')));
    }
    res.writeHead(response.status, Object.fromEntries(response.headers));
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (err) {
    console.error(err);
    res.writeHead(500).end('Erreur du serveur local');
  }
}).listen(port, '127.0.0.1', () => console.log(`http://localhost:${port}`));
