import { query } from './_lib/db.js';
import { clientIp, handler, HttpError, isEmail, json, rateLimit, readJson, text } from './_lib/http.js';
import { sendNotification } from './_lib/mail.js';

export const POST = handler(async request => {
  const body = await readJson(request);
  // Champ piège invisible : seul un robot le remplit.
  if (text(body.website, 10)) return json({ ok: true });

  const line = (value, max) => text(value, max).replace(/\s+/g, ' ');
  const contact = line(body.contact, 200);
  const m = {
    lang: body.lang === 'fr' ? 'fr' : 'en',
    source: body.source === 'quote' ? 'quote' : 'contact',
    name: line(body.name, 120),
    company: line(body.company, 160),
    email: line(body.email, 200) || (contact.includes('@') ? contact : ''),
    phone: line(body.phone, 60) || (contact.includes('@') ? '' : contact.slice(0, 60)),
    category: line(body.category, 80),
    subject: line(body.subject, 200),
    message: text(body.message, 5000),
  };
  if (!m.name || !m.message) throw new HttpError(400, 'missing');
  if (m.email ? !isEmail(m.email) : m.phone.replace(/\D/g, '').length < 8) throw new HttpError(400, 'contact');
  // Aucun message n'est enregistré sans accord : la date du message vaut preuve du consentement.
  if (body.consent !== true) throw new HttpError(400, 'consent');
  if (!(await rateLimit(`contact:${clientIp(request)}`, 6, 60))) throw new HttpError(429, 'limit');

  const [{ id }] = await query(
    `insert into messages (lang, source, name, company, email, phone, category, subject, message)
     values ($1,$2,$3,$4,$5,$6,$7,$8,$9) returning id`,
    [m.lang, m.source, m.name, m.company, m.email, m.phone, m.category, m.subject, m.message],
  );
  await query('update messages set mail_status = $2 where id = $1', [id, await sendNotification(m)]);
  return json({ ok: true });
});
