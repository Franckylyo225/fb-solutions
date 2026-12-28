import sanitizeHtml from 'sanitize-html';
import { HttpError } from './http.js';

const LOCAL_IMAGE = /^\/(images\/[\w.-]+|api\/media\?id=[0-9a-f-]{36})$/;

export function imagePath(value) {
  if (!value) return '';
  if (!LOCAL_IMAGE.test(value)) throw new HttpError(400, 'Image invalide.');
  return value;
}

export function cleanBody(html) {
  if (typeof html !== 'string') return '';
  if (html.length > 200_000) throw new HttpError(413, 'Article trop long.');
  const clean = sanitizeHtml(html, {
    allowedTags: ['p', 'h2', 'h3', 'strong', 'em', 'ul', 'ol', 'li', 'blockquote', 'a', 'img', 'br'],
    allowedAttributes: { a: ['href', 'target', 'rel'], img: ['src', 'alt'] },
    allowedSchemes: ['http', 'https', 'mailto', 'tel'],
    allowProtocolRelative: false,
    transformTags: {
      div: 'p', b: 'strong', i: 'em', h1: 'h2',
      a: (tagName, { href = '' }) => ({
        tagName, attribs: /^https?:/i.test(href) ? { href, target: '_blank', rel: 'noopener' } : { href },
      }),
    },
    exclusiveFilter: ({ tag, attribs, text, mediaChildren }) =>
      (tag === 'img' && !LOCAL_IMAGE.test(attribs.src || '')) || (tag === 'p' && !text.trim() && !mediaChildren.length),
  }).trim();
  return clean;
}

export const slugify = title =>
  title.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase()
    .replace(/[^a-z0-9]+/g, '-').slice(0, 80).replace(/^-+|-+$/g, '') || 'article';
