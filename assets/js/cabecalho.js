/* Cabeçalho: painel grande (mega menu) e menu lateral do celular. A busca fica em busca.js. */
(function () {
  var cabecalho = document.getElementById('cabecalho');
  var mega = document.getElementById('mega');
  var gaveta = document.getElementById('gaveta');
  if (!cabecalho || !mega || !gaveta) return;

  /* ---------- Painel grande ---------- */
  var paineis = mega.querySelectorAll('.mega__painel');
  var gatilhos = cabecalho.querySelectorAll('.menu__item--gatilho');
  var painelAberto = null;

  function abrirPainel(nome) {
    painelAberto = nome;
    paineis.forEach(function (p) { p.classList.toggle('is-ativo', p.dataset.menu === nome); });
    mega.classList.add('is-aberto');
    mega.setAttribute('aria-hidden', 'false');
  }

  function fecharPainel() {
    painelAberto = null;
    mega.classList.remove('is-aberto');
    mega.setAttribute('aria-hidden', 'true');
  }

  gatilhos.forEach(function (item) {
    var nome = item.dataset.menu;
    item.addEventListener('mouseenter', function () { abrirPainel(nome); });
    // no toque (sem hover), "Conteúdo" e "Central de Atendimento" abrem/fecham no clique
    if (nome === 'conteudo' || nome === 'atendimento') {
      item.addEventListener('click', function () {
        if (painelAberto === nome) fecharPainel(); else abrirPainel(nome);
      });
    }
  });

  cabecalho.addEventListener('mouseleave', fecharPainel);
  // itens do cabeçalho que não têm painel fecham o que estiver aberto
  cabecalho.querySelectorAll('.cabecalho__topo a, .menu a, .cabecalho__busca-botao').forEach(function (el) {
    el.addEventListener('mouseenter', fecharPainel);
  });

  /* ---------- Menu lateral (celular) ---------- */
  var menuLateral = VonderGaveta(gaveta); // lógica em gaveta.js (a mesma das páginas em React)
  cabecalho.querySelector('.cabecalho-movel__menu').addEventListener('click', menuLateral.abrir);
})();

/* Rodapé no celular: os grupos de links abrem e fecham ao tocar no título. */
(function () {
  document.querySelectorAll('.rodape__coluna').forEach(function (coluna) {
    var titulo = coluna.querySelector(':scope > .rodape__titulo:first-child');
    var links = coluna.querySelector(':scope > .rodape__links');
    if (!titulo || !links) return;
    titulo.setAttribute('role', 'button');
    titulo.setAttribute('aria-expanded', 'false');
    titulo.tabIndex = 0;
    function alternar() {
      var aberta = coluna.classList.toggle('is-aberta');
      titulo.setAttribute('aria-expanded', String(aberta));
    }
    titulo.addEventListener('click', function () { if (window.innerWidth <= 600) alternar(); });
    titulo.addEventListener('keydown', function (e) {
      if (window.innerWidth <= 600 && (e.key === 'Enter' || e.key === ' ')) { e.preventDefault(); alternar(); }
    });
  });
})();
