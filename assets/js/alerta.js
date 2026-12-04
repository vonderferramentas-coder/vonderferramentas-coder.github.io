/* Alerta "Cuidado com sites e perfis falsos": abre e fecha o texto ao clicar. */
(function () {
  var alerta = document.querySelector('.alerta');
  if (!alerta) return;
  var botao = alerta.querySelector('.alerta__botao');
  var painel = alerta.querySelector('.alerta__painel');

  botao.addEventListener('click', function () {
    var aberta = alerta.classList.toggle('is-aberta');
    botao.setAttribute('aria-expanded', String(aberta));
    painel.setAttribute('aria-hidden', String(!aberta));
  });
})();
