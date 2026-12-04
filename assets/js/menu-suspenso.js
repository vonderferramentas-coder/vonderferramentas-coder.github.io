/* Menu suspenso que abre sob um botão da barra do topo (usado por Idioma e Acessibilidade).
   Cuida de: posição (colado na barra preta, ou acima/abaixo do botão no menu lateral), setas e Tab no teclado,
   Esc, clique fora, fechar ao rolar/redimensionar e aria-expanded do botão.
   Uso: var m = VonderMenuSuspenso({ classe, opcao, gatilho, larguraPadrao, alturaPadrao, criar, aoAbrir, foco });
     classe  – classe base do menu (ganha os modificadores --acima e --barra e o estado is-aberto)
     opcao   – seletor dos itens navegáveis por teclado
     gatilho – seletor dos botões que abrem o menu
     criar() – monta o menu (já dentro do body, com os cliques dos itens) e o devolve; é chamada na 1ª abertura
     aoAbrir(menu) – opcional: atualiza o estado dos itens antes de mostrar
     foco(menu)    – elemento que recebe o foco ao abrir
   Devolve { fechar(devolverFoco) }. */
window.VonderMenuSuspenso = function (cfg) {
  var menu = null, gatilhoAtivo = null, ultimoFoco = null;

  // barra preta do topo que contém o botão (o menu fica colado na borda de baixo dela)
  function barraDe(gatilho) {
    for (var p = gatilho.parentElement, n = 0; p && n < 4; p = p.parentElement, n++) {
      var c = getComputedStyle(p).backgroundColor, h = p.getBoundingClientRect().height;
      if (c && c !== 'rgba(0, 0, 0, 0)' && c !== 'transparent' && h <= 90) return p;
    }
    return null;
  }

  function aberto() { return !!menu && menu.classList.contains('is-aberto'); }

  function criarMenu() {
    menu = cfg.criar();
    menu.addEventListener('keydown', function (e) {
      var ops = [].slice.call(menu.querySelectorAll(cfg.opcao));
      var i = ops.indexOf(document.activeElement);
      if (e.key === 'ArrowDown') { e.preventDefault(); ops[(i + 1) % ops.length].focus(); }
      else if (e.key === 'ArrowUp') { e.preventDefault(); ops[(i - 1 + ops.length) % ops.length].focus(); }
      else if (e.key === 'Tab') fechar(false);
    });
  }

  function abrir(gatilho) {
    if (!menu) criarMenu();
    gatilhoAtivo = gatilho;
    ultimoFoco = gatilho;
    if (cfg.aoAbrir) cfg.aoAbrir(menu);
    var r = gatilho.getBoundingClientRect();
    var noMenuLateral = !!gatilho.closest('.gaveta');
    var barra = noMenuLateral ? null : barraDe(gatilho);
    menu.style.left = 'auto'; menu.style.right = 'auto';
    var largura = menu.offsetWidth || cfg.larguraPadrao, altura = menu.offsetHeight || cfg.alturaPadrao;
    var topo = barra ? Math.round(barra.getBoundingClientRect().bottom) - 1 : Math.round(r.bottom + 10);
    var acima = topo + altura > window.innerHeight && r.top - 10 - altura > 0;
    menu.classList.toggle(cfg.classe + '--acima', acima);
    menu.classList.toggle(cfg.classe + '--barra', !!barra && !acima);
    menu.style.top = Math.round(acima ? r.top - 10 - altura : topo) + 'px';
    // centralizado sob o botão
    var esq = r.left + r.width / 2 - largura / 2;
    menu.style.left = Math.max(8, Math.min(esq, window.innerWidth - largura - 8)) + 'px';
    menu.classList.add('is-aberto');
    gatilho.setAttribute('aria-expanded', 'true');
    var f = cfg.foco(menu);
    if (f) f.focus({ preventScroll: true });
  }

  function fechar(devolverFoco) {
    if (!aberto()) return;
    menu.classList.remove('is-aberto');
    if (gatilhoAtivo) {
      gatilhoAtivo.setAttribute('aria-expanded', 'false');
      if (devolverFoco !== false && ultimoFoco) ultimoFoco.focus({ preventScroll: true });
    }
    gatilhoAtivo = null;
  }

  document.addEventListener('click', function (e) {
    var g = e.target.closest && e.target.closest(cfg.gatilho);
    if (g) {
      e.preventDefault();
      e.stopPropagation();
      if (aberto() && gatilhoAtivo === g) fechar();
      else abrir(g);
      return;
    }
    if (aberto() && !e.target.closest('.' + cfg.classe)) fechar(false);
  }, true);

  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape') { fechar(); return; }
    var g = e.target.closest && e.target.closest(cfg.gatilho);
    if (g && (e.key === 'Enter' || e.key === ' ' || e.key === 'ArrowDown')) { e.preventDefault(); abrir(g); }
  });

  window.addEventListener('resize', function () { fechar(false); });
  window.addEventListener('scroll', function () { fechar(false); }, { passive: true });

  return { fechar: fechar };
};

/* Mega-menus com cards (Conheça a VONDER, Conteúdo, Central de atendimento): o card inteiro (imagem, título, texto e botão)
   leva ao mesmo destino do botão. Vale para o cabeçalho das páginas HTML e para o das páginas React (o link do botão é
   acionado, então o roteador do React também navega). Card = bloco com imagem e um único link, dentro do <header>. */
(function () {
  function cardDe(alvo) {
    var cab = alvo.closest && alvo.closest('header');
    if (!cab) return null;
    for (var c = alvo; c && c !== cab; c = c.parentElement) {
      var links = c.querySelectorAll('a[href]');
      if (links.length === 1 && c.children.length === 4 && c.querySelector('img') && links[0] === c.lastElementChild) return c;
      if (links.length > 1) return null;   // já saiu do card
    }
    return null;
  }

  document.addEventListener('mouseover', function (e) {
    var card = cardDe(e.target);
    if (card && card.style.cursor !== 'pointer') card.style.cursor = 'pointer';
  });

  document.addEventListener('click', function (e) {
    if (e.defaultPrevented || e.button !== 0 || (e.target.closest && e.target.closest('a[href]'))) return;   // clique no próprio link: o navegador resolve
    var card = cardDe(e.target);
    if (!card) return;
    var link = card.lastElementChild;
    e.preventDefault();
    link.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true, ctrlKey: e.ctrlKey, metaKey: e.metaKey, shiftKey: e.shiftKey, button: 0 }));
  });
})();
