/* Menu lateral do celular (gaveta): abrir, fechar com animação, sanfona de grupos e fechar ao clicar num link.
   Usado pelo cabecalho.js (páginas em HTML puro) e pelo menu-lateral.js (páginas em React).
   Uso: var g = VonderGaveta(elementoGaveta); g.abrir(); g.fechar(); */
window.VonderGaveta = function (gaveta) {
  var fechando = false;

  function abrir() {
    gaveta.classList.add('is-aberta');
  }

  function fechar() {
    if (fechando || !gaveta.classList.contains('is-aberta')) return;
    fechando = true;
    gaveta.classList.add('is-fechando');
    setTimeout(function () {
      gaveta.classList.remove('is-aberta', 'is-fechando');
      gaveta.querySelectorAll('.gaveta__grupo.is-aberto').forEach(function (g) { g.classList.remove('is-aberto'); });
      fechando = false;
    }, 320);
  }

  gaveta.querySelector('.gaveta__fechar').addEventListener('click', fechar);

  // abre um grupo por vez; clicar no aberto fecha
  gaveta.querySelectorAll('.gaveta__grupo-titulo').forEach(function (titulo) {
    titulo.addEventListener('click', function () {
      var grupo = titulo.parentElement;
      var jaAberto = grupo.classList.contains('is-aberto');
      gaveta.querySelectorAll('.gaveta__grupo.is-aberto').forEach(function (g) { g.classList.remove('is-aberto'); });
      if (!jaAberto) grupo.classList.add('is-aberto');
    });
  });

  // links internos: fecha o menu no clique (o React troca de página sem recarregar)
  gaveta.addEventListener('click', function (e) {
    if (e.target.closest('a[href]')) fechar();
  });

  return { abrir: abrir, fechar: fechar };
};
