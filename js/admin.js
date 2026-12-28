(function () {
  'use strict';
  const app = document.getElementById('app');
  const toastBox = document.getElementById('toast');
  const state = { me: null, messages: [], filter: 'inbox', open: null };
  let dirty = false;
  let toastTimer;

  // ── Outils ──
  function h(tag, props, ...children) {
    const node = document.createElement(tag);
    for (const [key, value] of Object.entries(props || {})) {
      if (value === undefined || value === null || value === false) continue;
      if (key.startsWith('on')) node.addEventListener(key.slice(2), value);
      else if (key === 'class') node.className = value;
      else if (key in node && !key.startsWith('aria') && key !== 'list') node[key] = value;
      else node.setAttribute(key, value);
    }
    node.append(...children.flat().filter(child => child !== null && child !== undefined && child !== false));
    return node;
  }

  function toast(message, bad) {
    toastBox.textContent = message;
    toastBox.className = bad ? 'on bad' : 'on';
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { toastBox.className = ''; }, bad ? 6000 : 3000);
  }

  async function api(method, path, body) {
    const raw = body instanceof Blob;
    let res;
    try {
      res = await fetch('/api/admin/' + path, {
        method,
        headers: body ? { 'Content-Type': raw ? body.type : 'application/json' } : {},
        body: body && (raw ? body : JSON.stringify(body)),
      });
    } catch {
      throw new Error('Connexion impossible. Vérifiez votre réseau.');
    }
    const data = await res.json().catch(() => ({}));
    if (res.status === 401 && state.me) { state.me = null; dirty = false; login('Votre session a expiré. Reconnectez-vous.'); }
    if (!res.ok) throw new Error(data.error || 'Une erreur est survenue.');
    return data;
  }

  // Désactive le bouton pendant l'action et affiche l'erreur éventuelle.
  const run = action => async event => {
    const button = event.currentTarget.matches('form') ? event.submitter : event.currentTarget;
    event.preventDefault();
    if (button) button.disabled = true;
    try { await action(); } catch (err) { toast(err.message, true); }
    if (button) button.disabled = false;
  };

  const day = value => new Date(value.length === 10 ? value + 'T12:00:00' : value)
    .toLocaleDateString('fr-FR', { day: 'numeric', month: 'short', year: 'numeric' });
  const dayTime = value => new Date(value).toLocaleString('fr-FR', { dateStyle: 'long', timeStyle: 'short' });
  const today = () => new Date().toLocaleDateString('sv-SE');

  // ── Connexion ──
  function login(info) {
    const error = h('p', { class: 'error', role: 'alert' }, info || '');
    const email = h('input', { type: 'email', required: true, autocomplete: 'username' });
    const password = h('input', { type: 'password', required: true, autocomplete: 'current-password' });
    app.replaceChildren(h('form', {
      class: 'login',
      onsubmit: async event => {
        event.preventDefault();
        const button = event.submitter;
        if (button) button.disabled = true;
        error.textContent = '';
        try {
          state.me = await api('POST', 'session', { email: email.value, password: password.value });
          state.messages = await api('GET', 'messages');
          await route();
        } catch (err) {
          error.textContent = err.message;
          if (button) button.disabled = false;
        }
      },
    },
      h('img', { src: '/images/logo.png', alt: 'FB Solutions' }),
      h('h1', {}, 'Administration'),
      h('label', {}, 'Email', email),
      h('label', {}, 'Mot de passe', password),
      error,
      h('button', { class: 'btn primary', type: 'submit' }, 'Se connecter')));
    email.focus();
  }

  // ── Cadre ──
  function shell(section, ...content) {
    const unread = state.messages.filter(m => !m.is_read && !m.is_archived).length;
    const link = (id, label, count) => h('a', { class: 'nav', href: '#' + id, 'aria-current': section === id ? 'page' : null },
      label, count ? h('span', { class: 'count', title: 'Non lus' }, String(count)) : null);
    app.replaceChildren(h('div', { class: 'shell' },
      h('nav', { class: 'side', 'aria-label': 'Menu' },
        h('div', { class: 'side__logo' }, h('img', { src: '/images/logo.png', alt: 'FB Solutions' })),
        link('messages', 'Messages', unread), link('blog', 'Blog'), link('temoignages', 'Témoignages'), link('compte', 'Compte'),
        h('a', { class: 'nav site', href: '/', target: '_blank', rel: 'noopener' }, 'Voir le site ↗')),
      h('main', {}, ...content)));
  }

  // ── Messages ──
  const FILTERS = {
    inbox: ['Reçus', m => !m.is_archived],
    unread: ['Non lus', m => !m.is_archived && !m.is_read],
    archived: ['Archivés', m => m.is_archived],
  };
  const replaceMessage = row => { state.messages = state.messages.map(m => (m.id === row.id ? row : m)); };
  const patch = async (m, change) => replaceMessage(await api('PATCH', 'messages?id=' + m.id, change));

  async function openMessage(m) {
    state.open = m.id;
    drawMessages();
    if (!m.is_read) {
      try { await patch(m, { is_read: true }); drawMessages(); } catch (err) { toast(err.message, true); }
    }
  }

  function messageDetail(m) {
    const act = (label, action, cls) => h('button', { class: 'btn ' + (cls || ''), type: 'button', onclick: run(action) }, label);
    const close = async () => { state.open = null; drawMessages(); };
    const fields = [['Entreprise', m.company], ['Email', m.email], ['Téléphone', m.phone], ['Catégorie', m.category],
      ['Objet', m.subject], ['Langue', m.lang === 'fr' ? 'Français' : 'Anglais'], ['Reçu le', dayTime(m.created_at)]];
    const subject = encodeURIComponent('Re: ' + (m.subject || (m.lang === 'fr' ? 'Votre demande — FB Solutions' : 'Your request — FB Solutions')));
    return h('article', { class: 'detail' },
      h('button', { class: 'btn only-mobile', type: 'button', style: 'justify-self:start', onclick: close }, '← Retour'),
      h('h2', {}, m.name),
      h('dl', {}, fields.filter(([, value]) => value).flatMap(([label, value]) => [h('dt', {}, label), h('dd', {}, value)])),
      h('p', { class: 'body' }, m.message),
      m.mail_status === 'sent' ? null : h('p', { class: 'error' },
        m.mail_status === 'not_configured' ? 'Aucun email envoyé : la messagerie n’est pas encore configurée.' : 'La notification par email n’est pas partie pour ce message.'),
      h('div', { class: 'actions' },
        m.email ? h('a', { class: 'btn primary', href: `mailto:${encodeURIComponent(m.email).replace('%40', '@')}?subject=${subject}` }, 'Répondre par email') : null,
        m.phone ? h('a', { class: 'btn', href: 'tel:' + m.phone.replace(/[^\d+]/g, '') }, 'Appeler') : null,
        act('Marquer non lu', async () => { await patch(m, { is_read: false }); await close(); }),
        act(m.is_archived ? 'Désarchiver' : 'Archiver', async () => { await patch(m, { is_archived: !m.is_archived }); await close(); }),
        act('Supprimer', async () => {
          if (!confirm(`Supprimer définitivement le message de ${m.name} ?`)) return;
          await api('DELETE', 'messages?id=' + m.id);
          state.messages = state.messages.filter(x => x.id !== m.id);
          await close();
          toast('Message supprimé.');
        }, 'danger')));
  }

  function drawMessages() {
    const items = state.messages.filter(FILTERS[state.filter][1]);
    const current = state.messages.find(m => m.id === state.open);
    shell('messages',
      h('div', { class: 'head' }, h('h1', {}, 'Messages'),
        h('div', { class: 'tabs' }, Object.entries(FILTERS).map(([id, [label]]) =>
          h('button', { type: 'button', 'aria-pressed': String(id === state.filter), onclick: () => { state.filter = id; state.open = null; drawMessages(); } }, label)))),
      state.me.mailConfigured ? null : h('p', { class: 'notice' }, 'Les demandes sont enregistrées ici, mais aucune notification n’est envoyée par email : la messagerie n’est pas encore configurée.'),
      h('div', { class: 'mail' + (current ? ' open' : '') },
        h('div', { class: 'list' }, items.length ? items.map(m =>
          h('button', { class: `row${m.is_read ? '' : ' new'}${m.id === state.open ? ' on' : ''}`, type: 'button', onclick: () => openMessage(m) },
            h('span', { class: m.is_read ? '' : 'unread', title: m.is_read ? null : 'Non lu' }),
            h('span', {}, h('strong', { class: 'ellipsis' }, m.name + (m.company ? ' — ' + m.company : '')),
              h('small', { class: 'ellipsis' }, m.subject || m.message)),
            h('small', {}, day(m.created_at))))
          : h('p', { class: 'empty' }, state.filter === 'inbox' ? 'Aucun message pour le moment. Les demandes envoyées depuis le site arriveront ici.' : 'Aucun message ici.')),
        current ? messageDetail(current) : null));
  }

  // ── Champs de formulaire ──
  const field = (label, name, value, props) => {
    const { multiline, ...rest } = props || {};
    const input = h(multiline ? 'textarea' : 'input', { name, ...rest });
    input.value = value ?? '';
    return h('label', {}, label, input);
  };
  const publishBox = checked => h('label', { class: 'check' }, h('input', { type: 'checkbox', name: 'is_published', checked }), 'Visible sur le site');

  async function upload(file) {
    let bitmap;
    try { bitmap = await createImageBitmap(file); } catch { throw new Error('Image illisible. Utilisez un fichier JPG, PNG ou WebP.'); }
    const ratio = Math.min(1, 1600 / Math.max(bitmap.width, bitmap.height));
    const canvas = h('canvas', { width: Math.round(bitmap.width * ratio), height: Math.round(bitmap.height * ratio) });
    const context = canvas.getContext('2d');
    context.fillStyle = '#fff';
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise(resolve => canvas.toBlob(resolve, 'image/jpeg', 0.84));
    return (await api('POST', 'media', blob)).url;
  }

  const pickImage = onUrl => {
    const input = h('input', { type: 'file', accept: 'image/jpeg,image/png,image/webp' });
    input.addEventListener('change', async () => {
      if (!input.files[0]) return;
      toast('Envoi de l’image…');
      try { onUrl(await upload(input.files[0])); dirty = true; toast('Image ajoutée.'); } catch (err) { toast(err.message, true); }
    });
    input.click();
  };

  function imageField(value) {
    const hidden = h('input', { type: 'hidden', name: 'image' });
    const box = h('div', { class: 'image' });
    const draw = url => {
      hidden.value = url;
      box.replaceChildren(...[
        url && h('img', { src: url, alt: '' }),
        h('button', { class: 'btn', type: 'button', onclick: () => pickImage(draw) }, url ? 'Changer l’image' : 'Choisir une image'),
        url && h('button', { class: 'btn', type: 'button', onclick: () => { draw(''); dirty = true; } }, 'Retirer'),
        hidden].filter(Boolean));
    };
    draw(value || '');
    return h('div', {}, h('label', { style: 'margin-bottom:8px' }, 'Image'), box);
  }

  function editor(label, name, html) {
    const area = h('div', { class: 'editor', contentEditable: 'true', role: 'textbox', 'aria-multiline': 'true', 'aria-label': label });
    area.dataset.name = name;
    // Contenu déjà nettoyé par le serveur à l'enregistrement.
    area.innerHTML = html || '<p><br></p>';
    let range = null;
    const remember = () => {
      const selection = getSelection();
      if (selection.rangeCount && area.contains(selection.anchorNode)) range = selection.getRangeAt(0);
    };
    const command = (cmd, value) => {
      const selection = getSelection();
      if (!area.contains(selection.anchorNode)) {
        area.focus();
        if (range) { selection.removeAllRanges(); selection.addRange(range); }
      }
      document.execCommand(cmd, false, value);
      remember();
      dirty = true;
    };
    area.addEventListener('keyup', remember);
    area.addEventListener('mouseup', remember);
    area.addEventListener('blur', remember);
    area.addEventListener('focus', () => document.execCommand('defaultParagraphSeparator', false, 'p'));
    area.addEventListener('paste', event => {
      event.preventDefault();
      document.execCommand('insertText', false, event.clipboardData.getData('text/plain'));
    });
    const tool = (text, title, action) => h('button', { type: 'button', title, 'aria-label': title, onmousedown: e => e.preventDefault(), onclick: action }, text);
    return h('div', {}, h('label', {}, label),
      h('div', { class: 'tools' },
        tool('Titre', 'Titre', () => command('formatBlock', 'h2')),
        tool('Sous-titre', 'Sous-titre', () => command('formatBlock', 'h3')),
        tool('Texte', 'Paragraphe', () => command('formatBlock', 'p')),
        tool(h('b', {}, 'G'), 'Gras', () => command('bold')),
        tool(h('i', {}, 'I'), 'Italique', () => command('italic')),
        tool('• Liste', 'Liste à puces', () => command('insertUnorderedList')),
        tool('1. Liste', 'Liste numérotée', () => command('insertOrderedList')),
        tool('« »', 'Citation', () => command('formatBlock', 'blockquote')),
        tool('Lien', 'Ajouter un lien sur le texte sélectionné', () => {
          remember();
          if (!range || range.collapsed) return toast('Sélectionnez d’abord le texte du lien.', true);
          const url = prompt('Adresse du lien', 'https://');
          if (url && /^(https?:\/\/.+|mailto:.+|tel:.+|\/.*)/i.test(url)) command('createLink', url);
        }),
        tool('Image', 'Insérer une image', () => { remember(); pickImage(url => command('insertImage', url)); })),
      area);
  }

  const collect = form => {
    const data = Object.fromEntries(new FormData(form));
    data.is_published = form.elements.is_published.checked;
    form.querySelectorAll('.editor').forEach(area => { data[area.dataset.name] = area.innerHTML; });
    return data;
  };

  // ── Blog et témoignages : liste + formulaire ──
  const SECTIONS = {
    blog: {
      path: 'articles', title: 'Blog', add: 'Nouvel article', edit: 'Modifier l’article',
      empty: 'Aucun article. Créez le premier.',
      name: a => a.title_fr || a.title_en,
      info: a => [day(a.published_on), a.category_fr || a.category_en,
        !a.body_en && !a.body_fr ? 'texte à écrire' : [a.title_en && a.body_en && 'EN', a.title_fr && a.body_fr && 'FR'].filter(Boolean).join(' + ')].filter(Boolean).join(' · '),
      saved: a => (a.is_published ? 'Article enregistré. Le site se met à jour en une minute environ.' : 'Brouillon enregistré.'),
      view: a => a.is_published && ((a.title_fr && a.body_fr && '/fr/blog/' + a.slug) || (a.title_en && a.body_en && '/blog/' + a.slug)),
      form: a => [
        h('section', { class: 'panel' },
          h('div', { class: 'cols' }, field('Date de publication', 'published_on', a.published_on || today(), { type: 'date', required: true }), publishBox(a.is_published)),
          imageField(a.image)),
        ...[['fr', 'Version française'], ['en', 'Version anglaise']].map(([lang, title]) => h('section', { class: 'panel' },
          h('h2', {}, title),
          h('div', { class: 'cols' },
            field('Titre', 'title_' + lang, a['title_' + lang], { maxLength: 200 }),
            field('Catégorie', 'category_' + lang, a['category_' + lang], { maxLength: 60 })),
          field('Résumé affiché dans la liste', 'excerpt_' + lang, a['excerpt_' + lang], { multiline: true, rows: 2, maxLength: 400 }),
          editor('Texte de l’article', 'body_' + lang, a['body_' + lang]))),
      ],
    },
    temoignages: {
      path: 'testimonials', title: 'Témoignages', add: 'Nouveau témoignage', edit: 'Modifier le témoignage',
      empty: 'Aucun témoignage. Ajoutez le premier.',
      name: t => t.author,
      info: t => t.quote_fr || t.quote_en,
      saved: () => 'Témoignage enregistré. Le site se met à jour en une minute environ.',
      view: () => null,
      form: t => [
        h('section', { class: 'panel' },
          h('div', { class: 'cols' }, field('Nom de la personne', 'author', t.author, { required: true, maxLength: 120 }),
            field('Ordre d’affichage', 'position', t.position ?? 1, { type: 'number', min: 0, max: 9999 }), publishBox(t.is_published)),
          imageField(t.image)),
        ...[['fr', 'Version française'], ['en', 'Version anglaise']].map(([lang, title]) => h('section', { class: 'panel' },
          h('h2', {}, title),
          field('Fonction et entreprise', 'role_' + lang, t['role_' + lang], { maxLength: 160 }),
          field('Témoignage, sans guillemets', 'quote_' + lang, t['quote_' + lang], { multiline: true, rows: 4, maxLength: 1000 }))),
      ],
    },
  };

  async function showList(id) {
    const s = SECTIONS[id];
    const items = await api('GET', s.path);
    shell(id,
      h('div', { class: 'head' }, h('h1', {}, s.title), h('a', { class: 'btn primary', href: `#${id}/nouveau` }, s.add)),
      h('div', { class: 'list items' }, items.length ? items.map(item =>
        h('a', { class: 'row', href: `#${id}/${item.id}`, style: 'color:inherit;text-decoration:none' },
          item.image ? h('img', { class: 'thumb', src: item.image, alt: '' }) : h('span', { class: 'thumb' }),
          h('span', {}, h('span', { class: 'ellipsis' }, s.name(item)), h('small', { class: 'ellipsis' }, s.info(item))),
          h('span', { class: 'pill' + (item.is_published ? ' on' : '') }, item.is_published ? 'Visible' : 'Masqué')))
        : h('p', { class: 'empty' }, s.empty)));
  }

  async function showForm(id, itemId) {
    const s = SECTIONS[id];
    const item = itemId === 'nouveau' ? {} : (await api('GET', s.path)).find(x => String(x.id) === itemId);
    if (!item) { location.hash = id; return; }
    const url = s.view(item);
    const form = h('form', {
      class: 'form', noValidate: false,
      oninput: () => { dirty = true; },
      onsubmit: run(async () => {
        const saved = await api(item.id ? 'PUT' : 'POST', s.path + (item.id ? '?id=' + item.id : ''), collect(form));
        dirty = false;
        toast(s.saved(saved));
        location.hash = id;
      }),
    }, ...s.form(item),
      h('div', { class: 'bar' },
        h('button', { class: 'btn primary', type: 'submit' }, 'Enregistrer'),
        h('a', { class: 'btn', href: '#' + id }, 'Annuler'),
        url ? h('a', { class: 'btn', href: url, target: '_blank', rel: 'noopener' }, 'Voir en ligne ↗') : null,
        item.id ? h('button', {
          class: 'btn danger', type: 'button', onclick: run(async () => {
            if (!confirm(`Supprimer définitivement « ${s.name(item)} » ?`)) return;
            await api('DELETE', `${s.path}?id=${item.id}`);
            dirty = false;
            toast('Suppression effectuée.');
            location.hash = id;
          }),
        }, 'Supprimer') : null));
    shell(id, h('div', { class: 'head' }, h('h1', {}, item.id ? s.edit : s.add)), form);
    scrollTo(0, 0);
  }

  // ── Compte ──
  function showAccount() {
    const current = field('Mot de passe actuel', 'current', '', { type: 'password', required: true, autocomplete: 'current-password' });
    const next = field('Nouveau mot de passe (10 caractères minimum)', 'next', '', { type: 'password', required: true, minLength: 10, autocomplete: 'new-password' });
    const form = h('form', {
      class: 'panel', style: 'max-width:480px',
      onsubmit: run(async () => {
        await api('PUT', 'session', Object.fromEntries(new FormData(form)));
        form.reset();
        toast('Mot de passe modifié.');
      }),
    }, h('p', {}, 'Connecté avec ', h('strong', {}, state.me.email)), current, next,
      h('button', { class: 'btn primary', type: 'submit', style: 'justify-self:start' }, 'Changer le mot de passe'));
    shell('compte', h('div', { class: 'head' }, h('h1', {}, 'Compte'),
      h('button', { class: 'btn', type: 'button', onclick: run(async () => { await api('DELETE', 'session'); state.me = null; login(); }) }, 'Se déconnecter')), form);
  }

  // ── Navigation ──
  let currentHash = location.hash;
  async function route() {
    if (!state.me) return login();
    const [section, item] = location.hash.slice(1).split('/');
    try {
      if (section === 'compte') { state.messages = await api('GET', 'messages'); return showAccount(); }
      if (SECTIONS[section]) return await (item ? showForm(section, item) : showList(section));
      state.messages = await api('GET', 'messages');
      drawMessages();
    } catch (err) {
      if (state.me) { shell(section || 'messages', h('p', { class: 'empty' }, err.message)); }
    }
  }

  addEventListener('hashchange', () => {
    if (location.hash === currentHash) return;
    if (dirty && !confirm('Quitter sans enregistrer vos modifications ?')) { history.replaceState(null, '', currentHash || '#'); return; }
    dirty = false;
    currentHash = location.hash;
    route();
  });
  addEventListener('beforeunload', event => { if (dirty) event.preventDefault(); });

  (async () => {
    try {
      const res = await fetch('/api/admin/session');
      if (res.ok) { state.me = await res.json(); state.messages = await api('GET', 'messages'); }
    } catch { /* L'écran de connexion s'affiche. */ }
    route();
  })();
})();
