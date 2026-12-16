/* Catálogo: livro de folhear. O PDF (pdf.js) vem de /catalogos/catalogo_vonder.pdf (iniciar.ps1, leitura parcial);
   as páginas são desenhadas sob demanda em <canvas> e viradas com o OvdFlipbook (assets/vendor/ovdflipbook). */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var livro = $('ctl-livro'), palco = $('ctl-palco'), visor = $('ctl-visor'), estado = $('ctl-estado'), zoomEl = $('ctl-zoom');
  var menu = $('ctl-menu'), catBtn = $('ctl-catbtn'), lista = $('ctl-lista');
  var botoes = {};
  document.querySelectorAll('[data-acao]').forEach(function (b) { botoes[b.getAttribute('data-acao')] = b; });
  var categorias = Array.prototype.map.call(lista.querySelectorAll('li'), function (li) { return { pagina: +li.getAttribute('data-pagina'), titulo: li.textContent, el: li }; });

  var s = { pdf: null, flip: null, paginas: [], feitas: new Set(), fila: [], ativas: 0, larg: 609, zoom: 1, total: 0, retrato: false, atual: 0, vista: null, montar: null };
  var info = { esq: 0, total: 0, carregando: true, erro: '' };
  var zoom = 1;

  function carregarScript(src, global) {
    window.__scriptsCarregados = window.__scriptsCarregados || {};
    if (window.__scriptsCarregados[src]) return window.__scriptsCarregados[src];
    return (window.__scriptsCarregados[src] = new Promise(function (ok, erro) {
      if (global && window[global]) return ok();
      var t = document.createElement('script');
      t.src = src; t.onload = ok; t.onerror = function () { erro(new Error('Não carregou ' + src)); };
      document.head.appendChild(t);
    }));
  }

  /* No modo duplo a página esquerda é sempre ímpar (índice par = página direita da folha anterior) */
  /* Numeração impressa: capa e índice do PDF (17 páginas) mais a página em branco vêm antes da página 1 */
  var ANTES = 18;
  function impressa(n) { return '' + Math.max(0, n - ANTES); }   // capa e índice aparecem como 0
  function esquerda(i) { return i > 0 && i % 2 === 0 && !s.retrato ? i - 1 : i; }

  /* Desenha até 2 páginas por vez, na ordem de importância */
  function processar() {
    while (s.ativas < 2 && s.fila.length) {
      var i = s.fila.shift();
      if (s.feitas.has(i) || !s.pdf) continue;
      s.feitas.add(i);
      s.ativas++;
      desenharPagina(i);
    }
  }
  /* Uma página em branco é inserida depois da capa (índice 1): assim as páginas pares ficam à esquerda,
     as ímpares à direita, e a numeração impressa sai "para fora" */
  function noLivro(paginaPdf) { return paginaPdf > 1 ? paginaPdf + 1 : paginaPdf; }
  function desenharPagina(i) {
    if (i === 1) { if (s.paginas[i]) s.paginas[i].style.background = '#fff'; s.ativas--; return; }
    s.pdf.getPage(i === 0 ? 1 : i).then(function (pagina) {
      var destino = s.paginas[i];
      if (!destino) return;
      var larguraCss = destino.clientWidth || 450;
      var escala = Math.min(2.6, Math.max(0.6, larguraCss * Math.max(window.devicePixelRatio || 1, 1) * s.zoom / s.larg));
      var vista = pagina.getViewport({ scale: escala }), tela = document.createElement('canvas');
      tela.width = vista.width; tela.height = vista.height;
      return pagina.render({ canvasContext: tela.getContext('2d'), viewport: vista }).promise.then(function () {
        if (s.paginas[i]) s.paginas[i].replaceChildren(tela);
      });
    }).catch(function () { s.feitas.delete(i); }).then(function () { s.ativas--; processar(); });
  }
  function agendar(indice) {
    if (!s.pdf) return;
    var esq = esquerda(indice), ordem = [];
    for (var d = 0; d <= 7; d++) {
      [esq + d, esq + 1 - d, esq - d].forEach(function (i) { if (i >= 0 && i < s.total && ordem.indexOf(i) < 0) ordem.push(i); });
    }
    s.fila = ordem.filter(function (i) { return !s.feitas.has(i); });
    Array.from(s.feitas).forEach(function (i) {       // solta as páginas muito distantes para poupar memória
      if (Math.abs(i - esq) > 12) { s.feitas.delete(i); if (s.paginas[i]) s.paginas[i].replaceChildren(); }
    });
    processar();
  }
  /* Capa e contracapa ficam deslocadas para o livro não parecer torto quando só há uma página visível */
  function centrar(indice) {
    if (!s.total) return;
    var esq = esquerda(indice), d = 0;
    if (!s.retrato) {
      if (esq === 0) d = -25;
      else if (esq >= s.total - 1 && (s.total - 1) % 2 === 1) d = 25;
    }
    livro.style.transform = d ? 'translateX(' + d + '%)' : '';
    livro.classList.toggle('is-aberto', !d && !s.retrato);
  }

  /* ---------- Controles ---------- */
  function atualizarUI() {
    var esq = esquerda(info.esq), numero = esq + 1;
    var rotulo = !info.total ? '–' : s.retrato || esq === 0 || numero >= info.total ? impressa(numero)
      : numero < ANTES ? impressa(numero) : numero === ANTES ? impressa(numero + 1) : impressa(numero) + '-' + impressa(numero + 1);
    var campo = $('ctl-rotulo');
    if (document.activeElement !== campo) campo.value = rotulo;
    campo.disabled = info.carregando || !!info.erro;
    $('ctl-total').textContent = info.total ? info.total - ANTES : '–';
    var atual = null;
    categorias.forEach(function (c) { if (noLivro(c.pagina) <= (numero === ANTES && !s.retrato ? numero + 1 : numero)) atual = c; });
    $('ctl-cattxt').textContent = (atual ? atual.titulo : 'Catálogo VONDER 2026').toUpperCase();
    categorias.forEach(function (c) { c.el.classList.toggle('is-ativa', c === atual); });
    var off = info.carregando || !!info.erro;
    Object.keys(botoes).forEach(function (k) { botoes[k].disabled = off; });
    botoes['zoom-'].disabled = off || zoom <= 1;
    botoes['zoom+'].disabled = off || zoom >= 2;
    catBtn.disabled = off;
    estado.hidden = !info.carregando && !info.erro;
    estado.textContent = info.erro ? 'Não foi possível carregar o catálogo aqui (' + info.erro + '). Abra o site pelo iniciar.ps1 ou use o botão de download.' : 'Carregando o catálogo…';
  }
  function irPara(pagina) { if (s.flip) s.flip.page(pagina); }
  function mudarZoom(delta) {
    var novo = Math.max(1, Math.min(2, zoom + delta));
    if (novo === zoom) return;
    zoom = novo; s.zoom = novo;
    zoomEl.style.transform = 'scale(' + zoom + ')';
    s.feitas.forEach(function (i) { if (s.paginas[i]) s.paginas[i].replaceChildren(); });   // redesenha em outra resolução
    s.feitas.clear();
    agendar(esquerda(info.esq));
    atualizarUI();
  }
  var acoes = {
    'zoom-': function () { mudarZoom(-0.5); }, 'zoom+': function () { mudarZoom(0.5); },
    primeira: function () { irPara(1); }, anterior: function () { if (s.flip) s.flip.previous(); },
    proxima: function () { if (s.flip) s.flip.next(); }, ultima: function () { irPara(info.total); },
    tela: function () { if (document.fullscreenElement) document.exitFullscreen(); else if (visor.requestFullscreen) visor.requestFullscreen().catch(function () {}); }
  };
  Object.keys(botoes).forEach(function (k) { botoes[k].addEventListener('click', acoes[k]); });

  /* Ir direto à página digitada */
  var campo = $('ctl-rotulo');
  campo.addEventListener('focus', function () { campo.value = ''; });   // limpa para o número digitado não grudar no atual
  campo.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { campo.value = ''; campo.blur(); }   // desiste sem mudar de página
    if (e.key === 'Enter') campo.blur();
  });
  campo.addEventListener('blur', function () {   // Enter ou clique fora: vai para a página digitada
    var n = parseInt(campo.value, 10);
    if (n >= 0) irPara(n === 0 ? 1 : Math.min(n + ANTES, info.total));   // 0 volta para a capa
    atualizarUI();
  });

  function abrirMenu(abrir) { lista.hidden = !abrir; catBtn.setAttribute('aria-expanded', abrir ? 'true' : 'false'); }
  catBtn.addEventListener('click', function () { abrirMenu(lista.hidden); });
  lista.addEventListener('click', function (e) {
    var li = e.target.closest('li');
    if (li) { irPara(Math.min(noLivro(+li.getAttribute('data-pagina')), info.total)); abrirMenu(false); }
  });
  document.addEventListener('mousedown', function (e) { if (!menu.contains(e.target)) abrirMenu(false); });
  document.addEventListener('keydown', function (e) {
    if (!s.flip || /INPUT|TEXTAREA/.test(e.target.tagName)) return;
    if (e.key === 'ArrowRight') s.flip.next();
    if (e.key === 'ArrowLeft') s.flip.previous();
  });
  document.addEventListener('fullscreenchange', function () {
    visor.classList.toggle('is-tela', !!document.fullscreenElement);
    setTimeout(function () { if (s.montar) s.montar(); }, 300);
  });
  palco.addEventListener('pointerdown', function (e) {
    var r = livro.getBoundingClientRect();
    s.dir = e.clientX < r.left + r.width / 2 ? -1 : 1;
  }, true);

  /* Compartilhar a página */
  var rotuloCompartilhar = $('ctl-compartilhar').querySelector('span');
  $('ctl-compartilhar').addEventListener('click', function () {
    if (navigator.share) { navigator.share({ title: 'Catálogo VONDER', url: location.href }).catch(function () {}); return; }
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(location.href).then(function () {
      rotuloCompartilhar.textContent = 'Link copiado';
      setTimeout(function () { rotuloCompartilhar.textContent = 'Compartilhar'; }, 2000);
    }).catch(function () {});
  });

  /* ---------- Carregar o PDF e montar o livro ---------- */
  var temporizador = 0;
  function montar() {
    if (!s.total) return;
    var inicial = s.atual || 0;
    if (s.flip) { try { s.flip.destroy(); } catch (e) {} s.flip = null; }
    livro.replaceChildren.apply(livro, s.paginas);
    var unico = window.innerWidth <= 600;
    var caixa = Math.max(240, Math.round(livro.parentElement.clientWidth));
    var pw = unico ? caixa : caixa / 2, ph = Math.round(pw * s.vista.h / s.vista.w);
    var flip = new window.OvdFlipbook(livro, {
      width: unico ? Math.round(pw) : Math.round(pw * 2), height: ph, display: unico ? 'single' : 'double',
      duration: 720, cornerSize: 160, page: inicial + 1, canDrag: function () { return s.zoom <= 1; }
    });
    s.flip = flip;
    s.feitas.clear();
    s.paginas.forEach(function (p) { p.replaceChildren(); });
    function sincronizar() {
      var v = flip.view(), idx = (v[0] || v[1] || 1) - 1;
      s.retrato = unico; s.atual = idx; info.esq = idx;
      centrar(idx); agendar(idx); atualizarUI();
    }
    flip.on('turned', sincronizar);
    flip.on('turning', function () {
      var m = flip.moving;
      if (!m || unico) return;
      var v = flip.view(), cur = (v[0] || v[1] || 1) - 1, esq = esquerda(cur);
      var alvo = m.dir > 0 ? (esq === 0 ? 1 : esq + 2) : (esq <= 1 ? 0 : esq - 2);
      centrar(Math.max(0, Math.min(s.total - 1, alvo)));
    });
    sincronizar();
  }
  s.montar = montar;

  atualizarUI();
  carregarScript('/assets/vendor/pdfjs/pdf.min.js', 'pdfjsLib')
    .then(function () { return carregarScript('/assets/vendor/ovdflipbook/flipbook.js', 'OvdFlipbook'); })
    .then(function () {
      window.pdfjsLib.GlobalWorkerOptions.workerSrc = '/assets/vendor/pdfjs/pdf.worker.min.js';
      return window.pdfjsLib.getDocument({ url: '/catalogos/catalogo_vonder.pdf', rangeChunkSize: 262144, disableAutoFetch: true, disableStream: true }).promise;
    })
    .then(function (pdf) {
      s.pdf = pdf; s.total = pdf.numPages + 1;   // + a página em branco
      return pdf.getPage(1).then(function (primeira) {
        var v = primeira.getViewport({ scale: 1 });
        s.larg = v.width; s.vista = { w: v.width, h: v.height };
        livro.replaceChildren(); s.paginas = [];
        for (var i = 0; i < s.total; i++) {
          var p = document.createElement('div');
          p.className = 'ctl-pagina';
          livro.appendChild(p); s.paginas.push(p);
        }
        s.retrato = window.innerWidth <= 600;
        info = { esq: 0, total: s.total, carregando: false, erro: '' };
        window.addEventListener('resize', function () { clearTimeout(temporizador); temporizador = setTimeout(montar, 200); });
        montar();
      });
    })
    .catch(function (erro) { info.carregando = false; info.erro = erro.message || 'erro'; atualizarUI(); });
})();
