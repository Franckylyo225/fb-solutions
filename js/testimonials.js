(function () {
  var track = document.getElementById('testimonialTrack');
  if (!track) return;
  var fr = document.documentElement.lang === 'fr';
  var section = track.closest('.testimonial');
  var dotsBox = section.querySelector('.testimonial__dots');
  var timer;

  function el(tag, className, text) {
    var node = document.createElement(tag);
    if (className) node.className = className;
    if (text) node.textContent = text;
    return node;
  }

  function start() {
    var total = track.children.length;
    var current = 0;
    clearInterval(timer);
    dotsBox.textContent = '';
    function goTo(i) {
      current = i;
      track.style.transform = 'translateX(-' + i * 100 + '%)';
      Array.from(dotsBox.children).forEach(function (dot, n) { dot.classList.toggle('active', n === i); });
    }
    if (total > 1) {
      Array.from(track.children).forEach(function (_, i) {
        var dot = el('button', 'testimonial__dot');
        dot.type = 'button';
        dot.setAttribute('aria-label', (fr ? 'Témoignage ' : 'Testimonial ') + (i + 1));
        dot.addEventListener('click', function () { goTo(i); });
        dotsBox.appendChild(dot);
      });
      timer = setInterval(function () { goTo((current + 1) % total); }, 6000);
    }
    goTo(0);
  }

  function slide(item, i) {
    var quote = (fr ? item.quote_fr : item.quote_en) || item.quote_en || item.quote_fr;
    var role = (fr ? item.role_fr : item.role_en) || item.role_en || item.role_fr;
    var root = el('div', 'testimonial__slide');
    var img = el('img');
    img.src = item.image || (i % 2 ? '/images/about-women.jpg' : '/images/about-operator.jpg');
    img.alt = '';
    var figure = el('figure');
    var tag = el('span', 'tag');
    tag.appendChild(el('span', 'dot'));
    tag.appendChild(document.createTextNode(fr ? 'Témoignages clients' : 'Client stories'));
    var caption = el('figcaption');
    var initials = item.author.split(/\s+/).map(function (word) { return word[0]; }).join('').slice(0, 2).toUpperCase();
    var avatar = el('span', 'testimonial__avatar', initials);
    avatar.setAttribute('aria-hidden', 'true');
    var who = el('div');
    who.appendChild(el('p', '', item.author));
    who.appendChild(el('p', '', role));
    caption.append(avatar, who);
    figure.append(tag, el('blockquote', '', fr ? '« ' + quote + ' »' : '“' + quote + '”'), caption);
    root.append(img, figure);
    return root;
  }

  start();
  // Les témoignages écrits dans la page restent affichés si le serveur ne répond pas.
  fetch('/api/testimonials').then(function (res) {
    if (!res.ok) throw new Error(res.status);
    return res.json();
  }).then(function (items) {
    if (!items.length) { section.style.display = 'none'; clearInterval(timer); return; }
    track.replaceChildren.apply(track, items.map(slide));
    start();
  }).catch(function () {});
})();
