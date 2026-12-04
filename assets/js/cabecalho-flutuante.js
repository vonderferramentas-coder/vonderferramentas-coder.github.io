/* Cabeçalho inteligente (desktop e celular).
   Ao rolar para baixo o cabeçalho sai da tela; ao rolar para cima ele volta deslizando de cima para baixo.
   No topo da página fica sempre visível. Nas páginas em HTML quem rola é a janela; nas em React é o #root:
   por isso escutamos o evento de rolagem em fase de captura e lemos a posição de quem rolou. */
(function () {
  var LIMITE = 6;          // px de rolagem para considerar mudança de direção
  var OCULTA_DEPOIS = 80;  // só esconde depois de rolar essa distância
  var cab = null, reserva = null, ativo = false, ultimo = 0, agendado = null;

  function achar() {
    if (cab && cab.isConnected) return cab;
    if (ativo) desativar();           // o React trocou o cabeçalho: zera o estado
    cab = document.querySelector('header.cabecalho, body header');
    return cab;
  }

  function ativar() {
    if (ativo || !cab) return;
    reserva = document.createElement('div');
    reserva.className = 'cabecalho-reserva';
    reserva.setAttribute('aria-hidden', 'true');
    reserva.style.height = cab.offsetHeight + 'px';
    cab.parentNode.insertBefore(reserva, cab);
    cab.classList.add('cab-inteligente');
    ativo = true;
  }

  function desativar() {
    if (cab) cab.classList.remove('cab-inteligente', 'cab-escondido', 'cab-sombra');
    if (cab) cab.style.right = '';
    if (reserva && reserva.parentNode) reserva.parentNode.removeChild(reserva);
    reserva = null; ativo = false;
  }

  function sincronizar() {
    if (!achar()) return;
    ativar();
    if (reserva) reserva.style.height = cab.offsetHeight + 'px';
    // páginas em React: a barra de rolagem é do #root; o cabeçalho fixo não pode cobrir essa faixa
    var raiz = document.getElementById('root');
    cab.style.right = (raiz ? Math.max(0, raiz.offsetWidth - raiz.clientWidth) : 0) + 'px';
  }

  function aoRolar(e) {
    var alvo = e.target, y;
    if (alvo === document || alvo === document.documentElement || alvo === document.body) y = window.pageYOffset || document.documentElement.scrollTop || 0;
    else if (alvo && alvo.id === 'root') y = alvo.scrollTop;
    else return;                       // carrosséis, menus e outras áreas com rolagem própria: ignora
    if (!ativo) return;
    cab.classList.toggle('cab-sombra', y > 2);
    if (y <= 2) { cab.classList.remove('cab-escondido'); ultimo = y; return; }
    var dy = y - ultimo;
    if (Math.abs(dy) < LIMITE) return;
    if (dy > 0 && y > OCULTA_DEPOIS) cab.classList.add('cab-escondido');
    else if (dy < 0) cab.classList.remove('cab-escondido');
    ultimo = y;
  }

  function agendar() {
    if (agendado) return;
    agendado = setTimeout(function () { agendado = null; sincronizar(); }, 150);
  }

  document.addEventListener('scroll', aoRolar, { capture: true, passive: true });
  window.addEventListener('resize', agendar);
  window.addEventListener('load', sincronizar);
  function iniciar() {
    sincronizar();
    // páginas em React montam o cabeçalho depois: observa até ele existir (e se for trocado)
    var t0 = Date.now();
    // nos 10 primeiros segundos reajusta (o conteúdo do React ainda está chegando e muda o tamanho da barra de rolagem)
    new MutationObserver(function () {
      var precisa = !cab || !cab.isConnected || !ativo || Date.now() - t0 < 10000;
      if (precisa) agendar();
    }).observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) iniciar(); else document.addEventListener('DOMContentLoaded', iniciar);
})();
