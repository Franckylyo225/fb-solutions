// Adresse officielle du site, utilisée pour Google et les partages. Les pages .html la contiennent aussi.
export const SITE = 'https://www.f-bsolutions.net';

// Balises indiquant à Google l'adresse de la page et ses versions EN et FR.
export const languageLinks = (current, en, fr) => [
  `<link rel="canonical" href="${SITE}${current}">`,
  ...(en && fr
    ? [['en', en], ['fr', fr], ['x-default', en]].map(([lang, path]) => `<link rel="alternate" hreflang="${lang}" href="${SITE}${path}">`)
    : []),
].join('\n');
