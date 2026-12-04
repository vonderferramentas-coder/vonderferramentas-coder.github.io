/* Busca do site (cabeçalho).
   - Clicar na lupa do cabeçalho abre uma barra de busca com animação (o menu some sob um "wipe" amarelo que parte da lupa).
   - Sem texto: "Termos mais buscados". Digitando: sugestões + produtos encontrados + "Veja todos os N produtos".
   - Enter / "Veja todos" levam à página /busca?q=...
   Funciona nos dois cabeçalhos (HTML puro e React): intercepta o clique da lupa e desenha a própria barra por cima.
   A API não tem busca por texto; por isso busca em assets/dados/busca-indice.json (gerado por tools/gerar-indice-busca.ps1). */
(function () {
  /* Foto de produto que não carrega no servidor de homologação (ecatalogohml) tenta o servidor de imagens da VONDER, pelo proxy do iniciar.ps1. */
  function usarFotoDaVonder(img) {
    var m = /ecatalogohml\.fg\.com\.br\/Imagens\/[^\/]+\/([0-9]+_[a-z0-9_]+)/i.exec(img.src);
    if (!m) return false;
    img.dataset.fallbackImg = '1';
    img.src = '/imagens-produto/' + m[1] + '.jpg';
    return true;
  }

  document.addEventListener('error', function (e) {
    var img = e.target;
    if (!img || img.tagName !== 'IMG' || img.dataset.fallbackImg) return;
    if (usarFotoDaVonder(img)) e.stopPropagation();
  }, true);

  // o servidor de homologação pode nem responder (a foto fica "carregando" por minutos): depois de 3,5 s sem foto, usa o da VONDER
  setInterval(function () {
    if (document.hidden) return; // aba em segundo plano: nada a conferir
    var agora = Date.now();
    document.querySelectorAll('img[src*="ecatalogohml.fg.com.br"]:not([data-fallback-img])').forEach(function (img) {
      if (img.complete && img.naturalWidth > 0) return;
      var r = img.getBoundingClientRect();
      if (r.top > window.innerHeight * 1.5 || r.bottom < -window.innerHeight) return; // fora da tela: ainda nem começou a carregar
      if (!img.dataset.visto) { img.dataset.visto = String(agora); return; }
      if (agora - Number(img.dataset.visto) < 3500) return;
      usarFotoDaVonder(img);
    });
  }, 1000);

  var URL_INDICE = '/assets/dados/busca-indice.json';
  var GATILHO = ".cabecalho__busca-botao, header button[aria-label=\"Buscar\"], .cabecalho-movel__busca, img[src*=\"frame-69818\"]";
  var MAX_PRODUTOS = 4;
  var MAX_SUGESTOES = 6;
  var TERMOS = ['Parafusadeiras', 'Furadeiras', 'Trenas', 'Jogo de Ferramentas', 'Nível a laser', 'Afiador de Facas',
    'Abrasivos', 'Disco de corte', 'Lixadeiras', 'Máquina de Pintura', 'Serra Circular', 'Martelo'];

  /* ---------- índice e busca ---------- */
  var indice = null;
  var carregando = null;

  function normalizar(s) {
    return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  }

  function carregar() {
    if (indice) return Promise.resolve(indice);
    if (!carregando) {
      carregando = fetch(URL_INDICE, { cache: "no-cache" })
        .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
        .then(function (dados) {
          var ag = dados.a.map(normalizar);
          var itens = dados.p.map(function (p) {
            var nome = p[2] || '';
            var cod = p[0];
            return { ovd: cod, fg: p[1], nome: nome, n: normalizar(nome), ag: p[3], g: p[4] == null ? -1 : p[4], cod: cod };
          });
          indice = { total: itens.length, agrupamentos: dados.a, agNorm: ag, grupos: dados.g || [], itens: itens, vocab: null };
          return indice;
        })
        .catch(function (e) { carregando = null; throw e; });
    }
    return carregando;
  }

  // "parafusadeiras" encontra "parafusadeira" e vice-versa
  function variantes(t) {
    var v = [t];
    if (t.length > 3 && /s$/.test(t)) v.push(t.slice(0, -1));
    if (t.length > 4 && /es$/.test(t)) v.push(t.slice(0, -2));
    return v;
  }

  function dividir(q) {
    return normalizar(q).split(/[^a-z0-9]+/).filter(Boolean);
  }

  function pontuar(texto, tokens, listas) {
    // devolve -1 se algum termo não aparece; senão, quanto menor melhor
    var pontos = 0;
    for (var i = 0; i < tokens.length; i++) {
      var achou = -1;
      for (var j = 0; j < listas[i].length; j++) {
        var pos = texto.indexOf(listas[i][j]);
        if (pos >= 0 && (achou < 0 || pos < achou)) achou = pos;
      }
      if (achou < 0) return -1;
      var inicioPalavra = achou === 0 || texto.charAt(achou - 1) === ' ' ? 0 : 40;
      pontos += achou + inicioPalavra;
    }
    return pontos;
  }

  function buscar(q) {
    var tokens = dividir(q);
    if (!tokens.length || !indice) return { total: 0, itens: [], sugestoes: [] };
    var listas = tokens.map(variantes);
    var soDigitos = /^[0-9.\-\s]+$/.test(q) ? q.replace(/\D/g, '') : '';
    var achados = [];
    for (var i = 0; i < indice.itens.length; i++) {
      var it = indice.itens[i];
      var p;
      if (soDigitos.length >= 4 && (it.cod.indexOf(soDigitos) >= 0 || it.fg.indexOf(soDigitos) >= 0)) p = -10; // código
      else p = pontuar(it.n, tokens, listas);
      if (p >= 0 || p === -10) achados.push({ it: it, p: p });
    }
    achados.sort(function (a, b) { return a.p - b.p || (a.it.n < b.it.n ? -1 : a.it.n > b.it.n ? 1 : 0); });

    // sugestões: agrupamentos que contêm os termos, os mais comuns primeiro
    var contagem = {};
    achados.forEach(function (a) { if (a.it.ag >= 0) contagem[a.it.ag] = (contagem[a.it.ag] || 0) + 1; });
    var sugestoes = Object.keys(contagem)
      .map(function (k) { return { nome: indice.agrupamentos[k], n: contagem[k], texto: indice.agNorm[k] }; })
      .sort(function (a, b) { return pontuar(a.texto, tokens, listas) - pontuar(b.texto, tokens, listas) || b.n - a.n; })
      .slice(0, MAX_SUGESTOES)
      .map(function (s) { return s.nome; });
    return { total: achados.length, itens: achados.map(function (a) { return a.it; }), sugestoes: sugestoes };
  }

  // "Você quis dizer": palavra do catálogo mais parecida (até 2 letras de diferença) para cada termo que não existe
  function distancia(a, b) {
    var m = a.length, n = b.length, i, j, ant, atual, t;
    if (Math.abs(m - n) > 2) return 3;
    ant = []; for (j = 0; j <= n; j++) ant.push(j);
    for (i = 1; i <= m; i++) {
      atual = [i];
      for (j = 1; j <= n; j++) {
        t = a.charCodeAt(i - 1) === b.charCodeAt(j - 1) ? 0 : 1;
        atual.push(Math.min(ant[j] + 1, atual[j - 1] + 1, ant[j - 1] + t));
      }
      ant = atual;
    }
    return ant[n];
  }
  function vocabulario() {
    if (indice.vocab) return indice.vocab;
    var cont = {};
    indice.itens.forEach(function (it) { it.n.split(/[^a-z0-9]+/).forEach(function (w) { if (w.length > 3 && !/[0-9]/.test(w)) cont[w] = (cont[w] || 0) + 1; }); });
    indice.vocab = Object.keys(cont).map(function (w) { return { w: w, n: cont[w] }; });
    return indice.vocab;
  }
  function corrigir(q) {
    if (!indice) return "";
    var tokens = dividir(q), mudou = false, voc = vocabulario();
    var novo = tokens.map(function (t) {
      if (t.length < 4 || /[0-9]/.test(t)) return t;
      var existe = voc.some(function (v) { return v.w.indexOf(t) === 0 || (t.length > 4 && /s$/.test(t) && v.w.indexOf(t.slice(0, -1)) === 0); });
      if (existe) return t;
      var melhor = null, md = 3;
      voc.forEach(function (v) { var d = distancia(t, v.w); if (d < md || (d === md && melhor && v.n > melhor.n)) { md = d; melhor = v; } });
      if (melhor && md <= 2) { mudou = true; return melhor.w; }
      return t;
    });
    return mudou ? novo.join(" ") : "";
  }

  function formatarCodigo(c) {
    c = String(c || '');
    return /^\d{10}$/.test(c) ? c.slice(0, 2) + '.' + c.slice(2, 4) + '.' + c.slice(4, 7) + '.' + c.slice(7) : c;
  }
  function imagemProduto(it) {
    return 'https://ecatalogohml.fg.com.br/Imagens/TamanhoOriginal/' + it.fg + '_principal';
  }
  function nomeProduto(it) { return it.nome || formatarCodigo(it.ovd); }

  window.VonderBusca = { agrupamento: function (i) { return indice && i >= 0 ? indice.agrupamentos[i] : ""; }, grupo: function (i) { return indice && i >= 0 ? indice.grupos[i] || "" : ""; }, corrigir: corrigir, carregar: carregar, buscar: buscar, normalizar: normalizar, formatarCodigo: formatarCodigo, imagemProduto: imagemProduto, nomeProduto: nomeProduto, termos: TERMOS };

  /* ---------- elementos ---------- */
  var ICONE_LUPA = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><circle cx="10.5" cy="10.5" r="6.5"/><line x1="15.5" y1="15.5" x2="21" y2="21"/></svg>';
  var ICONE_FECHAR = '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="5" y1="5" x2="19" y2="19"/><line x1="19" y1="5" x2="5" y2="19"/></svg>';

  var raiz = null, barra, logo, campo, painel, interno, fundo, botaoFechar;
  var aberta = false;
  var temporizador = null;
  var ultimoGatilho = null;
  var falhou = false;

  var el = VonderUtil.el;

  function criar() {
    raiz = el('div', 'busca');
    raiz.id = 'busca';
    raiz.hidden = true;
    raiz.setAttribute('role', 'dialog');
    raiz.setAttribute('aria-label', 'Buscar produtos');

    fundo = el('div', 'busca__fundo');
    barra = el('div', 'busca__barra');
    logo = el('img', 'busca__logo');
    logo.alt = 'VONDER';

    var form = el('form', 'busca__form');
    form.setAttribute('role', 'search');
    form.autocomplete = 'off';
    campo = el('input', 'busca__campo');
    campo.type = 'text';
    campo.placeholder = 'O que você está procurando?';
    campo.setAttribute('aria-label', 'Buscar produtos');
    campo.autocomplete = 'off';
    var lupa = el('button', 'busca__icone busca__lupa');
    lupa.type = 'submit';
    lupa.setAttribute('aria-label', 'Buscar');
    lupa.innerHTML = ICONE_LUPA;
    botaoFechar = el('button', 'busca__icone busca__fechar');
    botaoFechar.type = 'button';
    botaoFechar.setAttribute('aria-label', 'Fechar busca');
    botaoFechar.innerHTML = ICONE_FECHAR;
    form.appendChild(campo);
    form.appendChild(lupa);
    form.appendChild(botaoFechar);

    painel = el('div', 'busca__painel');
    interno = el('div', 'busca__painel-interno');
    painel.appendChild(interno);

    barra.appendChild(logo);
    barra.appendChild(form);
    raiz.appendChild(fundo);
    raiz.appendChild(barra);
    raiz.appendChild(painel);
    document.body.appendChild(raiz);

    fundo.addEventListener('click', fechar);
    botaoFechar.addEventListener('click', fechar);
    form.addEventListener('submit', function (e) { e.preventDefault(); irParaResultados(campo.value); });
    campo.addEventListener('input', function () { clearTimeout(temporizador); temporizador = setTimeout(atualizar, 90); });
    document.addEventListener('keydown', function (e) { if (aberta && e.key === 'Escape') fechar(); });
    window.addEventListener('resize', function () { if (aberta) posicionar(ultimoGatilho); });
  }

  /* acha a faixa amarela do cabeçalho onde está a lupa (funciona nos dois cabeçalhos) */
  function faixaDoCabecalho(gatilho) {
    var e = gatilho;
    while (e && e !== document.body) {
      var cor = getComputedStyle(e).backgroundColor;
      if (cor === 'rgb(246, 190, 0)' && e.getBoundingClientRect().width > 300) return e;
      e = e.parentElement;
    }
    return null;
  }

  function posicionar(gatilho) {
    var faixa = faixaDoCabecalho(gatilho);
    var r = faixa ? faixa.getBoundingClientRect() : { top: 60, left: 0, width: window.innerWidth, height: 90 };
    var estilo = faixa ? getComputedStyle(faixa) : null;
    barra.style.top = r.top + 'px';
    barra.style.left = r.left + 'px';
    barra.style.width = r.width + 'px';
    barra.style.height = r.height + 'px';
    barra.style.borderRadius = estilo ? estilo.borderRadius : '0 0 15px 15px';
    var cx = gatilho ? gatilho.getBoundingClientRect().left + gatilho.getBoundingClientRect().width / 2 - r.left : r.width - 80;
    barra.style.setProperty('--origem-x', cx + 'px');
    fundo.style.top = (r.top + r.height) + 'px';

    var celular = window.innerWidth <= 900; // no celular a barra ocupa a largura toda, sem logo
    var imgLogo = celular ? null : document.querySelector('header img[alt="Camada"], .cabecalho__logo');
    logo.style.display = imgLogo ? "" : "none";
    if (imgLogo) {
      var l = imgLogo.getBoundingClientRect();
      logo.src = imgLogo.currentSrc || imgLogo.src;
      logo.style.left = (l.left - r.left) + 'px';
      logo.style.top = (l.top - r.top) + 'px';
      logo.style.width = l.width + 'px';
      logo.style.height = l.height + 'px';
    }
    // o campo começa onde começava o menu e vai até perto da borda direita
    var margem = Math.max(24, (window.innerWidth - 1228) / 2);
    var esquerda = celular ? 14 : Math.max(margem + (imgLogo ? imgLogo.getBoundingClientRect().width : 160) + 69, 0);
    var direita = celular ? 14 : Math.max(margem - 37, 12);
    var altura = celular ? 44 : 46;
    var topo = (r.height - altura) / 2;
    var form = barra.querySelector('.busca__form');
    form.style.left = esquerda + 'px';
    form.style.right = direita + 'px';
    form.style.top = topo + 'px';
    form.style.height = altura + 'px';
    painel.style.top = (r.top + topo + altura - 1) + 'px';
    painel.style.left = (r.left + esquerda) + "px";
    painel.style.width = (r.width - esquerda - direita) + "px";
  }

  /* ---------- abrir / fechar ---------- */
  function abrir(gatilho) {
    if (!raiz) criar();
    if (aberta) { campo.focus(); return; }
    aberta = true;
    ultimoGatilho = gatilho;
    raiz.hidden = false;
    document.documentElement.classList.add("busca-aberta"); // antes de medir: a barra de rolagem some e muda a largura
    posicionar(gatilho);
    atualizar();
    carregar().then(atualizar).catch(function () { falhou = true; atualizar(); });
    void raiz.offsetWidth; // força o navegador a registrar o estado inicial antes da animação
    raiz.classList.add('is-aberta');
    setTimeout(function () { campo.focus(); }, 160);
  }

  function fechar() {
    if (!aberta) return;
    aberta = false;
    raiz.classList.remove('is-aberta');
    document.documentElement.classList.remove('busca-aberta');
    setTimeout(function () {
      if (!aberta) { raiz.hidden = true; campo.value = ''; interno.innerHTML = ''; }
    }, 520);
    if (ultimoGatilho && ultimoGatilho.focus) ultimoGatilho.focus({ preventScroll: true });
  }

  function irParaResultados(q) {
    q = String(q || '').trim();
    if (!q) { campo.focus(); return; }
    location.href = '/busca?q=' + encodeURIComponent(q);
  }

  /* ---------- conteúdo do painel ---------- */
  function atualizar() {
    if (!aberta) return;
    var q = campo.value.trim();
    interno.innerHTML = '';
    painel.classList.toggle('tem-busca', q.length >= 2);
    raiz.classList.toggle("tem-texto", q.length > 0);
    if (q.length < 2) { desenharTermos(); return; }
    if (falhou) { interno.appendChild(el("p", "busca__aviso", "Não foi possível carregar a busca. Tente de novo em instantes.")); return; }
    if (!indice) { interno.appendChild(el("p", "busca__aviso", "Buscando…")); return; }
    var r = buscar(q);
    if (!r.total) { desenharVazio(q); return; }
    desenharResultados(q, r);
  }

  function desenharTermos() {
    interno.appendChild(el('p', 'busca__titulo-pequeno', 'Termos mais buscados'));
    var lista = el('ol', 'busca__termos');
    TERMOS.forEach(function (t, i) {
      var li = el('li');
      var b = el('button', 'busca__termo');
      b.type = 'button';
      b.appendChild(el('span', 'busca__termo-pos', (i + 1) + 'º'));
      b.appendChild(el('span', 'busca__termo-texto', t));
      b.addEventListener('click', function () { campo.value = t; atualizar(); campo.focus(); });
      li.appendChild(b);
      lista.appendChild(li);
    });
    interno.appendChild(lista);
  }

  function desenharVazio(q) {
    var caixa = el('div', 'busca__vazio');
    caixa.appendChild(el('p', 'busca__vazio-titulo', 'Nenhum produto encontrado para “' + q + '”'));
    caixa.appendChild(el('p', 'busca__aviso', 'Confira a ortografia ou tente um termo mais geral, como “furadeira” ou “abrasivos”.'));
    interno.appendChild(caixa);
    interno.appendChild(el('p', 'busca__titulo-pequeno', 'Termos mais buscados'));
    var chips = el('div', 'busca__chips');
    TERMOS.slice(0, 6).forEach(function (t) {
      var b = el('button', 'busca__chip', t);
      b.type = 'button';
      b.addEventListener('click', function () { campo.value = t; atualizar(); campo.focus(); });
      chips.appendChild(b);
    });
    interno.appendChild(chips);
  }

  function desenharResultados(q, r) {
    var grade = el('div', 'busca__resultados');

    var esquerda = el('div', 'busca__sugestoes');
    esquerda.appendChild(el('p', 'busca__sugestoes-titulo', 'Sugestões'));
    var itens = [];
    var qNorm = normalizar(q);
    // o próprio termo primeiro; depois os agrupamentos encontrados
    itens.push(q);
    r.sugestoes.forEach(function (s) { if (normalizar(s) !== qNorm && itens.indexOf(s) < 0) itens.push(s); });
    itens.slice(0, MAX_SUGESTOES).forEach(function (s) {
      var a = el('a', 'busca__sugestao', s);
      a.href = '/busca?q=' + encodeURIComponent(s);
      esquerda.appendChild(a);
    });

    var direita = el('div', 'busca__produtos');
    r.itens.slice(0, MAX_PRODUTOS).forEach(function (it) {
      var a = el('a', 'busca__produto');
      a.href = '/produto/' + encodeURIComponent(it.ovd);
      var cx = el('span', 'busca__produto-imagem');
      var img = el('img');
      img.alt = '';
      img.loading = 'lazy';
      img.src = imagemProduto(it);
      img.onerror = function () { img.remove(); };
      cx.appendChild(img);
      var tx = el('span', 'busca__produto-texto');
      tx.appendChild(el('span', 'busca__produto-nome', nomeProduto(it)));
      tx.appendChild(el('span', 'busca__produto-codigo', formatarCodigo(it.ovd)));
      a.appendChild(cx);
      a.appendChild(tx);
      direita.appendChild(a);
    });
    var todos = el('a', 'busca__todos', r.total === 1 ? 'Veja o produto encontrado' : 'Veja todos os ' + r.total + ' produtos');
    todos.href = '/busca?q=' + encodeURIComponent(q);
    direita.appendChild(todos);

    grade.appendChild(esquerda);
    grade.appendChild(direita);
    interno.appendChild(grade);
  }

  /* ---------- gatilho: a lupa dos dois cabeçalhos ---------- */
  document.addEventListener('click', function (e) {
    var g = e.target.closest ? e.target.closest(GATILHO) : null;
    if (!g) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    abrir(g);
  }, true);

  // aquece o índice quando o mouse chega perto da lupa (a primeira busca fica instantânea)
  document.addEventListener('mouseover', function (e) {
    if (indice || carregando) return;
    if (e.target.closest && e.target.closest(GATILHO)) carregar().catch(function () {});
  });
})();
