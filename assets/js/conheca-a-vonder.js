/* Conheça a VONDER: linha do tempo com painel por ano, vitrine e prêmios (Swiper). */
(function () {
  if (typeof Swiper === 'undefined') return;
  var semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- Vitrine (igual à da Home) ---------- */
  var vit = document.querySelector('.con-vitrine__swiper');
  if (vit) {
    var vitrine = new Swiper(vit, {
      loop: true,
      centeredSlides: true,
      slidesPerView: 'auto',
      spaceBetween: 16,
      breakpoints: { 601: { spaceBetween: 30 } },
      speed: 600,
      autoplay: semMovimento ? false : { delay: 5000, disableOnInteraction: false, pauseOnMouseEnter: true }
    });
    var vEsq = document.querySelector('.con-vitrine__seta--esq'), vDir = document.querySelector('.con-vitrine__seta--dir');
    if (vEsq) vEsq.addEventListener('click', function () { vitrine.slidePrev(); });
    if (vDir) vDir.addEventListener('click', function () { vitrine.slideNext(); });
  }

  /* ---------- Prêmios (mesmo módulo dos Lançamentos da Home) ---------- */
  var pre = document.querySelector('.con-premios__swiper');
  if (pre) {
    // a lista vem repetida 3 vezes; ao chegar nas pontas volta para o meio sem animação
    var total = pre.querySelectorAll('.swiper-slide').length / 3;
    var premios = new Swiper(pre, {
      speed: 600,
      preventInteractionOnTransition: true,
      slidesPerView: 'auto',
      spaceBetween: 16,
      initialSlide: total + 1,
      slidesOffsetBefore: window.innerWidth <= 600 ? Math.max(0, (document.documentElement.clientWidth - 284) / 2) : 112,
      on: {
        slideChangeTransitionEnd: function (s) {
          var destino = s.activeIndex >= 2 * total ? s.activeIndex - total : s.activeIndex < total ? s.activeIndex + total : null;
          if (destino === null) return;
          s.el.classList.add('is-resetting');
          s.slideTo(destino, 0, false);
          void s.el.offsetWidth;
          s.el.classList.remove('is-resetting');
        }
      }
    });
    document.querySelector('.con-premios__seta--esq').addEventListener('click', function () { premios.slidePrev(); });
    document.querySelector('.con-premios__seta--dir').addEventListener('click', function () { premios.slideNext(); });
  }

  /* ---------- Linha do tempo ---------- */
  var secao = document.querySelector('.con-hist');
  if (!secao) return;
  var dados = JSON.parse(document.getElementById('con-hist-dados').textContent);
  var painel = secao.querySelector('.con-hist__painel');
  var ponta = painel.querySelector('.con-hist__ponta');
  var tempoSwiper = new Swiper(secao.querySelector('.con-hist__swiper'), {
    grabCursor: true,
    slidesPerView: 'auto',
    spaceBetween: 76,
    on: { setTranslate: posicionarPonta, transitionEnd: posicionarPonta }
  });
  secao.querySelector('.con-hist__seta--esq').addEventListener('click', function () { tempoSwiper.slidePrev(); });
  secao.querySelector('.con-hist__seta--dir').addEventListener('click', function () { tempoSwiper.slideNext(); });

  var selecionado = null, fotos = null;

  function posicionarPonta() {
    if (selecionado === null || painel.hidden) return;
    var card = secao.querySelector('.con-hist__ano[data-ano="' + selecionado + '"]');
    if (!card) return;
    var a = card.getBoundingClientRect(), b = painel.getBoundingClientRect();
    var x = a.left + 75 - b.left;                       // 75 = metade do cartão de 150px
    ponta.style.left = Math.min(Math.max(x, 40), b.width - 40) + 'px';
    ponta.style.opacity = (x < 0 || x > b.width) ? 0 : 1;
  }

  function montarFotos(item) {
    var wrapper = painel.querySelector('.con-fotos__swiper .swiper-wrapper');
    if (fotos) { fotos.destroy(true, true); fotos = null; }
    wrapper.innerHTML = '';
    var lista = item.fotos.slice();
    while (lista.length < 6) lista = lista.concat(item.fotos);   // o loop precisa de mais slides do que cabem
    lista.forEach(function (src) {
      var slide = document.createElement('div');
      slide.className = 'swiper-slide';
      var cartao = document.createElement('div');
      cartao.className = 'con-fotos__cartao swiper-carousel-animate-opacity';
      var img = document.createElement('img');
      img.alt = item.year; img.src = src;
      if (item.ph) img.className = 'is-ph';
      cartao.appendChild(img); slide.appendChild(cartao); wrapper.appendChild(slide);
    });
    fotos = new Swiper(painel.querySelector('.con-fotos__swiper'), {
      modules: [window.efeitoCarrossel],
      effect: 'carousel',
      carouselEffect: { opacityStep: 0.33, scaleStep: 0.2, sideSlides: 2, backGap: 50 },
      grabCursor: true,
      loop: true,
      observer: true,
      observeParents: true,
      slidesPerView: 'auto',
      spaceBetween: -73,
      centeredSlides: true,
      slideToClickedSlide: true,
      autoplay: semMovimento ? false : { delay: 5000, disableOnInteraction: false, pauseOnMouseEnter: true }
    });
  }

  function escolher(ano) {
    var cards = secao.querySelectorAll('.con-hist__ano');
    if (selecionado === ano) {                           // clicar de novo fecha
      selecionado = null;
      painel.hidden = true;
      secao.classList.remove('tem-selecao');
      cards.forEach(function (c) { c.classList.remove('is-ativo'); c.setAttribute('aria-expanded', 'false'); });
      if (fotos) { fotos.destroy(true, true); fotos = null; }
      return;
    }
    selecionado = ano;
    var idx = dados.findIndex(function (d) { return d.year === ano; });
    var item = dados[idx];
    secao.classList.add('tem-selecao');
    cards.forEach(function (c) {
      var ativo = c.getAttribute('data-ano') === ano;
      c.classList.toggle('is-ativo', ativo);
      c.setAttribute('aria-expanded', ativo ? 'true' : 'false');
    });
    painel.classList.toggle('is-par', idx % 2 !== 0);   // anos de índice par: foto à direita (igual à versão anterior)
    painel.querySelector('.con-hist__detalhe-ano').textContent = item.year;
    painel.querySelector('.con-hist__detalhe-texto').innerHTML = item.long;
    painel.hidden = false;
    // reinicia a animação de abertura
    painel.style.animation = 'none'; void painel.offsetWidth; painel.style.animation = '';
    montarFotos(item);
    posicionarPonta();
  }

  secao.querySelectorAll('.con-hist__ano').forEach(function (card) {
    card.addEventListener('click', function () { escolher(card.getAttribute('data-ano')); });
    card.addEventListener('keydown', function (e) {
      if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); escolher(card.getAttribute('data-ano')); }
    });
  });
  window.addEventListener('resize', posicionarPonta);

  painel.querySelector('.con-hist__fseta--esq').addEventListener('click', function () { if (fotos) fotos.slidePrev(); });
  painel.querySelector('.con-hist__fseta--dir').addEventListener('click', function () { if (fotos) fotos.slideNext(); });
})();
