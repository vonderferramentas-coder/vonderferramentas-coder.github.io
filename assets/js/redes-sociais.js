/* Redes sociais da Home: abas (Instagram, Facebook, LinkedIn, YouTube) e posts reais.
   - Instagram, Facebook e LinkedIn: mostram os últimos 4 posts da rede escolhida, lidos de /social/posts
     (servido pelo iniciar.ps1, que guarda o token da Meta no .env.local).
   - LinkedIn abre o perfil se o feed ainda não estiver configurado; YouTube usa o feed público do canal.
   - Se a rota não estiver configurada ou der erro, os posts de exemplo do HTML continuam na tela.
   Para ligar o feed de outra rede no futuro, basta devolver os posts dela na rota e criar a aba com data-rede. */
(function () {
  /* Vídeos do Instagram/Facebook são bloqueados se o pedido levar o endereço do site: não enviar referrer para fora */
  var ref = document.createElement('meta'); ref.name = 'referrer'; ref.content = 'same-origin'; document.head.appendChild(ref);

  var area = document.querySelector('.redes__posts');
  var abas = document.querySelectorAll('.redes__aba');
  if (!area || !abas.length) return;

  var POSTS_POR_REDE = 4;
  var VERIFICADO = '/assets/external/6c5174d041-frame-69733.svg';
  var exemplos = area.innerHTML;                      // posts de exemplo do HTML (reserva)
  var porRede = null;                                 // { instagram: [...], facebook: [...] } depois do carregamento

  var esc = VonderUtil.esc;

  var resumo = VonderUtil.resumo; // legenda curta (até ~110 caracteres, sem hashtags soltas no fim)

  function cartao(p) {
    var a = document.createElement('a');
    a.className = 'redes__post';
    a.href = p.link || '#';
    a.target = '_blank';
    a.rel = 'noopener noreferrer';
    var BOTAO = '<button type="button" class="redes__post-pausa" aria-label="Pausar vídeo"></button><button type="button" class="redes__post-som" aria-label="Ativar som" aria-pressed="false"></button>';
    var midia = p.video
      ? '<div class="redes__post-midia"><video class="redes__post-imagem" muted loop playsinline preload="none" poster="' + esc(p.imagem) + '" src="' + esc(p.video) + '"></video>' + BOTAO + '</div>'
      : p.youtube
      ? '<div class="redes__post-midia redes__post-midia--yt" data-yt="' + esc(p.youtube) + '"><img class="redes__post-imagem" alt="Publicação de ' + esc(p.usuario) + '" src="' + esc(p.imagem) + '" onerror="this.onerror=null;this.src=this.src.replace(\x27maxresdefault\x27,\x27hqdefault\x27)">' + BOTAO + '</div>'
      : '<img class="redes__post-imagem" loading="lazy" alt="Publicação de ' + esc(p.usuario) + '" src="' + esc(p.imagem) + '" onerror="this.onerror=null;this.src=this.src.replace(\x27maxresdefault\x27,\x27hqdefault\x27)">';
    a.innerHTML =
      midia +
      '<div class="redes__post-rodape">' +
        '<div class="redes__post-perfil">' +
          '<img class="redes__post-avatar" alt="" src="/assets/external/f0e101470d-frame-129.svg">' +
          '<div class="redes__post-usuario">' + esc(p.usuario) + '</div>' +
          '<img class="redes__post-icone" alt="Perfil verificado" src="' + VERIFICADO + '">' +
        '</div>' +
        '<p class="redes__post-texto">' + esc(resumo(p.texto)) + '</p>' +
      '</div>';
    var m = a.querySelector('.redes__post-midia');
    if (m) prepararVideo(m);
    return a;
  }

  // vídeo (arquivo ou YouTube): toca sozinho e mudo quando aparece na tela; o botão liga/desliga o som (um por vez)
  var SEM_AUTO = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var observador = 'IntersectionObserver' in window && !SEM_AUTO
    ? new IntersectionObserver(function (es) {
        es.forEach(function (e) { if (e.target._ctl && !e.target._pausado) e.target._ctl[e.isIntersecting ? 'play' : 'pause'](); });
      }, { threshold: 0.5 })
    : null;

  function prepararVideo(m) {
    var btn = m.querySelector('.redes__post-som');
    var v = m.querySelector('video');
    var ytId = m.dataset.yt, f = null;
    function cmd(fn) { if (f && f.contentWindow) f.contentWindow.postMessage(JSON.stringify({ event: 'command', func: fn, args: [] }), '*'); }
    m._ctl = v ? {
      play: function () { var pr = v.play(); if (pr && pr.catch) pr.catch(function () {}); },
      pause: function () { v.pause(); },
      mute: function (sim) { v.muted = sim; },
      mudo: function () { return v.muted; }
    } : {
      mudoAtual: true,
      play: function () {
        if (!f) {
          f = document.createElement('iframe');
          f.className = 'redes__post-yt';
          f.allow = 'autoplay; encrypted-media';
          f.referrerPolicy = 'strict-origin-when-cross-origin';   // o YouTube exige o endereço de origem
          f.setAttribute('tabindex', '-1');
          f.title = 'Vídeo VONDER';
          f.src = 'https://www.youtube.com/embed/' + encodeURIComponent(ytId) + '?autoplay=1&mute=1&loop=1&playlist=' + encodeURIComponent(ytId) + '&controls=0&fs=0&disablekb=1&iv_load_policy=3&cc_load_policy=0&playsinline=1&rel=0&modestbranding=1&enablejsapi=1';
          m.insertBefore(f, btn);
        } else cmd('playVideo');
      },
      pause: function () { cmd('pauseVideo'); },
      mute: function (sim) { this.mudoAtual = sim; cmd(sim ? 'mute' : 'unMute'); },
      mudo: function () { return this.mudoAtual; }
    };
    if (observador) observador.observe(m);
    var pausa = m.querySelector('.redes__post-pausa');
    pausa.addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();
      m._pausado = !m._pausado;
      m._ctl[m._pausado ? 'pause' : 'play']();
      pausa.classList.toggle('is-pausado', m._pausado);
      pausa.setAttribute('aria-label', m._pausado ? 'Reproduzir vídeo' : 'Pausar vídeo');
    });
    btn.addEventListener('click', function (ev) {
      ev.preventDefault(); ev.stopPropagation();   // não abre o link do post
      var ligar = m._ctl.mudo();
      area.querySelectorAll('.redes__post-midia').forEach(function (o) {
        if (!o._ctl) return;
        o._ctl.mute(true);
        var b = o.querySelector('.redes__post-som');
        b.classList.remove('is-ligado'); b.setAttribute('aria-pressed', 'false'); b.setAttribute('aria-label', 'Ativar som');
      });
      if (ligar) {
        m._ctl.play(); m._ctl.mute(false);
        btn.classList.add('is-ligado'); btn.setAttribute('aria-pressed', 'true'); btn.setAttribute('aria-label', 'Desativar som');
      }
    });
  }

  function mostrar(rede) {
    if (!porRede) { area.innerHTML = exemplos; return; }   // sem dados: mantém os exemplos
    var lista = (porRede[rede] || []).slice(0, POSTS_POR_REDE);
    if (!lista.length && rede === 'instagram') { area.innerHTML = exemplos; return; }   // Instagram ainda sem token: mantém os exemplos
    area.innerHTML = '';
    if (!lista.length) {
      var vazio = document.createElement('p');
      vazio.className = 'redes__vazio';
      vazio.textContent = 'Ainda não há posts recentes nesta rede.';
      area.appendChild(vazio);
      return;
    }
    lista.forEach(function (p) { area.appendChild(cartao(p)); });
  }

  function marcar(rede) {
    abas.forEach(function (b) {
      var ativa = b.dataset.rede === rede;
      b.classList.toggle('is-ativa', ativa);
      b.setAttribute('aria-pressed', String(ativa));
    });
  }

  /* ---------- Troca de rede com efeito de mitose ----------
     A aba antiga encolhe e a nova cresce (transição de largura no CSS). Enquanto isso, três formas pretas
     (a antiga, a nova e uma "gota" que viaja entre elas) passam por um filtro de gota (goo) e parecem uma célula se dividindo. */
  var links = document.querySelector('.redes__links');
  var goo = links && links.querySelector('.redes__goo');
  var blobA = goo && goo.querySelector('.redes__goo-a');
  var blobB = goo && goo.querySelector('.redes__goo-b');
  var gota = goo && goo.querySelector('.redes__goo-gota');
  var animando = false;
  var REDUZIDO = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
  var animacaoPosts;

  function trocarPosts(rede) {
    if (animacaoPosts) animacaoPosts.cancel();
    if (REDUZIDO || !area.animate) { mostrar(rede); return; }
    var saida = area.animate([{ opacity: 1, transform: 'translateY(0)' }, { opacity: 0, transform: 'translateY(-8px)' }], { duration: 140, easing: 'ease-in', fill: 'forwards' });
    animacaoPosts = saida;
    saida.onfinish = function () {
      saida.cancel();
      mostrar(rede);
      animacaoPosts = area.animate([{ opacity: 0, transform: 'translateY(8px)' }, { opacity: 1, transform: 'translateY(0)' }], { duration: 220, easing: 'ease-out' });
    };
  }

  function medirNomes() {
    abas.forEach(function (b) {
      var n = b.querySelector('.redes__aba-nome');
      if (n) b.style.setProperty('--nome', Math.ceil(n.scrollWidth) + 1 + 'px');
    });
  }
  medirNomes();
  if (document.fonts && document.fonts.ready) document.fonts.ready.then(medirNomes);
  window.addEventListener('resize', medirNomes);

  function suave(t) { return t < 0.5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2; }
  function posicionar(el, r, base) {
    // círculos (aba fechada) encolhem 2 px para o preto não aparecer como aro atrás do ícone; pílulas ficam do tamanho exato
    var m = 2 * (1 - Math.max(0, Math.min(1, (r.width - r.height) / 40)));
    el.style.left = (r.left - base.left + m) + 'px';
    el.style.top = (r.top - base.top + m) + 'px';
    el.style.width = Math.max(0, r.width - 2 * m) + 'px';
    el.style.height = Math.max(0, r.height - 2 * m) + 'px';
  }

  function trocar(velha, nova, aoFinal) {
    if (REDUZIDO || !links || !goo || animando) { marcar(nova.dataset.rede); aoFinal(); return; }
    animando = true;
    var base0 = links.getBoundingClientRect();
    var r0 = velha.getBoundingClientRect();
    var x0 = r0.left - base0.left + r0.width / 2;
    links.classList.add('is-animando');
    marcar(nova.dataset.rede);
    aoFinal();
    var DUR = 650, ini = performance.now();
    (function quadro(agora) {
      var t = Math.min(1, (agora - ini) / DUR), e = suave(t);
      var base = links.getBoundingClientRect();
      var rv = velha.getBoundingClientRect(), rn = nova.getBoundingClientRect();
      posicionar(blobA, rv, base);
      posicionar(blobB, rn, base);
      var d = rv.height;
      var xn = rn.left - base.left + rn.width / 2;
      var x = x0 + (xn - x0) * e;
      var salto = Math.sin(Math.PI * e);                    // a gota "estufa" no meio do caminho
      var tam = d * (0.8 + 0.2 * salto);
      gota.style.width = gota.style.height = tam + 'px';
      gota.style.left = (x - tam / 2) + 'px';
      gota.style.top = (rv.top - base.top + (d - tam) / 2) + 'px';
      if (t < 1) requestAnimationFrame(quadro);
      else { links.classList.remove('is-animando'); animando = false; }
    })(ini);
  }

  abas.forEach(function (b) {
    b.addEventListener('click', function () {
      var rede = b.dataset.rede;
      if (rede === 'linkedin' && (!porRede || !(porRede.linkedin || []).length)) {
        if (b.dataset.url) window.open(b.dataset.url, '_blank', 'noopener');
        return;
      }
      var atual = document.querySelector(".redes__aba.is-ativa");
      if (atual === b) return;
      trocar(atual, b, function () { trocarPosts(rede); });
    });
  });

  fetch('/social/posts')
    .then(function (r) { return r.ok ? r.json() : Promise.reject(r.status); })
    .then(function (json) {
      var posts = (json && json.posts) || [];
      if (!posts.length) return;
      porRede = {};
      posts.forEach(function (p) { (porRede[p.rede] = porRede[p.rede] || []).push(p); });
      var ativa = document.querySelector('.redes__aba.is-ativa');
      trocarPosts(ativa ? ativa.dataset.rede : 'instagram');
    })
    .catch(function () { /* sem token ou sem rede: ficam os posts de exemplo */ });
})();
