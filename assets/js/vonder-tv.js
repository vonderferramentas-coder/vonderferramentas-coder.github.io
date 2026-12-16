/* VONDER TV: monta as fileiras e carrosséis a partir de /assets/dados/vonder-tv.json
   e abre o vídeo numa janela (player do YouTube, botão Compartilhar). */
(function () {
  var CANAL = 'https://www.youtube.com/@vonderferramentas';
  var dados = {};

  // atenção: aqui o 3º parâmetro é HTML (diferente de VonderUtil.el, que recebe texto puro)
  function el(tag, classe, html) {
    var e = document.createElement(tag);
    if (classe) e.className = classe;
    if (html != null) e.innerHTML = html;
    return e;
  }
  var esc = VonderUtil.esc;
  function imagem(v) { return '<img loading="lazy" alt="' + esc(v.titulo) + '" src="' + esc(v.thumb) + '">'; }

  /* ---------- modelos de cada tipo de cartão ---------- */
  var modelos = {
    cartao: function (v) {
      var b = el('button', 'tv-cartao', '<div class="tv-miniatura">' + imagem(v) + '</div><span class="tv-cartao__titulo">' + esc(v.titulo) + '</span>');
      b.type = 'button';
      return b;
    },
    vertical: function (v) { return el('div', 'tv-vertical', imagem(v)); },
    alvim: function (v) { return el('div', null, imagem(v)); },
    destaque: function (v) {
      var c = el('div', 'tv-destaque__cartao swiper-carousel-animate-opacity', imagem(v) +
        '<div class="tv-destaque__acao"><span class="tv-botao tv-botao--amarelo"><span class="tv-play" aria-hidden="true"></span>Assistir agora</span></div>');
      return c;
    },
    animada: function (v) {
      return el('div', 'tv-animada swiper-carousel-animate-opacity', imagem(v) + '<span class="tv-animada__nome">' + esc(v.titulo) + '</span>');
    }
  };

  function abrir(secao, indice) {
    var v = (dados[secao] || [])[indice];
    if (v) { v.vertical = v.vertical || secao === "melhor" || secao === "shorts"; abrirJanela(v); }
  }

  /* ---------- monta cada área marcada com data-secao ---------- */
  function montar() {
    document.querySelectorAll('[data-secao]').forEach(function (area) {
      var secao = area.dataset.secao, modelo = modelos[area.dataset.modelo];
      var lista = dados[secao] || [];
      var carrossel = area.classList.contains('swiper-wrapper');
      // carrosséis em leque precisam de mais slides do que os itens: repete a lista
      var repetir = carrossel && (area.dataset.modelo === 'destaque' || area.dataset.modelo === 'animada') ? 3 : (carrossel && area.dataset.modelo === "vertical" ? 3 : 1);
      for (var r = 0; r < repetir; r++) {
        lista.forEach(function (v, i) {
          var item = modelo(v);
          item.dataset.secao = secao;
          item.dataset.indice = i;
          if (carrossel) {
            var slide = el('div', 'swiper-slide');
            slide.dataset.secao = secao;
            slide.dataset.indice = i;
            slide.appendChild(item);
            area.appendChild(slide);
          } else {
            area.appendChild(item);
          }
        });
      }
    });
  }

  /* ---------- carrosséis ---------- */
  var ligarSetas = VonderUtil.ligarSetas;

  function leque(seletor, extra) {
    var raiz = document.querySelector(seletor);
    if (!raiz || typeof Swiper === 'undefined') return;
    var s = new Swiper(raiz, Object.assign({
      modules: [window.efeitoCarrossel],
      effect: 'carousel',
      carouselEffect: { opacityStep: 0.33, scaleStep: 0.2, sideSlides: 2, backGap: 50 },
      grabCursor: true,
      loop: true,
      observer: true,
      observeParents: true,
      slidesPerView: 'auto',
      spaceBetween: 64,
      centeredSlides: true,
      slideToClickedSlide: true,
      speed: 700
    }, extra || {}));
    var caixa = raiz.parentElement;
    ligarSetas(s, caixa.querySelector('.tv-seta--ant'), caixa.querySelector('.tv-seta--prox'));
    return s;
  }

  function reels() {
    document.querySelectorAll('.tv-reels').forEach(function (bloco) {
      var raiz = bloco.querySelector('.swiper');
      if (!raiz || typeof Swiper === 'undefined') return;
      var n0 = raiz.querySelectorAll(".swiper-slide").length / 3;
      var inverso = bloco.classList.contains("tv-reels--inverso");
      if (inverso) raiz.setAttribute("dir", "rtl");
      var s = new Swiper(raiz, {
        grabCursor: true, speed: 600, slidesPerView: "auto", spaceBetween: 25, initialSlide: n0, slidesOffsetBefore: window.innerWidth > 1100 ? 150 : 0,
        preventInteractionOnTransition: true,
        on: { slideChangeTransitionEnd: function (z) {
          var d = z.activeIndex >= 2 * n0 ? z.activeIndex - n0 : z.activeIndex < n0 ? z.activeIndex + n0 : null;
          if (d === null) return;
          z.el.classList.add("is-resetting"); z.slideTo(d, 0, false); void z.el.offsetWidth; z.el.classList.remove("is-resetting");
        } }
      });
      bloco.querySelectorAll('[data-ir]').forEach(function (b) {
        function ir() { if (b.dataset.ir === '1') s.slideNext(); else s.slidePrev(); }
        b.addEventListener('click', ir);
        b.addEventListener('keydown', function (e) { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); ir(); } });
      });
    });
  }

  /* ---------- janela do vídeo ---------- */
  var modal = document.getElementById('tv-modal');
  var atual = null;
  var ultimoFoco = null;

  function urlDoVideo(v) { return v.yt ? 'https://www.youtube.com/watch?v=' + v.yt : CANAL; }

  function abrirJanela(v) {
    atual = v;
    ultimoFoco = document.activeElement;
    modal.querySelector('.tv-modal__titulo').textContent = v.titulo || '';
    modal.querySelector('.tv-modal__desc').textContent = v.desc || '';
    var player = modal.querySelector('.tv-modal__player');
    player.classList.remove('is-tocando');
    player.classList.toggle("is-vertical", !!v.vertical); // Shorts e Reels abrem em 9:16 (1080x1920)
    modal.querySelector(".tv-modal__caixa").classList.toggle("is-vertical", !!v.vertical);
    player.innerHTML = imagem(v);
    modal.hidden = false;
    document.body.style.overflow = 'hidden';
    modal.querySelector('.tv-modal__fechar').focus();
  }

  function fecharJanela() {
    modal.hidden = true;
    modal.querySelector('.tv-modal__player').innerHTML = ''; // para o vídeo
    document.body.style.overflow = '';
    atual = null;
    if (ultimoFoco && ultimoFoco.focus) ultimoFoco.focus();
  }

  function tocar() {
    if (!atual) return;
    if (!atual.yt) { window.open(CANAL, '_blank', 'noopener'); return; }
    var player = modal.querySelector('.tv-modal__player');
    player.classList.add('is-tocando');
    player.innerHTML = '<iframe src="https://www.youtube-nocookie.com/embed/' + encodeURIComponent(atual.yt) +
      '?autoplay=1&rel=0" referrerpolicy="strict-origin-when-cross-origin" title="' + esc(atual.titulo) + '" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen></iframe>';
  }

  function aviso(texto) {
    var a = el('div', 'tv-aviso', esc(texto));
    document.body.appendChild(a);
    setTimeout(function () { a.remove(); }, 2200);
  }

  function compartilhar() {
    if (!atual) return;
    var url = urlDoVideo(atual);
    if (navigator.share) {
      navigator.share({ title: atual.titulo, url: url }).catch(function () {});
    } else if (navigator.clipboard) {
      navigator.clipboard.writeText(url).then(function () { aviso('Link copiado!'); }, function () { aviso(url); });
    } else {
      aviso(url);
    }
  }

  modal.addEventListener('click', function (e) { if (e.target === modal) fecharJanela(); });
  modal.querySelector('.tv-modal__fechar').addEventListener('click', fecharJanela);
  modal.querySelector('.tv-modal__compartilhar').addEventListener('click', compartilhar);
  modal.querySelector('.tv-modal__player').addEventListener('click', tocar);
  document.addEventListener('keydown', function (e) { if (e.key === 'Escape' && !modal.hidden) fecharJanela(); });

  // clique em qualquer vídeo da página (nos carrosséis em leque, só no card do meio; os vizinhos apenas deslizam)
  document.addEventListener('click', function (e) {
    var btn = e.target.closest('[data-video]');
    if (btn) { var p = btn.dataset.video.split(':'); abrir(p[0], +p[1]); return; }
    var item = e.target.closest('.tv-cartao, .tv-vertical, .tv-alvim__video, .tv-destaque__cartao, .tv-animada');
    if (!item || !item.closest('main')) return;
    var slide = item.closest('.swiper-slide');
    if (slide && item.closest('.tv-destaque__swiper, .tv-animadas__swiper') && !slide.classList.contains('swiper-slide-active')) return;
    var dono = item.dataset.secao ? item : item.querySelector('[data-secao]') || item.closest('[data-secao]');
    var secao = item.dataset.secao || (slide && slide.dataset.secao) || (dono && dono.dataset.secao);
    var indice = item.dataset.indice != null ? item.dataset.indice : (slide ? slide.dataset.indice : null);
    if (indice == null && item.classList.contains('tv-alvim__video')) indice = 0;
    if (secao != null && indice != null) abrir(secao, +indice);
  });

  /* ---------- fileiras: degradê branco na ponta e setas que respeitam a margem ---------- */
  function fileiras() {
    document.querySelectorAll(".tv-trilho").forEach(function (trilho) {
      var cab = trilho.closest(".tv-fileira").querySelector(".tv-fileira__cabecalho");
      var botao = cab && cab.querySelector(".tv-botao");
      if (!botao) return;
      var acoes = el("div", "tv-fileira__acoes");
      var setas = el("div", "tv-reels__setas");
      var ant = el("img", "tv-seta-pequena"), prox = el("img", "tv-seta-pequena");
      ant.src = "/assets/external/5a15839539-camada-1-2.svg"; ant.alt = "Anterior";
      prox.src = "/assets/external/753a5fb555-camada-1-3.svg"; prox.alt = "Próximo";
      [ant, prox].forEach(function (i) { i.setAttribute("role", "button"); i.tabIndex = 0; });
      setas.appendChild(ant); setas.appendChild(prox);
      botao.parentNode.insertBefore(acoes, botao); acoes.appendChild(setas); acoes.appendChild(botao);
      function rolar(s) {
        var c = trilho.querySelectorAll(".tv-cartao");
        var passo = c.length > 1 ? c[1].offsetLeft - c[0].offsetLeft : 364;
        var max = trilho.scrollWidth - trilho.clientWidth;
        var alvo = Math.round(trilho.scrollLeft / passo) * passo + s * passo;
        if (s > 0 && trilho.scrollLeft >= max - 4) alvo = 0;          // chegou ao fim: volta ao começo
        else if (s < 0 && trilho.scrollLeft <= 4) alvo = max;          // no começo e voltando: vai ao fim
        trilho.scrollTo({ left: Math.max(0, Math.min(alvo, max)), behavior: "smooth" });
      }
      [[ant, -1], [prox, 1]].forEach(function (p) {
        p[0].addEventListener("click", function () { rolar(p[1]); });
        p[0].addEventListener("keydown", function (e) { if (e.key === "Enter" || e.key === " ") { e.preventDefault(); rolar(p[1]); } });
      });
    });
  }

  /* Lista de vídeos para os buscadores (só os que já têm link do YouTube) */
  function listaEstruturada(json) {
    var itens = [], pos = 0;
    ["destaque", "lancamentos", "melhor", "destaques", "ferramentas", "shorts", "tutoriais", "animadas"].forEach(function (sec) {
      (json[sec] || []).forEach(function (v) {
        if (!v.yt) return;
        itens.push({ "@type": "ListItem", position: ++pos, url: "https://www.youtube.com/watch?v=" + v.yt, name: v.titulo, image: v.thumb });
      });
    });
    if (!itens.length) return;
    var s = document.createElement("script");
    s.type = "application/ld+json";
    s.textContent = JSON.stringify({ "@context": "https://schema.org", "@type": "ItemList", name: "Vídeos da VONDER TV", itemListElement: itens });
    document.head.appendChild(s);
  }

  /* ---------- página de busca (/vonder-tv-busca) ---------- */
  function semAcento(t) { return t.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase(); }
  function buscaDeVideos() {
    var campo = document.getElementById('tv-busca-campo');
    if (!campo) return;
    var grade = document.getElementById('tv-busca-grade'), total = document.getElementById('tv-busca-total');
    fetch('/assets/dados/videos-busca.json').then(function (r) { return r.json(); }).then(function (lista) {
      dados.busca = lista;
      var cartoes = lista.map(function (v, i) {
        var c = modelos.cartao(v);
        c.dataset.secao = 'busca';
        c.dataset.indice = i;
        grade.appendChild(c);
        return { el: c, termos: semAcento(v.termos) };
      });
      function filtrar() {
        var palavras = semAcento(campo.value).split(/\s+/).filter(Boolean), n = 0;
        cartoes.forEach(function (c) {
          var ok = palavras.every(function (p) { return c.termos.indexOf(p) >= 0; });
          c.el.hidden = !ok;
          if (ok) n++;
        });
        total.textContent = n ? n + (n === 1 ? ' vídeo' : ' vídeos') : 'Nenhum vídeo encontrado.';
        history.replaceState(null, '', campo.value ? '?q=' + encodeURIComponent(campo.value) : location.pathname);
      }
      campo.value = new URLSearchParams(location.search).get('q') || '';
      campo.addEventListener('input', filtrar);
      filtrar();
    }).catch(function () { total.textContent = 'Não foi possível carregar os vídeos.'; });
  }

  /* ---------- início ---------- */
  fetch('/assets/dados/vonder-tv.json')
    .then(function (r) { return r.json(); })
    .then(function (json) {
      dados = json;
      CANAL = json.canal || CANAL;
      listaEstruturada(json);
      montar();
      fileiras();
      // mesma animação do "Quem apoia a VONDER" (Blog): espaço 64, vizinhos a 80% e translúcidos, o resto escondido
      leque(".tv-destaque__swiper");
      leque(".tv-animadas__swiper");
      reels();
      buscaDeVideos();
    })
    .catch(function () { /* sem os dados a página mostra só os textos */ });
})();
