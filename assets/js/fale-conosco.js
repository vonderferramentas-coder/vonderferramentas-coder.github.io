/* Fale conosco: marca/desmarca o "Não sou um robô" e impede o envio (o formulário ainda não está ligado a um destino). */
(function () {
  var caixa = document.querySelector('.fale__captcha-caixa');
  if (caixa) {
    caixa.addEventListener('click', function () {
      caixa.setAttribute('aria-pressed', caixa.getAttribute('aria-pressed') === 'true' ? 'false' : 'true');
    });
  }
  var form = document.querySelector('.fale__form');
  if (form) form.addEventListener('submit', function (e) { e.preventDefault(); });
})();
