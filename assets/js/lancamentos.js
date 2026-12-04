/* Lançamentos: ordenar (as duas barras andam juntas), abrir o informativo numa janela e compartilhar. */
(function () {
  var dados = JSON.parse(document.getElementById('lan-dados').textContent);
  var porCodigo = {};
  dados.forEach(function (d) { porCodigo[d.codigo] = d; });
  var grade = document.querySelector('.lan__grade');
  var rotulos = { recente: 'Mais recente', antigo: 'Mais antigo', az: 'Nome A-Z', za: 'Nome Z-A' };

  /* ---------- Ordenar ---------- */
  function comparar(ordem) {
    return function (a, b) {
      var da = porCodigo[a.getAttribute('data-codigo')], db = porCodigo[b.getAttribute('data-codigo')];
      if (ordem === 'recente') return db.id - da.id;
      if (ordem === 'antigo') return da.id - db.id;
      var r = da.titulo.localeCompare(db.titulo, 'pt');
      return ordem === 'az' ? r : -r;
    };
  }
  function fecharListas() {
    document.querySelectorAll('.lan__ordenar-lista').forEach(function (l) { l.hidden = true; });
    document.querySelectorAll('.lan__ordenar-botao').forEach(function (b) { b.setAttribute('aria-expanded', 'false'); });
  }
  function ordenar(ordem) {
    Array.prototype.slice.call(grade.children).sort(comparar(ordem)).forEach(function (c) { grade.appendChild(c); });
    document.querySelectorAll('.lan__ordenar-atual').forEach(function (s) { s.textContent = rotulos[ordem]; });
    document.querySelectorAll('.lan__ordenar-lista [role=option]').forEach(function (o) {
      o.setAttribute('aria-selected', o.getAttribute('data-v') === ordem ? 'true' : 'false');
    });
    fecharListas();
  }
  document.querySelectorAll('.lan__ordenar').forEach(function (caixa) {
    var botao = caixa.querySelector('.lan__ordenar-botao'), lista = caixa.querySelector('.lan__ordenar-lista');
    botao.addEventListener('click', function (e) {
      e.stopPropagation();
      var abrir = lista.hidden;
      fecharListas();
      lista.hidden = !abrir;
      botao.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    });
    lista.querySelectorAll('[role=option]').forEach(function (o) {
      function escolher(e) { e.stopPropagation(); ordenar(o.getAttribute('data-v')); }
      o.addEventListener('click', escolher);
      o.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); escolher(e); } });
    });
  });
  document.addEventListener('click', fecharListas);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fecharListas(); });

  /* ---------- Janela do informativo ---------- */
  var modal = document.querySelector('.lan-modal');
  var corpo = modal.querySelector('.lan-modal__corpo');
  var atual = null, antesFoco = null;

  function abrir(codigo) {
    var d = porCodigo[codigo];
    if (!d) return;
    atual = d;
    antesFoco = document.activeElement;
    modal.querySelector('.lan-modal__titulo').textContent = d.titulo;
    modal.querySelector('.lan-modal__desc').textContent = d.desc;
    modal.querySelector('.lan-modal__botao--abrir').href = d.url;
    corpo.innerHTML = '';
    var f = document.createElement('iframe');
    f.title = d.titulo; f.src = d.url;
    corpo.appendChild(f);
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    modal.querySelector('.lan-modal__fechar').focus();
  }
  function fechar() {
    modal.hidden = true;
    corpo.innerHTML = '';
    document.body.style.overflow = '';
    atual = null;
    if (antesFoco && antesFoco.focus) antesFoco.focus();
  }
  grade.querySelectorAll('.lan-card').forEach(function (card) {
    card.addEventListener('click', function () { abrir(card.getAttribute('data-codigo')); });
    card.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); abrir(card.getAttribute('data-codigo')); } });
  });
  modal.addEventListener('click', fechar);
  modal.querySelector('.lan-modal__caixa').addEventListener('click', function (e) { e.stopPropagation(); });
  modal.querySelector('.lan-modal__fechar').addEventListener('click', fechar);
  window.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) fechar(); });

  /* Compartilhar: usa o menu do aparelho; se não houver, copia o link */
  modal.querySelector('.lan-modal__botao--compartilhar').addEventListener('click', function () {
    if (!atual) return;
    var url = location.origin + location.pathname + '?informativo=' + encodeURIComponent(atual.codigo);
    var rotulo = modal.querySelector('.lan-modal__botao--compartilhar span');
    if (navigator.share) {
      navigator.share({ title: atual.titulo, text: atual.desc, url: url }).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(function () {
        rotulo.textContent = 'Link copiado!';
        setTimeout(function () { rotulo.textContent = 'Compartilhar'; }, 2000);
      });
    }
  });

  /* ?informativo=<código> abre direto */
  var codigo = new URLSearchParams(location.search).get('informativo');
  if (codigo) abrir(codigo);
})();
