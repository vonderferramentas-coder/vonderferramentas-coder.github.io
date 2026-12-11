/* Comparador de modelos (lavadoras de alta pressão e furadeiras/parafusadeiras a bateria). Os modelos vêm da API (iniciar.ps1), pela categoria do cadastro:
   nada é escolhido à mão. Um modelo = uma coluna; as versões 127 V e 220 V ficam dentro dele.
   Dois usos: a página /comparar-lavadoras (com filtros) e o resumo dentro da página do produto
   (sem filtros: o produto atual e mais 3 parecidos, 5 itens), iniciado pelo produto.js.
   Furadeiras a bateria: em vez de filtros, a pessoa escolhe no "+" quais modelos quer ver (um código = uma coluna). */
window.VonderCategorias = {
  lavadora: 'grupoId=5013&subgrupoId=5456&categoriaId=7353',   // Lavadora de Alta Pressão
  bateria: 'grupoId=5013&subgrupoId=5389&categoriaId=6947'     // Furadeira e Parafusadeira a Bateria
};
window.VonderComparar = function (codigoDoProduto, tipo) {
  var esc = VonderUtil.esc;
  var escolha = tipo === 'bateria';
  var CATEGORIA = window.VonderCategorias[escolha ? 'bateria' : 'lavadora'];
  var LINHAS = ['Leve', 'Semiprofissional', 'Profissional'];        // campo "Linha" da ficha
  var resumo = !!codigoDoProduto;
  var atual = codigoDoProduto || new URLSearchParams(location.search).get('produto');
  var modelos = [], linha = escolha ? '' : 'Leve', tensao = escolha ? 'u' : '127', ordem = {};
  var $ = function (id) { return document.getElementById(id); };
  var rolagem = $('cmp-rolagem');

  function limpar(t) { return String(t == null ? '' : t).replace(/<[^>]+>/g, ' ').replace(/\s+/g, ' ').trim(); }
  function json(url) { return fetch(url).then(function (r) { if (!r.ok) throw new Error('HTTP ' + r.status); return r.json(); }); }
  function listar(pagina, itens) {
    return json('/api/produto/lista?idioma=ptBr&tipoOrdenacao=alfAsc&pagina=' + pagina + '&' + CATEGORIA).then(function (j) {
      itens = itens.concat(j.data || []);
      return j.paginacao && j.paginacao.temProxima ? listar(pagina + 1, itens) : itens;
    });
  }
  function ficha(item) {
    return json('/api/produto?idioma=ptBr&codigo_ovd=' + item.codigoOvd).then(function (j) {
      var d = j.data, campos = {};
      d.detalhesTecnicos.forEach(function (a) {
        var n = a.nome.trim(), v = limpar(a.valor);
        if (v) (campos[n] = campos[n] || []).push(v);   // "Potência" vem duas vezes (W e cv)
      });
      var foto = d.imagens.filter(function (i) { return i.fotoPrincipal; })[0] || d.imagens[0];
      return { codigo: item.codigoOvd, campos: campos, foto: foto ? foto.imagem : item.imagem };
    }).catch(function () { return null; });
  }
  function campo(v, n) { return (v.campos[n] || []).join(' · '); }
  function agrupar(fichas) {
    var porNome = {};
    fichas.filter(Boolean).forEach(function (f) {
      var nome = campo(f, 'Modelo'), t = (campo(f, 'Tensão (V)').match(/127|220/) || [])[0];
      if (!nome || !t) return;
      var m = porNome[nome] || (porNome[nome] = { nome: nome, linha: campo(f, 'Linha'), versoes: {} });
      m.versoes[t] = f;
    });
    return Object.keys(porNome).sort(function (a, b) { return a.localeCompare(b, 'pt-BR', { numeric: true }); }).map(function (n) { return porNome[n]; });
  }

  // "1.450 lbf/pol² - 100 bar - 10 MPa": o primeiro valor em destaque, os equivalentes embaixo
  function medida(t) {
    var p = t.split(' - ');
    return esc(p[0]) + (p.length > 1 ? '<small>' + esc(p.slice(1).join(' · ')) + '</small>' : '');
  }
  function simples(nome) { return function (v) { return esc(campo(v, nome)); }; }
  function duplo(nome) { return function (v) { return medida(campo(v, nome)); }; }
  var ITENS = [
    ['Pressão máxima', duplo('Pressão máxima de saída de água da lavadora de alta pressão')],
    ['Pressão nominal', duplo('Pressão nominal de saída de água')],
    ['Vazão máxima', duplo('Vazão máxima da lavadora de alta pressão')],
    ['Vazão nominal', duplo('Vazão nominal')],
    ['Potência', simples('Potência')],
    ['Motor', function (v) { var m = campo(v, 'Tipo de motor da lavadora de alta pressão').replace(/^Motor de /i, ''); return esc(m.charAt(0).toUpperCase() + m.slice(1)); }],
    ['Aplicação de detergente', simples('Dispositivo para aplicação de detergente da lavadora de alta pressão')],
    ['Material dos pistões', simples('Material dos pistões da bomba')],
    ['Cordão elétrico', simples('Comprimento do cordão elétrico')],
    ['Nível de ruído', function (v) { return esc(campo(v, 'Nível de ruído').replace('dB dB(A)', 'dB(A)')); }],
    ['Peso aproximado', simples('Massa aproximada (peso)')],
    ['Dimensões (A × L × P)', function (v) {
      var d = [campo(v, 'Altura'), campo(v, 'Largura'), campo(v, 'Profundidade')];
      return d.every(Boolean) ? esc(d.map(function (x) { return x.replace(/\s*mm$/, ''); }).join(' × ') + ' mm') : '';
    }],
    // a ressalva entre parênteses (locadoras) vai em letra menor
    ['Garantia', function (v) { return esc(campo(v, 'Garantia - E (CDC)')).replace(/Garantia (legal|contratual):\s*/g, function (_, t) { return t.charAt(0).toUpperCase() + t.slice(1) + ': '; }).replace(' + ', '<br>').replace(/\s*\(([^)]*)\)/, '<small>$1</small>'); }]
  ];

  // no resumo só estes aparecem até a pessoa abrir a comparação completa
  var NO_RESUMO = ['Pressão máxima', 'Vazão máxima', 'Potência', 'Motor', 'Peso aproximado'];

  /* ---------- Furadeiras e parafusadeiras a bateria ---------- */
  function voltagem(v) { return +((campo(v, 'Bateria').match(/([\d,]+)\s*V\b/) || [])[1] || '0').replace(',', '.'); }
  function carga(v) { return +((campo(v, 'Bateria').match(/([\d,]+)\s*Ah/) || [])[1] || '0').replace(',', '.'); }
  function bateria(v) {
    if (!voltagem(v)) return esc(campo(v, 'Bateria'));
    var ah = (campo(v, 'Bateria').match(/([\d,]+)\s*Ah/) || [])[1];
    return voltagem(v) + ' V' + (ah ? ' · ' + ah + ' Ah' : '') + '<small>Íons de lítio</small>';
  }
  if (escolha) {
    NO_RESUMO = ['Bateria', 'Mandril', 'Rotação', 'Impactos por minuto', 'Peso aproximado'];
    ITENS = [
      ['Bateria', bateria],
      ['Mandril', function (v) { return medida(campo(v, 'Capacidade do mandril')) + '<small>' + esc(campo(v, 'Tipo de mandril')) + '</small>'; }],
      ['Rotação', function (v) { return esc(campo(v, 'Rotações por minuto - rpm') || campo(v, 'Rotação da furadeira/parafusadeira')).replace(/\s+\/\s+/, '<br>'); }],
      ['Impactos por minuto', function (v) { return esc(campo(v, 'Impactos por minuto (ipm)')).replace(/\s+\/\s+/, '<br>'); }],
      ['Peso aproximado', simples('Massa aproximada (peso)')],
      ['Velocidade', simples('Tipo de velocidade')],
      ['Perfuração em aço', simples('Capacidade máxima de perfuração em aço')],
      ['Perfuração em madeira', simples('Capacidade máxima de perfuração em madeira')],
      ['Furação em concreto', simples('Capacidade de furação no concreto/alvenaria')],
      ['Carregador', function (v) { return esc(campo(v, 'Tensão de entrada').replace(/bivolt automático/i, 'bivolt')); }],
      ITENS[ITENS.length - 1]   // garantia
    ];
  }
  var aberta = !resumo;
  // no resumo eles vêm primeiro: o restante abre sempre abaixo, sem se misturar no meio
  if (resumo) ITENS.sort(function (a, b) { return (NO_RESUMO.indexOf(a[0]) < 0) - (NO_RESUMO.indexOf(b[0]) < 0); });
  // pressão máxima em lbf/pol², para escolher os modelos mais próximos do atual
  function pressao(m) { var v = m.versoes[tensao]; return v ? parseFloat(campo(v, 'Pressão máxima de saída de água da lavadora de alta pressão').replace(/\./g, '')) || 0 : 0; }

  function daLinha() { return modelos.filter(function (m) { return m.linha === linha; }); }
  function visiveis() {
    // na escolha manual começa só com o produto da página (ou vazio)
    if (!ordem[linha] && escolha) ordem[linha] = modelos.filter(eAtual).map(function (m) { return m.nome; });
    if (!ordem[linha]) {
      // o produto de onde a pessoa veio abre na primeira coluna
      var lista = daLinha().sort(function (a, b) { return eAtual(b) - eAtual(a); });
      if (resumo) {
        var base = pressao(lista[0]);
        lista = [lista[0]].concat(lista.slice(1).filter(function (m) { return m.versoes[tensao]; })
          .sort(function (a, b) { return Math.abs(pressao(a) - base) - Math.abs(pressao(b) - base); }).slice(0, 3));
      }
      ordem[linha] = lista.map(function (m) { return m.nome; });
    }
    return ordem[linha].map(function (n) { return modelos.filter(function (m) { return m.nome === n; })[0]; });
  }
  function eAtual(m) { return Object.keys(m.versoes).some(function (t) { return m.versoes[t].codigo === atual; }) ? 1 : 0; }

  function opcoes(caixa, lista, ativa, rotulo) {
    caixa.innerHTML = lista.map(function (v) {
      return '<button type="button" class="cmp__opcao' + (v === ativa ? ' is-ativa' : '') + '" aria-pressed="' + (v === ativa) + '" data-valor="' + v + '">' + rotulo(v) + '</button>';
    }).join('');
  }

  var arrastando = null;
  function desenhar() {
    var x = rolagem.scrollLeft;
    if (!resumo && !escolha) opcoes($('cmp-linhas'), LINHAS, linha, function (l) { return 'Linha ' + l + ' (' + modelos.filter(function (m) { return m.linha === l; }).length + ')'; });
    if (!resumo && !escolha) opcoes($('cmp-tensoes'), ['127', '220'], tensao, function (t) { return t + ' V'; });
    var colunas = visiveis().map(function (m) {
      var tem = !!m.versoes[tensao], outra = tensao === '127' ? '220' : '127';
      return { m: m, v: m.versoes[tensao] || m.versoes[outra], so: tem ? '' : outra, classe: (tem ? '' : ' is-indisponivel') + (eAtual(m) ? ' is-atual' : '') + (arrastando === m.nome ? ' is-arrastada' : '') };
    });
    // espaços "+" para adicionar modelos
    // completa a tela (4, 3 ou 2 colunas) com vagas; cheia, sobra sempre uma no fim para adicionar mais
    var naTela = parseInt(getComputedStyle(rolagem).getPropertyValue('--n'), 10) || 4;
    var vagas = escolha && colunas.length < modelos.length ? Math.min(Math.max(naTela - colunas.length, 1), modelos.length - colunas.length) : 0;
    var cabeca = colunas.map(function (c) {
      var n = esc(c.m.rotulo || c.m.nome), fixa = escolha && eAtual(c.m);
      return '<th scope="col" class="' + c.classe + '" data-modelo="' + esc(c.m.nome) + '">' +
        (fixa ? '<span class="cmp__arraste is-fixa">Você está vendo</span>' :
          '<button type="button" class="cmp__arraste" aria-label="Mover ' + n + ' (arraste ou use as setas do teclado)">⠿ arraste</button>') +
        (escolha && !fixa ? '<button type="button" class="cmp__tirar" aria-label="Tirar ' + n + ' da comparação">×</button>' : '') +
        '<div class="cmp__palco"><div class="cmp__foto' + (fixa ? ' is-fixa' : '') + '"><img src="' + esc(c.v.foto) + '" alt="Lavadora ' + n + '" draggable="false"></div>' +
        (c.so ? '<span class="cmp__selo">Somente em ' + c.so + ' V</span>' : '') + '</div>' +
        '<div class="cmp__nome">' + n + '</div><div class="cmp__codigo">Código: ' + esc(c.v.codigo) + '</div>' +
        '<a class="cmp__ver" href="/produto/' + encodeURIComponent(c.v.codigo) + '">Ver produto</a></th>';
    }).join('') + new Array(vagas + 1).join('<th class="cmp__vaga"><button type="button" class="cmp__mais"><span aria-hidden="true">+</span>Adicionar produto para comparação</button></th>');
    var vazias = new Array(vagas + 1).join('<td class="cmp__vaga" aria-hidden="true">—</td>');
    var corpo = ITENS.filter(function (item) { return aberta || NO_RESUMO.indexOf(item[0]) >= 0; }).map(function (item) {
      return '<tr><th scope="row" class="cmp__rotulo">' + item[0] + '</th>' + colunas.map(function (c) {
        return '<td class="' + c.classe + '" data-modelo="' + esc(c.m.nome) + '"><div class="cmp__valor"><span class="cmp__rotulo-cel">' + item[0] + '</span>' + (item[1](c.v) || '—') + '</div></td>';
      }).join('') + vazias + '</tr>';
    }).join('');
    rolagem.innerHTML = '<table class="cmp__tabela' + (escolha ? ' is-escolha' : '') + '" style="--qtd:' + (colunas.length + vagas) + '"><thead><tr><th class="cmp__rotulo"></th>' + cabeca + '</tr></thead><tbody>' + corpo + '</tbody></table>';
    rolagem.scrollLeft = x;
    setas();
    trilho.innerHTML = colunas.map(function (c) {
      return '<a class="cmp-fixo__item' + (c.so ? ' is-indisponivel' : '') + (eAtual(c.m) ? ' is-atual' : '') + '" href="/produto/' + encodeURIComponent(c.v.codigo) + '"><img src="' + esc(c.v.foto) + '" alt=""><span>' + esc(c.m.rotulo || c.m.nome) + '</span></a>';
    }).join('');
    fixar();
  }

  /* ---------- Barra reduzida: fica no alto enquanto a tabela passa; some junto com o fim dela ---------- */
  var fixo = document.createElement('div');
  fixo.className = 'cmp-fixo';
  fixo.hidden = true;
  fixo.setAttribute('data-mp-ignorar', '');
  fixo.innerHTML = '<div class="cmp-fixo__trilho"></div><div class="cmp-fixo__canto"></div>';
  if (!resumo) document.body.appendChild(fixo);
  var trilho = fixo.firstChild;
  function fixar() {
    var topo = rolagem.querySelector('thead'), cab = document.querySelector('header.cabecalho');
    if (!topo || resumo) return;
    // quando o cabeçalho do site volta (rolando para cima), a barra desce para baixo dele
    var y = cab && cab.classList.contains('cab-inteligente') && !cab.classList.contains('cab-escondido') ? cab.offsetHeight : 0;
    var r = rolagem.getBoundingClientRect();
    // entra assim que o nome do modelo encosta no alto, sem deixar um trecho sem identificação
    var nome = topo.querySelector('.cmp__nome');
    if (!nome) { fixo.hidden = true; return; }
    fixo.hidden = !(nome.getBoundingClientRect().top < y + 8 && r.bottom > y + 120);
    if (fixo.hidden) return;
    var rotulo = topo.querySelector('.cmp__rotulo').offsetWidth;
    fixo.style.top = y + 'px';
    fixo.style.left = r.left + 'px';
    fixo.style.width = r.width + 'px';
    var cols = topo.querySelectorAll('th[data-modelo]');
    [].forEach.call(trilho.children, function (item, i) { item.style.width = cols[i].getBoundingClientRect().width + 'px'; });
    trilho.style.marginLeft = (cols[0].getBoundingClientRect().left - r.left) + 'px';
    fixo.lastChild.style.width = rotulo + 'px';
  }
  addEventListener('scroll', fixar, { passive: true });
  addEventListener('resize', fixar);
  rolagem.addEventListener('scroll', fixar, { passive: true });
  var cabecalho = document.querySelector('header.cabecalho');
  if (cabecalho) new MutationObserver(fixar).observe(cabecalho, { attributes: true, attributeFilter: ['class'] });

  function setas() {
    var max = rolagem.scrollWidth - rolagem.clientWidth;
    $('cmp-ant').disabled = rolagem.scrollLeft <= 1;
    $('cmp-prox').disabled = rolagem.scrollLeft >= max - 1;
    $('cmp-setas').hidden = max <= 1;
  }
  function andar(d) {
    var col = rolagem.querySelector('thead th[data-modelo]') || rolagem.querySelector('.cmp__vaga');
    if (col) rolagem.scrollBy({ left: d * col.offsetWidth, behavior: 'smooth' });
  }
  function mover(nome, para) {
    var l = ordem[linha], de = l.indexOf(nome);
    // o produto da página fica sempre na primeira coluna
    var minimo = escolha && atual && modelos.some(eAtual) ? 1 : 0;
    if (para < minimo || para >= l.length || de === para) return;
    l.splice(de, 1);
    l.splice(para, 0, nome);
    redesenharComMovimento();
  }

  /* ---------- Movimento das colunas ---------- */
  var calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  function celulas(nome) { return [].filter.call(rolagem.querySelectorAll('[data-modelo]'), function (c) { return c.dataset.modelo === nome; }); }
  function cabecas() { return [].slice.call(rolagem.querySelectorAll('thead th[data-modelo]')); }
  // guarda onde cada coluna estava, redesenha e faz cada uma deslizar até o lugar novo
  function redesenharComMovimento() {
    var antes = {};
    cabecas().forEach(function (th) { antes[th.dataset.modelo] = th.getBoundingClientRect().left; });
    desenhar();
    if (calmo) return;
    cabecas().forEach(function (th) {
      var nome = th.dataset.modelo, dx = antes[nome] - th.getBoundingClientRect().left;
      if (!dx || nome === arrastando) return;
      celulas(nome).forEach(function (c) {
        c.animate([{ transform: 'translateX(' + dx + 'px)' }, { transform: 'none' }], { duration: 350, easing: 'cubic-bezier(0.22, 1, 0.36, 1)' });
      });
    });
  }

  // arrastar a coluna pela foto ou pela alça (mouse e toque na alça): ela acompanha o ponteiro
  rolagem.addEventListener('pointerdown', function (e) {
    var pega = e.target.closest('.cmp__arraste, .cmp__foto');
    if (!pega || pega.classList.contains('is-fixa') || arrastando || e.button || (e.pointerType === 'touch' && !pega.classList.contains('cmp__arraste'))) return;
    e.preventDefault();
    var th = pega.closest('th'), x = e.clientX;
    var folga = x - th.getBoundingClientRect().left;   // distância do ponteiro até a borda da coluna
    arrastando = th.dataset.modelo;
    desenhar();
    // posição de uma coluna no lugar dela, sem contar o deslocamento da animação
    function lugar(c) { return c.getBoundingClientRect().left - new DOMMatrix(getComputedStyle(c).transform).m41; }
    function seguir() {
      var meu = cabecas().filter(function (c) { return c.dataset.modelo === arrastando; })[0];
      var dx = x - folga - lugar(meu);
      celulas(arrastando).forEach(function (c) { c.style.transform = 'translateX(' + dx + 'px)'; });
    }
    function mexer(ev) {
      x = ev.clientX;
      var r = rolagem.getBoundingClientRect();
      if (x > r.right - 40) rolagem.scrollLeft += 12;
      if (x < r.left + 40) rolagem.scrollLeft -= 12;
      var cols = cabecas(), meio = x - folga + cols[0].offsetWidth / 2;
      cols.forEach(function (c, i) {
        var ini = lugar(c);
        if (meio >= ini && meio < ini + c.offsetWidth && c.dataset.modelo !== arrastando) mover(arrastando, i);
      });
      seguir();
    }
    function soltar() {
      removeEventListener('pointermove', mexer);
      removeEventListener('pointerup', soltar);
      removeEventListener('pointercancel', soltar);
      arrastando = null;
      redesenharComMovimento();   // a coluna solta desliza até o encaixe
    }
    addEventListener('pointermove', mexer);
    addEventListener('pointerup', soltar);
    addEventListener('pointercancel', soltar);
  });
  rolagem.addEventListener('keydown', function (e) {
    var alca = e.target.closest('.cmp__arraste'), d = e.key === 'ArrowLeft' ? -1 : e.key === 'ArrowRight' ? 1 : 0;
    if (!alca || !d) return;
    e.preventDefault();
    var nome = alca.closest('th').dataset.modelo;
    mover(nome, ordem[linha].indexOf(nome) + d);
    var th = [].filter.call(rolagem.querySelectorAll('thead th[data-modelo]'), function (t) { return t.dataset.modelo === nome; })[0];
    th.querySelector('.cmp__arraste').focus();
  });

  // abre e fecha o restante da tabela: a altura cresce ou encolhe por baixo
  var animando = false;
  function alternar(botao) {
    if (animando) return;
    var abrir = !aberta;
    botao.setAttribute('aria-expanded', abrir);
    botao.firstElementChild.textContent = abrir ? 'Mostrar menos' : 'Ver comparação completa';
    var de = rolagem.offsetHeight, para;
    // mede a altura de destino (ao fechar, a tabela inteira continua desenhada até o fim da animação)
    aberta = abrir; desenhar(); para = rolagem.offsetHeight;
    if (!abrir) { aberta = true; desenhar(); aberta = false; }
    var y = botao.getBoundingClientRect().top;
    function terminar() {
      animando = false;
      rolagem.style.overflowY = '';
      if (!abrir) desenhar();
    }
    if (calmo) { terminar(); if (!abrir) scrollBy({ top: botao.getBoundingClientRect().top - y, behavior: 'instant' }); return; }
    animando = true;
    rolagem.style.overflowY = 'hidden';
    var anim = rolagem.animate([{ height: de + 'px' }, { height: para + 'px' }], { duration: 600, easing: 'cubic-bezier(0.4, 0, 0.2, 1)', fill: 'forwards' });
    // ao fechar, o botão fica parado na tela e a tabela recolhe por cima dele
    function seguir() {
      if (!abrir) scrollBy({ top: botao.getBoundingClientRect().top - y, behavior: 'instant' });
      if (animando) requestAnimationFrame(seguir);
    }
    seguir();
    anim.onfinish = function () {
      terminar();
      anim.cancel();
      if (!abrir) scrollBy({ top: botao.getBoundingClientRect().top - y, behavior: 'instant' });
    };
  }
  /* ---------- Janela de escolha dos modelos ---------- */
  var janela, marcados = {}, filtro = 'todas', busca = '';
  var FILTROS = [['todas', 'Todas'], ['12', '12 V'], ['18', '18 V'], ['20', '20 V'], ['0', 'Sem bateria']];
  function achar(nome) { return modelos.filter(function (m) { return m.nome === nome; })[0]; }
  function opcaoModelo(m) {
    var v = m.versoes.u;
    var dados = [voltagem(v) ? voltagem(v) + ' V' + (carga(v) ? ' · ' + String(carga(v)).replace('.', ',') + ' Ah' : '') : 'Sem bateria',
      'Mandril ' + campo(v, 'Capacidade do mandril').split(' - ')[0], campo(v, 'Impactos por minuto (ipm)') ? 'Com impacto' : ''];
    return '<label class="cmp-janela__item"><input type="checkbox" value="' + esc(m.nome) + '"' + (marcados[m.nome] ? ' checked' : '') + '>' +
      '<img src="' + esc(v.foto) + '" alt="" loading="lazy"><span><strong>' + esc(m.rotulo) + '</strong>' + esc(dados.filter(Boolean).join(' · ')) + '<small>Código: ' + esc(v.codigo) + '</small></span></label>';
  }
  function listaDaJanela() {
    var termo = busca.toLowerCase().replace(/\s+/g, '');
    var lista = modelos.filter(function (m) {
      return !eAtual(m) && (filtro === 'todas' || String(voltagem(m.versoes.u)) === filtro) && (m.rotulo + m.nome).toLowerCase().replace(/\s+/g, '').indexOf(termo) >= 0;
    });
    var base = modelos.filter(eAtual)[0], sugeridos = [];
    // os 3 mais parecidos com o produto da página: bateria, depois carga e impacto
    if (base && !termo && filtro === 'todas') {
      var longe = function (m) {
        var a = m.versoes.u, b = base.versoes.u;
        return Math.abs(voltagem(a) - voltagem(b)) * 10 + Math.abs(carga(a) - carga(b)) + (!campo(a, 'Impactos por minuto (ipm)') !== !campo(b, 'Impactos por minuto (ipm)') ? 5 : 0);
      };
      sugeridos = lista.slice().sort(function (a, b) { return longe(a) - longe(b); }).slice(0, 3);
      lista = lista.filter(function (m) { return sugeridos.indexOf(m) < 0; });
    }
    janela.querySelector('.cmp-janela__lista').innerHTML =
      (sugeridos.length ? '<h3>Sugeridos</h3>' + sugeridos.map(opcaoModelo).join('') + '<h3>Outros modelos</h3>' : '') +
      (lista.map(opcaoModelo).join('') || '<p class="cmp__aviso">Nenhum modelo encontrado.</p>');
  }
  function contar() {
    var n = Object.keys(marcados).length;
    janela.querySelector('.cmp-janela__ok').textContent = 'Comparar (' + n + ')';
  }
  function abrirJanela() {
    if (!janela) {
      janela = document.createElement('dialog');
      janela.className = 'cmp-janela';
      janela.setAttribute('data-mp-ignorar', '');
      janela.setAttribute('aria-label', 'Adicionar produtos para comparação');
      janela.innerHTML = '<div class="cmp-janela__topo"><h2>Adicionar para comparação</h2><button type="button" class="cmp-janela__fechar" aria-label="Fechar">×</button></div>' +
        '<input type="search" class="cmp-janela__busca" placeholder="Buscar por modelo ou código" aria-label="Buscar por modelo ou código">' +
        '<div class="cmp__grupo" role="group" aria-label="Bateria"></div><div class="cmp-janela__lista"></div>' +
        '<div class="cmp-janela__rodape"><button type="button" class="cmp-janela__ok"></button></div>';
      document.body.appendChild(janela);
      var grupo = janela.querySelector('.cmp__grupo');
      var filtros = function () { opcoes(grupo, FILTROS.map(function (f) { return f[0]; }), filtro, function (v) { return FILTROS.filter(function (f) { return f[0] === v; })[0][1]; }); };
      janela.filtros = filtros;
      grupo.addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { filtro = b.dataset.valor; filtros(); listaDaJanela(); } });
      janela.querySelector('.cmp-janela__busca').addEventListener('input', function (e) { busca = e.target.value; listaDaJanela(); });
      janela.addEventListener('change', function (e) {
        if (e.target.type !== 'checkbox') return;
        if (e.target.checked) marcados[e.target.value] = true; else delete marcados[e.target.value];
        contar();
      });
      janela.addEventListener('click', function (e) { if (e.target === janela || e.target.closest('.cmp-janela__fechar')) janela.close(); });
      janela.querySelector('.cmp-janela__ok').addEventListener('click', function () {
        // mantém a ordem que já estava e acrescenta os novos no fim
        var antes = ordem[linha];
        var novos = modelos.map(function (m) { return m.nome; }).filter(function (n) { return marcados[n] && antes.indexOf(n) < 0; });
        ordem[linha] = antes.filter(function (n) { return marcados[n] || eAtual(achar(n)); }).concat(novos);
        janela.close();
        desenhar();
        if (!calmo) novos.forEach(function (n) {
          celulas(n).forEach(function (c) { c.animate([{ opacity: 0, transform: 'translateX(24px)' }, { opacity: 1, transform: 'none' }], { duration: 450, easing: 'ease-out' }); });
        });
      });
      janela.addEventListener('close', function () { document.documentElement.style.overflow = ''; });
    }
    marcados = {};
    ordem[linha].forEach(function (n) { if (!eAtual(achar(n))) marcados[n] = true; });
    filtro = 'todas'; busca = '';
    janela.querySelector('.cmp-janela__busca').value = '';
    janela.filtros(); listaDaJanela(); contar();
    document.documentElement.style.overflow = 'hidden';
    janela.showModal();
  }
  rolagem.addEventListener('click', function (e) {
    if (e.target.closest('.cmp__mais')) return abrirJanela();
    var x = e.target.closest('.cmp__tirar');
    if (!x) return;
    var nome = x.closest('th').dataset.modelo;
    ordem[linha] = ordem[linha].filter(function (n) { return n !== nome; });
    redesenharComMovimento();
  });

  if (resumo) $('cmp-tudo').addEventListener('click', function () { alternar(this); });
  if (!resumo && !escolha) $('cmp-linhas').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { linha = b.dataset.valor; rolagem.scrollLeft = 0; desenhar(); } });
  if (!resumo && !escolha) $('cmp-tensoes').addEventListener('click', function (e) { var b = e.target.closest('button'); if (b) { tensao = b.dataset.valor; desenhar(); } });
  $('cmp-ant').addEventListener('click', function () { andar(-1); });
  $('cmp-prox').addEventListener('click', function () { andar(1); });
  rolagem.addEventListener('scroll', setas, { passive: true });
  addEventListener('resize', setas);
  // o número de vagas depende da largura da tela
  if (escolha) addEventListener('resize', function () { if (modelos.length && !arrastando) desenhar(); });

  listar(0, []).then(function (itens) { return Promise.all(itens.map(ficha)); }).then(function (fichas) {
    // por bateria (menor para maior); modelo repetido no cadastro continua separado pelo código
    modelos = !escolha ? agrupar(fichas) : fichas.filter(Boolean).map(function (f) {
      return { nome: f.codigo, rotulo: campo(f, 'Modelo'), linha: '', versoes: { u: f } };
    }).sort(function (a, b) { return voltagem(a.versoes.u) - voltagem(b.versoes.u) || a.rotulo.localeCompare(b.rotulo, 'pt-BR', { numeric: true }); });
    if (!modelos.length) throw new Error('sem modelos');
    if (!escolha) modelos.forEach(function (m) {
      if (!eAtual(m)) return;
      linha = m.linha;
      tensao = Object.keys(m.versoes).filter(function (t) { return m.versoes[t].codigo === atual; })[0];
    });
    if (resumo && !modelos.some(eAtual)) throw new Error('produto fora da categoria');
    $('cmp-aviso').hidden = true;
    $('cmp-conteudo').hidden = false;
    desenhar();
  }).catch(function () { $('cmp-aviso').textContent = 'Não foi possível carregar o comparativo agora. Tente novamente em instantes.'; });
};
if (document.getElementById('cmp-linhas')) window.VonderComparar();
else if (document.querySelector('[data-comparar="bateria"]')) window.VonderComparar('', 'bateria');
