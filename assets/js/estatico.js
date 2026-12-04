/* Versão estática (aprovação): responde às chamadas da API com arquivos salvos e exemplos fictícios. */
(function () {
  var original = window.fetch.bind(window);
  function json(corpo) { return Promise.resolve(new Response(JSON.stringify(corpo), { headers: { 'Content-Type': 'application/json' } })); }
  function nome(p) { return (p.nomeEcommerce || p.nomeAgrupamento || '').trim(); }

  function lista(q) {
    var chave = [q.get('grupoId') || 'todos', q.get('subgrupoId'), q.get('categoriaId')].filter(Boolean).join('-');
    return original('/dados-api/lista/' + chave + '.json').then(function (r) { return r.ok ? r.json() : { data: [] }; }).then(function (j) {
      var itens = j.data || [], ordem = q.get('tipoOrdenacao') || 'alfAsc', pagina = +q.get('pagina') || 0;
      itens.sort(function (a, b) {
        var d = ordem.indexOf('data') === 0 ? a.idProduto - b.idProduto : nome(a).localeCompare(nome(b), 'pt-BR');
        return /Desc$/.test(ordem) ? -d : d;
      });
      var total = Math.ceil(itens.length / 15);
      return json({ code: 0, data: itens.slice(pagina * 15, pagina * 15 + 15), paginacao: { pagina: pagina, totalPaginas: total, totalRegistros: itens.length, temProxima: pagina < total - 1, temAnterior: pagina > 0 } });
    });
  }

  /* Assistência técnica e revendedores: dados inventados, só para mostrar o funcionamento */
  var LINHAS = ['Ferramentas Elétricas', 'Ferramentas a Bateria', 'Lavadoras Elétricas'];
  var CIDADES = [['PR', 'CURITIBA'], ['PR', 'LONDRINA'], ['SP', 'SAO PAULO'], ['SP', 'CAMPINAS'], ['MG', 'BELO HORIZONTE']];
  function exemplos(q, base) {
    var lat = +q.get('latitude'), lng = +q.get('longitude');
    return [1, 2, 3].map(function (n) {
      return { id: n, idPosto: n, nome: base + ' ' + n + ' (exemplo)', distancia: n * 1.7, endereco: 'Rua Exemplo, ' + n * 100,
        cidade: q.get('cidade') || '', estado: q.get('estado') || '', telefone: '(00) 0000-000' + n, linhas: LINHAS,
        latitude: lat + n * 0.008, longitude: lng + (n - 2) * 0.012 };
    });
  }

  window.fetch = function (url, opcoes) {
    var u = new URL(url, location.href), q = u.searchParams, g = q.get('grupoId'), s = q.get('subgrupoId');
    switch (u.pathname) {
      case '/social/posts': return original('/dados-api/social.json');
      case '/api/produto': return original('/dados-api/produto/' + q.get('codigo_ovd') + '.json');
      case '/api/produto/lista': return lista(q);
      case '/api/produto/filtro': return original('/dados-api/filtro/' + g + (s ? '-' + s : '') + '.json');
      case '/api/postos/filtro': return json({ code: 0, data: [].concat.apply([], LINHAS.map(function (l, i) {
        return CIDADES.map(function (c) { return { idLinha: i + 1, descricao: l, estado: c[0], cidade: c[1] }; });
      })) });
      case '/api/postos': return json({ code: 0, data: exemplos(q, 'Assistência Técnica') });
      case '/api/revendedores': return json({ code: 0, data: exemplos(q, 'Revendedor') });
    }
    return original(url, opcoes);
  };
})();
