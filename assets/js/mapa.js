/* Mapa + painel de busca (Onde comprar e Assistência técnica).
   Funções comuns: criar o mapa (Leaflet), desenhar os marcadores, achar um endereço (Nominatim),
   montar os cartões dos resultados e compartilhar. Cada página liga o seu formulário em onde-comprar.js
   e assistencia-tecnica.js. Precisa de leaflet.js e util.js (VonderUtil.esc) carregados antes. */
window.VonderMapa = (function () {
  var esc = VonderUtil.esc;

  /* Ícones (Material), desenhados em 24×24 com a cor do texto */
  var ICONE = {
    telefone: 'M20.01 15.38c-1.23 0-2.42-.2-3.53-.56a.98.98 0 0 0-1.01.24l-1.57 1.97c-2.83-1.35-5.48-3.9-6.89-6.83l1.95-1.66c.27-.28.35-.67.24-1.02-.37-1.11-.56-2.3-.56-3.53 0-.54-.45-.99-.99-.99H4.19C3.65 3 3 3.24 3 3.99 3 13.28 10.73 21 20.01 21c.71 0 .99-.63.99-1.18v-3.45c0-.54-.45-.99-.99-.99',
    compartilhar: 'M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81a3 3 0 1 0-3-3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9a3 3 0 1 0 0 6c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92',
    pin: 'M12 2c-3.87 0-7 3.13-7 7 0 5.25 7 13 7 13s7-7.75 7-13c0-3.87-3.13-7-7-7m0 9.5a2.5 2.5 0 0 1 0-5 2.5 2.5 0 0 1 0 5',
    ferramenta: 'M22.7 19l-9.1-9.1c.9-2.3.4-5-1.5-6.9-2-2-5-2.4-7.4-1.3L9 6 6 9 1.6 4.7C.4 7.1.9 10.1 2.9 12.1c1.9 1.9 4.6 2.4 6.9 1.5l9.1 9.1c.4.4 1 .4 1.4 0l2.3-2.3c.5-.4.5-1.1.1-1.4',
    rumo: 'M12 2.5 2.5 12 12 21.5 21.5 12zm1 11.5h-2v-3H8V9l4-4 4 4v2h-3z',
    fechar: 'M19 6.41 17.59 5 12 10.59 6.41 5 5 6.41 10.59 12 5 17.59 6.41 19 12 13.41 17.59 19 19 17.59 13.41 12z',
    voltar: 'M20 11H7.83l5.59-5.59L12 4l-8 8 8 8 1.41-1.41L7.83 13H20z'
  };
  function svg(nome, tamanho) {
    var t = tamanho || 22;
    return '<svg viewBox="0 0 24 24" width="' + t + '" height="' + t + '" aria-hidden="true"><path fill="currentColor" d="' + ICONE[nome] + '"/></svg>';
  }

  /* Texto sem acento e minúsculo (para filtrar) e nome próprio ("SÃO PAULO" -> "São Paulo") */
  function norm(t) { return String(t == null ? '' : t).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim(); }
  function nomeProprio(t) {
    return String(t == null ? '' : t).toLowerCase().split(' ').map(function (p, i) {
      return i > 0 && /^(de|da|do|das|dos|e)$/.test(p) ? p : p.charAt(0).toUpperCase() + p.slice(1);
    }).join(' ');
  }

  /* Mapa: um dedo rola a página no celular; dois dedos movem o mapa (os botões + e − continuam) */
  function criarMapa(elemento) {
    var m = L.map(elemento, { zoomControl: false, scrollWheelZoom: false, dragging: !L.Browser.mobile }).setView([-25.4284, -49.2733], 12);
    L.tileLayer('https://tile.openstreetmap.org/{z}/{x}/{y}.png', { maxZoom: 19, attribution: '© OpenStreetMap' }).addTo(m);
    L.control.zoom({ position: 'bottomright' }).addTo(m);
    return m;
  }

  var marcadores = [];
  function desenharMarcadores(mapa, lista, recolhido) {
    marcadores.forEach(function (m) { m.remove(); });
    marcadores = [];
    var pontos = [];
    lista.forEach(function (item) {
      if (!isFinite(item.lat) || !isFinite(item.lng)) return;
      var m = L.marker([item.lat, item.lng], {
        icon: L.divIcon({ className: 'vat-marcador', html: '<span><svg viewBox="0 0 24 24" width="22" height="22"><path fill="#3e3e3e" d="' + ICONE.pin + '"/></svg></span>', iconSize: [40, 40], iconAnchor: [20, 20] })
      }).addTo(mapa);
      var popup = document.createElement('div');   // texto puro: o nome vem de uma API
      popup.textContent = item.nome;
      m.bindPopup(popup);
      marcadores.push(m);
      pontos.push([item.lat, item.lng]);
    });
    if (pontos.length) mapa.fitBounds(pontos, { paddingTopLeft: [recolhido ? 60 : 640, 80], paddingBottomRight: [60, 60], maxZoom: 14 });
  }

  /* Endereço, CEP ou local -> coordenadas (OpenStreetMap/Nominatim) */
  function buscarJson(url) { return fetch(url).then(function (r) { return r.json(); }); }
  function geocodificar(consulta) {
    var cep = /^\s*(\d{5})-?(\d{3})\s*$/.exec(consulta);
    var base = 'https://nominatim.openstreetmap.org/search?format=json&limit=1';
    var url = cep ? base + '&countrycodes=br&postalcode=' + cep[1] + '-' + cep[2] : base + '&countrycodes=br&q=' + encodeURIComponent(consulta);
    return buscarJson(url).then(function (achados) {
      if (achados[0] || !cep) return achados;
      return buscarJson(base + '&q=' + encodeURIComponent(cep[1] + '-' + cep[2] + ', Brasil'));
    }).then(function (achados) {
      if (!achados[0]) throw new Error('local nao encontrado');
      return { lat: +achados[0].lat, lng: +achados[0].lon };
    });
  }
  function distanciaKm(a, b) {
    var r = function (g) { return g * Math.PI / 180; };
    var dLat = r(b.lat - a.lat), dLng = r(b.lng - a.lng);
    var h = Math.pow(Math.sin(dLat / 2), 2) + Math.cos(r(a.lat)) * Math.cos(r(b.lat)) * Math.pow(Math.sin(dLng / 2), 2);
    return 12742 * Math.asin(Math.sqrt(h));
  }

  /* Cartão de resultado. opcoes: { bandeira: true (Onde comprar), linha: texto da linha escolhida (Assistência) } */
  function cartao(item, opcoes) {
    opcoes = opcoes || {};
    var dist = isFinite(item.distancia) ? ' <small>(' + item.distancia.toFixed(1).replace('.', ',') + ' km)</small>' : '';
    var nome = opcoes.bandeira
      ? '<div class="vat-card__nome" style="align-items:center;display:flex;gap:12px"><img alt="" src="/assets/external/4e1ac66fb3-br.svg" width="29" height="22"><span>' + esc(item.nome) + dist + '</span></div>'
      : '<div class="vat-card__nome">' + esc(item.nome) + dist + '</div>';
    var h = '<article class="vat-card" data-id="' + esc(item.id) + '"><div class="vat-card__topo">' + nome +
      '<button type="button" class="vat-card__share" data-acao="compartilhar" aria-label="Compartilhar ' + esc(item.nome) + '">' + svg('compartilhar', 20) + '</button></div><hr>';
    if (item.endereco) h += '<p class="vat-card__linha">' + svg('pin') + '<span><strong>Endereço:</strong> ' + esc(item.endereco) + '</span></p>';
    if (item.telefone) h += '<p class="vat-card__linha">' + svg('telefone') + '<span><strong>Telefone:</strong> ' + esc(item.telefone) + '</span></p>';
    if (item.servicos && item.servicos.length) {
      var linhaNorm = opcoes.linha ? norm(opcoes.linha) : null;
      h += '<div class="vat-card__linha">' + svg('ferramenta') + '<div><strong>Serviços em:</strong><ul>' + item.servicos.map(function (s) {
        return '<li' + (linhaNorm && norm(s) === linhaNorm ? ' class="is-sel"' : '') + '>' + esc(s) + '</li>';
      }).join('') + '</ul></div></div>';
    }
    var tel = String(item.telefone || '').replace(/[^\d+]/g, '');
    h += '<div class="vat-card__acoes"><button type="button" data-acao="mapa">' + svg('rumo', 18) + 'Ver no mapa</button>' +
      '<a href="' + (item.telefone ? 'tel:' + esc(tel) : '/fale-conosco') + '">' + svg('telefone', 18) + 'Entre em contato</a></div></article>';
    return h;
  }

  /* Liga os botões dos cartões (compartilhar e ver no mapa) numa lista; itens() devolve a lista atual */
  function ligarLista(lista, itens, mapa) {
    lista.addEventListener('click', function (e) {
      var botao = e.target.closest('[data-acao]');
      if (!botao) return;
      var id = botao.closest('.vat-card').getAttribute('data-id');
      var item = itens().filter(function (i) { return String(i.id) === id; })[0];
      if (!item) return;
      if (botao.getAttribute('data-acao') === 'mapa') {
        if (mapa() && isFinite(item.lat)) mapa().flyTo([item.lat, item.lng], 15, { duration: 0.8 });
      } else {
        compartilhar(item, botao);
      }
    });
  }
  function compartilhar(item, botao) {
    var texto = item.nome + ' - ' + item.endereco;
    if (navigator.share) { navigator.share({ title: item.nome, text: texto }).catch(function () {}); return; }
    if (!navigator.clipboard) return;
    navigator.clipboard.writeText(texto).then(function () {
      var antes = botao.innerHTML;
      botao.innerHTML = '<span class="vat-card__copiado">Copiado</span>';
      setTimeout(function () { botao.innerHTML = antes; }, 1800);
    }).catch(function () {});
  }

  /* Pede a localização do aparelho */
  function localizar(ok, erro) {
    if (!navigator.geolocation) { erro('Seu navegador não permite usar a localização.'); return; }
    navigator.geolocation.getCurrentPosition(
      function (p) { ok({ lat: p.coords.latitude, lng: p.coords.longitude }); },
      function () { erro('Não foi possível obter a sua localização.'); },
      { timeout: 10000 });
  }

  /* Aba que recolhe/abre o painel */
  function ligarAba(painel, aba, aoMudar) {
    aba.addEventListener('click', function () {
      var recolhido = !painel.classList.contains('is-recolhido');
      painel.classList.toggle('is-recolhido', recolhido);
      aba.setAttribute('aria-expanded', recolhido ? 'false' : 'true');
      aba.setAttribute('aria-label', recolhido ? 'Abrir painel' : 'Recolher painel');
      aba.querySelector('.vat-aba__seta').style.transform = recolhido ? 'rotate(180deg)' : '';
      if (aoMudar) aoMudar(recolhido);
    });
  }

  return { esc: esc, svg: svg, norm: norm, nomeProprio: nomeProprio, criarMapa: criarMapa, desenharMarcadores: desenharMarcadores,
    geocodificar: geocodificar, buscarJson: buscarJson, distanciaKm: distanciaKm, cartao: cartao, ligarLista: ligarLista,
    localizar: localizar, ligarAba: ligarAba };
})();
