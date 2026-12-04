/* Menu lateral do celular nas páginas em React.
   O menu é único em todo o site: aqui buscamos o menu pronto da Home (#gaveta do index.html)
   e ele substitui o menu antigo do React. Se a busca falhar, o menu do React continua funcionando. */
(function () {
  var gaveta = null;

  function carregarCss() {
    if (document.querySelector('link[href*="/assets/css/cabecalho.css"]')) return;
    var l = document.createElement('link');
    l.rel = 'stylesheet';
    l.href = '/assets/css/cabecalho.css';
    document.head.appendChild(l);
    var s = document.createElement('style');
    s.textContent = '.gaveta .link-limpo{color:inherit;text-decoration:none;display:inline-block}';
    document.head.appendChild(s);
  }

  function ligar() {
    var menu = VonderGaveta(gaveta); // abrir/fechar, sanfona e fechar ao clicar num link (gaveta.js)
    // captura o clique do botão do React antes dele abrir o menu antigo
    document.addEventListener('click', function (e) {
      var botao = e.target.closest && e.target.closest('button[aria-label="Abrir menu"]');
      if (!botao || window.innerWidth > 900) return;
      e.preventDefault();
      e.stopPropagation();
      menu.abrir();
    }, true);
  }

  fetch('/', { credentials: 'same-origin' })
    .then(function (r) { return r.ok ? r.text() : Promise.reject(); })
    .then(function (html) {
      var doc = new DOMParser().parseFromString(html, 'text/html');
      var origem = doc.getElementById('gaveta');
      if (!origem || document.getElementById('gaveta')) return;
      gaveta = document.importNode(origem, true);
      carregarCss();
      document.body.appendChild(gaveta);
      ligar();
    })
    .catch(function () { /* sem o menu da Home, vale o menu do React */ });
})();
