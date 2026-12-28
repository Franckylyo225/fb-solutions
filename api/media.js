import { query } from './_lib/db.js';
import { handler, HttpError } from './_lib/http.js';

export const GET = handler(async request => {
  const id = new URL(request.url, 'http://localhost').searchParams.get('id') || '';
  const [file] = /^[0-9a-f-]{36}$/.test(id) ? await query('select mime, data from media where id = $1', [id]) : [];
  if (!file) throw new HttpError(404, 'Image introuvable.');
  return new Response(file.data, {
    headers: {
      'Content-Type': file.mime,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'public, max-age=31536000, immutable',
    },
  });
});
