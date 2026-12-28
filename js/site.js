(function () {
  var nav = document.querySelector('.site-nav');
  if (!nav) return;
  function update() { nav.classList.toggle('is-solid', window.scrollY > 40); }
  window.addEventListener('scroll', update, { passive: true });
  update();
})();
