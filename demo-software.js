// Demonstração interativa da seção Software. O index.html carrega este arquivo só quando a seção chega perto da tela.
// Três mini-sistemas fictícios (vendas, estoque e agenda). Um estado só alimenta duas telas, o notebook e o celular:
// o que muda numa muda na outra. Sem bibliotecas; o estilo vai junto, num <style> próprio.
// Sem JavaScript (ou se este arquivo falhar) ficam as imagens de antes.
// Convite para clicar: um selo, um cursor que faz dois cliques sozinho quando a seção aparece (para assim que a
// pessoa mexe; não roda com movimento reduzido) e pontos pulsando nos itens clicáveis, que somem no primeiro clique.
// Detalhes (pedido, produto, aluno) abrem numa gaveta: lateral no computador, de baixo para cima no celular.

const calmo = window.matchMedia('(prefers-reduced-motion: reduce)');
const alternado = window.matchMedia('(max-width: 1020px)');

// ---------- formatos ----------
const br = (v, d = 0) => v.toLocaleString('pt-BR', { minimumFractionDigits: d, maximumFractionDigits: d });
const FMT = {
  moeda: (v) => 'R$ ' + br(Math.round(v)),
  int: (v) => br(Math.round(v)),
  pct: (v) => br(Math.round(v)) + '%',
};
const cent = (v) => 'R$ ' + br(v, 2);
const mil = (v, d = 1) => br(v / 1000, d);
const milR = (v) => 'R$ ' + mil(v, Math.round(v / 100) % 10 ? 1 : 0) + ' mil';
const soma = (a) => a.reduce((s, x) => s + x, 0);
const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
const norm = (t) => t.normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase();

const I = {
  painel: 'M4 13h6V4H4zM14 20h6v-9h-6zM4 20h6v-4H4zM14 4v4h6V4z',
  pedidos: 'M6 6h15l-2 8H8L6 3H3M9 20h.5M18 20h.5',
  clientes: 'M9 11.5a3.5 3.5 0 1 0 0-7 3.5 3.5 0 0 0 0 7zM2.5 20c1-3.5 3.5-5 6.5-5s5.5 1.5 6.5 5M16 4.5a3.5 3.5 0 0 1 0 7M18 15c2 .6 3.2 2.2 3.5 5',
  estoque: 'M3 8l9-5 9 5v8l-9 5-9-5zM3 8l9 5 9-5M12 13v8',
  busca: 'M11 18a7 7 0 1 0 0-14 7 7 0 0 0 0 14zM20 20l-4-4',
  alerta: 'M12 3l9 16H3zM12 10v4M12 17v.5',
  esq: 'M15 6l-6 6 6 6',
  dir: 'M9 6l6 6-6 6',
  check: 'M5 12l5 5 9-10',
  x: 'M7 7l10 10M17 7L7 17',
  cursor: 'M5 3l13 6.5-5.5 2-2 5.5z',
  cel: 'M8 3h8a1 1 0 0 1 1 1v16a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1V4a1 1 0 0 1 1-1zM11 18h2',
  pc: 'M4 5h16v10H4zM2 19h20',
  whats: 'M4 5h16v11H8l-4 4z',
  hist: 'M12 3a9 9 0 1 0 0 18 9 9 0 0 0 0-18zM12 7v5l3 2',
  mais: 'M12 5v14M5 12h14',
  menos: 'M5 12h14',
};
const pausa = (ms) => new Promise((r) => setTimeout(r, ms));
const ic = (n) => `<svg class="d-ic" viewBox="0 0 24 24" aria-hidden="true" focusable="false"><path d="${I[n]}"/></svg>`;
const num = (k, v, f, cls = '') => `<b class="${cls}" data-n="${k}" data-v="${v}" data-f="${f}">${FMT[f](v)}</b>`;

// Menu lateral (computador) e barra de baixo (celular)
function lado(m, itens, atual, extra = '') {
  return `<div class="d-lado" role="group" aria-label="Menu do sistema">
    <div class="d-marca"><i>${m.l}</i><div>${m.nome}<small>${m.sub}</small></div></div>
    ${itens.map((it) => `<button type="button" class="d-menu" data-a="menu" data-v="${it.id}" data-k="menu-${it.id}"${it.id === atual ? ' aria-current="page"' : ''}>${ic(it.ic)}<span>${it.nome}</span>${it.badge ? `<b class="${it.cls || ''}">${it.badge}</b>` : ''}</button>`).join('')}
    ${extra}
    <div class="d-pe"><span class="d-av">${m.ini}</span><div>${m.pessoa}<small>${m.cargo}</small></div></div>
  </div>`;
}
function navCel(itens, atual) {
  return `<div class="d-nav" role="group" aria-label="Menu do aplicativo">${itens.map((it) => `<button type="button" data-a="menu" data-v="${it.id}" data-k="menu-${it.id}"${it.id === atual ? ' aria-current="page"' : ''}>${ic(it.ic)}<span>${it.nome}</span>${it.badge ? `<b class="${it.cls || ''}">${it.badge}</b>` : ''}</button>`).join('')}</div>`;
}
function cabCel(m, titulo, extra = '') {
  return `<div class="d-cab"><div class="d-cab-tit"><span class="d-logo">${m.l}</span><div><small>${m.nome}</small><strong>${titulo}</strong></div></div>${extra}</div>`;
}
// Gaveta de detalhe: a mesma marcação nas duas telas; o CSS decide se ela vem do lado ou de baixo.
function gaveta(tit, sub, corpo, pe = '') {
  return `<div class="d-gav-fundo" data-fecha aria-hidden="true"></div><section class="d-gav" role="dialog" aria-modal="true" aria-label="${esc(tit)}">
    <div class="d-gav-cab"><div><strong>${tit}</strong>${sub ? `<span>${sub}</span>` : ''}</div><button type="button" class="d-x" data-a="gav" data-v="" data-k="gav-fechar" aria-label="Fechar">${ic('x')}</button></div>
    <div class="d-gav-corpo" data-rolar="g">${corpo}</div>${pe ? `<div class="d-gav-pe">${pe}</div>` : ''}</section>`;
}
const linhaG = (rot, val, k = '') => `<div class="d-g-linha"${k ? ` data-k="${k}"` : ''}><span>${rot}</span>${val.startsWith('<') ? val : `<b>${val}</b>`}</div>`;

// =====================================================================
// 1) Painel de vendas (Cerro Azul, distribuidora)
// =====================================================================
const MV = { l: 'C', nome: 'Cerro Azul', sub: 'Distribuidora', ini: 'AF', pessoa: 'Adriana F.', cargo: 'Diretoria' };
const VENDEDORES = [
  { id: 'juliano', nome: 'Juliano F.', p: 0.29, s: 0.4 },
  { id: 'camila', nome: 'Camila V.', p: 0.26, s: 1.9 },
  { id: 'diego', nome: 'Diego L.', p: 0.24, s: 3.1 },
  { id: 'patricia', nome: 'Patrícia H.', p: 0.21, s: 4.6 },
];
const PRODUTOS = [
  { id: 'erva', nome: 'Erva-mate', p: 0.31, s: 0.9 },
  { id: 'cafe', nome: 'Café 500 g', p: 0.27, s: 2.2 },
  { id: 'azeite', nome: 'Azeite', p: 0.23, s: 3.7 },
  { id: 'arroz', nome: 'Arroz 5 kg', p: 0.19, s: 5.1 },
];
const PERIODOS = {
  hoje: { nome: 'Hoje', eixo: 'hora', quando: 'hoje', meta: 40000, metaRot: 'do dia', rot: ['8h', '10h', '12h', '14h', '16h', '18h'], tit: ['8h às 10h', '10h às 12h', '12h às 14h', '14h às 16h', '16h às 18h', '18h às 20h'], barras: [3100, 6800, 4200, 7900, 6400, 3440], pedidos: 26 },
  semana: { nome: 'Semana', eixo: 'dia', quando: 'nesta semana', meta: 200000, metaRot: 'da semana', rot: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'], tit: ['Segunda', 'Terça', 'Quarta', 'Quinta', 'Sexta', 'Sábado'], barras: [29400, 31800, 27600, 30100, 33900, 11400], pedidos: 131 },
  mes: { nome: 'Mês', eixo: 'semana', quando: 'em dezembro', meta: 950000, metaRot: 'do mês', rot: ['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4'], tit: ['Semana 1', 'Semana 2', 'Semana 3', 'Semana 4'], barras: [109600, 126400, 131900, 119420], pedidos: 379 },
};
// Preços fictícios por item; o valor de cada pedido é a soma dos itens.
const PRECO = { erva: ['Erva-mate 1 kg', 21.5], cafe: ['Café 500 g', 24.9], azeite: ['Azeite 500 ml', 38], arroz: ['Arroz 5 kg', 29.9] };
const PEDIDOS_V = [
  { n: '2216', cli: 'Mercado Boa Safra', vend: 'camila', sit: 'Separando', data: '16/12, 09:48', itens: [['erva', 40], ['cafe', 30], ['arroz', 20]] },
  { n: '2215', cli: 'Padaria Trigo Fino', vend: 'juliano', sit: 'Separando', data: '16/12, 09:15', itens: [['cafe', 36], ['azeite', 12]] },
  { n: '2214', cli: 'Empório Colina Verde', vend: 'diego', sit: 'Faturado', data: '15/12, 17:30', itens: [['azeite', 18], ['erva', 12]] },
  { n: '2213', cli: 'Cantina Vigna', vend: 'camila', sit: 'Faturado', data: '15/12, 16:05', itens: [['azeite', 30], ['cafe', 24]] },
  { n: '2212', cli: 'Armazém Sete Pinhos', vend: 'patricia', sit: 'Em rota', data: '15/12, 11:20', itens: [['erva', 50], ['arroz', 30], ['cafe', 20]] },
  { n: '2211', cli: 'Supermercado Vale Sereno', vend: 'juliano', sit: 'Em rota', data: '15/12, 08:50', itens: [['erva', 60], ['cafe', 48], ['azeite', 24], ['arroz', 40]] },
  { n: '2210', cli: 'Restaurante Dona Olga', vend: 'patricia', sit: 'Entregue', data: '14/12, 15:40', itens: [['arroz', 25], ['azeite', 12]] },
  { n: '2209', cli: 'Mercearia do Porto', vend: 'diego', sit: 'Entregue', data: '14/12, 10:10', itens: [['erva', 20], ['cafe', 16]] },
].map((p) => ({ ...p, val: soma(p.itens.map(([id, q]) => q * PRECO[id][1])) }));
const CLIENTES_V = [
  { cli: 'Supermercado Vale Sereno', cid: 'Estrela', vend: 'juliano', val: 18420, ult: '15/12' },
  { cli: 'Armazém Sete Pinhos', cid: 'Lajeado', vend: 'patricia', val: 12960, ult: '15/12' },
  { cli: 'Mercado Boa Safra', cid: 'Teutônia', vend: 'camila', val: 11300, ult: '16/12' },
  { cli: 'Cantina Vigna', cid: 'Estrela', vend: 'camila', val: 9840, ult: '15/12' },
  { cli: 'Padaria Trigo Fino', cid: 'Encantado', vend: 'juliano', val: 7720, ult: '16/12' },
  { cli: 'Empório Colina Verde', cid: 'Bento Gonçalves', vend: 'diego', val: 6150, ult: '15/12' },
];
const SIT = { Separando: 'esp', Faturado: 'info', 'Em rota': 'neutro', Entregue: 'ok' };
const SIT_ORD = Object.keys(SIT);
const etqSit = (sit) => `<span class="d-etq d-${SIT[sit]}">${sit}</span>`;
const nomeVend = (id) => VENDEDORES.find((v) => v.id === id).nome;
const MENU_V = [{ id: 'painel', nome: 'Painel', ic: 'painel' }, { id: 'pedidos', nome: 'Pedidos', ic: 'pedidos' }, { id: 'clientes', nome: 'Clientes', ic: 'clientes' }];

function calcVendas(s) {
  const P = PERIODOS[s.per], V = VENDEDORES.find((x) => x.id === s.vend), R = PRODUTOS.find((x) => x.id === s.prod);
  const total = soma(P.barras), parte = (V ? V.p : 1) * (R ? R.p : 1);
  // Cada vendedor e cada produto tem um "jeito" de vender ao longo do período; a soma bate com a parte dele.
  const bruto = P.barras.map((b, i) => b * (1 + (V ? 0.2 * Math.sin(i * 1.9 + V.s) : 0) + (R ? 0.16 * Math.cos(i * 1.4 + R.s) : 0)));
  const k = (total * parte) / soma(bruto);
  const fat = total * parte, pedidos = Math.max(1, Math.round(P.pedidos * parte));
  const metaBase = P.meta * (V ? V.p : 1);
  return {
    V, R, fat, pedidos, ticket: fat / pedidos,
    barras: bruto.map((b) => b * k),
    q: R ? { rot: 'Participação', pct: R.p * 100, sub: 'do faturamento' }
      : { rot: 'Meta ' + P.metaRot, pct: (fat / metaBase) * 100, sub: fat >= metaBase ? 'meta batida' : `faltam R$ ${br(Math.round((metaBase - fat) / 1000))} mil` },
    vendedores: VENDEDORES.map((v) => ({ ...v, val: total * v.p * (R ? R.p : 1) })),
    produtos: PRODUTOS.map((p) => ({ ...p, val: total * p.p * (V ? V.p : 1) })),
  };
}
// Barras são botões: um clique mostra o detalhe daquele dia (ou hora, ou semana) logo abaixo do gráfico.
function grafico(c, P, sel) {
  const max = Math.max(...c.barras) * 1.08, d = max < 25000 ? 1 : 0;
  return `<div class="d-barras${sel != null ? ' d-tem-sel' : ''}" role="group" aria-label="Faturamento por ${P.eixo}, em mil reais. Escolha uma barra para ver o detalhe.">${c.barras.map((b, i) => `<button type="button" class="d-col" data-a="barra" data-v="${i}" data-k="bar-${i}" aria-pressed="${i === sel}" aria-label="${P.tit[i]}: ${mil(b, d)} mil reais. Ver detalhe"><span class="d-val">${mil(b, d)}</span><span class="d-trilho"><i data-b="b${i}" style="--h:${((b / max) * 100).toFixed(1)}%"></i></span><span class="d-rot">${P.rot[i]}</span></button>`).join('')}</div>`;
}
function detalheBarra(c, P, i) {
  if (i == null || i >= c.barras.length) return '';
  const val = c.barras[i], ped = Math.max(1, Math.round((c.pedidos * val) / c.fat));
  const melhor = (lista, f) => lista.reduce((m, x) => { const v = x.p * (1 + f(x.s)); return v > m.v ? { x, v } : m; }, { v: -1 }).x;
  const tv = melhor(VENDEDORES, (s) => 0.2 * Math.sin(i * 1.9 + s)), tp = melhor(PRODUTOS, (s) => 0.16 * Math.cos(i * 1.4 + s));
  return `<div class="d-det" data-k="det"><div class="d-det-cab"><b>${P.tit[i]}</b><b>${FMT.moeda(val)}</b></div>
    <div class="d-det-l"><span><b>${ped}</b> ${ped === 1 ? 'pedido' : 'pedidos'}</span><span>ticket <b>${FMT.moeda(val / ped)}</b></span>${c.V ? '' : `<span>destaque <b>${tv.nome}</b></span>`}${c.R ? '' : `<span>mais vendido <b>${tp.nome}</b></span>`}</div></div>`;
}
function ranking(tipo, lista, sel) {
  const max = Math.max(...lista.map((x) => x.val));
  return `<div class="d-lista">${lista.map((x) => `<button type="button" class="d-rank" data-a="${tipo}" data-v="${x.id}" data-k="${tipo}-${x.id}" aria-pressed="${x.id === sel}" aria-label="Filtrar por ${x.nome}, ${mil(x.val)} mil reais"><span>${x.nome}</span><span class="d-v">${mil(x.val)}</span><span class="d-trilho-h"><i data-b="${tipo}-${x.id}" style="--h:${((x.val / max) * 100).toFixed(1)}%"></i></span></button>`).join('')}</div>`;
}
function filtros(c) {
  const ativos = [c.V && ['vend', c.V], c.R && ['prod', c.R]].filter(Boolean);
  if (!ativos.length) return '';
  return `<div class="d-filtros"><span>Filtrando por</span>${ativos.map(([t, x]) => `<button type="button" class="d-chip" data-a="${t}" data-v="${x.id}" data-k="fx-${t}" aria-label="Remover o filtro ${x.nome}">${x.nome}${ic('x')}</button>`).join('')}</div>`;
}
const botaoVend = (id, sel) => `<button type="button" class="d-link" data-a="vend" data-v="${id}" data-k="vend-${id}" aria-pressed="${id === sel}" aria-label="Filtrar por ${nomeVend(id)}">${nomeVend(id)}</button>`;
const seg = (s, cls) => `<div class="${cls}" role="group" aria-label="Período">${Object.entries(PERIODOS).map(([k, p]) => `<button type="button" data-a="per" data-v="${k}" data-k="per-${k}" aria-pressed="${k === s.per}">${p.nome}</button>`).join('')}</div>`;
const abrePed = (p) => `<button type="button" class="d-nome" data-a="ped" data-v="${p.n}" data-k="ped-${p.n}" aria-label="Abrir o pedido #${p.n}">#${p.n}</button>`;
const abrePedCel = (p) => `<button type="button" class="d-abrir" data-a="ped" data-v="${p.n}" data-k="ped-${p.n}" aria-label="Abrir o pedido #${p.n}, ${p.cli}"><b>#${p.n} · ${p.cli}</b>${ic('dir')}</button>`;
const linhaPed = (p, s) => `<tr><td class="d-forte">${abrePed(p)}</td><td>${p.cli}<small class="d-sub d-estreito">${botaoVend(p.vend, s.vend)}</small></td><td class="d-largo">${botaoVend(p.vend, s.vend)}</td><td class="d-num">${FMT.moeda(p.val)}</td><td>${etqSit(s.sit[p.n])}</td></tr>`;

function gavPedido(s) {
  const p = PEDIDOS_V.find((x) => x.n === s.gav.n), sit = s.sit[p.n], i = SIT_ORD.indexOf(sit);
  const corpo = `${linhaG('Cliente', p.cli)}${linhaG('Vendedor', nomeVend(p.vend))}${linhaG('Feito em', p.data)}${linhaG('Situação', etqSit(sit), 'gav-sit')}
    <div class="d-g-sec">Itens</div>
    <ul class="d-itens">${p.itens.map(([id, q]) => `<li><span>${q} × ${PRECO[id][0]}</span><b>${cent(q * PRECO[id][1])}</b></li>`).join('')}<li class="d-total"><span>Total</span><b>${cent(p.val)}</b></li></ul>
    <div class="d-g-sec">Andamento</div>
    <ol class="d-passos">${SIT_ORD.map((x, j) => `<li class="${j < i ? 'd-feito' : j === i ? 'd-agora' : ''}">${j < i ? ic('check') : '<i></i>'}${x}</li>`).join('')}</ol>`;
  const pe = i < SIT_ORD.length - 1
    ? `<button type="button" class="d-btn d-pri" data-a="avancar" data-v="${p.n}" data-k="avancar">Marcar como ${SIT_ORD[i + 1].toLowerCase()}</button>`
    : `<span class="d-etq d-ok d-fim">${ic('check')}Pedido entregue</span>`;
  return gaveta(`Pedido #${p.n}`, `${p.itens.length} itens, ${cent(p.val)}`, corpo, pe);
}

function vendasPC(s) {
  const c = calcVendas(s), P = PERIODOS[s.per];
  const tit = { painel: 'Painel de vendas', pedidos: 'Pedidos', clientes: 'Clientes' }[s.menu];
  let corpo;
  if (s.menu === 'painel') {
    corpo = `${filtros(c)}
    <div class="d-kpis">
      <div class="d-caixa d-kpi"><span>Faturamento</span>${num('fat', c.fat, 'moeda')}<small>${P.quando}</small></div>
      <div class="d-caixa d-kpi"><span>Pedidos</span>${num('ped', c.pedidos, 'int')}<small>${P.quando}</small></div>
      <div class="d-caixa d-kpi"><span>Ticket médio</span>${num('tic', c.ticket, 'moeda')}<small>por pedido</small></div>
      <div class="d-caixa d-kpi"><span>${c.q.rot}</span>${num('meta', c.q.pct, 'pct')}<span class="d-meta"><i data-b="meta" style="--h:${Math.min(100, c.q.pct).toFixed(1)}%"></i></span><small>${c.q.sub}</small></div>
    </div>
    <div class="d-linha">
      <div class="d-caixa"><div class="d-caixa-cab"><strong>Por ${P.eixo}</strong><span>mil R$</span></div>${grafico(c, P, s.barra)}${detalheBarra(c, P, s.barra)}</div>
      <div class="d-caixa"><div class="d-caixa-cab"><strong>Vendedores</strong><span>mil R$</span></div>${ranking('vend', c.vendedores, s.vend)}</div>
      <div class="d-caixa"><div class="d-caixa-cab"><strong>Produtos</strong><span>mil R$</span></div>${ranking('prod', c.produtos, s.prod)}</div>
    </div>
    <div class="d-caixa d-tabela"><div class="d-caixa-cab"><strong>Últimos pedidos</strong><button type="button" class="d-link" data-a="menu" data-v="pedidos" data-k="ver-pedidos">Ver todos</button></div><table class="d-tab"><tbody>
      ${PEDIDOS_V.filter((p) => !s.vend || p.vend === s.vend).slice(0, 3).map((p) => linhaPed(p, s)).join('')}
    </tbody></table></div>`;
  } else if (s.menu === 'pedidos') {
    const l = PEDIDOS_V.filter((p) => !s.vend || p.vend === s.vend);
    corpo = `${filtros({ V: c.V })}<div class="d-caixa d-tabela"><table class="d-tab"><thead><tr><th>Pedido</th><th>Cliente</th><th class="d-largo">Vendedor</th><th class="d-num">Valor</th><th>Situação</th></tr></thead><tbody>
      ${l.map((p) => linhaPed(p, s)).join('')}
    </tbody></table></div>`;
  } else {
    const l = CLIENTES_V.filter((p) => !s.vend || p.vend === s.vend);
    corpo = `${filtros({ V: c.V })}<div class="d-caixa d-tabela"><table class="d-tab"><thead><tr><th>Cliente</th><th class="d-largo">Cidade</th><th class="d-largo">Vendedor</th><th class="d-num">No mês</th><th>Última compra</th></tr></thead><tbody>
      ${l.map((p) => `<tr><td class="d-forte">${p.cli}<small class="d-sub d-estreito">${p.cid} · ${botaoVend(p.vend, s.vend)}</small></td><td class="d-largo">${p.cid}</td><td class="d-largo">${botaoVend(p.vend, s.vend)}</td><td class="d-num">${FMT.moeda(p.val)}</td><td>${p.ult}</td></tr>`).join('')}
    </tbody></table></div>`;
  }
  return `<div class="d-app">${lado(MV, MENU_V, s.menu)}<div class="d-corpo">
    <div class="d-barra"><strong>${tit}</strong>${s.menu === 'painel' ? seg(s, 'd-seg') : ''}</div>
    <div class="d-cont" data-rolar="c">${corpo}</div>${s.gav ? gavPedido(s) : ''}</div></div>`;
}
function vendasCel(s) {
  const c = calcVendas(s), P = PERIODOS[s.per];
  const tit = { painel: 'Vendas', pedidos: 'Pedidos', clientes: 'Clientes' }[s.menu];
  let corpo;
  if (s.menu === 'painel') {
    corpo = `${filtros(c)}
      <div class="d-card"><span class="d-rotulo">Faturamento ${P.quando}</span>${num('fat', c.fat, 'moeda', 'd-grande')}
        <span class="d-meta"><i data-b="meta" style="--h:${Math.min(100, c.q.pct).toFixed(1)}%"></i></span>
        <span class="d-rotulo">${num('meta', c.q.pct, 'pct')} ${c.R ? c.q.sub : `da meta ${P.metaRot}`}</span>${c.R ? '' : `<span class="d-rotulo">${c.q.sub}</span>`}
        <div class="d-mini"><div><span>Pedidos</span>${num('ped', c.pedidos, 'int')}</div><div><span>Ticket médio</span>${num('tic', c.ticket, 'moeda')}</div></div></div>
      <div class="d-card"><div class="d-card-cab"><strong>Por ${P.eixo}</strong><span>mil R$</span></div>${grafico(c, P, s.barra)}${detalheBarra(c, P, s.barra)}</div>
      <div class="d-card"><div class="d-card-cab"><strong>Vendedores</strong><span>toque para filtrar</span></div>${ranking('vend', c.vendedores, s.vend)}</div>
      <div class="d-card"><div class="d-card-cab"><strong>Produtos</strong><span>mil R$</span></div>${ranking('prod', c.produtos, s.prod)}</div>
      <div class="d-card"><div class="d-card-cab"><strong>Últimos pedidos</strong></div><div class="d-lista-cel">${PEDIDOS_V.filter((p) => !s.vend || p.vend === s.vend).slice(0, 3).map((p) => `<div class="d-item-mini">${abrePedCel(p)}<div class="d-linha-cel"><span class="d-mudo">${FMT.moeda(p.val)}</span>${etqSit(s.sit[p.n])}</div></div>`).join('')}</div></div>`;
  } else if (s.menu === 'pedidos') {
    const l = PEDIDOS_V.filter((p) => !s.vend || p.vend === s.vend);
    corpo = `${filtros({ V: c.V })}${l.map((p) => `<div class="d-card d-item-cel">${abrePedCel(p)}<div class="d-linha-cel"><span class="d-mudo">${FMT.moeda(p.val)}</span>${etqSit(s.sit[p.n])}</div><div class="d-linha-cel">${botaoVend(p.vend, s.vend)}</div></div>`).join('')}`;
  } else {
    const l = CLIENTES_V.filter((p) => !s.vend || p.vend === s.vend);
    corpo = `${filtros({ V: c.V })}${l.map((p) => `<div class="d-card d-item-cel"><div class="d-linha-cel"><b>${p.cli}</b></div><div class="d-linha-cel"><span class="d-mudo">${p.cid} · última ${p.ult}</span><b>${FMT.moeda(p.val)}</b></div><div class="d-linha-cel">${botaoVend(p.vend, s.vend)}</div></div>`).join('')}`;
  }
  return `${cabCel(MV, tit, s.menu === 'painel' ? seg(s, 'd-seg-cel') : '')}<div class="d-rola" data-rolar="c">${corpo}</div>${navCel(MENU_V, s.menu)}${s.gav ? gavPedido(s) : ''}`;
}

// =====================================================================
// 2) Estoque e pedidos (Tropeiro, cafés especiais)
// =====================================================================
const ME = { l: 'T', nome: 'Tropeiro', sub: 'Cafés especiais', ini: 'GP', pessoa: 'Gustavo P.', cargo: 'Expedição' };
const FORN = { serra: 'Torrefação Serra Alta', barista: 'Casa do Barista' };
const PRODUTOS_E = [
  { id: 'bourbon', nome: 'Bourbon amarelo 250 g', qtd: 14, min: 60, un: 'un', lote: 'TB-1124', val: '03/2027', forn: 'serra' },
  { id: 'moedor', nome: 'Moedor manual cerâmico', qtd: 3, min: 15, un: 'un', lote: 'MC-0310', val: '', forn: 'barista' },
  { id: 'filtro', nome: 'Filtro de papel 103', qtd: 22, min: 50, un: 'cx', lote: 'FP-2207', val: '', forn: 'barista' },
  { id: 'catuai', nome: 'Catuaí vermelho 1 kg', qtd: 48, min: 20, un: 'un', lote: 'TC-1130', val: '04/2027', forn: 'serra' },
  { id: 'prensa', nome: 'Prensa francesa 600 ml', qtd: 31, min: 12, un: 'un', lote: 'PF-0918', val: '', forn: 'barista' },
  { id: 'coador', nome: 'Coador de gotejo', qtd: 17, min: 10, un: 'un', lote: 'CG-0602', val: '', forn: 'barista' },
  { id: 'mogiana', nome: 'Mogiana em grãos 500 g', qtd: 86, min: 40, un: 'un', lote: 'TM-1202', val: '05/2027', forn: 'serra' },
];
const prodE = (id) => PRODUTOS_E.find((p) => p.id === id);
const MOVS_E = [
  { quando: '16/12 09:52', id: 'bourbon', q: -4, obs: 'Pedido #4812' },
  { quando: '16/12 09:20', id: 'moedor', q: -1, obs: 'Pedido #4810' },
  { quando: '15/12 17:05', id: 'mogiana', q: 40, obs: 'Nota 7731' },
  { quando: '15/12 15:30', id: 'filtro', q: -10, obs: 'Pedido #4809' },
  { quando: '15/12 11:10', id: 'catuai', q: -6, obs: 'Pedido #4808' },
  { quando: '14/12 16:45', id: 'prensa', q: 12, obs: 'Nota 7702' },
  { quando: '14/12 10:30', id: 'bourbon', q: -8, obs: 'Pedido #4801' },
];
const MQ = [1, 5, 10, 20, 50];
// Sugestão de compra: o bastante para chegar ao dobro do mínimo, em múltiplos de 5.
const sugere = (p, qtd) => Math.ceil((p.min * 2 - qtd) / 5) * 5;
const PEDIDOS_E = [
  { n: '4812', cli: 'Ana C.', cid: 'Lajeado', itens: 3, val: 189.7, st: 'novo' },
  { n: '4811', cli: 'Empório Colina Verde', cid: 'Bento Gonçalves', itens: 24, val: 1346, st: 'novo' },
  { n: '4810', cli: 'Leonardo B.', cid: 'Caxias do Sul', itens: 2, val: 98.4, st: 'novo' },
  { n: '4809', cli: 'Cantina Vigna', cid: 'Estrela', itens: 40, val: 2180, st: 'separando' },
  { n: '4808', cli: 'Juliana M.', cid: 'Porto Alegre', itens: 5, val: 312.5, st: 'separando' },
  { n: '4805', cli: 'Roberto K.', cid: 'Santa Cruz do Sul', itens: 1, val: 64.9, st: 'enviado' },
  { n: '4801', cli: 'Padaria Trigo Fino', cid: 'Encantado', itens: 18, val: 978, st: 'entregue' },
];
const ST = { novo: ['Novo', 'info', 'Novos'], separando: ['Separando', 'esp', 'Separando'], enviado: ['Enviado', 'neutro', 'Enviados'], entregue: ['Entregue', 'ok', 'Entregues'] };

function calcEstoque(s) {
  const q = norm(s.q.trim());
  const casa = (t) => !q || norm(t).includes(q);
  const achados = s.pedidos.filter((p) => casa(`#${p.n} ${p.cli} ${p.cid}`));
  const cont = { todos: achados.length };
  for (const k in ST) cont[k] = achados.filter((p) => p.st === k).length;
  const todos = PRODUTOS_E.map((p) => { const qtd = s.qtd[p.id]; return { ...p, qtd, baixo: qtd < p.min, pedido: !!s.repor[p.id] }; });
  const faltam = todos.filter((p) => p.baixo && !p.pedido);
  return {
    cont, faltam,
    produtos: todos.filter((p) => casa(p.nome)),
    pedidos: achados.filter((p) => s.stf === 'todos' || p.st === s.stf),
    movs: s.movs.filter((m) => casa(prodE(m.id).nome)),
    baixos: faltam.length,
    novos: s.pedidos.filter((p) => p.st === 'novo').length,
  };
}
const menuE = (c) => [
  { id: 'pedidos', nome: 'Pedidos', ic: 'pedidos', badge: c.novos || '' },
  { id: 'estoque', nome: 'Estoque', ic: 'estoque', badge: c.baixos || '', cls: 'd-vermelho' },
  { id: 'movs', nome: 'Movimentos', ic: 'hist' },
];
const TIT_E = { pedidos: 'Pedidos', estoque: 'Estoque', movs: 'Movimentos' };
const selSt = (p) => `<select class="d-st d-${ST[p.st][1]}" data-a="status" data-v="${p.n}" data-k="st-${p.n}" aria-label="Status do pedido #${p.n}">${Object.entries(ST).map(([k, v]) => `<option value="${k}"${k === p.st ? ' selected' : ''}>${v[0]}</option>`).join('')}</select>`;
const nivel = (p) => `<span class="d-trilho-h d-nivel${p.baixo ? ' d-falta' : ''}"><i data-b="niv-${p.id}" style="--h:${Math.min(100, (p.qtd / p.min) * 100).toFixed(0)}%"></i></span>`;
const acaoRepor = (p) => (p.pedido
  ? `<span class="d-etq d-ok d-etq-longa" tabindex="-1" data-k="repor-${p.id}">${ic('check')}Compra pedida, chega em 3 dias</span>`
  : p.baixo ? `<button type="button" class="d-btn d-pri" data-a="repor" data-v="${p.id}" data-k="repor-${p.id}" aria-label="Repor ${p.nome}">Repor</button>` : '<span class="d-mudo">Em dia</span>');
const abasSt = (s, c, cls) => `<div class="${cls}" role="group" aria-label="Filtrar pedidos por status" data-rolar="st">${[['todos', 'Todos'], ...Object.entries(ST).map(([k, v]) => [k, v[2]])].map(([k, n]) => `<button type="button" data-a="stf" data-v="${k}" data-k="stf-${k}" aria-pressed="${k === s.stf}">${n}<b>${c.cont[k]}</b></button>`).join('')}</div>`;
const busca = (s, cls, ph = 'Buscar produto ou pedido') => `<label class="${cls}">${ic('busca')}<span class="d-sr">Buscar produto ou pedido</span><input type="search" data-a="busca" data-k="busca" placeholder="${ph}" value="${esc(s.q)}" autocomplete="off"></label>`;
const vazio = (s, o) => `<p class="d-vazio">Nenhum ${o}${s.q.trim() ? ` para "${esc(s.q.trim())}"` : ''}.</p>`;
const abreProd = (p) => `<button type="button" class="d-nome" data-a="prod" data-v="${p.id}" data-k="prod-${p.id}" aria-label="Abrir ${p.nome}: lote, validade e movimentos">${p.nome}</button>`;
const abreProdCel = (p) => `<button type="button" class="d-abrir" data-a="prod" data-v="${p.id}" data-k="prod-${p.id}" aria-label="Abrir ${p.nome}: lote, validade e movimentos"><b>${p.nome}</b>${ic('dir')}</button>`;
const qMov = (m, un) => `${m.q > 0 ? '+' : '−'}${Math.abs(m.q)} ${un}`;
const etqMov = (m) => `<span class="d-etq ${m.q > 0 ? 'd-ok' : 'd-neutro'}">${m.q > 0 ? 'Entrada' : 'Saída'}</span>`;
const botaoCompra = (rot) => `<button type="button" class="d-btn d-pri" data-a="compra" data-k="compra" aria-label="Gerar pedido de compra dos itens abaixo do mínimo">${rot}</button>`;
const nItens = (n) => `${n} ${n === 1 ? 'item' : 'itens'}`;

function gavProd(s) {
  const p = prodE(s.gav.id), qtd = s.qtd[p.id], q = MQ[s.mq], baixo = qtd < p.min;
  const hist = s.movs.filter((m) => m.id === p.id).slice(0, 4);
  const corpo = `<div class="d-g-qtd" data-k="gav-qtd">${num('gq', qtd, 'int')}<span>${p.un} em estoque<br>mínimo de ${p.min}</span></div>${nivel({ ...p, qtd, baixo })}
    <dl class="d-g-dl"><div><dt>Lote</dt><dd>${p.lote}</dd></div><div><dt>Validade</dt><dd>${p.val || 'Não vence'}</dd></div><div class="d-g-dl-todo"><dt>Fornecedor</dt><dd>${FORN[p.forn]}</dd></div></dl>
    <div class="d-g-sec">Registrar movimento</div>
    <div class="d-passo"><button type="button" class="d-x" data-a="mq" data-v="-1" data-k="mq-menos" aria-label="Diminuir a quantidade">${ic('menos')}</button><output data-k="mq">${q} ${p.un}</output><button type="button" class="d-x" data-a="mq" data-v="1" data-k="mq-mais" aria-label="Aumentar a quantidade">${ic('mais')}</button></div>
    <div class="d-g-acoes"><button type="button" class="d-btn d-pri" data-a="mov" data-v="ent" data-k="mov-ent">Entrada</button><button type="button" class="d-btn" data-a="mov" data-v="sai" data-k="mov-sai"${q > qtd ? ' disabled' : ''}>Saída</button></div>
    <div class="d-g-sec">Histórico</div>
    ${hist.length ? `<ul class="d-hist">${hist.map((m) => `<li>${etqMov(m)}<b>${qMov(m, p.un)}</b><small>${m.quando}, ${m.obs}</small></li>`).join('')}</ul>` : '<p class="d-vazio d-vazio-g">Sem movimentos nos últimos dias.</p>'}`;
  return gaveta(p.nome, baixo ? (s.repor[p.id] ? 'Abaixo do mínimo, compra pedida' : 'Abaixo do mínimo') : 'Estoque em dia', corpo);
}
function gavCompra(s, c) {
  const grupo = (lista, f) => Object.keys(FORN).map((fo) => [fo, lista.filter((p) => p.forn === fo)]).filter(([, l]) => l.length).map(([fo, l]) => `<div class="d-g-sec">${FORN[fo]}</div><ul class="d-itens">${l.map(f).join('')}</ul>`).join('');
  if (s.oc) {
    const corpo = `<p class="d-g-ok" data-k="gav-oc" tabindex="-1">${ic('check')}<span><b>Pedido ${s.oc.n} enviado</b>Os fornecedores receberam o pedido por e-mail. Entrega prevista em 3 dias úteis.</span></p>${grupo(s.oc.itens, (p) => `<li><span>${p.nome}</span><b>${p.q} ${p.un}</b></li>`)}`;
    return gaveta(`Pedido de compra ${s.oc.n}`, 'Enviado agora', corpo, '<button type="button" class="d-btn" data-a="gav" data-v="" data-k="gav-ok">Fechar</button>');
  }
  if (!c.faltam.length) return gaveta('Pedido de compra', 'Nada para comprar', '<p class="d-vazio d-vazio-g">Nenhum item abaixo do mínimo.</p>');
  const corpo = `<p class="d-g-nota">Itens abaixo do mínimo, com quantidade para chegar ao dobro dele.</p>${grupo(c.faltam, (p) => `<li><span>${p.nome}<small>tem ${p.qtd}, mínimo ${p.min}</small></span><b>${sugere(p, p.qtd)} ${p.un}</b></li>`)}`;
  return gaveta('Pedido de compra', `${nItens(c.faltam.length)}, ${Object.keys(FORN).filter((fo) => c.faltam.some((p) => p.forn === fo)).length === 1 ? '1 fornecedor' : '2 fornecedores'}`, corpo, `<button type="button" class="d-btn d-pri" data-a="oc" data-k="oc">Enviar aos fornecedores</button>`);
}
const gavE = (s, c) => (!s.gav ? '' : s.gav.t === 'prod' ? gavProd(s) : gavCompra(s, c));

function estoquePC(s) {
  const c = calcEstoque(s);
  let corpo;
  if (s.menu === 'pedidos') {
    const baixos = c.produtos.filter((p) => p.baixo).sort((a, b) => a.qtd / a.min - b.qtd / b.min);
    corpo = `<div class="d-est">
      <div class="d-caixa d-tabela"><div class="d-faixa">${abasSt(s, c, 'd-abas-st')}<button type="button" class="d-mais" tabindex="-1" aria-hidden="true" data-mais>${ic('dir')}</button></div>
        ${c.pedidos.length ? `<table class="d-tab d-tab-ped"><thead><tr><th>Pedido</th><th>Cliente</th><th>Status</th></tr></thead><tbody>
          ${c.pedidos.map((p) => `<tr><td class="d-forte">#${p.n}</td><td><span class="d-corta">${p.cli}</span><small class="d-sub d-cid"><span>${p.cid}</span><span>${cent(p.val)}</span></small></td><td>${selSt(p)}</td></tr>`).join('')}
        </tbody></table>` : vazio(s, 'pedido')}
      </div>
      <div class="d-caixa"><div class="d-caixa-cab"><strong>Estoque baixo</strong>${c.baixos ? `<span class="d-etq d-ruim">${nItens(c.baixos)}</span>` : '<span class="d-etq d-ok">Tudo pedido</span>'}</div>
        <div class="d-baixos">${baixos.length ? baixos.map((p) => `<div class="d-baixo">${abreProd(p)}<span class="d-mudo">${p.qtd} de ${p.min} ${p.un} (mínimo)</span>${nivel(p)}${acaoRepor(p)}</div>`).join('') : vazio(s, 'item com estoque baixo')}</div>
        ${c.baixos ? `<div class="d-baixo-pe">${botaoCompra('Pedido de compra')}</div>` : ''}
      </div></div>`;
  } else if (s.menu === 'estoque') {
    corpo = `${c.baixos ? `<div class="d-aviso">${ic('alerta')}<span><b>${nItens(c.baixos)}</b> abaixo do mínimo</span>${botaoCompra('Gerar pedido de compra')}</div>` : ''}
    <div class="d-caixa d-tabela">${c.produtos.length ? `<table class="d-tab"><thead><tr><th>Produto</th><th>Em estoque</th><th class="d-num">Mínimo</th><th>Ação</th></tr></thead><tbody>
      ${c.produtos.map((p) => `<tr class="${p.baixo && !p.pedido ? 'd-linha-falta' : ''}"><td class="d-forte">${abreProd(p)}<small class="d-sub">Lote ${p.lote}${p.val ? `, vence ${p.val}` : ''}</small></td><td><span class="d-qtd">${p.qtd} ${p.un}</span>${nivel(p)}</td><td class="d-num">${p.min}</td><td>${acaoRepor(p)}</td></tr>`).join('')}
    </tbody></table>` : vazio(s, 'produto')}</div>`;
  } else {
    corpo = `<div class="d-caixa d-tabela">${c.movs.length ? `<table class="d-tab d-tab-mov"><thead><tr><th>Quando</th><th>Produto</th><th>Tipo</th><th class="d-num">Qtd.</th></tr></thead><tbody>
      ${c.movs.map((m) => { const p = prodE(m.id); return `<tr><td>${m.quando}</td><td>${abreProd(p)}<small class="d-sub">${m.obs}</small></td><td>${etqMov(m)}</td><td class="d-num d-forte">${qMov(m, p.un)}</td></tr>`; }).join('')}
    </tbody></table>` : vazio(s, 'movimento')}</div>`;
  }
  return `<div class="d-app">${lado(ME, menuE(c), s.menu)}<div class="d-corpo">
    <div class="d-barra"><strong>${TIT_E[s.menu]}</strong>${busca(s, 'd-busca')}</div>
    <div class="d-cont" data-rolar="c">${corpo}</div>${gavE(s, c)}</div></div>`;
}
function estoqueCel(s) {
  const c = calcEstoque(s);
  let corpo;
  if (s.menu === 'pedidos') {
    corpo = `${c.baixos ? `<button type="button" class="d-alerta" data-a="menu" data-v="estoque" data-k="alerta-baixo">${ic('alerta')}<span><b>${nItens(c.baixos)} com estoque baixo</b>Toque para repor</span>${ic('dir')}</button>` : ''}
      ${abasSt(s, c, 'd-chips')}
      ${c.pedidos.length ? c.pedidos.map((p) => `<div class="d-card d-item-cel"><div class="d-linha-cel"><b>#${p.n} · ${p.cli}</b></div><div class="d-linha-cel"><span class="d-mudo">${p.cid} · ${p.itens} ${p.itens === 1 ? 'item' : 'itens'}</span><b>${cent(p.val)}</b></div><div class="d-linha-cel">${selSt(p)}</div></div>`).join('') : vazio(s, 'pedido')}`;
  } else if (s.menu === 'estoque') {
    corpo = `${c.baixos ? `<div class="d-card d-aviso-cel"><p>${ic('alerta')}<b>${nItens(c.baixos)} abaixo do mínimo</b></p>${botaoCompra('Gerar pedido de compra')}</div>` : ''}
      ${c.produtos.length ? c.produtos.map((p) => `<div class="d-card d-item-cel${p.baixo && !p.pedido ? ' d-card-falta' : ''}">${abreProdCel(p)}<div class="d-linha-cel"><span class="d-mudo">${p.qtd} de ${p.min} ${p.un} (mínimo)</span></div>${nivel(p)}<div class="d-linha-cel">${acaoRepor(p)}</div></div>`).join('') : vazio(s, 'produto')}`;
  } else {
    corpo = c.movs.length ? c.movs.map((m) => { const p = prodE(m.id); return `<div class="d-card d-item-cel">${abreProdCel(p)}<div class="d-linha-cel"><span class="d-mudo">${m.quando}, ${m.obs}</span></div><div class="d-linha-cel">${etqMov(m)}<b>${qMov(m, p.un)}</b></div></div>`; }).join('') : vazio(s, 'movimento');
  }
  return `${cabCel(ME, TIT_E[s.menu], busca(s, 'd-busca-cel', 'Buscar produto'))}<div class="d-rola" data-rolar="c">${corpo}</div>${navCel(menuE(c), s.menu)}${gavE(s, c)}`;
}

// =====================================================================
// 3) Agenda e horários (Studio Ritmo, academia e pilates)
// =====================================================================
const MA = { l: 'R', nome: 'Studio Ritmo', sub: 'Academia e pilates', ini: 'RS', pessoa: 'Renata S.', cargo: 'Recepção' };
const DIAS = [
  { c: 'Seg', n: 14, l: 'Segunda, 14 de dezembro' }, { c: 'Ter', n: 15, l: 'Terça, 15 de dezembro' }, { c: 'Qua', n: 16, l: 'Quarta, 16 de dezembro' },
  { c: 'Qui', n: 17, l: 'Quinta, 17 de dezembro' }, { c: 'Sex', n: 18, l: 'Sexta, 18 de dezembro' },
];
const PROFS = [
  { id: 'julia', nome: 'Júlia B.', aula: 'Pilates', txt: 'aula de pilates', cor: '#3b6fd8' },
  { id: 'rafael', nome: 'Rafael M.', aula: 'Personal', txt: 'treino com personal', cor: '#7b4fd1' },
  { id: 'caio', nome: 'Caio B.', aula: 'Funcional', txt: 'aula de funcional', cor: '#c2740a' },
];
const HORAS = ['08:00', '09:00', '10:00', '11:00', '17:00', '18:00'];
const ALUNOS = ['Mariana T.', 'Jorge L.', 'Patrícia G.', 'Bruna F.', 'Otávio M.', 'Lívia B.', 'Rogério P.', 'Teresa S.', 'Henrique B.', 'Helena P.', 'Theo B.', 'Laura Z.', 'Ivone S.', 'Marcos P.', 'Fábio L.', 'Sílvia R.', 'Gabriel F.', 'Alice W.'];
const ALUNA = 'Carla M.';
const ESPERA = ['Vera N.', 'Paulo R.', 'Denise A.'];
const ST_A = { confirmado: 'Confirmado', aguardando: 'Aguardando', oferta: 'Vaga oferecida' };
// Horários já ocupados: fixos por dia, professor e hora (mesmo resultado a cada visita).
function ocupado(d, p, h) {
  if ((d * 7 + p * 5 + h * 3 + d * p * h) % 7 >= 4) return null;
  return { nome: ALUNOS[(d * 5 + p * 7 + h * 3) % ALUNOS.length], st: (d + p * 2 + h) % 4 === 0 ? 'aguardando' : 'confirmado' };
}
const chave = (d, p, h) => `${d}-${p}-${h}`;
const ler = (k) => { const [d, p, h] = k.split('-'); return { d: +d, prof: PROFS.find((x) => x.id === p), pi: PROFS.findIndex((x) => x.id === p), hi: +h, hora: HORAS[+h] }; };
// Quem está no horário: o que a recepção mudou (s.mov) vale mais que a agenda fixa.
function quem(s, k) {
  if (k in s.mov) return s.mov[k];
  const x = ler(k);
  return ocupado(x.d, x.pi, x.hi);
}
const diaTxt = (d) => `${DIAS[d].l.split(',')[0].toLowerCase()}, ${DIAS[d].n}/12`;

function calcAgenda(s) {
  const profs = s.prof === 'todos' ? PROFS : PROFS.filter((p) => p.id === s.prof);
  let conf = 0, agu = 0, liv = 0;
  PROFS.forEach((p) => HORAS.forEach((h, hi) => {
    const o = quem(s, chave(s.dia, p.id, hi));
    if (!o) liv++; else if (o.st === 'confirmado') conf++; else agu++;
  }));
  return { profs, conf, agu, liv };
}
function vagaHTML(s, p, hi, cel) {
  const k = chave(s.dia, p.id, hi), o = quem(s, k);
  const quemTxt = cel ? `<span class="d-quem">${p.nome}</span>` : '';
  const quando = `${HORAS[hi]} com ${p.nome}`;
  if (o) {
    const ativo = (s.gav && s.gav.k === k) || s.remarcar === k;
    return `<button type="button" class="d-vaga d-ocup${o.nova ? ' d-nova' : ''}${ativo ? ' d-marcada' : ''}" style="--pc:${p.cor}" data-a="aluno" data-v="${k}" data-k="slot-${k}" aria-pressed="${ativo}" aria-label="${o.nome}, ${quando}, ${ST_A[o.st].toLowerCase()}. Abrir para confirmar, remarcar ou cancelar"><b>${o.nome}</b><span class="d-st-${o.st}">${ST_A[o.st]}</span>${quemTxt}</button>`;
  }
  if (s.remarcar) return `<button type="button" class="d-vaga d-livre d-alvo" style="--pc:${p.cor}" data-a="slot" data-v="${k}" data-k="slot-${k}" aria-label="Remarcar para ${quando}"><b>Livre</b><span>mover para cá</span>${quemTxt}</button>`;
  const sel = s.sel === k;
  return `<button type="button" class="d-vaga d-livre${sel ? ' d-marcada' : ''}" style="--pc:${p.cor}" data-a="slot" data-v="${k}" data-k="slot-${k}" aria-pressed="${sel}" aria-label="${sel ? 'Desmarcar' : 'Marcar'} ${quando}"><b>${sel ? 'Marcado' : 'Livre'}</b><span>${sel ? 'falta confirmar' : cel ? 'toque para marcar' : 'clique para marcar'}</span>${quemTxt}</button>`;
}
function selecao(s, cel) {
  if (s.remarcar) {
    const o = quem(s, s.remarcar);
    return `<div class="d-sel d-sel-rem"><p><b>Remarcar ${o ? o.nome : ''}</b><span>${cel ? 'Toque' : 'Clique'} num horário livre, em qualquer dia.</span></p><div class="d-sel-b"><button type="button" class="d-btn" data-a="remarcar-sair" data-k="remarcar-sair">Cancelar</button></div></div>`;
  }
  if (s.sel) {
    const { d, prof, hora } = ler(s.sel);
    return `<div class="d-sel"><p><b>${hora}</b> com ${prof.nome}, aluna ${ALUNA}<span>${DIAS[d].l}</span></p><div class="d-sel-b"><button type="button" class="d-btn" data-a="slot" data-v="${s.sel}" data-k="fechar-sel">Desmarcar</button><button type="button" class="d-btn d-pri" data-a="confirmar" data-k="confirmar">Confirmar horário</button></div></div>`;
  }
  return `<div class="d-sel d-sel-vazia"><p>${s.aviso ? `${ic(s.aviso[1])}<span>${s.aviso[0]}</span>` : cel ? 'Toque num horário livre para marcar ou num aluno para remarcar.' : `${DIAS[s.dia].l}. Clique num horário livre para marcar ou num aluno para remarcar ou cancelar.`}</p></div>`;
}
const diasBtns = (s, cls) => `<div class="${cls}" role="group" aria-label="Dia">${DIAS.map((x, i) => `<button type="button" data-a="dia" data-v="${i}" data-k="dia-${i}" aria-pressed="${i === s.dia}" aria-label="${x.l}"><span>${x.c}</span><b>${x.n}</b></button>`).join('')}</div>`;
const profBtns = (s, cls) => `<div class="${cls}" role="group" aria-label="Professor">${[{ id: 'todos', nome: 'Todos' }, ...PROFS].map((p) => `<button type="button" data-a="prof" data-v="${p.id}" data-k="prof-${p.id}" aria-pressed="${p.id === s.prof}"${p.cor ? ` style="--pc:${p.cor}"` : ''}>${p.cor ? '<i></i>' : ''}${p.nome}</button>`).join('')}</div>`;

// Conversa simulada de WhatsApp na gaveta do aluno.
function conversa(s, k, o, prof, d, hora) {
  const pn = o.nome.split(' ')[0];
  const msg = o.espera
    ? `Olá, ${pn}! Abriu uma vaga: ${prof.txt} na ${diaTxt(d)}, às ${hora}. Quer ficar com ela? Responda SIM.`
    : `Olá, ${pn}! Lembrete: ${prof.txt} na ${diaTxt(d)}, às ${hora}. Confirma? Responda SIM ou NÃO.`;
  const z = s.zap[k] || (o.st === 'confirmado' ? 'sim' : o.st === 'oferta' ? 'enviado' : '');
  if (!z) return '<p class="d-zap-vazio">Lembrete ainda não enviado.</p>';
  const hEnv = s.zap[k] ? '10:14' : 'ontem, 18:00';
  return `<p class="d-bolha d-sai">${msg}<small>${hEnv}</small></p>${z === 'sim' ? `<p class="d-bolha d-chega">SIM<small>${s.zap[k] ? '10:15' : 'ontem, 18:22'}</small></p>` : '<p class="d-digita" aria-label="Aguardando resposta"><i></i><i></i><i></i></p>'}`;
}
function gavAluno(s) {
  const k = s.gav.k, o = quem(s, k);
  if (!o) return '';
  const { d, prof, hora } = ler(k);
  const corpo = `${linhaG('Aula', `${prof.aula} com ${prof.nome}`)}${o.espera ? linhaG('Origem', 'Lista de espera') : ''}${linhaG('Situação', `<span class="d-etq d-${o.st === 'confirmado' ? 'ok' : 'esp'}">${ST_A[o.st]}</span>`, 'gav-st')}
    <div class="d-g-sec">WhatsApp</div>
    <div class="d-zap" data-k="gav-zap" tabindex="-1">${conversa(s, k, o, prof, d, hora)}</div>
    ${o.st === 'aguardando' && !s.zap[k] ? `<button type="button" class="d-btn d-zap-btn" data-a="zap" data-v="${k}" data-k="zap">${ic('whats')}Enviar lembrete</button>` : ''}`;
  const pe = `<button type="button" class="d-btn" data-a="remarcar" data-v="${k}" data-k="remarcar">Remarcar</button><button type="button" class="d-btn d-perigo" data-a="cancelar" data-v="${k}" data-k="cancelar">Cancelar aula</button>`;
  return gaveta(o.nome, `${DIAS[d].l.split(',')[0]}, ${DIAS[d].n}/12, às ${hora}`, corpo, pe);
}
const fila = (s) => (s.espera.length ? `<ol class="d-espera">${s.espera.map((n) => `<li>${n}</li>`).join('')}</ol>` : '<p class="d-espera-vazia">Ninguém na fila.</p>');

function agendaPC(s) {
  const c = calcAgenda(s);
  const extra = `<div class="d-lado-tit">Professores</div>${profBtns(s, 'd-profs')}
    <div class="d-lado-tit">Resumo do dia</div>
    <div class="d-resumo"><div>${num('conf', c.conf, 'int', 'd-verde')}<span>confirmados</span></div><div>${num('agu', c.agu, 'int', 'd-ambar')}<span>aguardando</span></div><div>${num('liv', c.liv, 'int')}<span>livres</span></div></div>
    <div class="d-lado-tit">Lista de espera</div>${fila(s)}`;
  return `<div class="d-app">${lado(MA, [], '', extra)}<div class="d-corpo">
    <div class="d-barra"><strong>Agenda</strong>
      <div class="d-navdia"><button type="button" class="d-seta" data-a="dia" data-v="${s.dia - 1}" data-k="dia-ant" aria-label="Dia anterior"${s.dia === 0 ? ' disabled' : ''}>${ic('esq')}</button>${diasBtns(s, 'd-dias')}<button type="button" class="d-seta" data-a="dia" data-v="${s.dia + 1}" data-k="dia-prox" aria-label="Próximo dia"${s.dia === DIAS.length - 1 ? ' disabled' : ''}>${ic('dir')}</button></div></div>
    <div class="d-cont d-cont-agenda" data-rolar="c">
      <div class="d-grade" style="--cols:${c.profs.length}">
        <div></div>${c.profs.map((p) => `<div class="d-prof" style="--pc:${p.cor}"><b>${p.nome}</b><span>${p.aula}</span></div>`).join('')}
        ${HORAS.map((h, hi) => `<div class="d-hora">${h}</div>${c.profs.map((p) => vagaHTML(s, p, hi, false)).join('')}`).join('')}
      </div>
    </div>${selecao(s, false)}${s.gav ? gavAluno(s) : ''}</div></div>`;
}
function agendaCel(s) {
  const c = calcAgenda(s);
  return `${cabCel(MA, 'Agenda', diasBtns(s, 'd-dias-cel'))}<div class="d-rola" data-rolar="c">${profBtns(s, 'd-chips d-chips-prof')}
    ${HORAS.map((h, hi) => `<div class="d-hl"><span class="d-hl-h">${h}</span><div class="d-hl-c">${c.profs.map((p) => vagaHTML(s, p, hi, true)).join('')}</div></div>`).join('')}
    <div class="d-card"><div class="d-card-cab"><strong>Lista de espera</strong><span>${s.espera.length ? `${s.espera.length} na fila` : 'vazia'}</span></div>${fila(s)}</div>
  </div>${selecao(s, true)}${s.gav ? gavAluno(s) : ''}`;
}

const TELAS = { vendas: [vendasPC, vendasCel], estoque: [estoquePC, estoqueCel], agenda: [agendaPC, agendaCel] };

// =====================================================================
// Estilo (só da demonstração; prefixo d- e demo-)
// =====================================================================
const CSS = `
.vitrine.com-demo{padding-right:0}
.vitrine.com-demo>.vitrine-janela,.vitrine.com-demo>.vitrine-celular{display:none}
.demo{--d-txt:#1d2433;--d-mudo:#5d6678;--d-linha:#e3e6ec;--d-foco:#2b59c3}
.demo[data-sis="vendas"]{--c:#e2702a;--c-esc:#b4520f;--c-claro:rgba(226,112,42,.13);--d-topo:#17202d;--d-lado:#17202d;--d-lado-txt:#b8c0cd;--d-lado-forte:#f2f4f7;--d-lado-hover:rgba(255,255,255,.07);--d-lado-borda:#17202d;--d-ativo:#ffb27e;--d-ativo-bg:rgba(226,112,42,.2);--d-foco-lado:#fff}
.demo[data-sis="estoque"]{--c:#8a4b22;--c-esc:#6b3814;--c-claro:#f6ebe2;--d-topo:#6b3814;--d-lado:#fbf8f5;--d-lado-txt:#4a5266;--d-lado-forte:#1d2433;--d-lado-hover:#f3ece6;--d-lado-borda:#ece6e0;--d-ativo:#6b3814;--d-ativo-bg:#f3e6da;--d-foco-lado:#2b59c3}
.demo[data-sis="agenda"]{--c:#1f7a5c;--c-esc:#155a43;--c-claro:#e2f2ec;--d-topo:#1f7a5c;--d-lado:#fff;--d-lado-txt:#4a5266;--d-lado-forte:#1d2433;--d-lado-hover:#f2f5f4;--d-lado-borda:#e3e6ec;--d-ativo:#155a43;--d-ativo-bg:#e2f2ec;--d-foco-lado:#2b59c3}
.demo-palco{display:grid;grid-template-columns:minmax(0,1fr) 18rem;gap:clamp(1.5rem,3vw,3rem);align-items:end}
.demo{position:relative}
.demo-lado{display:flex;flex-direction:column}
.demo-modo{display:none}
/* selo: diz que dá para mexer, sem frase solta em cima do celular */
.demo-selo{position:absolute;z-index:2;top:0;left:0;display:inline-flex;align-items:center;gap:.6rem;margin:0;padding:.5rem 1rem .5rem .85rem;border:1px solid var(--linha);border-radius:999px;background:#fff;box-shadow:0 1px 2px rgba(18,33,61,.06);font:600 .9rem/1.2 var(--sans);color:var(--marinho)}
.demo-selo i{position:relative;flex:none;width:.6rem;height:.6rem;border-radius:50%;background:var(--verde)}
.demo-selo i::after{content:"";position:absolute;inset:0;border-radius:50%;background:var(--verde);animation:d-selo 1.8s ease-out infinite}
@keyframes d-selo{from{opacity:.6;transform:scale(1)}to{opacity:0;transform:scale(2.8)}}
.demo-selo span{padding-left:.6rem;border-left:1px solid var(--linha);font-weight:500;color:var(--texto-2)}
.demo-note .notebook-tela{position:relative;padding:1.4cqw 1.4cqw 1.8cqw}
/* cursor que clica sozinho quando a seção aparece */
.d-fantasma{position:absolute;z-index:6;top:0;left:0;width:0;height:0;pointer-events:none;opacity:0;transition:opacity .3s,transform .95s cubic-bezier(.45,.05,.25,1)}
.d-fantasma.d-vis{opacity:1}
.d-fantasma svg{position:absolute;left:-4px;top:-3px;width:26px;height:26px;filter:drop-shadow(0 2px 3px rgba(0,0,0,.35));transition:transform .15s}
.d-fantasma.d-aperta svg{transform:scale(.84)}
.d-fantasma b{position:absolute;left:-17px;top:-17px;width:34px;height:34px;border-radius:50%;border:2px solid var(--azul);opacity:0}
.d-fantasma.d-aperta b{animation:d-onda .65s ease-out}
@keyframes d-onda{from{opacity:.95;transform:scale(.3)}to{opacity:0;transform:scale(1.5)}}
.d-fantasma[data-tipo="toque"] svg{display:none}
.d-fantasma[data-tipo="toque"]::before{content:"";position:absolute;left:-17px;top:-17px;width:34px;height:34px;border-radius:50%;background:rgba(18,33,61,.26);border:2px solid rgba(255,255,255,.9);box-shadow:0 2px 6px rgba(0,0,0,.25);transition:transform .15s}
.d-fantasma[data-tipo="toque"].d-aperta::before{transform:scale(.8)}
/* pontos que pulsam nos itens clicáveis; somem no primeiro clique */
.d-dica{position:relative}
.d-dica::after{content:"";position:absolute;z-index:3;top:-4px;right:-4px;width:10px;height:10px;border-radius:50%;background:var(--verde);box-shadow:0 0 0 2px #fff;pointer-events:none;animation:d-dica 1.7s ease-out infinite}
.d-nome.d-dica::after{top:-9px;right:-11px}
@keyframes d-dica{0%{box-shadow:0 0 0 2px #fff,0 0 0 2px rgba(18,165,148,.55)}100%{box-shadow:0 0 0 2px #fff,0 0 0 13px rgba(18,165,148,0)}}
/* o aparelho que espelhou a mudança acende por um instante */
.demo-cel.d-eco,.notebook-tela.d-eco{animation:d-eco 1.1s ease-out}
@keyframes d-eco{0%{box-shadow:var(--sombra),0 0 0 0 rgba(43,89,195,.6)}35%{box-shadow:var(--sombra),0 0 0 6px rgba(43,89,195,.45)}100%{box-shadow:var(--sombra),0 0 0 18px rgba(43,89,195,0)}}
.demo-arrasta{display:none}
.demo-tela{aspect-ratio:16/10;overflow:hidden;border-radius:.4cqw;background:#f6f7f9}
.demo-cel{position:relative;width:100%;aspect-ratio:9/18.6;display:flex;flex-direction:column;border:10px solid var(--moldura);border-radius:2.6rem;background:var(--moldura);box-shadow:var(--sombra);overflow:hidden}
.demo-cel::before{content:"";position:absolute;z-index:3;top:7px;left:50%;width:30%;height:20px;transform:translateX(-50%);border-radius:12px;background:var(--moldura)}
.d-status{flex:none;height:36px;display:flex;align-items:center;justify-content:space-between;padding:4px 20px 0 24px;background:var(--d-topo);color:#fff;font:600 13px/1 var(--sans);border-radius:1.9rem 1.9rem 0 0;transition:background .3s}
.d-sinais{display:flex;align-items:flex-end;gap:2px;height:11px}
.d-sinais i{width:3px;background:currentColor;border-radius:1px}
.d-sinais i:nth-child(1){height:4px}.d-sinais i:nth-child(2){height:6px}.d-sinais i:nth-child(3){height:8px}.d-sinais i:nth-child(4){height:11px}
.d-bat{width:22px;height:11px;margin-left:5px;border:1.5px solid currentColor;border-radius:3px;position:relative}
.d-bat::after{content:"";position:absolute;inset:1.5px 6px 1.5px 1.5px;background:currentColor;border-radius:1px}
.demo-cel-tela{position:relative;flex:1;min-height:0;display:flex;flex-direction:column;background:#f3f4f7;border-radius:0 0 1.9rem 1.9rem;overflow:hidden}
.demo-tela,.demo-cel-tela{color:var(--d-txt);font:13px/1.4 var(--sans);text-align:left;font-feature-settings:"tnum" 1}
.demo-tela:focus,.demo-cel-tela:focus{outline:none}
.demo button,.demo select,.demo input{font-family:var(--sans);color:inherit}
.demo [data-tela] button{cursor:pointer}
.demo [data-tela] :focus-visible{outline:2px solid var(--d-foco);outline-offset:1px}
.d-ic{width:16px;height:16px;flex:none;fill:none;stroke:currentColor;stroke-width:1.8;stroke-linecap:round;stroke-linejoin:round}
.d-sr{position:absolute;width:1px;height:1px;overflow:hidden;clip:rect(0 0 0 0);white-space:nowrap}
.d-mudo{color:var(--d-mudo)}
.d-entra>*{animation:d-entra .28s ease-out}
@keyframes d-entra{from{opacity:0;transform:translateY(6px)}}
.d-pisca{animation:d-pisca 1.2s ease-out}
@keyframes d-pisca{0%{box-shadow:0 0 0 0 rgba(43,89,195,.6)}30%{box-shadow:0 0 0 4px rgba(43,89,195,.5)}100%{box-shadow:0 0 0 12px rgba(43,89,195,0)}}

/* computador */
.d-app{display:grid;grid-template-columns:160px minmax(0,1fr);height:100%;background:#f6f7f9}
.d-lado{display:flex;flex-direction:column;gap:2px;min-height:0;overflow:auto;padding:14px 10px;background:var(--d-lado);color:var(--d-lado-txt);border-right:1px solid var(--d-lado-borda);transition:background .3s}
.d-lado :focus-visible{outline-color:var(--d-foco-lado)}
.d-marca{display:flex;align-items:center;gap:9px;padding:2px 6px 14px;font:700 14px/1.15 var(--titulo);color:var(--d-lado-forte)}
.d-marca i,.d-logo{display:grid;place-items:center;flex:none;width:28px;height:28px;border-radius:7px;background:var(--c);color:#fff;font:800 13px var(--titulo);font-style:normal}
.demo[data-sis="vendas"] .d-marca i,.demo[data-sis="vendas"] .d-logo{background:var(--c-esc)}
.demo[data-sis="estoque"] .d-marca i{border-radius:50%}
.d-marca small,.d-pe small{display:block;font:500 13px/1.2 var(--sans);color:var(--d-lado-txt);opacity:.85}
.d-menu{display:flex;align-items:center;gap:9px;width:100%;padding:7px 9px;border:0;border-radius:7px;background:transparent;font:500 13px/1.2 var(--sans);color:var(--d-lado-txt);text-align:left;transition:background .15s,color .15s}
.d-menu:hover{background:var(--d-lado-hover)}
.d-menu[aria-current="page"]{background:var(--d-ativo-bg);color:var(--d-ativo);font-weight:600}
.d-menu b,.d-nav b{margin-left:auto;min-width:20px;padding:0 6px;border-radius:10px;background:rgba(127,137,155,.2);font:600 13px/20px var(--sans);text-align:center}
.d-menu b.d-vermelho,.d-nav b.d-vermelho{background:#fde6e4;color:#b4261a}
.d-pe{margin-top:auto;display:flex;align-items:center;gap:9px;padding:10px 4px 0;border-top:1px solid rgba(127,137,155,.22);font:600 13px/1.25 var(--sans);color:var(--d-lado-forte)}
.d-av{display:grid;place-items:center;flex:none;width:30px;height:30px;border-radius:50%;background:var(--c-esc);color:#fff;font:600 13px var(--sans)}
.d-lado-tit{margin:12px 8px 4px;font:600 13px var(--sans);color:var(--d-mudo)}
.d-corpo{position:relative;display:flex;flex-direction:column;min-width:0;min-height:0;container:corpo/inline-size}
.d-barra{display:flex;align-items:center;gap:12px;flex:none;height:52px;padding:0 16px;background:#fff;border-bottom:1px solid var(--d-linha)}
.d-barra strong{font:700 16px var(--titulo);letter-spacing:-.01em;white-space:nowrap}
.d-cont{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:10px;padding:12px 16px;scrollbar-width:thin}
.d-cont>*{flex-shrink:0}
.d-caixa{background:#fff;border:1px solid var(--d-linha);border-radius:10px;min-width:0}
.d-caixa-cab,.d-card-cab{display:flex;align-items:baseline;justify-content:space-between;gap:8px;padding:10px 12px 4px}
.d-caixa-cab strong,.d-card-cab strong{font:700 14px var(--titulo)}
.d-caixa-cab span,.d-card-cab span{color:var(--d-mudo);font-size:13px}
.d-seg{display:inline-flex;gap:2px;padding:3px;border-radius:8px;background:#eef0f4}
.d-seg button{padding:4px 12px;border:0;border-radius:6px;background:transparent;font:500 13px var(--sans);color:#4a5266;transition:background .15s}
.d-seg button[aria-pressed="true"]{background:#fff;color:var(--d-txt);font-weight:600;box-shadow:0 1px 2px rgba(20,30,50,.14)}
.d-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:10px}
.d-kpi{padding:9px 12px}
.d-kpi>span:first-child,.d-kpi small{display:block;font-size:13px;color:var(--d-mudo)}
.d-kpi b{display:block;margin:1px 0;font:700 19px/1.25 var(--titulo);letter-spacing:-.01em;white-space:nowrap}
.d-meta{display:block;height:6px;margin:5px 0 4px;border-radius:3px;background:#eef0f4;overflow:hidden}
.d-meta i{display:block;width:var(--h);height:100%;border-radius:3px;background:var(--c);transition:width .55s cubic-bezier(.2,.7,.2,1)}
.d-linha{display:grid;grid-template-columns:1.2fr 1fr 1fr;gap:10px}
.d-barras{display:flex;align-items:stretch;gap:6px;height:178px;padding:4px 12px 10px}
.d-col{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:3px;padding:2px 0 0;border:0;border-radius:6px;background:none;font:inherit;color:inherit;transition:background .15s}
.d-col:hover{background:#f3f4f7}
.d-trilho{flex:1;width:100%;display:flex;align-items:flex-end;justify-content:center}
.d-trilho i{display:block;width:100%;max-width:32px;height:var(--h);border-radius:4px 4px 2px 2px;background:var(--c);transition:height .55s cubic-bezier(.2,.7,.2,1),opacity .2s}
.d-tem-sel .d-col[aria-pressed="false"] .d-trilho i{opacity:.38}
.d-col[aria-pressed="true"] .d-rot{color:var(--d-txt);font-weight:700}
.d-det{display:flex;flex-direction:column;gap:2px;margin:0 12px 12px;padding:8px 10px;border-radius:8px;background:var(--c-claro);font-size:13px;line-height:1.35;color:#384152}
.d-det-cab{display:flex;flex-wrap:wrap;justify-content:space-between;gap:0 8px;color:var(--d-txt)}
.d-det b{font-weight:700;color:var(--d-txt)}
.d-det-l{display:flex;flex-wrap:wrap;gap:1px 12px}
.d-det-l span{white-space:nowrap}
.d-card .d-det{margin:6px 0 0}
.d-val{font-weight:600;font-size:13px;white-space:nowrap}
.d-rot{font-size:13px;color:var(--d-mudo);white-space:nowrap}
.d-lista{display:flex;flex-direction:column;gap:2px;padding:2px 6px 8px}
.d-rank{display:grid;grid-template-columns:minmax(0,1fr) auto;gap:3px 8px;width:100%;padding:6px 7px;border:0;border-radius:7px;background:transparent;font:500 13px/1.25 var(--sans);text-align:left;transition:background .15s}
.d-rank>span:first-child{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.d-rank:hover{background:#f3f4f7}
.d-rank[aria-pressed="true"]{background:var(--c-claro);box-shadow:inset 3px 0 0 var(--c);font-weight:600}
.d-v{font-weight:600}
.d-trilho-h{display:block;grid-column:1/-1;height:5px;border-radius:3px;background:#eef0f4;overflow:hidden}
.d-trilho-h i{display:block;width:var(--h);height:100%;border-radius:3px;background:#3a4a63;transition:width .55s cubic-bezier(.2,.7,.2,1)}
.d-rank[aria-pressed="true"] i{background:var(--c)}
.d-filtros{display:flex;flex-wrap:wrap;align-items:center;gap:6px;font-size:13px;color:var(--d-mudo)}
.d-chip{display:inline-flex;align-items:center;gap:5px;padding:3px 8px 3px 10px;border:1px solid var(--c);border-radius:20px;background:var(--c-claro);font:600 13px var(--sans);color:var(--d-txt)}
.d-chip .d-ic{width:14px;height:14px}
.d-tabela{overflow-x:auto;scrollbar-width:thin}
.d-estreito{display:none}
.d-estreito .d-link{font-weight:500}
.d-tab{width:100%;border-collapse:collapse;font-size:13px}
.d-tab th{padding:8px 10px;border-bottom:1px solid #eceef2;background:#fafbfc;font-weight:600;color:var(--d-mudo);text-align:left;white-space:nowrap}
.d-tab td{padding:7px 10px;border-bottom:1px solid #f0f1f4;vertical-align:middle}
.d-tab tr:last-child td{border-bottom:0}
.d-tab th:first-child,.d-tab td:first-child{padding-left:14px}
.d-num{text-align:right!important;white-space:nowrap}
.d-forte{font-weight:600}
.d-sub{display:block;font-size:13px;color:var(--d-mudo)}
.d-link{padding:0;border:0;background:none;font:500 13px var(--sans);color:#2552b0;text-decoration:underline;text-underline-offset:2px;text-decoration-color:rgba(37,82,176,.35)}
.d-link[aria-pressed="true"]{font-weight:700;text-decoration-color:currentColor}
.d-etq{display:inline-flex;align-items:center;gap:4px;padding:2px 9px;border-radius:20px;font-size:13px;font-weight:600;white-space:nowrap}
.d-etq .d-ic{width:14px;height:14px}
.d-ok{background:#e3f4ea;color:#1a6e3f}.d-esp{background:#fdf1dc;color:#7f4c00}.d-info{background:#e6eefc;color:#2552b0}.d-neutro{background:#eef0f4;color:#4a5266}.d-ruim{background:#fde6e4;color:#b4261a}
.d-st{appearance:none;-webkit-appearance:none;padding:3px 26px 3px 10px;border:1px solid transparent;border-radius:20px;font:600 13px var(--sans);background-repeat:no-repeat;background-position:right 9px center;background-size:10px;background-image:url("data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 10 6'%3E%3Cpath d='M1 1l4 4 4-4' fill='none' stroke='%23384152' stroke-width='1.6'/%3E%3C/svg%3E");cursor:pointer}
.d-st:hover{border-color:rgba(29,36,51,.25)}
.d-btn{display:inline-flex;align-items:center;justify-content:center;gap:6px;min-height:32px;padding:0 12px;border:1px solid #d6dae2;border-radius:8px;background:#fff;font:600 13px var(--sans);color:var(--d-txt);white-space:nowrap;transition:background .15s,border-color .15s}
.d-btn:hover{border-color:#aab1bf}
.d-btn.d-pri{border-color:var(--c-esc);background:var(--c-esc);color:#fff}
.d-btn.d-pri:hover{background:var(--c);border-color:var(--c)}
.demo[data-sis="vendas"] .d-btn.d-pri:hover{background:#9a4409}
.d-btn.d-perigo{border-color:#e7b4ae;color:#a3241a}
.d-busca{display:flex;align-items:center;gap:7px;width:250px;height:34px;margin-left:auto;padding:0 10px;border:1px solid #dfe3ea;border-radius:8px;background:#fafbfc;color:var(--d-mudo)}
.d-busca input,.d-busca-cel input{flex:1;min-width:0;border:0;background:transparent;font:13px var(--sans);color:var(--d-txt);outline:none}
.d-busca input::placeholder,.d-busca-cel input::placeholder{color:#6b7385}
.d-busca:focus-within,.d-busca-cel:focus-within{outline:2px solid var(--d-foco);outline-offset:1px}
.d-est{display:grid;grid-template-columns:minmax(0,1fr) 200px;gap:10px;align-items:start}
.d-abas-st{display:flex;gap:12px;padding:0 14px;border-bottom:1px solid #eceef2;overflow-x:auto;scrollbar-width:none}
.d-abas-st::-webkit-scrollbar{display:none}
.d-faixa{position:relative}
.d-faixa::before,.d-faixa::after{content:"";position:absolute;z-index:1;top:0;bottom:1px;width:34px;pointer-events:none;opacity:0;transition:opacity .2s}
.d-faixa::before{left:0;background:linear-gradient(90deg,#fff 30%,rgba(255,255,255,0))}
.d-faixa::after{right:0;background:linear-gradient(270deg,#fff 30%,rgba(255,255,255,0))}
.d-faixa.d-mais-esq::before,.d-faixa.d-mais-dir::after{opacity:1}
.d-mais{position:absolute;z-index:2;top:50%;right:4px;display:none;place-items:center;width:24px;height:24px;margin-top:-12px;padding:0;border:1px solid #dfe3ea;border-radius:50%;background:#fff;color:#4a5266;box-shadow:0 1px 3px rgba(20,30,50,.12)}
.d-mais .d-ic{width:14px;height:14px}
.d-faixa.d-mais-dir .d-mais{display:grid}
.d-abas-st button{display:inline-flex;align-items:center;gap:5px;padding:10px 0 8px;border:0;border-bottom:2px solid transparent;background:none;font:500 13px var(--sans);color:#4a5266;white-space:nowrap}
.d-abas-st button[aria-pressed="true"]{border-color:var(--c);color:var(--d-txt);font-weight:600}
.d-abas-st b,.d-chips b{padding:0 6px;border-radius:10px;background:#eef0f4;font:600 13px/19px var(--sans)}
.d-abas-st button[aria-pressed="true"] b,.d-chips button[aria-pressed="true"] b{background:var(--c-esc);color:#fff}
.d-baixos{padding:0 12px 8px}
.d-baixo{display:flex;flex-direction:column;align-items:flex-start;gap:4px;padding:8px 0}
.d-baixo+.d-baixo{border-top:1px solid #f0f1f4}
.d-baixo .d-trilho-h{width:100%}
.d-baixo .d-etq,.d-etq-longa{white-space:normal;border-radius:8px;align-items:flex-start}
.demo[data-sis="agenda"] .d-pe{display:none}
.d-corta{display:block;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.d-tab-ped td:nth-child(2){max-width:0;width:100%}
.d-cid{display:flex;flex-wrap:wrap;gap:0 8px;min-width:0}
.d-cid>span{min-width:0;max-width:100%;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.d-cid>span:last-child{font-weight:600;color:#384152}
.d-caixa-cab .d-link{font-size:13px}
.d-nivel i{background:#2c9a5b}
.d-nivel.d-falta i{background:#d6432f}
.d-qtd{display:block;font-weight:600;margin-bottom:3px}
.d-tab .d-nivel{max-width:140px}
.d-linha-falta td{background:#fff6f5}
.d-vazio{margin:0;padding:14px;color:var(--d-mudo);font-size:13px}
.d-navdia{display:flex;align-items:center;gap:6px;margin-left:auto}
.d-seta{display:grid;place-items:center;width:30px;height:30px;border:1px solid #dfe3ea;border-radius:7px;background:#fff}
.d-seta:disabled{opacity:.4;cursor:default}
.d-dias{display:flex;gap:4px}
.d-dias button{display:flex;align-items:baseline;gap:4px;padding:4px 9px;border:1px solid transparent;border-radius:7px;background:transparent;font:500 13px var(--sans);color:#4a5266;transition:background .15s}
.d-dias button b{font-weight:700;color:var(--d-txt)}
.d-dias button:hover{background:#f2f4f7}
.d-dias button[aria-pressed="true"]{background:var(--c-esc);color:#fff}
.d-dias button[aria-pressed="true"] b{color:#fff}
.d-profs{display:flex;flex-direction:column;gap:2px}
.d-profs button,.d-chips-prof button{display:flex;align-items:center;gap:8px;padding:6px 9px;border:0;border-radius:7px;background:transparent;font:500 13px var(--sans);color:var(--d-lado-txt);text-align:left}
.d-profs button i,.d-chips-prof button i{width:9px;height:9px;border-radius:50%;background:var(--pc);flex:none}
.d-profs button:hover{background:var(--d-lado-hover)}
.d-profs button[aria-pressed="true"]{background:var(--d-ativo-bg);color:var(--d-ativo);font-weight:600}
.d-resumo{display:grid;gap:6px;padding:2px 8px}
.d-resumo div{display:flex;align-items:baseline;gap:7px;font-size:13px;color:var(--d-mudo)}
.d-resumo b{font:700 18px var(--titulo);color:var(--d-txt);min-width:22px}
.d-resumo b.d-verde{color:#1a6e3f}.d-resumo b.d-ambar{color:#8a5200}
.d-cont-agenda{padding:10px 14px}
.d-grade{display:grid;grid-template-columns:48px repeat(var(--cols),minmax(0,1fr));gap:4px}
.d-prof{padding:2px 8px 6px;border-top:3px solid var(--pc);font-size:13px;line-height:1.25}
.d-prof b{display:block}
.d-prof span{color:var(--d-mudo)}
.d-hora{padding-top:6px;font-size:13px;color:var(--d-mudo);text-align:right;padding-right:4px}
.d-vaga{display:flex;flex-direction:column;justify-content:center;min-height:44px;padding:4px 9px;border:0;border-left:3px solid var(--pc);border-radius:6px;background:#f4f6f9;background:color-mix(in srgb,var(--pc) 10%,#fff);font:500 13px/1.25 var(--sans);text-align:left;min-width:0}
.d-vaga b{font-weight:600;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.d-vaga span{font-size:13px;color:var(--d-mudo);overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.d-vaga .d-st-confirmado::before,.d-vaga .d-st-aguardando::before{content:"";display:inline-block;width:7px;height:7px;margin-right:5px;border-radius:50%;background:#22a05a;vertical-align:1px}
.d-vaga .d-st-aguardando::before{background:#e0a100}
.d-livre{border:1.5px dashed #c5cbd6;border-left:3px solid #c5cbd6;background:#fff;color:#4a5266;transition:border-color .15s,background .15s}
.d-livre:hover{border-color:var(--c);background:var(--c-claro)}
.d-marcada,.d-marcada:hover{border:1.5px solid var(--c-esc);border-left:3px solid var(--c-esc);background:var(--c-claro);color:var(--d-txt)}
.d-marcada b{color:var(--c-esc)}
.d-nova{border-left-color:var(--c-esc);background:var(--c-claro);box-shadow:inset 0 0 0 1px rgba(31,122,92,.25)}
.d-sel{flex:none;display:flex;align-items:center;justify-content:space-between;gap:10px;min-height:52px;padding:8px 14px;border-top:1px solid var(--d-linha);background:#fff}
.d-sel p{margin:0;font-size:13px;line-height:1.35}
.d-sel p span{display:block;color:var(--d-mudo)}
.d-sel-vazia p{display:flex;align-items:center;gap:7px;color:#384152}
.d-sel-vazia .d-ic{color:#1a8a4a}
.d-sel-b{display:flex;gap:6px;flex:none}

/* celular */
.d-cab{flex:none;padding:6px 14px 12px;background:var(--d-topo);color:#fff;transition:background .3s}
.d-cab-tit{display:flex;align-items:center;gap:9px}
.d-cab small{display:block;font:500 13px/1.2 var(--sans);color:rgba(255,255,255,.8)}
.d-cab strong{display:block;font:700 18px/1.2 var(--titulo)}
.d-cab .d-logo{width:32px;height:32px;border-radius:9px;background:rgba(255,255,255,.16)}
.demo[data-sis="vendas"] .d-cab .d-logo{background:var(--c-esc)}
.d-seg-cel{display:flex;gap:2px;margin-top:10px;padding:3px;border-radius:9px;background:rgba(255,255,255,.13)}
.d-seg-cel button{flex:1;padding:6px 0;border:0;border-radius:7px;background:transparent;font:600 14px var(--sans);color:#fff}
.d-seg-cel button[aria-pressed="true"]{background:#fff;color:var(--d-topo)}
.d-cab :focus-visible{outline-color:#fff}
.d-busca-cel{display:flex;align-items:center;gap:8px;height:40px;margin-top:10px;padding:0 11px;border-radius:9px;background:#fff;color:#6b7385}
.d-busca-cel input{font-size:16px}
.d-dias-cel{display:flex;gap:4px;margin-top:10px}
.d-dias-cel button{flex:1;display:flex;flex-direction:column;align-items:center;padding:5px 0;border:0;border-radius:8px;background:rgba(255,255,255,.12);font:500 13px/1.2 var(--sans);color:rgba(255,255,255,.9)}
.d-dias-cel button b{font:700 16px/1.2 var(--titulo);color:#fff}
.d-dias-cel button[aria-pressed="true"]{background:#fff;color:var(--d-topo)}
.d-dias-cel button[aria-pressed="true"] b{color:var(--d-topo)}
.d-rola{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:9px;padding:11px;scrollbar-width:none;overscroll-behavior:contain}
.d-rola::-webkit-scrollbar{display:none}
.d-card{flex:none;padding:11px 12px;border-radius:12px;background:#fff;box-shadow:0 1px 2px rgba(20,30,50,.07)}
.d-card .d-card-cab{padding:0 0 4px}
.d-card .d-lista{padding:2px 0 0;margin:0 -5px}
.d-card .d-barras{height:150px;padding:6px 0 0}
.d-rotulo{display:block;font-size:13px;color:var(--d-mudo)}
.d-rotulo b{color:var(--d-txt)}
.d-grande{display:block;margin:1px 0 2px;font:800 27px/1.2 var(--titulo);letter-spacing:-.015em}
.d-mini{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin-top:10px}
.d-mini div{padding:7px 9px;border-radius:8px;background:#f5f6f8;font-size:13px;color:var(--d-mudo)}
.d-mini b{display:block;font:700 16px var(--titulo);color:var(--d-txt)}
.d-rola .d-rank{font-size:14px}
.d-item-cel{display:flex;flex-direction:column;gap:6px;font-size:14px}
.d-linha-cel{display:flex;align-items:center;justify-content:space-between;gap:8px;min-width:0}
.d-linha-cel b{font-weight:600}
.d-linha-cel>b:last-child:not(:first-child){white-space:nowrap}
.d-linha-cel>span.d-mudo{min-width:0}
.d-item-cel .d-st{font-size:16px;padding:4px 30px 4px 12px}
.d-item-cel .d-link{font-size:14px}
.d-card-falta{box-shadow:inset 3px 0 0 #d6432f,0 1px 2px rgba(20,30,50,.07)}
.d-alerta{flex:none;display:flex;align-items:center;gap:10px;width:100%;padding:10px 12px;border:1px solid #f3c7c1;border-radius:12px;background:#fff4f3;font:500 13px/1.3 var(--sans);color:#7a1d15;text-align:left}
.d-alerta b{display:block;font-size:14px;color:#a3241a}
.d-alerta .d-ic{width:20px;height:20px}
.d-alerta span{flex:1}
.d-chips{flex:none;display:flex;gap:6px;overflow-x:auto;scrollbar-width:none;margin:0 -11px;padding:0 11px}
.d-chips::-webkit-scrollbar{display:none}
.d-chips button{flex:none;display:inline-flex;align-items:center;gap:6px;padding:6px 11px;border:1px solid #dfe3ea;border-radius:20px;background:#fff;font:600 13px var(--sans);color:#384152;white-space:nowrap}
.d-chips button[aria-pressed="true"]{border-color:var(--c-esc);background:var(--c-claro);color:var(--d-txt)}
.d-chips-prof button{border:1px solid #dfe3ea;border-radius:20px;background:#fff;color:#384152}
.d-chips-prof button[aria-pressed="true"]{border-color:var(--c-esc);background:var(--c-claro);font-weight:600}
.d-hl{display:grid;grid-template-columns:44px minmax(0,1fr);gap:6px}
.d-hl-h{padding-top:9px;font-size:13px;font-weight:600;color:var(--d-mudo)}
.d-hl-c{display:flex;flex-direction:column;gap:5px}
.d-hl .d-vaga{min-height:50px;font-size:14px}
.d-quem{font-size:13px!important}
.d-nav{flex:none;display:flex;padding:6px 4px 10px;border-top:1px solid #e6e8ee;background:#fff}
.d-nav button{flex:1;position:relative;display:flex;flex-direction:column;align-items:center;gap:2px;padding:4px 0;border:0;background:transparent;font:600 13px var(--sans);color:#6b7385}
.d-nav button .d-ic{width:22px;height:22px}
.d-nav button[aria-current="page"]{color:var(--c-esc)}
.d-nav b{position:absolute;top:0;left:calc(50% + 6px);margin:0}
.demo-cel-tela .d-sel{padding:10px 12px;flex-wrap:wrap}
.demo-cel-tela .d-sel p{font-size:14px;flex:1 1 100%}
.demo-cel-tela .d-sel-b{flex:1 1 100%}
.demo-cel-tela .d-sel-b .d-btn{flex:1;min-height:40px;font-size:14px}

/* itens que abrem detalhe */
.d-nome{padding:0;border:0;background:none;font:600 13px/1.3 var(--sans);color:var(--d-txt);text-align:left;text-decoration:underline;text-decoration-color:rgba(29,36,51,.28);text-underline-offset:3px;transition:color .15s}
.d-nome:hover{color:var(--c-esc);text-decoration-color:currentColor}
.d-abrir{display:flex;align-items:center;justify-content:space-between;gap:8px;width:100%;min-width:0;padding:0;border:0;background:none;font:inherit;color:inherit;text-align:left}
.d-abrir b{min-width:0;font-weight:600}
.d-abrir .d-ic{color:#8a93a3}
.d-lista-cel{display:flex;flex-direction:column}
.d-item-mini{display:flex;flex-direction:column;gap:4px;padding:8px 0;font-size:14px}
.d-item-mini+.d-item-mini{border-top:1px solid #f0f1f4}
.d-item-mini:last-child{padding-bottom:0}
.d-baixo-pe{padding:0 12px 12px}
.d-baixo-pe .d-btn{width:100%}
.d-aviso{flex:none;display:flex;flex-wrap:wrap;align-items:center;gap:8px 10px;padding:8px 10px 8px 12px;border:1px solid #f3c7c1;border-radius:10px;background:#fff6f5;font-size:13px;color:#7a1d15}
.d-aviso .d-ic{color:#b4261a}
.d-aviso span{flex:1 1 140px}
.d-aviso-cel{display:flex;flex-direction:column;gap:9px;border:1px solid #f3c7c1;background:#fff6f5;box-shadow:none}
.d-aviso-cel p{display:flex;align-items:center;gap:8px;margin:0;font-size:14px;color:#a3241a}
.d-aviso-cel .d-btn{min-height:40px;font-size:14px}
.d-tab-mov td:first-child{white-space:nowrap;color:var(--d-mudo)}
.d-espera{margin:0;padding:0 8px 0 26px;font-size:13px;line-height:1.75;color:var(--d-lado-forte)}
.d-espera-vazia{margin:0;padding:0 8px;font-size:13px;color:var(--d-mudo)}
.d-card .d-espera{padding-left:20px;font-size:14px;color:var(--d-txt)}
.d-card .d-espera-vazia{padding:0;font-size:14px}
.d-vaga .d-st-oferta::before{content:"";display:inline-block;width:7px;height:7px;margin-right:5px;border-radius:50%;background:#e0a100;vertical-align:1px}
.d-alvo{border-color:var(--c);background:var(--c-claro);animation:d-alvo 1.6s ease-in-out infinite}
.d-alvo b{color:var(--c-esc)}
@keyframes d-alvo{50%{box-shadow:0 0 0 3px rgba(31,122,92,.18)}}
.d-sel-rem{background:var(--c-claro)}
.d-sel-vazia p span{min-width:0}

/* gaveta de detalhe: lateral no computador, de baixo para cima no celular */
.d-gav-fundo{position:absolute;z-index:4;inset:52px 0 0;background:rgba(18,26,40,.26)}
.d-gav{position:absolute;z-index:5;top:52px;right:0;bottom:0;width:min(310px,100%);display:flex;flex-direction:column;background:#fff;border-left:1px solid var(--d-linha);box-shadow:-10px 0 28px rgba(20,30,50,.16)}
.d-gav-entra .d-gav{animation:d-gav .3s cubic-bezier(.2,.7,.2,1)}
.d-gav-entra .d-gav-fundo{animation:d-some .3s ease-out reverse}
@keyframes d-gav{from{transform:translateX(28px);opacity:0}}
@keyframes d-some{to{opacity:0}}
.d-gav-cab{flex:none;display:flex;align-items:flex-start;justify-content:space-between;gap:10px;padding:12px 14px 10px;border-bottom:1px solid #eceef2}
.d-gav-cab strong{display:block;font:700 15px/1.25 var(--titulo)}
.d-gav-cab span{display:block;margin-top:2px;font-size:13px;color:var(--d-mudo)}
.d-x{display:grid;place-items:center;flex:none;width:30px;height:30px;padding:0;border:0;border-radius:8px;background:#f1f3f6;color:#384152}
.d-x:hover{background:#e6e9ee}
.d-gav-corpo{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:8px;padding:12px 14px 14px;scrollbar-width:thin}
.d-gav-pe{flex:none;display:flex;gap:8px;padding:10px 14px;border-top:1px solid #eceef2}
.d-gav-pe .d-btn{flex:1}
.d-gav-pe .d-fim{flex:1;justify-content:center;padding:7px 10px}
.d-g-linha{display:flex;align-items:center;justify-content:space-between;gap:10px;font-size:13px}
.d-g-linha>span:first-child{color:var(--d-mudo)}
.d-g-linha>b{font-weight:600;text-align:right}
.d-g-sec{margin-top:6px;font:700 13px var(--titulo);color:var(--d-txt)}
.d-g-nota{margin:0;font-size:13px;color:var(--d-mudo)}
.d-itens{list-style:none;margin:0;padding:0}
.d-itens li{display:flex;align-items:baseline;justify-content:space-between;gap:10px;padding:6px 0;border-bottom:1px solid #f0f1f4;font-size:13px}
.d-itens li>b{white-space:nowrap}
.d-itens small{display:block;color:var(--d-mudo);font-size:13px}
.d-itens .d-total{border-bottom:0;font-weight:700}
.d-passos{list-style:none;margin:0;padding:0;display:flex;flex-direction:column}
.d-passos li{position:relative;display:flex;align-items:center;gap:9px;padding:4px 0;font-size:13px;color:var(--d-mudo)}
.d-passos li>i,.d-passos li>.d-ic{display:grid;place-items:center;flex:none;width:16px;height:16px;border-radius:50%;border:2px solid #cfd4dd;background:#fff}
.d-passos li+li::before{content:"";position:absolute;left:7px;top:-6px;width:2px;height:12px;background:#dfe3ea}
.d-passos .d-feito{color:var(--d-txt)}
.d-passos .d-feito>.d-ic{padding:1px;border:0;background:#2c9a5b;stroke:#fff;stroke-width:3}
.d-passos .d-agora{color:var(--d-txt);font-weight:700}
.d-passos .d-agora>i{border-color:var(--c-esc);box-shadow:inset 0 0 0 3px #fff;background:var(--c-esc)}
.d-g-qtd{display:flex;align-items:center;gap:10px}
.d-g-qtd b{font:800 28px/1 var(--titulo);letter-spacing:-.01em}
.d-g-qtd span{font-size:13px;line-height:1.3;color:var(--d-mudo)}
.d-g-dl{display:grid;grid-template-columns:1fr 1fr;gap:8px;margin:2px 0 0}
.d-g-dl div{padding:7px 9px;border-radius:8px;background:#f6f7f9}
.d-g-dl .d-g-dl-todo{grid-column:1/-1}
.d-g-dl dt{font-size:13px;color:var(--d-mudo)}
.d-g-dl dd{margin:0;font-weight:600;font-size:13px}
.d-passo{display:flex;align-items:center;gap:8px}
.d-passo output{flex:1;padding:5px 0;border:1px solid #dfe3ea;border-radius:8px;font-weight:700;font-size:14px;text-align:center}
.d-g-acoes{display:flex;gap:8px}
.d-g-acoes .d-btn{flex:1}
.d-btn:disabled{opacity:.45;cursor:default}
.d-hist{list-style:none;margin:0;padding:0;display:flex;flex-direction:column;gap:6px}
.d-hist li{display:grid;grid-template-columns:auto 1fr;align-items:center;gap:3px 8px;padding:7px 9px;border-radius:8px;background:#f6f7f9}
.d-hist li>b{text-align:right}
.d-hist small{grid-column:1/-1;font-size:13px;color:var(--d-mudo)}
.d-vazio-g{padding:0}
.d-g-ok{display:flex;gap:9px;margin:0;padding:10px;border-radius:9px;background:#e3f4ea;font-size:13px;color:#1f4f33}
.d-g-ok .d-ic{width:20px;height:20px;color:#1a6e3f}
.d-g-ok b{display:block;font-size:14px;color:#14532d}
.d-zap:focus,.d-g-ok:focus{outline:none}
.d-zap:focus-visible,.d-g-ok:focus-visible{outline:2px solid var(--d-foco);outline-offset:2px}
.d-zap{display:flex;flex-direction:column;gap:6px;padding:10px;border-radius:10px;background:#edf1ec}
.d-bolha{max-width:90%;margin:0;padding:7px 10px;border-radius:10px;font-size:13px;line-height:1.35;box-shadow:0 1px 1px rgba(0,0,0,.08)}
.d-bolha small{display:block;margin-top:2px;font-size:13px;color:#667085;text-align:right}
.d-sai{align-self:flex-end;background:#d9f4d4;border-bottom-right-radius:3px}
.d-chega{align-self:flex-start;background:#fff;border-bottom-left-radius:3px;font-weight:600}
.d-digita{align-self:flex-start;display:flex;gap:4px;margin:0;padding:11px 12px;border-radius:10px;background:#fff}
.d-digita i{width:6px;height:6px;border-radius:50%;background:#98a1b0;animation:d-digita 1s infinite}
.d-digita i:nth-child(2){animation-delay:.15s}.d-digita i:nth-child(3){animation-delay:.3s}
@keyframes d-digita{0%,60%,100%{opacity:.3}30%{opacity:1}}
.d-zap-vazio{margin:0;font-size:13px;color:var(--d-mudo)}
.d-zap-btn .d-ic{color:#1a8a4a}
.demo-cel-tela .d-gav-fundo{inset:0}
.demo-cel-tela .d-gav{top:auto;left:0;width:auto;max-height:84%;border-left:0;border-radius:18px 18px 0 0;box-shadow:0 -10px 28px rgba(20,30,50,.2)}
.demo-cel-tela .d-gav::before{content:"";flex:none;width:38px;height:4px;margin:8px auto 0;border-radius:2px;background:#d5d9e0}
.demo-cel-tela.d-gav-entra .d-gav{animation-name:d-gav-cel}
@keyframes d-gav-cel{from{transform:translateY(48px);opacity:0}}
.demo-cel-tela .d-gav-cab{padding:8px 14px 10px}
.demo-cel-tela .d-gav-cab strong{font-size:17px}
.demo-cel-tela .d-gav-corpo,.demo-cel-tela .d-g-linha,.demo-cel-tela .d-itens li,.demo-cel-tela .d-passos li,.demo-cel-tela .d-bolha,.demo-cel-tela .d-g-dl dd{font-size:14px}
.demo-cel-tela .d-gav-pe{padding:10px 12px 14px}
.demo-cel-tela .d-gav-pe .d-btn,.demo-cel-tela .d-g-acoes .d-btn,.demo-cel-tela .d-zap-btn{min-height:42px;font-size:14px}
.demo-cel-tela .d-x{width:34px;height:34px}

/* tela do computador estreita (tablet, notebook pequeno): caixas em 2 colunas para nada cortar */
@container corpo (max-width:600px){
  .d-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}
  .d-linha{grid-template-columns:repeat(2,minmax(0,1fr))}
  .d-linha>.d-caixa:first-child{grid-column:1/-1}
  .d-linha .d-barras{height:136px}
  .d-est{grid-template-columns:minmax(0,1fr)}
  .d-baixos{display:grid;grid-template-columns:repeat(auto-fill,minmax(170px,1fr));column-gap:16px}
  .d-baixo+.d-baixo{border-top:0}
  .d-busca{width:auto;flex:1 1 150px;max-width:250px}
  .d-vaga span{white-space:normal}
}
/* agenda bem estreita: os dias mostram só o número (o nome do dia fica no rótulo do botão) */
@container corpo (max-width:450px){
  .d-dias button span{display:none}
  .d-navdia{gap:4px}
}
/* tabelas de vendas: abaixo de 680 px, cidade e vendedor descem para baixo do cliente */
@container corpo (max-width:680px){
  .d-tab .d-largo{display:none}
  .d-tab .d-estreito{display:block;font-weight:400}
  .d-tab td,.d-tab th{padding-left:8px;padding-right:8px}
  .d-tab th{white-space:normal}
}

/* telas menores: o celular em destaque e um botão para ver no computador */
@media (max-width:1020px){
  .demo-modo{display:flex;gap:.3rem;width:max-content;max-width:100%;margin:0 auto .75rem;padding:.3rem;border:1px solid var(--linha);border-radius:999px;background:#fff}
  .demo-modo button{position:relative;display:inline-flex;align-items:center;gap:.45rem;min-height:44px;padding:0 1.15rem;border:0;border-radius:999px;background:transparent;font:600 .95rem/1 var(--sans);color:var(--texto-2);cursor:pointer}
  .demo-modo button .d-ic{width:1.15rem;height:1.15rem}
  .demo-modo button[aria-pressed="true"]{background:var(--marinho);color:#fff}
  .demo-modo button:focus-visible{outline:2px solid var(--azul);outline-offset:2px}
  .demo-modo .d-novo::after{content:"";position:absolute;top:4px;right:4px;width:9px;height:9px;border-radius:50%;background:var(--verde);box-shadow:0 0 0 2px #fff;animation:d-dica 1.7s ease-out infinite}
  .demo-selo{position:static;display:flex;width:max-content;max-width:100%;margin:0 auto .75rem}
  .demo-palco{grid-template-columns:minmax(0,1fr);justify-items:center}
  .demo[data-modo="cel"] .demo-note,.demo[data-modo="pc"] .demo-lado{display:none}
  .demo-note{width:90%}
  .demo-lado{width:min(100%,20rem)}
}
@media (max-width:700px){
  .demo-note{width:94%}
  .demo-tela{aspect-ratio:auto;height:27rem;overflow:auto;overscroll-behavior:contain}
  .demo-tela .d-app{min-width:790px}
  /* tela do computador maior que o celular: sombra na borda e uma seta mostram que ela vai para o lado */
  .demo.d-pc-mais .demo-arrasta{position:absolute;z-index:3;top:1.4cqw;right:1.4cqw;bottom:1.8cqw;display:flex;align-items:center;justify-content:flex-end;width:56px;padding-right:8px;border-radius:0 .4cqw .4cqw 0;background:linear-gradient(270deg,rgba(246,247,249,.97) 25%,rgba(246,247,249,0));pointer-events:none}
  .demo-arrasta button{display:grid;place-items:center;width:36px;height:36px;padding:0;border:1px solid #dfe3ea;border-radius:50%;background:#fff;color:#384152;box-shadow:0 2px 6px rgba(20,30,50,.18);pointer-events:auto;cursor:pointer}
  .demo-arrasta .d-ic{width:18px;height:18px}
}
@media (prefers-reduced-motion:reduce){
  .demo *,.demo *::before,.demo *::after{transition:none!important;animation:none!important}
  .demo .d-pisca{box-shadow:0 0 0 3px rgba(43,89,195,.55)!important}
}
`;

const CASCA = `
<p class="demo-selo"><i aria-hidden="true"></i>Demonstração interativa<span>clique e teste</span></p>
<div class="demo-modo" role="group" aria-label="Ver a demonstração no">
  <button type="button" data-a="modo" data-v="cel" aria-pressed="true">${ic('cel')}Celular</button>
  <button type="button" data-a="modo" data-v="pc" aria-pressed="false">${ic('pc')}Computador</button>
</div>
<div class="demo-palco">
  <div class="notebook demo-note"><div class="notebook-tela"><div class="demo-tela" data-tela="pc" role="group" aria-label="Sistema na versão para computador" tabindex="-1"></div><span class="demo-arrasta"><button type="button" tabindex="-1" aria-hidden="true" data-arrasta>${ic('dir')}</button></span></div><div class="notebook-base"></div></div>
  <div class="demo-lado">
    <div class="demo-cel"><div class="d-status" aria-hidden="true"><span>10:14</span><span class="d-sinais"><i></i><i></i><i></i><i></i><span class="d-bat"></span></span></div><div class="demo-cel-tela" data-tela="cel" role="group" aria-label="Sistema na versão para celular" tabindex="-1"></div></div>
  </div>
</div>
<div class="d-fantasma" aria-hidden="true"><svg viewBox="0 0 24 24"><path d="M5 2.5v17.2l4.3-4.1 2.9 6.4 3-1.3-2.9-6.3 6-.3z" fill="#fff" stroke="#12213d" stroke-width="1.5" stroke-linejoin="round"/></svg><b></b></div>
<p class="d-sr" aria-live="polite" data-voz></p>`;

// O que o cursor fantasma clica em cada sistema (na tela que está à mostra) e onde ficam os pontos de dica depois.
const ROTEIRO = {
  vendas: { pc: ['[data-k="vend-camila"]', '[data-k="bar-2"]'], cel: ['[data-k="per-semana"]', '[data-k="bar-4"]'] },
  estoque: { pc: ['[data-k="stf-novo"]', '[data-k="repor-moedor"]'], cel: ['[data-k="stf-novo"]', '[data-k="alerta-baixo"]'] },
  agenda: { pc: ['.d-livre', '[data-k="confirmar"]'], cel: ['.d-livre', '[data-k="confirmar"]'] },
};
const DICAS = {
  vendas: { pc: ['[data-a="ped"]', '[data-k="bar-0"]'], cel: ['[data-k="bar-0"]'] },
  estoque: { pc: ['[data-k="compra"]', '[data-k="menu-movs"]'], cel: ['[data-k="compra"]', '.d-chips [data-k="stf-separando"]'] },
  agenda: { pc: ['.d-ocup', '[data-k="prof-julia"]'], cel: ['.d-ocup'] },
};

// =====================================================================
// Montagem e espelho
// =====================================================================
export function montar(v) {
  if (v.querySelector('[data-demo]')) return;
  if (!document.getElementById('demo-software-estilo')) {
    const e = document.createElement('style');
    e.id = 'demo-software-estilo';
    e.textContent = CSS;
    document.head.appendChild(e);
  }
  const SIS = ['vendas', 'estoque', 'agenda'];
  const abas = [...v.querySelectorAll('[role="tab"]')];
  const raiz = document.createElement('div');
  raiz.className = 'demo';
  raiz.id = 'demo-software';
  raiz.setAttribute('role', 'tabpanel');
  raiz.dataset.demo = '';
  raiz.innerHTML = CASCA;
  v.querySelector('[role="tablist"]').after(raiz);
  v.classList.add('com-demo');
  abas.forEach((a) => a.setAttribute('aria-controls', raiz.id));
  const telas = { pc: raiz.querySelector('[data-tela="pc"]'), cel: raiz.querySelector('[data-tela="cel"]') };
  const voz = raiz.querySelector('[data-voz]');
  const fan = raiz.querySelector('.d-fantasma');
  if (window.matchMedia('(pointer: coarse)').matches) raiz.querySelector('.demo-selo span').textContent = 'toque e teste';
  const sel = abas.findIndex((a) => a.getAttribute('aria-selected') === 'true');
  const estreito = window.matchMedia('(max-width: 700px)');

  const st = {
    sis: SIS[Math.max(0, sel)],
    modo: 'cel',
    mexeu: false,
    convite: {},
    vendas: { menu: 'painel', per: 'mes', vend: null, prod: null, barra: null, gav: null, sit: Object.fromEntries(PEDIDOS_V.map((p) => [p.n, p.sit])) },
    estoque: {
      menu: 'pedidos', q: '', stf: 'todos', pedidos: PEDIDOS_E.map((p) => ({ ...p })), repor: {}, gav: null,
      qtd: Object.fromEntries(PRODUTOS_E.map((p) => [p.id, p.qtd])), movs: MOVS_E.map((m) => ({ ...m })), mq: 2, oc: null, ocN: 193,
    },
    agenda: { dia: 1, prof: 'todos', sel: null, mov: {}, zap: {}, espera: [...ESPERA], remarcar: null, gav: null, aviso: null },
  };
  let valores = {}, pagAnterior = '', gavAnterior = '', pcEsq = null;

  function render(op = {}) {
    const s = st[st.sis];
    const pag = `${st.sis}:${s.menu || ''}`;
    const trocou = pag !== pagAnterior;
    // Guarda foco (e cursor do campo de busca) e rolagem para devolver depois de redesenhar.
    const at = document.activeElement;
    let foco = null;
    if (at && raiz.contains(at) && at.dataset.k) {
      foco = { k: at.dataset.k, t: at.closest('[data-tela]').dataset.tela };
      try { foco.s = at.selectionStart; foco.e = at.selectionEnd; } catch (x) { /* sem cursor */ }
    } else if (at && at.dataset && at.dataset.tela && raiz.contains(at)) foco = { t: at.dataset.tela };
    const rol = {};
    if (!trocou) raiz.querySelectorAll('[data-rolar]').forEach((el) => { rol[el.closest('[data-tela]').dataset.tela + el.dataset.rolar] = [el.scrollTop, el.scrollLeft]; });
    const gavAgora = s.gav ? JSON.stringify(s.gav) : '';
    const abriu = gavAgora && gavAgora !== gavAnterior;
    if (abriu) delete rol.pcg, delete rol.celg;

    raiz.dataset.sis = st.sis;
    raiz.dataset.modo = st.modo;
    const aba = abas[SIS.indexOf(st.sis)];
    if (aba) raiz.setAttribute('aria-labelledby', aba.id);
    raiz.querySelectorAll('.demo-modo button').forEach((b) => b.setAttribute('aria-pressed', b.dataset.v === st.modo));
    const [fPC, fCel] = TELAS[st.sis];
    telas.pc.innerHTML = fPC(s);
    telas.cel.innerHTML = fCel(s);

    raiz.querySelectorAll('[data-rolar]').forEach((el) => {
      const r = rol[el.closest('[data-tela]').dataset.tela + el.dataset.rolar];
      if (r) { el.scrollTop = r[0]; el.scrollLeft = r[1]; }
    });
    if (foco) {
      let el = foco.k && telas[foco.t].querySelector(`[data-k="${foco.k}"]`);
      // Botão que ficou desativado (seta do último dia, saída maior que o estoque): o foco vai para um vizinho, sem se perder.
      if (el && el.disabled) el = telas[foco.t].querySelector(s.dia != null ? `[data-k="dia-${s.dia}"]` : '[data-k="mov-ent"]');
      if (el) {
        el.focus({ preventScroll: true });
        if (foco.s != null && el.setSelectionRange) try { el.setSelectionRange(foco.s, foco.e); } catch (x) { /* nada */ }
      } else telas[foco.t].focus({ preventScroll: true });
    }
    // Gaveta aberta pela pessoa: o foco entra nela; fechada: volta para quem abriu.
    if (op.focar && op.origem) {
      const el = telas[op.origem].querySelector(`[data-k="${op.focar}"]`);
      if (el) el.focus({ preventScroll: true });
    }

    // Números contam até o valor novo; barras crescem do valor antigo (ou do zero quando a tela é nova).
    const novos = {}, barras = [];
    raiz.querySelectorAll('[data-n],[data-b]').forEach((el) => {
      const t = el.closest('[data-tela]').dataset.tela;
      if (el.dataset.n) {
        const k = t + 'n' + el.dataset.n, val = +el.dataset.v;
        novos[k] = val;
        if (!calmo.matches && !trocou && valores[k] != null && valores[k] !== val) contar(el, valores[k], val, el.dataset.f);
      } else {
        const k = t + 'b' + el.dataset.b, h = parseFloat(el.style.getPropertyValue('--h'));
        novos[k] = h;
        const antes = trocou ? 0 : valores[k];
        if (!calmo.matches && antes != null && antes !== h) { el.style.setProperty('--h', antes + '%'); barras.push([el, h]); }
      }
    });
    valores = novos;
    if (barras.length) {
      raiz.getBoundingClientRect();
      requestAnimationFrame(() => requestAnimationFrame(() => barras.forEach(([el, h]) => el.style.setProperty('--h', h + '%'))));
    }
    if (trocou && pagAnterior && !calmo.matches) Object.values(telas).forEach((t) => { t.classList.remove('d-entra'); void t.offsetWidth; t.classList.add('d-entra'); clearTimeout(t._entra); t._entra = setTimeout(() => t.classList.remove('d-entra'), 400); });
    if (abriu && !calmo.matches) Object.values(telas).forEach((t) => { t.classList.add('d-gav-entra'); clearTimeout(t._gav); t._gav = setTimeout(() => t.classList.remove('d-gav-entra'), 400); });
    // Celular pequeno com a tela do computador à mostra: a gaveta fica na ponta direita, então a tela rola até ela.
    if (abriu && estreito.matches) { if (!gavAnterior) pcEsq = telas.pc.scrollLeft; telas.pc.scrollLeft = telas.pc.scrollWidth; }
    if (!gavAgora && gavAnterior && pcEsq != null) { if (estreito.matches) telas.pc.scrollLeft = pcEsq; pcEsq = null; }
    pagAnterior = pag;
    gavAnterior = gavAgora;
    faixas();
    dicas();
    if (op.k) espelhar(op.k, op.origem);
    // Detalhe que abriu abaixo da dobra (o do gráfico, por exemplo): a lista rola só o bastante para ele aparecer.
    if (op.ver) raiz.querySelectorAll(op.ver).forEach((el) => {
      const sc = el.closest('[data-rolar]');
      if (!sc) return;
      const r = el.getBoundingClientRect(), c = sc.getBoundingClientRect();
      if (r.bottom > c.bottom) sc.scrollTo({ top: sc.scrollTop + r.bottom - c.bottom + 10, behavior: calmo.matches ? 'auto' : 'smooth' });
    });
  }

  // Faixa de abas que não cabe: sombra na borda e uma setinha mostram que ela rola para o lado.
  // O mesmo vale para a tela do computador inteira no celular pequeno.
  function faixas() {
    raiz.querySelectorAll('.d-faixa').forEach((f) => {
      const a = f.firstElementChild;
      f.classList.toggle('d-mais-esq', a.scrollLeft > 2);
      f.classList.toggle('d-mais-dir', a.scrollWidth - a.clientWidth - a.scrollLeft > 2);
    });
    const p = telas.pc;
    raiz.classList.toggle('d-pc-mais', p.scrollWidth - p.clientWidth - p.scrollLeft > 4);
  }

  // Pontos de dica: só depois que o cursor fantasma terminou (ou logo, com movimento reduzido) e até o primeiro clique.
  function dicas() {
    if (st.mexeu || !(calmo.matches || st.convite[st.sis] === 'feito')) return;
    for (const t of ['pc', 'cel']) for (const q of DICAS[st.sis][t]) { const el = telas[t].querySelector(q); if (el) el.classList.add('d-dica'); }
  }

  function contar(el, de, para, f) {
    const t0 = performance.now();
    const passo = (t) => {
      const p = Math.min(1, (t - t0) / 550), e = 1 - Math.pow(1 - p, 3);
      el.textContent = FMT[f](de + (para - de) * e);
      if (p < 1 && el.isConnected) requestAnimationFrame(passo);
    };
    requestAnimationFrame(passo);
  }

  // Mostra na outra tela onde a mudança aconteceu: o aparelho acende, o item brilha e, se preciso, a lista rola até ele.
  function espelhar(k, origem) {
    const alvos = origem ? [origem === 'pc' ? 'cel' : 'pc'] : ['pc', 'cel'];
    for (const t of alvos) {
      const quadro = telas[t].closest('.demo-cel, .notebook-tela');
      if (origem) { quadro.classList.remove('d-eco'); void quadro.offsetWidth; quadro.classList.add('d-eco'); clearTimeout(quadro._eco); quadro._eco = setTimeout(() => quadro.classList.remove('d-eco'), 1200); }
      const el = telas[t].querySelector(`[data-k="${k}"]`);
      if (!el) continue;
      const alvo = el.closest('label') || el;
      alvo.classList.remove('d-pisca'); void alvo.offsetWidth; alvo.classList.add('d-pisca');
      setTimeout(() => alvo.classList.remove('d-pisca'), 1300);
      const sc = el.closest('[data-rolar]');
      if (sc) {
        const r = el.getBoundingClientRect(), c = sc.getBoundingClientRect();
        if (r.top < c.top || r.bottom > c.bottom) sc.scrollTo({ top: sc.scrollTop + r.top - c.top - (c.height - r.height) / 2, behavior: calmo.matches ? 'auto' : 'smooth' });
      }
    }
    // Com uma tela só à mostra, um ponto no botão da outra avisa que ela também mudou.
    if (origem && alternado.matches) {
      const b = raiz.querySelector(`.demo-modo [data-v="${origem === 'pc' ? 'cel' : 'pc'}"]`);
      if (b) b.classList.add('d-novo');
    }
  }

  function falar(t) { voz.textContent = ''; setTimeout(() => { voz.textContent = t; }, 50); }

  // Agenda: a resposta do aluno no WhatsApp chega pouco depois, como na vida real.
  function depois(s, k, nome, de, texto, ms = 2200) {
    setTimeout(() => {
      const x = s.mov[k];
      if (!x || x.nome !== nome || x.st !== de) return;
      s.mov[k] = { ...x, st: 'confirmado' };
      s.zap[k] = 'sim';
      s.aviso = [texto, 'whats'];
      falar(texto);
      if (st.sis === 'agenda') render({ k: s.gav && s.gav.k === k ? 'gav-zap' : 'slot-' + k });
    }, ms);
  }

  function acao(a, val, origem, k, fantasma = false) {
    if (a === 'modo') {
      st.modo = val;
      raiz.querySelector(`.demo-modo [data-v="${val}"]`).classList.remove('d-novo');
      render();
      return;
    }
    const s = st[st.sis];
    let focar = null;
    const abrir = (g) => { s.gav = g; s.gavDe = k; focar = 'gav-fechar'; };
    switch (a) {
      case 'gav': s.gav = null; focar = s.gavDe; k = s.gavDe; break;
      case 'menu': s.menu = val; s.gav = null; k = 'menu-' + val; break;
      // vendas
      case 'per': s.per = val; s.barra = null; break;
      case 'vend': s.vend = s.vend === val ? null : val; k = 'vend-' + val; break;
      case 'prod': if (st.sis === 'estoque') { s.mq = 2; abrir({ t: 'prod', id: val }); } else { s.prod = s.prod === val ? null : val; k = 'prod-' + val; } break;
      case 'barra': s.barra = s.barra === +val ? null : +val; k = 'bar-' + val; break;
      case 'ped': abrir({ t: 'ped', n: val }); break;
      case 'avancar': {
        const i = SIT_ORD.indexOf(s.sit[val]);
        if (i < 0 || i >= SIT_ORD.length - 1) return;
        s.sit[val] = SIT_ORD[i + 1]; k = 'gav-sit';
        falar(`Pedido #${val}: ${s.sit[val]}.`);
        break;
      }
      // estoque
      case 'stf': s.stf = val; break;
      case 'repor': s.repor[val] = true; falar(`Compra de ${prodE(val).nome} pedida ao fornecedor.`); break;
      case 'compra': {
        if (PRODUTOS_E.some((p) => s.qtd[p.id] < p.min && !s.repor[p.id])) s.oc = null;
        abrir({ t: 'compra' });
        break;
      }
      case 'oc': {
        const itens = PRODUTOS_E.filter((p) => s.qtd[p.id] < p.min && !s.repor[p.id]).map((p) => ({ ...p, q: sugere(p, s.qtd[p.id]) }));
        if (!itens.length) return;
        itens.forEach((p) => { s.repor[p.id] = true; });
        s.oc = { n: 'OC-0' + s.ocN++, itens }; k = 'gav-oc'; focar = 'gav-oc';
        falar(`Pedido de compra ${s.oc.n} enviado aos fornecedores.`);
        break;
      }
      case 'mq': s.mq = Math.max(0, Math.min(MQ.length - 1, s.mq + +val)); k = 'mq'; break;
      case 'mov': {
        const p = prodE(s.gav.id), q = MQ[s.mq] * (val === 'ent' ? 1 : -1);
        if (s.qtd[p.id] + q < 0) return;
        s.qtd[p.id] += q;
        s.movs.unshift({ quando: 'Agora', id: p.id, q, obs: q > 0 ? 'Recebimento' : 'Baixa manual' });
        k = 'gav-qtd';
        falar(`${q > 0 ? 'Entrada' : 'Saída'} de ${Math.abs(q)} ${p.un} registrada. ${p.nome}: ${s.qtd[p.id]} em estoque.`);
        break;
      }
      // agenda
      case 'prof': s.prof = val; break;
      case 'dia': {
        const d = Math.max(0, Math.min(DIAS.length - 1, +val));
        if (d === s.dia) return;
        s.dia = d; s.sel = null; s.aviso = null; s.gav = null; k = 'dia-' + d;
        break;
      }
      case 'aluno': {
        if (s.remarcar) { if (s.remarcar !== val) return; s.remarcar = null; k = 'slot-' + val; break; }
        s.sel = null; abrir({ t: 'aluno', k: val });
        break;
      }
      case 'slot': {
        if (s.remarcar) {
          const de = s.remarcar, o = quem(s, de);
          if (!o) { s.remarcar = null; break; }
          s.mov[de] = null; delete s.zap[de];
          s.mov[val] = { nome: o.nome, st: 'aguardando', nova: true }; s.zap[val] = 'enviado';
          s.remarcar = null; k = 'slot-' + val;
          const { d, hora } = ler(val);
          s.aviso = [`Aula de ${o.nome} remarcada para ${diaTxt(d)}, às ${hora}. O lembrete saiu pelo WhatsApp.`, 'whats'];
          falar(s.aviso[0]);
          depois(s, val, o.nome, 'aguardando', `${o.nome} confirmou o novo horário pelo WhatsApp.`);
          break;
        }
        s.sel = s.sel === val ? null : val; s.aviso = null; k = 'slot-' + val;
        break;
      }
      case 'confirmar': {
        if (!s.sel) return;
        const c = s.sel;
        s.mov[c] = { nome: ALUNA, st: 'aguardando', nova: true }; s.zap[c] = 'enviado';
        s.sel = null; k = 'slot-' + c;
        s.aviso = [`Horário marcado para ${ALUNA}. O lembrete saiu pelo WhatsApp.`, 'whats'];
        falar(s.aviso[0]);
        depois(s, c, ALUNA, 'aguardando', `${ALUNA} confirmou pelo WhatsApp.`);
        break;
      }
      case 'zap': {
        const o = quem(s, val);
        if (!o || o.st !== 'aguardando') return;
        s.mov[val] = { ...o }; s.zap[val] = 'enviado'; k = 'gav-zap'; focar = 'gav-zap';
        s.aviso = [`Lembrete enviado para ${o.nome} pelo WhatsApp.`, 'whats'];
        falar(s.aviso[0]);
        depois(s, val, o.nome, 'aguardando', `${o.nome} confirmou pelo WhatsApp.`, 1800);
        break;
      }
      case 'cancelar': {
        const o = quem(s, val);
        if (!o) return;
        s.gav = null; delete s.zap[val]; k = 'slot-' + val; focar = k;
        const prox = s.espera.shift();
        if (prox) {
          // A vaga vai na hora para o primeiro da lista de espera, que responde pelo WhatsApp.
          s.mov[val] = { nome: prox, st: 'oferta', nova: true, espera: true };
          s.aviso = [`Aula de ${o.nome} cancelada. A vaga foi oferecida a ${prox}, da lista de espera.`, 'whats'];
          depois(s, val, prox, 'oferta', `${prox} aceitou a vaga pelo WhatsApp. Horário preenchido.`, 2600);
        } else {
          s.mov[val] = null;
          s.aviso = [`Aula de ${o.nome} cancelada. A vaga voltou para a agenda.`, 'check'];
        }
        falar(s.aviso[0]);
        break;
      }
      case 'remarcar': s.remarcar = val; s.gav = null; s.sel = null; s.aviso = null; k = 'slot-' + val; focar = k; break;
      case 'remarcar-sair': k = 'slot-' + s.remarcar; s.remarcar = null; focar = k; break;
      default: return;
    }
    render({ k, origem, focar: fantasma ? null : focar, ver: a === 'barra' ? '[data-k="det"]' : null });
  }

  // ---------- convite: cursor que faz dois cliques sozinho ----------
  const conv = { tok: 0, timer: 0 };
  const palco = raiz.querySelector('.demo-palco');
  // Metade da área da demonstração na tela (ou ela ocupando metade da altura da janela).
  const naTela = () => {
    const r = palco.getBoundingClientRect(), h = Math.min(r.bottom, innerHeight) - Math.max(r.top, 0);
    return h > 0 && h >= Math.min(r.height, innerHeight) * 0.5;
  };
  function moverFan(x, y, ja) {
    if (ja) fan.style.transition = 'none';
    fan.style.transform = `translate(${Math.round(x)}px, ${Math.round(y)}px)`;
    if (ja) { void fan.offsetWidth; fan.style.transition = ''; }
  }
  function aVista(el, t) {
    const r = el.getBoundingClientRect(), c = (el.closest('[data-rolar]') || telas[t]).getBoundingClientRect(), T = telas[t].getBoundingClientRect();
    return r.width > 0 && r.top >= Math.max(c.top, T.top) - 1 && r.bottom <= Math.min(c.bottom, T.bottom) + 1 && r.left >= T.left - 1 && r.right <= T.right + 1;
  }
  async function convidar() {
    const sis = st.sis;
    if (st.mexeu || calmo.matches || st.convite[sis] || !naTela()) return;
    st.convite[sis] = 'rodando';
    const tok = ++conv.tok;
    const vivo = () => tok === conv.tok && !st.mexeu && st.sis === sis;
    const t = alternado.matches ? st.modo : 'pc';
    fan.dataset.tipo = t === 'cel' ? 'toque' : 'mouse';
    let R = raiz.getBoundingClientRect(), T = telas[t].getBoundingClientRect();
    moverFan(T.left - R.left + T.width * 0.8, T.top - R.top + T.height * 0.9, true);
    fan.classList.add('d-vis');
    await pausa(500);
    for (const q of ROTEIRO[sis][t]) {
      if (!vivo()) break;
      const el = telas[t].querySelector(q);
      if (!el) continue;
      if (!aVista(el, t)) {
        // Alvo abaixo da parte visível: a lista rola até ele, como faria a pessoa, e o cursor espera.
        const sc = el.closest('[data-rolar]');
        if (sc) {
          const r0 = el.getBoundingClientRect(), c0 = sc.getBoundingClientRect();
          sc.scrollTo({ top: sc.scrollTop + r0.top - c0.top - (c0.height - r0.height) / 2, behavior: 'smooth' });
          await pausa(650);
          if (!vivo()) break;
        }
        if (!aVista(el, t)) continue;
      }
      const r = el.getBoundingClientRect();
      R = raiz.getBoundingClientRect();
      moverFan(r.left - R.left + Math.min(r.width / 2, 48), r.top - R.top + r.height / 2);
      await pausa(1050);
      if (!vivo()) break;
      fan.classList.remove('d-aperta'); void fan.offsetWidth; fan.classList.add('d-aperta');
      await pausa(170);
      if (!vivo()) break;
      acao(el.dataset.a, el.dataset.v, t, el.dataset.k, true);
      // Se a tela mudou de lugar com o clique (um filtro novo no topo, por exemplo), o cursor acompanha o item.
      const el2 = el.dataset.k && telas[t].querySelector(`[data-k="${el.dataset.k}"]`);
      if (el2 && aVista(el2, t)) {
        const r2 = el2.getBoundingClientRect();
        R = raiz.getBoundingClientRect();
        fan.style.transition = 'opacity .3s, transform .35s ease-out';
        moverFan(r2.left - R.left + Math.min(r2.width / 2, 48), r2.top - R.top + r2.height / 2);
        setTimeout(() => { fan.style.transition = ''; }, 380);
      }
      await pausa(1700);
    }
    fan.classList.remove('d-vis');
    if (tok === conv.tok || st.mexeu) { st.convite[sis] = 'feito'; dicas(); } else st.convite[sis] = null; // trocou de sistema no meio: tenta de novo na volta
  }
  function agendar() {
    clearTimeout(conv.timer);
    if (st.mexeu || calmo.matches || st.convite[st.sis] || !naTela()) return;
    conv.timer = setTimeout(convidar, 900);
  }
  if (window.IntersectionObserver) {
    new IntersectionObserver(([e]) => { if (e.isIntersecting) agendar(); else clearTimeout(conv.timer); }, { threshold: [0, 0.25, 0.5, 0.75, 1] }).observe(palco);
  }
  // Qualquer toque, clique ou tecla da pessoa na demonstração para o convite e tira os pontos.
  const mexeu = (e) => {
    if (!e.isTrusted || st.mexeu) return;
    st.mexeu = true; conv.tok++; clearTimeout(conv.timer);
    fan.classList.remove('d-vis');
    raiz.querySelectorAll('.d-dica').forEach((x) => x.classList.remove('d-dica'));
  };
  raiz.addEventListener('pointerdown', mexeu, true);
  raiz.addEventListener('keydown', mexeu, true);

  raiz.addEventListener('click', (e) => {
    const m = e.target.closest('[data-mais]');
    if (m) {
      const a = m.parentElement.firstElementChild;
      a.scrollBy({ left: a.clientWidth * 0.7, behavior: calmo.matches ? 'auto' : 'smooth' });
      return;
    }
    if (e.target.closest('[data-arrasta]')) { telas.pc.scrollBy({ left: telas.pc.clientWidth * 0.7, behavior: calmo.matches ? 'auto' : 'smooth' }); return; }
    const f = e.target.closest('[data-fecha]');
    if (f) { acao('gav', '', f.closest('[data-tela]').dataset.tela); return; }
    const b = e.target.closest('button[data-a]');
    if (!b || !raiz.contains(b) || b.disabled) return;
    const t = b.closest('[data-tela]');
    acao(b.dataset.a, b.dataset.v, t && t.dataset.tela, b.dataset.k);
  });
  raiz.addEventListener('keydown', (e) => {
    if (e.key === 'Tab' && st[st.sis].gav) {
      // Com a gaveta aberta, o Tab dá a volta dentro dela.
      const tela = e.target.closest && e.target.closest('[data-tela]'), g = tela && tela.querySelector('.d-gav');
      if (!g) return;
      const f = [...g.querySelectorAll('button:not([disabled]), select, input, [tabindex="0"]')];
      if (!f.length) return;
      const i = f.indexOf(document.activeElement);
      if (e.shiftKey ? i <= 0 : i < 0 || i === f.length - 1) { e.preventDefault(); (e.shiftKey ? f[f.length - 1] : f[0]).focus(); }
      return;
    }
    if (e.key !== 'Escape') return;
    const s = st[st.sis], t = e.target.closest && e.target.closest('[data-tela]');
    if (s.gav) { acao('gav', '', t && t.dataset.tela); e.preventDefault(); } else if (s.remarcar) { acao('remarcar-sair', '', t && t.dataset.tela); e.preventDefault(); }
  });
  raiz.addEventListener('input', (e) => {
    const el = e.target;
    if (el.dataset.a !== 'busca') return;
    const origem = el.closest('[data-tela]').dataset.tela;
    st.estoque.q = el.value;
    render();
    // Quando a pessoa para de digitar, o campo do outro lado pisca, como nas outras ações.
    clearTimeout(raiz._busca);
    raiz._busca = setTimeout(() => espelhar('busca', origem), 600);
  });
  raiz.addEventListener('scroll', (e) => { if (e.target === telas.pc || (e.target.closest && e.target.closest('.d-faixa'))) faixas(); }, true);
  if (window.ResizeObserver) new ResizeObserver(faixas).observe(telas.pc);
  raiz.addEventListener('change', (e) => {
    const el = e.target;
    if (el.dataset.a !== 'status') return;
    const p = st.estoque.pedidos.find((x) => x.n === el.dataset.v);
    if (!p) return;
    p.st = el.value;
    falar(`Pedido #${p.n}: ${ST[p.st][0]}.`);
    render({ k: el.dataset.k, origem: el.closest('[data-tela]').dataset.tela });
  });
  v.addEventListener('vitrine-aba', (e) => {
    const n = SIS[e.detail];
    if (n && n !== st.sis) {
      conv.tok++; fan.classList.remove('d-vis');
      st.sis = n; render(); agendar();
    }
  });
  render();
}
