import { readFileSync } from 'node:fs';
import { query } from './_lib/db.js';
import { esc } from './_lib/http.js';
import { SITE, languageLinks } from './_lib/site.js';

const template = lang => readFileSync(new URL(`./_templates/blog.${lang}.html`, import.meta.url), 'utf8');
const TEMPLATES = { en: template('en'), fr: template('fr') };

const T = {
  en: {
    home: '/', blog: '/blog', homeLabel: 'Home', locale: 'en-GB',
    title: 'Blog — FB Solutions', description: 'Industry insights, product updates and expert advice from FB Solutions.',
    subtitle: 'Industry insights, product updates and expert advice from our team.',
    heading: 'Latest articles', intro: 'Industry insights, product updates and expert advice for food & beverage manufacturers.',
    more: 'Read more →', back: '← All articles', empty: 'New articles are coming soon.',
    missing: 'Article not found', missingText: 'This article does not exist or is no longer available.',
    down: 'Our articles are temporarily unavailable. Please try again in a few minutes.',
  },
  fr: {
    home: '/fr', blog: '/fr/blog', homeLabel: 'Accueil', locale: 'fr-FR',
    title: 'Blog — FB Solutions', description: 'Actualités du secteur, nouveautés produits et conseils d’experts de FB Solutions.',
    subtitle: 'Actualités du secteur, mises à jour produits et conseils d’experts de notre équipe.',
    heading: 'Derniers articles', intro: 'Actualités du secteur, mises à jour produits et conseils d’experts pour les industriels agroalimentaires.',
    more: 'Lire la suite →', back: '← Tous les articles', empty: 'De nouveaux articles arrivent bientôt.',
    missing: 'Article introuvable', missingText: 'Cet article n’existe pas ou n’est plus disponible.',
    down: 'Nos articles sont momentanément indisponibles. Réessayez dans quelques minutes.',
  },
};

const date = (value, t) =>
  new Date(`${value}T12:00:00Z`).toLocaleDateString(t.locale, { day: 'numeric', month: 'short', year: 'numeric' });

const hero = (t, title, subtitle, crumb) => `<section class="page-hero">
  <p class="page-hero__crumb"><a href="${t.home}">${t.homeLabel}</a><span>›</span>${crumb ? `<a href="${t.blog}">Blog</a><span>›</span>${esc(crumb)}` : 'Blog'}</p>
  <h1>${esc(title)}</h1>
  ${subtitle ? `<p class="subtitle">${esc(subtitle)}</p>` : ''}
</section>`;

function card(a, t) {
  const tag = a.has_body ? 'a' : 'article';
  return `<${tag} class="blog-card"${a.has_body ? ` href="${t.blog}/${a.slug}"` : ''} data-reveal>
      ${a.image ? `<img src="${esc(a.image)}" alt="" class="blog-card__img">` : ''}
      <div class="blog-card__body">
        <div class="blog-card__meta">${a.category ? `<span class="blog-card__cat">${esc(a.category)}</span>` : ''}<span>${date(a.published_on, t)}</span></div>
        <h3>${esc(a.title)}</h3>
        <p class="blog-card__excerpt">${esc(a.excerpt)}</p>
        ${a.has_body ? `<span class="blog-card__link">${t.more}</span>` : ''}
      </div>
    </${tag}>`;
}

// Balises de partage (WhatsApp, LinkedIn, Facebook) : l'image de l'article, sinon celle du site.
const social = (lang, path, { title, description, image, type = 'website' }) => `<meta property="og:type" content="${type}">
<meta property="og:site_name" content="FB Solutions">
<meta property="og:url" content="${SITE}${path}">
<meta property="og:locale" content="${lang === 'fr' ? 'fr_FR' : 'en_GB'}">
<meta property="og:title" content="${esc(title)}">
<meta property="og:description" content="${esc(description)}">
<meta property="og:image" content="${esc(new URL(image || `/images/og-${lang}.jpg`, SITE).href)}">
<meta name="twitter:card" content="summary_large_image">`;

// Fiche de l'article lue par Google (schema.org).
const articleData = (lang, path, a) => `<script type="application/ld+json">${JSON.stringify({
  '@context': 'https://schema.org', '@type': 'BlogPosting', headline: a.title, description: a.excerpt, inLanguage: lang,
  datePublished: a.published_on, mainEntityOfPage: SITE + path, image: new URL(a.image || `/images/og-${lang}.jpg`, SITE).href,
  author: { '@type': 'Organization', name: 'FB Solutions', url: SITE },
  publisher: { '@type': 'Organization', name: 'FB Solutions', logo: { '@type': 'ImageObject', url: `${SITE}/images/logo.png` } },
}).replace(/</g, '\\u003c')}</script>`;

function render(lang, { status = 200, title, description, head = '', langUrl, hero, main }) {
  const values = { TITLE: esc(title), DESCRIPTION: esc(description), HEAD: head, LANG_URL: langUrl, HERO: hero, MAIN: main };
  return new Response(TEMPLATES[lang].replace(/\{\{([A-Z_]+)\}\}/g, (_, key) => values[key]), {
    status,
    headers: {
      'Content-Type': 'text/html; charset=utf-8',
      'Cache-Control': status === 200 ? 'public, max-age=0, s-maxage=30, stale-while-revalidate=60' : 'no-store',
    },
  });
}

const listMain = (t, inner) => `<section class="blog-section wrapper">
  <div class="blog-intro" data-reveal><h2>${t.heading}</h2><p>${esc(t.intro)}</p></div>
  <div class="blog-grid">${inner}</div>
</section>`;

async function list(lang, t, other) {
  const rows = await query(
    `select slug, image, published_on, category_${lang} as category, title_${lang} as title, excerpt_${lang} as excerpt,
            body_${lang} <> '' as has_body
     from articles where is_published and title_${lang} <> '' order by published_on desc, id desc`,
  );
  return render(lang, {
    title: t.title, description: t.description, head: `${languageLinks(t.blog, T.en.blog, T.fr.blog)}\n${social(lang, t.blog, t)}`, langUrl: other.blog, hero: hero(t, 'Blog', t.subtitle),
    main: listMain(t, rows.length ? rows.map(a => card(a, t)).join('\n') : `<p class="blog-empty">${t.empty}</p>`),
  });
}

async function article(lang, t, other, slug) {
  const otherLang = lang === 'en' ? 'fr' : 'en';
  const [a] = await query(
    `select slug, image, published_on, category_${lang} as category, title_${lang} as title, excerpt_${lang} as excerpt,
            body_${lang} as body, body_${otherLang} <> '' and title_${otherLang} <> '' as translated
     from articles where slug = $1 and is_published and title_${lang} <> '' and body_${lang} <> ''`,
    [slug],
  );
  if (!a) {
    return render(lang, {
      status: 404, title: `${t.missing} — FB Solutions`, description: t.missingText, langUrl: other.blog,
      head: '<meta name="robots" content="noindex">', hero: hero(t, t.missing, t.missingText),
      main: `<div class="article" style="text-align:center"><a class="btn-pill btn-green" href="${t.blog}">${t.back}</a></div>`,
    });
  }
  const path = `${t.blog}/${a.slug}`;
  const versions = a.translated ? [`${T.en.blog}/${a.slug}`, `${T.fr.blog}/${a.slug}`] : [];
  return render(lang, {
    title: a.title.length > 45 ? a.title : `${a.title} — FB Solutions`, description: a.excerpt, // Google coupe vers 60 caractères.
    head: `${languageLinks(path, ...versions)}\n${social(lang, path, { title: a.title, description: a.excerpt, image: a.image, type: 'article' })}\n${articleData(lang, path, a)}`,
    langUrl: a.translated ? `${other.blog}/${a.slug}` : other.blog,
    hero: hero(t, a.title, a.excerpt, a.title),
    main: `<article class="article">
  <div class="article__meta">${a.category ? `<span class="blog-card__cat">${esc(a.category)}</span>` : ''}<time datetime="${a.published_on}">${date(a.published_on, t)}</time></div>
  ${a.image ? `<img class="article__cover" src="${esc(a.image)}" alt="">` : ''}
  <div class="article__body">${a.body}</div>
  <a class="article__back" href="${t.blog}">${t.back}</a>
</article>`,
  });
}

export async function GET(request) {
  const url = new URL(request.url, 'http://localhost');
  // Selon le contexte, l'URL reçue est l'adresse publique ou la destination de la réécriture.
  const [, fr, pathSlug] = url.pathname.match(/^\/(fr\/)?blog(?:\/([^/]+))?\/?$/) || [];
  const lang = fr || url.searchParams.get('lang') === 'fr' ? 'fr' : 'en';
  const slug = pathSlug || url.searchParams.get('slug');
  const t = T[lang];
  const other = T[lang === 'en' ? 'fr' : 'en'];
  try {
    return slug
      ? await article(lang, t, other, slug)
      : await list(lang, t, other);
  } catch (err) {
    console.error(err);
    return render(lang, {
      status: 503, title: t.title, description: t.description, langUrl: other.blog, hero: hero(t, 'Blog', t.subtitle),
      main: listMain(t, `<p class="blog-empty">${t.down}</p>`),
    });
  }
}
