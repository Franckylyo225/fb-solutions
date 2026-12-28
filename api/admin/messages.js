import { requireAdmin } from '../_lib/auth.js';
import { query } from '../_lib/db.js';
import { handler, HttpError, idParam, json, readJson } from '../_lib/http.js';

export const GET = handler(async request => {
  await requireAdmin(request);
  return json(await query('select * from messages order by created_at desc, id desc limit 1000'));
});

export const PATCH = handler(async request => {
  await requireAdmin(request);
  const id = idParam(request);
  const body = await readJson(request);
  const flag = value => (typeof value === 'boolean' ? value : null);
  const [row] = await query(
    `update messages set is_read = coalesce($2, is_read), is_archived = coalesce($3, is_archived) where id = $1 returning *`,
    [id, flag(body.is_read), flag(body.is_archived)],
  );
  if (!row) throw new HttpError(404, 'Message introuvable.');
  return json(row);
});

export const DELETE = handler(async request => {
  await requireAdmin(request);
  await query('delete from messages where id = $1', [idParam(request)]);
  return json({ ok: true });
});
