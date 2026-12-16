/* Produto: foto com zoom, miniaturas, descrição, abas, fichas, visão 360°, mídia e carrosséis de produtos.
   Dados: API /api/produto?codigo_ovd= e /api/produto/lista (só existem no iniciar.ps1), /assets/dados/grupos.json
   e o produto guardado pela lista no sessionStorage ("vonder:produtos"), que mostra nome e foto antes da API responder. */
(function () {
  var esc = VonderUtil.esc;
  var codigo = decodeURIComponent(location.pathname.split('/').filter(Boolean).pop() || '');
  var $ = function (id) { return document.getElementById(id); };

  /* ---------- Funções de apoio ---------- */
  function limpar(t) { return String(t == null ? '' : t).replace(/<br\s*\/?>/gi, ' ').replace(/<[^>]+>/g, '').replace(/\b(\d{2})\.(\d{2})\.(\d{3})\.(\d{3})\b/g, '$1$2$3$4').replace(/\s+/g, ' ').trim(); }
  function formatarCodigo(c) {
    c = String(c == null ? '' : c);
    return c;   // sem pontos: copiar e colar em outros sistemas
  }
  function porPrefixo(dados, prefixo) {   // ex.: "Descrição", "Embalagem": { valor: "..." }
    var achado = Object.keys(dados || {}).filter(function (k) { return k.indexOf(prefixo) === 0; }).map(function (k) { return limpar(dados[k] && dados[k].valor); }).filter(Boolean)[0];
    return achado || '';
  }
  function detalhe(dados, nome) {
    var lista = (dados && (dados.detalhesTecnicos || dados.atributos)) || [];
    var a = lista.filter(function (x) { return x.nome && x.nome.trim() === nome; })[0];
    return limpar(a && a.valor);
  }
  function tipoArquivo(arquivo) {
    var ext = String(arquivo || '').split('?')[0].split('.').pop().toLowerCase();
    return /^(xlsx?|csv)$/.test(ext) ? 'xlsx' : /^html?$/.test(ext) ? 'html' : /^(jpe?g|png|webp)$/.test(ext) ? 'jpg' : ext === 'pdf' ? 'pdf' : 'arquivo';
  }
  function idYoutube(url) { var m = String(url || '').match(/(?:youtu\.be\/|v=|embed\/)([\w-]{11})/); return m ? m[1] : null; }
  function api(rota, consulta) {
    var p = new URLSearchParams({ idioma: 'ptBr' });
    Object.keys(consulta).forEach(function (k) { if (consulta[k] !== '' && consulta[k] != null) p.set(k, consulta[k]); });
    return fetch('/api/produto/' + rota + '?' + p).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); });
  }
  var nomes = {}, indiceNomes = null;
  var indice = [];
  function carregarNomes() {
    if (!indiceNomes) indiceNomes = fetch('/assets/dados/busca-indice.json').then(function (r) { return r.json(); })
      .then(function (d) { indice = d.p; d.p.forEach(function (p) { nomes[p[0]] = p[2]; }); }).catch(function () {});
    return indiceNomes;
  }
  function nomeProduto(p) {
    var nome = (p.nomeEcommerce || '').trim(), agr = (p.nomeAgrupamento || '').trim();
    return nome || (agr && agr.toLowerCase() !== 'produtos sem agrupamento' ? agr : nomes[p.codigoOvd] || formatarCodigo(p.codigoOvd));
  }
  function guardar(itens, grupoId) {
    try {
      var g = JSON.parse(sessionStorage.getItem('vonder:produtos') || '{}');
      itens.forEach(function (p) { if (p.codigoOvd) g[p.codigoOvd] = { produto: p, grupoId: grupoId }; });
      sessionStorage.setItem('vonder:produtos', JSON.stringify(g));
    } catch (e) {}
  }
  function lerSessao(c) { try { return JSON.parse(sessionStorage.getItem('vonder:produtos') || '{}')[c]; } catch (e) { return undefined; } }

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

  /* ---------- Estado ---------- */
  var info = lerSessao(codigo);
  var grupoId = info && info.grupoId;
  var grupos = [], dados = null, carregando = true, rel = null;
  var selId = null, descAberta = false;
  var swMini = null, swRel = null, swTambem = null;

  /* ---------- Valores derivados ---------- */
  function produto() { return (dados && dados.produto) || (info && info.produto) || null; }
  function nome() {
    var p = produto();
    if (!p) return carregando ? 'Carregando…' : 'Produto não encontrado';
    var base = nomeProduto(p), desc = porPrefixo(dados, 'Descri');
    // nome só com a variação ("0,8 mm - VONDER/TMX") não diz o que é o produto: usa a descrição completa
    return desc && (base === formatarCodigo(p.codigoOvd) || /^\d/.test(base) || (desc.length <= 200 && desc.toLowerCase().indexOf(String(base).toLowerCase()) === 0)) ? desc : base;
  }
  function imagens() { return ((dados && dados.imagens) || []).filter(function (i) { return i.imagem; }); }
  function foto3d() {
    var todas = ((dados && dados.ferramenta360) || []).concat(imagens());
    var a = todas.filter(function (i) { return i.foto3d && i.imagem; })[0];
    return a ? a.imagem : null;
  }
  function fotos() {
    var n = nome();
    var lista = imagens().filter(function (i) { return !i.foto3d && !/_(mercado|canais_digitais)_/.test(i.imagem); })
      .sort(function (a, b) { return (b.fotoPrincipal ? 1 : 0) - (a.fotoPrincipal ? 1 : 0) || a.ordem - b.ordem; })
      .map(function (i, k) { return { id: 'foto-' + k, src: i.imagem, alt: n + ' - foto ' + (k + 1) }; });
    if (lista.length) return lista;
    var p = produto();
    return p && p.imagem ? [{ id: 'principal', src: p.imagem, alt: n }] : [];
  }
  function descricao() {
    var n = nome();
    var norm = function (x) { return String(x).toLowerCase().replace(/\s+/g, ' ').trim(); };
    return [porPrefixo(dados, 'Descri'), detalhe(dados, 'Aplicações/dicas de uso'), detalhe(dados, 'Destaques/diferenciais')].filter(Boolean).filter(function (t) {
      var a = norm(t), b = norm(n);
      return !(a === b || (a.indexOf(b) === 0 && a.length - b.length < 15) || (b.indexOf(a) === 0 && b.length - a.length < 15));
    });
  }
  function cartao(item) { return { nome: nomeProduto(item), img: item.imagem, codigo: formatarCodigo(item.codigoOvd), href: '/produto/' + encodeURIComponent(item.codigoOvd) }; }

  /* ---------- Topo: trilha, foto, texto, miniaturas ---------- */
  function desenharTrilha() {
    var g = grupos.filter(function (i) { return String(i.idNivelArvore) === String(grupoId); })[0];
    var h = 'Página inicial &gt; Nossos produtos &gt; ';
    if (g) h += '<a href="' + esc(g.slug ? '/categorias-e-produtos/' + g.slug : '/categorias-e-produtos?grupo=' + g.idNivelArvore) + '">' + esc(g.valor) + '</a> &gt; ';
    $('prd-trilha').innerHTML = h + '<strong>' + esc(formatarCodigo(codigo)) + '</strong>';
  }
  function itemSelecionado(lista) { return lista.filter(function (i) { return i.id === selId; })[0] || lista[0]; }
  function desenharFoto() {
    var lista = fotos(), sel = itemSelecionado(lista), caixa = $('prd-foto');
    var h = sel ? '<img src="' + esc(sel.src) + '" alt="' + esc(sel.alt) + '">' : '';
    if (lista.length > 1) h += '<button type="button" class="prd-foto__seta prd-foto__seta--ant" aria-label="Foto anterior"></button><button type="button" class="prd-foto__seta prd-foto__seta--prox" aria-label="Próxima foto"></button>';
    caixa.innerHTML = h;
    caixa.querySelectorAll('.prd-foto__seta').forEach(function (b) {
      b.addEventListener('click', function () {
        var d = b.classList.contains('prd-foto__seta--ant') ? -1 : 1;
        selecionar(lista[(lista.indexOf(sel) + d + lista.length) % lista.length].id);
      });
    });
  }
  /* ---------- Compartilhar e ficha técnica ---------- */
  var ICONE_COMPARTILHAR = '<svg viewBox="0 0 24 24" width="20" height="20" aria-hidden="true"><path fill="currentColor" d="M18 16.08c-.76 0-1.44.3-1.96.77L8.91 12.7c.05-.23.09-.46.09-.7s-.04-.47-.09-.7l7.05-4.11c.54.5 1.25.81 2.04.81a3 3 0 1 0-3-3c0 .24.04.47.09.7L8.04 9.81C7.5 9.31 6.79 9 6 9a3 3 0 1 0 0 6c.79 0 1.5-.31 2.04-.81l7.12 4.16c-.05.21-.08.43-.08.65 0 1.61 1.31 2.92 2.92 2.92s2.92-1.31 2.92-2.92-1.31-2.92-2.92-2.92"/></svg>';
  function compartilhar(botao) {
    if (navigator.share) { navigator.share({ title: document.title, url: location.href }).catch(function () {}); return; }
    if (!navigator.clipboard) return;
    var rotulo = botao.querySelector('span');
    navigator.clipboard.writeText(location.href).then(function () {
      rotulo.textContent = 'Link copiado';
      botao.classList.add('is-copiado');
      setTimeout(function () { rotulo.textContent = 'Compartilhar'; botao.classList.remove('is-copiado'); }, 2000);
    }).catch(function () {});
  }
  // gera o PDF no próprio navegador e abre em nova guia
  var bibliotecas;
  function carregarPdf() {
    function script(nome) {
      return new Promise(function (ok, erro) {
        var el = document.createElement('script');
        el.src = '/assets/vendor/jspdf/' + nome;
        el.onload = ok; el.onerror = erro;
        document.head.appendChild(el);
      });
    }
    bibliotecas = bibliotecas || script('jspdf.umd.min.js').then(function () { return script('jspdf.plugin.autotable.min.js'); })
      .catch(function (e) { bibliotecas = null; throw e; });
    return bibliotecas;
  }
  // imagem (foto ou logo SVG) para JPEG; sem a imagem, a ficha sai sem ela
  function comoJpeg(src, fundo) {
    return new Promise(function (ok) {
      var img = new Image();
      img.onload = function () {
        var w = img.naturalWidth || 300, h = img.naturalHeight || 100, k = 900 / Math.max(w, h);
        var c = document.createElement('canvas'), x = c.getContext('2d');
        c.width = Math.round(w * k); c.height = Math.round(h * k);
        x.fillStyle = fundo; x.fillRect(0, 0, c.width, c.height);
        x.drawImage(img, 0, 0, c.width, c.height);
        try { ok({ dados: c.toDataURL('image/jpeg', 0.9), prop: c.width / c.height }); } catch (e) { ok(null); }
      };
      img.onerror = function () { ok(null); };
      img.src = src;
    });
  }
  // a fonte padrão do PDF não tem estes sinais
  function paraPdf(t) {
    return String(t).replace(/≥/g, '>=').replace(/≤/g, '<=').replace(/Ω/g, 'ohm').replace(/[″]/g, '"').replace(/[′]/g, "'").replace(/−/g, '-');
  }
  function abrirFicha() {
    var guia = window.open('', '_blank'); // aberta já no clique, senão o navegador bloqueia
    var p = produto(), cod = formatarCodigo(p ? p.codigoOvd : codigo), foto = fotos()[0];
    var embalagem = porPrefixo(dados, 'Embalagem').replace(/ e 1 trena de 5 m(?=\.)/, '');
    var atributos = ((dados && (dados.detalhesTecnicos || dados.atributos)) || []).filter(function (a) { return a.nome && limpar(a.valor) && !/^(Aplicações|Destaques)/.test(a.nome); });
    carregarPdf().then(function () {
      return Promise.all([comoJpeg('/assets/external/c9803a6eee-camada-1-1.svg', '#f5be00'), foto ? comoJpeg(foto.src.replace(/^https?:\/\/10\.1\.12\.100\/imagens\/Produtos\/Imagens\//, '/imagens-produto/'), '#fff') : null]);
    }).then(function (imgs) {
      var doc = new window.jspdf.jsPDF({ unit: 'mm', format: 'a4' }), M = 14, L = 182, y = M;
      doc.setProperties({ title: 'Ficha técnica ' + cod });
      function texto(t, tam, estilo, depois, cinza) {
        doc.setFont('helvetica', estilo || 'normal'); doc.setFontSize(tam); doc.setTextColor(cinza || 0);
        var alt = tam * 0.45;
        doc.splitTextToSize(paraPdf(t), L).forEach(function (linha) {
          if (y + alt > 283) { doc.addPage(); y = M; }
          doc.text(linha, M, y + alt * 0.75); y += alt;
        });
        y += depois;
      }
      function titulo(t) {
        if (y > 260) { doc.addPage(); y = M; }
        y += 3; texto(t, 13, 'bold', 1);
        doc.setDrawColor(245, 190, 0); doc.setLineWidth(0.6); doc.line(M, y, M + L, y); y += 3;
      }
      doc.setFillColor(245, 190, 0); doc.rect(M, y, L, 14, 'F');
      if (imgs[0]) doc.addImage(imgs[0].dados, 'JPEG', M + 4, y + 3, 8 * imgs[0].prop, 8);
      doc.setFont('helvetica', 'bold'); doc.setFontSize(11); doc.text('Ficha técnica do produto', M + L - 4, y + 8.5, { align: 'right' });
      y += 19;
      texto(nome(), 17, 'bold', 2);
      texto('Código: ' + cod, 11, 'normal', 4, 90);
      if (imgs[1]) {
        var h = Math.min(75, L / imgs[1].prop), w = h * imgs[1].prop;
        doc.addImage(imgs[1].dados, 'JPEG', M + (L - w) / 2, y, w, h); y += h + 5;
      }
      descricao().forEach(function (t) { texto(t, 11, 'normal', 3); });
      if (embalagem) { titulo('Conteúdo da embalagem'); texto(embalagem, 11, 'normal', 3); }
      if (atributos.length) {
        titulo('Detalhes técnicos');
        doc.autoTable({
          startY: y, margin: M, theme: 'striped', rowPageBreak: 'avoid',
          styles: { fontSize: 10, textColor: 0 }, columnStyles: { 0: { fontStyle: 'bold', cellWidth: 70 } },
          body: atributos.map(function (a) { return [paraPdf(String(a.nome).trim()), paraPdf(limpar(a.valor))]; })
        });
        y = doc.lastAutoTable.finalY + 6;
      }
      texto(location.href, 9, 'normal', 0, 120);
      var url = URL.createObjectURL(doc.output('blob'));
      if (guia) guia.location.href = url; else location.href = url;
    }).catch(function () {
      if (guia) guia.close();
      alert('Não foi possível gerar a ficha técnica. Tente novamente.');
    });
  }
  $('prd-info').addEventListener('click', function (e) {
    var b = e.target.closest('.prd-partilhar');
    if (!b) return;
    compartilhar(b);
  });

  $('prd-acordeao').addEventListener('click', function (e) {
    if (e.target.closest('.vnd-arq__ficha')) abrirFicha();
  });

  function desenharInfo() {
    var n = nome(), p = produto(), lista = descricao(), LIM = 650;
    var longo = lista.reduce(function (a, t) { return a + t.length; }, 0) > LIM;
    var partes = lista;
    if (longo && !descAberta) {
      var sobra = LIM;
      partes = lista.reduce(function (acc, t) {
        if (sobra <= 0) return acc;
        if (t.length <= sobra) { acc.push(t); sobra -= t.length; return acc; }
        var corte = t.slice(0, sobra), espaco = corte.lastIndexOf(' ');
        acc.push((espaco > sobra * 0.6 ? corte.slice(0, espaco) : corte).replace(/[\s,;:.\-–]+$/, '') + '…');
        sobra = 0;
        return acc;
      }, []);
    }
    var h = '<h1 class="prd-info__nome">' + esc(n) + '</h1><div class="prd-info__codigo">Código: ' + esc(formatarCodigo(p ? p.codigoOvd : codigo)) + '<button type="button" class="prd-partilhar" title="Compartilhar">' + ICONE_COMPARTILHAR + '<span aria-live="polite">Compartilhar</span></button></div>';
    h += partes.map(function (t) { return '<p class="prd-info__texto">' + esc(t) + '</p>'; }).join('');
    if (longo) h += '<button type="button" class="prd-info__mais">' + (descAberta ? 'Ler menos' : 'Ler mais') + '</button>';
    var comparavel = detalhe(dados, 'Tipo de motor da lavadora de alta pressão') && detalhe(dados, 'Linha');
    $('prd-info').innerHTML = h;
    if (comparavel) ligarComparacao();
    else if (detalhe(dados, 'Capacidade do mandril')) conferirBateria();
    var mais = $('prd-info').querySelector('.prd-info__mais');
    if (mais) mais.addEventListener('click', function () { descAberta = !descAberta; desenharInfo(); });
    document.title = n + ' (' + formatarCodigo(p ? p.codigoOvd : codigo) + ') – VONDER';
    seoMeta('og:title', document.title);
    seoCanonical('/produto/' + encodeURIComponent(codigo));
    if (dados && p) {
      var resumo = (descricao()[0] || n).slice(0, 300);
      var fts = fotos().map(function (f) { return location.origin + f.src.replace(/^https?:\/\/[^\/]+/, ''); }).slice(0, 5);
      seoMeta('description', resumo); seoMeta('og:description', resumo);
      if (fts[0]) seoMeta('og:image', fts[0]);
      seoJsonLd({ '@context': 'https://schema.org', '@type': 'Product', name: n, sku: String(p.codigoOvd), mpn: formatarCodigo(p.codigoOvd), description: resumo,
        image: fts, brand: { '@type': 'Brand', name: 'VONDER' }, url: location.origin + '/produto/' + encodeURIComponent(codigo) });
    }
  }
  function desenharMiniaturas() {
    var lista = fotos(), caixa = $('prd-miniaturas');
    if (swMini) { swMini.destroy(true, true); swMini = null; }
    caixa.hidden = lista.length === 0;
    if (!lista.length) return;
    var sel = itemSelecionado(lista);
    caixa.querySelector('.swiper-wrapper').innerHTML = lista.map(function (i) {
      return '<div class="swiper-slide"><div class="prd-mini' + (i.id === sel.id ? ' is-ativa' : '') + '" data-id="' + esc(i.id) + '"><img src="' + esc(i.src) + '" alt="' + esc(i.alt) + '" loading="lazy" decoding="async"></div></div>';
    }).join('');
    swMini = new Swiper(caixa.querySelector('.swiper'), { grabCursor: true, rewind: true, slidesPerView: 'auto', spaceBetween: 16 });
    caixa.querySelector('.prd-seta--esq').onclick = function () { swMini.slidePrev(); };
    caixa.querySelector('.prd-seta--dir').onclick = function () { swMini.slideNext(); };
    caixa.querySelectorAll('.prd-mini').forEach(function (m) { m.addEventListener('click', function () { selecionar(m.getAttribute('data-id')); }); });
  }
  function selecionar(id) {
    selId = id;
    var lista = fotos(), sel = itemSelecionado(lista);
    desenharFoto();
    document.querySelectorAll('.prd-mini').forEach(function (m) { m.classList.toggle('is-ativa', m.getAttribute('data-id') === sel.id); });
    if (swMini) { var k = lista.indexOf(sel); if (k >= 0 && !swMini.destroyed) swMini.slideTo(k); }
  }
  // zoom da foto com o mouse
  $('prd-foto').addEventListener('mousemove', function (e) {
    var c = e.currentTarget;
    c.classList.toggle('vnd-zoom', !e.target.closest('.prd-foto__seta'));
    var r = c.getBoundingClientRect();
    c.style.setProperty('--zx', (e.clientX - r.left) / r.width * 100 + '%');
    c.style.setProperty('--zy', (e.clientY - r.top) / r.height * 100 + '%');
  });
  $('prd-foto').addEventListener('mouseleave', function (e) { e.currentTarget.classList.remove('vnd-zoom'); });

  /* ---------- Comparação com outros modelos (lavadoras); os dados só são buscados quando a seção se aproxima ---------- */
  // comparação e Mídia Enriquecida estão em estudo: só aparecem na cópia da página, em /previa-produto/<código>
  var EM_ESTUDO = /^\/previa-produto\//.test(location.pathname);
  var comparacaoLigada = false, bateriaConferida = false;
  // furadeiras a bateria: o produto não informa a categoria, então confere se o código está na lista dela
  function conferirBateria() {
    if (!EM_ESTUDO || bateriaConferida) return;
    bateriaConferida = true;
    (function pagina(n) {
      fetch('/api/produto/lista?idioma=ptBr&tipoOrdenacao=alfAsc&pagina=' + n + '&' + window.VonderCategorias.bateria).then(function (r) { return r.json(); }).then(function (j) {
        if ((j.data || []).some(function (p) { return p.codigoOvd === codigo; })) {
          var secao = $('prd-sec-comparar');
          secao.querySelector('.prd-sub').innerHTML = 'Escolha os modelos que<br>quer ver lado a lado.';
          ligarComparacao('bateria');
        } else if (j.paginacao && j.paginacao.temProxima) pagina(n + 1);
      }).catch(function () {});
    })(0);
  }
  function ligarComparacao(tipo) {
    if (!EM_ESTUDO || comparacaoLigada) return;
    comparacaoLigada = true;
    var secao = $('prd-sec-comparar');
    secao.hidden = false;
    var olho = new IntersectionObserver(function (vistos) {
      if (!vistos[0].isIntersecting) return;
      olho.disconnect();
      window.VonderComparar(codigo, tipo);
    }, { rootMargin: '600px' });
    olho.observe(secao);
  }

  /* ---------- Mídia enriquecida em HTML própria do produto (assets/midia/<código>.html) ----------
     Quando existe, ocupa a seção "Mídia enriquecida" no lugar dos vídeos. */
  var midiaRica = '';
  if (EM_ESTUDO && /^\d+$/.test(codigo)) fetch('/assets/midia/' + codigo + '.html').then(function (r) { return r.ok ? r.text() : ''; }).then(function (html) {
    if (html.indexOf('class="mev"') < 0) return;
    midiaRica = html;
    desenharAbas();
  }).catch(function () {});

  /* ---------- Fichas ---------- */
  var ROTULOS = [
    { label: 'Conteúdo da embalagem', icone: '/assets/produto/exp-1.svg' },
    { label: 'Detalhes técnicos', icone: '/assets/produto/exp-2.svg' },
    { label: 'Arquivos para download', icone: '/assets/produto/exp-3.svg' },
    { label: 'Conteúdo para web', icone: '/assets/produto/exp-4.svg' }
  ];
  function cartaoHtml(conteudo) { return '<div class="vnd-ficha-cartao">' + conteudo + '</div>'; }
  function link(href, rotulo) { return '<a href="' + esc(href) + '" target="_blank" rel="noreferrer">' + esc(rotulo) + '</a>'; }
  function conteudoFicha() {
    if (!dados) return null;
    var embalagem = porPrefixo(dados, 'Embalagem');
    // O cadastro cita uma trena que não vem no kit (6001200238). Remover quando o cadastro for corrigido.
    if (embalagem) embalagem = embalagem.replace(/ e 1 trena de 5 m(?=\.)/, '');
    var atributos = (dados.detalhesTecnicos || dados.atributos || []).filter(function (a) { return a.nome && limpar(a.valor); });
    var arquivos = (dados.arquivos || []).filter(function (i) { return i.arquivo; });
    var midias = dados.midiasEnrriquecidas || dados.midias || [];
    var extras = (dados.certificados || []).concat(dados.informativos || []).map(function (i) { return { href: i.arquivo || i.url || i.imagem, rotulo: i.tipo || i.nome || i.titulo || 'Documento' }; }).filter(function (i) { return i.href; });
    var web = midias.map(function (m) {
      var id = idYoutube(m.arquivo);
      return id ? '<iframe class="prd-web-video" src="https://www.youtube.com/embed/' + id + '" title="' + esc(m.tipo || 'Vídeo') + '" allowfullscreen></iframe>' : '<div class="prd-web-item">' + link(m.arquivo, m.tipo || m.arquivo) + '</div>';
    }).concat(extras.map(function (x) { return '<div class="prd-web-item">' + link(x.href, x.rotulo) + '</div>'; }));
    var r = {};
    r['Conteúdo da embalagem'] = cartaoHtml(esc(embalagem || 'Sem informações sobre o conteúdo da embalagem.'));
    r['Detalhes técnicos'] = atributos.length ? '<div class="vnd-ficha-colunas">' + atributos.map(function (a) { return '<div class="vnd-ficha-cartao"><strong>' + esc(String(a.nome).trim()) + ':</strong> ' + esc(limpar(a.valor)) + '</div>'; }).join('') + '</div>' : cartaoHtml('Sem detalhes técnicos.');
    r['Arquivos para download'] = '<div class="vnd-arq"><button type="button" class="vnd-arq__item vnd-arq__ficha"><img src="/assets/icons/arquivo-pdf.svg" alt="" width="64" height="72"><span>Ficha técnica</span></button>' + arquivos.map(function (i) {
      return '<a class="vnd-arq__item" href="' + esc(i.arquivo) + '" target="_blank" rel="noreferrer"><img src="/assets/icons/arquivo-' + tipoArquivo(i.arquivo) + '.svg" alt="" width="64" height="72"><span>' + esc(i.tipo || i.arquivo.split('/').pop()) + '</span></a>';
    }).join('') + '</div>';
    r['Conteúdo para web'] = cartaoHtml(web.length ? web.join('') : 'Nenhum conteúdo disponível.');
    return r;
  }
  var abertoFicha = null;
  function desenharAcordeao() {
    var c = conteudoFicha();
    $('prd-acordeao').innerHTML = ROTULOS.map(function (r) {
      var a = abertoFicha === r.label;
      return '<div class="prd-acordeao__item' + (a ? ' is-aberto' : '') + '"><button type="button" class="prd-acordeao__cab" data-rotulo="' + esc(r.label) + '" aria-expanded="' + a + '"><span>' + esc(r.label) + '</span><img src="' + r.icone + '" alt=""></button>' +
        '<div class="prd-acordeao__painel" aria-hidden="' + !a + '"><div><div class="prd-acordeao__corpo">' + (c ? c[r.label] : cartaoHtml('Informações indisponíveis para este produto.')) + '</div></div></div></div>';
    }).join('');
  }
  $('prd-acordeao').addEventListener('click', function (e) {
    var cab = e.target.closest('.prd-acordeao__cab');
    if (!cab) return;
    var rotulo = cab.getAttribute('data-rotulo');
    var y0 = cab.getBoundingClientRect().top, ini = performance.now();
    abertoFicha = abertoFicha === rotulo ? null : rotulo;
    document.querySelectorAll('.prd-acordeao__item').forEach(function (it) {
      var a = it.querySelector('.prd-acordeao__cab').getAttribute('data-rotulo') === abertoFicha;
      it.classList.toggle('is-aberto', a);
      it.querySelector('.prd-acordeao__cab').setAttribute('aria-expanded', a);
      it.querySelector('.prd-acordeao__painel').setAttribute('aria-hidden', !a);
    });
    // mantém o cabeçalho clicado no mesmo lugar enquanto os outros painéis abrem/fecham
    (function seguir() {
      var d = cab.getBoundingClientRect().top - y0;
      if (Math.abs(d) > 1) window.scrollBy(0, d);
      if (performance.now() - ini < 900) requestAnimationFrame(seguir);
    })();
  });

  /* ---------- Abas (Características / 360° / Mídia) ---------- */
  var travaAba = 0, abasAtuais = [];
  function desenharAbas() {
    var midias = ((dados && (dados.midiasEnrriquecidas || dados.midias)) || []).filter(function (m) { return m.arquivo; });
    var f3 = foto3d();
    abasAtuais = [{ id: 'car', rotulo: 'Características do produto', sec: 'prd-sec-car' }];
    if (f3) abasAtuais.push({ id: '360', rotulo: 'Ferramenta 360°', sec: 'prd-sec-360' });
    var temMidia = midiaRica || midias.length;
    if (temMidia) abasAtuais.push({ id: 'midia', rotulo: 'Mídia enriquecida', sec: 'prd-sec-midia' });
    $('prd-sec-360').hidden = !f3;
    $('prd-sec-midia').hidden = !temMidia;
    var barra = $('prd-abas');
    barra.hidden = abasAtuais.length < 2;
    barra.innerHTML = abasAtuais.map(function (a, k) { return '<button type="button" class="prd-aba" role="tab" data-aba="' + a.id + '" aria-selected="' + (k === 0) + '">' + esc(a.rotulo) + '</button>'; }).join('');
    var caixa = $('prd-midias');
    caixa.classList.toggle('is-rica', !!midiaRica);
    if (midiaRica) {
      caixa.setAttribute('data-mp-ignorar', '');
      caixa.innerHTML = midiaRica;
      $('prd-sec-midia').querySelector('.prd-sub').textContent = 'Conheça o produto em detalhes';
    } else caixa.innerHTML = midias.filter(function (m, i, arr) {
      var k = idYoutube(m.arquivo) || m.arquivo;
      return arr.findIndex(function (x) { return (idYoutube(x.arquivo) || x.arquivo) === k; }) === i;
    }).map(function (m) {
      var id = idYoutube(m.arquivo);
      return id ? '<iframe src="https://www.youtube.com/embed/' + id + '" title="' + esc(m.tipo || 'Vídeo') + '" loading="lazy" allowfullscreen></iframe>' : '<a href="' + esc(m.arquivo) + '" target="_blank" rel="noreferrer">' + esc(m.tipo || m.arquivo) + '</a>';
    }).join('');
    return f3;
  }
  function marcarAba(id) {
    document.querySelectorAll('.prd-aba').forEach(function (b) { b.setAttribute('aria-selected', b.getAttribute('data-aba') === id ? 'true' : 'false'); });
  }
  $('prd-abas').addEventListener('click', function (e) {
    var b = e.target.closest('.prd-aba');
    if (!b) return;
    var a = abasAtuais.filter(function (x) { return x.id === b.getAttribute('data-aba'); })[0];
    marcarAba(a.id);
    travaAba = Date.now() + 1200;
    $(a.sec).scrollIntoView({ behavior: 'smooth', block: 'start' });
  });
  var rolando = 0;
  document.addEventListener('scroll', function () {
    if (rolando || abasAtuais.length < 2) return;
    rolando = requestAnimationFrame(function () {
      rolando = 0;
      if (Date.now() < travaAba) return;
      var atual = abasAtuais[0].id;
      abasAtuais.forEach(function (a) { if ($(a.sec).getBoundingClientRect().top <= window.innerHeight * 0.4) atual = a.id; });
      marcarAba(atual);
    });
  }, { capture: true, passive: true });

  /* ---------- Carrosséis de produtos ---------- */
  // Mostra só uma voltagem de cada modelo: mesmo começo de código e mesmo nome, tirando a voltagem
  function umaVoltagem(itens) {
    var vistos = {};
    return itens.filter(function (c) {
      var cod = c.codigo.replace(/\D/g, ''), semV = c.nome.replace(/\b(110|127|220|230|240|380)(\s*\/\s*(127|220|230|240|380))?\s*V(olts)?\b~?/gi, '');
      // sem voltagem no nome, só máquinas (60 e 68): nos outros grupos o mesmo nome são tamanhos diferentes
      if (semV === c.nome && !/^(60|68)/.test(cod)) return true;
      var chave = cod.slice(0, 7) + semV.toLowerCase().replace(/vonder|[^a-z0-9à-ú]/g, '');
      return vistos[chave] ? false : (vistos[chave] = true);
    });
  }
  // Máquina (60 e 68) sem modelo nem medida no nome, como "Aspirador De Pó", não entra nos carrosséis
  function temModelo(c) {
    return !/^(60|68)/.test(c.codigo) || /\d{2}|\b(?!VONDER\b|PLUS\b)[A-Z]{3,}\b/.test(c.nome);
  }
  // Com poucos relacionados, completa com o mesmo grupo: primeiro o mesmo tipo de produto, depois os códigos mais próximos
  function completar(itens) {
    var atual = indice.filter(function (p) { return p[0] === codigo; })[0];
    if (!atual) return itens;
    function tipo(n) { return String(n).toLowerCase().split(/[\s\/,]+/)[0].replace(/(es|s)$/, ''); }
    function perto(p) { var i = 0; while (i < 10 && p[0][i] === codigo[i]) i++; return (tipo(p[2]) === tipo(atual[2]) ? 100 : 0) + i; }
    var ja = {};
    itens.forEach(function (c) { ja[c.codigo] = true; });
    return itens.concat(indice.filter(function (p) { return p[4] === atual[4] && p[0].slice(0, 7) !== codigo.slice(0, 7) && !ja[formatarCodigo(p[0])]; })
      .sort(function (a, b) { return perto(b) - perto(a); })
      .map(function (p) { return { nome: p[2], img: '/imagens-produto/' + p[1] + '_principal.jpg', codigo: formatarCodigo(p[0]), href: '/produto/' + p[0] }; }));
  }
  function desenharCards(idSecao, idCards, itens, ref) {
    itens = umaVoltagem(itens.filter(temModelo));
    var sec = $(idSecao), cont = $(idCards);
    if (ref.sw) { ref.sw.destroy(true, true); ref.sw = null; }
    sec.hidden = !itens.length;
    if (!itens.length) return;
    cont.innerHTML = '<button class="prd-cards__seta prd-cards__seta--esq" type="button" aria-label="Anterior"><img src="/assets/external/6f9e2f3e24-camada-1-2.svg" alt=""></button><div class="swiper prd-cards__swiper"><div class="swiper-wrapper">' +
      itens.map(function (c) {
        return '<div class="swiper-slide"><a class="prd-card" href="' + esc(c.href) + '"><img src="' + esc(c.img || '') + '" alt="' + esc(c.nome) + '" loading="lazy" decoding="async"><div class="prd-card__texto"><p class="prd-card__nome">' + esc(c.nome) + '</p><div class="prd-card__codigo">' + esc(c.codigo) + '</div></div></a></div>';
      }).join('') + '</div></div><button class="prd-cards__seta prd-cards__seta--dir" type="button" aria-label="Próximo"><img src="/assets/external/92d70a56d1-camada-1-3.svg" alt=""></button>';
    ref.sw = new Swiper(cont.querySelector('.swiper'), { grabCursor: true, rewind: true, slidesPerView: 1.5, spaceBetween: 16, breakpoints: { 480: { slidesPerView: 2 }, 640: { slidesPerView: 3 }, 1000: { slidesPerView: 4 }, 1200: { slidesPerView: 5 } } });
    cont.querySelector('.prd-cards__seta--esq').onclick = function () { ref.sw.slidePrev(); };
    cont.querySelector('.prd-cards__seta--dir').onclick = function () { ref.sw.slideNext(); };
  }
  var refRel = {}, refTambem = {};
  function desenharRelacionados() {
    var proprios = dados && dados.produtosRelacionados && dados.produtosRelacionados.length ? dados.produtosRelacionados.filter(function (i) { return i.codigoOvd; }).map(cartao) : null;
    var lista = (proprios || (rel ? rel.relacionados : [])).filter(temModelo);
    if (umaVoltagem(lista).length < 10) lista = umaVoltagem(completar(lista).filter(temModelo)).slice(0, 10);
    desenharCards('prd-rel', 'prd-cards-rel', lista, refRel);
    var tambem = rel ? rel.tambem : [];
    // Quem chega por link direto não traz a listagem: completa com outros do mesmo grupo, sem repetir os relacionados
    if (!tambem.length) {
      var acima = {};
      lista.forEach(function (c) { acima[c.codigo] = true; });
      tambem = umaVoltagem(completar(lista).filter(temModelo)).filter(function (c) { return !acima[c.codigo]; }).slice(0, 15);
    }
    desenharCards('prd-tambem', 'prd-cards-tambem', tambem, refTambem);
  }

  /* ---------- Visão 360° (CI360): recorta a imagem de 6×3 quadros, tira o fundo e põe sombra ---------- */
  var destruir360 = null;
  function iniciar360(imagem) {
    var quadro = $('prd-360');
    quadro.innerHTML = '<div class="prd-360__quadro"><div class="prd-360__msg">Carregando visualização 360°…</div><div class="prd-360__ci"></div></div>';
    var msg = quadro.querySelector('.prd-360__msg'), caixa = quadro.querySelector('.prd-360__ci');
    var ativo = true, urls = [], id = '';
    var COLUNAS = 6, LINHAS = 3;
    var origem = imagem.replace(/^https?:\/\/10\.1\.12\.100\/imagens\/Produtos\/Imagens\//, '/imagens-produto/');

    function biblioteca() {
      if (window.CI360) return Promise.resolve();
      return new Promise(function (ok, erro) {
        var s = document.querySelector('script[data-ci360]');
        if (!s) { s = document.createElement('script'); s.src = '/assets/vendor/ci360/360-view.min.js'; s.dataset.ci360 = '1'; document.head.appendChild(s); }
        s.addEventListener('load', ok); s.addEventListener('error', erro);
      });
    }
    function sprite() {
      return new Promise(function (ok, erro) { var i = new Image(); i.crossOrigin = 'anonymous'; i.onload = function () { ok(i); }; i.onerror = erro; i.src = origem; });
    }
    // fundo branco ligado às bordas vira transparente; devolve a caixa do objeto
    function tirarFundo(img) {
      var d = img.data, W = img.width, H = img.height, vis = new Uint8Array(W * H), pilha = new Int32Array(W * H), topo = 0;
      function fundo(p) { var i = p * 4; return d[i] >= 246 && d[i + 1] >= 246 && d[i + 2] >= 246; }
      function empurra(p) { if (vis[p] || !fundo(p)) return; vis[p] = 1; pilha[topo++] = p; }
      for (var x = 0; x < W; x++) { empurra(x); empurra((H - 1) * W + x); }
      for (var y = 0; y < H; y++) { empurra(y * W); empurra(y * W + W - 1); }
      while (topo) {
        var p = pilha[--topo], px = p % W;
        d[p * 4 + 3] = 0;
        if (px > 0) empurra(p - 1);
        if (px < W - 1) empurra(p + 1);
        if (p >= W) empurra(p - W);
        if (p < W * H - W) empurra(p + W);
      }
      var x0 = W, x1 = -1, y1 = -1;
      for (var yy = 0; yy < H; yy += 2) for (var xx = 0; xx < W; xx += 2) if (!vis[yy * W + xx]) { if (xx < x0) x0 = xx; if (xx > x1) x1 = xx; if (yy > y1) y1 = yy; }
      return x1 < 0 ? null : { x0: x0, x1: x1, y1: y1 };
    }
    function sombra(c, b, H) {
      if (!b) return;
      var cx = (b.x0 + b.x1) / 2, rx = (b.x1 - b.x0) * 0.45, ry = Math.max(6, rx * 0.14), cy = Math.min(H - ry * 0.5, b.y1 + ry * 0.2);
      c.save(); c.translate(cx, cy); c.scale(1, ry / rx);
      var g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
      g.addColorStop(0, 'rgba(0,0,0,.45)'); g.addColorStop(0.6, 'rgba(0,0,0,.18)'); g.addColorStop(1, 'rgba(0,0,0,0)');
      c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, Math.PI * 2); c.fill(); c.restore();
    }
    // acha o objeto dentro de um quadro (em escala 1/4) para centralizar e dimensionar
    function medir(img) {
      var k = 4, W = Math.round(img.naturalWidth / k), H = Math.round(img.naturalHeight / k), c = document.createElement('canvas');
      c.width = W; c.height = H;
      var x = c.getContext('2d', { willReadFrequently: true });
      x.fillStyle = '#fff'; x.fillRect(0, 0, W, H); x.drawImage(img, 0, 0, W, H);
      var d = x.getImageData(0, 0, W, H).data, cw = W / COLUNAS, ch = H / LINHAS, x0 = cw, x1 = -1, y0 = ch, y1 = -1;
      for (var y = 0; y < H; y++) for (var px = 0; px < W; px++) {
        var i = (y * W + px) * 4;
        if (d[i] + d[i + 1] + d[i + 2] < 690) { var lx = px % cw, ly = y % ch; if (lx < x0) x0 = lx; if (lx > x1) x1 = lx; if (ly < y0) y0 = ly; if (ly > y1) y1 = ly; }
      }
      return x1 < 0 ? null : { cx: (x0 + x1) / 2 * k, cy: (y0 + y1) / 2 * k, alto: (y1 - y0) * k, ancho: (x1 - x0) * k };
    }
    function recortar(img) {
      var cel = window.innerWidth <= 600, W = cel ? 960 : 1600, H = cel ? 768 : 640;
      var largura = Math.round(img.naturalWidth / COLUNAS), altura = Math.round(img.naturalHeight / LINHAS), m = medir(img);
      var Lq = m ? Math.min(largura, Math.max(largura * 0.3, Math.max(m.ancho, m.alto) * 1.15)) : largura;
      var ox = m ? Math.min(Math.max(m.cx - Lq / 2, 0), largura - Lq) : 0;
      var oy = m ? Math.min(Math.max(m.cy - Lq / 2, 0), altura - Lq) : 0;
      var s = m ? Math.min(cel ? 2.4 : 1.3, W * (cel ? 0.9 : 0.6) / m.ancho, H * (cel ? 0.8 : 0.72) / m.alto) : H / largura;
      var desl = m ? Math.max(0, Math.min(H * 0.06, H * 0.47 - m.alto * s / 2)) : 0;
      var dx = m ? W / 2 - (m.cx - ox) * s : (W - H) / 2, dy = m ? H / 2 + desl - (m.cy - oy) * s : 0, D = Lq * s;
      var meta;
      if (m) { var f = Math.min(1, Math.max(0.4, m.ancho * s / W * 1.5)), base = (H / 2 + desl + m.alto * s / 2) / H; meta = { f: f, b: Math.max(0, (1 - base - f * 0.1483 * W / H / 2) * 100) }; }
      else meta = { f: 1, b: 5 };
      var tela = document.createElement('canvas'), final = document.createElement('canvas');
      tela.width = final.width = W; tela.height = final.height = H;
      var ctx = tela.getContext('2d', { willReadFrequently: true }), fctx = final.getContext('2d');
      return Promise.all(Array.from({ length: COLUNAS * LINHAS }, function (_, i) {
        return new Promise(function (ok, erro) {
          ctx.fillStyle = '#fff'; ctx.fillRect(0, 0, W, H);
          ctx.drawImage(img, i % COLUNAS * largura + ox, Math.floor(i / COLUNAS) * altura + oy, Lq, Lq, dx, dy, D, D);
          var dados_ = ctx.getImageData(0, 0, W, H), caixaObj = tirarFundo(dados_);
          ctx.putImageData(dados_, 0, 0);
          fctx.clearRect(0, 0, W, H); sombra(fctx, caixaObj, H); fctx.drawImage(tela, 0, 0);
          final.toBlob(function (b) { b ? ok(URL.createObjectURL(b)) : erro(new Error('recorte')); }, 'image/webp', 0.92);
        });
      })).then(function (l) { l.meta = meta; return l; });
    }
    Promise.all([biblioteca(), sprite()]).then(function (r) { return recortar(r[1]); }).then(function (lista) {
      if (!ativo) { lista.forEach(function (u) { URL.revokeObjectURL(u); }); return; }
      urls = lista;
      caixa.style.setProperty('--anel-w', lista.meta.f * 100 + '%');
      caixa.style.setProperty('--anel-b', lista.meta.b + '%');
      id = caixa.id = 'ci360-ferramenta';
      window.CI360.init(caixa, { imageListX: urls, autoplay: true, playOnce: true, speed: 60, draggable: true, swipeable: true, inertia: false, bottomCircle: true, zoomControls: true, zoomControlsPosition: 'bottom-right', initialIconShown: false, fullscreen: false, hints: false });
      msg.remove();
    }).catch(function () { if (ativo) msg.textContent = 'Não foi possível carregar a visualização 360°.'; });
    return function () {
      ativo = false;
      try { if (id && window.CI360) window.CI360.destroy(id); } catch (e) {}
      urls.forEach(function (u) { URL.revokeObjectURL(u); });
    };
  }

  /* ---------- Desenho geral ---------- */
  var ultima360 = null;
  function desenhar() {
    desenharTrilha();
    desenharFoto();
    desenharInfo();
    desenharMiniaturas();
    desenharAcordeao();
    var f3 = desenharAbas();
    if (f3 !== ultima360) {
      if (destruir360) { destruir360(); destruir360 = null; }
      ultima360 = f3;
      if (f3) destruir360 = iniciar360(f3);
    }
    desenharRelacionados();
  }

  /* ---------- Dados ---------- */
  desenhar();
  fetch('/assets/dados/grupos.json').then(function (r) { return r.json(); }).then(function (l) { grupos = l; desenharTrilha(); }).catch(function () {});
  fetch('/api/produto?idioma=ptBr&codigo_ovd=' + encodeURIComponent(codigo)).then(function (r) {
    if (!r.ok) throw new Error('HTTP ' + r.status);
    return Promise.all([r.json(), carregarNomes()]);
  }).then(function (r) {
    var det = r[0].data && r[0].data.produto ? r[0].data : null;
    if (det) guardar(det.produtosRelacionados || [], grupoId);
    dados = det; carregando = false;
    desenhar();
  }).catch(function () { dados = null; carregando = false; desenhar(); });

  if (grupoId) {
    Promise.all([carregarNomes(), api('lista', { tipoOrdenacao: 'alfAsc', pagina: 0, grupoId: grupoId }), api('lista', { tipoOrdenacao: 'alfAsc', pagina: 1, grupoId: grupoId })]).then(function (r) {
      var todos = [].concat(r[1].data || [], r[2].data || []).filter(function (i) { return i.codigoOvd && i.codigoOvd !== codigo; });
      guardar(todos, grupoId);
      rel = { relacionados: todos.slice(0, 14).map(cartao), tambem: todos.slice(14).map(cartao) };
      desenharRelacionados();
    }).catch(function () {});
  }
  window.scrollTo(0, 0);
})();
