import { requireAdmin } from '../_lib/auth.js';
import { imagePath } from '../_lib/content.js';
import { query } from '../_lib/db.js';
import { handler, HttpError, idParam, json, readJson, text } from '../_lib/http.js';

const FIELDS = ['is_published', 'position', 'author', 'role_en', 'role_fr', 'quote_en', 'quote_fr', 'image'];

async function readTestimonial(request) {
  const b = await readJson(request);
  const t = {
    is_published: b.is_published === true,
    position: Math.min(Math.max(Math.trunc(Number(b.position)) || 0, 0), 9999),
    author: text(b.author, 120),
    role_en: text(b.role_en, 160), role_fr: text(b.role_fr, 160),
    quote_en: text(b.quote_en, 1000), quote_fr: text(b.quote_fr, 1000),
    image: imagePath(b.image),
  };
  if (!t.author) throw new HttpError(400, 'Ajoutez le nom de la personne.');
  if (!t.quote_en && !t.quote_fr) throw new HttpError(400, 'Ajoutez le témoignage dans au moins une langue.');
  return t;
}

export const GET = handler(async request => {
  await requireAdmin(request);
  return json(await query('select * from testimonials order by position, id'));
});

export const POST = handler(async request => {
  await requireAdmin(request);
  const t = await readTestimonial(request);
  const [row] = await query(
    `insert into testimonials (${FIELDS.join(', ')}) values (${FIELDS.map((_, i) => `$${i + 1}`).join(', ')}) returning *`,
    FIELDS.map(f => t[f]),
  );
  return json(row, 201);
});

export const PUT = handler(async request => {
  await requireAdmin(request);
  const id = idParam(request);
  const t = await readTestimonial(request);
  const [row] = await query(
    `update testimonials set ${FIELDS.map((f, i) => `${f} = $${i + 2}`).join(', ')} where id = $1 returning *`,
    [id, ...FIELDS.map(f => t[f])],
  );
  if (!row) throw new HttpError(404, 'Témoignage introuvable.');
  return json(row);
});

export const DELETE = handler(async request => {
  await requireAdmin(request);
  await query('delete from testimonials where id = $1', [idParam(request)]);
  return json({ ok: true });
});
