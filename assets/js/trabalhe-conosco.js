/* Trabalhe conosco: carrossel (efeito "Quem apoia a VONDER"), abas e sanfonas do formulário. */
(function () {
  /* ---------- Faixa de fotos (igual à Vitrine VONDER da Home) ---------- */
  var faixa = document.querySelector('.trab-faixa');
  if (faixa && typeof Swiper !== 'undefined') {
    // só há 3 fotos: o loop com slidesPerView "auto" precisa de mais slides do que cabem na tela, então repete a lista
    var lista = faixa.querySelector('.swiper-wrapper');
    Array.prototype.slice.call(lista.children).forEach(function (slide) {
      var copia = slide.cloneNode(true);
      copia.setAttribute('aria-hidden', 'true');
      copia.querySelector('img').alt = '';
      lista.appendChild(copia);
    });
    var semMovimento = window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    new Swiper(faixa, {
      loop: true,
      centeredSlides: true,
      slidesPerView: 'auto',
      spaceBetween: 16,
      breakpoints: { 601: { spaceBetween: 30 } },
      autoplay: semMovimento ? false : { delay: 3500, disableOnInteraction: false, pauseOnMouseEnter: true }
    });
  }

  /* ---------- Carrossel ---------- */
  var el = document.querySelector('.trab-carrossel__swiper');
  if (el && typeof Swiper !== 'undefined') {
    // o carrossel em loop precisa de mais slides do que os 3 do HTML: repete a lista
    var lista = el.querySelector('.swiper-wrapper');
    Array.prototype.slice.call(lista.children).forEach(function (slide) { lista.appendChild(slide.cloneNode(true)); });
    new Swiper(el, {
      modules: [window.efeitoCarrossel],
      effect: 'carousel',
      carouselEffect: { opacityStep: 0.33, scaleStep: 0.2, sideSlides: 2, backGap: 50 },
      grabCursor: true,
      loop: true,
      observer: true,
      observeParents: true,
      slidesPerView: 'auto',
      spaceBetween: 64,
      centeredSlides: true,
      slideToClickedSlide: true
    });
  }

  /* ---------- Abas (Colaborador / Representante / Revendedor) ---------- */
  var abas = document.querySelectorAll('.trab-aba');
  abas.forEach(function (aba) {
    aba.addEventListener('click', function () {
      abas.forEach(function (o) {
        var ativa = o === aba;
        o.classList.toggle('is-ativa', ativa);
        o.setAttribute('aria-selected', ativa ? 'true' : 'false');
        document.getElementById('painel-' + o.getAttribute('data-aba')).hidden = !ativa;
      });
    });
  });

  /* ---------- Sanfonas do formulário ---------- */
  document.querySelectorAll('.trab-sanfona').forEach(function (sanfona) {
    var botao = sanfona.querySelector('.trab-sanfona__cabecalho');
    botao.addEventListener('click', function () {
      var abrir = !sanfona.classList.contains('is-aberta');
      sanfona.classList.toggle('is-aberta', abrir);
      botao.setAttribute('aria-expanded', abrir ? 'true' : 'false');
    });
  });
})();
