/* Página interna de post do Blog (/blog/<post>).
   Lê assets/dados/blog/<post>.json e monta o artigo; "Veja também" vem de assets/dados/blog/posts.json.
   Produtos citados no post: a imagem vem da API (/api/produto?codigo_ovd=...), pelo código do produto. */
(function () {
  var artigo = document.getElementById('post-artigo');
  if (!artigo) return;

  var slug = decodeURIComponent(location.pathname.split('/').filter(Boolean).pop() || '');
  var CANAL = 'https://www.youtube.com/@vonderferramentas';

  var esc = VonderUtil.esc;

  /* ---------- "Há 4 dias - 139 Visualizações" ---------- */
  function tempoRelativo(iso) {
    if (!iso) return '';
    var d = new Date(iso + 'T12:00:00');
    if (isNaN(d)) return '';
    var dias = Math.floor((Date.now() - d.getTime()) / 86400000);
    if (dias < 1) return 'Hoje';
    if (dias === 1) return 'Há 1 dia';
    if (dias < 30) return 'Há ' + dias + ' dias';
    var meses = Math.floor(dias / 30);
    if (meses < 12) return 'Há ' + meses + (meses === 1 ? ' mês' : ' meses');
    var anos = Math.floor(meses / 12);
    return 'Há ' + anos + (anos === 1 ? ' ano' : ' anos');
  }

  /* ---------- botões de compartilhar ---------- */
  var ICONES = {
    facebook: '<svg class="is-cheio" viewBox="0 0 24 24" aria-hidden="true"><path d="M14 8.5V6.9c0-.8.2-1.2 1.3-1.2H17V2.2C16.7 2.1 15.7 2 14.6 2 12.1 2 10.5 3.5 10.5 6.2v2.3H8V12h2.5v10H14V12h2.7l.4-3.5H14z"/></svg>',
    whatsapp: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 21l1.4-4.9A8.5 8.5 0 1 1 8 19.6L3 21z"/><path d="M9 8.5c0 3.5 3 6.5 6.5 6.5l1-1.6-2-1-.9.8c-1.3-.5-2.3-1.5-2.8-2.8l.8-.9-1-2L9 8.5z" fill="currentColor" stroke="none"/></svg>',
    email: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M20 12.5l-7.5 7.5a5 5 0 0 1-7-7L13 5.4a3.3 3.3 0 0 1 4.7 4.7l-7.6 7.6a1.7 1.7 0 0 1-2.4-2.4l7-7"/></svg>',
    copiar: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="8" y="3" width="12" height="14" rx="1.5"/><path d="M5 7v13a1 1 0 0 0 1 1h10"/></svg>'
  };

  function blocoCompartilhar(extra) {
    return '<div class="post__compartilhe' + (extra ? ' ' + extra : '') + '">' +
      '<p class="post__compartilhe-titulo">Compartilhe:</p>' +
      '<div class="post__compartilhe-lista">' +
      '<a class="post__compartilhe-botao" data-compartilhar="facebook" href="#" target="_blank" rel="noreferrer">' + ICONES.facebook + 'Facebook</a>' +
      '<a class="post__compartilhe-botao" data-compartilhar="whatsapp" href="#" target="_blank" rel="noreferrer">' + ICONES.whatsapp + 'WhatsApp</a>' +
      '<a class="post__compartilhe-botao" data-compartilhar="email" href="#">' + ICONES.email + 'E-mail</a>' +
      '<button class="post__compartilhe-botao" type="button" data-compartilhar="copiar">' + ICONES.copiar + 'Copiar link</button>' +
      '</div></div>';
  }

  function ligarCompartilhar(post) {
    var url = location.href.split('#')[0];
    var titulo = post.titulo;
    var alvos = {
      facebook: 'https://www.facebook.com/sharer/sharer.php?u=' + encodeURIComponent(url),
      whatsapp: 'https://wa.me/?text=' + encodeURIComponent(titulo + ' ' + url),
      email: 'mailto:?subject=' + encodeURIComponent(titulo) + '&body=' + encodeURIComponent(titulo + '\n' + url)
    };
    document.querySelectorAll('[data-compartilhar]').forEach(function (el) {
      var tipo = el.getAttribute('data-compartilhar');
      if (alvos[tipo]) el.setAttribute('href', alvos[tipo]);
      if (tipo === 'copiar') el.addEventListener('click', function () { copiar(url); });
    });
  }

  function aviso(texto) {
    var el = document.querySelector('.post__aviso');
    if (!el) {
      el = document.createElement('div');
      el.className = 'post__aviso';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = texto;
    el.classList.add('is-visivel');
    clearTimeout(aviso.t);
    aviso.t = setTimeout(function () { el.classList.remove('is-visivel'); }, 2200);
  }

  function copiar(url) {
    var ok = function () { aviso('Link copiado!'); };
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(url).then(ok, function () { copiarAntigo(url, ok); });
    } else {
      copiarAntigo(url, ok);
    }
  }
  function copiarAntigo(url, ok) {
    var t = document.createElement('textarea');
    t.value = url;
    t.style.position = 'fixed';
    t.style.opacity = '0';
    document.body.appendChild(t);
    t.select();
    try { document.execCommand('copy'); ok(); } catch (e) { aviso('Não foi possível copiar o link'); }
    t.remove();
  }

  /* ---------- blocos do corpo ---------- */
  function figura(img, classe) {
    if (!img || !img.src) return '';
    return '<figure class="post__figura' + (classe ? ' ' + classe : '') + '">' +
      '<img src="' + esc(img.src) + '" alt="' + esc(img.alt || img.legenda || '') + '" loading="lazy">' +
      (img.legenda ? '<figcaption class="post__legenda">' + esc(img.legenda) + '</figcaption>' : '') +
      '</figure>';
  }

  function bloco(b) {
    switch (b.tipo) {
      case 'p':
        return '<p>' + b.html + '</p>';
      case 'h':
        return '<h2 class="post__h">' + (b.numero ? '<span class="post__h-numero">' + esc(b.numero) + '.</span>' : '') + esc(b.texto) + '</h2>';
      case 'ul':
        return '<ul class="post__lista">' + b.itens.map(function (i) { return '<li>' + i + '</li>'; }).join('') + '</ul>';
      case 'imagem':
        return figura(b);
      case 'destaque':
        return '<div class="post__destaque"><p class="post__destaque-titulo">' + esc(b.titulo) + '</p><p>' + b.html + '</p></div>';
      case 'colunas':
        return '<div class="post__colunas' + (b.imagemLado === 'esquerda' ? ' is-imagem-esquerda' : '') + '">' +
          '<div class="post__bloco-texto">' + (b.blocos || []).map(bloco).join('') + '</div>' +
          figura(b.imagem) + '</div>';
      case 'produtos':
        return '<div class="post__produtos">' + b.itens.map(produto).join('') + '</div>';
      case 'video':
        return video(b);
      default:
        return '';
    }
  }

  function produto(p) {
    var href = p.url || '/produto/' + encodeURIComponent(p.codigo);
    var externo = /^https?:/.test(href);
    return '<a class="post__produto" href="' + esc(href) + '"' + (externo ? ' target="_blank" rel="noreferrer"' : '') + ' data-codigo="' + esc(p.codigo) + '">' +
      '<span class="post__produto-imagem">' + (p.imagem ? '<img src="' + esc(p.imagem) + '" alt="' + esc(p.titulo) + '" loading="lazy">' : '') + '</span>' +
      '<h3 class="post__produto-titulo">' + esc(p.titulo) + '</h3>' +
      '<p class="post__produto-texto">' + esc(p.texto) + '</p></a>';
  }

  // imagens dos produtos que não trazem imagem própria: vêm da API pelo código
  function carregarImagensProdutos(post) {
    var itens = [];
    (post.blocos || []).forEach(function (b) { if (b.tipo === 'produtos') itens = itens.concat(b.itens); });
    itens.forEach(function (p) {
      if (p.imagem) return;
      var link = artigo.querySelector('.post__produto[data-codigo="' + p.codigo + '"] .post__produto-imagem');
      if (!link) return;
      fetch('/api/produto?idioma=ptBr&codigo_ovd=' + encodeURIComponent(p.codigo))
        .then(function (r) { return r.ok ? r.json() : null; })
        .then(function (j) {
          var fotos = ((j && j.data && j.data.imagens) || []).filter(function (i) { return i.imagem && !i.foto3d; });
          var f = fotos.filter(function (i) { return i.fotoPrincipal; })[0] || fotos.filter(function (i) { return /_principal/.test(i.imagem); })[0] || fotos[0];
          var src = f && f.imagem;
          if (!src) return;
          var img = document.createElement('img');
          img.alt = p.titulo;
          img.loading = 'lazy';
          img.src = src;
          link.appendChild(img);
        })
        .catch(function () {});
    });
  }

  function video(b) {
    var capa = '<img src="' + esc(b.src) + '" alt="' + esc(b.alt || b.legenda || '') + '" loading="lazy"><span class="post__video-play"></span>';
    var legenda = b.legenda ? '<figcaption class="post__legenda">' + esc(b.legenda) + '</figcaption>' : '';
    if (b.yt) {
      return '<figure class="post__video" data-yt="' + esc(b.yt) + '"><button class="post__video-capa" type="button" aria-label="Assistir ao vídeo">' + capa + '</button>' + legenda + '</figure>';
    }
    return '<figure class="post__video"><a class="post__video-capa" href="' + CANAL + '" target="_blank" rel="noreferrer" aria-label="Assistir no canal da VONDER no YouTube">' + capa + '</a>' + legenda + '</figure>';
  }

  function ligarVideos() {
    artigo.querySelectorAll('.post__video[data-yt]').forEach(function (fig) {
      var botao = fig.querySelector('.post__video-capa');
      botao.addEventListener('click', function () {
        var f = document.createElement('iframe');
        f.src = 'https://www.youtube.com/embed/' + fig.getAttribute('data-yt') + '?autoplay=1&rel=0';
        f.title = 'Vídeo do post';
        f.allow = 'autoplay; encrypted-media; picture-in-picture';
        f.allowFullscreen = true;
        botao.replaceWith(f);
      });
    });
  }

  /* ---------- SEO: canonical, metas e dados estruturados (a página é montada pelo JavaScript) ---------- */
  function seoMeta(prop, valor) {
    var attr = prop.indexOf('og:') === 0 ? 'property' : 'name';
    var m = document.querySelector('meta[' + attr + '="' + prop + '"]');
    if (!m) { m = document.createElement('meta'); m.setAttribute(attr, prop); document.head.appendChild(m); }
    m.content = valor;
  }
  function seoCanonical(caminho) {
    var l = document.querySelector('link[rel="canonical"]');
    if (!l) { l = document.createElement('link'); l.rel = 'canonical'; document.head.appendChild(l); }
    l.href = location.origin + caminho;
  }
  function seoJsonLd(obj) {
    var el = document.getElementById('seo-jsonld');
    if (!el) { el = document.createElement('script'); el.type = 'application/ld+json'; el.id = 'seo-jsonld'; document.head.appendChild(el); }
    el.textContent = JSON.stringify(obj);
  }

  /* ---------- montagem ---------- */
  function montar(post) {
    document.title = post.titulo + ' – VONDER';
    var og = function (prop, val) {
      var m = document.createElement('meta');
      m.setAttribute('property', prop);
      m.content = val;
      document.head.appendChild(m);
    };
    og('og:title', post.titulo);
    if (post.subtitulo || post.resumo) og('og:description', post.subtitulo || post.resumo);
    if (post.hero && post.hero.src) og('og:image', location.origin + post.hero.src);
    var desc = document.querySelector('meta[name="description"]');
    if (desc) desc.content = post.subtitulo || post.resumo || desc.content;
    seoCanonical('/blog/' + encodeURIComponent(post.slug || location.pathname.split('/').filter(Boolean).pop()));
    seoJsonLd({ '@context': 'https://schema.org', '@type': 'BlogPosting', headline: post.titulo, description: post.subtitulo || post.resumo || '', inLanguage: 'pt-BR',
      datePublished: post.data || undefined, image: post.hero && post.hero.src ? [location.origin + post.hero.src] : undefined,
      author: { '@type': 'Organization', name: 'VONDER' }, publisher: { '@type': 'Organization', name: 'VONDER' },
      mainEntityOfPage: location.origin + location.pathname, keywords: (post.tags || []).join(', ') || undefined });

    document.getElementById('post-migalha').textContent = post.tituloCurto || post.titulo;

    var meta = [tempoRelativo(post.data), post.visualizacoes ? post.visualizacoes + ' Visualizações' : ''].filter(Boolean).join(' - ');

    artigo.innerHTML =
      (post.categoria ? '<p class="post__categoria">' + esc(post.categoria) + '</p>' : '') +
      '<h1 class="post__titulo">' + esc(post.titulo) + '</h1>' +
      (post.subtitulo ? '<p class="post__subtitulo">' + esc(post.subtitulo) + '</p>' : '') +
      (meta ? '<p class="post__meta">' + esc(meta) + '</p>' : '') +
      blocoCompartilhar('') +
      figura(post.hero, 'post__figura--hero') +
      '<div class="post__corpo">' + (post.blocos || []).map(bloco).join('') + '</div>' +
      ((post.tags && post.tags.length) ? '<div class="post__tags">' + post.tags.map(function (t) { return '<span class="post__tag">#' + esc(t) + '</span>'; }).join('') + '</div>' : '') +
      blocoCompartilhar('post__rodape-artigo');

    ligarCompartilhar(post);
    ligarVideos();
    carregarImagensProdutos(post);
    vejaTambem();
  }

  function vejaTambem() {
    fetch('/assets/dados/blog/posts.json')
      .then(function (r) { return r.ok ? r.json() : []; })
      .then(function (lista) {
        var outros = lista.filter(function (p) { return p.slug !== slug; });
        // quem tem imagem vem primeiro; depois, os mais recentes (sem data vai para o fim)
        outros.sort(function (a, b) {
          return (b.imagem ? 1 : 0) - (a.imagem ? 1 : 0) || String(b.data || "").localeCompare(String(a.data || ""));
        });
        outros = outros.slice(0, 4);
        if (!outros.length) return;
        document.getElementById('post-veja-lista').innerHTML = outros.map(function (p) {
          return '<a class="post__card" href="/blog/' + encodeURIComponent(p.slug) + '">' +
            (p.imagem ? '<img class="post__card-imagem" src="' + esc(p.imagem) + '" alt="" loading="lazy">' : '') +
            '<span class="post__card-degrade"></span>' +
            '<span class="post__card-conteudo"><span class="post__card-titulo">' + esc(p.titulo) + '</span>' +
            (p.resumo ? '<span class="post__card-texto">' + esc(p.resumo) + '</span>' : '') +
            '<span class="post__card-link">Ler Mais</span></span></a>';
        }).join('');
        document.getElementById('post-veja-tambem').hidden = false;
      })
      .catch(function () {});
  }

  function naoEncontrado() {
    document.getElementById('post-migalha').textContent = 'Conteúdo não encontrado';
    artigo.innerHTML = '<p class="post__vazio">Não encontramos este conteúdo. <a href="/blog">Voltar ao Blog VONDER</a></p>';
  }

  if (!slug) { naoEncontrado(); return; }
  fetch('/assets/dados/blog/' + encodeURIComponent(slug) + '.json')
    .then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); })
    .then(montar)
    .catch(naoEncontrado);
})();
