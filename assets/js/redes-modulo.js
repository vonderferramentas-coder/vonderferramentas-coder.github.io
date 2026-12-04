/* Módulo "Confira nossas redes sociais" — FONTE ÚNICA: /assets/modulos/redes.html.
   Onde houver <div data-modulo="redes"></div> (Home, Conheça a VONDER, /home), este script traz o HTML,
   liga as abas e os posts (redes-sociais.js) e o foco dos cards no celular (carrosseis-foco.js).
   Mudou o módulo? Edite só redes.html e redes-sociais.js / 12-redes.css: todas as telas atualizam juntas.
   NÃO usar no Trabalhe Conosco (lá o módulo é outro: só LinkedIn). */
(function () {
  var URL_HTML = '/assets/modulos/redes.html';
  var htmlPromessa = null;

  function html() {
    if (!htmlPromessa) {
      htmlPromessa = fetch(URL_HTML).then(function (r) { return r.ok ? r.text() : Promise.reject(r.status); });
    }
    return htmlPromessa;
  }

  function css(href) {
    return new Promise(function (ok) {
      var l = document.querySelector('link[href^="' + href + '"]');
      if (l) { if (l.sheet || l.dataset.ok) return ok(); l.addEventListener('load', ok); l.addEventListener('error', ok); return; }
      l = document.createElement('link');
      l.rel = 'stylesheet'; l.href = href;
      l.addEventListener('load', function () { l.dataset.ok = '1'; ok(); });
      l.addEventListener('error', ok);
      document.head.appendChild(l);
    });
  }

  function script(src) {
    return new Promise(function (ok) {
      var s = document.createElement('script');
      s.src = src + '?v=' + Date.now();     // reexecuta o script a cada módulo inserido (páginas React remontam o bloco)
      s.onload = s.onerror = function () { s.remove(); ok(); };
      document.body.appendChild(s);
    });
  }

  function pronto() {
    return new Promise(function (ok) {
      if (document.readyState !== 'loading') return ok();
      document.addEventListener('DOMContentLoaded', function () { ok(); });
    });
  }

  function iniciar() {
    var locais = Array.prototype.filter.call(document.querySelectorAll('[data-modulo="redes"]'), function (e) { return !e.firstChild; });
    if (!locais.length) return Promise.resolve();
    return Promise.all([html(), css('/assets/css/secoes/12-redes.css')]).then(function (r) {
      locais.forEach(function (e) { if (!e.firstChild) e.innerHTML = r[0]; });
      return script('/assets/js/redes-sociais.js');   // abas + posts reais (usa o .redes__posts já inserido)
    }).then(function () {
      return pronto();                       // scripts "defer" da página (ex.: carrosseis-foco.js) rodam antes do DOMContentLoaded
    }).then(function () {
      if (window.VonderFocoLigar) window.VonderFocoLigar('.redes__posts', '.redes__post');
      else return script('/assets/js/carrosseis-foco.js');   // páginas React não carregam esse script
    }).catch(function () { /* sem o HTML o módulo fica vazio; nada quebra */ });
  }

  window.VonderRedesModulo = iniciar;
  iniciar();
})();
