/* Popup "Acesso clientes".
   Todo item do site escrito "Acesso clientes" (barra do topo, menu do celular, rodapé, página de garantia) abre este popup.
   Funciona nas páginas em HTML puro e nas feitas em React: acha os itens pelo texto e reage às mudanças da página. */
(function () {
  var LINK_B2B = 'https://b2b.vonder.com.br/';
  var LINK_BOLETO = 'https://app.ovd.com.br/clickclientes/login.xhtml';
  var TEXTO = 'acesso clientes';

  var raiz = null, ultimoFoco = null, aberto = false;

  function limpar(t) { return String(t || '').replace(/\s+/g, ' ').trim().toLowerCase(); }

  /* ---------- marcar os itens "Acesso clientes" ---------- */
  function marcar() {
    var walker = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT, null);
    var no;
    while ((no = walker.nextNode())) {
      if (limpar(no.nodeValue) !== TEXTO) continue;
      var alvo = no.parentElement;
      // sobe enquanto o pai tiver só esse texto (o botão inteiro, não só a palavra)
      for (var i = 0; i < 4 && alvo.parentElement && alvo.parentElement !== document.body && limpar(alvo.parentElement.textContent) === TEXTO; i++) {
        alvo = alvo.parentElement;
      }
      if (alvo.closest('.acesso')) continue;
      preparar(alvo);
    }
    document.querySelectorAll('a[href="/acesso-clientes"]').forEach(preparar);
  }

  function preparar(el) {
    if (el.hasAttribute('data-acesso-clientes')) return;
    el.setAttribute('data-acesso-clientes', '');
    el.removeAttribute('aria-disabled');
    el.classList.remove('is-desativado');
    if (!/^(A|BUTTON)$/.test(el.tagName)) {
      el.setAttribute('role', 'button');
      el.tabIndex = 0;
    }
    el.setAttribute('aria-haspopup', 'dialog');
  }

  var agendado = null;
  function agendar() {
    if (agendado) return;
    agendado = setTimeout(function () { agendado = null; marcar(); }, 200);
  }

  /* ---------- popup ---------- */
  function criar() {
    raiz = document.createElement('div');
    raiz.className = 'acesso';
    raiz.hidden = true;
    raiz.innerHTML =
      '<div class="acesso__caixa" role="dialog" aria-modal="true" aria-labelledby="acesso-titulo">' +
        '<button type="button" class="acesso__fechar" aria-label="Fechar">' +
          '<svg viewBox="0 0 24 24" width="24" height="24" fill="none" stroke="currentColor" stroke-width="2.4" stroke-linecap="round" aria-hidden="true"><line x1="5" y1="5" x2="19" y2="19"/><line x1="19" y1="5" x2="5" y2="19"/></svg>' +
        '</button>' +
        '<h2 class="acesso__titulo" id="acesso-titulo">Bem-vindo!</h2>' +
        '<p class="acesso__subtitulo">Faça seu login e acesse nossa área restrita a clientes!</p>' +
        '<div class="acesso__opcoes">' +
          '<div class="acesso__opcao">' +
            '<img class="acesso__imagem" alt="" src="/assets/external/acesso-compre.png">' +
            '<p class="acesso__texto">Pesquisa de preços, comparativos entre produtos e emissão de pedidos.</p>' +
            '<a class="acesso__botao" href="' + LINK_B2B + '" target="_blank" rel="noopener noreferrer">Compre aqui</a>' +
          '</div>' +
          '<div class="acesso__divisor" aria-hidden="true"></div>' +
          '<div class="acesso__opcao">' +
            '<img class="acesso__imagem" alt="" src="/assets/external/acesso-boleto.svg">' +
            '<p class="acesso__texto">2ª via e realização de pagamentos por cartão de crédito.</p>' +
            '<a class="acesso__botao" href="' + LINK_BOLETO + '" target="_blank" rel="noopener noreferrer">Boleto</a>' +
          '</div>' +
        '</div>' +
      '</div>';
    document.body.appendChild(raiz);
    raiz.addEventListener('mousedown', function (e) { if (e.target === raiz) fechar(); });
    raiz.querySelector('.acesso__fechar').addEventListener('click', fechar);
  }

  function abrir(origem) {
    if (aberto) return;
    if (!raiz) criar();
    aberto = true;
    ultimoFoco = origem || document.activeElement;
    raiz.hidden = false;
    document.documentElement.classList.add('acesso-aberto');
    void raiz.offsetWidth; // registra o estado inicial antes da animação
    raiz.classList.add('is-aberto');
    setTimeout(function () { var b = raiz.querySelector('.acesso__fechar'); if (b) b.focus(); }, 60);
  }

  function fechar() {
    if (!aberto) return;
    aberto = false;
    raiz.classList.remove('is-aberto');
    document.documentElement.classList.remove('acesso-aberto');
    setTimeout(function () { if (!aberto) raiz.hidden = true; }, 300);
    if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus({ preventScroll: true });
  }

  /* ---------- eventos ---------- */
  document.addEventListener('click', function (e) {
    var el = e.target.closest && e.target.closest('[data-acesso-clientes]');
    if (!el) return;
    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    abrir(el);
  }, true);

  document.addEventListener('keydown', function (e) {
    if (aberto) {
      if (e.key === 'Escape') { e.preventDefault(); fechar(); return; }
      if (e.key === 'Tab') { // mantém o foco dentro do popup
        var itens = raiz.querySelectorAll('button, a[href]');
        var primeiro = itens[0], ultimo = itens[itens.length - 1];
        if (e.shiftKey && document.activeElement === primeiro) { e.preventDefault(); ultimo.focus(); }
        else if (!e.shiftKey && document.activeElement === ultimo) { e.preventDefault(); primeiro.focus(); }
      }
      return;
    }
    if ((e.key === 'Enter' || e.key === ' ') && e.target.closest) {
      var el = e.target.closest('[data-acesso-clientes][role="button"]');
      if (el) { e.preventDefault(); abrir(el); }
    }
  });

  function iniciar() {
    marcar();
    new MutationObserver(agendar).observe(document.body, { childList: true, subtree: true });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
