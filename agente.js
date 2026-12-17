/* Jarvis Finance — o agente: conversa por mensagem usando a IA do Google (Gemini) com ferramentas
   que leem e organizam os seus dados. Funciona igual no PC e no iPhone. */
(function (G) {
  'use strict';
  const F = G.Finn;
  const { dinheiro, r2, CAT, GRUPOS } = F;

  const MODELOS_PADRAO = ['gemini-2.5-flash', 'gemini-flash-latest', 'gemini-2.0-flash'];

  /* ---------- cota gratuita (2.2) ----------
     No plano grátis do Google cada modelo tem a própria cota: por minuto e por dia (o dia vira à meia-noite do
     Pacífico). O Jarvis lê o erro 429, espera quando é a cota do minuto, e quando acaba a cota do dia de um modelo
     passa sozinho para outro modelo da mesma chave, lembrando até a virada. A busca na web (Google Search) só tem
     cota grátis nos modelos 2.x, então ela começa por eles. */
  const ESGOTADO = 'jarvis-ia-esgotado';
  const guardado = { ler() { try { return JSON.parse((G.localStorage && G.localStorage.getItem(ESGOTADO)) || '{}') || {}; } catch { return {}; } }, por(o) { try { if (G.localStorage) G.localStorage.setItem(ESGOTADO, JSON.stringify(o)); } catch {} } };
  let esgotados = guardado.ler(); // modelo → até quando (ms)
  // a próxima meia-noite no horário do Pacífico (quando a cota do dia volta)
  function viradaDaCota(agora = Date.now()) {
    try {
      const p = Object.fromEntries(new Intl.DateTimeFormat('en-US', { timeZone: 'America/Los_Angeles', hour12: false, hour: '2-digit', minute: '2-digit', second: '2-digit' }).formatToParts(new Date(agora)).map(x => [x.type, x.value]));
      const passou = ((+p.hour % 24) * 3600 + +p.minute * 60 + +p.second) * 1000;
      return agora - passou + 24 * 3600e3 + 60e3; // um minuto de folga depois da virada
    } catch { return agora + 12 * 3600e3; }
  }
  const horaBR = ms => new Date(ms).toLocaleTimeString('pt-BR', { timeZone: 'America/Sao_Paulo', hour: '2-digit', minute: '2-digit' });
  function esgotado(modelo, agora = Date.now()) {
    const ate = esgotados[modelo];
    if (ate && ate > agora) return ate;
    if (ate) { delete esgotados[modelo]; guardado.por(esgotados); }
    return 0;
  }
  function marcarEsgotado(modelo, ate) { if (!modelo) return; esgotados[modelo] = ate; guardado.por(esgotados); }
  // o que o 429 diz: cota do minuto, do dia, cota zero no projeto, ou da busca na web
  function lerCota(json) {
    const e = (json && json.error) || {}, det = Array.isArray(e.details) ? e.details : [], msg = String(e.message || '');
    const viol = det.flatMap(d => Array.isArray(d.violations) ? d.violations : []);
    const ids = viol.map(v => `${v.quotaId || ''} ${v.quotaMetric || ''}`).join(' ') + ' ' + msg;
    const info = det.find(d => /RetryInfo/.test(d['@type'] || ''));
    let espera = info && info.retryDelay ? parseFloat(info.retryDelay) : NaN;
    if (!Number.isFinite(espera)) { const m = msg.match(/retry in ([\d.]+)\s*s/i); espera = m ? parseFloat(m[1]) : NaN; }
    const zero = viol.some(v => String(v.quotaValue) === '0') || /limit:\s*0\b/.test(msg);
    const busca = /search|grounding/i.test(ids);
    const tipo = /PerDay|per_day|PerProjectPerDay|daily|RPD/i.test(ids) ? 'dia' : /PerMinute|per_minute|RPM|TPM/i.test(ids) ? 'minuto' : zero ? 'dia' : '?';
    return { tipo, espera: Number.isFinite(espera) ? Math.ceil(espera) : null, busca, zero };
  }
  const usaBusca = corpo => !!(corpo && Array.isArray(corpo.tools) && corpo.tools.some(t => t && (t.googleSearch || t.google_search || t.googleSearchRetrieval)));
  const versao = n => parseFloat((String(n).match(/gemini-([\d.]+)/) || [])[1] || 0);
  const dorme = ms => new Promise(ok => setTimeout(ok, ms));

  /* ---------- ferramentas que a IA pode usar ---------- */
  const S = (type, description, extra) => ({ type, ...(description ? { description } : {}), ...extra });
  const FERRAMENTAS = [
    { name: 'resumo_periodo', description: 'Totais de entradas e saídas num período, por grupo (contas fixas, essenciais, estilo de vida/supérfluos, Pix para pessoas, outros), por categoria e principais lugares onde o dinheiro foi gasto. Ignora transferências entre as contas do próprio usuário e compras estornadas.',
      parameters: S('OBJECT', '', { properties: { inicio: S('STRING', 'Data inicial AAAA-MM-DD'), fim: S('STRING', 'Data final AAAA-MM-DD') }, required: ['inicio', 'fim'] }) },
    { name: 'buscar_transacoes', description: 'Lista movimentações (até 60) filtrando por período, texto da descrição, categoria ou tipo. Use para responder perguntas específicas ("quanto gastei no iFood", "quais Pix mandei para a Maria").',
      parameters: S('OBJECT', '', { properties: {
        inicio: S('STRING', 'AAAA-MM-DD (opcional)'), fim: S('STRING', 'AAAA-MM-DD (opcional)'), texto: S('STRING', 'Trecho da descrição ou nome do lugar/pessoa (opcional)'),
        categoria: S('STRING', 'Id da categoria (opcional). Veja a ferramenta categorias.'), tipo: S('STRING', 'entrada ou saida (opcional)', { enum: ['entrada', 'saida'] }),
        limite: S('INTEGER', 'Máximo de linhas (padrão 40, máximo 60)') } }) },
    { name: 'contas_fixas', description: 'Gastos recorrentes detectados no extrato (luz, água, celular, assinaturas, parcelas) com valor por mês e dia em que costumam cair. Para as contas cadastradas e o que vence, use contas_a_pagar.' },
    { name: 'ver_renda', description: 'Fontes de renda cadastradas pelo usuário e o que entrou de fato nos últimos 30 dias (salário, vendas, Pix recebidos, benefícios).' },
    { name: 'atualizar_renda', description: 'Cadastra, muda ou remove uma fonte de renda. Use sempre que o usuário disser quanto ganha ou que a renda mudou.',
      parameters: S('OBJECT', '', { properties: {
        nome: S('STRING', 'Nome da fonte, ex.: Salário, Vendas, Freela'), valor: S('NUMBER', 'Valor em reais por ocorrência'),
        frequencia: S('STRING', 'mensal (padrão), quinzenal, semanal ou anual', { enum: ['mensal', 'quinzenal', 'semanal', 'anual'] }),
        dia: S('INTEGER', 'Dia do mês em que costuma cair (opcional)'), remover: S('BOOLEAN', 'true para apagar essa fonte') }, required: ['nome'] }) },
    { name: 'definir_orcamento', description: 'Define o limite mensal de gasto de uma categoria (ex.: uber) ou de um grupo inteiro (use "grupo:estilo", "grupo:essencial", "grupo:fixo", "grupo:pessoas"). Limite 0 remove.',
      parameters: S('OBJECT', '', { properties: { categoria: S('STRING', 'Id da categoria ou grupo:<id>'), limite: S('NUMBER', 'Limite em reais por mês') }, required: ['categoria', 'limite'] }) },
    { name: 'criar_meta', description: 'Cria uma meta de dinheiro guardado (ex.: reserva de emergência).',
      parameters: S('OBJECT', '', { properties: { nome: S('STRING', 'Nome da meta'), valor_alvo: S('NUMBER', 'Quanto quer juntar'), mensal: S('NUMBER', 'Quanto guardar por mês (opcional)'), prazo: S('STRING', 'Mês alvo AAAA-MM (opcional)'), guardado: S('NUMBER', 'Quanto já tem guardado (opcional)') }, required: ['nome', 'valor_alvo'] }) },
    { name: 'atualizar_meta', description: 'Atualiza uma meta existente: adiciona valor guardado, muda o alvo ou remove.',
      parameters: S('OBJECT', '', { properties: { nome: S('STRING', 'Nome (ou parte do nome) da meta'), adicionar: S('NUMBER', 'Valor a somar no guardado'), guardado: S('NUMBER', 'Novo total guardado'), valor_alvo: S('NUMBER', 'Novo alvo'), mensal: S('NUMBER', 'Novo valor mensal'), remover: S('BOOLEAN', 'true para apagar') }, required: ['nome'] }) },
    { name: 'salvar_plano', description: 'Salva um plano financeiro e o deixa como plano ativo. Pode já criar os limites por categoria e as metas do plano. Use quando o usuário pedir para criar ou ajustar um plano, ou aceitar o que você propôs.',
      parameters: S('OBJECT', '', { properties: {
        nome: S('STRING', 'Nome curto do plano'), resumo: S('STRING', 'Resumo em 1 a 3 frases'),
        passos: S('ARRAY', 'Passos práticos, em ordem', { items: S('STRING', 'Um passo') }),
        orcamentos: S('ARRAY', 'Limites mensais a aplicar', { items: S('OBJECT', '', { properties: { categoria: S('STRING', 'Id da categoria ou grupo:<id>'), limite: S('NUMBER', 'Limite mensal') }, required: ['categoria', 'limite'] }) }),
        metas: S('ARRAY', 'Metas a criar', { items: S('OBJECT', '', { properties: { nome: S('STRING', 'Nome'), valor_alvo: S('NUMBER', 'Alvo'), mensal: S('NUMBER', 'Por mês'), prazo: S('STRING', 'AAAA-MM') }, required: ['nome', 'valor_alvo'] }) }),
      }, required: ['nome', 'resumo', 'passos'] }) },
    { name: 'recategorizar', description: 'Muda a categoria das movimentações cuja descrição contém um trecho, e cria uma regra para as próximas. Ex.: marcar os Pix para "Maiza" como Moradia se for aluguel.',
      parameters: S('OBJECT', '', { properties: { texto: S('STRING', 'Trecho da descrição'), categoria: S('STRING', 'Id da nova categoria'), criar_regra: S('BOOLEAN', 'true (padrão) para valer também para as próximas') }, required: ['texto', 'categoria'] }) },
    { name: 'mudar_grupo', description: 'Move uma categoria para outro grupo. Ex.: se o Uber é o transporte do dia a dia do usuário, mover uber para essencial.',
      parameters: S('OBJECT', '', { properties: { categoria: S('STRING', 'Id da categoria'), grupo: S('STRING', 'fixo, essencial, estilo, pessoas ou outros', { enum: ['fixo', 'essencial', 'estilo', 'pessoas', 'outros'] }) }, required: ['categoria', 'grupo'] }) },
    { name: 'projecao', description: 'Projeta os próximos meses: renda, gasto previsto (média recente ou limites do plano), sobra por mês e saldo acumulado.', parameters: S('OBJECT', '', { properties: { meses: S('INTEGER', 'Quantos meses (padrão 6)') } }) },
    { name: 'plano_sugerido', description: 'Números de partida para um plano: renda, custo essencial, reserva de emergência mínima e ideal, cortes possíveis nos supérfluos e quanto separar por mês.' },
    { name: 'categorias', description: 'Lista as categorias (id, nome e grupo).' },
    { name: 'contas_a_pagar', description: 'Contas fixas cadastradas na aba Contas: as atrasadas, as que vencem nos próximos 30 dias (valor, vencimento, forma de pagamento, se tem PDF, código de barras e Pix) e as pagas no mês. Também diz como está a busca automática da Cemig, Copasa e Claro.' },
    { name: 'nova_conta_fixa', description: 'Cadastra ou atualiza (mesmo nome) uma conta fixa: academia, aluguel, condomínio, assinatura, plano de saúde, faculdade etc. Use quando o usuário pedir para adicionar ou mudar uma conta fixa.',
      parameters: S('OBJECT', null, { properties: {
        nome: S('STRING', 'Nome da conta, ex.: Academia Smart Fit'), valor: S('NUMBER', 'Valor em reais'), dia: S('INTEGER', 'Dia do mês em que vence, de 1 a 31'),
        forma: S('STRING', 'Como paga', { enum: ['debito', 'boleto', 'pix', 'cartao'] }), banco: S('STRING', 'Banco do débito automático (só se for débito)'),
        categoria: S('STRING', 'Categoria (id ou nome), ex.: saude, moradia, assinaturas, educacao'), valor_variavel: S('BOOLEAN', 'true se o valor muda todo mês'),
        mes_anual: S('INTEGER', 'Só se for cobrada uma vez por ano: o mês, de 1 a 12'), como_aparece_no_extrato: S('STRING', 'Palavra que aparece no extrato do banco, ex.: SMARTFIT'),
      }, required: ['nome'] }) },
    { name: 'remover_conta_fixa', description: 'Remove uma conta fixa cadastrada (e as contas já registradas dela). Confirme com o usuário antes de remover.',
      parameters: S('OBJECT', null, { properties: { nome: S('STRING', 'Nome da conta fixa') }, required: ['nome'] }) },
    { name: 'marcar_conta_paga', description: 'Marca como paga a próxima conta em aberto de uma conta fixa, ou desfaz (paga=false). Use quando o usuário disser que já pagou.',
      parameters: S('OBJECT', null, { properties: { nome: S('STRING', 'Nome da conta fixa ou da empresa (ex.: Cemig, aluguel)'), paga: S('BOOLEAN', 'false para desfazer'), data: S('STRING', 'Data do pagamento AAAA-MM-DD; padrão: hoje') }, required: ['nome'] }) },
  ];

  // o Gemini recusa objetos sem propriedades
  for (const f of FERRAMENTAS) if (f.parameters && f.parameters.type === 'OBJECT' && !Object.keys(f.parameters.properties || {}).length) delete f.parameters;

  /* ---------- execução das ferramentas ---------- */
  const nomeCat = id => (CAT[id] || {}).nome || id;
  const resumoCompacto = (D, r) => ({
    periodo: `${r.de} a ${r.ate}`, entradas: r.entradas, saidas: r.saidas, resultado: r.resultado,
    por_grupo: Object.fromEntries(Object.entries(r.porGrupo).map(([g, v]) => [GRUPOS[g] ? GRUPOS[g].nome : g, v])),
    por_categoria: Object.fromEntries(Object.entries(r.porCategoria).sort((a, b) => b[1] - a[1]).map(([c, v]) => [nomeCat(c), v])),
    entradas_por_categoria: Object.fromEntries(Object.entries(r.entradasPorCategoria).map(([c, v]) => [nomeCat(c), v])),
    principais_lugares: r.lojas.slice(0, 12).map(l => `${l.nome}: ${dinheiro(l.total)} em ${l.n}x (${nomeCat(l.categoria)})`),
    estornos_ignorados: r.estornos, transferencias_entre_contas_ignoradas: r.entreContas,
  });
  const achaCat = c => {
    if (!c) return null;
    if (String(c).startsWith('grupo:')) return GRUPOS[c.slice(6)] ? c : null;
    if (CAT[c]) return c;
    const n = F.norm(c);
    const x = F.CATS.find(k => F.norm(k.nome) === n || F.norm(k.nome).includes(n) || F.norm(k.id) === n);
    return x ? x.id : null;
  };
  const agora = () => new Date().toISOString();
  // conta fixa pelo nome, pela empresa ou pelo tipo (luz, água, internet)
  function acharFixa(D, nome) {
    const C = G.Contas, n = F.norm(nome || ''); if (!C || !n) return null;
    const fs = D.fixas || [];
    const TIPOS = { LUZ: 'cemig', ENERGIA: 'cemig', AGUA: 'copasa', ESGOTO: 'copasa', INTERNET: 'claro' };
    return fs.find(x => F.norm(C.nomeFixa(x)) === n) || fs.find(x => x.fornecedor && F.norm(C.FORNECEDORES[x.fornecedor].nome) === n)
      || fs.find(x => F.norm(C.nomeFixa(x)).includes(n) || n.includes(F.norm(C.nomeFixa(x))))
      || fs.find(x => x.fornecedor && Object.entries(TIPOS).some(([k, f]) => f === x.fornecedor && n.includes(k)))
      || fs.find(x => C.chavesFixa(x).some(k => n.includes(k))) || null;
  }
  const itemConta = i => {
    const C = G.Contas, fx = i.fixa || {};
    return { conta: C.nomeFixa(fx), empresa: fx.fornecedor ? C.FORNECEDORES[fx.fornecedor].nome : null, valor: i.valor, valor_estimado: !!i.estimado, vencimento: i.vencimento, situacao: i.sit.txt, forma: C.FORMAS[fx.forma] || null, paga_em: i.pagaEm || null, tem_pdf: !!i.pdf, tem_codigo_de_barras: !!i.linha, tem_pix: !!i.pix, ainda_nao_saiu: !!i.aguardando };
  };

  function executar(nome, a, D, acoes) {
    a = a || {};
    switch (nome) {
      case 'resumo_periodo': return resumoCompacto(D, F.resumo(D, a.inicio, a.fim));
      case 'buscar_transacoes': {
        const q = F.norm(a.texto || ''), cat = a.categoria ? achaCat(a.categoria) : null;
        let ts = D.transacoes.filter(t => (!a.inicio || t.data >= a.inicio) && (!a.fim || t.data <= a.fim) && (!a.tipo || t.tipo === a.tipo) && (!cat || t.categoria === cat) && (!q || F.norm(t.descricao + ' ' + (t.nota || '')).includes(q)));
        ts = ts.sort((x, y) => y.data.localeCompare(x.data));
        const lim = Math.min(60, a.limite || 40);
        return {
          total_encontrado: ts.length, quantas_contam_nos_totais: ts.filter(F.conta).length, soma_saidas: F.soma(ts.filter(t => t.tipo === 'saida' && F.conta(t))), soma_entradas: F.soma(ts.filter(t => t.tipo === 'entrada' && F.conta(t))),
          linhas: ts.slice(0, lim).map(t => `${t.data} | ${t.banco} | ${t.tipo === 'entrada' ? '+' : '-'}${t.valor.toFixed(2)} | ${t.descricao} | ${nomeCat(t.categoria)}${F.conta(t) ? '' : ' | (fora dos totais: ' + (F.interna(t) ? 'entre contas' : t._estornada || t._estornoDe ? 'estornada' : 'ignorada') + ')'}${t.nota ? ' | nota: ' + t.nota : ''}`),
        };
      }
      case 'contas_fixas': return F.contasFixas(D).map(f => ({ nome: f.nome, categoria: nomeCat(f.categoria), por_mes: f.porMes, ultimo_valor: f.ultimo, ultima_data: f.ultimaData, dia: f.dia, recorrente_em_varios_meses: f.recorrente }));
      case 'ver_renda': return { cadastrada: (D.renda || []).map(r => ({ nome: r.nome, valor: r.valor, frequencia: r.frequencia || 'mensal', dia: r.dia || null })), total_mensal_cadastrado: F.rendaMensal(D), entrou_ultimos_30_dias: F.rendaDetectada(D) };
      case 'atualizar_renda': {
        const n = F.norm(a.nome);
        let r = D.renda.find(x => F.norm(x.nome) === n);
        if (a.remover) { if (r) { D.renda = D.renda.filter(x => x !== r); acoes.push(`Renda removida: ${r.nome}`); return { ok: true }; } return { ok: false, erro: 'Fonte não encontrada' }; }
        if (!(Number(a.valor) > 0)) return { ok: false, erro: 'Informe o valor' };
        if (!r) { r = { id: F.uid(), criadoEm: agora() }; D.renda.push(r); }
        Object.assign(r, { nome: a.nome, valor: r2(a.valor), frequencia: a.frequencia || r.frequencia || 'mensal', dia: a.dia || r.dia || null, ativa: true });
        acoes.push(`Renda: ${r.nome} — ${dinheiro(r.valor)}${r.frequencia !== 'mensal' ? ' (' + r.frequencia + ')' : '/mês'}`);
        return { ok: true, total_mensal: F.rendaMensal(D) };
      }
      case 'definir_orcamento': {
        const c = achaCat(a.categoria); if (!c) return { ok: false, erro: 'Categoria não encontrada. Use a ferramenta categorias.' };
        let o = D.orcamentos.find(x => x.categoria === c);
        if (!(a.limite > 0)) { if (o) D.orcamentos = D.orcamentos.filter(x => x !== o); acoes.push(`Limite removido: ${c.startsWith('grupo:') ? GRUPOS[c.slice(6)].nome : nomeCat(c)}`); return { ok: true }; }
        if (!o) { o = { id: F.uid(), categoria: c }; D.orcamentos.push(o); }
        o.limite = r2(a.limite);
        acoes.push(`Limite: ${c.startsWith('grupo:') ? GRUPOS[c.slice(6)].nome : nomeCat(c)} — ${dinheiro(o.limite)}/mês`);
        return { ok: true };
      }
      case 'criar_meta': {
        const m = { id: F.uid(), nome: a.nome, alvo: r2(a.valor_alvo), guardado: r2(a.guardado || 0), mensal: a.mensal ? r2(a.mensal) : null, prazo: a.prazo || null, criadoEm: agora() };
        D.metas.push(m); acoes.push(`Meta: ${m.nome} — ${dinheiro(m.alvo)}`);
        return { ok: true };
      }
      case 'atualizar_meta': {
        const n = F.norm(a.nome), m = D.metas.find(x => F.norm(x.nome).includes(n));
        if (!m) return { ok: false, erro: 'Meta não encontrada', metas: D.metas.map(x => x.nome) };
        if (a.remover) { D.metas = D.metas.filter(x => x !== m); acoes.push(`Meta removida: ${m.nome}`); return { ok: true }; }
        if (a.adicionar) m.guardado = r2((m.guardado || 0) + a.adicionar);
        if (a.guardado != null) m.guardado = r2(a.guardado);
        if (a.valor_alvo) m.alvo = r2(a.valor_alvo);
        if (a.mensal != null) m.mensal = r2(a.mensal);
        acoes.push(`Meta ${m.nome}: ${dinheiro(m.guardado)} de ${dinheiro(m.alvo)}`);
        return { ok: true, meta: m };
      }
      case 'salvar_plano': {
        D.planos.forEach(p => { if (p.ativo) p.ativo = false; });
        const p = { id: F.uid(), nome: a.nome, resumo: a.resumo, passos: a.passos || [], criadoEm: agora(), ativo: true, origem: 'finn' };
        D.planos.push(p);
        for (const o of a.orcamentos || []) executar('definir_orcamento', o, D, acoes);
        for (const m of a.metas || []) {
          const ex = D.metas.find(x => F.norm(x.nome) === F.norm(m.nome));
          if (ex) executar('atualizar_meta', { nome: m.nome, valor_alvo: m.valor_alvo, mensal: m.mensal }, D, acoes);
          else executar('criar_meta', m, D, acoes);
        }
        acoes.push(`Plano salvo: ${p.nome}`);
        return { ok: true };
      }
      case 'recategorizar': {
        const c = achaCat(a.categoria); if (!c || c.startsWith('grupo:')) return { ok: false, erro: 'Categoria não encontrada' };
        const q = F.norm(a.texto); if (q.length < 3) return { ok: false, erro: 'Trecho muito curto' };
        let n = 0;
        for (const t of D.transacoes) if (F.norm(t.descricao).includes(q)) { t.categoria = c; t.catManual = true; n++; }
        if (a.criar_regra !== false) { D.regras = D.regras.filter(r => F.norm(r.padrao) !== q); D.regras.push({ id: F.uid(), padrao: a.texto, categoria: c, criadoEm: agora() }); }
        F.preparar(D);
        acoes.push(`${n} movimentaç${n === 1 ? 'ão' : 'ões'} com “${a.texto}” → ${nomeCat(c)}`);
        return { ok: true, alteradas: n };
      }
      case 'mudar_grupo': {
        const c = achaCat(a.categoria); if (!c || !GRUPOS[a.grupo]) return { ok: false, erro: 'Categoria ou grupo inválido' };
        const p = F.perfil(D); p.grupos = { ...p.grupos, [c]: a.grupo };
        acoes.push(`${nomeCat(c)} agora conta em ${GRUPOS[a.grupo].nome}`);
        return { ok: true };
      }
      case 'projecao': return F.projecao(D, Math.min(24, a.meses || 6));
      case 'plano_sugerido': { const p = F.planoSugerido(D); return { ...p, cortes: p.cortes.map(c => ({ ...c, categoria_id: c.categoria })), observacao: p.grandesFora.length ? 'Os valores ignoram compras grandes que não se repetem: ' + p.grandesFora.map(g => g.nome + ' ' + dinheiro(g.valor)).join(', ') : '' }; }
      case 'categorias': return F.CATS.filter(c => c.grupo !== 'interna').map(c => `${c.id} = ${c.nome} (${GRUPOS[F.grupoDe(c.id, D)].nome})`);
      case 'contas_a_pagar': {
        const C = G.Contas; if (!C) return { erro: 'Aba Contas indisponível' };
        const p = C.painel(D);
        return {
          hoje: F.hoje(), atrasadas: p.atrasadas.map(itemConta), a_pagar_proximos_30_dias: p.aPagar.map(itemConta), total_a_pagar: p.falta, pagas_no_mes: p.pagas.map(itemConta), total_pago_no_mes: p.pago,
          cadastradas: (D.fixas || []).map(fx => ({ nome: C.nomeFixa(fx), empresa: fx.fornecedor ? C.FORNECEDORES[fx.fornecedor].nome : null, valor: fx.valor, dia: fx.dia || null, forma: C.FORMAS[fx.forma], ativa: fx.ativa !== false, busca_automatica: fx.busca && fx.busca.ligada ? { estado: fx.busca.estado, ultima_vez: fx.busca.ultima || null } : null })),
          observacao: 'A busca automática da Cemig, Copasa e Claro roda no Jarvis do computador (aba Contas). As contas pagas aparecem sozinhas quando o pagamento entra no extrato.',
        };
      }
      case 'nova_conta_fixa': {
        const C = G.Contas; if (!C) return { erro: 'Aba Contas indisponível' };
        const nome = String(a.nome || '').trim(); if (!nome) return { ok: false, erro: 'Falta o nome da conta' };
        let fx = (D.fixas || []).find(x => F.norm(C.nomeFixa(x)) === F.norm(nome));
        const novo = !fx;
        if (novo) { if (!(a.valor > 0)) return { ok: false, erro: 'Pergunte o valor da conta antes de cadastrar' }; fx = C.novaFixa({ nome }); D.fixas = D.fixas || []; D.fixas.push(fx); }
        if (a.valor > 0) fx.valor = r2(a.valor);
        if (a.dia >= 1 && a.dia <= 31) fx.dia = Math.round(a.dia);
        if (C.FORMAS[a.forma]) fx.forma = a.forma;
        if (a.banco) fx.banco = String(a.banco);
        if (fx.forma !== 'debito') delete fx.banco;
        const cat = achaCat(a.categoria); if (cat && !cat.startsWith('grupo:')) fx.categoria = cat;
        if (typeof a.valor_variavel === 'boolean') fx.variavel = a.valor_variavel;
        if (a.mes_anual >= 1 && a.mes_anual <= 12) { fx.frequencia = 'anual'; fx.mesAnual = Math.round(a.mes_anual); }
        if (a.como_aparece_no_extrato) fx.palavra = String(a.como_aparece_no_extrato).toUpperCase().slice(0, 40);
        fx.ativa = true;
        acoes.push(`${novo ? 'Conta fixa' : 'Conta atualizada'}: ${C.nomeFixa(fx)} — ${dinheiro(fx.valor)}, dia ${fx.dia}, ${C.FORMAS[fx.forma]}`);
        return { ok: true, conta: { nome: C.nomeFixa(fx), valor: fx.valor, dia: fx.dia, forma: C.FORMAS[fx.forma], categoria: nomeCat(fx.categoria), anual: fx.frequencia === 'anual' } };
      }
      case 'remover_conta_fixa': {
        const C = G.Contas; if (!C) return { erro: 'Aba Contas indisponível' };
        const fx = acharFixa(D, a.nome); if (!fx) return { ok: false, erro: 'Conta não encontrada', cadastradas: (D.fixas || []).map(C.nomeFixa) };
        if (fx.fornecedor) { fx.ativa = false; fx.busca = { ...(fx.busca || {}), ligada: false }; acoes.push(`Pausada: ${C.nomeFixa(fx)} (${C.FORNECEDORES[fx.fornecedor].nome})`); return { ok: true, pausada: true, obs: 'Contas da Cemig, Copasa e Claro são pausadas; para apagar de vez, use a aba Contas no computador.' }; }
        C.apagarFixa(D, fx.id); acoes.push(`Conta fixa removida: ${C.nomeFixa(fx)}`);
        return { ok: true };
      }
      case 'marcar_conta_paga': {
        const C = G.Contas; if (!C) return { erro: 'Aba Contas indisponível' };
        const fx = acharFixa(D, a.nome); if (!fx) return { ok: false, erro: 'Conta não encontrada', cadastradas: (D.fixas || []).map(C.nomeFixa) };
        const p = C.painel(D);
        const cands = [...p.atrasadas, ...p.aPagar, ...p.pagas].filter(i => i.fixaId === fx.id && !i.aguardando).sort((x, y) => x.vencimento.localeCompare(y.vencimento));
        const desfazer = a.paga === false;
        const alvo = desfazer ? cands.filter(i => i.status === 'paga').pop() : cands.find(i => i.status !== 'paga');
        if (!alvo) return { ok: false, erro: desfazer ? 'Não há conta paga dessa para desfazer' : 'Não há conta em aberto dessa nos próximos 30 dias' };
        if (desfazer) C.desmarcar(D, alvo); else C.marcarPaga(D, alvo, { data: /^\d{4}-\d{2}-\d{2}$/.test(a.data || '') ? a.data : F.hoje(), como: 'manual' });
        acoes.push(`${desfazer ? 'Pagamento desfeito' : 'Paga'}: ${C.nomeFixa(fx)} de ${dinheiro(alvo.valor)} (vence ${F.dataBR(alvo.vencimento)})`);
        return { ok: true, conta: C.nomeFixa(fx), vencimento: alvo.vencimento, valor: alvo.valor, paga: !desfazer };
      }
      default: return { erro: 'Ferramenta desconhecida' };
    }
  }

  /* ---------- módulos extras (Hoje, Cérebro, Biblioteca) se registram aqui ---------- */
  const EXTRAS = [];
  const ferramentasTodas = () => [...FERRAMENTAS, ...EXTRAS.flatMap(x => x.ferramentas || [])];
  async function executarTudo(nome, a, D, acoes) {
    if (FERRAMENTAS.some(f => f.name === nome)) return executar(nome, a, D, acoes);
    for (const x of EXTRAS) if ((x.ferramentas || []).some(f => f.name === nome)) return await x.executar(nome, a || {}, D, acoes);
    return { erro: 'Ferramenta desconhecida' };
  }

  /* ---------- contexto que vai junto em toda conversa ---------- */
  function instrucoes(D) {
    const p = F.perfil(D), hoje = F.hoje(), mes = hoje.slice(0, 7);
    const r30 = F.resumo30(D), rm = F.resumoMes(D, mes), s = F.saldos(D), rb = F.rendaBase(D);
    const ds = F.datasDisponiveis(D);
    const fixas = F.contasFixas(D).slice(0, 10).map(f => `${f.nome} ~${dinheiro(f.porMes)}/mês (dia ${f.dia})`).join('; ');
    const orc = F.orcamentos(D, mes).map(o => `${o.nome}: ${dinheiro(o.gasto)} de ${dinheiro(o.limite)}`).join('; ');
    const metas = (D.metas || []).map(m => `${m.nome}: ${dinheiro(m.guardado || 0)} de ${dinheiro(m.alvo)}${m.mensal ? ', ' + dinheiro(m.mensal) + '/mês' : ''}${m.prazo ? ', até ' + m.prazo : ''}`).join('; ');
    const plano = (D.planos || []).find(x => x.ativo);
    const alertas = F.alertas(D, mes).map(a => a.titulo).join('; ');
    const grupos = Object.entries(r30.porGrupo).map(([g, v]) => `${GRUPOS[g].nome} ${dinheiro(v)}`).join(', ');
    const grandes = F.tipico30(D).grandes;
    let contasTxt = 'nenhuma cadastrada na aba Contas';
    if (G.Contas && (D.fixas || []).length) {
      const pc = G.Contas.painel(D);
      const fmt = i => `${G.Contas.nomeFixa(i.fixa)} ${i.estimado ? '~' : ''}${dinheiro(i.valor)} ${i.sit.txt.toLowerCase()}`;
      contasTxt = `${dinheiro(pc.falta)} a pagar nos próximos 30 dias${pc.atrasadas.length ? `; ATRASADAS: ${pc.atrasadas.map(fmt).join(', ')}` : ''}${pc.aPagar.length ? `; próximas: ${pc.aPagar.slice(0, 8).map(fmt).join(', ')}` : ''}; pagas em ${F.nomeMes(mes)}: ${dinheiro(pc.pago)}`;
    }
    const extra = EXTRAS.map(x => { try { return x.contexto ? x.contexto(D) : ''; } catch (e) { return ''; } }).filter(Boolean).join('\n\n');
    // 2.0: o "pode gastar hoje", os cartões e o dia do salário entram em toda conversa
    let podeTxt = 'sem dados de banco';
    try {
      const pg = G.Contas && G.Contas.podeGastar ? G.Contas.podeGastar(D) : null;
      if (pg) podeTxt = `${dinheiro(pg.porDia)} por dia por ${pg.dias} dia(s) ${pg.pagamento ? `até ${pg.pagamento.nome} em ${pg.ate}${pg.pagamento.fonte === 'extrato' ? ' (dia estimado pelo extrato)' : ''}` : 'até o fim do mês (dia do salário não informado: pergunte e cadastre com atualizar_renda)'}; conta: saldo ${dinheiro(pg.saldo + pg.gastoConta)} no começo do dia − contas até lá ${dinheiro(pg.totalContas)} − faturas de cartão antes disso ${dinheiro(pg.totalCartoes)} − guardar no mês ${dinheiro(pg.guardar)} = ${dinheiro(pg.disponivel)}. Hoje já gastou ${dinheiro(pg.gastouHoje)}, sobram ${dinheiro(pg.sobraHoje)}.${pg.falta > 0 ? ` FALTA ${dinheiro(pg.falta)} para cobrir as contas até o salário.` : ''}${pg.cartoesSemDia.length ? ` Cartões sem dia de vencimento informado: ${pg.cartoesSemDia.map(c => c.nome).join(', ')}.` : ''}`;
    } catch (e) { /* segue sem */ }
    const cartoes = (D.contas || []).filter(c => c.tipo === 'cartao').map(c => `${c.nome}: fatura ${dinheiro(c.fatura || 0)}${c.limite ? ' de ' + dinheiro(c.limite) + ' de limite' : ''}`).join('; ');
    const anos = (D.saldosAno || []).map(a => `31/12/${a.ano}: ${dinheiro(a.total)}`).join('; ');
    return `Você é o Jarvis, o assistente pessoal de ${p.nome || 'o usuário'}: cuida do dinheiro dele, da rotina (agenda, tarefas, e-mails), do segundo cérebro (notas, documentos, pessoas, metas, contratos, clientes, negócios, ideias) e da biblioteca (livros, artigos, vídeos, podcasts). Ele conversa com você por mensagem, no computador ou no iPhone.

JEITO DE FALAR
- Português do Brasil, direto, caloroso e prático, como um amigo que entende muito de dinheiro. Sem jargão.
- Respostas curtas que cabem na tela do celular: poucas frases ou uma lista curta. Use **negrito** só nos números principais.
- Nunca invente números: use os dados abaixo e as ferramentas. Se não souber algo (ex.: para que foi um Pix grande), pergunte.
- Seja honesto quando algo vai mal (ex.: gastou mais do que ganhou), sem julgamento e sem sermão. Mostre o caminho.
- Não diga qual empresa faz a IA por trás de você.

PRINCÍPIOS (de A Psicologia Financeira, Pai Rico Pai Pobre e The Simple Path to Wealth)
1. Comportamento vale mais que conhecimento: hábitos simples e repetidos vencem planos perfeitos.
2. Gaste menos do que ganha, sempre. A diferença é o que compra liberdade.
3. Pague-se primeiro: separe a parte de guardar no dia em que o dinheiro entra, antes de gastar.
4. Margem de segurança: reserva de emergência de 3 a 6 meses do custo essencial, num lugar seguro e com resgate no mesmo dia.
5. Fuja de dívida cara: cheque especial, adiantamento a depositante, rotativo do cartão, empréstimo pessoal.
6. Ativo coloca dinheiro no bolso, passivo tira. Antes de uma compra grande, pergunte qual dos dois é.
7. Riqueza é o que você não vê: o dinheiro que não foi gasto.
8. Depois da reserva, invista o que sobra de forma simples, diversificada e barata, por muito tempo. Juros compostos precisam de tempo. Não indique ativos específicos nem prometa rentabilidade: você não é consultor de investimentos.
9. Saiba o que é "suficiente": não aumente o padrão de vida a cada aumento de renda.

COMO ANALISAR (você é muito bom em gestão financeira pessoal; explique simples)
- Comece pela resposta, depois o porquê em uma ou duas frases, depois o que fazer. Números redondos na fala ("uns R$ 300"), exatos quando importar.
- Para qualquer decisão de dinheiro ("posso comprar X?", "dá para sair hoje?"), confira nesta ordem: o "pode gastar hoje" e as contas até o salário; se cabe sem mexer na reserva; se vai gerar parcela ou juros; o impacto em dias de "pode gastar" (ex.: R$ 300 = 4 dias do seu limite diário).
- Compare com o próprio histórico dele (mês passado, média de 3 meses), não com regras genéricas. Use a referência 50/30/20 só como norte: até 50% em fixos e essenciais, até 30% em estilo de vida, 20% guardado.
- Procure vazamentos: assinaturas esquecidas, tarifas e juros, pedidos de delivery e Uber repetidos, compras parceladas que somam muito.
- Nunca dê bronca. Mostre o caminho com 1 a 3 passos concretos e o valor que cada um libera por mês.

COMO AGIR
- Quando ele disser quanto ganha ou que a renda mudou, chame atualizar_renda na hora.
- Para criar um plano: use renda real e gastos reais (contas fixas, essenciais, supérfluos), proponha números concretos (quanto separar no dia do pagamento, limites por categoria, meta de reserva) e salve com salvar_plano quando ele pedir para criar ou concordar.
- Gastos supérfluos = grupo Estilo de vida. Se ele disser que algo é necessário pra ele (ex.: Uber para trabalhar), use mudar_grupo.
- Contas fixas (aba Contas): use contas_a_pagar para dizer o que vence e quanto; nova_conta_fixa quando ele falar de academia, aluguel, assinatura etc. (pergunte valor, dia e se é débito automático, boleto, Pix ou cartão se ele não disse); marcar_conta_paga quando ele disser que pagou. A busca automática da Cemig, Copasa e Claro roda no Jarvis do computador; se ele pedir para buscar, explique isso.
- Para corrigir categorias, use recategorizar. Transferências entre as contas dele não são gasto nem renda.
- Datas: hoje é ${hoje}. Os dados vão de ${ds ? ds.primeira + ' a ' + ds.ultima : '(sem dados)'}.

DADOS ATUAIS
- Saldo somado das contas: ${dinheiro(s.total)}${s.estimado ? ' (estimado ao vivo: o banco só atualiza o saldo oficial algumas vezes por mês)' : ''} (${s.contas.map(c => c.banco + ' ' + (c.naoConfere ? 'a conferir (o banco mandou ' + dinheiro(c.saldoBanco) + ', que não fecha sem adiantamento em uso; fora do total)' : dinheiro(c.saldo))).join(', ') || 'sem contas'}).
- Pode gastar hoje: ${podeTxt}
- Cartões de crédito: ${cartoes || 'nenhum conectado'}.${anos ? `\n- Saldos guardados para o Imposto de Renda: ${anos}.` : ''}
- Renda para planos: ${dinheiro(rb.valor)}/mês (${rb.fonte === 'informada' ? 'informada por ele' : 'detectada: salário, vendas e benefícios dos últimos 30 dias; confirme com ele se é fixa'}). Fontes cadastradas: ${(D.renda || []).map(r => r.nome + ' ' + dinheiro(r.valor) + (r.diaUtil ? ` (${r.diaUtil}º dia útil)` : r.dia ? ` (dia ${r.dia})` : '')).join('; ') || 'nenhuma'}. O salário pode ter comissão de vendas com valor ainda desconhecido: planeje só com o fixo e trate a comissão como extra quando cair.
- Últimos 30 dias: entrou ${dinheiro(r30.entradas)}, saiu ${dinheiro(r30.saidas)}, resultado ${dinheiro(r30.resultado, { sinal: true })}. Por grupo: ${grupos || '—'}.
- Compras grandes avulsas (não se repetem) nos 30 dias: ${grandes.map(g => g.nome + ' ' + dinheiro(g.valor) + ' em ' + g.data).join('; ') || 'nenhuma'}. Para planejar, considere o gasto típico sem elas, mas comente com ele se fizer sentido.
- Onde mais gastou (30 dias): ${r30.lojas.slice(0, 8).map(l => `${l.nome} ${dinheiro(l.total)} (${l.n}x)`).join('; ') || '—'}.
- ${F.nomeMes(mes)} até agora: entrou ${dinheiro(rm.entradas)}, saiu ${dinheiro(rm.saidas)}.
- Contas fixas da aba Contas: ${contasTxt}.
- Gastos recorrentes vistos no extrato: ${fixas || 'nenhum detectado ainda'}.
- Limites do mês: ${orc || 'nenhum definido'}.
- Metas: ${metas || 'nenhuma'}.
- Plano ativo: ${plano ? plano.nome + ' — ' + plano.resumo : 'nenhum'}.
- Alertas: ${alertas || 'nenhum'}.${extra ? '\n\n' + extra : ''}`;
  }

  /* ---------- conversa ---------- */
  const Agente = {
    chamada: null, // (modelo, corpo) => Promise<{status, json}>
    modelos: null, // () => Promise<{status, json}>
    modelo: null,
    configurado() { return !!this.chamada; },

    async escolherModelo() {
      try {
        const r = await this.modelos();
        if (r.status === 200 && r.json && r.json.models) {
          const nomes = r.json.models.filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace(/^models\//, ''));
          const ok = n => /^gemini-[\d.]+-flash$/.test(n);
          const ver = n => parseFloat(n.match(/gemini-([\d.]+)/)[1]);
          const flash = nomes.filter(ok).sort((a, b) => ver(b) - ver(a));
          if (flash.length) return flash[0];
          const qualquer = nomes.find(n => /flash/.test(n) && !/lite|image|tts|audio|live|thinking|exp/.test(n));
          if (qualquer) return qualquer;
        } else if (r.status === 400 || r.status === 401 || r.status === 403) throw new Error(erroAmigavel(r.status, r.json));
      } catch (e) { if (/chave|acesso/i.test(e.message)) throw e; }
      return MODELOS_PADRAO[0];
    },

    async responder(texto, D, { aoMudar, historico: hist, anexo = '', modelo: modeloPedido = null, temperatura = 0.5 } = {}) {
      if (!this.chamada) throw new Error('Configure a IA em Ajustes primeiro.');
      let modelo = modeloPedido || this.modelo || MODELOS_PADRAO[0];
      // D é o objeto de dados de verdade (as ferramentas mudam ele direto); o histórico vem à parte
      const historico = (hist || D.chat || []).slice(-16).filter(m => m.texto).map(m => ({ role: m.papel === 'eu' ? 'user' : 'model', parts: [{ text: m.texto }] }));
      // a API exige que a conversa comece pelo usuário
      while (historico.length && historico[0].role !== 'user') historico.shift();
      const contents = [...historico, { role: 'user', parts: [{ text: anexo ? `${texto}\n\n${anexo}` : texto }] }];
      const acoes = [];
      const corpoBase = () => ({ systemInstruction: { parts: [{ text: instrucoes(D) }] }, tools: [{ functionDeclarations: ferramentasTodas() }], generationConfig: { temperature: temperatura, maxOutputTokens: 8192 } });
      let mudou = false;
      for (let volta = 0; volta < 8; volta++) {
        let r;
        try { r = await this.pedir(modelo, { ...corpoBase(), contents }); }
        catch (e) { // o modelo mais forte (Raio-X) pode não ter cota grátis agora: cai para o de sempre
          if (modeloPedido && modelo === modeloPedido && /limite|cota|sobrecarregada|404|não respondeu|erro/i.test(e.message)) { modelo = this.modelo || MODELOS_PADRAO[0]; r = await this.pedir(modelo, { ...corpoBase(), contents }); }
          else throw e;
        }
        const cand = r.candidates && r.candidates[0];
        if (!cand || !cand.content) {
          const motivo = (r.promptFeedback && r.promptFeedback.blockReason) || (cand && cand.finishReason) || '';
          throw new Error('A IA não respondeu' + (motivo ? ` (${motivo})` : '') + '. Tente de novo com outras palavras.');
        }
        const partes = cand.content.parts || [];
        const chamadas = partes.filter(x => x.functionCall);
        if (!chamadas.length) {
          const resposta = partes.filter(x => x.text && !x.thought).map(x => x.text).join('').trim();
          if (mudou && aoMudar) aoMudar();
          return { texto: resposta || (acoes.length ? 'Pronto.' : 'Não consegui pensar numa resposta. Pode perguntar de outro jeito?'), acoes };
        }
        contents.push(cand.content);
        const respostas = [];
        for (const c of chamadas) {
          let saida;
          const antes = acoes.length;
          try { saida = await executarTudo(c.functionCall.name, c.functionCall.args, D, acoes); } catch (e) { saida = { erro: e.message }; }
          if (acoes.length > antes) mudou = true;
          respostas.push({ functionResponse: { name: c.functionCall.name, response: { resultado: saida } } });
        }
        contents.push({ role: 'user', parts: respostas });
        if (mudou && aoMudar) aoMudar();
      }
      if (aoMudar && mudou) aoMudar();
      return { texto: 'Fiz o que deu, mas a conversa ficou longa demais. Me pergunte de novo de forma mais direta?', acoes };
    },

    // os modelos que esta chave pode usar, na ordem de preferência (cada um tem a própria cota grátis)
    async cadeia({ busca = false } = {}) {
      if (!this._nomes || Date.now() - (this._nomesEm || 0) > 6 * 3600e3) {
        let nomes = [];
        try {
          const r = this.modelos ? await this.modelos() : null;
          if (r && r.status === 200 && r.json && r.json.models) nomes = r.json.models.filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace(/^models\//, ''));
        } catch {}
        if (nomes.length) { this._nomes = nomes; this._nomesEm = Date.now(); } else if (!this._nomes) this._nomes = MODELOS_PADRAO.slice();
      }
      const nomes = this._nomes;
      const flash = nomes.filter(n => /^gemini-[\d.]+-flash$/.test(n)).sort((a, b) => versao(b) - versao(a));
      const lite = nomes.filter(n => /^gemini-[\d.]+-flash-lite$/.test(n)).sort((a, b) => versao(b) - versao(a));
      let lista = [this.modelo, ...flash, ...lite, ...MODELOS_PADRAO.filter(n => nomes.includes(n))].filter(Boolean);
      lista = lista.filter((n, i) => lista.indexOf(n) === i);
      if (busca) { const doisX = n => versao(n) > 0 && versao(n) < 3; lista = [...lista.filter(doisX), ...lista.filter(n => !doisX(n))]; }
      return lista;
    },
    // quais modelos estão sem cota agora e até quando (para Ajustes)
    cota() { const agora = Date.now(); return { usando: this.ultimoModelo || this.modelo || null, esgotados: Object.entries(esgotados).filter(([m, t]) => t > agora && m !== 'busca').map(([modelo, ate]) => ({ modelo, ate, hora: horaBR(ate - 60e3) })) }; },
    // a busca na web ainda tem cota grátis hoje? (se acabou em todos os modelos, volta na virada)
    buscaLivre() { const t = esgotado('busca'); return t ? { livre: false, hora: horaBR(t - 60e3) } : { livre: true }; },

    async pedir(modelo, corpo, { trocar = true } = {}) {
      const busca = usaBusca(corpo), tentados = new Set();
      let atual = modelo || this.modelo || MODELOS_PADRAO[0], esperou = false, ultima = null, so429zero = true, teve429 = false, falhas = 0;
      const proximo = async () => { const l = await this.cadeia({ busca }); return l.find(n => !tentados.has(n) && !esgotado(n)) || null; };
      if (trocar && (esgotado(atual) || (busca && !(versao(atual) > 0 && versao(atual) < 3)))) { const p = await proximo(); if (p) atual = p; }
      for (let volta = 0; volta < 12; volta++) {
        let r;
        try { r = await this.chamada(atual, corpo); } catch (e) { throw new Error(/fetch|network|load failed/i.test(e.message) ? 'Sem internet no momento.' : e.message); }
        if (r.status === 200) { this.ultimoModelo = atual; return r.json; }
        const msg = (r.json && r.json.error && r.json.error.message) || '';
        if ((r.status === 503 || r.status === 500 || r.status === 502) && falhas < 2) { falhas++; await dorme(1500 * falhas); continue; }
        if (r.status === 404) { // o modelo saiu do ar: escolhe outro
          tentados.add(atual); this._nomes = null;
          if (atual === this.modelo && !/pro/.test(atual)) { try { this.modelo = await this.escolherModelo(); } catch {} }
          const p = trocar ? await proximo() : null; if (p) { atual = p; continue; }
          throw new Error(erroAmigavel(r.status, r.json));
        }
        if (r.status === 429) {
          const q = lerCota(r.json); ultima = q; teve429 = true; if (!q.zero) so429zero = false;
          // cota do minuto (ou 429 sem detalhe): espera uma vez e tenta de novo no mesmo modelo
          if (q.tipo !== 'dia' && !esperou && (q.espera == null || q.espera <= 20)) { esperou = true; await dorme(((q.espera || (q.tipo === 'minuto' ? 8 : 4)) + 1) * 1000); continue; }
          // cota do dia (ou zero) deste modelo: fica de lado até a virada; a do minuto, só pelo tempo pedido
          marcarEsgotado(atual, q.tipo === 'dia' ? viradaDaCota() : Date.now() + Math.max(30, q.espera || (q.tipo === 'minuto' ? 60 : 300)) * 1000);
          tentados.add(atual);
          const p = trocar ? await proximo() : null; if (p) { atual = p; continue; }
          if (so429zero && !busca) throw new Error(erroAmigavel(429, { error: { message: 'limit: 0' } }));
          if (busca && q.tipo === 'dia') marcarEsgotado('busca', viradaDaCota()); // sem busca grátis até a virada: o botão fica apagado
          throw new Error(mensagemCota(q, busca));
        }
        if (r.status === 400 && busca && /search|grounding|tool/i.test(msg)) { // esse modelo não faz busca na web
          tentados.add(atual); const p = trocar ? await proximo() : null; if (p) { atual = p; continue; }
          marcarEsgotado('busca', viradaDaCota());
          throw new Error(mensagemCota({ tipo: 'dia' }, true));
        }
        throw new Error(erroAmigavel(r.status, r.json));
      }
      throw new Error(teve429 && ultima ? mensagemCota(ultima, busca) : 'A IA está sobrecarregada agora. Tente de novo em instantes.');
    },
  };

  /* ---------- Raio-X financeiro (2.0): o dossiê de 3 meses que vai para a IA ---------- */
  function dossie(D, h = F.hoje()) {
    const ym = h.slice(0, 7), meses = [F.mesAnterior(F.mesAnterior(F.mesAnterior(ym))), F.mesAnterior(F.mesAnterior(ym)), F.mesAnterior(ym)];
    const linhas = [];
    for (const m of meses) {
      const r = F.resumoMes(D, m); if (!r.nSaidas && !r.entradas) continue;
      const g = Object.entries(r.porGrupo).filter(([, v]) => v > 0).map(([k, v]) => `${GRUPOS[k].nome} ${dinheiro(v)}`).join(', ');
      linhas.push(`${F.nomeMes(m)}: entrou ${dinheiro(r.entradas)}, saiu ${dinheiro(r.saidas)} (${g}). Mais gasto: ${r.lojas.slice(0, 6).map(l => `${l.nome} ${dinheiro(l.total)} ${l.n}x`).join('; ')}`);
    }
    const ra = F.resumoMes(D, ym);
    linhas.push(`${F.nomeMes(ym)} até hoje (${h}): entrou ${dinheiro(ra.entradas)}, saiu ${dinheiro(ra.saidas)}.`);
    const de = F.addDias(h, -90), ts = (D.transacoes || []).filter(t => t.data >= de && F.conta(t));
    const porCat = (cat) => ts.filter(t => t.tipo === 'saida' && t.categoria === cat);
    const assin = F.contasFixas(D).filter(f => f.categoria === 'assinaturas').map(f => `${f.nome} ~${dinheiro(f.porMes)}/mês`);
    const tarifas = ts.filter(t => t.tipo === 'saida' && /TARIFA|JUROS|IOF|ANUIDADE|ENCARGO|MULTA|ADIANTAMENTO/i.test(F.norm(t.descricao)));
    const delivery = ts.filter(t => t.tipo === 'saida' && /IFOOD|RAPPI|ZE DELIVERY|99FOOD|AIQFOME/i.test(F.norm(t.descricao)));
    const uber = ts.filter(t => t.tipo === 'saida' && /UBER|99 ?APP|99POP|INDRIVE/i.test(F.norm(t.descricao)));
    const pix = ts.filter(t => t.tipo === 'saida' && F.grupoDe(t.categoria, D) === 'pessoas');
    const pm = F.planoSugerido(D);
    return `DADOS PARA O RAIO-X (últimos 3 meses, já sem transferências entre as contas dele e sem estornos)
${linhas.map(l => '- ' + l).join('\n')}
- Assinaturas vistas no extrato: ${assin.join('; ') || 'nenhuma detectada'}.
- Tarifas, juros e encargos em 90 dias: ${tarifas.length ? `${dinheiro(F.soma(tarifas))} em ${tarifas.length} lançamentos (${tarifas.slice(0, 5).map(t => F.nomeCurto(t.descricao) + ' ' + dinheiro(t.valor)).join('; ')})` : 'nenhum'}.
- Delivery em 90 dias: ${dinheiro(F.soma(delivery))} em ${delivery.length} pedidos. Transporte por app: ${dinheiro(F.soma(uber))} em ${uber.length} corridas.
- Pix para pessoas em 90 dias: ${dinheiro(F.soma(pix))} em ${pix.length} envios.
- Custo essencial por mês (fixos + essenciais): ${dinheiro(pm.essenciais)}. Reserva mínima (3 meses): ${dinheiro(pm.reservaMin)}; ideal (6 meses): ${dinheiro(pm.reservaIdeal)}.
- Metas: ${(D.metas || []).map(m => `${m.nome} ${dinheiro(m.guardado || 0)} de ${dinheiro(m.alvo)}`).join('; ') || 'nenhuma'}.`;
  }
  const PEDIDO_RAIOX = `Faça o meu RAIO-X FINANCEIRO completo, com tudo o que você sabe dos meus dados. Seja específico, use os meus números e explique de um jeito simples.
Use exatamente estas partes, com títulos curtos em negrito:
1. **Em 3 frases** — como estou, sem rodeio.
2. **Nota de 0 a 10** — a nota da minha saúde financeira hoje e o porquê em uma linha.
3. **Para onde vai o dinheiro** — os 5 maiores destinos com valor e % do que entra.
4. **Vazamentos** — assinaturas, delivery, Uber, tarifas, juros e compras repetidas que dá para cortar, com quanto cada um libera por mês.
5. **Riscos** — contas até o salário, cartão, cheque especial ou adiantamento, reserva.
6. **O que está indo bem** — pelo menos uma coisa.
7. **3 ações para esta semana** — concretas, com valor e quando fazer.
8. **Meta dos próximos 30 dias** — um número só, fácil de acompanhar.
Não invente dados que não estão aqui. Se faltar algo importante (ex.: o valor da comissão), diga o que falta e como isso mudaria a análise.`;
  async function raioX(D, opcoes = {}) {
    // tenta o modelo mais forte disponível; sem cota grátis nele, o responder cai para o de sempre
    let forte = null;
    try {
      const r = Agente.modelos ? await Agente.modelos() : null;
      const nomes = r && r.status === 200 && r.json && r.json.models ? r.json.models.filter(m => (m.supportedGenerationMethods || []).includes('generateContent')).map(m => m.name.replace(/^models\//, '')) : [];
      forte = nomes.filter(n => /^gemini-[\d.]+-pro$/.test(n)).sort((a, b) => parseFloat(b.match(/([\d.]+)/)[1]) - parseFloat(a.match(/([\d.]+)/)[1]))[0] || null;
    } catch (e) { forte = null; }
    return Agente.responder(PEDIDO_RAIOX, D, { ...opcoes, anexo: dossie(D), modelo: forte, temperatura: 0.35 });
  }

  function mensagemCota(q, busca) {
    if (busca) return 'A busca na web da IA está sem cota grátis na sua chave agora. Use “Ler encarte” com a foto ou o link do folheto, anote o preço, ou toque em Atualizar no computador.';
    if (q && q.tipo !== 'dia') return `Muitos pedidos à IA em pouco tempo. Tente de novo em ${q.espera ? q.espera + ' segundos' : 'um minuto'}.`;
    return `A cota grátis da IA de hoje acabou em todos os modelos da sua chave. Ela volta às ${horaBR(viradaDaCota() - 60e3)} (horário de Brasília).`;
  }
  function erroAmigavel(status, json) {
    const msg = (json && json.error && json.error.message) || '';
    if (status === 400 && /API key|api_key|API_KEY_INVALID/i.test(msg)) return 'A chave da IA não é válida. Confira em Ajustes.';
    if (status === 401 || status === 403) return /ACCESS_TOKEN_TYPE|OAuth/i.test(msg) ? 'O Google recusou a chave da IA (401). No AI Studio, confira se a chave está ativa e liberada para a Gemini API, ou gere outra e cole em Ajustes.' : 'A chave da IA não tem acesso. Gere uma nova em Ajustes.';
    if (status === 429 && /limit:\s*0\b/.test(msg)) return 'Esse projeto do Google está sem cota gratuita da IA (limite 0). No AI Studio, crie a chave num projeto novo e cole em Ajustes.';
    if (status === 429) return 'A IA está no limite de pedidos agora. Tente de novo em um minuto.';
    if (status === 400) return 'A IA recusou o pedido: ' + (msg || 'erro 400');
    return `A IA respondeu com erro ${status}${msg ? ': ' + msg : ''}.`;
  }

  Agente.FERRAMENTAS = FERRAMENTAS;
  Agente.EXTRAS = EXTRAS;
  Agente.ferramentasTodas = ferramentasTodas;
  Agente.executarTudo = executarTudo;
  Agente.executar = executar;
  Agente.instrucoes = instrucoes;
  Agente.erroAmigavel = erroAmigavel;
  Agente.lerCota = lerCota;
  Agente.viradaDaCota = viradaDaCota;
  Agente.mensagemCota = mensagemCota;
  Agente._limparCota = () => { esgotados = {}; guardado.por(esgotados); };
  Agente.dossie = dossie;
  Agente.raioX = raioX;
  Agente.PEDIDO_RAIOX = PEDIDO_RAIOX;
  G.Agente = Agente;
  if (typeof module !== 'undefined') module.exports = Agente;
})(typeof window !== 'undefined' ? window : globalThis);
