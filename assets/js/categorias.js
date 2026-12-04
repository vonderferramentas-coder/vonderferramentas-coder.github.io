/* Categorias e produtos: filtros (grupo > subgrupo > categoria), ordenação, páginas e grade.
   Dados: /assets/dados/grupos.json (grupos) e a API /api/produto/{filtro,lista} (só existe no iniciar.ps1).
   O produto clicado é guardado no sessionStorage ("vonder:produtos") para a página do Produto abrir já com os dados. */
(function () {
  var esc = VonderUtil.esc;
  var ORDENS = [{ v: 'alfAsc', l: 'Nome A-Z' }, { v: 'alfDesc', l: 'Nome Z-A' }, { v: 'dataDesc', l: 'Mais recentes' }, { v: 'dataAsc', l: 'Mais antigos' }];
  var IMG = '/assets/categorias/';

  var el = {
    trilha: document.getElementById('cat-nome-trilha'), titulo: document.getElementById('cat-titulo'),
    filtros: document.getElementById('cat-filtros'), resultados: document.getElementById('cat-resultados'),
    filtrosTitulo: document.getElementById('cat-filtros-titulo'), grade: document.getElementById('cat-grade'),
    barras: document.querySelectorAll('.cat-barra')
  };
  var secoes = {};
  document.querySelectorAll('.cat-secao').forEach(function (s) { secoes[s.getAttribute('data-secao')] = s; });

  var grupos = [], subgrupos = [], categorias = [];
  var est = { sub: '', cat: '', pag: 0, ord: 'alfAsc' };
  var lista = { carregando: true, produtos: [], pag: null, erro: null };
  var aberto = { grupo: true, subgrupo: true, categoria: true };
  var todos = {};
  var grupo = '', modoTodos = false, slugInvalido = false;
  var nomes = {};            // código -> nome (busca-indice.json), usado quando a API não traz nome
  var ordemAberta = null;
  var pedido = 0;

  /* ---------- SEO: canonical, metas e dados estruturados (a página é montada pelo JavaScript) ---------- */
  function seoMeta(prop, valor) {
    var attr = prop.indexOf('og:') === 0 ? 'property' : 'name';
    var m = document.querySelector('meta[' + attr + '="' + prop + '"]');
    if (!m) { m = document.createElement('meta'); m.setAttribute(attr, prop); document.head.appendChild(m); }
    m.content = valor;
  }
  function seoCanonical(caminho) {
    var l = document.querySelector('link[rel="canonical"]');
    if (!l) { l = document.createElement('link'); l.rel = 'canonical'; document.head.appendChild(l); }
    l.href = location.origin + caminho;
  }
  function seoJsonLd(obj) {
    var el = document.getElementById('seo-jsonld');
    if (!el) { el = document.createElement('script'); el.type = 'application/ld+json'; el.id = 'seo-jsonld'; document.head.appendChild(el); }
    el.textContent = JSON.stringify(obj);
  }

  var partes = location.pathname.split('/').filter(Boolean);
  var slug = partes[1] || '';
  var grupoQuery = new URLSearchParams(location.search).get('grupo') || '';

  function api(rota, consulta) {
    var p = new URLSearchParams({ idioma: 'ptBr' });
    Object.keys(consulta).forEach(function (k) { if (consulta[k] !== '' && consulta[k] != null) p.set(k, consulta[k]); });
    return fetch('/api/produto/' + rota + '?' + p).then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    });
  }
  function formatarCodigo(c) {
    c = String(c == null ? '' : c);
    return /^[0-9]{10}$/.test(c) ? c.slice(0, 2) + '.' + c.slice(2, 4) + '.' + c.slice(4, 7) + '.' + c.slice(7) : c;
  }
  function nomeProduto(p) {
    var nome = (p.nomeEcommerce || '').trim(), agr = (p.nomeAgrupamento || '').trim();
    return nome || (agr && agr.toLowerCase() !== 'produtos sem agrupamento' ? agr : nomes[p.codigoOvd] || formatarCodigo(p.codigoOvd));
  }
  function guardar(itens, grupoId) {
    try {
      var g = JSON.parse(sessionStorage.getItem('vonder:produtos') || '{}');
      itens.forEach(function (p) { if (p.codigoOvd) g[p.codigoOvd] = { produto: p, grupoId: grupoId }; });
      sessionStorage.setItem('vonder:produtos', JSON.stringify(g));
    } catch (e) {}
  }
  var indice = null;
  function carregarNomes() {
    if (!indice) indice = fetch('/assets/dados/busca-indice.json').then(function (r) { return r.json(); })
      .then(function (d) { d.p.forEach(function (p) { nomes[p[0]] = p[2]; }); }).catch(function () {});
    return indice;
  }

  /* ---------- Desenho ---------- */
  function nomeGrupo() {
    var g = grupos.filter(function (i) { return String(i.idNivelArvore) === grupo; })[0];
    return g ? g.valor : (modoTodos ? 'Todos os produtos' : slugInvalido ? 'Categoria não encontrada' : '');
  }
  function itensHtml(chave, itens, marcado, itemHtml) {
    var primeiros = itens.slice(0, 6);
    var escolhido = itens.filter(marcado)[0];
    var visiveis = todos[chave] ? itens : (escolhido && primeiros.indexOf(escolhido) < 0 ? primeiros.concat([escolhido]) : primeiros);
    var h = visiveis.map(itemHtml).join('');
    if (itens.length > 6) h += '<button type="button" class="cat-vermais" data-vermais="' + chave + '"><img src="' + IMG + 'mais.svg" alt="+"><span>' + (todos[chave] ? 'Ver menos' : 'Ver mais') + '</span></button>';
    return h;
  }
  function itemBotao(attr, texto, marcado) {
    return '<button type="button" class="cat-item' + (marcado ? ' is-marcado' : '') + '" ' + attr + '><span class="cat-item__caixa">' + (marcado ? '✓' : '') + '</span><span class="cat-item__texto">' + esc(texto) + '</span></button>';
  }
  function secao(chave, titulo, conteudo) {
    secoes[chave].innerHTML = '<button type="button" class="cat-secao__cab" data-secao-cab="' + chave + '" aria-expanded="' + aberto[chave] + '"><span>' + titulo + '</span><img src="' + IMG + 'seta.svg" alt=""></button>' + (aberto[chave] ? conteudo : '');
  }
  function desenharFiltros() {
    el.resultados.textContent = lista.carregando && !lista.produtos.length ? 'Carregando…' : 'Resultados: ' + lista.produtos.length + ' de ' + (lista.pag && lista.pag.totalRegistros || 0);
    secao('grupo', 'Grupo', itensHtml('grupo', grupos, function (g) { return String(g.idNivelArvore) === grupo; }, function (g) {
      var m = String(g.idNivelArvore) === grupo;
      var href = g.slug ? '/categorias-e-produtos/' + g.slug : '/categorias-e-produtos?grupo=' + g.idNivelArvore;
      return '<a class="cat-item' + (m ? ' is-marcado' : '') + '" href="' + esc(href) + '"><span class="cat-item__caixa">' + (m ? '✓' : '') + '</span><span class="cat-item__texto">' + esc(g.valor) + '</span></a>';
    }));
    secao('subgrupo', 'Subgrupo', grupo ? itensHtml('subgrupo', subgrupos, function (i) { return String(i.idNivelArvore) === est.sub; }, function (i) {
      return itemBotao('data-sub="' + esc(i.idNivelArvore) + '"', i.valor, String(i.idNivelArvore) === est.sub);
    }) : '<div class="cat-aviso">Selecione um grupo</div>');
    secao('categoria', 'Categoria', est.sub ? itensHtml('categoria', categorias, function (i) { return String(i.idNivelArvore) === est.cat; }, function (i) {
      return itemBotao('data-cat="' + esc(i.idNivelArvore) + '"', i.valor, String(i.idNivelArvore) === est.cat);
    }) : '<div class="cat-aviso">Selecione um subgrupo</div>');
  }
  function desenharBarras() {
    var pg = lista.pag, total = pg && pg.totalPaginas || 0;
    var inicio = Math.max(0, Math.min(est.pag - 1, total - 4)), fim = Math.min(total, inicio + 4);
    el.barras.forEach(function (barra, k) {
      var h = '<div class="cat-ordenar"><button type="button" class="cat-ordenar__botao" data-ordenar="' + k + '" aria-haspopup="listbox" aria-expanded="' + (ordemAberta === k) + '"><span><b>Ordenar por:&nbsp;&nbsp;</b><em>' +
        esc(ORDENS.filter(function (o) { return o.v === est.ord; })[0].l) + '</em></span><img src="' + IMG + 'ordenar-' + (k + 1) + '.svg" alt=""></button>';
      h += '<div class="cat-ordenar__lista" role="listbox"' + (ordemAberta === k ? '' : ' hidden') + '>' + ORDENS.map(function (o) {
        return '<div role="option" tabindex="0" data-ord="' + o.v + '" aria-selected="' + (o.v === est.ord) + '"' + (o.v === est.ord ? ' class="is-sel"' : '') + '>' + o.l + '</div>';
      }).join('') + '</div></div>';
      if (total > 1) {
        h += '<div class="cat-paginas">';
        for (var q = inicio; q < fim; q++) h += '<button type="button" class="cat-pagina' + (q === est.pag ? ' is-ativa' : '') + '" data-pag="' + q + '"' + (q === est.pag ? ' aria-current="page"' : '') + '>' + (q + 1) + '</button>';
        if (pg && pg.temProxima) h += '<button type="button" class="cat-proxima" data-pag="' + (est.pag + 1) + '" aria-label="Próxima página"><img src="' + IMG + 'proxima-' + (k + 1) + '.svg" alt=""></button>';
        h += '</div>';
      }
      barra.innerHTML = h;
    });
  }
  function desenharGrade() {
    el.grade.classList.toggle('is-carregando', lista.carregando);
    if (slugInvalido) { el.grade.innerHTML = '<div class="cat-msg">Categoria não encontrada.</div>'; return; }
    if (lista.erro) {
      el.grade.innerHTML = '<div class="cat-msg">' + esc('Não foi possível carregar os produtos (' + lista.erro + '). ' + (lista.erro === 'HTTP 404' ? 'Abra o site pelo iniciar.ps1 (http://localhost:8765), que repassa a API.' : 'Confira a conexão com a API.')) + '</div>';
      return;
    }
    if (!lista.produtos.length) { el.grade.innerHTML = '<div class="cat-msg">' + (lista.carregando ? 'Carregando produtos…' : 'Nenhum produto encontrado.') + '</div>'; return; }
    el.grade.innerHTML = lista.produtos.map(function (p) {
      var nome = nomeProduto(p);
      return '<a class="cat-card" href="/produto/' + esc(encodeURIComponent(p.codigoOvd)) + '"><div class="cat-card__foto"><img src="' + esc(p.imagem || '') + '" alt="' + esc(nome) + '"></div><div class="cat-card__texto"><p class="cat-card__nome">' + esc(nome) + '</p><span class="cat-card__codigo">' + esc(formatarCodigo(p.codigoOvd)) + '</span></div></a>';
    }).join('');
  }
  function desenhar() {
    var nome = nomeGrupo();
    el.trilha.textContent = nome;
    el.titulo.textContent = nome.toUpperCase();
    if (nome && !slugInvalido) {
      document.title = nome + ' – Produtos VONDER';
      var d = 'Conheça os produtos VONDER de ' + nome + ': ferramentas, máquinas e acessórios com código, fotos e características técnicas.';
      seoMeta('description', d); seoMeta('og:title', document.title); seoMeta('og:description', d);
      seoCanonical(slug ? '/categorias-e-produtos/' + slug : '/categorias-e-produtos' + (grupoQuery ? '?grupo=' + encodeURIComponent(grupoQuery) : ''));
    } else if (slugInvalido) {
      seoMeta('robots', 'noindex');
    }
    desenharFiltros(); desenharBarras(); desenharGrade();
  }

  /* ---------- Dados ---------- */
  function carregarSubgrupos() {
    subgrupos = [];
    if (!grupo) return desenhar();
    var meu = grupo;
    api('filtro', { grupoId: grupo }).then(function (j) { if (meu === grupo) { subgrupos = (j.data && j.data.subgrupos) || []; desenharFiltros(); } }, function () {});
  }
  function carregarCategorias() {
    categorias = [];
    if (!grupo || !est.sub) { desenharFiltros(); return; }
    var meu = est.sub;
    api('filtro', { grupoId: grupo, subgrupoId: est.sub }).then(function (j) { if (meu === est.sub) { categorias = (j.data && j.data.categorias) || []; desenharFiltros(); } }, function () {});
  }
  function carregarLista() {
    if (!grupo && !modoTodos) return;
    var meu = ++pedido;
    lista.carregando = true; lista.erro = null;
    desenhar();
    Promise.all([api('lista', { tipoOrdenacao: est.ord, pagina: est.pag, grupoId: grupo, subgrupoId: est.sub, categoriaId: est.cat }), carregarNomes()]).then(function (r) {
      if (meu !== pedido) return;
      var json = r[0];
      guardar(json.data || [], grupo);
      lista = { carregando: false, produtos: json.data || [], pag: json.paginacao || null, erro: null };
      desenhar();
    }).catch(function (e) {
      if (meu !== pedido) return;
      lista = { carregando: false, produtos: [], pag: null, erro: e.message };
      desenhar();
    });
  }
  function mudar(patch) {
    Object.keys(patch).forEach(function (k) { est[k] = patch[k]; });
    if ('sub' in patch) carregarCategorias();
    carregarLista();
  }

  /* ---------- Eventos ---------- */
  document.addEventListener('click', function (e) {
    var t = e.target;
    var ord = t.closest('[data-ordenar]');
    if (ord) { var k = +ord.getAttribute('data-ordenar'); ordemAberta = ordemAberta === k ? null : k; desenharBarras(); return; }
    var op = t.closest('[data-ord]');
    if (op) { ordemAberta = null; mudar({ ord: op.getAttribute('data-ord'), pag: 0 }); return; }
    if (ordemAberta !== null) { ordemAberta = null; desenharBarras(); }
    var pg = t.closest('[data-pag]');
    if (pg) { mudar({ pag: +pg.getAttribute('data-pag') }); window.scrollTo({ top: 0 }); return; }
    var sub = t.closest('[data-sub]');
    if (sub) { var id = sub.getAttribute('data-sub'); mudar({ sub: est.sub === id ? '' : id, cat: '', pag: 0 }); return; }
    var cat = t.closest('[data-cat]');
    if (cat) { var c = cat.getAttribute('data-cat'); mudar({ cat: est.cat === c ? '' : c, pag: 0 }); return; }
    var vm = t.closest('[data-vermais]');
    if (vm) { var ch = vm.getAttribute('data-vermais'); todos[ch] = !todos[ch]; desenharFiltros(); return; }
    var cab = t.closest('[data-secao-cab]');
    if (cab) { var s = cab.getAttribute('data-secao-cab'); aberto[s] = !aberto[s]; desenharFiltros(); }
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && ordemAberta !== null) { ordemAberta = null; desenharBarras(); }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches && e.target.matches('[data-ord],#cat-filtros-titulo')) { e.preventDefault(); e.target.click(); }
  });
  el.filtrosTitulo.addEventListener('click', function () {
    var a = el.filtros.classList.toggle('is-aberto');
    el.filtrosTitulo.setAttribute('aria-expanded', a ? 'true' : 'false');
  });

  /* ---------- Início ---------- */
  fetch('/assets/dados/grupos.json').then(function (r) { return r.json(); }).then(function (d) { grupos = d; }, function () {}).then(function () {
    modoTodos = slug === 'todos' || grupoQuery === 'todos';
    var g = slug && slug !== 'todos' ? grupos.filter(function (i) { return i.slug === slug; })[0] : null;
    slugInvalido = !!slug && slug !== 'todos' && grupos.length > 0 && !g;
    grupo = modoTodos ? '' : g ? String(g.idNivelArvore) : slug ? '' : grupoQuery || (grupos[0] ? String(grupos[0].idNivelArvore) : '');
    desenhar();
    carregarSubgrupos();
    carregarLista();
  });
})();
