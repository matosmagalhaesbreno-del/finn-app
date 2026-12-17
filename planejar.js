/* Jarvis Finance 2.1 — planejar: o calendário do dinheiro, o caçador de assinaturas, o "Posso comprar?",
   o patrimônio com a independência financeira, e a comissão. Só cálculo, sem tela: o PC, o iPhone e o Jarvis usam
   as mesmas contas. Tudo sai das movimentações, das contas fixas, da renda e dos cartões que o app já tem. */
(function (G) {
  'use strict';
  const F = G.Finn;
  const C = () => G.Contas;
  const { r2, soma, addDias, difDias, fimDoMes, mesAnterior, mesSeguinte, norm, conta, dinheiro } = F;
  const hoje = () => F.hoje();
  const pad = n => String(n).padStart(2, '0');
  const diaDoMes = (ym, dia) => `${ym}-${pad(Math.min(Math.max(1, Number(dia) || 1), Number(fimDoMes(ym).slice(8))))}`;
  const mediana = l => { const v = [...l].sort((a, b) => a - b); return v.length ? v[Math.floor(v.length / 2)] : 0; };
  const curto = d => `${d.slice(8)}/${d.slice(5, 7)}`;
  const SEMANA = ['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'];
  const diaTxt = d => `${SEMANA[new Date(d + 'T12:00:00').getDay()]}, ${curto(d)}`;
  const tipoDaConta = D => { const m = new Map((D.contas || []).map(c => [c.chave, c.tipo])); return t => m.get(t.conta) || (/\|cartao\|/.test(t.conta || '') ? 'cartao' : 'corrente'); };

  /* =====================================================================
     CAÇADOR DE ASSINATURAS
     ===================================================================== */
  // serviços conhecidos: nome bonito e família (para achar assinatura duplicada)
  const SERVICOS = [
    [/NETFLIX/, 'Netflix', 'video'], [/SPOTIFY/, 'Spotify', 'musica'], [/DISNEY/, 'Disney+', 'video'], [/\bHBO\b|\bMAX\.COM\b|HBOMAX|\bHBO ?MAX\b/, 'Max', 'video'],
    [/PRIME ?VIDEO|AMAZON ?PRIME|AMAZONPRIME|PRIMEVIDEO/, 'Amazon Prime', 'video'], [/YOUTUBE ?PREMIUM|YOUTUBEPREMIUM|GOOGLE \*?YOUTUBE|YOUTUBE ?MUSIC/, 'YouTube Premium', 'video'],
    [/GLOBOPLAY/, 'Globoplay', 'video'], [/PARAMOUNT/, 'Paramount+', 'video'], [/CRUNCHYROLL/, 'Crunchyroll', 'video'], [/APPLE ?TV/, 'Apple TV+', 'video'], [/TWITCH/, 'Twitch', 'video'],
    [/DEEZER/, 'Deezer', 'musica'], [/TIDAL/, 'Tidal', 'musica'], [/APPLE ?MUSIC/, 'Apple Music', 'musica'],
    [/APPLE\.COM|APPLE COM|ITUNES|ICLOUD/, 'Apple', 'nuvem'], [/GOOGLE ?\*?ONE|GOOGLE STORAGE|GOOGLE ?\*?GOOGLE ?ONE/, 'Google One', 'nuvem'], [/DROPBOX/, 'Dropbox', 'nuvem'],
    [/GAME ?PASS|XBOX/, 'Xbox Game Pass', 'jogos'], [/PLAYSTATION|\bPSN\b|SONY ?INTERACTIVE/, 'PlayStation Plus', 'jogos'], [/NINTENDO/, 'Nintendo', 'jogos'], [/DISCORD|NITRO/, 'Discord Nitro', 'apps'],
    [/MICROSOFT ?365|MICROSOFT\*|MSFT/, 'Microsoft 365', 'apps'], [/ADOBE/, 'Adobe', 'apps'], [/CANVA/, 'Canva', 'apps'], [/DUOLINGO/, 'Duolingo', 'apps'], [/NOTION/, 'Notion', 'apps'],
    [/ANTHROPIC|CLAUDE\.AI|\bCLAUDE\b/, 'Claude', 'ia'], [/OPENAI|CHATGPT/, 'ChatGPT', 'ia'], [/GEMINI|GOOGLE ?\*?AI/, 'Google AI', 'ia'], [/PERPLEXITY/, 'Perplexity', 'ia'],
    [/IFOOD ?CLUB|CLUBE ?IFOOD/, 'iFood Clube', 'apps'], [/UBER ?ONE/, 'Uber One', 'apps'], [/MELI ?\+|MELIPLUS|MERCADO ?LIVRE ?\+|MERCADOPAGO\*MELI/, 'Meli+', 'apps'], [/RAPPI ?PRIME/, 'Rappi Prime', 'apps'],
    [/TINDER|BUMBLE|HAPPN/, 'App de namoro', 'apps'], [/LINKEDIN/, 'LinkedIn Premium', 'apps'], [/KINDLE ?UNLIMITED/, 'Kindle Unlimited', 'leitura'], [/AUDIBLE/, 'Audible', 'leitura'], [/SKEELO|UBOOK/, 'App de livros', 'leitura'],
  ];
  const TALVEZ = new Set(['outros', 'compras', 'lazer', 'jogos', 'educacao']); // categorias onde uma cobrança igual todo mês pode ser assinatura
  // valor redondo (R$ 120,00) só conta como "talvez assinatura" quando vem por quem costuma cobrar assinatura
  const COBRADOR_RE = /PAYPAL|GOOGLE|APPLE|MERCADO ?PAGO|PAGSEGURO|STRIPE|EBANX|PICPAY|ASSINATURA|MENSALIDADE|\bPLANO\b|PREMIUM|\bCLUB/;
  function servicoDe(desc) { const d = norm(desc); for (const [re, nome, tipo] of SERVICOS) if (re.test(d)) return { nome, tipo }; return null; }
  const faixa = v => Math.round(Math.log(Math.max(1, v)) / Math.log(1.35)); // valores parecidos caem na mesma faixa
  function freqDe(intervalos) {
    if (!intervalos.length) return null;
    const m = mediana(intervalos);
    if (m >= 24 && m <= 36) return 'mensal';
    if (m >= 320 && m <= 410) return 'anual';
    if (m >= 6 && m <= 8) return 'semanal';
    if (m >= 85 && m <= 95) return 'trimestral';
    return null;
  }
  const PASSO = { mensal: 30, anual: 365, semanal: 7, trimestral: 91 };
  const VIVA = { mensal: 42, anual: 385, semanal: 12, trimestral: 100 };
  const MESES_POR = { mensal: 1, anual: 1 / 12, semanal: 4.33, trimestral: 1 / 3 };
  function proximaData(ult, freq) {
    if (freq === 'mensal') { const ym = mesSeguinte(ult.slice(0, 7)); return diaDoMes(ym, ult.slice(8)); }
    if (freq === 'anual') return `${+ult.slice(0, 4) + 1}${ult.slice(4)}`;
    return addDias(ult, PASSO[freq] || 30);
  }
  function decisoes(D) { const m = new Map(); for (const x of D.assinaturas || []) if (x && x.chave) m.set(x.chave, x); return m; }

  function assinaturas(D, h = hoje()) {
    const de = addDias(h, -400), tipoConta = tipoDaConta(D);
    const ts = (D.transacoes || []).filter(t => t.tipo === 'saida' && conta(t) && !t.ignorar && t.data >= de && t.data <= h).sort((a, b) => a.data.localeCompare(b.data));
    // agrupa por serviço (ou loja) e, dentro dele, por faixa de valor: a Apple cobra o iCloud e outros apps separados
    const grupos = new Map();
    for (const t of ts) {
      const sv = servicoDe(t.descricao);
      let base, nome, tipo, talvez = false;
      if (sv) { base = 'srv:' + norm(sv.nome); nome = sv.nome; tipo = sv.tipo; }
      else if (t.categoria === 'assinaturas') { base = 'loja:' + F.chaveLoja(t); nome = F.nomeCurto(t.descricao); tipo = 'apps'; }
      else if (TALVEZ.has(t.categoria) && t.valor <= 250 && (Math.round(t.valor * 100) % 100 !== 0 || COBRADOR_RE.test(norm(t.descricao)))) { base = 'talvez:' + F.chaveLoja(t); nome = F.nomeCurto(t.descricao); tipo = 'outro'; talvez = true; }
      else continue;
      let g = grupos.get(base); if (!g) grupos.set(base, g = { base, nome, tipo, talvez, clusters: [] });
      // cada cobrança vai para o grupo de valor mais parecido (até 25% de diferença: cabe um aumento de preço)
      // (cada conta ou cartão separado: a mesma assinatura em dois bancos é cobrança em dobro)
      let melhor = null;
      for (const c of g.clusters) { if (c.conta !== (t.conta || t.banco)) continue; const ult = c.itens[c.itens.length - 1].valor, dif = Math.abs(t.valor - ult) / Math.max(ult, 1); if (dif <= 0.25 && (!melhor || dif < melhor.dif)) melhor = { c, dif }; }
      if (melhor) melhor.c.itens.push(t); else g.clusters.push({ conta: t.conta || t.banco, itens: [t] });
    }
    const dec = decisoes(D), lista = [];
    for (const g of grupos.values()) {
      g.clusters.forEach(cl => {
        const it = cl.itens, n = it.length, ult = it[n - 1], prim = it[0];
        const intervalos = it.slice(1).map((t, i) => difDias(it[i].data, t.data)).filter(x => x > 2); // duas no mesmo dia contam como uma
        let freq = freqDe(intervalos);
        if (g.talvez) { // sem nome conhecido: só com 3 cobranças iguais, uma por mês
          const iguais = it.every(t => Math.abs(t.valor - ult.valor) <= Math.max(0.5, ult.valor * 0.02));
          if (freq !== 'mensal' || n < 3 || !iguais) return;
        }
        if (!freq) {
          if (n === 1 && difDias(ult.data, h) <= 45) freq = 'mensal'; // começou agora: provavelmente mensal
          else if (n === 1 && difDias(ult.data, h) >= 320) freq = 'anual';
          else if (n >= 2 && intervalos.length && mediana(intervalos) < 24) freq = 'mensal'; // cobranças mais juntas (ex.: troca de plano)
          else return; // cobrança avulsa
        }
        const valor = r2(ult.valor);
        const antes = [...it].reverse().find(t => Math.abs(t.valor - valor) > 0.009);
        const aumento = antes && valor > antes.valor * 1.02 && difDias(it[it.indexOf(antes) + 1].data, h) <= 120 ? { de: r2(antes.valor), para: valor, em: it[it.indexOf(antes) + 1].data } : null;
        const ativa = difDias(ult.data, h) <= VIVA[freq];
        const chave = `${g.base}|${faixa(valor)}`;
        const d = dec.get(chave) || null;
        const porMes = r2(valor * MESES_POR[freq]);
        lista.push({
          chave, nome: g.nome, tipo: g.tipo, talvez: g.talvez, freq, valor, aumento,
          porMes, porAno: r2(porMes * 12), ultima: ult.data, proxima: ativa ? proximaData(ult.data, freq) : null, dia: +ult.data.slice(8),
          desde: prim.data, vezes: n, banco: ult.banco || '', cartao: tipoConta(ult) === 'cartao', status: ativa ? 'ativa' : 'parou',
          nova: ativa && difDias(prim.data, h) <= 45 && n <= 2, decisao: d ? d.decisao : null, decididaEm: d ? d.em : null,
          cobrouDepois: !!(d && d.decisao === 'cancelar' && ult.data > String(d.em).slice(0, 10)),
          ids: it.slice(-12).map(t => t.id),
        });
      });
    }
    // a mesma assinatura cobrada duas vezes (ex.: Spotify em dois bancos), as duas ativas e com valor parecido
    const ativas = lista.filter(a => a.status === 'ativa' && !a.talvez);
    for (const a of ativas) a.duplicada = ativas.some(b => b !== a && b.nome === a.nome && Math.abs(b.valor - a.valor) <= Math.max(1, a.valor * 0.15) && (b.banco !== a.banco || Math.abs(difDias(b.ultima, a.ultima)) > 3));
    const ordem = (a, b) => (a.status === 'ativa' ? 0 : 1) - (b.status === 'ativa' ? 0 : 1) || (a.talvez ? 1 : 0) - (b.talvez ? 1 : 0) || b.porMes - a.porMes;
    lista.sort(ordem);
    const vivas = lista.filter(a => a.status === 'ativa');
    const aCancelar = vivas.filter(a => a.decisao === 'cancelar');
    return {
      lista, ativas: vivas, paradas: lista.filter(a => a.status === 'parou' && difDias(a.ultima, h) <= 200),
      total: { porMes: r2(soma(vivas, a => a.porMes)), porAno: r2(soma(vivas, a => a.porAno)) },
      cancelar: { n: aCancelar.length, porAno: r2(soma(aCancelar, a => a.porAno)) },
      novas: vivas.filter(a => a.nova).length, aumentos: vivas.filter(a => a.aumento).length, duplicadas: vivas.filter(a => a.duplicada).length,
      cobrouDepois: vivas.filter(a => a.cobrouDepois),
    };
  }
  function decidirAssinatura(D, chave, decisao, agora = new Date()) {
    D.assinaturas = Array.isArray(D.assinaturas) ? D.assinaturas : [];
    const id = 'as-' + String(chave).replace(/[^\w|:-]/g, '').slice(0, 80);
    let x = D.assinaturas.find(r => r.chave === chave);
    if (!decisao) { if (x) D.assinaturas = D.assinaturas.filter(r => r !== x); return null; }
    if (!x) { x = { id, chave }; D.assinaturas.push(x); }
    x.decisao = decisao; x.em = agora.toISOString();
    return x;
  }
  // a assinatura já está cadastrada como conta fixa? (para não contar duas vezes no calendário)
  function cobertaPorFixa(D, a) {
    const Cn = C(); if (!Cn) return false;
    return (D.fixas || []).some(fx => fx.ativa !== false && (Cn.casaNome(fx, a.nome) || Cn.casaNome(fx, (a.ids && (D.transacoes || []).find(t => t.id === a.ids[a.ids.length - 1]) || {}).descricao || '')));
  }

  /* =====================================================================
     CALENDÁRIO DO DINHEIRO
     ===================================================================== */
  // o gasto do dia a dia (sem as contas fixas e sem compras grandes avulsas): média dos últimos 30 dias,
  // e quanto disso sai da conta corrente (o do cartão só sai quando a fatura vence)
  function diaADia(D, h = hoje()) {
    const de = addDias(h, -29), tipoConta = tipoDaConta(D);
    const grandes = new Set(F.avulsasGrandes(D, de, h).map(t => t.id));
    const ts = (D.transacoes || []).filter(t => t.tipo === 'saida' && conta(t) && t.data >= de && t.data <= h && !grandes.has(t.id) && !['fixo', 'interna'].includes(F.grupoDe(t.categoria, D)));
    const total = soma(ts), daConta = soma(ts.filter(t => tipoConta(t) !== 'cartao'));
    return { porDia: r2(total / 30), daConta: r2(daConta / 30) };
  }
  // o salário (ou outra renda) daquele mês já caiu?
  function rendaRecebida(D, r, data) {
    const ehSal = /sal[aá]rio/i.test(r.nome || 'Salário'), v = Number(r.valor) || 0;
    return (D.transacoes || []).some(t => t.tipo === 'entrada' && conta(t) && t.data.slice(0, 7) === data.slice(0, 7) && Math.abs(difDias(t.data, data)) <= 6
      && ((ehSal && t.categoria === 'salario') || (v > 0 && Math.abs(t.valor - v) <= Math.max(5, v * 0.2))));
  }
  function calendario(D, ym = hoje().slice(0, 7), h = hoje()) {
    const Cn = C(), hm = h.slice(0, 7), ini = ym + '-01', fim = fimDoMes(ym);
    const atual = ym === hm, passado = ym < hm, futuro = ym > hm;
    const dias = [];
    for (let d = ini; d <= fim; d = addDias(d, 1)) dias.push({ data: d, dia: +d.slice(8), semana: new Date(d + 'T12:00:00').getDay(), passou: d < h, hoje: d === h, eventos: [], real: null, saldo: null });
    const porData = new Map(dias.map(x => [x.data, x]));
    const add = (data, ev) => { const x = porData.get(data); if (x) x.eventos.push(ev); };
    // contas fixas do mês (pagas, abertas, previstas)
    if (Cn) for (const i of Cn.instancias(D, ym)) {
      add(i.vencimento, { tipo: 'conta', id: i.id, nome: Cn.nomeFixa(i.fixa), valor: r2(i.valor || 0), feito: i.status === 'paga', estimado: !!i.estimado, aguardando: !!i.aguardando, noCartao: !!(i.fixa && i.fixa.forma === 'cartao'), fixaId: i.fixaId || (i.fixa && i.fixa.id) || null, categoria: (i.fixa && i.fixa.categoria) || 'outros', fornecedor: (i.fixa && i.fixa.fornecedor) || null });
    }
    // renda: a que você informou (com o dia); sem ela, o salário no dia em que costuma cair
    const rendas = (D.renda || []).filter(r => r.ativa !== false && (r.dia || r.diaUtil));
    for (const r of rendas) {
      const d = F.dataDaRenda(r, ym); if (!d) continue;
      add(d, { tipo: 'entrada', nome: r.nome || 'Salário', valor: r2(Number(r.valor) || 0), feito: d <= h ? rendaRecebida(D, r, d) : false, rendaId: r.id });
    }
    if (!rendas.length) {
      const pg = F.proximoPagamento(D, ini < h ? h : ini);
      if (pg && pg.fonte === 'extrato' && pg.dia) { const d = diaDoMes(ym, pg.dia); add(d, { tipo: 'entrada', nome: 'Salário', valor: r2(pg.valor || 0), feito: d <= h ? rendaRecebida(D, { nome: 'Salário', valor: pg.valor }, d) : false, estimado: true }); }
    }
    // faturas dos cartões (com o dia de vencimento informado)
    const cfgCartoes = F.perfil(D).cartoes || {};
    for (const c of (D.contas || []).filter(c => c.tipo === 'cartao')) {
      const cfg = cfgCartoes[c.chave]; if (!cfg || !cfg.dia || !Cn) continue;
      const d = Cn.diaNoMes(ym, cfg.dia), prox = Cn.vencimentoCartao(D, c, h);
      add(d, { tipo: 'cartao', nome: c.nome || ('Cartão ' + c.banco), valor: d === prox ? r2(c.fatura || 0) : null, feito: d < h ? null : false, banco: c.banco, chave: c.chave });
    }
    // assinaturas que não estão cadastradas como conta fixa
    if (!passado) {
      for (const a of assinaturas(D, h).ativas) {
        if (cobertaPorFixa(D, a)) continue;
        const ev = { tipo: 'assinatura', nome: a.nome, valor: a.valor, noCartao: a.cartao, chave: a.chave };
        if (a.ultima.slice(0, 7) === ym) add(a.ultima, { ...ev, feito: true });
        else if (a.freq === 'mensal') { const d = diaDoMes(ym, a.dia); if (!atual || d >= h) add(d, { ...ev, feito: false }); }
        else if (a.proxima && a.proxima.slice(0, 7) === ym && a.proxima >= h) add(a.proxima, { ...ev, feito: false });
      }
    }
    // o que entrou e saiu de verdade nos dias que já passaram
    if (!futuro) {
      for (const t of (D.transacoes || [])) {
        if (t.data.slice(0, 7) !== ym || t.data > h || !conta(t) || F.grupoDe(t.categoria, D) === 'interna') continue;
        const x = porData.get(t.data); if (!x) continue;
        x.real = x.real || { entra: 0, sai: 0, n: 0 };
        if (t.tipo === 'entrada') x.real.entra = r2(x.real.entra + t.valor); else x.real.sai = r2(x.real.sai + t.valor);
        x.real.n++;
      }
    }
    for (const x of dias) x.eventos.sort((a, b) => (a.tipo === 'entrada' ? 0 : 1) - (b.tipo === 'entrada' ? 0 : 1) || (b.valor || 0) - (a.valor || 0));
    const eventos = dias.flatMap(x => x.eventos.map(e => ({ ...e, data: x.data })));
    const out = {
      ym, hoje: h, atual, passado, futuro, dias,
      totais: { entra: r2(soma(eventos.filter(e => e.tipo === 'entrada'), e => e.valor || 0)), sai: r2(soma(eventos.filter(e => e.tipo !== 'entrada'), e => e.valor || 0)) },
      atrasadas: [], inicio: null, diaADia: null, menor: null, fim: null, negativo: null,
    };
    // saldo previsto: só no mês de hoje, partindo do saldo das contas agora
    if (atual) {
      const s = F.saldos(D);
      if (s.contas.length) {
        const dd = diaADia(D, h);
        let saldo = s.total;
        const atr = Cn ? Cn.atrasadas(D, ym).filter(i => i.status !== 'paga' && !(i.fixa && i.fixa.forma === 'cartao')) : [];
        out.atrasadas = atr.map(i => ({ id: i.id, nome: Cn.nomeFixa(i.fixa), valor: r2(i.valor || 0), vencimento: i.vencimento }));
        saldo -= soma(atr, i => i.valor || 0); // contas atrasadas de meses anteriores: pagar hoje
        // contas deste mês que venceram e não foram pagas também ficam para hoje
        for (const x of dias) if (x.data < h) for (const e of x.eventos) if (e.tipo === 'conta' && !e.feito && !e.aguardando && !e.noCartao) { saldo -= e.valor || 0; e.atrasada = true; }
        for (const x of dias) {
          if (x.data < h) continue;
          for (const e of x.eventos) {
            if (e.feito) continue; // já está no saldo
            if (e.tipo === 'entrada') saldo += e.valor || 0;
            else if (e.tipo === 'conta' && !e.noCartao && !e.aguardando) saldo -= e.valor || 0;
            else if (e.tipo === 'cartao' && e.valor) saldo -= e.valor;
            else if (e.tipo === 'assinatura' && !e.noCartao) saldo -= e.valor || 0;
          }
          if (x.data > h) saldo -= dd.daConta; // o dia a dia de hoje já está correndo no saldo
          x.saldo = r2(saldo);
        }
        const futuros = dias.filter(x => x.saldo != null);
        const menor = futuros.reduce((a, b) => (b.saldo < a.saldo ? b : a), futuros[0]);
        out.inicio = s.total; out.estimado = s.estimado; out.diaADia = dd.daConta; out.diaADiaTotal = dd.porDia;
        out.menor = menor ? { data: menor.data, saldo: menor.saldo } : null;
        out.fim = futuros.length ? futuros[futuros.length - 1].saldo : null;
        const neg = futuros.find(x => x.saldo < 0); out.negativo = neg ? { data: neg.data, saldo: neg.saldo } : null;
      }
    }
    return out;
  }

  /* =====================================================================
     POSSO COMPRAR?
     ===================================================================== */
  // a sobra típica de um mês: renda − gasto típico (sem compras grandes avulsas) − o que vai para as metas
  function folgaMensal(D, h = hoje()) {
    const m = F.medias(D, h), renda = F.rendaBase(D, h).valor, metas = r2(soma(D.metas || [], x => Number(x.mensal) || 0));
    return { renda, gasto: r2(m.saidas), metas, folga: r2(renda - m.saidas - metas), essencialDia: r2((m.essencial || 0) / 30) };
  }
  function possoComprar(D, { valor, forma = 'avista', parcelas = 1, cartao = null, nome = '' } = {}, h = hoje()) {
    valor = r2(Number(String(valor).replace(',', '.')));
    const out = { valor, forma, parcelas: 1, nome: String(nome || '').slice(0, 60), linhas: [], antes: null, depois: null };
    if (!(valor > 0)) return { ...out, veredito: 'erro', titulo: 'Diga o valor da compra' };
    const Cn = C(), pg = Cn ? Cn.podeGastar(D, h) : null, fm = folgaMensal(D, h);
    out.folga = fm.folga; out.renda = fm.renda; out.antes = pg ? pg.porDia : null;
    const ate = pg ? (pg.pagamento ? `o salário (${diaTxt(pg.ate)})` : 'o fim do mês') : '';
    const porDiaCom = disp => (disp > 0 ? Math.floor(disp / pg.dias * 100) / 100 : 0);
    let veredito = 'sim';
    if (forma === 'avista') {
      if (!pg) return { ...out, veredito: 'sem-dados', titulo: 'Conecte seus bancos para o Jarvis fazer a conta' };
      const disp = r2(pg.disponivel - valor), depois = porDiaCom(disp);
      out.depois = depois; out.disponivelDepois = disp;
      if (disp < 0) { veredito = 'nao'; out.linhas.push(`Até ${ate} já estão contadas as contas${pg.totalCartoes ? ', a fatura do cartão' : ''}${pg.guardar ? ' e o que vai para as metas' : ''}. Com essa compra faltariam ${dinheiro(-disp)}.`); }
      else if (depois < fm.essencialDia && depois < pg.porDia) { veredito = 'aperta'; out.linhas.push(`O "Pode gastar hoje" cai de ${dinheiro(pg.porDia)} para ${dinheiro(depois)} por dia até ${ate}.`, `Você costuma gastar ${dinheiro(fm.essencialDia)} por dia só com o essencial (mercado, transporte e saúde).`); }
      else out.linhas.push(`O "Pode gastar hoje" vai de ${dinheiro(pg.porDia)} para ${dinheiro(depois)} por dia até ${ate}.`);
      if (veredito !== 'sim' && pg.pagamento) {
        if (fm.folga > 0 && valor <= fm.folga) out.linhas.push(`Depois do salário ela cabe na sobra típica do mês (${dinheiro(fm.folga)}). Vale esperar até ${diaTxt(pg.ate)}.`), out.esperar = pg.ate;
        else if (fm.folga > 0) out.linhas.push(`Mesmo depois do salário: a sobra típica do mês é ${dinheiro(fm.folga)}. Juntando ela, dá em ${Math.ceil(valor / fm.folga)} meses.`);
      }
    } else {
      const cartoes = (D.contas || []).filter(c => c.tipo === 'cartao');
      const livreDe = c => (c && Number(c.limite) > 0 ? r2(c.limite - (Number(c.fatura) || 0)) : null);
      const c = (cartao && cartoes.find(x => x.chave === cartao)) || [...cartoes].sort((a, b) => (livreDe(b) || 0) - (livreDe(a) || 0))[0] || null;
      const n = forma === 'parcelado' ? Math.max(2, Math.min(24, Math.round(Number(parcelas) || 2))) : 1;
      const parcela = r2(valor / n), livre = livreDe(c);
      Object.assign(out, { parcelas: n, parcela, cartao: c ? { chave: c.chave, nome: c.nome || ('Cartão ' + c.banco), livre } : null });
      const comoTxt = n > 1 ? `${n}× de ${dinheiro(parcela)}` : `${dinheiro(valor)} na fatura`;
      if (livre != null && valor > livre) { veredito = 'nao'; out.linhas.push(`O limite livre do ${out.cartao.nome} é ${dinheiro(livre)}${n > 1 ? ' (o parcelado ocupa o valor inteiro no limite)' : ''}.`); }
      else if (fm.folga <= 0) { veredito = 'nao'; out.linhas.push(`Hoje o que entra (${dinheiro(fm.renda)}) não cobre o gasto típico${fm.metas ? ' mais as metas' : ''} (${dinheiro(fm.gasto + fm.metas)}). ${n > 1 ? 'Uma parcela nova' : 'Uma fatura maior'} aumenta o buraco.`); }
      else {
        const pct = parcela / fm.folga;
        if (pct <= 0.35) out.linhas.push(`${comoTxt}: usa ${Math.round(pct * 100)}% da sobra típica do mês (${dinheiro(fm.folga)}).`);
        else if (pct <= 0.8) { veredito = 'aperta'; out.linhas.push(`${comoTxt}: come ${Math.round(pct * 100)}% da sobra típica do mês (${dinheiro(fm.folga)})${n > 1 ? ` por ${n} meses` : ''}.`); }
        else { veredito = 'nao'; out.linhas.push(`${comoTxt}: é ${pct >= 1 ? 'mais do que' : 'quase toda'} a sobra típica do mês (${dinheiro(fm.folga)}).`); }
        if (n > 1 && veredito !== 'nao') out.linhas.push(`Até ${F.nomeMes(addDias(h, 30 * n).slice(0, 7))} essa parcela fica presa no orçamento.`);
      }
      const cdi = F.perfil(D).cdi, dp = n > 1 && cdi ? descontoParcelar(valor, n, Number(cdi.taxa)) : null;
      if (dp && dp.pct > 0 && pg && pg.disponivel >= valor) {
        out.cdi = { taxa: Number(cdi.taxa), ...dp };
        const pct = v => v.toLocaleString('pt-BR', { maximumFractionDigits: 1 }) + '%';
        out.linhas.push(`Sem juros e com o dinheiro guardado rendendo 100% do CDI (${pct(Number(cdi.taxa))} ao ano), parcelar vale um desconto de ${pct(dp.pct)} (${dinheiro(dp.ganho)}, já sem o IR). Se à vista tiver desconto maior que ${pct(dp.pct)}, pague à vista.`);
      }
      // se a fatura que recebe a compra vence antes do salário, ela também mexe no "Pode gastar hoje"
      const vence = c && Cn ? Cn.vencimentoCartao(D, c, h) : null;
      if (pg && vence && vence < pg.ate && difDias(h, vence) > 8) {
        const disp = r2(pg.disponivel - parcela); out.depois = porDiaCom(disp); out.vence = vence;
        out.linhas.push(`Ela cai na fatura que vence ${diaTxt(vence)}, antes do salário: o "Pode gastar hoje" vai de ${dinheiro(pg.porDia)} para ${dinheiro(out.depois)} por dia.`);
        if (disp < 0 && veredito !== 'nao') { veredito = 'nao'; out.linhas.push(`Com ela, faltariam ${dinheiro(-disp)} para as contas até o salário.`); }
      } else if (vence) { out.vence = vence; out.linhas.push(`Vai para uma fatura que vence depois do salário${difDias(h, vence) <= 8 ? ` (a de ${diaTxt(vence)} já deve ter fechado)` : ''}: não mexe no "Pode gastar hoje".`); }
      else if (c && !vence) out.linhas.push(`Diga o dia em que a fatura do ${out.cartao.nome} vence para o Jarvis saber em qual mês ela pesa.`);
    }
    out.veredito = veredito;
    out.titulo = veredito === 'sim' ? 'Cabe' : veredito === 'aperta' ? 'Cabe, mas aperta' : 'Melhor não agora';
    if (fm.metas > 0 && veredito !== 'nao') out.linhas.push(`A conta já separa os ${dinheiro(fm.metas)} por mês das suas metas.`);
    return out;
  }

  /* =====================================================================
     PATRIMÔNIO E INDEPENDÊNCIA FINANCEIRA
     ===================================================================== */
  const TIPOS_BEM = { investimento: 'Investimento', reserva: 'Reserva', imovel: 'Imóvel', veiculo: 'Veículo', outro: 'Outro bem', divida: 'Dívida' };
  const FINANCEIRO = new Set(['conta', 'poupanca', 'investimento', 'reserva']);
  function patrimonio(D, h = hoje()) {
    const s = F.saldos(D);
    const ativos = s.contas.filter(c => !c.naoConfere).map(c => ({ nome: c.tipo === 'poupanca' ? `${c.banco} · poupança` : c.banco, valor: r2(c.saldo), tipo: c.tipo === 'poupanca' ? 'poupanca' : 'conta', banco: c.banco, estimado: !!c.estimado }));
    const bens = (D.bens || []).filter(b => b && b.ativo !== false && Number(b.valor) > 0);
    for (const b of bens.filter(b => b.tipo !== 'divida')) ativos.push({ id: b.id, nome: b.nome, valor: r2(b.valor), tipo: TIPOS_BEM[b.tipo] ? b.tipo : 'outro', manual: true });
    const passivos = [];
    for (const c of (D.contas || []).filter(c => c.tipo === 'cartao' && Number(c.fatura) > 0)) passivos.push({ nome: `Fatura ${c.nome || c.banco}`, valor: r2(c.fatura), tipo: 'cartao', banco: c.banco });
    for (const b of bens.filter(b => b.tipo === 'divida')) passivos.push({ id: b.id, nome: b.nome, valor: r2(b.valor), tipo: 'divida', manual: true });
    const totalAtivos = r2(soma(ativos, a => a.valor)), totalPassivos = r2(soma(passivos, p => p.valor));
    const financeiro = r2(soma(ativos.filter(a => FINANCEIRO.has(a.tipo)), a => a.valor) - totalPassivos);
    // independência financeira: 25 vezes o gasto de um ano (a "regra dos 4%" do The Simple Path to Wealth)
    const m = F.medias(D, h), renda = F.rendaBase(D, h).valor;
    const gastoMensal = r2(m.saidas), numero = r2(gastoMensal * 12 * 25);
    const base = Math.max(0, financeiro), aporte = r2(Math.max(0, renda - gastoMensal));
    const pct = numero > 0 ? Math.min(1, base / numero) : 0;
    let anos = null;
    if (numero > 0) {
      if (base >= numero) anos = 0;
      else if (aporte > 0) { const i = Math.pow(1.04, 1 / 12) - 1; let v = base, k = 0; while (v < numero && k < 1200) { v = v * (1 + i) + aporte; k++; } anos = k < 1200 ? Math.round(k / 12 * 10) / 10 : null; }
    }
    const custoEssencial = r2((m.fixo || 0) + (m.essencial || 0));
    const historico = [...(D.patrimonio || [])].filter(x => x && x.ym).sort((a, b) => a.ym.localeCompare(b.ym)).slice(-12);
    return {
      ativos: ativos.sort((a, b) => b.valor - a.valor), passivos: passivos.sort((a, b) => b.valor - a.valor), totalAtivos, totalPassivos, liquido: r2(totalAtivos - totalPassivos), financeiro,
      fi: { gastoMensal, numero, pct, rendaPassiva: r2(base * 0.04 / 12), aporte, anos, taxa: 0.04 },
      reservaMeses: custoEssencial > 0 ? Math.round(base / custoEssencial * 10) / 10 : null, custoEssencial, historico,
    };
  }
  // guarda o patrimônio do mês (o último valor do mês vale); só muda o registro quando os números mudam
  function registrarPatrimonio(D, agora = new Date()) {
    const h = F.isoDe(agora), ym = h.slice(0, 7), p = patrimonio(D, h);
    if (!p.ativos.length && !p.passivos.length) return null;
    const lista = D.patrimonio = Array.isArray(D.patrimonio) ? D.patrimonio : [];
    const id = 'pt-' + ym, novo = { liquido: p.liquido, ativos: p.totalAtivos, passivos: p.totalPassivos, financeiro: p.financeiro };
    let x = lista.find(r => r.id === id);
    if (!x) { x = { id, ym, ...novo, em: agora.toISOString() }; lista.push(x); return x; }
    if (Object.keys(novo).some(k => x[k] !== novo[k])) Object.assign(x, novo, { em: agora.toISOString() });
    return x;
  }
  function salvarBem(D, dados) {
    D.bens = Array.isArray(D.bens) ? D.bens : [];
    const nome = String(dados.nome || '').trim().slice(0, 60), valor = r2(Number(String(dados.valor).replace(/\./g, '').replace(',', '.')) || Number(dados.valor) || 0);
    if (!nome) throw new Error('Dê um nome (ex.: Tesouro Selic, carro, empréstimo).');
    if (!(valor > 0)) throw new Error('Diga o valor.');
    const tipo = TIPOS_BEM[dados.tipo] ? dados.tipo : 'outro';
    let b = dados.id ? D.bens.find(x => x.id === dados.id) : null;
    if (!b) { b = { id: 'bem-' + F.uid(), criadoEm: new Date().toISOString() }; D.bens.push(b); }
    Object.assign(b, { nome, valor, tipo, atualizadoEm: new Date().toISOString() });
    return b;
  }

  /* =====================================================================
     COMISSÃO
     ===================================================================== */
  const COMISSAO_RE = /COMISS|PREMIA|PR[EÊ]MIO|\bBONUS\b|B[OÔ]NUS|VARI[AÁ]VEL|\bPLR\b|INCENTIVO/;
  // o salário fixo: a renda cadastrada (a que tem "salário" no nome, ou a primeira mensal)
  function salarioFixo(D) {
    const rs = (D.renda || []).filter(r => r.ativa !== false && (r.frequencia || 'mensal') === 'mensal');
    const r = rs.find(x => /sal[aá]rio/i.test(x.nome || '')) || rs[0];
    return r ? { valor: r2(Number(r.valor) || 0), nome: r.nome || 'Salário', id: r.id } : null;
  }
  // comissões dos últimos meses: as anotadas por você e as achadas no extrato (o que veio acima do fixo, ou com "comissão")
  function comissao(D, h = hoje(), meses = 6) {
    const fixo = salarioFixo(D), cfg = F.perfil(D).comissao || {};
    const yms = []; let m = h.slice(0, 7); for (let k = 0; k < meses; k++) { yms.unshift(m); m = mesAnterior(m); }
    const manuais = new Map((D.comissoes || []).filter(x => x && x.ym).map(x => [x.ym, x]));
    const lista = yms.map(ym => {
      const man = manuais.get(ym);
      if (man) return { ym, valor: r2(man.valor), data: man.data || null, origem: 'manual', id: man.id, nota: man.nota || '' };
      const ents = (D.transacoes || []).filter(t => t.tipo === 'entrada' && conta(t) && t.data.slice(0, 7) === ym);
      const marcadas = ents.filter(t => COMISSAO_RE.test(norm(t.descricao)));
      if (marcadas.length) return { ym, valor: r2(soma(marcadas)), data: marcadas[marcadas.length - 1].data, origem: 'extrato' };
      const sal = ents.filter(t => t.categoria === 'salario');
      const totalSal = soma(sal);
      if (fixo && fixo.valor > 0 && totalSal > fixo.valor * 1.05 + 20) return { ym, valor: r2(totalSal - fixo.valor), data: sal.length ? sal[sal.length - 1].data : null, origem: 'extrato' };
      return { ym, valor: 0, data: null, origem: null };
    });
    const com = lista.filter(x => x.valor > 0);
    const esteMes = lista[lista.length - 1];
    const pct = Math.max(0, Math.min(100, Number(cfg.separarPct) || 0));
    return {
      fixo, lista, meses: com.length, media: com.length ? r2(soma(com, x => x.valor) / com.length) : 0, melhor: com.length ? com.reduce((a, b) => (b.valor > a.valor ? b : a)) : null,
      esteMes, esperada: Number(cfg.esperada) > 0 ? r2(cfg.esperada) : null, separarPct: pct,
      sugestao: esteMes.valor > 0 ? { reserva: r2(esteMes.valor * 0.5), objetivos: r2(esteMes.valor * 0.3), livre: r2(esteMes.valor * 0.2) } : null,
    };
  }
  // quanto da comissão deste mês o "Pode gastar hoje" deixa de fora (se você ligou a opção)
  function separarComissao(D, h = hoje()) {
    const c = comissao(D, h, 1); const x = c.esteMes;
    if (!c.separarPct || !x || !(x.valor > 0)) return 0;
    if (x.data && x.data > h) return 0;
    return r2(x.valor * c.separarPct / 100);
  }
  function anotarComissao(D, { ym, valor, data = null, nota = '' } = {}) {
    if (!/^\d{4}-\d{2}$/.test(String(ym || ''))) throw new Error('Mês inválido.');
    D.comissoes = Array.isArray(D.comissoes) ? D.comissoes : [];
    const v = r2(Number(String(valor).replace(/\./g, '').replace(',', '.')) || Number(valor) || 0);
    const id = 'cm-' + ym;
    if (!(v > 0)) { D.comissoes = D.comissoes.filter(x => x.id !== id); return null; }
    let x = D.comissoes.find(r => r.id === id);
    if (!x) { x = { id, ym }; D.comissoes.push(x); }
    Object.assign(x, { valor: v, data: data || null, nota: String(nota || '').slice(0, 120) });
    return x;
  }

  /* tarifas e juros dos últimos 3 meses (IOF, anuidade, juros, cheque especial): o vazamento que ninguém assinou */
  function tarifas(D, h = hoje()) {
    const desde = addDias(h, -90);
    const ts = (D.transacoes || []).filter(t => t.tipo === 'saida' && t.categoria === 'tarifas' && t.data >= desde && t.data <= h && conta(t));
    const total = soma(ts), por = new Map();
    for (const t of ts) { const k = F.nomeCurto(t.descricao).replace(/\bIof\b/g, 'IOF'); por.set(k, r2((por.get(k) || 0) + Number(t.valor || 0))); }
    return { n: ts.length, total, porAno: r2(total * 365 / 90), nomes: [...por.entries()].sort((a, b) => b[1] - a[1]).map(([k]) => k), ids: ts.map(t => t.id) };
  }

  /* parcelar sem juros com o dinheiro rendendo (100% do CDI, já sem o IR de cada resgate): quanto isso vale
     de desconto. Se à vista o desconto for maior, compensa pagar à vista. */
  function descontoParcelar(valor, n, taxaAno) {
    if (!(valor > 0) || !(n > 1) || !(taxaAno > 0 && taxaAno < 60)) return null;
    const i = Math.pow(1 + taxaAno / 100, 1 / 12) - 1, parcela = valor / n;
    let hojeVale = 0;
    for (let k = 1; k <= n; k++) { const g = Math.pow(1 + i, k) - 1, ir = k * 30 <= 180 ? 0.225 : k * 30 <= 360 ? 0.2 : 0.175; hojeVale += parcela / (1 + g * (1 - ir)); }
    return { pct: Math.round((1 - hojeVale / valor) * 1000) / 10, ganho: r2(valor - hojeVale) };
  }

  const API = {
    SERVICOS, servicoDe, assinaturas, decidirAssinatura, cobertaPorFixa, tarifas, descontoParcelar,
    diaADia, calendario, folgaMensal, possoComprar,
    TIPOS_BEM, patrimonio, registrarPatrimonio, salvarBem,
    salarioFixo, comissao, separarComissao, anotarComissao, diaTxt,
  };
  G.Planejar = API;
  if (typeof module !== 'undefined') module.exports = API;
})(typeof window !== 'undefined' ? window : globalThis);
