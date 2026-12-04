/* Jarvis Finance — catálogo de produtos básicos do Mercado (2.1).
   Cesta básica, carnes, padaria e frios, legumes e verduras, frutas, limpeza e higiene, com os essenciais primeiro.
   Cada produto vira um item da lista de compras com um nome curto que casa bem com encartes, sites e notas
   (ex.: "Feijão carioca" + 1 kg). Nada aqui sai do aparelho: é só a lista para você marcar. */
(function (G) {
  'use strict';
  const M = () => G.Mercado;

  const CATS = [
    { id: 'essenciais', nome: 'Essenciais', ic: 'estrela' },
    { id: 'basicos', nome: 'Cesta básica', ic: 'cesta' },
    { id: 'carnes', nome: 'Carnes e ovos', ic: 'carne' },
    { id: 'padaria', nome: 'Padaria, leite e frios', ic: 'pao' },
    { id: 'legumes', nome: 'Legumes e verduras', ic: 'folha' },
    { id: 'frutas', nome: 'Frutas', ic: 'fruta' },
    { id: 'limpeza', nome: 'Limpeza', ic: 'spray' },
    { id: 'higiene', nome: 'Higiene', ic: 'gota' },
  ];

  // [id, nome na tela, tamanho, categoria, ordem nos essenciais (0 = não é essencial), nome para casar com os preços, palavras de busca]
  const LISTA = [
    // ---------- cesta básica (mercearia) ----------
    ['arroz', 'Arroz branco tipo 1', '5 kg', 'basicos', 1, 'Arroz', 'arroz agulhinha'],
    ['feijao-carioca', 'Feijão carioca', '1 kg', 'basicos', 2, 'Feijão carioca', 'feijao'],
    ['acucar', 'Açúcar', '5 kg', 'basicos', 3, 'Açúcar', 'acucar cristal refinado'],
    ['cafe', 'Café em pó', '500 g', 'basicos', 4, 'Café', 'cafe torrado moido'],
    ['oleo', 'Óleo de soja', '900 ml', 'basicos', 5, 'Óleo de soja', 'oleo'],
    ['sal', 'Sal refinado', '1 kg', 'basicos', 6, 'Sal', 'sal'],
    ['leite', 'Leite integral', '1 L', 'basicos', 7, 'Leite integral', 'leite longa vida uht caixinha'],
    ['farinha-trigo', 'Farinha de trigo', '1 kg', 'basicos', 8, 'Farinha de trigo', 'trigo'],
    ['macarrao', 'Macarrão espaguete', '500 g', 'basicos', 9, 'Macarrão espaguete', 'massa macarrao espaguete'],
    ['margarina', 'Margarina', '500 g', 'basicos', 11, 'Margarina', 'margarina'],
    ['feijao-preto', 'Feijão preto', '1 kg', 'basicos', 0, 'Feijão preto', 'feijao'],
    ['macarrao-parafuso', 'Macarrão parafuso', '500 g', 'basicos', 0, 'Macarrão parafuso', 'massa'],
    ['farinha-mandioca', 'Farinha de mandioca', '500 g', 'basicos', 0, 'Farinha de mandioca', 'farofa'],
    ['fuba', 'Fubá', '1 kg', 'basicos', 0, 'Fubá', 'fuba milho angu'],
    ['polvilho', 'Polvilho doce', '1 kg', 'basicos', 0, 'Polvilho doce', 'pao de queijo'],
    ['molho-tomate', 'Molho de tomate', '300 g', 'basicos', 0, 'Molho de tomate', 'molho sache'],
    ['extrato-tomate', 'Extrato de tomate', '300 g', 'basicos', 0, 'Extrato de tomate', 'extrato'],
    ['milho-lata', 'Milho verde em lata', '170 g', 'basicos', 0, 'Milho verde', 'milho enlatado conserva'],
    ['ervilha', 'Ervilha em lata', '170 g', 'basicos', 0, 'Ervilha', 'ervilha conserva'],
    ['sardinha', 'Sardinha em lata', '125 g', 'basicos', 0, 'Sardinha', 'sardinha peixe'],
    ['atum', 'Atum em lata', '170 g', 'basicos', 0, 'Atum', 'atum peixe'],
    ['biscoito-cream', 'Biscoito cream cracker', '345 g', 'basicos', 0, 'Biscoito cream cracker', 'bolacha agua e sal'],
    ['biscoito-maisena', 'Biscoito maisena', '350 g', 'basicos', 0, 'Biscoito maisena', 'bolacha maizena'],
    ['achocolatado', 'Achocolatado em pó', '400 g', 'basicos', 0, 'Achocolatado', 'nescau toddy chocolate'],
    ['leite-po', 'Leite em pó', '400 g', 'basicos', 0, 'Leite em pó integral', 'leite ninho'],
    ['aveia', 'Aveia em flocos', '200 g', 'basicos', 0, 'Aveia', 'aveia flocos'],
    ['leite-condensado', 'Leite condensado', '395 g', 'basicos', 0, 'Leite condensado', 'leite moca'],
    ['creme-leite', 'Creme de leite', '200 g', 'basicos', 0, 'Creme de leite', 'creme'],
    ['vinagre', 'Vinagre', '750 ml', 'basicos', 0, 'Vinagre', 'vinagre'],
    ['azeite', 'Azeite de oliva', '500 ml', 'basicos', 0, 'Azeite', 'azeite oliva'],
    ['maionese', 'Maionese', '500 g', 'basicos', 0, 'Maionese', 'maionese'],
    ['tempero', 'Tempero alho e sal', '300 g', 'basicos', 0, 'Tempero alho e sal', 'tempero pronto'],
    ['fermento', 'Fermento em pó', '100 g', 'basicos', 0, 'Fermento', 'fermento'],
    ['agua-mineral', 'Água mineral', '1,5 L', 'basicos', 0, 'Água mineral', 'agua garrafa'],
    // ---------- carnes e ovos ----------
    ['ovos', 'Ovos', '12 un', 'carnes', 12, 'Ovos', 'ovo duzia'],
    ['carne-moida', 'Carne moída', '1 kg', 'carnes', 13, 'Carne moída', 'carne bovina patinho acem'],
    ['peito-frango', 'Peito de frango', '1 kg', 'carnes', 14, 'Peito de frango', 'frango file'],
    ['coxa-frango', 'Coxa e sobrecoxa', '1 kg', 'carnes', 0, 'Coxa e sobrecoxa', 'frango coxinha'],
    ['frango-inteiro', 'Frango inteiro', '1 kg', 'carnes', 0, 'Frango inteiro', 'frango'],
    ['acem', 'Acém (carne de panela)', '1 kg', 'carnes', 0, 'Acém', 'carne bovina panela'],
    ['patinho', 'Patinho', '1 kg', 'carnes', 0, 'Patinho', 'carne bovina bife'],
    ['costela', 'Costela bovina', '1 kg', 'carnes', 0, 'Costela bovina', 'carne bovina'],
    ['bisteca', 'Bisteca suína', '1 kg', 'carnes', 0, 'Bisteca', 'porco suino'],
    ['linguica', 'Linguiça toscana', '1 kg', 'carnes', 0, 'Linguiça toscana', 'linguica churrasco'],
    ['salsicha', 'Salsicha', '500 g', 'carnes', 0, 'Salsicha', 'salsicha cachorro quente'],
    ['tilapia', 'Filé de tilápia', '500 g', 'carnes', 0, 'Tilápia', 'peixe file'],
    // ---------- padaria, leite e frios ----------
    ['pao-frances', 'Pão francês', '1 kg', 'padaria', 10, 'Pão francês', 'pao sal cacetinho'],
    ['pao-forma', 'Pão de forma', '500 g', 'padaria', 0, 'Pão de forma', 'pao'],
    ['manteiga', 'Manteiga', '200 g', 'padaria', 0, 'Manteiga', 'manteiga'],
    ['queijo-mussarela', 'Queijo muçarela fatiado', '200 g', 'padaria', 0, 'Queijo muçarela', 'mussarela mucarela queijo'],
    ['presunto', 'Presunto fatiado', '200 g', 'padaria', 0, 'Presunto', 'frios'],
    ['queijo-minas', 'Queijo minas frescal', '500 g', 'padaria', 0, 'Queijo minas', 'queijo frescal'],
    ['requeijao', 'Requeijão', '200 g', 'padaria', 0, 'Requeijão', 'requeijao cremoso'],
    ['iogurte', 'Iogurte natural', '170 g', 'padaria', 0, 'Iogurte', 'iogurte'],
    ['leite-desnatado', 'Leite desnatado', '1 L', 'padaria', 0, 'Leite desnatado', 'leite'],
    // ---------- legumes e verduras ----------
    ['tomate', 'Tomate', '1 kg', 'legumes', 15, 'Tomate', 'tomate'],
    ['batata', 'Batata', '1 kg', 'legumes', 16, 'Batata', 'batata inglesa'],
    ['cebola', 'Cebola', '1 kg', 'legumes', 17, 'Cebola', 'cebola'],
    ['alho', 'Alho', '200 g', 'legumes', 18, 'Alho', 'alho'],
    ['cenoura', 'Cenoura', '1 kg', 'legumes', 19, 'Cenoura', 'cenoura'],
    ['alface', 'Alface', '1 un', 'legumes', 20, 'Alface', 'salada folha'],
    ['abobrinha', 'Abobrinha', '1 kg', 'legumes', 0, 'Abobrinha', 'abobrinha'],
    ['chuchu', 'Chuchu', '1 kg', 'legumes', 0, 'Chuchu', 'chuchu'],
    ['pimentao', 'Pimentão', '500 g', 'legumes', 0, 'Pimentão', 'pimentao'],
    ['beterraba', 'Beterraba', '1 kg', 'legumes', 0, 'Beterraba', 'beterraba'],
    ['mandioca', 'Mandioca', '1 kg', 'legumes', 0, 'Mandioca', 'aipim macaxeira'],
    ['batata-doce', 'Batata-doce', '1 kg', 'legumes', 0, 'Batata doce', 'batata'],
    ['couve', 'Couve', '1 un', 'legumes', 0, 'Couve', 'couve maco folha'],
    ['repolho', 'Repolho', '1 kg', 'legumes', 0, 'Repolho', 'repolho'],
    ['brocolis', 'Brócolis', '1 un', 'legumes', 0, 'Brócolis', 'brocolis'],
    ['couve-flor', 'Couve-flor', '1 un', 'legumes', 0, 'Couve flor', 'couve flor'],
    ['pepino', 'Pepino', '1 kg', 'legumes', 0, 'Pepino', 'pepino'],
    ['abobora', 'Abóbora', '1 kg', 'legumes', 0, 'Abóbora', 'abobora moranga cabotia'],
    ['quiabo', 'Quiabo', '500 g', 'legumes', 0, 'Quiabo', 'quiabo'],
    ['vagem', 'Vagem', '500 g', 'legumes', 0, 'Vagem', 'vagem'],
    ['jilo', 'Jiló', '500 g', 'legumes', 0, 'Jiló', 'jilo'],
    ['berinjela', 'Berinjela', '1 kg', 'legumes', 0, 'Berinjela', 'berinjela'],
    ['inhame', 'Inhame', '1 kg', 'legumes', 0, 'Inhame', 'inhame cara'],
    ['cheiro-verde', 'Cheiro-verde', '1 un', 'legumes', 0, 'Cheiro verde', 'salsinha cebolinha maco tempero'],
    ['espinafre', 'Espinafre', '1 un', 'legumes', 0, 'Espinafre', 'folha maco'],
    ['rucula', 'Rúcula', '1 un', 'legumes', 0, 'Rúcula', 'salada folha maco'],
    // ---------- frutas ----------
    ['banana-prata', 'Banana prata', '1 kg', 'frutas', 21, 'Banana prata', 'banana'],
    ['laranja', 'Laranja pera', '1 kg', 'frutas', 22, 'Laranja', 'laranja suco'],
    ['maca', 'Maçã', '1 kg', 'frutas', 23, 'Maçã', 'maca gala fuji'],
    ['banana-nanica', 'Banana nanica', '1 kg', 'frutas', 0, 'Banana nanica', 'banana caturra'],
    ['mamao-formosa', 'Mamão formosa', '1 kg', 'frutas', 0, 'Mamão formosa', 'mamao'],
    ['mamao-papaia', 'Mamão papaia', '1 un', 'frutas', 0, 'Mamão papaia', 'mamao havai'],
    ['limao', 'Limão taiti', '1 kg', 'frutas', 0, 'Limão', 'limao'],
    ['mexerica', 'Mexerica', '1 kg', 'frutas', 0, 'Mexerica', 'tangerina ponkan bergamota'],
    ['abacaxi', 'Abacaxi', '1 un', 'frutas', 0, 'Abacaxi', 'abacaxi'],
    ['melancia', 'Melancia', '1 kg', 'frutas', 0, 'Melancia', 'melancia'],
    ['melao', 'Melão amarelo', '1 kg', 'frutas', 0, 'Melão', 'melao'],
    ['manga', 'Manga', '1 kg', 'frutas', 0, 'Manga', 'manga palmer tommy'],
    ['uva', 'Uva', '500 g', 'frutas', 0, 'Uva', 'uva sem semente'],
    ['pera', 'Pera', '1 kg', 'frutas', 0, 'Pera', 'pera'],
    ['morango', 'Morango', '250 g', 'frutas', 0, 'Morango', 'morango bandeja'],
    ['maracuja', 'Maracujá', '1 kg', 'frutas', 0, 'Maracujá', 'maracuja suco'],
    ['goiaba', 'Goiaba', '1 kg', 'frutas', 0, 'Goiaba', 'goiaba'],
    ['abacate', 'Abacate', '1 kg', 'frutas', 0, 'Abacate', 'abacate'],
    ['kiwi', 'Kiwi', '500 g', 'frutas', 0, 'Kiwi', 'kiwi'],
    // ---------- limpeza ----------
    ['detergente', 'Detergente', '500 ml', 'limpeza', 24, 'Detergente', 'lava loucas'],
    ['sabao-po', 'Sabão em pó', '1,6 kg', 'limpeza', 25, 'Sabão em pó', 'lava roupas omo'],
    ['agua-sanitaria', 'Água sanitária', '2 L', 'limpeza', 26, 'Água sanitária', 'cloro candida'],
    ['desinfetante', 'Desinfetante', '2 L', 'limpeza', 27, 'Desinfetante', 'pinho limpa chao'],
    ['esponja', 'Esponja de louça', '4 un', 'limpeza', 28, 'Esponja', 'bucha'],
    ['amaciante', 'Amaciante', '2 L', 'limpeza', 0, 'Amaciante', 'amaciante roupa'],
    ['sabao-barra', 'Sabão em barra', '5 un', 'limpeza', 0, 'Sabão em barra', 'sabao pedra'],
    ['sabao-liquido', 'Sabão líquido para roupas', '3 L', 'limpeza', 0, 'Sabão líquido', 'lava roupas liquido'],
    ['multiuso', 'Limpador multiuso', '500 ml', 'limpeza', 0, 'Limpador multiuso', 'veja multiuso'],
    ['alcool', 'Álcool 70%', '1 L', 'limpeza', 0, 'Álcool', 'alcool limpeza'],
    ['saco-lixo', 'Saco de lixo 50 litros', '30 un', 'limpeza', 0, 'Saco de lixo', 'lixo'],
    ['papel-toalha', 'Papel toalha', '2 un', 'limpeza', 0, 'Papel toalha', 'papel cozinha'],
    ['la-aco', 'Lã de aço', '8 un', 'limpeza', 0, 'Lã de aço', 'bombril palha de aco'],
    ['limpa-vidros', 'Limpa-vidros', '500 ml', 'limpeza', 0, 'Limpa vidros', 'vidro'],
    ['lustra-moveis', 'Lustra-móveis', '200 ml', 'limpeza', 0, 'Lustra móveis', 'moveis'],
    ['inseticida', 'Inseticida', '300 ml', 'limpeza', 0, 'Inseticida', 'mata mosquito barata'],
    ['pano-chao', 'Pano de chão', '1 un', 'limpeza', 0, 'Pano de chão', 'pano limpeza'],
    // ---------- higiene ----------
    ['papel-higienico', 'Papel higiênico', '12 un', 'higiene', 29, 'Papel higiênico', 'rolos folha dupla'],
    ['sabonete', 'Sabonete', '85 g', 'higiene', 30, 'Sabonete', 'sabonete barra'],
    ['creme-dental', 'Creme dental', '90 g', 'higiene', 31, 'Creme dental', 'pasta de dente'],
    ['shampoo', 'Shampoo', '350 ml', 'higiene', 0, 'Shampoo', 'xampu cabelo'],
    ['condicionador', 'Condicionador', '350 ml', 'higiene', 0, 'Condicionador', 'cabelo'],
    ['desodorante', 'Desodorante aerossol', '150 ml', 'higiene', 0, 'Desodorante', 'desodorante spray'],
    ['escova-dente', 'Escova de dente', '1 un', 'higiene', 0, 'Escova de dente', 'escova dental'],
    ['fio-dental', 'Fio dental', '1 un', 'higiene', 0, 'Fio dental', 'fio'],
    ['absorvente', 'Absorvente', '8 un', 'higiene', 0, 'Absorvente', 'absorvente'],
    ['barbeador', 'Aparelho de barbear', '2 un', 'higiene', 0, 'Aparelho de barbear', 'gilete barbeador'],
    ['algodao', 'Algodão', '50 g', 'higiene', 0, 'Algodão', 'algodao'],
  ];
  const PRODUTOS = LISTA.map(([id, nome, tam, cat, ess, casa, busca]) => ({ id, nome, tam, cat, ess: ess || 0, casa: casa || nome, busca: busca || '' }));
  const POR_ID = Object.fromEntries(PRODUTOS.map(p => [p.id, p]));
  const ESSENCIAIS = PRODUTOS.filter(p => p.ess).sort((a, b) => a.ess - b.ess);

  const norm = s => String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();
  // o item da lista que esse produto vira (o nome curto casa com "Arroz Tio João Tipo 1 5kg" e afins)
  const SEM_TAM = new Set(['saco-lixo', 'sabao-barra']); // o tamanho varia demais entre marcas: compara pelo preço do pacote
  function itemDe(p) {
    const t = SEM_TAM.has(p.id) ? null : M().tamanho(p.tam);
    return M().novoItem({ nome: p.casa, tam: t && !(t.un === 'un' && t.qtd === 1) ? t : null, cat: p.cat });
  }
  // o item da lista que já corresponde a esse produto (pelo catálogo ou porque você escreveu algo igual)
  function itemNaLista(D, p) {
    const lista = (D.compras || []).filter(i => !i.arquivado);
    return lista.find(i => i.catalogo === p.id) || lista.find(i => !i.catalogo && M().casar(i, p.casa) > 0 && M().casar({ nome: p.casa }, i.nome) > 0) || null;
  }
  function marcado(D, p) { const i = itemNaLista(D, p); return !!(i && !i.pular); }
  // marca ou desmarca: marcar cria o item (ou devolve à compra um "já tenho"); desmarcar tira da lista
  function alternar(D, id) {
    const p = POR_ID[id]; if (!p) return null;
    D.compras = Array.isArray(D.compras) ? D.compras : [];
    const i = itemNaLista(D, p);
    if (i && !i.pular) { D.compras = D.compras.filter(x => x !== i); return false; }
    if (i) { i.pular = false; return true; }
    const novo = itemDe(p); novo.catalogo = p.id; D.compras.push(novo); return true;
  }
  // produtos de uma aba ou da busca (a busca olha nome, apelidos e categoria; sem acento)
  function listar({ cat = 'essenciais', q = '' } = {}) {
    const t = norm(q).trim();
    if (t) {
      const ps = t.split(/\s+/).filter(Boolean);
      const nomeCat = id => norm((CATS.find(c => c.id === id) || {}).nome);
      const pont = p => { const n = norm(p.nome), b = norm(p.busca + ' ' + p.casa); if (!ps.every(w => n.includes(w) || b.includes(w) || nomeCat(p.cat).includes(w))) return -1; return (n.startsWith(ps[0]) ? 3 : 0) + (ps.every(w => n.includes(w)) ? 2 : 0) + (p.ess ? 1 : 0); };
      return PRODUTOS.map(p => [p, pont(p)]).filter(x => x[1] >= 0).sort((a, b) => b[1] - a[1] || (a[0].ess || 99) - (b[0].ess || 99)).map(x => x[0]);
    }
    if (cat === 'essenciais') return ESSENCIAIS;
    // dentro de cada categoria, os essenciais vêm primeiro
    return PRODUTOS.filter(p => p.cat === cat).sort((a, b) => (a.ess || 99) - (b.ess || 99));
  }
  // o preço mais baixo que o Jarvis já conhece desse produto nos seus mercados (encarte, site, nota ou anotado)
  function precoConhecido(D, p, { redes = null, data = null, grupos = null } = {}) {
    const Mm = M(), it = itemDe(p);
    redes = redes && redes.length ? redes : Mm.meusMercados(D).map(m => m.rede);
    let melhor = null;
    for (const r of redes) {
      const c = Mm.candidatos(D, it, r, { data: data || undefined, grupos })[0];
      if (c && (!melhor || c.custo < melhor.custo)) melhor = { rede: r, custo: c.custo, fonte: c.o.fonte };
    }
    return melhor;
  }
  function contar(D) {
    const por = {}; let total = 0;
    for (const p of PRODUTOS) if (marcado(D, p)) { por[p.cat] = (por[p.cat] || 0) + 1; total++; }
    por.essenciais = ESSENCIAIS.filter(p => marcado(D, p)).length;
    return { por, total };
  }

  const API = { CATS, PRODUTOS, POR_ID, ESSENCIAIS, itemDe, itemNaLista, marcado, alternar, listar, precoConhecido, contar };
  G.MercadoCatalogo = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
