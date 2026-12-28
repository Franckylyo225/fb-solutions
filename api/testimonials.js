import { query } from './_lib/db.js';
import { handler, json } from './_lib/http.js';

export const GET = handler(async () =>
  json(
    await query(`select author, role_en, role_fr, quote_en, quote_fr, image from testimonials
                 where is_published order by position, id`),
    200,
    { 'Cache-Control': 'public, max-age=0, s-maxage=30, stale-while-revalidate=60' },
  ));
