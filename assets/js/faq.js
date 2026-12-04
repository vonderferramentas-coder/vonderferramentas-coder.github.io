/* FAQ: abre uma pergunta por vez (clique na pergunta). O CSS faz a animação. */
(function () {
  var itens = document.querySelectorAll(".faq__item");
  itens.forEach(function (item) {
    var botao = item.querySelector(".faq__pergunta");
    botao.addEventListener("click", function () {
      var abrir = !item.classList.contains("is-aberto");
      itens.forEach(function (o) {
        o.classList.remove("is-aberto");
        o.querySelector(".faq__pergunta").setAttribute("aria-expanded", "false");
      });
      if (abrir) {
        item.classList.add("is-aberto");
        botao.setAttribute("aria-expanded", "true");
      }
    });
  });
})();
