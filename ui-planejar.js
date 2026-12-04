/* Jarvis Finance 2.1 — telas do planejar (PC e iPhone): o calendário do dinheiro e as assinaturas (aba Contas),
   o "Posso comprar?" (Resumo e Hoje), e o patrimônio, a independência financeira e a comissão (aba Planos).
   As contas são do planejar.js; aqui é só a tela. */
(function () {
  'use strict';
  const F = window.Finn, P = window.Planejar;
  const EXT = window.FinnExt = window.FinnExt || {};
  for (const k of ['telas', 'folhas', 'acoes', 'titulos', 'icones']) EXT[k] = EXT[k] || {};
  for (const k of ['aoIniciar', 'antesDeSalvar', 'alertas', 'aoMudar']) EXT[k] = EXT[k] || [];
  if (!P) return;
  const U = () => window.__ui;
  const $ = (s, r = document) => r.querySelector(s);
  const { dinheiro } = F;
  const esc = s => F.esc(s);
  const A = EXT.acoes;
  const ST = { dia: null, posso: { valor: '', nome: '', forma: 'avista', parcelas: 3, cartao: '' }, todasAssin: false, ymComissao: null };

  Object.assign(EXT.icones, {
    alvo: '<circle cx="12" cy="12" r="8.5"/><circle cx="12" cy="12" r="4.5"/><circle cx="12" cy="12" r="1"/>',
    escada: '<path d="M4 19.5h4.5v-5H13V10h4.5V5H20"/>',
    musica2: '<path d="M9 18V6l10-2v12"/><circle cx="6.5" cy="18" r="2.5"/><circle cx="16.5" cy="16" r="2.5"/>',
  });

  const curto = d => `${d.slice(8)}/${d.slice(5, 7)}`;
  const diaTxt = P.diaTxt;
  // número curto para a grade do calendário: 345 · 1,2 mil · −120
  function compacto(v) {
    const s = v < 0 ? '−' : '', a = Math.abs(v);
    if (a >= 1000) return s + (Math.round(a / 100) / 10).toLocaleString('pt-BR') + ' mil';
    return s + Math.round(a).toLocaleString('pt-BR');
  }
  const COR_TIPO = { video: '#ff375f', musica: '#30d158', nuvem: '#0a84ff', jogos: '#bf5af2', apps: '#ff9f0a', ia: '#64d2ff', leitura: '#ac8e68', outro: '#8e8e93' };
  const IC_TIPO = { video: 'play', musica: 'musica2', nuvem: 'nuvem', jogos: 'dado', apps: 'celular', ia: 'finn', leitura: 'livro', outro: 'etiqueta' };
  const bolAssin = a => `<span class="bol" style="--c:${COR_TIPO[a.tipo] || COR_TIPO.outro}">${U().ic(IC_TIPO[a.tipo] || 'etiqueta')}</span>`;
  const FREQ = { mensal: 'por mês', anual: 'por ano', semanal: 'por semana', trimestral: 'a cada 3 meses' };

  /* =====================================================================
     CALENDÁRIO DO DINHEIRO (aba Contas → Calendário)
     ===================================================================== */
  function bolEvento(e) {
    const ui = U(), D = ui.D;
    if (e.tipo === 'entrada') return `<span class="bol" style="--c:#34c759">${ui.ic('entra')}</span>`;
    if (e.tipo === 'cartao') return ui.logoBanco(e.banco);
    if (e.tipo === 'assinatura') { const a = P.assinaturas(D).lista.find(x => x.chave === e.chave); return a ? bolAssin(a) : `<span class="bol" style="--c:#8e8e93">${ui.ic('play')}</span>`; }
    const fx = (D.fixas || []).find(f => f.id === e.fixaId);
    return EXT.bolhaFixa ? EXT.bolhaFixa(fx || { categoria: e.categoria }) : `<span class="bol">${ui.ic('calendario')}</span>`;
  }
  function subEvento(e, x) {
    if (e.tipo === 'entrada') return e.feito ? 'Caiu' : x.passou ? 'Ainda não apareceu no extrato' : e.estimado ? 'Previsto pelo extrato' : 'A receber';
    if (e.tipo === 'cartao') return e.valor == null ? 'Fatura (valor ainda não fechado)' : x.passou ? 'Fatura que venceu' : 'Fatura do cartão';
    if (e.tipo === 'assinatura') return [e.feito ? 'Cobrada' : 'Assinatura', e.noCartao ? 'no cartão' : 'na conta'].join(' · ');
    if (e.feito) return 'Paga';
    if (e.atrasada) return 'Venceu e não foi paga';
    if (e.aguardando) return 'Esperando a conta chegar';
    return [e.noCartao ? 'Vai no cartão' : 'A pagar', e.estimado ? 'valor estimado' : ''].filter(Boolean).join(' · ');
  }
  function linhaEvento(e, x) {
    const entra = e.tipo === 'entrada', abre = e.tipo === 'conta' ? `data-acao="cf-fatura-ir" data-v="${esc(e.id)}"` : e.tipo === 'assinatura' ? `data-acao="pl-assin" data-v="${esc(e.chave)}"` : e.tipo === 'cartao' ? `data-acao="cartao-dia" data-v="${esc(e.chave)}"` : '';
    const tag = abre ? 'button' : 'div';
    const sub = subEvento(e, x), cls = e.atrasada ? 'ruim' : (!e.feito && !x.passou && e.tipo !== 'entrada' && F.difDias(F.hoje(), x.data) <= 2) ? 'quase' : '';
    return `<${tag} class="lin${abre ? ' toca' : ''}" ${abre}>${bolEvento(e)}<span class="lin-txt"><b>${esc(e.nome)}</b><small class="${cls}">${esc(sub)}</small></span><span class="lin-val${entra ? ' verde' : ''}">${e.valor == null ? '—' : (entra ? '+' : '') + (e.estimado ? '~' : '') + dinheiro(e.valor)}</span>${abre ? U().ic('dir', 'seta') : ''}</${tag}>`;
  }
  function detalheDia(c, data) {
    const ui = U(), D = ui.D, x = c.dias.find(d => d.data === data); if (!x) return '';
    let linhas = x.eventos.map(e => linhaEvento(e, x)).join('');
    if (x.real && (x.passou || x.hoje)) {
      const ts = (D.transacoes || []).filter(t => t.data === data && F.conta(t) && F.grupoDe(t.categoria, D) !== 'interna').sort((a, b) => b.valor - a.valor);
      linhas += ts.slice(0, 6).map(t => `<div class="lin">${ui.bolinha(t.categoria)}<span class="lin-txt"><b>${esc(F.nomeCurto(t.descricao))}</b><small>${esc(t.banco || '')}${t.tipo === 'entrada' ? ' · entrou' : ''}</small></span><span class="lin-val${t.tipo === 'entrada' ? ' verde' : ''}">${t.tipo === 'entrada' ? '+' : ''}${dinheiro(t.valor)}</span></div>`).join('');
      if (ts.length > 6) linhas += `<div class="lin sem-ic"><span class="lin-txt"><small>e mais ${ts.length - 6} movimentaç${ts.length - 6 === 1 ? 'ão' : 'ões'} neste dia</small></span></div>`;
    }
    if (!linhas) linhas = `<div class="lin sem-ic"><span class="lin-txt"><b>Nada marcado</b><small>${x.passou ? 'Nenhuma movimentação neste dia' : 'Nenhuma conta, fatura ou entrada prevista'}</small></span></div>`;
    const lado = x.saldo != null ? `saldo previsto ${dinheiro(x.saldo)}` : x.real ? [x.real.sai ? `saiu ${dinheiro(x.real.sai)}` : '', x.real.entra ? `entrou ${dinheiro(x.real.entra)}` : ''].filter(Boolean).join(' · ') : '';
    return `<section class="grupo-sec cal-det"><h2 class="sec">${esc(x.hoje ? 'Hoje, ' + curto(data) : diaTxt(data).replace(/^./, s => s.toUpperCase()))}<span class="${x.saldo != null && x.saldo < 0 ? 'vermelho' : ''}">${esc(lado)}</span></h2><div class="lista-ios">${linhas}</div></section>`;
  }
  function grade(c, sel) {
    const off = c.dias[0].semana;
    let g = '<span class="cal-vazio" aria-hidden="true"></span>'.repeat(off);
    for (const x of c.dias) {
      const ev = x.eventos, tem = t => ev.some(e => t.includes(e.tipo));
      const neg = x.saldo != null && x.saldo < 0, atr = ev.some(e => e.atrasada);
      const val = x.saldo != null ? compacto(x.saldo) : x.real && x.real.sai ? '−' + compacto(x.real.sai) : '';
      const aria = [`${x.dia} de ${F.MESES[+c.ym.slice(5) - 1]}`, ...ev.map(e => `${e.nome}${e.valor != null ? ' ' + dinheiro(e.valor) : ''}`), x.saldo != null ? 'saldo previsto ' + dinheiro(x.saldo) : ''].filter(Boolean).join(', ');
      g += `<button class="cal-dia${x.hoje ? ' hoje' : ''}${x.passou ? ' passou' : ''}${x.data === sel ? ' sel' : ''}${neg ? ' neg' : ''}" data-acao="pl-dia" data-v="${x.data}" aria-label="${esc(aria)}" aria-pressed="${x.data === sel}"><b>${x.dia}</b><i class="cal-pts" aria-hidden="true">${tem(['entrada']) ? '<em class="pe"></em>' : ''}${tem(['conta', 'assinatura']) ? '<em class="pc"></em>' : ''}${tem(['cartao']) ? '<em class="pk"></em>' : ''}${atr ? '<em class="pa"></em>' : ''}</i><small class="cal-val">${esc(val)}</small></button>`;
    }
    return g;
  }
  // o saldo previsto até o fim do mês: uma linha, o ponto mais apertado marcado e o valor no fim
  function grafico(c, sel) {
    const pts = c.dias.filter(x => x.saldo != null); if (pts.length < 2) return '';
    const W = 320, H = 112, top = 22, bot = 18, n = pts.length;
    const vals = pts.map(p => p.saldo), mn = Math.min(0, ...vals), mx = Math.max(0, ...vals) || 1;
    const X = i => Math.round((8 + i * (W - 16) / (n - 1)) * 10) / 10;
    const Y = v => Math.round((top + (mx - v) / (mx - mn || 1) * (H - top - bot)) * 10) / 10;
    const linha = pts.map((p, i) => `${X(i)},${Y(p.saldo)}`).join(' ');
    const area = `${X(0)},${Y(Math.max(mn, 0))} ${linha} ${X(n - 1)},${Y(Math.max(mn, 0))}`;
    const iMin = pts.findIndex(p => p.data === c.menor.data), iSel = pts.findIndex(p => p.data === sel);
    const ancora = i => (i < n * 0.2 ? 'start' : i > n * 0.8 ? 'end' : 'middle');
    const lblMin = `<text class="g-rot" x="${X(iMin)}" y="${Math.min(H - 4, Y(pts[iMin].saldo) + 16)}" text-anchor="${ancora(iMin)}">${esc(compacto(pts[iMin].saldo))}</text>`;
    const lblFim = iMin === n - 1 ? '' : `<text class="g-rot" x="${X(n - 1)}" y="${Math.max(12, Y(pts[n - 1].saldo) - 9)}" text-anchor="end">${esc(compacto(pts[n - 1].saldo))}</text>`;
    const zero = mn < 0 ? `<line class="g-zero" x1="0" x2="${W}" y1="${Y(0)}" y2="${Y(0)}"/>` : '';
    const cruz = iSel >= 0 ? `<line class="g-cruz" x1="${X(iSel)}" x2="${X(iSel)}" y1="${top - 8}" y2="${H - bot + 4}"/><circle class="g-sel" cx="${X(iSel)}" cy="${Y(pts[iSel].saldo)}" r="4.5"/>` : '';
    const alvos = pts.map((p, i) => `<rect class="g-alvo" data-acao="pl-dia" data-v="${p.data}" x="${i === 0 ? 0 : (X(i) + X(i - 1)) / 2}" y="0" width="${(i === n - 1 ? W : (X(i) + X(i + 1)) / 2) - (i === 0 ? 0 : (X(i) + X(i - 1)) / 2)}" height="${H}"><title>${esc(diaTxt(p.data))}: ${esc(dinheiro(p.saldo))}</title></rect>`).join('');
    return `<svg class="cal-g${mn < 0 ? ' tem-neg' : ''}" viewBox="0 0 ${W} ${H}" role="img" aria-label="Saldo previsto de hoje até ${esc(curto(pts[n - 1].data))}: o menor é ${esc(dinheiro(c.menor.saldo))} em ${esc(curto(c.menor.data))}">
      ${zero}<polygon class="g-area" points="${area}"/><polyline class="g-linha" points="${linha}"/>
      <circle class="g-min${pts[iMin].saldo < 0 ? ' neg' : ''}" cx="${X(iMin)}" cy="${Y(pts[iMin].saldo)}" r="4.5"/>${cruz}${lblMin}${lblFim}
      <text class="g-eixo" x="8" y="${H - 3}">${esc(curto(pts[0].data))}</text><text class="g-eixo" x="${W - 8}" y="${H - 3}" text-anchor="end">${esc(curto(pts[n - 1].data))}</text>${alvos}</svg>`;
  }
  function cardSaldoPrevisto(c, sel) {
    if (!c.atual || c.inicio == null || !c.menor) return '';
    const neg = c.negativo;
    const frase = neg
      ? `<p class="cal-aviso">${U().ic('alerta')}<span>O saldo fica negativo na <b>${esc(diaTxt(neg.data))}</b> (${esc(dinheiro(neg.saldo))}). Antes disso, adie um gasto ou separe o dinheiro da conta que vence.</span></p>`
      : `<p class="pode-sub">O dia mais apertado é <b>${esc(diaTxt(c.menor.data))}</b>: sobram <b>${esc(dinheiro(c.menor.saldo))}</b>.</p>`;
    return `<section class="card cal-saldo"><div class="rot">Saldo previsto <span class="dica">até ${esc(curto(c.dias[c.dias.length - 1].data))}</span></div>
      <div class="grande menor ${c.fim < 0 ? 'vermelho' : ''}">${esc(dinheiro(c.fim))} <small>no fim do mês</small></div>
      ${grafico(c, sel)}${frase}
      <p class="muted pequeno">Parte do saldo de agora (${c.estimado ? '≈ ' : ''}${esc(dinheiro(c.inicio))}) e conta o salário, as contas, as faturas${c.atrasadas.length ? `, ${c.atrasadas.length} conta${c.atrasadas.length > 1 ? 's' : ''} atrasada${c.atrasadas.length > 1 ? 's' : ''}` : ''} e uns ${esc(dinheiro(c.diaADia))} por dia do dia a dia (a média dos últimos 30 dias que sai da conta).</p></section>`;
  }
  function calendario(ym) {
    const ui = U(), c = P.calendario(ui.D, ym), h = F.hoje();
    let sel = ST.dia && ST.dia.slice(0, 7) === ym ? ST.dia : c.atual ? h : ym + '-01';
    const cab = `<div class="cal-cab"><div class="rot">No mês</div><div class="cal-tot"><span>Entra <b class="verde">${esc(dinheiro(c.totais.entra))}</b></span><span>Sai <b>${esc(dinheiro(c.totais.sai))}</b></span></div></div>`;
    const sem = ['D', 'S', 'T', 'Q', 'Q', 'S', 'S'].map((d, i) => `<span aria-hidden="true" title="${['domingo', 'segunda', 'terça', 'quarta', 'quinta', 'sexta', 'sábado'][i]}">${d}</span>`).join('');
    const leg = `<div class="cal-leg" aria-hidden="true"><span><em class="pe"></em>Entra</span><span><em class="pc"></em>Conta ou assinatura</span><span><em class="pk"></em>Fatura</span>${c.dias.some(x => x.eventos.some(e => e.atrasada)) ? '<span><em class="pa"></em>Atrasada</span>' : ''}</div>`;
    return `<section class="card cal-card">${cab}<div class="cal-semana">${sem}</div><div class="cal-grade">${grade(c, sel)}</div>${leg}</section>`
      + cardSaldoPrevisto(c, sel) + detalheDia(c, sel);
  }
  A['pl-dia'] = v => { if (!/^\d{4}-\d{2}-\d{2}$/.test(v || '')) return; ST.dia = v; U().desenhar(); const el = $('.cal-det'); if (el && U().celular()) el.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); };

  /* =====================================================================
     ASSINATURAS (aba Contas)
     ===================================================================== */
  function subAssin(a) {
    const partes = [a.freq === 'mensal' ? `todo dia ${a.dia}` : FREQ[a.freq], a.cartao ? 'no cartão' : a.banco].filter(Boolean);
    let aviso = '', cls = '';
    if (a.cobrouDepois) { aviso = 'cobrou depois do "vou cancelar"'; cls = 'ruim'; }
    else if (a.duplicada) { aviso = 'cobrada em dobro?'; cls = 'ruim'; }
    else if (a.aumento) { aviso = `subiu de ${dinheiro(a.aumento.de)}`; cls = 'quase'; }
    else if (a.decisao === 'cancelar') aviso = 'você vai cancelar';
    else if (a.nova) aviso = 'nova';
    else if (a.talvez) aviso = 'parece assinatura';
    return { txt: [...partes, aviso].filter(Boolean).join(' · '), cls };
  }
  function linhaAssin(a) {
    const s = subAssin(a);
    return `<button class="cf-linha${a.decisao === 'cancelar' ? ' a-cancelar' : ''}" data-acao="pl-assin" data-v="${esc(a.chave)}">${bolAssin(a)}<span class="cf-txt"><b>${esc(a.nome)}</b><small class="sit ${s.cls}">${esc(s.txt)}</small></span><span class="cf-dir"><b>${esc(dinheiro(a.valor))}</b><small class="sit">${esc(FREQ[a.freq] || '')}</small></span></button>`;
  }
  // tarifas e juros dos últimos 3 meses (tocar mostra os lançamentos em Movimentações)
  function linhaTarifas(tf) {
    return `<button class="cf-linha pl-tarifas" data-acao="ver-cat" data-v="tarifas"><span class="bol" style="--c:#ff9f0a">${U().ic('alerta')}</span><span class="cf-txt"><b>Tarifas e juros</b><small class="sit">${esc(tf.nomes.slice(0, 3).join(', '))}</small></span><span class="cf-dir"><b>${esc(dinheiro(tf.total))}</b><small class="sit">em 3 meses</small></span></button>`;
  }
  function cardAssinaturas() {
    const r = P.assinaturas(U().D), tf = P.tarifas(U().D);
    if (!r.ativas.length && !r.paradas.length) return tf.n ? `<section class="card cf-lista pl-assinaturas"><div class="rot">Tarifas e juros</div>${linhaTarifas(tf)}<div class="pl-assin-pe"><span>${esc(`No ritmo de agora, ${dinheiro(tf.porAno)} por ano. Pergunte ao seu banco por um pacote sem tarifa ou peça o estorno das cobranças indevidas.`)}</span></div></section>` : '';
    const lista = ST.todasAssin ? r.ativas : r.ativas.slice(0, 6);
    const mais = r.ativas.length > 6 ? `<button class="btn link" data-acao="pl-assin-todas">${ST.todasAssin ? 'Mostrar menos' : `Ver todas (${r.ativas.length})`}</button>` : '';
    const nota = [r.ativas.length ? `${dinheiro(r.total.porAno)} por ano.` : '', r.cancelar.n ? `Cancelando as ${r.cancelar.n} marcadas, economiza ${dinheiro(r.cancelar.porAno)} por ano.` : '', r.paradas.length ? `Pararam de cobrar: ${r.paradas.slice(0, 4).map(a => `${a.nome} (${curto(a.ultima)})`).join(', ')}.` : ''].filter(Boolean).join(' ');
    return `<section class="card cf-lista pl-assinaturas"><div class="rot">Assinaturas <span class="dica">${r.ativas.length ? esc(dinheiro(r.total.porMes)) + ' por mês' : ''}</span></div>
      ${lista.map(linhaAssin).join('') || '<p class="muted pequeno cf-vazio">Nenhuma ativa agora.</p>'}
      ${tf.n ? linhaTarifas(tf) : ''}
      <div class="pl-assin-pe"><span>${esc(nota)}</span>${mais}</div></section>`;
  }
  // como cancelar: só o caminho geral (o de cada serviço muda)
  function comoCancelar(a) {
    if (/Apple/.test(a.nome)) return 'No iPhone: Ajustes → seu nome → Assinaturas.';
    if (/Google One|YouTube/.test(a.nome)) return 'No celular: app Google Play → seu perfil → Pagamentos e assinaturas → Assinaturas.';
    return `Entre na sua conta no app ou no site ${/^[A-Z]/.test(a.nome) ? 'do ' + a.nome : 'do serviço'} e procure por “Assinatura” ou “Plano”. Cancelar antes da próxima cobrança${a.proxima ? ` (${curto(a.proxima)})` : ''} evita mais um mês.`;
  }
  EXT.folhas['pl-assin'] = f => {
    const ui = U(), D = ui.D, a = P.assinaturas(D).lista.find(x => x.chave === f.id);
    if (!a) return null;
    const ts = (D.transacoes || []).filter(t => a.ids.includes(t.id)).sort((x, y) => y.data.localeCompare(x.data));
    const avisos = [
      a.cobrouDepois ? `<p class="cal-aviso">${ui.ic('alerta')}<span>Cobrou de novo em ${esc(curto(a.ultima))}, depois que você marcou para cancelar (${esc(curto(String(a.decididaEm).slice(0, 10)))}). Confira se o cancelamento foi concluído.</span></p>` : '',
      a.duplicada ? `<p class="cal-aviso">${ui.ic('alerta')}<span>Essa assinatura aparece cobrada em dois lugares ao mesmo tempo. Se não forem duas contas de propósito, cancele uma delas.</span></p>` : '',
      a.aumento ? `<p class="cal-aviso quase">${ui.ic('tendencia')}<span>Subiu de ${esc(dinheiro(a.aumento.de))} para ${esc(dinheiro(a.aumento.para))} em ${esc(curto(a.aumento.em))} (+${esc(dinheiro((a.aumento.para - a.aumento.de) * (a.freq === 'anual' ? 1 : 12)))} por ano).</span></p>` : '',
    ].join('');
    return `<div class="folha-cab"><h3>${esc(a.nome)}</h3><button class="redondo" data-acao="fechar" aria-label="Fechar">${ui.ic('fechar')}</button></div>
      ${avisos}
      <div class="info-grade"><span>Valor</span><b>${esc(dinheiro(a.valor))} ${esc(FREQ[a.freq] || '')}</b><span>Por ano</span><b>${esc(dinheiro(a.porAno))}</b><span>Onde</span><b>${esc(a.cartao ? 'No cartão' + (a.banco ? ' ' + a.banco : '') : a.banco || '—')}</b><span>Desde</span><b>${esc(F.dataBR(a.desde))}</b><span>Última cobrança</span><b>${esc(F.dataBR(a.ultima))}</b>${a.proxima ? `<span>Próxima</span><b>${esc(F.dataBR(a.proxima))}</b>` : ''}</div>
      ${a.talvez ? '<p class="muted pequeno">O Jarvis achou a mesma cobrança todo mês, mas não reconheceu o serviço. Se não for assinatura, marque “Manter” e ela sai dos avisos.</p>' : ''}
      <div class="campo-rot">O que fazer<div class="seg largo" role="group" aria-label="Decisão"><button class="${a.decisao === 'manter' ? 'on' : ''}" data-acao="pl-assin-decidir" data-v="${esc(a.chave)}" data-d="manter" aria-pressed="${a.decisao === 'manter'}">Manter</button><button class="${a.decisao === 'cancelar' ? 'on' : ''}" data-acao="pl-assin-decidir" data-v="${esc(a.chave)}" data-d="cancelar" aria-pressed="${a.decisao === 'cancelar'}">Vou cancelar</button></div></div>
      ${a.decisao === 'cancelar' ? `<p class="muted pequeno">${esc(comoCancelar(a))} Se ela cobrar de novo, o Jarvis avisa.</p>` : ''}
      <div class="rot sub">Últimas cobranças</div>
      <div class="lista-simples">${ts.slice(0, 8).map(t => `<div class="ls-linha">${bolAssin(a)}<div class="ls-txt"><b>${esc(F.dataBR(t.data))}</b><small>${esc(F.nomeCurto(t.descricao))} · ${esc(t.banco || '')}</small></div><span>${esc(dinheiro(t.valor))}</span></div>`).join('')}</div>`;
  };
  A['pl-assin'] = v => U().abrirFolha({ tipo: 'pl-assin', id: v });
  A['pl-assin-todas'] = () => { ST.todasAssin = !ST.todasAssin; U().desenhar(); };
  A['pl-assin-decidir'] = (v, b) => {
    const ui = U(), D = ui.D, a = P.assinaturas(D).lista.find(x => x.chave === v); if (!a) return;
    const d = b.dataset.d, nova = a.decisao === d ? null : d; // tocar de novo tira a marcação
    P.decidirAssinatura(D, v, nova);
    ui.salvar(); ui.abrirFolha({ tipo: 'pl-assin', id: v }, true); ui.desenhar();
    ui.aviso(nova === 'cancelar' ? `Marcado: cancelar ${a.nome} (${dinheiro(a.porAno)} por ano)` : nova === 'manter' ? `${a.nome}: manter` : 'Marcação tirada');
  };

  /* =====================================================================
     POSSO COMPRAR? (Resumo e Hoje)
     ===================================================================== */
  function resultadoPosso() {
    const ui = U(), s = ST.posso, v = ui.numero(s.valor);
    if (!(v > 0)) return `<p class="muted pequeno pc-vazio">Digite o valor para ver se cabe.</p>`;
    const r = P.possoComprar(ui.D, { valor: v, forma: s.forma, parcelas: s.parcelas, cartao: s.cartao || null, nome: s.nome });
    if (r.veredito === 'sem-dados' || r.veredito === 'erro') return `<p class="muted">${esc(r.titulo)}</p>`;
    const ic = { sim: 'check', aperta: 'alerta', nao: 'fechar' }[r.veredito];
    const antesDepois = r.antes != null && r.depois != null && r.depois !== r.antes
      ? `<div class="pc-antes"><span>Pode gastar hoje</span><b>${esc(dinheiro(r.antes))}</b>${ui.ic('dir')}<b class="${r.depois <= 0 ? 'vermelho' : ''}">${esc(dinheiro(r.depois))}</b><small>por dia</small></div>` : '';
    return `<div class="pc-veredito v-${r.veredito}"><span class="pc-ic">${ui.ic(ic)}</span><b>${esc(r.titulo)}</b>${r.parcelas > 1 ? `<small>${r.parcelas}× de ${esc(dinheiro(r.parcela))}</small>` : ''}</div>${antesDepois}
      <ul class="pc-linhas">${r.linhas.map(l => `<li>${esc(l)}</li>`).join('')}</ul>`;
  }
  EXT.folhas['pl-posso'] = () => {
    const ui = U(), D = ui.D, s = ST.posso, cartoes = (D.contas || []).filter(c => c.tipo === 'cartao');
    const formas = [['avista', 'À vista'], ['cartao', 'Cartão 1x'], ['parcelado', 'Parcelado']];
    return `<div class="folha-cab"><h3>Posso comprar?</h3><button class="redondo" data-acao="fechar" aria-label="Fechar">${ui.ic('fechar')}</button></div>
      <div class="pc-campos">
        <label class="campo-rot">Quanto custa<input id="pc-valor" inputmode="decimal" placeholder="Ex.: 350,00" value="${esc(s.valor)}" autocomplete="off" enterkeyhint="done"></label>
        <label class="campo-rot">O que é<input id="pc-nome" placeholder="Opcional (ex.: tênis)" value="${esc(s.nome)}" autocomplete="off" enterkeyhint="done"></label>
      </div>
      <div class="campo-rot">Como vai pagar<div class="seg largo" role="group" aria-label="Forma de pagamento">${formas.map(([k, n]) => `<button class="${s.forma === k ? 'on' : ''}" data-acao="pl-posso-forma" data-v="${k}" aria-pressed="${s.forma === k}">${n}</button>`).join('')}</div><small>${s.forma === 'avista' ? 'Pix, débito ou dinheiro: sai da conta agora.' : s.forma === 'cartao' ? 'No crédito em 1x: entra na fatura.' : 'No crédito parcelado: uma parcela por mês.'}</small></div>
      ${s.forma === 'parcelado' ? `<div class="campo-rot">Parcelas<div class="pc-parc"><button class="redondo" data-acao="pl-posso-parc" data-v="-1" aria-label="Menos uma parcela" ${s.parcelas <= 2 ? 'disabled' : ''}>−</button><b id="pc-n">${s.parcelas}×</b><button class="redondo" data-acao="pl-posso-parc" data-v="1" aria-label="Mais uma parcela" ${s.parcelas >= 24 ? 'disabled' : ''}>${ui.ic('mais')}</button></div></div>` : ''}
      ${s.forma !== 'avista' && cartoes.length > 1 ? `<label class="campo-rot">Cartão<select id="pc-cartao"><option value="">O com mais limite livre</option>${cartoes.map(c => `<option value="${esc(c.chave)}" ${s.cartao === c.chave ? 'selected' : ''}>${esc(c.nome || 'Cartão ' + c.banco)}</option>`).join('')}</select></label>` : ''}
      <div id="pc-res" class="pc-res" aria-live="polite">${resultadoPosso()}</div>
      ${ui.M.iaOk ? `<button class="btn largo" data-acao="pl-posso-jarvis">${ui.ic('finn')} Perguntar ao Jarvis</button>` : ''}`;
  };
  A['pl-posso'] = () => { Object.assign(ST.posso, { valor: '', nome: '', forma: 'avista', parcelas: 3, cartao: null }); U().abrirFolha({ tipo: 'pl-posso' }); setTimeout(() => { const i = $('#pc-valor'); if (i && !U().celular()) i.focus(); }, 60); };
  A['pl-posso-forma'] = v => { ST.posso.forma = ['avista', 'cartao', 'parcelado'].includes(v) ? v : 'avista'; U().abrirFolha({ tipo: 'pl-posso' }, true); };
  A['pl-posso-parc'] = v => { ST.posso.parcelas = Math.max(2, Math.min(24, ST.posso.parcelas + (+v || 0))); U().abrirFolha({ tipo: 'pl-posso' }, true); };
  A['pl-posso-jarvis'] = () => {
    const ui = U(), s = ST.posso, v = ui.numero(s.valor);
    const forma = s.forma === 'avista' ? 'à vista' : s.forma === 'cartao' ? 'no cartão em 1x' : `parcelado em ${s.parcelas}x`;
    ui.fecharFolha();
    ui.enviarMensagem(`Posso comprar ${s.nome ? s.nome + ' de ' : ''}${v > 0 ? dinheiro(v) : 'um valor'} ${forma}? Me explica com os meus números.`);
  };
  document.addEventListener('input', ev => {
    const id = ev.target && ev.target.id;
    if (id === 'pc-valor' || id === 'pc-nome') {
      ST.posso[id === 'pc-valor' ? 'valor' : 'nome'] = ev.target.value;
      const r = $('#pc-res'); if (r) r.innerHTML = resultadoPosso();
    }
  });
  document.addEventListener('change', ev => {
    if (ev.target && ev.target.id === 'pc-cartao') { ST.posso.cartao = ev.target.value; const r = $('#pc-res'); if (r) r.innerHTML = resultadoPosso(); }
  });

  /* =====================================================================
     PLANOS: patrimônio, independência financeira, comissão
     ===================================================================== */
  const NOME_TIPO = { conta: 'Conta corrente', poupanca: 'Poupança', investimento: 'Investimento', reserva: 'Reserva', imovel: 'Imóvel', veiculo: 'Veículo', outro: 'Outro bem', divida: 'Dívida', cartao: 'Fatura do cartão' };
  const COR_BEM = { investimento: '#30d158', reserva: '#34c759', imovel: '#ff9f0a', veiculo: '#0a84ff', outro: '#8e8e93', divida: '#ff3b30', cartao: '#ff9f0a' };
  const IC_BEM = { investimento: 'tendencia', reserva: 'escudo', imovel: 'casa', veiculo: 'carro', outro: 'etiqueta', divida: 'alerta', cartao: 'cartao' };
  function linhaPat(x, neg) {
    const ui = U();
    const bol = ['conta', 'poupanca'].includes(x.tipo) ? ui.logoBanco(x.banco) : x.tipo === 'cartao' ? ui.logoBanco(x.banco) : `<span class="bol" style="--c:${COR_BEM[x.tipo] || '#8e8e93'}">${ui.ic(IC_BEM[x.tipo] || 'etiqueta')}</span>`;
    const abre = x.manual ? `data-acao="pl-bem" data-v="${esc(x.id)}"` : '';
    const tag = abre ? 'button' : 'div';
    return `<${tag} class="lin${abre ? ' toca' : ''}" ${abre}>${bol}<span class="lin-txt"><b>${esc(x.nome)}</b><small>${esc(NOME_TIPO[x.tipo] || '')}${x.estimado ? ' · saldo ao vivo' : ''}</small></span><span class="lin-val${neg ? ' vermelho' : ''}">${neg ? '−' : ''}${x.estimado ? '≈ ' : ''}${esc(dinheiro(x.valor))}</span>${abre ? ui.ic('dir', 'seta') : ''}</${tag}>`;
  }
  function barrasMeses(itens, { rotulo, valor, destaque }) { // colunas finas, a última em destaque, valor só nas extremas
    const max = Math.max(1, ...itens.map(valor));
    const iMax = itens.reduce((b, x, i) => (valor(x) > valor(itens[b]) ? i : b), 0);
    return `<div class="pl-barras" role="img" aria-label="${esc(itens.map(x => `${rotulo(x)}: ${dinheiro(valor(x))}`).join('; '))}">${itens.map((x, i) => `<div class="pl-col${i === itens.length - 1 && destaque ? ' atual' : ''}"><b>${(i === iMax || i === itens.length - 1) && valor(x) > 0 ? esc(compacto(valor(x))) : ''}</b><div class="pl-area"><i style="height:${valor(x) > 0 ? Math.max(4, Math.round(valor(x) / max * 100)) : 0}%"></i></div><small>${esc(rotulo(x))}</small></div>`).join('')}</div>`;
  }
  function cardPatrimonio() {
    const ui = U(), p = P.patrimonio(ui.D);
    if (!p.ativos.length && !p.passivos.length) return `<section class="card pl-pat"><div class="rot">Patrimônio</div><p class="muted">Conecte seus bancos ou anote seus investimentos e bens para ver quanto você tem.</p><button class="btn link" data-acao="pl-bem" data-v="">${ui.ic('mais')} Adicionar investimento, bem ou dívida</button></section>`;
    const hist = p.historico.length >= 2 ? barrasMeses(p.historico.slice(-6), { rotulo: x => F.nomeMesCurto(x.ym), valor: x => Math.max(0, x.liquido), destaque: true }) : '';
    return `<section class="card pl-pat"><div class="rot">Patrimônio <span class="dica">o que tem menos o que deve</span></div>
      <div class="grande ${p.liquido < 0 ? 'vermelho' : ''}">${esc(dinheiro(p.liquido))}</div>${hist}
      <div class="lista-ios pl-lista">${p.ativos.filter(x => x.manual || Math.abs(x.valor) >= 0.01).map(x => linhaPat(x, false)).join('')}${p.passivos.map(x => linhaPat(x, true)).join('')}</div>
      <div class="nota-sec"><span>${esc(`${dinheiro(p.totalAtivos)} em contas e bens · ${dinheiro(p.totalPassivos)} em faturas e dívidas`)}</span></div>
      <button class="btn link" data-acao="pl-bem" data-v="">${ui.ic('mais')} Adicionar investimento, bem ou dívida</button></section>`;
  }
  function cardIndependencia() {
    const ui = U(), p = P.patrimonio(ui.D), fi = p.fi;
    if (!(fi.numero > 0)) return '';
    const pct = Math.round(fi.pct * 1000) / 10;
    const quando = fi.anos === 0 ? 'Você já chegou: o que você tem cobre o seu custo de vida pela regra dos 4%.'
      : fi.anos != null ? `Guardando a sobra de hoje (${dinheiro(fi.aporte)} por mês) com juros de 4% ao ano acima da inflação, chega em cerca de <b>${String(fi.anos).replace('.', ',')} anos</b>.`
        : 'Com o que sobra hoje ainda não dá para chegar. O primeiro passo é ter sobra todo mês (veja o plano sugerido).';
    return `<section class="card pl-fi"><div class="rot">Independência financeira <span class="dica">pela regra dos 4%</span></div>
      <div class="linha-valor forte"><span>Seu número</span><b>${esc(dinheiro(fi.numero, { centavos: false }))}</b></div>
      <div class="barra-uso meta-b"><i style="width:${Math.min(100, Math.max(pct > 0 ? 1 : 0, pct))}%"></i></div>
      <div class="linha-valor"><span>Você tem ${esc(String(pct).replace('.', ','))}%</span><b>${esc(dinheiro(Math.max(0, p.financeiro)))}</b></div>
      <p class="pode-sub">É 25 vezes o que você gasta num ano (${esc(dinheiro(fi.gastoMensal))} por mês). Hoje isso renderia uns <b>${esc(dinheiro(fi.rendaPassiva))}</b> por mês.</p>
      <p class="pode-sub">${quando}</p>
      ${p.reservaMeses != null ? `<p class="muted pequeno">O dinheiro guardado cobre ${esc(String(p.reservaMeses).replace('.', ','))} ${p.reservaMeses === 1 ? 'mês' : 'meses'} das contas fixas e do essencial (${esc(dinheiro(p.custoEssencial))} por mês). O livro recomenda pelo menos 3 antes de investir.</p>` : ''}</section>`;
  }
  function cardComissao() {
    const ui = U(), c = P.comissao(ui.D);
    if (!c.fixo) return `<section class="card pl-com"><div class="rot">Comissão</div><p class="muted">Informe o seu salário fixo em “Sua renda” para o Jarvis separar a comissão do fixo.</p><button class="btn" data-acao="renda" data-v="">${ui.ic('mais')} Adicionar renda</button></section>`;
    const m = c.esteMes, mesNome = F.nomeMes(m.ym).replace(/ de \d{4}$/, '');
    const esteMes = m.valor > 0 ? `Em ${esc(mesNome)} ${m.data && m.data > F.hoje() ? 'vai cair' : 'caiu'} <b>${esc(dinheiro(m.valor))}</b>${m.origem === 'extrato' ? ' (achada no extrato)' : ''}.` : `A de ${esc(mesNome)} ainda não caiu${c.esperada ? ` (você espera uns ${esc(dinheiro(c.esperada))})` : ''}.`;
    const sug = c.sugestao ? `<p class="muted pequeno">Pague-se primeiro: ${esc(dinheiro(c.sugestao.reserva))} para a reserva, ${esc(dinheiro(c.sugestao.objetivos))} para os seus objetivos e ${esc(dinheiro(c.sugestao.livre))} para gastar sem culpa.</p>` : '';
    const ops = [0, 30, 50, 100];
    return `<section class="card pl-com"><div class="rot">Comissão <span class="dica">fixo de ${esc(dinheiro(c.fixo.valor))}</span></div>
      ${c.meses ? barrasMeses(c.lista, { rotulo: x => F.nomeMesCurto(x.ym), valor: x => x.valor, destaque: true }) : ''}
      <div class="linha-valor"><span>Média ${c.meses ? `(${c.meses} de ${c.lista.length} meses)` : ''}</span><b>${c.meses ? esc(dinheiro(c.media)) : '—'}</b></div>
      <p class="pode-sub">${esteMes} O "Pode gastar" e os planos usam só o fixo.</p>${sug}
      <div class="campo-rot">Separar da comissão no "Pode gastar"<div class="seg largo" role="group" aria-label="Quanto separar">${ops.map(o => `<button class="${c.separarPct === o ? 'on' : ''}" data-acao="pl-com-separar" data-v="${o}" aria-pressed="${c.separarPct === o}">${o ? o + '%' : 'Nada'}</button>`).join('')}</div><small>Quando a comissão cai, essa parte não entra na conta do dia.</small></div>
      <button class="btn link" data-acao="pl-com" data-v="${esc(m.ym)}">${ui.ic('mais')} Anotar comissão</button></section>`;
  }

  EXT.folhas['pl-bem'] = f => {
    const ui = U(), b = f.id ? (ui.D.bens || []).find(x => x.id === f.id) : null;
    const tipos = ['investimento', 'reserva', 'imovel', 'veiculo', 'outro', 'divida'];
    return `<div class="folha-cab"><h3>${b ? esc(b.nome) : 'Novo bem ou dívida'}</h3><button class="redondo" data-acao="fechar" aria-label="Fechar">${ui.ic('fechar')}</button></div>
      <label class="campo-rot">O que é<input id="bm-nome" value="${esc(b ? b.nome : '')}" placeholder="Ex.: Tesouro Selic, CDB do Inter, moto, empréstimo" autocomplete="off"></label>
      <label class="campo-rot">Tipo<select id="bm-tipo">${tipos.map(t => `<option value="${t}" ${(b ? b.tipo : 'investimento') === t ? 'selected' : ''}>${NOME_TIPO[t]}</option>`).join('')}</select></label>
      <label class="campo-rot">Valor de hoje<input id="bm-valor" inputmode="decimal" value="${b ? esc(String(b.valor).replace('.', ',')) : ''}" placeholder="Ex.: 3.000,00" autocomplete="off"><small>Para dívida, quanto ainda falta pagar.</small></label>
      <div class="linha-btn"><button class="btn pri" data-acao="pl-bem-salvar" data-v="${esc(b ? b.id : '')}">Salvar</button>${b ? `<button class="btn perigo" data-acao="pl-bem-apagar" data-v="${esc(b.id)}">Apagar</button>` : ''}</div>
      <p class="muted pequeno">Os saldos dos bancos entram sozinhos. Aqui vai o que o banco não mostra: investimentos em outro lugar, bens e dívidas.</p>`;
  };
  A['pl-bem'] = v => U().abrirFolha({ tipo: 'pl-bem', id: v || null });
  A['pl-bem-salvar'] = v => {
    const ui = U();
    try { P.salvarBem(ui.D, { id: v || null, nome: $('#bm-nome').value, valor: $('#bm-valor').value, tipo: $('#bm-tipo').value }); }
    catch (e) { ui.aviso(e.message, 'erro'); return; }
    ui.salvar(); ui.fecharFolha(); ui.desenhar(); ui.aviso('Salvo');
  };
  A['pl-bem-apagar'] = v => {
    const ui = U(); if (!ui.certeza('Apagar este item do patrimônio?')) return;
    ui.D.bens = (ui.D.bens || []).filter(b => b.id !== v); ui.salvar(); ui.fecharFolha(); ui.desenhar();
  };
  EXT.folhas['pl-com'] = f => {
    const ui = U(), ym = /^\d{4}-\d{2}$/.test(f.ym || '') ? f.ym : F.hoje().slice(0, 7);
    const x = (ui.D.comissoes || []).find(c => c.ym === ym), cfg = F.perfil(ui.D).comissao || {};
    const meses = []; let m = F.hoje().slice(0, 7); for (let k = 0; k < 6; k++) { meses.push(m); m = F.mesAnterior(m); }
    return `<div class="folha-cab"><h3>Anotar comissão</h3><button class="redondo" data-acao="fechar" aria-label="Fechar">${ui.ic('fechar')}</button></div>
      <label class="campo-rot">Mês<select id="cm-mes">${meses.map(y => `<option value="${y}" ${y === ym ? 'selected' : ''}>${esc(F.nomeMes(y))}</option>`).join('')}</select></label>
      <label class="campo-rot">Quanto veio<input id="cm-valor" inputmode="decimal" value="${x ? esc(String(x.valor).replace('.', ',')) : ''}" placeholder="Ex.: 800,00" autocomplete="off"><small>Deixe vazio para apagar a deste mês.</small></label>
      <label class="campo-rot">Quanto você espera por mês <small>opcional</small><input id="cm-espera" inputmode="decimal" value="${cfg.esperada ? esc(String(cfg.esperada).replace('.', ',')) : ''}" placeholder="Ex.: 600,00" autocomplete="off"><small>Só para lembrar. O "Pode gastar" nunca conta com a comissão antes de ela cair.</small></label>
      <button class="btn pri largo" data-acao="pl-com-salvar">Salvar</button>`;
  };
  A['pl-com'] = v => U().abrirFolha({ tipo: 'pl-com', ym: v || null });
  A['pl-com-salvar'] = () => {
    const ui = U(), ym = $('#cm-mes').value, v = ui.numero($('#cm-valor').value), e = ui.numero($('#cm-espera').value);
    try { P.anotarComissao(ui.D, { ym, valor: v > 0 ? v : 0 }); } catch (err) { ui.aviso(err.message, 'erro'); return; }
    const p = F.perfil(ui.D); p.comissao = Object.assign({}, p.comissao || {}, { esperada: e > 0 ? e : null });
    ui.salvar(); ui.fecharFolha(); ui.desenhar(); ui.aviso(v > 0 ? 'Comissão anotada' : 'Comissão apagada');
  };
  A['pl-com-separar'] = v => {
    const ui = U(), p = F.perfil(ui.D), n = [0, 30, 50, 100].includes(+v) ? +v : 0;
    p.comissao = Object.assign({}, p.comissao || {}, { separarPct: n });
    ui.salvar(); ui.desenhar(); ui.aviso(n ? `${n}% da comissão fica fora do "Pode gastar"` : 'A comissão entra toda no "Pode gastar"');
  };

  /* ---------- avisos no Resumo ---------- */
  EXT.alertas.push(D => {
    const out = [], r = P.assinaturas(D);
    for (const a of r.cobrouDepois) out.push({ nivel: 'medio', id: 'as-dep-' + a.chave, ir: 'contas', ic: 'alerta', titulo: `${a.nome} cobrou de novo`, texto: `Foi em ${curto(a.ultima)}, depois que você marcou para cancelar. Confira se o cancelamento foi concluído.` });
    const dup = r.ativas.filter(a => a.duplicada && !a.decisao);
    if (dup.length) out.push({ nivel: 'medio', id: 'as-dup-' + dup[0].nome, ir: 'contas', ic: 'alerta', titulo: `${dup[0].nome} cobrada em dobro?`, texto: `Aparece em ${[...new Set(dup.filter(a => a.nome === dup[0].nome).map(a => a.cartao ? 'cartão ' + a.banco : a.banco))].join(' e ')}, ${dinheiro(dup[0].valor)} cada.` });
    const sub = r.ativas.filter(a => a.aumento && !a.decisao && F.difDias(a.aumento.em, F.hoje()) <= 40);
    for (const a of sub.slice(0, 2)) out.push({ nivel: 'baixo', id: 'as-sub-' + a.chave, ir: 'contas', ic: 'tendencia', titulo: `${a.nome} ficou mais cara`, texto: `De ${dinheiro(a.aumento.de)} para ${dinheiro(a.aumento.para)} (${dinheiro((a.aumento.para - a.aumento.de) * (a.freq === 'anual' ? 1 : 12))} a mais por ano).` });
    const c = P.calendario(D, F.hoje().slice(0, 7));
    if (c.negativo) out.push({ nivel: 'alto', id: 'cal-neg-' + c.negativo.data, ir: 'contas', ic: 'alerta', titulo: `O saldo fica negativo na ${diaTxt(c.negativo.data)}`, texto: `Pelo calendário do dinheiro, chega a ${dinheiro(c.negativo.saldo)} nesse dia, contando as contas e o gasto do dia a dia.` });
    return out;
  });

  // PC: guarda o patrimônio do mês a cada salvamento (o último valor do mês vale)
  if (U && window.api && window.api.salvar) EXT.antesDeSalvar.push(D => { const antes = (D.patrimonio || []).map(x => x.liquido + ':' + x.em).join(); P.registrarPatrimonio(D); return (D.patrimonio || []).map(x => x.liquido + ':' + x.em).join() !== antes ? 1 : 0; });

  EXT.planejar = { calendario, cardAssinaturas, resultadoPosso, cardPatrimonio, cardIndependencia, cardComissao };
})();
