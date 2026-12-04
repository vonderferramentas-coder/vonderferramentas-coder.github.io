/* Celular: nos carrosséis de rolagem (Blog e Redes sociais) o card em foco é o que está encaixado na margem esquerda;
   os outros ficam mais claros (a regra de opacidade está em css/secoes/99-mobile.css). */
(function () {
  var LISTAS = [
    { caixa: '.blog__viewport', card: '.blog__card' },
    { caixa: '.redes__posts', card: '.redes__post' }
  ];

  function marcar(caixa, seletorCard) {
    var cards = caixa.querySelectorAll(seletorCard);
    if (!cards.length) return;
    var base = caixa.getBoundingClientRect().left;
    var margem = parseFloat(getComputedStyle(caixa).scrollPaddingLeft) || 0;
    var melhor = null, menor = Infinity;
    cards.forEach(function (c) {
      var d = Math.abs(c.getBoundingClientRect().left - base - margem);
      if (d < menor) { menor = d; melhor = c; }
    });
    cards.forEach(function (c) { c.classList.toggle('is-foco', c === melhor); });
  }

  /* Tocar num card que não está em foco só traz ele para o lugar; o link/vídeo abre no toque seguinte (só no celular) */
  var celular = function () { return window.matchMedia('(max-width: 600px)').matches; };

  /* Liga um carrossel de rolagem (Blog, Redes sociais). Pode ser chamado de novo para um módulo inserido depois
     (ex.: redes-modulo.js); cada caixa é ligada uma única vez. */
  function ligarLista(l) {
    var caixa = document.querySelector(l.caixa);
    if (!caixa || caixa._focoLigado) return;
    caixa._focoLigado = true;
    var espera = null;
    function agendar() {
      if (espera) return;
      espera = requestAnimationFrame(function () { espera = null; marcar(caixa, l.card); });
    }
    caixa.addEventListener('scroll', agendar, { passive: true });
    window.addEventListener('resize', agendar);
    new MutationObserver(agendar).observe(caixa, { childList: true }); // os posts das redes chegam depois
    agendar();
    caixa.addEventListener('click', function (e) {
      if (!celular()) return;
      var card = e.target.closest(l.card);
      if (!card || card.classList.contains('is-foco')) return;
      e.preventDefault();
      e.stopPropagation();
      var margem = parseFloat(getComputedStyle(caixa).scrollPaddingLeft) || 0;
      var alvo = card.getBoundingClientRect().left - caixa.getBoundingClientRect().left + caixa.scrollLeft - margem;
      caixa.scrollTo({ left: alvo, behavior: 'smooth' });
    }, true);
  }
  LISTAS.forEach(ligarLista);
  window.VonderFocoLigar = function (caixa, card) { ligarLista({ caixa: caixa, card: card }); };

  // Lançamentos (Swiper): o slide ativo é o do centro
  var lanc = document.querySelector('.lancamentos__swiper');
  if (lanc) {
    lanc.addEventListener('click', function (e) {
      if (!celular() || !lanc.swiper) return;
      var slide = e.target.closest('.swiper-slide');
      if (!slide || slide.classList.contains('swiper-slide-active')) return;
      e.preventDefault();
      e.stopPropagation();
      lanc.swiper.slideTo(Array.prototype.indexOf.call(slide.parentElement.children, slide));
    }, true);
  }
})();
