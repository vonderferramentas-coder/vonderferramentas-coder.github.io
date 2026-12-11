(function () {
  var original = window.fetch.bind(window), base = '/previa-produto/';
  var salvos = ["6864120010", "6864120020", "6864130001", "6864130002", "6864135001", "6864135002", "6864140010", "6864140020", "6864140127", "6864140220", "6864160001", "6864160002", "6864160220", "6864180010", "6864180110", "6864200127", "6864200220", "6864203127", "6864203220", "6864220127", "6864220220", "6864222220", "6864230220"], previas = ["6864200127", "6864200220"], semPagina = ["6864120010", "6864120020", "6864130001", "6864130002", "6864135001", "6864135002", "6864140010", "6864140020", "6864140127", "6864140220", "6864160002", "6864160220", "6864180010", "6864180110", "6864203127", "6864203220", "6864220127", "6864220220", "6864222220", "6864230220"];
  window.fetch = function (url, opcoes) {
    var u = new URL(url, location.href), q = u.searchParams, c = q.get('codigo_ovd');
    if (u.pathname === '/api/produto' && salvos.indexOf(c) >= 0) return original(base + 'dados/' + c + '.json');
    if (u.pathname === '/api/produto/lista' && q.get('categoriaId') === '7353') return original(base + 'dados/lista-' + (+q.get('pagina') || 0) + '.json');
    var m = u.pathname.match(/^\/assets\/midia\/(\d+)\.html$/);
    if (m) return original(base + 'midia/' + m[1] + '.html');
    return original(url, opcoes);
  };
  document.addEventListener('click', function (e) {
    var a = e.target.closest && e.target.closest('a[href^="/produto/"]');
    if (!a) return;
    var c = a.getAttribute('href').split('/')[2];
    if (previas.indexOf(c) >= 0) { e.preventDefault(); location.href = base + c; }
    else if (semPagina.indexOf(c) >= 0) e.preventDefault();
  }, true);
})();
