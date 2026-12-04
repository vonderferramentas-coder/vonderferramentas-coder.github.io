/* PADRÃO DO CELULAR (até 600px de largura): textos, botões e setas seguem a mesma escala em todas as páginas.
   A escala (tamanhos) fica em assets/css/mobile-padrao.css. Este script só descobre o "papel" de cada elemento
   (título de página, título de seção, texto, botão, seta…) pelo estilo que ele já tem e marca com data-m="papel".
   Funciona nas páginas em HTML e nas feitas em React (reage às mudanças da página). */
(function () {
  var MQ = window.matchMedia('(max-width: 600px)');
  var IGNORAR = '.busca, .acesso, header, .cabecalho, footer, .vonder-footer, .rodape, .newsletter, .alerta, .swiper-pagination, ' +
    'script, style, svg, input, textarea, select, option, [aria-hidden="true"], .leaflet-container, [data-mp-ignorar]';

  function familia(cs) { return (cs.fontFamily.split(',')[0] || '').replace(/["']/g, ''); }
  function topo(el) { var y = 0; for (var e = el; e; e = e.offsetParent) y += e.offsetTop; return y; }
  function visivel(el) {
    var r = el.getBoundingClientRect(), cs = getComputedStyle(el);
    return r.width > 0 && r.height > 0 && cs.visibility !== 'hidden' && cs.display !== 'none';
  }
  function textoProprio(el) {
    var t = '';
    for (var n = el.firstChild; n; n = n.nextSibling) if (n.nodeType === 3) t += n.nodeValue;
    return t.replace(/\s+/g, ' ').trim();
  }

  /* ---------- botões (pílulas pretas ou amarelas) ---------- */
  function ehBotao(el, cs, r) {
    if (parseFloat(cs.borderTopLeftRadius) < 18 || r.height < 38 || r.height > 70 || r.width < 90) return false;
    if (!/^rgb\((0, 0, 0|246, 190, 0)\)$/.test(cs.backgroundColor)) return false;
    var t = (el.innerText || '').trim();
    if (!t || t.length > 34 || /ordenar|instagram/i.test(t) || el.children.length > 4) return false;
    return !el.querySelector('select, input');
  }

  var primeiroTitulo = null; // o título de página (h1) é o primeiro título grande perto do topo

  function papelDoTexto(el, cs) {
    var tam = parseFloat(cs.fontSize);
    // a fonte é uma só (Roboto Condensed): o papel vem do peso e do estilo, não do nome da fonte
    if (cs.getPropertyValue('--mp-ignorar').trim() === '1') return null; // layouts com tamanho próprio (ex.: exportados do Figma)
    var peso = parseInt(cs.fontWeight, 10) || 400;
    var italico = cs.fontStyle === 'italic' || cs.fontStyle === 'oblique';
    var italicoDisplay = italico && peso >= 400;   // negrito itálico (700) e itálico (400)
    var leveItalico = italico && peso < 400;       // itálico leve (300)
    var negrito = !italico && peso >= 600;

    if (leveItalico && tam >= 26) return 'h2';
    if (leveItalico && tam >= 20) return 'h3';
    if (italicoDisplay && tam >= 20) {
      if (tam >= 38) return 'h1';
      if (tam >= 32) return (!el.closest('.swiper') && topo(el) < 700 && !primeiroTitulo) ? 'h1' : 'h2';
      if (tam >= 26) return 'h2';
      return 'h3';
    }
    if (negrito && tam >= 24) return 'h3';
    if (negrito && tam >= 17) return 'h4';
    if (tam >= 16) return 'texto';
    if (tam < 14) return 'pequeno';
    return null;
  }

  function classificar(raiz) {
    var tudo = (raiz || document.body).querySelectorAll('*');
    for (var i = 0; i < tudo.length; i++) {
      var el = tudo[i];
      if (el.hasAttribute('data-m') || el.closest(IGNORAR)) continue;

      var cs = getComputedStyle(el);
      if (cs.display === 'none') continue;

      var r = el.getBoundingClientRect();
      if (el.tagName !== 'IMG' && ehBotao(el, cs, r)) { el.setAttribute('data-m', 'botao'); continue; }

      if (cs.textAlign === 'justify' && textoProprio(el).length > 20) el.setAttribute('data-mj', ''); // texto justificado abre buracos entre as palavras em tela estreita
      var t = textoProprio(el);
      if (t.length < 3 || !visivel(el)) continue;
      if (el.closest('[data-m="botao"]')) continue;
      var papel = papelDoTexto(el, cs);
      if (!papel) continue;
      if (papel === 'h1') primeiroTitulo = el;
      el.setAttribute('data-m', papel);
    }
  }

  var agendado = null;
  function agendar() {
    if (agendado || !MQ.matches) return;
    agendado = setTimeout(function () { agendado = null; classificar(); }, 250);
  }

  function iniciar() {
    if (MQ.matches) classificar();
    new MutationObserver(agendar).observe(document.body, { childList: true, subtree: true });
    window.addEventListener('load', agendar);
    if (MQ.addEventListener) MQ.addEventListener('change', agendar);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', iniciar);
  else iniciar();
})();
