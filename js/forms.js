(function () {
  var fr = document.documentElement.lang === 'fr';
  var T = fr ? {
    sending: 'Envoi en cours…',
    ok: 'Merci, votre demande est bien envoyée. Nous revenons vers vous rapidement.',
    missing: 'Indiquez votre nom et votre message.',
    contact: 'Indiquez une adresse email ou un numéro de téléphone valide.',
    limit: 'Trop de demandes envoyées. Réessayez dans une heure ou écrivez à info@f-bsolutions.com.',
    error: 'L’envoi a échoué. Réessayez ou écrivez à info@f-bsolutions.com.'
  } : {
    sending: 'Sending…',
    ok: 'Thank you, your request has been sent. We will get back to you shortly.',
    missing: 'Please enter your name and your message.',
    contact: 'Please enter a valid email address or phone number.',
    limit: 'Too many requests sent. Try again in an hour or write to info@f-bsolutions.com.',
    error: 'Your request could not be sent. Try again or write to info@f-bsolutions.com.'
  };

  document.querySelectorAll('[data-contact-form]').forEach(function (form) {
    var button = form.querySelector('button[type="submit"]');
    var label = button.textContent;
    var status = document.createElement('p');
    status.className = 'full';
    status.setAttribute('role', 'status');
    status.style.cssText = 'font-size:14px;line-height:1.5;display:none';
    form.appendChild(status);

    function show(message, ok) {
      status.textContent = message;
      status.style.display = 'block';
      status.style.color = ok ? '#2F6B12' : '#A32A1C';
    }

    form.addEventListener('submit', function (event) {
      event.preventDefault();
      var data = { lang: fr ? 'fr' : 'en', source: form.dataset.contactForm };
      // Un champ masqué sur cet écran (email ou téléphone selon la taille) n'est pas envoyé.
      form.querySelectorAll('[name]').forEach(function (field) {
        if (field.name === 'website' || field.offsetParent) data[field.name] = field.value.trim();
      });
      if (data.needs !== undefined) { data.message = data.needs; delete data.needs; }
      if (!data.name || !data.message) return show(T.missing);
      if (!data.email && !data.phone && !data.contact) return show(T.contact);

      button.disabled = true;
      button.textContent = T.sending;
      status.style.display = 'none';
      fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(data)
      }).then(function (res) {
        return res.json().then(function (body) {
          if (!res.ok) return show(T[body.error] || T.error);
          form.reset();
          show(T.ok, true);
        });
      }).catch(function () {
        show(T.error);
      }).then(function () {
        button.disabled = false;
        button.textContent = label;
      });
    });
  });
})();
