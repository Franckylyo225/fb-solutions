import { query } from './_lib/db.js';
import { SITE } from './_lib/site.js';

const PAGES = ['/about', '/concentrates-pulps', '/contact', '/fats-oils', '/flavors', '/food-additives', '/others-products', '/services', '/spare-parts', '/sweeteners-starches', '/blog', '/privacy-policy'];

const entry = (path, versions, date) => `<url><loc>${SITE}${path}</loc>${date ? `<lastmod>${date}</lastmod>` : ''}${
  versions.length > 1 ? versions.map(([lang, p]) => `<xhtml:link rel="alternate" hreflang="${lang}" href="${SITE}${p}"/>`).join('') : ''
}</url>`;

export async function GET() {
  const groups = [[['en', '/'], ['fr', '/fr']], ...PAGES.map(p => [['en', p], ['fr', `/fr${p}`]])].map(versions => ({ versions }));
  let complete = true;
  try {
    const articles = await query(
      `select slug, title_en <> '' and body_en <> '' as en, title_fr <> '' and body_fr <> '' as fr, published_on
       from articles where is_published order by published_on desc, id desc`,
    );
    for (const a of articles) {
      const versions = [a.en && ['en', `/blog/${a.slug}`], a.fr && ['fr', `/fr/blog/${a.slug}`]].filter(Boolean);
      groups.push({ versions, date: a.published_on });
    }
  } catch (err) {
    console.error(err); // Sans la base, le plan du site garde au moins les pages fixes.
    complete = false;
  }
  const urls = groups.flatMap(({ versions, date }) => versions.map(([, path]) => entry(path, versions, date)));
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">\n${urls.join('\n')}\n</urlset>\n`,
    { headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': complete ? 'public, max-age=0, s-maxage=600' : 'no-store' } },
  );
}
