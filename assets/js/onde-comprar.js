/* Onde comprar: busca de revendedores no mapa e carrossel de lojas online. */
(function () {
  var M = window.VonderMapa;

  /* ---------- Mapa e busca ---------- */
  var painel = document.getElementById('painel');
  var form = document.getElementById('busca');
  var input = form.querySelector('input');
  var res = painel.querySelector('.vat-resultados');
  var chip = res.querySelector('.vat-chip');
  var aviso = res.querySelector('.vat-aviso');
  var lista = res.querySelector('.vat-lista');
  var mapa = M.criarMapa(document.getElementById('mapa'));
  var recolhido = false, resultado = { lista: [], aviso: '' };

  M.ligarAba(painel, painel.querySelector('.vat-aba'), function (r) { recolhido = r; });
  M.ligarLista(lista, function () { return resultado.lista; }, function () { return mapa; });

  function mostrar(mensagens, itens) {
    resultado = { lista: itens || [], aviso: '' };
    aviso.hidden = !mensagens;
    aviso.textContent = mensagens || '';
    lista.innerHTML = (itens || []).map(function (i) { return M.cartao(i, { bandeira: true }); }).join('');
    M.desenharMarcadores(mapa, resultado.lista, recolhido);
  }
  function mensagemNaLista(texto) { lista.innerHTML = '<p class="vat-aviso">' + M.esc(texto) + '</p>'; }

  /* Exemplos do layout, usados enquanto a API de revendedores não está ligada */
  function exemplos(pos) {
    return [
      { id: 'exemplo-1', nome: 'FERRAMENTAS GERAIS', endereco: 'R. João Bettega, 2876 - Portão, Curitiba - PR, CEP 81070-900 - Brasil', telefone: '+55 (041) 3316-4100', lat: -25.4745, lng: -49.2909 },
      { id: 'exemplo-2', nome: 'FERRAGENS CENTRAL', endereco: 'Av. Marechal Floriano Peixoto, 1500 - Rebouças, Curitiba - PR, CEP 80230-110 - Brasil', telefone: '+55 (041) 3222-0000', lat: -25.4412, lng: -49.2621 },
      { id: 'exemplo-3', nome: 'CASA DO PARAFUSO', endereco: 'R. XV de Novembro, 800 - Centro, Curitiba - PR, CEP 80020-310 - Brasil', telefone: '+55 (041) 3333-0000', lat: -25.4297, lng: -49.2711 }
    ].map(function (i) { i.distancia = M.distanciaKm(pos, i); return i; }).sort(function (a, b) { return a.distancia - b.distancia; });
  }

  function abrirResultados(consulta) {
    res.hidden = false;
    painel.classList.add('is-resultados');
    form.style.marginBottom = '14px';
    chip.firstElementChild.textContent = consulta;
  }
  function limpar() {
    res.hidden = true;
    painel.classList.remove('is-resultados');
    form.style.marginBottom = '';
    input.value = '';
    mostrar('', []);
  }

  function buscar(consulta, coordenadas) {
    abrirResultados(consulta);
    mostrar('', []);
    mensagemNaLista('Buscando revendedores…');
    var pronta = coordenadas ? Promise.resolve(coordenadas) : M.geocodificar(consulta);
    pronta.then(function (pos) {
      mapa.setView([pos.lat, pos.lng], 12);
      return fetch('/api/revendedores?' + new URLSearchParams({ latitude: pos.lat, longitude: pos.lng })).then(function (r) {
        return r.json().then(function (json) {
          if (!r.ok || json.code !== 0) throw new Error(json.message || 'HTTP ' + r.status);
          var dados = Array.isArray(json.data) ? json.data : (json.data && json.data.revendedores) || [];
          mostrar('', dados.map(function (x, k) {
            return { id: x.id != null ? x.id : k, nome: x.nome || x.nomeFantasia || 'Revendedor', distancia: Number(x.distancia), endereco: x.endereco || '', telefone: x.telefone || '', lat: Number(x.latitude), lng: Number(x.longitude) };
          }));
          if (!resultado.lista.length) mensagemNaLista('Nenhum revendedor encontrado para essa busca.');
        });
      }).catch(function () {
        mostrar('A lista de revendedores ainda não está conectada a uma base de dados. Os cartões abaixo são exemplos do layout.', exemplos(pos));
      });
    }, function () {
      mostrar('Não encontramos esse endereço, CEP ou local. Confira e tente de novo.', []);
      lista.innerHTML = '';
    });
  }

  form.addEventListener('submit', function (e) {
    e.preventDefault();
    var consulta = input.value.trim();
    if (consulta) buscar(consulta);
  });
  chip.querySelector('button').addEventListener('click', limpar);
  form.querySelector('.vat-campo__pin').addEventListener('click', function () {
    M.localizar(function (pos) { buscar('Minha localização', pos); },
      function (msg) { abrirResultados('Minha localização'); mostrar(msg, []); lista.innerHTML = ''; });
  });

  /* ---------- Lojas online: faixa que rola, com setas e esmaecido nas pontas ---------- */
  var lojas = document.querySelector('.oc-lojas');
  if (lojas) {
    var trilho = lojas.querySelector('.oc-lojas__trilho');
    var fadeEsq = lojas.querySelector('.oc-lojas__fade--esq'), fadeDir = lojas.querySelector('.oc-lojas__fade--dir');
    var setaEsq = lojas.querySelector('.oc-lojas__seta--esq'), setaDir = lojas.querySelector('.oc-lojas__seta--dir');
    var atualizar = function () {
      var esq = trilho.scrollLeft > 8, dir = trilho.scrollLeft + trilho.clientWidth < trilho.scrollWidth - 8;
      fadeEsq.hidden = setaEsq.hidden = !esq;
      fadeDir.hidden = setaDir.hidden = !dir;
    };
    trilho.addEventListener('scroll', atualizar);
    window.addEventListener('resize', atualizar);
    setaEsq.addEventListener('click', function () { trilho.scrollBy({ left: -trilho.clientWidth * 0.6, behavior: 'smooth' }); });
    setaDir.addEventListener('click', function () { trilho.scrollBy({ left: trilho.clientWidth * 0.6, behavior: 'smooth' }); });
    // os links das lojas ainda são "#" (como na versão anterior): não pulam para o topo
    lojas.querySelectorAll('a[href="#"]').forEach(function (a) { a.addEventListener('click', function (e) { e.preventDefault(); }); });
    atualizar();
  }
})();
