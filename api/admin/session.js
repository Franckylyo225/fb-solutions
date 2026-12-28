import { checkPassword, closeSession, hashPassword, openSession, requireAdmin } from '../_lib/auth.js';
import { query } from '../_lib/db.js';
import { clientIp, handler, HttpError, json, rateLimit, readJson, text } from '../_lib/http.js';
import { mailConfigured } from '../_lib/mail.js';

const password = value => (typeof value === 'string' ? value.slice(0, 200) : '');

export const GET = handler(async request => {
  const { email } = await requireAdmin(request);
  return json({ email, mailConfigured });
});

export const POST = handler(async request => {
  const body = await readJson(request);
  const email = text(body.email, 200).toLowerCase();
  if (!(await rateLimit(`login:${clientIp(request)}`, 10, 15))) {
    throw new HttpError(429, 'Trop de tentatives. Réessayez dans 15 minutes.');
  }
  const [admin] = await query('select id, password_hash from admins where email = $1', [email]);
  if (!(await checkPassword(password(body.password), admin?.password_hash))) {
    throw new HttpError(401, 'Email ou mot de passe incorrect.');
  }
  return json({ email, mailConfigured }, 200, { 'Set-Cookie': await openSession(request, admin.id) });
});

export const PUT = handler(async request => {
  const admin = await requireAdmin(request);
  const body = await readJson(request);
  const next = password(body.next);
  if (!(await rateLimit(`password:${admin.id}`, 10, 15))) throw new HttpError(429, 'Trop de tentatives. Réessayez dans 15 minutes.');
  if (!(await checkPassword(password(body.current), admin.password_hash))) throw new HttpError(400, 'Mot de passe actuel incorrect.');
  if (next.length < 10) throw new HttpError(400, 'Le nouveau mot de passe doit avoir au moins 10 caractères.');
  await query('update admins set password_hash = $2 where id = $1', [admin.id, await hashPassword(next)]);
  await query('delete from sessions where admin_id = $1', [admin.id]);
  return json({ ok: true }, 200, { 'Set-Cookie': await openSession(request, admin.id) });
});

export const DELETE = handler(async request => json({ ok: true }, 200, { 'Set-Cookie': await closeSession(request) }));
