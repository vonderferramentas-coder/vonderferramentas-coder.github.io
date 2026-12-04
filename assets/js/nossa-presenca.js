/* Nossa presença: mapa clicável + lista de sedes.
   - Clicar num estado amarelo do mapa (ou num item da lista) abre o cartão da sede; só um fica aberto por vez e clicar de novo (ou no ×) fecha.
   - Desktop (acima de 1100 px): a lista é uma "janela" de 800 px que rola para o cartão aparecer, o estado fica preto no mapa e uma linha
     liga o ponto do estado ao cartão. Celular/tablet: a lista vira sanfona abaixo do mapa, sem a linha.
   O conteúdo dos cartões está escrito direto no nossa-presenca.html (um <li class="np-sede"> por estado). */
(function () {
  var grade = document.querySelector('.np-sedes__grade');
  if (!grade) return;

  var PASSO = 96;     // altura de um item (76) + espaço (20)
  var BASE = 800;     // altura da janela da lista
  var lista = grade.querySelector('.np-lista');
  var trilho = lista.querySelector('.np-lista__trilho');
  var itens = [].slice.call(trilho.querySelectorAll('.np-sede'));
  var mapa = grade.querySelector('.np-mapa');
  var linha = grade.querySelector('.np-linha');
  var traco = linha.querySelector('.np-linha__traco');
  var ponta = linha.querySelector('.np-linha__ponta');
  var largo = window.matchMedia('(min-width: 1101px)');
  var aberto = -1;
  var tAtual = 0;     // posição do trilho durante a animação da roda
  var quadro = 0;
  var ajuste = 0;     // deslocamento extra feito pela roda do mouse (a lista rola sem barra e sem fechar o cartão)

  function indicePorUF(uf) {
    for (var i = 0; i < itens.length; i++) if (itens[i].getAttribute('data-uf') === uf) return i;
    return -1;
  }
  function corpoDe(i) { return itens[i].querySelector('.np-sede__corpo'); }

  function marcarMapa(uf) {
    [].forEach.call(mapa.querySelectorAll('.is-ativo'), function (el) { el.classList.remove('is-ativo'); });
    if (!uf) return;
    [].forEach.call(mapa.querySelectorAll('[data-uf="' + uf + '"]'), function (el) { el.classList.add('is-ativo'); });
  }

  /* ---------- posição da lista e da linha ---------- */
  function posicionar() {
    if (!largo.matches) {                       // sanfona: nada de janela, nem linha
      lista.style.height = '';
      trilho.style.transform = '';
      linha.classList.remove('is-visivel');
      return;
    }
    if (aberto < 0) {
      lista.style.height = BASE + 'px';
      trilho.style.transform = 'translateY(0)';
      linha.classList.remove('is-visivel');
      return;
    }
    var c = calcular();
    ajuste = c.t - c.antes * PASSO;
    tAtual = c.t;
    trilho.style.transform = 'translateY(' + (-c.t) + 'px)';
    lista.style.height = c.alturaLista + 'px';
    desenharLinha(itens[aberto].offsetTop - c.t, c.altura, c.alturaLista);
  }

  // posição do trilho com o cartão aberto + o deslocamento da roda, sem nunca passar do começo nem do fim da lista (nada fica cortado)
  function calcular() {
    var antes = Math.max(0, aberto - 1);        // mostra o item anterior (esmaecido) acima do cartão
    var altura = 96 + corpoDe(aberto).scrollHeight;
    var alturaLista = Math.max(BASE, (aberto - antes) * PASSO + altura);
    var total = itens.length * PASSO + corpoDe(aberto).scrollHeight;   // 7 itens de 76 + 20 de espaço, mais o cartão aberto (96 + texto) e o espaço
    var t = Math.min(Math.max(antes * PASSO + ajuste, 0), Math.max(0, total - alturaLista));
    return { antes: antes, altura: altura, alturaLista: alturaLista, t: t };
  }

  function desenharLinha(topoCartao, altura, alturaLista) {
    var uf = itens[aberto].getAttribute('data-uf');
    var ponto = mapa.querySelector('.np-mapa__ponto[data-uf="' + uf + '"]');
    if (!ponto) { linha.classList.remove('is-visivel'); return; }
    var g = grade.getBoundingClientRect();
    var p = ponto.getBoundingClientRect();
    var l = lista.getBoundingClientRect();
    var px = p.left + p.width / 2 - g.left;
    var py = p.top + p.height / 2 - g.top;
    var cx = l.left - g.left;                                  // borda esquerda do cartão
    var topo = l.top - g.top + topoCartao;
    var minimo = Math.max(topo + 30, l.top - g.top + 12);       // o ponto de ligação fica sempre dentro da parte visível do cartão
    var maximo = Math.min(topo + altura - 30, l.top - g.top + alturaLista - 12);
    if (minimo > maximo) { linha.classList.remove('is-visivel'); return; }
    var alvo = Math.min(Math.max(py, minimo), maximo);
    var d;
    if (Math.abs(alvo - py) < 1) d = 'M' + px.toFixed(1) + ' ' + py.toFixed(1) + 'H' + cx.toFixed(1);
    else {                                                     // ponto fora da altura do cartão: dobra a linha para alcançá-lo
      var xm = Math.max(px + 20, cx - 56);
      d = 'M' + px.toFixed(1) + ' ' + py.toFixed(1) + 'H' + xm.toFixed(1) + 'V' + alvo.toFixed(1) + 'H' + cx.toFixed(1);
    }
    traco.setAttribute('d', d);
    ponta.setAttribute('cx', cx.toFixed(1));
    ponta.setAttribute('cy', alvo.toFixed(1));
    linha.classList.add('is-visivel');
  }

  /* ---------- abrir e fechar ---------- */
  function fecharVisual(i) {
    var it = itens[i], corpo = corpoDe(i);
    it.classList.remove('is-aberta');
    it.querySelector('.np-sede__botao').setAttribute('aria-expanded', 'false');
    it.querySelector('.np-sede__fechar').setAttribute('tabindex', '-1');
    corpo.style.maxHeight = '0px';
    corpo.setAttribute('inert', '');
  }

  function abrir(i, rolar) {
    if (i < 0 || aberto === i) return;
    if (aberto >= 0) fecharVisual(aberto);
    aberto = i;
    ajuste = 0;
    var it = itens[i], corpo = corpoDe(i);
    it.classList.add('is-aberta');
    it.querySelector('.np-sede__botao').setAttribute('aria-expanded', 'true');
    it.querySelector('.np-sede__fechar').setAttribute('tabindex', '0');
    corpo.removeAttribute('inert');
    corpo.style.maxHeight = corpo.scrollHeight + 'px';
    lista.classList.add('tem-aberta');
    marcarMapa(it.getAttribute('data-uf'));
    posicionar();
    if (rolar && !largo.matches) {                              // celular: depois de fechar o anterior, leva o usuário ao cartão
      setTimeout(function () { if (aberto === i) it.scrollIntoView({ behavior: 'smooth', block: 'start' }); }, 600);
    }
  }

  function fechar() {
    if (aberto < 0) return;
    fecharVisual(aberto);
    aberto = -1;
    ajuste = 0;
    lista.classList.remove('tem-aberta');
    marcarMapa(null);
    posicionar();
  }

  function alternar(i, rolar) { if (aberto === i) fechar(); else abrir(i, rolar); }

  /* ---------- eventos ---------- */
  itens.forEach(function (it, i) {
    it.querySelector('.np-sede__botao').addEventListener('click', function () { alternar(i, false); });
    it.querySelector('.np-sede__fechar').addEventListener('click', function () { fechar(); it.querySelector('.np-sede__botao').focus(); });
  });

  [].forEach.call(mapa.querySelectorAll('.np-mapa__estado'), function (el) {
    var uf = el.getAttribute('data-uf');
    el.addEventListener('click', function () { alternar(indicePorUF(uf), true); });
    el.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); alternar(indicePorUF(uf), true); }
    });
  });

  // roda do mouse sobre a lista: rola os demais estados sem fechar o cartão. Nas pontas a página volta a rolar normalmente.
  function animar() {
    var c = calcular();
    var dif = c.t - tAtual;
    if (Math.abs(dif) < 0.4) { tAtual = c.t; quadro = 0; trilho.style.transition = ''; }
    else { tAtual += dif * 0.14; quadro = requestAnimationFrame(animar); }       // chega suave ao destino (ease-out)
    trilho.style.transform = 'translateY(' + (-tAtual) + 'px)';
    desenharLinha(itens[aberto].offsetTop - tAtual, c.altura, c.alturaLista);
  }
  lista.addEventListener('wheel', function (e) {
    if (!largo.matches || aberto < 0) return;
    var antes = calcular().t;
    ajuste += e.deltaMode === 1 ? e.deltaY * 32 : e.deltaY;
    var depois = calcular();
    ajuste = depois.t - depois.antes * PASSO;
    if (depois.t === antes && !quadro) return;                  // já está na ponta: a página rola normalmente
    e.preventDefault();
    trilho.style.transition = 'none';
    if (!quadro) quadro = requestAnimationFrame(animar);
  }, { passive: false });

  // hover ligado: mouse no estado acende o cartão e mouse no cartão acende o estado (só em telas largas, onde o mapa e a lista aparecem lado a lado)
  function acender(uf, ligar) {
    var i = indicePorUF(uf);
    if (i >= 0) itens[i].classList.toggle('is-hover', ligar);
    [].forEach.call(mapa.querySelectorAll('.np-mapa__estado[data-uf="' + uf + '"]'), function (el) { el.classList.toggle('is-hover', ligar); });
  }
  itens.forEach(function (it) {
    var uf = it.getAttribute('data-uf');
    it.addEventListener('mouseenter', function () { if (largo.matches) acender(uf, true); });
    it.addEventListener('mouseleave', function () { acender(uf, false); });
  });
  [].forEach.call(mapa.querySelectorAll('.np-mapa__estado'), function (el) {
    var uf = el.getAttribute('data-uf');
    el.addEventListener('mouseenter', function () { if (largo.matches) acender(uf, true); });
    el.addEventListener('mouseleave', function () { acender(uf, false); });
  });

  document.addEventListener('keydown', function (e) { if (e.key === 'Escape') fechar(); });

  var agendado = null;
  function reajustar() {
    clearTimeout(agendado);
    agendado = setTimeout(function () {
      if (aberto >= 0) corpoDe(aberto).style.maxHeight = corpoDe(aberto).scrollHeight + 'px';   // o texto pode quebrar diferente
      posicionar();
    }, 80);
  }
  window.addEventListener('resize', reajustar);
  if (largo.addEventListener) largo.addEventListener('change', reajustar); else largo.addListener(reajustar);

  // link direto: /nossa-presenca#sede-pr abre o Paraná
  var m = (location.hash || '').match(/^#sede-([a-z]{2})$/i);
  if (m) abrir(indicePorUF(m[1].toUpperCase()), true);
  else posicionar();
})();
