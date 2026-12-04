/* Menu Acessibilidade: Alto contraste, Aumentar fonte e Diminuir fonte.
   Funciona nas páginas em HTML puro e nas feitas em React, na barra do topo e no menu lateral do celular.
   As escolhas ficam salvas no navegador (localStorage) e valem para todas as páginas.
   Fonte: o texto do conteúdo muda de tamanho; cabeçalho, menu lateral e rodapé de navegação ficam de fora para não quebrar o layout. */
(function () {
  var CHAVE = 'vonder-acessibilidade';
  var ESCALAS = [0.8, 0.9, 1, 1.1, 1.2, 1.3];   // 6 passos; índice 2 = tamanho normal
  var estado = { contraste: false, nivel: 2 };
  var EXCLUI = 'header, .cabecalho, .gaveta, .mega, .idioma-menu, .acess-menu, script, style, noscript, svg, [data-acess-ignorar]';

  var menu = null; // elemento do menu, criado na primeira abertura
  var registrados = [];      // elementos de texto com tamanho próprio
  var agendado = null;

  /* ---------- preferências salvas ---------- */
  function ler() {
    try {
      var d = JSON.parse(localStorage.getItem(CHAVE) || '{}');
      if (d && typeof d === 'object') {
        estado.contraste = !!d.contraste;
        if (typeof d.nivel === 'number' && d.nivel >= 0 && d.nivel < ESCALAS.length) estado.nivel = d.nivel;
      }
    } catch (e) { /* sem localStorage: vale só nesta página */ }
  }
  function gravar() {
    try { localStorage.setItem(CHAVE, JSON.stringify(estado)); } catch (e) { /* ignora */ }
  }

  /* ---------- alto contraste ---------- */
  function aplicarContraste() {
    document.documentElement.classList.toggle('ac-alto-contraste', estado.contraste);
  }

  /* ---------- tamanho da fonte ---------- */
  function temTextoProprio(el) {
    for (var n = el.firstChild; n; n = n.nextSibling) {
      if (n.nodeType === 3 && n.nodeValue.trim()) return true;
    }
    return false;
  }

  // tamanho "de fábrica" de um elemento: tira por um instante o ajuste dele e dos ancestrais já ajustados
  function tamanhoBase(el) {
    var cadeia = [];
    for (var p = el; p; p = p.parentElement) if (p.__acFs0 !== undefined) cadeia.push(p);
    var guardado = cadeia.map(function (p) { return p.style.getPropertyValue('font-size') + '|' + p.style.getPropertyPriority('font-size'); });
    cadeia.forEach(function (p) { restaurar(p); });
    var px = parseFloat(getComputedStyle(el).fontSize);
    cadeia.forEach(function (p, i) {
      var partes = guardado[i].split('|');
      if (partes[0]) p.style.setProperty('font-size', partes[0], partes[1]);
    });
    return px;
  }

  function restaurar(el) {
    if (el.__acInline) el.style.setProperty('font-size', el.__acInline[0], el.__acInline[1]);
    else el.style.removeProperty('font-size');
  }

  function registrar(raiz) {
    var lista = [raiz].concat([].slice.call(raiz.querySelectorAll('*')));
    lista.forEach(function (el) {
      if (el.nodeType !== 1 || el.__acVisto) return;
      el.__acVisto = true;
      if (el.matches(EXCLUI) || el.closest(EXCLUI)) return;
      if (!temTextoProprio(el)) return;
      var pai = el.parentElement;
      var proprio = el.style.getPropertyValue('font-size');
      var base = tamanhoBase(el);
      // sem tamanho próprio (só herda do pai já ajustado): acompanha o pai sozinho
      if (!proprio && pai && pai.__acFs0 !== undefined && Math.abs(pai.__acFs0 - base) < 0.01) return;
      el.__acFs0 = base;
      el.__acInline = proprio ? [proprio, el.style.getPropertyPriority('font-size')] : null;
      registrados.push(el);
    });
  }

  function aplicarFonte() {
    var escala = ESCALAS[estado.nivel];
    registrados = registrados.filter(function (el) { return document.body.contains(el); });
    registrados.forEach(function (el) {
      if (escala === 1) restaurar(el);
      else el.style.setProperty('font-size', (el.__acFs0 * escala).toFixed(2) + 'px', 'important');
    });
  }

  function agendar() {
    if (agendado) return;
    agendado = setTimeout(function () {
      agendado = null;
      rotular();
      if (estado.nivel !== 2 || registrados.length) { registrar(document.body); aplicarFonte(); }
    }, 250);
  }

  /* ---------- botões do topo ---------- */
  function candidatos() {
    var lista = [];
    document.querySelectorAll('.cabecalho__ferramenta').forEach(function (el) {
      if (el.querySelector('.cabecalho__icone-acessibilidade')) lista.push(el);
    });
    document.querySelectorAll('.gaveta__acessibilidade').forEach(function (el) { lista.push(el); });
    // barra do topo em React: ícone + texto "Acessibilidade" como únicos filhos
    document.querySelectorAll('img[src$="be3122dc1c-vector.svg"]').forEach(function (img) {
      var pai = img.parentElement;
      if (!pai || pai.children.length !== 2 || pai.hasAttribute('data-acess-sel') || pai.closest('.cabecalho__topo, .gaveta')) return;
      var txt = img.nextElementSibling;
      if (txt && /Acessibilidade|Accessibility|Accesibilidad/i.test(txt.textContent || '')) lista.push(pai);
    });
    return lista;
  }

  function rotular() {
    candidatos().forEach(function (el) {
      if (el.hasAttribute('data-acess-sel')) return;
      el.setAttribute('data-acess-sel', '');
      el.setAttribute('role', 'button');
      el.setAttribute('tabindex', '0');
      el.setAttribute('aria-haspopup', 'menu');
      el.setAttribute('aria-expanded', 'false');
    });
  }

  /* ---------- menu suspenso ---------- */
  var ICONES = {
    contraste: '<svg class="acess-menu__icone" viewBox="0 0 32 32" aria-hidden="true"><circle cx="16" cy="16" r="12.5" fill="none" stroke="currentColor" stroke-width="3"/><path d="M16 3.5a12.5 12.5 0 0 1 0 25z" fill="currentColor"/></svg>',
    mais: '<svg class="acess-menu__icone" viewBox="0 0 32 32" aria-hidden="true"><circle cx="13.5" cy="13.5" r="9" fill="none" stroke="currentColor" stroke-width="3"/><line x1="20.5" y1="20.5" x2="29" y2="29" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/><line x1="13.5" y1="9.5" x2="13.5" y2="17.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/><line x1="9.5" y1="13.5" x2="17.5" y2="13.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>',
    menos: '<svg class="acess-menu__icone" viewBox="0 0 32 32" aria-hidden="true"><circle cx="13.5" cy="13.5" r="9" fill="none" stroke="currentColor" stroke-width="3"/><line x1="20.5" y1="20.5" x2="29" y2="29" stroke="currentColor" stroke-width="3.6" stroke-linecap="round"/><line x1="9.5" y1="13.5" x2="17.5" y2="13.5" stroke="currentColor" stroke-width="2.6" stroke-linecap="round"/></svg>'
  };

  function atualizarMenu() {
    if (!menu) return;
    menu.querySelector('[data-acao="contraste"]').setAttribute('aria-pressed', String(estado.contraste));
    menu.querySelector('[data-acao="contraste"]').setAttribute('aria-checked', String(estado.contraste));
    menu.querySelector('[data-acao="mais"]').setAttribute('aria-disabled', String(estado.nivel >= ESCALAS.length - 1));
    menu.querySelector('[data-acao="menos"]').setAttribute('aria-disabled', String(estado.nivel <= 0));
  }

  function acao(nome) {
    if (nome === 'contraste') {
      estado.contraste = !estado.contraste;
      aplicarContraste();
    } else if (nome === 'mais' && estado.nivel < ESCALAS.length - 1) {
      estado.nivel++;
      registrar(document.body); aplicarFonte();
    } else if (nome === 'menos' && estado.nivel > 0) {
      estado.nivel--;
      registrar(document.body); aplicarFonte();
    }
    gravar();
    atualizarMenu();
  }

  /* menu suspenso: posição, teclado e abrir/fechar em menu-suspenso.js */
  VonderMenuSuspenso({
    classe: 'acess-menu',
    opcao: '.acess-menu__opcao',
    gatilho: '[data-acess-sel]',
    larguraPadrao: 180,
    alturaPadrao: 140,
    criar: function () {
      menu = document.createElement('div');
      menu.className = 'acess-menu';
      menu.setAttribute('role', 'menu');
      menu.setAttribute('aria-label', 'Acessibilidade');
      menu.setAttribute('translate', 'no');
      menu.innerHTML =
        '<div class="acess-menu__lista">' +
          '<button type="button" class="acess-menu__opcao" role="menuitemcheckbox" data-acao="contraste">' + ICONES.contraste + '<span>Alto contraste</span></button>' +
          '<button type="button" class="acess-menu__opcao" role="menuitem" data-acao="mais">' + ICONES.mais + '<span>Aumentar fonte</span></button>' +
          '<button type="button" class="acess-menu__opcao" role="menuitem" data-acao="menos">' + ICONES.menos + '<span>Diminuir fonte</span></button>' +
        '</div>';
      document.body.appendChild(menu);
      menu.addEventListener('click', function (e) {
        var b = e.target.closest('[data-acao]');
        if (b) acao(b.getAttribute('data-acao'));
      });
      return menu;
    },
    aoAbrir: function () { atualizarMenu(); },
    foco: function (menu) { return menu.querySelector('.acess-menu__opcao'); }
  });

  function iniciar() {
    ler();
    aplicarContraste();
    rotular();
    if (estado.nivel !== 2) { registrar(document.body); aplicarFonte(); }
    new MutationObserver(agendar).observe(document.body, { childList: true, subtree: true });
  }
  if (document.body) iniciar(); else document.addEventListener('DOMContentLoaded', iniciar);
})();
