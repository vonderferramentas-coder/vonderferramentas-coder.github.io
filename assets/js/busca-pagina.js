/* Página de resultados da busca (/busca?q=...).
   Usa o mesmo índice e a mesma lógica da busca do cabeçalho (assets/js/busca.js → window.VonderBusca).
   Filtros: Grupo (Ferramentas Elétricas, EPI…) e Tipo de produto; marcar várias opções da mesma lista soma resultados. */
(function () {
  var POR_PAGINA = 15;
  var VER_MENOS = 5;
  var B = window.VonderBusca;
  var $ = function (id) { return document.getElementById(id); };
  var grade = $('busca-grade');
  if (!B || !grade) return;

  var campo = $('busca-campo'), form = $('busca-form'), titulo = $('busca-titulo'), sugestao = $('busca-sugestao');
  var migalha = $('busca-migalha'), layout = $('busca-layout'), vazio = $('busca-vazio');
  var filtros = $('busca-filtros'), contagem = $('busca-contagem'), limpar = $('busca-limpar');
  var abrirFiltros = $('busca-filtros-abrir'), corpoFiltros = $('busca-filtros-corpo');
  var ordens = [$('busca-ordem'), $('busca-ordem-base')];
  var paginasEl = [$('busca-paginas-topo'), $('busca-paginas-base')];

  var estado = { q: '', pagina: 1, ordem: 'relevancia', g: [], t: [] };
  var expandido = {};
  var geracao = 0; // descarta respostas antigas quando a pessoa muda de filtro antes do índice carregar

  var el = VonderUtil.el;
  function numeros(s) { return String(s || '').split('.').filter(Boolean).map(Number).filter(function (n) { return n >= 0; }); }

  function lerUrl() {
    var p = new URLSearchParams(location.search);
    estado.q = (p.get('q') || '').trim();
    estado.pagina = Math.max(1, parseInt(p.get('p'), 10) || 1);
    estado.ordem = ['az', 'za'].indexOf(p.get('o')) >= 0 ? p.get('o') : 'relevancia';
    estado.g = numeros(p.get('g'));
    estado.t = numeros(p.get('t'));
  }

  function urlDoEstado(sobre) {
    var e = Object.assign({}, estado, sobre || {});
    var p = new URLSearchParams();
    if (e.q) p.set('q', e.q);
    if (e.g.length) p.set('g', e.g.join('.'));
    if (e.t.length) p.set('t', e.t.join('.'));
    if (e.ordem !== 'relevancia') p.set('o', e.ordem);
    if (e.pagina > 1) p.set('p', e.pagina);
    var s = p.toString();
    return '/busca' + (s ? '?' + s : '');
  }

  function ir(sobre, rolar) {
    Object.assign(estado, sobre);
    history.pushState(null, '', urlDoEstado());
    desenhar();
    if (rolar) $('busca-pagina').scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  function alternar(lista, valor) {
    var i = lista.indexOf(valor);
    return i >= 0 ? lista.filter(function (v) { return v !== valor; }) : lista.concat([valor]);
  }

  /* ---------- cartões e paginação ---------- */
  function cartao(it) {
    var a = el('a', 'busca-card');
    a.href = '/produto/' + encodeURIComponent(it.ovd);
    var imagem = el('span', 'busca-card__imagem');
    var img = el('img');
    img.alt = '';
    img.loading = 'lazy';
    img.src = B.imagemProduto(it);
    img.onerror = function () { img.remove(); };
    imagem.appendChild(img);
    a.appendChild(imagem);
    a.appendChild(el('span', 'busca-card__nome', B.nomeProduto(it)));
    a.appendChild(el('span', 'busca-card__codigo', B.formatarCodigo(it.ovd)));
    return a;
  }

  function desenharPaginas(total) {
    var n = Math.ceil(total / POR_PAGINA);
    paginasEl.forEach(function (nav) {
      nav.innerHTML = '';
      if (n <= 1) return;
      function botao(texto, p, classe, rotulo) {
        var b = el('a', 'busca-paginas__item' + (classe ? ' ' + classe : ''), texto);
        b.href = urlDoEstado({ pagina: p });
        if (rotulo) b.setAttribute('aria-label', rotulo);
        b.addEventListener('click', function (e) { e.preventDefault(); ir({ pagina: p }, true); });
        return b;
      }
      if (estado.pagina > 1) nav.appendChild(botao('«', estado.pagina - 1, '', 'Página anterior'));
      var ini = Math.max(1, Math.min(estado.pagina - 1, n - 3));
      for (var p = ini; p <= Math.min(n, ini + 3); p++) {
        var b = botao(String(p), p, p === estado.pagina ? 'is-atual' : '');
        if (p === estado.pagina) b.setAttribute('aria-current', 'page');
        nav.appendChild(b);
      }
      if (estado.pagina < n) nav.appendChild(botao('»', estado.pagina + 1, '', 'Próxima página'));
    });
  }

  /* ---------- filtros ---------- */
  function secao(nome, chave, opcoes, nomeDe) {
    if (opcoes.length < 1) return null;
    var aberta = expandido['aberta:' + chave] !== false;
    var s = el('section', 'busca-filtros__secao');
    var cab = el('button', 'busca-filtros__cabecalho');
    cab.type = 'button';
    cab.setAttribute('aria-expanded', String(aberta));
    cab.appendChild(el('span', null, nome));
    cab.appendChild(el('span', 'busca-filtros__seta'));
    cab.addEventListener('click', function () { expandido['aberta:' + chave] = !aberta; desenhar(); });
    s.appendChild(cab);
    if (!aberta) return s;
    var mostrarTodos = expandido[chave];
    var lista = el('div', 'busca-filtros__lista');
    opcoes.slice(0, mostrarTodos ? opcoes.length : VER_MENOS).forEach(function (o) {
      var l = el('label', 'busca-filtros__opcao');
      var c = el('input');
      c.type = 'checkbox';
      c.checked = estado[chave].indexOf(o.id) >= 0;
      c.addEventListener('change', function () {
        var sobre = { pagina: 1 };
        sobre[chave] = alternar(estado[chave], o.id);
        ir(sobre);
      });
      l.appendChild(c);
      l.appendChild(el('span', null, nomeDe(o.id)));
      lista.appendChild(l);
    });
    s.appendChild(lista);
    if (opcoes.length > VER_MENOS) {
      var mais = el('button', 'busca-filtros__mais', mostrarTodos ? '− Ver menos' : '+ Ver mais');
      mais.type = 'button';
      mais.addEventListener('click', function () { expandido[chave] = !mostrarTodos; desenhar(); });
      s.appendChild(mais);
    }
    return s;
  }

  function opcoesDe(itens, campoDoItem) {
    var cont = {};
    itens.forEach(function (it) { var v = it[campoDoItem]; if (v >= 0) cont[v] = (cont[v] || 0) + 1; });
    return Object.keys(cont).map(function (k) { return { id: Number(k), n: cont[k] }; })
      .sort(function (a, b) { return b.n - a.n; });
  }

  /* ---------- tela ---------- */
  function mostrar(estaVazio) {
    layout.hidden = estaVazio;
    vazio.hidden = !estaVazio;
  }

  function chips(destino) {
    var c = el('div', 'busca-pagina__chips');
    B.termos.forEach(function (t) {
      var a = el('a', 'busca-pagina__chip', t);
      a.href = '/busca?q=' + encodeURIComponent(t);
      c.appendChild(a);
    });
    destino.appendChild(c);
  }

  function desenhar() {
    var minha = ++geracao;
    campo.value = estado.q;
    form.hidden = !!estado.q;
    sugestao.hidden = true;
    vazio.innerHTML = '';
    ordens.forEach(function (o) { o.value = estado.ordem; });

    if (!estado.q) {
      document.title = 'VONDER – Busca';
      titulo.textContent = 'Busca de produtos';
      migalha.textContent = 'Busca';
      mostrar(true);
      vazio.appendChild(el('p', 'busca-pagina__vazio-texto', 'Digite o nome ou o código do produto. Alguns dos termos mais buscados:'));
      chips(vazio);
      return;
    }

    document.title = 'VONDER – Busca: ' + estado.q;
    migalha.textContent = '“' + estado.q + '”';
    titulo.textContent = 'Resultados da busca por: ';
    titulo.appendChild(el('strong', null, '“' + estado.q + '”'));
    contagem.textContent = 'Buscando…';

    B.carregar().then(function () {
      if (minha !== geracao) return;
      var consulta = estado.q;
      var r = B.buscar(consulta);
      var corrigida = '';
      if (!r.total) {
        corrigida = B.corrigir(consulta);
        if (corrigida) r = B.buscar(corrigida);
      }
      if (corrigida) {
        sugestao.hidden = false;
        sugestao.textContent = 'Você quis dizer: “';
        var a = el('a', null, corrigida);
        a.href = '/busca?q=' + encodeURIComponent(corrigida);
        sugestao.appendChild(a);
        sugestao.appendChild(document.createTextNode('”'));
      }

      if (!r.total) {
        mostrar(true);
        vazio.appendChild(el('p', 'busca-pagina__vazio-titulo', 'Nenhum produto encontrado'));
        vazio.appendChild(el('p', 'busca-pagina__vazio-texto', 'Confira a ortografia ou tente um termo mais geral. Alguns dos termos mais buscados:'));
        chips(vazio);
        return;
      }
      mostrar(false);

      var todos = r.itens;
      var itens = todos.filter(function (it) {
        return (!estado.g.length || estado.g.indexOf(it.g) >= 0) && (!estado.t.length || estado.t.indexOf(it.ag) >= 0);
      });
      if (estado.ordem !== 'relevancia') {
        itens = itens.slice().sort(function (a, b) {
          var c = a.n < b.n ? -1 : a.n > b.n ? 1 : 0;
          return estado.ordem === 'az' ? c : -c;
        });
      }

      var n = Math.max(1, Math.ceil(itens.length / POR_PAGINA));
      if (estado.pagina > n) estado.pagina = n;
      var ini = (estado.pagina - 1) * POR_PAGINA;
      var pagina = itens.slice(ini, ini + POR_PAGINA);

      grade.innerHTML = '';
      if (!pagina.length) grade.appendChild(el('p', 'busca-pagina__vazio-texto', 'Nenhum produto com esses filtros.'));
      pagina.forEach(function (it) { grade.appendChild(cartao(it)); });
      contagem.textContent = 'Resultados: ' + pagina.length + ' de ' + itens.length;
      desenharPaginas(itens.length);

      filtros.innerHTML = '';
      var sg = secao('Grupo', 'g', opcoesDe(todos, 'g'), B.grupo);
      var st = secao('Tipo de produto', 't', opcoesDe(todos, 'ag'), B.agrupamento);
      if (sg) filtros.appendChild(sg);
      if (st) filtros.appendChild(st);
      limpar.hidden = !(estado.g.length || estado.t.length);
    }).catch(function () {
      if (minha !== geracao) return;
      mostrar(true);
      vazio.appendChild(el('p', 'busca-pagina__vazio-titulo', 'Não foi possível carregar a busca'));
      vazio.appendChild(el('p', 'busca-pagina__vazio-texto', 'Tente novamente em instantes.'));
    });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var q = campo.value.trim();
    if (!q) { campo.focus(); return; }
    ir({ q: q, pagina: 1, g: [], t: [] });
  });
  ordens.forEach(function (o) { o.addEventListener('change', function () { ir({ ordem: o.value, pagina: 1 }); }); });
  limpar.addEventListener('click', function () { ir({ g: [], t: [], pagina: 1 }); });
  abrirFiltros.addEventListener('click', function () {
    var aberto = corpoFiltros.classList.toggle('is-aberto');
    abrirFiltros.setAttribute('aria-expanded', String(aberto));
  });
  window.addEventListener('popstate', function () { lerUrl(); desenhar(); });

  lerUrl();
  desenhar();
})();
