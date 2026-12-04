/* Blog: o card clicado cresce e os outros ficam em preto e branco; setas passam de card em card.
   No celular os cards viram uma faixa rolável (um por vez, com o próximo aparecendo ao lado) e há bolinhas. */
(function () {
  var viewport = document.querySelector('.blog__viewport');
  if (!viewport) return;
  var cards = Array.prototype.slice.call(viewport.querySelectorAll('.blog__card'));
  var painelBolinhas = document.querySelector(".blog__paginacao");
  if (painelBolinhas) painelBolinhas.innerHTML = new Array(cards.length + 1).join("<span></span>");
  var bolinhas = Array.prototype.slice.call(document.querySelectorAll(".blog__paginacao span"));
  var anterior = document.querySelector('.blog__seta.is-anterior');
  var proxima = document.querySelector('.blog__seta.is-proxima');
  var ativo = null;
  var rolandoPorCodigo = false;

  function ehCelular() { return window.innerWidth <= 600; }

  /* Distância (em px) entre dois cards vizinhos na faixa */
  function passo() {
    return cards.length > 1 ? cards[1].getBoundingClientRect().left - cards[0].getBoundingClientRect().left : viewport.clientWidth;
  }

  function marcarBolinha(indice) {
    bolinhas.forEach(function (b, i) { b.classList.toggle('is-ativo', i === indice); });
  }

  function mostrar(indice) {
    ativo = indice;
    viewport.classList.toggle('tem-ativo', ativo !== null);
    cards.forEach(function (card, i) { card.classList.toggle('is-ativo', i === ativo); });
    marcarBolinha(ativo === null ? 0 : ativo);

    if (ativo !== null && ehCelular()) {
      rolandoPorCodigo = true;
      viewport.scrollTo({ left: passo() * ativo, behavior: 'smooth' });
      setTimeout(function () { rolandoPorCodigo = false; }, 600);
    }
  }

  cards.forEach(function (card, i) {
    card.addEventListener('click', function () { mostrar(ativo === i ? null : i); });
  });

  function ir(passoCard) {
    var base = ativo === null ? (passoCard > 0 ? -1 : 0) : ativo;
    mostrar((base + passoCard + cards.length) % cards.length);
  }
  if (anterior) anterior.addEventListener('click', function () { ir(-1); });
  if (proxima) proxima.addEventListener('click', function () { ir(1); });
  bolinhas.forEach(function (b, i) { b.addEventListener('click', function () { mostrar(i); }); });

  viewport.addEventListener('scroll', function () {
    if (rolandoPorCodigo || !ehCelular()) return;
    var indice = Math.round(viewport.scrollLeft / passo());
    if (indice !== ativo) mostrar(indice);
  });

  marcarBolinha(0);
})();
