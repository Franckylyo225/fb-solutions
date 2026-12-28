import { requireAdmin } from '../_lib/auth.js';
import { cleanBody, imagePath, slugify } from '../_lib/content.js';
import { query } from '../_lib/db.js';
import { handler, HttpError, idParam, json, readJson, text } from '../_lib/http.js';

const FIELDS = ['is_published', 'published_on', 'image', 'category_en', 'category_fr', 'title_en', 'title_fr',
  'excerpt_en', 'excerpt_fr', 'body_en', 'body_fr'];

async function readArticle(request) {
  const b = await readJson(request);
  const a = {
    is_published: b.is_published === true,
    published_on: text(b.published_on, 10),
    image: imagePath(b.image),
    category_en: text(b.category_en, 60), category_fr: text(b.category_fr, 60),
    title_en: text(b.title_en, 200), title_fr: text(b.title_fr, 200),
    excerpt_en: text(b.excerpt_en, 400), excerpt_fr: text(b.excerpt_fr, 400),
    body_en: cleanBody(b.body_en), body_fr: cleanBody(b.body_fr),
  };
  if (!a.title_en && !a.title_fr) throw new HttpError(400, 'Ajoutez un titre dans au moins une langue.');
  const parsed = new Date(a.published_on);
  if (Number.isNaN(parsed.getTime()) || parsed.toISOString().slice(0, 10) !== a.published_on) {
    throw new HttpError(400, 'Date invalide.');
  }
  return a;
}

export const GET = handler(async request => {
  await requireAdmin(request);
  return json(await query('select * from articles order by published_on desc, id desc'));
});

export const POST = handler(async request => {
  await requireAdmin(request);
  const a = await readArticle(request);
  const base = slugify(a.title_en || a.title_fr);
  for (let n = 1; n < 50; n++) {
    const [row] = await query(
      `insert into articles (slug, ${FIELDS.join(', ')}) values ($1, ${FIELDS.map((_, i) => `$${i + 2}`).join(', ')})
       on conflict (slug) do nothing returning *`,
      [n === 1 ? base : `${base}-${n}`, ...FIELDS.map(f => a[f])],
    );
    if (row) return json(row, 201);
  }
  throw new HttpError(409, 'Trop d’articles portent ce titre.');
});

export const PUT = handler(async request => {
  await requireAdmin(request);
  const id = idParam(request);
  const a = await readArticle(request);
  const [row] = await query(
    `update articles set ${FIELDS.map((f, i) => `${f} = $${i + 2}`).join(', ')} where id = $1 returning *`,
    [id, ...FIELDS.map(f => a[f])],
  );
  if (!row) throw new HttpError(404, 'Article introuvable.');
  return json(row);
});

export const DELETE = handler(async request => {
  await requireAdmin(request);
  await query('delete from articles where id = $1', [idParam(request)]);
  return json({ ok: true });
});
