/* Blog (lista): o card clicado cresce e os outros ficam em preto e branco; as setas passam de card em card.
   No celular os cards viram uma faixa que rola (um por vez). Também liga o carrossel "Quem apoia a VONDER". */
(function () {
  function ehCelular() { return window.innerWidth <= 600; }

  document.querySelectorAll('.blg-trilho').forEach(function (trilho) {
    var viewport = trilho.querySelector('.blg-trilho__viewport');
    var cards = Array.prototype.slice.call(viewport.querySelectorAll('.blg-card'));
    var ativo = null, rolandoPorCodigo = false;

    function mostrar(indice) {
      ativo = indice;
      trilho.classList.toggle('tem-ativo', ativo !== null);
      cards.forEach(function (c, i) { c.classList.toggle('is-ativo', i === ativo); });
      if (ativo !== null && ehCelular()) {
        rolandoPorCodigo = true;
        viewport.scrollTo({ left: viewport.clientWidth * ativo, behavior: 'smooth' });
        setTimeout(function () { rolandoPorCodigo = false; }, 600);
      }
    }
    function ir(passo) {
      var base = ativo === null ? (passo > 0 ? -1 : 0) : ativo;
      mostrar((base + passo + cards.length) % cards.length);
    }
    cards.forEach(function (card, i) {
      card.addEventListener('click', function () { mostrar(ativo === i ? null : i); });
      var link = card.querySelector('.blg-card__link');
      if (link) link.addEventListener('click', function (e) { e.stopPropagation(); });
    });
    trilho.querySelector('.blg-seta--esq').addEventListener('click', function () { ir(-1); });
    trilho.querySelector('.blg-seta--dir').addEventListener('click', function () { ir(1); });
    viewport.addEventListener('scroll', function () {
      if (rolandoPorCodigo || !ehCelular()) return;
      var indice = Math.round(viewport.scrollLeft / viewport.clientWidth);
      if (indice !== ativo) mostrar(indice);
    });
  });

  /* Quem apoia a VONDER (mesmo efeito dos demais carrosséis em leque) */
  var apoio = document.querySelector('.blg-apoio__swiper');
  if (apoio && typeof Swiper !== 'undefined') {
    new Swiper(apoio, {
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
})();
