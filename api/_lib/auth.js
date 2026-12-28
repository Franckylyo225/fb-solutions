import { createHash, randomBytes, scrypt as scryptCb, timingSafeEqual } from 'node:crypto';
import { promisify } from 'node:util';
import { query } from './db.js';
import { HttpError } from './http.js';

const scrypt = promisify(scryptCb);
const COOKIE = 'fbs_session';
const DAYS = 14;
const sha256 = value => createHash('sha256').update(value).digest('hex');

export async function hashPassword(password) {
  const salt = randomBytes(16);
  return `${salt.toString('hex')}:${(await scrypt(password, salt, 64)).toString('hex')}`;
}

// Compte inexistant : même temps de calcul, pour ne pas révéler les adresses valides.
const DUMMY = `${'0'.repeat(32)}:${'0'.repeat(128)}`;
export async function checkPassword(password, stored) {
  const [salt, hash] = (stored || DUMMY).split(':');
  const computed = await scrypt(password, Buffer.from(salt, 'hex'), 64);
  return timingSafeEqual(computed, Buffer.from(hash, 'hex')) && Boolean(stored);
}

const readToken = request =>
  (request.headers.get('cookie') || '').match(new RegExp(`(?:^|;\\s*)${COOKIE}=([a-f0-9]{64})`))?.[1];

const cookie = (request, value, maxAge) => {
  const secure = /^(localhost|127\.0\.0\.1)(:|$)/.test(request.headers.get('host') || '') ? '' : '; Secure';
  return `${COOKIE}=${value}; Path=/; HttpOnly; SameSite=Strict; Max-Age=${maxAge}${secure}`;
};

export async function openSession(request, adminId) {
  const token = randomBytes(32).toString('hex');
  await query('delete from sessions where expires_at < now()');
  await query('insert into sessions (token_hash, admin_id, expires_at) values ($1, $2, now() + make_interval(days => $3))', [
    sha256(token), adminId, DAYS,
  ]);
  return cookie(request, token, DAYS * 86400);
}

export async function closeSession(request) {
  const token = readToken(request);
  if (token) await query('delete from sessions where token_hash = $1', [sha256(token)]);
  return cookie(request, '', 0);
}

export async function requireAdmin(request) {
  const token = readToken(request);
  const [admin] = token
    ? await query(
        `select a.id, a.email, a.password_hash from sessions s join admins a on a.id = s.admin_id
         where s.token_hash = $1 and s.expires_at > now()`,
        [sha256(token)],
      )
    : [];
  if (!admin) throw new HttpError(401, 'Connexion requise.');
  return admin;
}
