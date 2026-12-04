/* Carrosséis da Home (Swiper): banner principal, categorias, seleção especial, lançamentos e vitrine. */
(function () {
  if (typeof Swiper === 'undefined') return;

  var ligarSetas = VonderUtil.ligarSetas; /* liga as setas (imagens ou botões) a um carrossel */

  /* Efeito "carousel" das categorias (definido em efeito-carrossel.js) */
  var efeitoCarrossel = window.efeitoCarrossel;


  /* ---------- Banner principal ---------- */
  new Swiper('.hero__swiper', {
    loop: true,
    speed: 800,
    autoplay: { delay: 5000, disableOnInteraction: false, pauseOnMouseEnter: true },
    pagination: { el: '.hero__paginacao', clickable: true }
  });

  /* ---------- Categorias ---------- */
  /* Uma bolinha por card (a quantidade vem do HTML) */
  var painelBolinhasCategorias = document.querySelector(".categorias__paginacao");
  var totalCategorias = document.querySelectorAll(".categorias__slide").length;
  painelBolinhasCategorias.innerHTML = new Array(totalCategorias + 1).join("<span></span>");
  var bolinhasCategorias = painelBolinhasCategorias.querySelectorAll("span");
  function marcarBolinhasCategorias(s) {
    bolinhasCategorias.forEach(function (b, i) { b.classList.toggle("is-ativo", i === s.realIndex); });
  }
  var categorias = new Swiper('.categorias__swiper', {
    modules: [efeitoCarrossel],
    effect: 'carousel',
    carouselEffect: { opacityStep: 0.33, scaleStep: 0.2, sideSlides: 2, backGap: 0, passoCelular: 65.8, opacityStepCelular: 0.5 },
    grabCursor: true,
    loop: true,
    observer: true,
    observeParents: true,
    slidesPerView: 'auto',
    spaceBetween: 64,
    breakpoints: { 0: { spaceBetween: 0 }, 601: { spaceBetween: 64 } },
    centeredSlides: true,
    initialSlide: 0,
    on: { slideChange: function (s) { marcarBolinhasCategorias(s); } }
  });
  bolinhasCategorias.forEach(function (b, i) { b.addEventListener("click", function () { categorias.slideToLoop(i); }); });
  marcarBolinhasCategorias(categorias);
  ligarSetas(categorias, document.querySelector('.categorias__seta.is-anterior'), document.querySelector('.categorias__seta.is-proxima'));

  /* ---------- Seleção especial ---------- */
  var selecao = new Swiper('.selecao__swiper', {
    grabCursor: true,
    rewind: true,
    pagination: { el: '.selecao__paginacao', clickable: true },
    slidesPerView: 2.1,
    spaceBetween: 16,
    breakpoints: {
      480: { slidesPerView: 2 },
      640: { slidesPerView: 3 },
      1000: { slidesPerView: 4 },
      1200: { slidesPerView: 5 }
    }
  });
  ligarSetas(selecao, document.querySelector('.selecao__seta.is-anterior'), document.querySelector('.selecao__seta.is-proxima'));

  /* ---------- Lançamentos ---------- */
  /* A lista é repetida 3 vezes; ao chegar nas pontas o carrossel volta para o meio sem animação. */
  var totalLancamentos = document.querySelectorAll(".lancamentos__slide").length / 3; // cards diferentes (a lista vem repetida 3 vezes)
  var lancamentos = new Swiper('.lancamentos__swiper', {
    speed: 600,
    preventInteractionOnTransition: true,
    slidesPerView: 'auto',
    spaceBetween: 16,
    initialSlide: totalLancamentos + 1,
    slidesOffsetBefore: window.innerWidth <= 600 ? Math.max(0, (document.documentElement.clientWidth - 284) / 2) : 112,   // clientWidth: sem a barra de rolagem, para o card ficar no centro da página
    on: {
      slideChangeTransitionEnd: function (s) {
        var destino = s.activeIndex >= 2 * totalLancamentos ? s.activeIndex - totalLancamentos : s.activeIndex < totalLancamentos ? s.activeIndex + totalLancamentos : null;
        if (destino === null) return;
        s.el.classList.add('is-resetting');
        s.slideTo(destino, 0, false);
        void s.el.offsetWidth;
        s.el.classList.remove('is-resetting');
      }
    }
  });
  /* Bolinhas: a lista tem N lançamentos repetidos 3 vezes, então a ativa é o resto da divisão por N */
  var painelBolinhasLancamentos = document.querySelector(".lancamentos__paginacao");
  painelBolinhasLancamentos.innerHTML = new Array(totalLancamentos + 1).join("<span></span>");
  var bolinhasLancamentos = painelBolinhasLancamentos.querySelectorAll("span");
  function marcarBolinha() {
    bolinhasLancamentos.forEach(function (b, i) { b.classList.toggle('is-ativo', i === lancamentos.activeIndex % totalLancamentos); });
  }
  lancamentos.on('slideChange', marcarBolinha);
  marcarBolinha();
  bolinhasLancamentos.forEach(function (b, i) {
    b.addEventListener('click', function () { lancamentos.slideTo(totalLancamentos + i); });
  });

  var setasLancamentos = document.querySelectorAll('.lancamentos__seta');
  ligarSetas(lancamentos, setasLancamentos[0], setasLancamentos[1]);

  /* ---------- Vitrine ---------- */
  // Só há 3 banners. Com slidesPerView 'auto' o loop do Swiper precisa de mais slides do que cabem na tela;
  // por isso o index.html repete os 3 banners (cópias com aria-hidden). O ciclo continua sendo de 3 cards.
  var vitrine = new Swiper('.vitrine__swiper', {
    loop: true,
    centeredSlides: true,
    slidesPerView: 1.4,
    spaceBetween: 30,
    breakpoints: { 0: { slidesPerView: 'auto', spaceBetween: 16 }, 601: { slidesPerView: 'auto', spaceBetween: 30 } },   // desktop: card de 1000 × 400 (ver 09-vitrine.css); celular: caixas de 284 px (ver 99-mobile.css)
    autoplay: { delay: 3500, disableOnInteraction: false, pauseOnMouseEnter: true }   // mouse em cima = usuário lendo: pausa; ao sair (ou avançar manualmente) o avanço automático continua
  });

  /* Vitrine no celular (sem hover): em cada banner mostra a imagem 1, troca sozinha para a 2 (classe is-alt)
     e só depois avança para o próximo banner; repete o ciclo. No desktop continua o autoplay normal + hover. */
  var celularVitrine = window.matchMedia('(max-width: 600px)');
  var TEMPO_IMAGEM_1 = 2200, TEMPO_IMAGEM_2 = 2200, tempoVitrine = null;

  function limparVitrine(manterAtivo) {
    var ativo = vitrine.slides[vitrine.activeIndex];
    vitrine.slides.forEach(function (sl) {
      if (manterAtivo && sl === ativo) return;
      var card = sl.querySelector('.vitrine__card');
      if (card) card.classList.remove('is-alt');
    });
  }

  function cicloVitrine() {
    clearTimeout(tempoVitrine);
    if (!celularVitrine.matches) return;
    tempoVitrine = setTimeout(function () {
      var card = vitrine.slides[vitrine.activeIndex].querySelector('.vitrine__card');
      if (card) card.classList.add('is-alt');
      tempoVitrine = setTimeout(function () { vitrine.slideNext(700); }, TEMPO_IMAGEM_2);
    }, TEMPO_IMAGEM_1);
  }

  function ajustarVitrine() {
    clearTimeout(tempoVitrine);
    if (celularVitrine.matches) {
      vitrine.autoplay.stop();
      limparVitrine(false);
      cicloVitrine();
    } else {
      limparVitrine(false);
      vitrine.autoplay.start();
    }
  }

  vitrine.on('slideChange', cicloVitrine);                                  // qualquer mudança de banner (do ciclo ou do toque) reinicia o ciclo
  vitrine.on('slideChangeTransitionEnd', function () { limparVitrine(true); }); // o banner que saiu volta à imagem 1 sem aparecer
  if (celularVitrine.addEventListener) celularVitrine.addEventListener('change', ajustarVitrine);
  ajustarVitrine();
})();
