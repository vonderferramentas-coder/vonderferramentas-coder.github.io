/* Menu da bandeira (PT / EN / ES) com tradução automática.
   Funciona nas páginas em HTML puro e nas feitas em React, na barra do topo e no menu lateral do celular:
   acha o botão da bandeira, abre um menu suspenso e traduz a página com o Google Tradutor (cookie "googtrans").
   A escolha fica no cookie e vale para todas as páginas; escolher PT volta ao original. */
(function () {
  var IDIOMAS = {
    pt: { cod: 'PT', nome: 'Português', bandeira: '/assets/external/4e1ac66fb3-br.svg' },
    en: { cod: 'EN', nome: 'English', bandeira: '/assets/external/bandeira-eua.svg' },
    es: { cod: 'ES', nome: 'Español', bandeira: '/assets/external/bandeira-argentina.svg' }
  };
  var ORDEM = ['pt', 'en', 'es'];

  /* ---------- idioma escolhido (cookie do Google Tradutor) ---------- */
  function atual() {
    var m = document.cookie.match(/(?:^|;\s*)googtrans=\/[a-z-]+\/(en|es)\b/);
    return m ? m[1] : 'pt';
  }

  function gravar(cod) {
    var host = location.hostname;
    var dominios = ['']; // sem domain (vale para localhost e para o host atual)
    if (host.indexOf('.') > -1) dominios.push('; domain=' + host, '; domain=.' + host);
    dominios.forEach(function (d) {
      if (cod === 'pt') {
        document.cookie = 'googtrans=; expires=Thu, 01 Jan 1970 00:00:00 GMT; path=/' + d;
      } else {
        document.cookie = 'googtrans=/pt/' + cod + '; path=/' + d;
      }
    });
  }

  /* ---------- Google Tradutor (só carrega quando há idioma escolhido) ---------- */
  function carregarTradutor() {
    if (atual() === 'pt' || document.getElementById('google_translate_element')) return;
    var alvo = document.createElement('div');
    alvo.id = 'google_translate_element';
    alvo.setAttribute('translate', 'no');
    document.body.appendChild(alvo);
    window.idiomaGoogleInit = function () {
      new google.translate.TranslateElement({ pageLanguage: 'pt', includedLanguages: 'en,es', autoDisplay: false }, 'google_translate_element');
    };
    var s = document.createElement('script');
    s.src = 'https://translate.google.com/translate_a/element.js?cb=idiomaGoogleInit';
    s.async = true;
    document.head.appendChild(s);
  }

  /* ---------- achar e preparar os botões da bandeira ---------- */
  function candidatos() {
    var lista = [];
    // barra do topo (HTML puro)
    document.querySelectorAll('.cabecalho__ferramenta').forEach(function (el) {
      var img = el.querySelector('.cabecalho__icone-idioma');
      if (img) lista.push({ el: el, img: img, txt: el.querySelector('.cabecalho__item') });
    });
    // menu lateral do celular
    document.querySelectorAll('.gaveta__idioma').forEach(function (el) {
      lista.push({ el: el, img: el.querySelector('.gaveta__idioma-icone'), txt: el.querySelector('.gaveta__idioma-texto') });
    });
    // barra do topo (React): bandeira + texto, os dois únicos filhos
    document.querySelectorAll('img[src$="4e1ac66fb3-br.svg"], img[src$="bandeira-eua.svg"], img[src$="bandeira-argentina.svg"]').forEach(function (img) {
      var pai = img.parentElement;
      if (!pai || pai.children.length !== 2 || pai.hasAttribute('data-idioma-sel') || pai.closest('.idioma-menu')) return;
      var txt = img.nextElementSibling;
      if (txt && /^(PT|EN|ES)$/.test((txt.textContent || '').trim()) && !pai.closest('.cabecalho__topo, .gaveta')) {
        lista.push({ el: pai, img: img, txt: txt });
      }
    });
    return lista;
  }

  function rotular() {
    var cod = atual(), d = IDIOMAS[cod];
    candidatos().forEach(function (c) {
      var el = c.el;
      if (!el.hasAttribute('data-idioma-sel')) {
        el.setAttribute('data-idioma-sel', '');
        el.setAttribute('role', 'button');
        el.setAttribute('tabindex', '0');
        el.setAttribute('aria-haspopup', 'menu');
        el.setAttribute('aria-expanded', 'false');
        el.setAttribute('aria-label', 'Idioma');
        el.setAttribute('translate', 'no');
        el._idioma = c;
      }
      if (c.img && c.img.getAttribute('src') !== d.bandeira) { c.img.setAttribute('src', d.bandeira); c.img.setAttribute('alt', d.cod); }
      if (c.txt && c.txt.textContent.trim() !== d.cod) c.txt.textContent = d.cod;
    });
  }

  var agendado = null;
  function agendar() {
    if (agendado) return;
    agendado = setTimeout(function () { agendado = null; rotular(); }, 200);
  }

  /* ---------- menu suspenso (posição, teclado e abrir/fechar em menu-suspenso.js) ---------- */
  var suspenso = VonderMenuSuspenso({
    classe: 'idioma-menu',
    opcao: '.idioma-menu__opcao',
    gatilho: '[data-idioma-sel]',
    larguraPadrao: 120,
    alturaPadrao: 140,
    criar: function () {
      var menu = document.createElement('div');
      menu.className = 'idioma-menu';
      menu.setAttribute('role', 'menu');
      menu.setAttribute('translate', 'no');
      menu.innerHTML = ORDEM.map(function (cod) {
        var d = IDIOMAS[cod];
        return '<button type="button" class="idioma-menu__opcao" role="menuitemradio" aria-label="' + d.nome + '" data-idioma="' + cod + '">' +
          '<img class="idioma-menu__bandeira" alt="" src="' + d.bandeira + '">' +
          '<span class="idioma-menu__codigo">' + d.nome + '</span></button>';
      }).join('');
      document.body.appendChild(menu);
      menu.addEventListener('click', function (e) {
        var b = e.target.closest('[data-idioma]');
        if (b) escolher(b.getAttribute('data-idioma'));
      });
      return menu;
    },
    aoAbrir: function (menu) {
      var cod = atual();
      menu.querySelectorAll('.idioma-menu__opcao').forEach(function (b) {
        b.setAttribute('aria-current', String(b.getAttribute('data-idioma') === cod));
      });
    },
    foco: function (menu) { return menu.querySelector('[aria-current="true"]'); }
  });

  function escolher(cod) {
    if (cod === atual()) { suspenso.fechar(); return; }
    gravar(cod);
    location.reload();
  }

  function iniciar() {
    rotular();
    carregarTradutor();
    new MutationObserver(agendar).observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) iniciar(); else document.addEventListener('DOMContentLoaded', iniciar);
})();
