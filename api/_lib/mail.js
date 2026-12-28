import nodemailer from 'nodemailer';
import { esc } from './http.js';

const { SMTP_HOST, SMTP_PORT = '465', SMTP_USER, SMTP_PASS, MAIL_FROM = SMTP_USER, MAIL_TO } = process.env;

export const mailConfigured = Boolean(SMTP_HOST && SMTP_USER && SMTP_PASS && MAIL_TO);

const transport = mailConfigured && nodemailer.createTransport({
  host: SMTP_HOST,
  port: Number(SMTP_PORT),
  secure: SMTP_PORT === '465',
  requireTLS: SMTP_PORT !== '465' && !['localhost', '127.0.0.1'].includes(SMTP_HOST),
  auth: { user: SMTP_USER, pass: SMTP_PASS },
  connectionTimeout: 8000,
  greetingTimeout: 8000,
  socketTimeout: 12000,
});

export async function sendNotification(m) {
  if (!mailConfigured) return 'not_configured';
  const rows = [
    ['Nom', m.name], ['Entreprise', m.company], ['Email', m.email], ['Téléphone', m.phone],
    ['Catégorie', m.category], ['Objet', m.subject], ['Langue du site', m.lang === 'fr' ? 'Français' : 'Anglais'],
  ].filter(([, value]) => value);
  const kind = m.source === 'quote' ? 'Demande de devis' : 'Message';
  try {
    await transport.sendMail({
      from: { name: 'Site FB Solutions', address: MAIL_FROM },
      to: MAIL_TO,
      replyTo: m.email ? { name: m.name, address: m.email } : undefined,
      subject: `${kind} — ${m.company || m.name}${m.category ? ` (${m.category})` : ''}`,
      text: `${rows.map(([label, value]) => `${label} : ${value}`).join('\n')}\n\n${m.message}`,
      html: `<div style="font-family:Arial,sans-serif;font-size:15px;color:#0B2B25;max-width:600px">
<h2 style="font-size:20px;border-bottom:3px solid #92CD3F;padding-bottom:10px">${kind}</h2>
<table cellpadding="6" style="border-collapse:collapse">${rows
        .map(([label, value]) => `<tr><td style="color:#5A5D55;vertical-align:top">${label}</td><td><b>${esc(value)}</b></td></tr>`)
        .join('')}</table>
<p style="white-space:pre-wrap;background:#F1F1EC;padding:16px;border-radius:8px">${esc(m.message)}</p></div>`,
    });
    return 'sent';
  } catch (err) {
    console.error('Envoi du mail impossible :', err.message);
    return 'failed';
  }
}
