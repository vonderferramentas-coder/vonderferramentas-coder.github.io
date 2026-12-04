/* Funções pequenas usadas por vários scripts do site. Carregado antes dos outros (sem defer).
   VonderUtil.esc(texto)             – escapa & < > " ' (para montar HTML com texto vindo de dados)
   VonderUtil.el(tag, classe, texto) – cria um elemento; o texto entra como texto puro (textContent)
   VonderUtil.resumo(texto)          – legenda curta (até ~110 caracteres, sem cortar palavra e sem hashtags soltas no fim)
   VonderUtil.ligarSetas(swiper, anterior, proxima) – liga duas setas (imagem ou botão) a um carrossel Swiper, com Enter e Espaço */
window.VonderUtil = {
  esc: function (t) {
    return String(t == null ? '' : t).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  },

  el: function (tag, classe, texto) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (texto != null) e.textContent = texto;
    return e;
  },

  resumo: function (texto) {
    var t = String(texto || '').replace(/\s+/g, ' ').replace(/(\s#\S+)+\s*$/, '').trim();
    if (t.length <= 110) return t;
    var corte = t.slice(0, 110);
    var espaco = corte.lastIndexOf(' ');
    return (espaco > 60 ? corte.slice(0, espaco) : corte).replace(/[\s,.;:!?-]+$/, '') + '...';
  },

  ligarSetas: function (swiper, anterior, proxima) {
    function ligar(el, acao) {
      if (!el) return;
      el.addEventListener('click', function () { swiper[acao](); });
      el.addEventListener('keydown', function (e) {
        if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); swiper[acao](); }
      });
    }
    ligar(anterior, 'slidePrev');
    ligar(proxima, 'slideNext');
  }
};
