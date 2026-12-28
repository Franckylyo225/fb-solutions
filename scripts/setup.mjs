// Usage : node --env-file=.env.local scripts/setup.mjs [email-admin]
// Crée les tables et le contenu de départ ; avec un email, crée le compte ou remplace son mot de passe.
import { randomBytes } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { pathToFileURL } from 'node:url';
import { hashPassword } from '../api/_lib/auth.js';
import { cleanBody } from '../api/_lib/content.js';
import { closeDb, query } from '../api/_lib/db.js';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');

export async function setup(email, password = randomBytes(12).toString('base64url')) {
  for (const statement of read('../api/_lib/schema.sql').split(';').filter(s => s.trim())) await query(statement);
  const [{ empty }] = await query(
    'select not exists (select 1 from articles) and not exists (select 1 from testimonials) and not exists (select 1 from admins) as empty',
  );
  if (empty) {
    const { articles, testimonials } = JSON.parse(read('./seed.json'));
    for (const [slug, day, image, ...rest] of articles) {
      await query(
        `insert into articles (slug, published_on, image, category_en, category_fr, title_en, title_fr, excerpt_en, excerpt_fr, body_en, body_fr, is_published)
         values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,true)`,
        [slug, day, `/images/product-${image}.jpg`, ...rest, ...['en', 'fr'].map(lang => cleanBody(read(`./articles/${slug}.${lang}.html`)))],
      );
    }
    for (const [i, t] of testimonials.entries()) {
      await query(
        `insert into testimonials (author, role_en, role_fr, quote_en, quote_fr, image, position, is_published)
         values ($1,$2,$3,$4,$5,$6,$7,true)`,
        [...t, i + 1],
      );
    }
  }
  if (!email) return null;
  const [admin] = await query(
    `insert into admins (email, password_hash) values ($1, $2)
     on conflict (email) do update set password_hash = excluded.password_hash returning id`,
    [email.toLowerCase(), await hashPassword(password)],
  );
  await query('delete from sessions where admin_id = $1', [admin.id]);
  return password;
}

if (import.meta.url === pathToFileURL(process.argv[1]).href) {
  const password = await setup(process.argv[2]);
  console.log('Base prête.');
  if (password) console.log(`Compte : ${process.argv[2]}\nMot de passe provisoire : ${password}`);
  await closeDb();
}
