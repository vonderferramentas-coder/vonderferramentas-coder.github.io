/* Remove a tela de abertura depois de 2 s (a animação de saída termina em ~2 s).
   Só aparece na primeira visita da sessão do navegador: nas seguintes ela é removida na hora
   (o <head> do index.html já a esconde com a classe html.splash-visto, para não piscar). */
(function () {
  var splash = document.getElementById('splash');
  if (!splash) return;
  try {
    if (sessionStorage.getItem('vonder-splash')) { splash.remove(); return; }
    sessionStorage.setItem('vonder-splash', '1');
  } catch (e) { /* sem sessionStorage: a abertura aparece sempre, como antes */ }
  setTimeout(function () { splash.remove(); }, 2000);
})();
