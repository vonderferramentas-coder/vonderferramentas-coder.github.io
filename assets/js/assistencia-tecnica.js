/* Assistência técnica: filtros (linha, estado e cidade) + mapa + lista de postos. */
(function () {
  var M = window.VonderMapa;

  var painel = document.getElementById('painel');
  var form = painel.querySelector('.vat-form');
  var res = painel.querySelector('.vat-resultados');
  var voltarBtn = painel.querySelector('.vat-voltar');
  var avisoFiltro = form.querySelector('[data-aviso="filtro"]');
  var avisoRes = res.querySelector('[data-aviso="resultado"]');
  var lista = res.querySelector('.vat-lista');
  var chipLinha = res.querySelector('[data-chip="linha"]'), chipLocal = res.querySelector('[data-chip="local"]');
  var mapa = M.criarMapa(document.getElementById('mapa'));

  var filtro = null, erroFiltro = false;
  var linha = null, uf = null, cidade = null, minhaLoc = false;
  var recolhido = false, fase = 'form', resultado = { lista: [], aviso: '' }, carregando = false;

  M.ligarAba(painel, painel.querySelector('.vat-aba'), function (r) { recolhido = r; });
  M.ligarLista(lista, function () { return resultado.lista; }, function () { return mapa; });

  /* ---------- Opções dos filtros (API /api/postos/filtro) ---------- */
  function carregarFiltro() {
    return fetch('/api/postos/filtro').then(function (r) {
      if (!r.ok) throw new Error('HTTP ' + r.status);
      return r.json();
    }).then(function (json) {
      var linhas = new Map(), mapaUf = new Map();
      (json.data || []).forEach(function (reg) {
        if (!linhas.has(reg.idLinha)) linhas.set(reg.idLinha, { id: reg.idLinha, nome: reg.descricao });
        if (!mapaUf.has(reg.idLinha)) mapaUf.set(reg.idLinha, new Map());
        if (!reg.estado || !reg.cidade) return;
        var porUf = mapaUf.get(reg.idLinha);
        if (!porUf.has(reg.estado)) porUf.set(reg.estado, new Set());
        porUf.get(reg.estado).add(reg.cidade);
      });
      return {
        linhas: Array.from(linhas.values()).filter(function (l) { return l.nome && l.nome !== 'Produto sem AT'; })
          .sort(function (a, b) { return a.nome.localeCompare(b.nome, 'pt-BR'); }),
        mapa: mapaUf
      };
    });
  }
  function opcoesLinha() { return filtro ? filtro.linhas.map(function (l) { return { id: l.id, texto: l.nome }; }) : []; }
  function opcoesUf() {
    if (!linha || !filtro) return [];
    var m = filtro.mapa.get(linha.id);
    return m ? Array.from(m.keys()).sort().map(function (u) { return { id: u, texto: u }; }) : [];
  }
  function opcoesCidade() {
    if (!linha || !uf || !filtro) return [];
    var m = filtro.mapa.get(linha.id), s = m && m.get(uf.id);
    return s ? Array.from(s).sort().map(function (c) { return { id: c, texto: M.nomeProprio(c) }; }) : [];
  }

  /* ---------- Campo com lista (digitar para filtrar, clicar para escolher) ---------- */
  var campos = [];
  function Campo(el, cfg) {
    var input = el.querySelector('input'), caixaLista = el.querySelector('.vat-campo__lista');
    var aberto = false, texto = '';
    function filtradas() {
      return cfg.opcoes().filter(function (o) { return M.norm(o.texto).indexOf(M.norm(texto)) >= 0; }).slice(0, 80);
    }
    function escolher(o) { aberto = false; cfg.escolher(o); atualizar(); }
    function render() {
      var off = cfg.desativado();
      el.classList.toggle('is-off', off);
      input.disabled = off;
      var v = cfg.valor();
      input.value = aberto ? texto : (v ? v.texto : '');
      caixaLista.hidden = !(aberto && !off);
      if (caixaLista.hidden) return;
      var itens = filtradas();
      caixaLista.innerHTML = itens.length
        ? itens.map(function (o, i) { return '<li role="option" data-i="' + i + '">' + M.esc(o.texto) + '</li>'; }).join('')
        : '<li class="is-vazio">Nenhuma opção</li>';
      caixaLista._itens = itens;
    }
    input.addEventListener('focus', function () { texto = ''; aberto = true; render(); });
    input.addEventListener('input', function () { texto = input.value; aberto = true; render(); });
    input.addEventListener('keydown', function (e) {
      if (e.key === 'Enter') {
        var p = filtradas()[0];
        if (p) { e.preventDefault(); escolher(p); input.blur(); }
      } else if (e.key === 'Escape') { aberto = false; render(); input.blur(); }
    });
    caixaLista.addEventListener('mousedown', function (e) {
      e.preventDefault();
      var li = e.target.closest('li[data-i]');
      if (li) escolher(caixaLista._itens[+li.getAttribute('data-i')]);
    });
    el.querySelector('.vat-campo__pin').addEventListener('click', localizarMe);
    document.addEventListener('mousedown', function (e) { if (aberto && !el.contains(e.target)) { aberto = false; render(); } });
    campos.push(render);
    render();
  }
  Campo(form.querySelector('[data-campo="linha"]'), { opcoes: opcoesLinha, valor: function () { return linha; }, desativado: function () { return !filtro; }, escolher: function (o) { linha = o; uf = null; cidade = null; minhaLoc = false; } });
  Campo(form.querySelector('[data-campo="uf"]'), { opcoes: opcoesUf, valor: function () { return uf; }, desativado: function () { return !linha; }, escolher: function (o) { uf = o; cidade = null; } });
  Campo(form.querySelector('[data-campo="cidade"]'), { opcoes: opcoesCidade, valor: function () { return cidade; }, desativado: function () { return !uf; }, escolher: function (o) { cidade = o; buscar({ linha: linha, uf: uf, cidade: o }); } });

  /* ---------- Tela: formulário ou resultados ---------- */
  function atualizar() {
    campos.forEach(function (r) { r(); });
    form.hidden = fase !== 'form';
    res.hidden = fase !== 'resultados';
    voltarBtn.hidden = fase !== 'resultados';
    painel.classList.toggle('is-resultados', fase === 'resultados');
    avisoFiltro.hidden = !(erroFiltro || !filtro);
    avisoFiltro.textContent = erroFiltro ? 'Não foi possível carregar as opções de busca. Confira a conexão com a API.' : 'Carregando opções…';
    chipLinha.hidden = !linha;
    if (linha) chipLinha.firstElementChild.textContent = linha.texto;
    chipLocal.hidden = !(cidade || minhaLoc);
    if (cidade || minhaLoc) chipLocal.firstElementChild.textContent = minhaLoc ? 'Minha localização' : cidade.texto + ' - ' + uf.id;
    avisoRes.hidden = !resultado.aviso;
    avisoRes.textContent = resultado.aviso;
    if (carregando) lista.innerHTML = '<p class="vat-aviso">Buscando assistências técnicas…</p>';
    else if (!resultado.lista.length && !resultado.aviso) lista.innerHTML = '<p class="vat-aviso">Nenhuma assistência técnica encontrada para essa busca.</p>';
    else lista.innerHTML = resultado.lista.map(function (i) { return M.cartao(i, { linha: linha && linha.texto }); }).join('');
  }
  function voltar() { fase = 'form'; resultado = { lista: [], aviso: '' }; atualizar(); }

  /* ---------- Busca ---------- */
  function mapearPostos(dados) {
    var itens = Array.isArray(dados) ? dados : (dados && (dados.postos || dados.lista)) || [];
    return itens.map(function (r, k) {
      var rua = [r.endereco || r.logradouro, r.numero].filter(Boolean).join(', ');
      var cid = [r.cidade, r.estado].filter(Boolean).join(' - ');
      return {
        id: r.idPosto != null ? r.idPosto : (r.id != null ? r.id : k),
        nome: r.nome || r.nomeFantasia || r.razaoSocial || r.nomePosto || 'Assistência técnica',
        distancia: Number(r.distancia != null ? r.distancia : (r.distanciaKm != null ? r.distanciaKm : r.distancia_km)),
        endereco: [rua, r.bairro, cid].filter(Boolean).join(' - ') + (r.cep ? ', CEP ' + r.cep : ''),
        telefone: r.telefone || r.fone || r.celular || '',
        servicos: (r.linhas || r.servicos || []).map(function (s) { return typeof s === 'string' ? s : (s.descricao || s.nome); }).filter(Boolean),
        lat: Number(r.latitude), lng: Number(r.longitude)
      };
    });
  }
  function exemplo(pos) {
    return [{ id: 'exemplo-1', nome: '27.638.281 DIEGO ALEX DOMINGUES', distancia: 3.9, endereco: 'R. Gen. Lauro Cavalcanti de Farias, 57 - Jardim Mangalot, São Paulo - SP, CEP 05135-000 - Brasil', telefone: '+55 (011) 96167-5607',
      servicos: ['Bombas Elétricas', 'Equipamentos Eletrônicos', 'Equipamentos a combustão (Jardim)', 'Ferramentas Elétricas', 'Ferramentas a Bateria', 'Lavadoras Elétricas', 'Equipamentos Combustão Clipper'], lat: pos.lat + 0.012, lng: pos.lng - 0.02 }];
  }
  function terminar(lista_, aviso) {
    resultado = { lista: lista_, aviso: aviso || '' };
    carregando = false;
    atualizar();
    M.desenharMarcadores(mapa, resultado.lista, recolhido);
  }
  function buscar(p) {
    carregando = true; fase = 'resultados'; resultado = { lista: [], aviso: '' };
    atualizar();
    var pronta = p.coordenadas ? Promise.resolve(p.coordenadas) : M.geocodificar(p.cidade.texto + ', ' + p.uf.id + ', Brasil');
    pronta.then(function (pos) {
      mapa.setView([pos.lat, pos.lng], 12);
      var params = new URLSearchParams({ latitude: pos.lat, longitude: pos.lng });
      if (p.linha) params.set('id_linha', p.linha.id);
      if (p.uf) params.set('estado', p.uf.id);
      if (p.cidade) params.set('cidade', p.cidade.id);
      fetch('/api/postos?' + params).then(function (r) {
        return r.json().then(function (json) {
          if (!r.ok || json.code !== 0) throw new Error(json.message || 'HTTP ' + r.status);
          terminar(mapearPostos(json.data));
        });
      }).catch(function (falha) {
        terminar(exemplo(pos), 'O serviço de postos não respondeu (' + falha.message + '). Exemplo do layout abaixo.');
      });
    }, function () { terminar([], 'Não foi possível localizar essa cidade no mapa.'); });
  }
  function localizarMe() {
    M.localizar(function (pos) { minhaLoc = true; buscar({ linha: linha, coordenadas: pos }); },
      function (msg) { fase = 'resultados'; terminar([], msg); });
  }

  voltarBtn.addEventListener('click', voltar);
  chipLinha.querySelector('button').addEventListener('click', function () { linha = null; uf = null; cidade = null; minhaLoc = false; voltar(); });
  chipLocal.querySelector('button').addEventListener('click', function () { cidade = null; minhaLoc = false; voltar(); });

  carregarFiltro().then(function (d) { filtro = d; atualizar(); }, function () { erroFiltro = true; atualizar(); });
  atualizar();
})();
