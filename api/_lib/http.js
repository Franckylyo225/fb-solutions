import { query } from './db.js';

export class HttpError extends Error {
  constructor(status, message) { super(message); this.status = status; }
}

export const json = (data, status = 200, headers = {}) =>
  Response.json(data, { status, headers: { 'Cache-Control': 'no-store', ...headers } });

export const handler = fn => async request => {
  try {
    return await fn(request);
  } catch (err) {
    if (err instanceof HttpError) return json({ error: err.message }, err.status);
    console.error(err);
    return json({ error: 'Erreur interne.' }, 500);
  }
};

export async function readJson(request) {
  if (!(request.headers.get('content-type') || '').startsWith('application/json')) {
    throw new HttpError(415, 'Format non accepté.');
  }
  const body = await request.json().catch(() => null);
  if (!body || typeof body !== 'object') throw new HttpError(400, 'Requête invalide.');
  return body;
}

export const text = (value, max) => (typeof value === 'string' ? value.trim().slice(0, max) : '');

export const isEmail = value => /^[^\s@<>"',;]+@[^\s@<>"',;]+\.[^\s@<>"',;]{2,}$/.test(value);

export const clientIp = request =>
  request.headers.get('x-real-ip') || (request.headers.get('x-forwarded-for') || '').split(',')[0].trim() || 'local';

export const idParam = request => {
  const id = Number(new URL(request.url, 'http://localhost').searchParams.get('id'));
  if (!Number.isInteger(id) || id < 1) throw new HttpError(400, 'Identifiant invalide.');
  return id;
};

export async function rateLimit(key, max, minutes) {
  await query(`delete from attempts where created_at < now() - interval '1 day'`);
  const [{ n }] = await query(
    `with added as (insert into attempts (key) values ($1))
     select count(*)::int as n from attempts where key = $1 and created_at > now() - make_interval(mins => $2)`,
    [key, minutes],
  );
  return n < max;
}

const ESCAPES = { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' };
export const esc = value => String(value ?? '').replace(/[&<>"']/g, c => ESCAPES[c]);
