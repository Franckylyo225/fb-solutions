import { requireAdmin } from '../_lib/auth.js';
import { query } from '../_lib/db.js';
import { handler, HttpError, json } from '../_lib/http.js';

const MAX = 3 * 1024 * 1024;

function sniff(b) {
  if (b.subarray(0, 3).equals(Buffer.from([0xff, 0xd8, 0xff]))) return 'image/jpeg';
  if (b.subarray(0, 4).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47]))) return 'image/png';
  if (b.toString('latin1', 0, 4) === 'RIFF' && b.toString('latin1', 8, 12) === 'WEBP') return 'image/webp';
  return null;
}

export const POST = handler(async request => {
  await requireAdmin(request);
  const data = Buffer.from(await request.arrayBuffer());
  if (data.length > MAX) throw new HttpError(413, 'Image trop lourde (3 Mo maximum).');
  const mime = sniff(data);
  if (!mime) throw new HttpError(415, 'Utilisez une image JPG, PNG ou WebP.');
  const [{ id }] = await query('insert into media (mime, data) values ($1, $2) returning id', [mime, data]);
  return json({ url: `/api/media?id=${id}` }, 201);
});
