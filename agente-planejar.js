/* Jarvis Finance 2.1 — o Jarvis com as contas do planejar: "posso comprar?", o calendário do dinheiro,
   as assinaturas, o patrimônio e a comissão. As contas são do app (planejar.js); a IA só explica. */
(function (G) {
  'use strict';
  const F = G.Finn, A = G.Agente, P = G.Planejar;
  if (!A || !A.EXTRAS || !P) return;
  const S = (type, description, extra) => ({ type, ...(description ? { description } : {}), ...extra });
  const { dinheiro } = F;

  const FERRAMENTAS = [
    { name: 'posso_comprar', description: 'Diz se uma compra cabe agora: à vista (Pix/débito, mexe no "Pode gastar hoje" até o salário), no cartão em 1x ou parcelada (pesa na sobra típica do mês e no limite do cartão). Use sempre que ele perguntar "posso comprar...", "cabe...", "dá pra comprar...". Mostre o veredito e os números da ferramenta.',
      parameters: S('OBJECT', '', { properties: { valor: S('NUMBER', 'Valor total da compra em reais'), forma: S('STRING', 'avista, cartao ou parcelado', { enum: ['avista', 'cartao', 'parcelado'] }), parcelas: S('NUMBER', 'Número de parcelas, se parcelado'), o_que: S('STRING', 'O que ele quer comprar (opcional)') }, required: ['valor'] }) },
    { name: 'calendario_dinheiro', description: 'O calendário do dinheiro de um mês: em que dia entra o salário, vencem as contas, as faturas e as assinaturas, e (no mês atual) o saldo previsto dia a dia, o dia mais apertado e se fica negativo.',
      parameters: S('OBJECT', '', { properties: { mes: S('STRING', 'AAAA-MM (padrão: este mês)') } }) },
    { name: 'assinaturas', description: 'As assinaturas achadas no extrato (streaming, música, apps, nuvem, IA): valor, se é mensal ou anual, quanto custa por ano, aumentos de preço, novas, duplicadas, as que pararam de cobrar e as que ele marcou para cancelar.' },
    { name: 'marcar_assinatura', description: 'Marca uma assinatura como "manter" ou "vou cancelar" (ou tira a marcação). O Jarvis avisa se ela cobrar de novo depois de marcada para cancelar.',
      parameters: S('OBJECT', '', { properties: { nome: S('STRING', 'Nome do serviço, ex.: Netflix'), decisao: S('STRING', 'manter, cancelar ou nenhuma', { enum: ['manter', 'cancelar', 'nenhuma'] }) }, required: ['nome', 'decisao'] }) },
    { name: 'patrimonio', description: 'Patrimônio líquido (contas, investimentos e bens menos faturas e dívidas), o número da independência financeira (25 vezes o gasto de um ano), quanto falta, a renda passiva de hoje e em quantos anos chega com a sobra atual.' },
    { name: 'adicionar_bem', description: 'Anota um investimento, bem ou dívida que o banco não mostra (ex.: Tesouro Selic, CDB, moto, empréstimo, financiamento).',
      parameters: S('OBJECT', '', { properties: { nome: S('STRING', 'Nome'), valor: S('NUMBER', 'Valor atual em reais (dívida: quanto falta pagar)'), tipo: S('STRING', 'investimento, reserva, imovel, veiculo, outro ou divida', { enum: ['investimento', 'reserva', 'imovel', 'veiculo', 'outro', 'divida'] }) }, required: ['nome', 'valor', 'tipo'] }) },
    { name: 'comissao', description: 'A comissão dele (vendedor na TIM): o salário fixo, as comissões dos últimos 6 meses (anotadas ou achadas no extrato), a média, a deste mês e a sugestão de destino. O "Pode gastar" usa só o fixo.' },
    { name: 'anotar_comissao', description: 'Anota a comissão de um mês (quando ele disser quanto veio ou quanto vai vir). Valor 0 apaga.',
      parameters: S('OBJECT', '', { properties: { mes: S('STRING', 'AAAA-MM (padrão: este mês)'), valor: S('NUMBER', 'Valor da comissão em reais'), data: S('STRING', 'Dia em que caiu, AAAA-MM-DD (opcional)') }, required: ['valor'] }) },
  ];

  const mesOk = v => (/^\d{4}-\d{2}$/.test(String(v || '')) ? String(v) : F.hoje().slice(0, 7));
  function achaAssinatura(D, nome) {
    const n = F.norm(nome), l = P.assinaturas(D).lista;
    return l.find(a => F.norm(a.nome) === n) || l.find(a => F.norm(a.nome).includes(n) || n.includes(F.norm(a.nome))) || null;
  }

  async function executar(nome, a, D, acoes) {
    switch (nome) {
      case 'posso_comprar': {
        const r = P.possoComprar(D, { valor: a.valor, forma: a.forma || 'avista', parcelas: a.parcelas, nome: a.o_que });
        return { veredito: r.titulo, valor: r.valor, forma: r.forma, parcelas: r.parcelas, parcela: r.parcela || null, pode_gastar_por_dia_antes: r.antes, pode_gastar_por_dia_depois: r.depois, sobra_tipica_do_mes: r.folga, cartao: r.cartao || null, explicacao: r.linhas };
      }
      case 'calendario_dinheiro': {
        const c = P.calendario(D, mesOk(a.mes));
        const dias = c.dias.filter(x => x.eventos.length).map(x => ({ dia: x.data, eventos: x.eventos.map(e => `${e.tipo === 'entrada' ? '+' : '−'} ${e.nome}${e.valor != null ? ' ' + dinheiro(e.valor) : ''}${e.feito ? ' (feito)' : ''}${e.noCartao ? ' (no cartão)' : ''}`), saldo_previsto: x.saldo }));
        return { mes: c.ym, entra: c.totais.entra, sai: c.totais.sai, saldo_hoje: c.inicio, gasto_do_dia_a_dia_por_dia: c.diaADia, dia_mais_apertado: c.menor, fica_negativo: c.negativo, saldo_no_fim_do_mes: c.fim, atrasadas: c.atrasadas, dias };
      }
      case 'assinaturas': {
        const r = P.assinaturas(D);
        const um = x => ({ nome: x.nome, valor: x.valor, frequencia: x.freq, por_mes: x.porMes, por_ano: x.porAno, ultima: x.ultima, proxima: x.proxima, no_cartao: x.cartao, aumento: x.aumento, nova: x.nova, duplicada: !!x.duplicada, parece_assinatura: x.talvez, marcada: x.decisao, cobrou_depois_de_marcar_cancelar: x.cobrouDepois });
        return { ativas: r.ativas.map(um), total_por_mes: r.total.porMes, total_por_ano: r.total.porAno, marcadas_para_cancelar: r.cancelar, pararam_de_cobrar: r.paradas.map(x => ({ nome: x.nome, ultima: x.ultima, valor: x.valor })) };
      }
      case 'marcar_assinatura': {
        const s = achaAssinatura(D, a.nome);
        if (!s) return { erro: 'Não achei essa assinatura no extrato.' };
        P.decidirAssinatura(D, s.chave, a.decisao === 'nenhuma' ? null : a.decisao);
        acoes.push({ tipo: 'assinatura', nome: s.nome, decisao: a.decisao });
        return { ok: true, nome: s.nome, decisao: a.decisao, economia_por_ano: a.decisao === 'cancelar' ? s.porAno : 0 };
      }
      case 'patrimonio': {
        const p = P.patrimonio(D);
        return { liquido: p.liquido, ativos: p.ativos.map(x => ({ nome: x.nome, valor: x.valor, tipo: x.tipo })), dividas_e_faturas: p.passivos.map(x => ({ nome: x.nome, valor: x.valor })), financeiro: p.financeiro, independencia: { gasto_mensal: p.fi.gastoMensal, numero: p.fi.numero, percentual: Math.round(p.fi.pct * 1000) / 10, renda_passiva_hoje: p.fi.rendaPassiva, sobra_mensal_usada: p.fi.aporte, anos_estimados: p.fi.anos, juro_real_ao_ano: p.fi.taxa }, reserva_em_meses_de_custo_essencial: p.reservaMeses };
      }
      case 'adicionar_bem': {
        const b = P.salvarBem(D, a);
        acoes.push({ tipo: 'bem', nome: b.nome });
        return { ok: true, nome: b.nome, valor: b.valor, tipo: b.tipo };
      }
      case 'comissao': {
        const c = P.comissao(D);
        return { salario_fixo: c.fixo, meses: c.lista.map(x => ({ mes: x.ym, comissao: x.valor, origem: x.origem })), media: c.media, melhor: c.melhor, este_mes: c.esteMes, separa_no_pode_gastar_pct: c.separarPct, sugestao_para_a_deste_mes: c.sugestao };
      }
      case 'anotar_comissao': {
        const x = P.anotarComissao(D, { ym: mesOk(a.mes), valor: a.valor, data: a.data });
        acoes.push({ tipo: 'comissao', mes: mesOk(a.mes) });
        return x ? { ok: true, mes: x.ym, valor: x.valor } : { ok: true, apagada: true };
      }
    }
    return { erro: 'Ferramenta desconhecida' };
  }

  function contexto(D) {
    const as = P.assinaturas(D), c = P.comissao(D);
    const linhas = [];
    if (as.ativas.length) linhas.push(`- Assinaturas ativas no extrato: ${as.ativas.length}, ${dinheiro(as.total.porMes)} por mês (${dinheiro(as.total.porAno)} por ano)${as.cobrouDepois.length ? `. Atenção: ${as.cobrouDepois.map(x => x.nome).join(', ')} cobrou depois de ele marcar para cancelar` : ''}.`);
    if (c.fixo) linhas.push(`- Salário fixo: ${dinheiro(c.fixo.valor)}. Comissão: ${c.meses ? `média ${dinheiro(c.media)} (${c.meses} de 6 meses)` : 'ainda sem registro'}; ele ainda não sabe quanto vem por mês, então planos usam só o fixo.`);
    return `PLANEJAR (2.1)
${linhas.join('\n')}
- "Posso comprar X?", "cabe um tênis de 400?", "parcelo em 10x?" → posso_comprar e responda com o veredito e os números dela (antes e depois do "Pode gastar", parcela, sobra do mês).
- "Quando entra/sai dinheiro?", "vou ficar no vermelho?" → calendario_dinheiro. "Quanto gasto com assinatura?" → assinaturas. "Quanto eu tenho?", "independência financeira" → patrimonio.
- "Veio X de comissão" → anotar_comissao. Não invente valores de comissão.`;
  }

  A.EXTRAS.push({ ferramentas: FERRAMENTAS, executar, contexto });
})(typeof window !== 'undefined' ? window : globalThis);
