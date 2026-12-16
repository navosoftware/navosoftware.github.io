// Demonstração interativa da seção Software. O index.html carrega este arquivo só quando a seção chega perto da tela.
// Três mini-sistemas fictícios (vendas, estoque e agenda). Um estado só alimenta duas telas, o notebook e o celular:
// o que muda numa muda na outra. Sem bibliotecas; o estilo vai junto, num <style> próprio.
// Sem JavaScript (ou se este arquivo falhar) ficam as imagens de antes.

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
};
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
  hoje: { nome: 'Hoje', eixo: 'hora', quando: 'hoje', rot: ['8h', '10h', '12h', '14h', '16h', '18h'], barras: [3100, 6800, 4200, 7900, 6400, 3440], pedidos: 26, meta: 40000 },
  semana: { nome: 'Semana', eixo: 'dia', quando: 'nesta semana', rot: ['Seg', 'Ter', 'Qua', 'Qui', 'Sex', 'Sáb'], barras: [29400, 31800, 27600, 30100, 33900, 11400], pedidos: 131, meta: 200000 },
  mes: { nome: 'Mês', eixo: 'semana', quando: 'em dezembro', rot: ['Sem 1', 'Sem 2', 'Sem 3', 'Sem 4'], barras: [109600, 126400, 131900, 119420], pedidos: 379, meta: 950000 },
};
const PEDIDOS_V = [
  { n: '#2216', cli: 'Mercado Boa Safra', vend: 'camila', val: 2180, sit: 'Faturado' },
  { n: '#2215', cli: 'Padaria Trigo Fino', vend: 'juliano', val: 1460, sit: 'Faturado' },
  { n: '#2214', cli: 'Empório Colina Verde', vend: 'diego', val: 1000, sit: 'Separando' },
  { n: '#2213', cli: 'Cantina Vigna', vend: 'camila', val: 1920, sit: 'Separando' },
  { n: '#2212', cli: 'Armazém Sete Pinhos', vend: 'patricia', val: 2640, sit: 'Em rota' },
  { n: '#2211', cli: 'Supermercado Vale Sereno', vend: 'juliano', val: 4310, sit: 'Em rota' },
  { n: '#2210', cli: 'Restaurante Dona Olga', vend: 'patricia', val: 1275, sit: 'Entregue' },
  { n: '#2209', cli: 'Mercearia do Porto', vend: 'diego', val: 890, sit: 'Entregue' },
];
const CLIENTES_V = [
  { cli: 'Supermercado Vale Sereno', cid: 'Estrela', vend: 'juliano', val: 18420, ult: '15/12' },
  { cli: 'Armazém Sete Pinhos', cid: 'Lajeado', vend: 'patricia', val: 12960, ult: '15/12' },
  { cli: 'Mercado Boa Safra', cid: 'Teutônia', vend: 'camila', val: 11300, ult: '15/12' },
  { cli: 'Cantina Vigna', cid: 'Estrela', vend: 'camila', val: 9840, ult: '14/12' },
  { cli: 'Padaria Trigo Fino', cid: 'Encantado', vend: 'juliano', val: 7720, ult: '15/12' },
  { cli: 'Empório Colina Verde', cid: 'Bento Gonçalves', vend: 'diego', val: 6150, ult: '15/12' },
];
const SIT = { Faturado: 'info', Separando: 'esp', 'Em rota': 'neutro', Entregue: 'ok' };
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
    q: R ? { rot: 'Participação', pct: R.p * 100, sub: 'do faturamento' } : { rot: 'Meta', pct: (fat / metaBase) * 100, sub: `de ${milR(metaBase)}` },
    vendedores: VENDEDORES.map((v) => ({ ...v, val: total * v.p * (R ? R.p : 1) })),
    produtos: PRODUTOS.map((p) => ({ ...p, val: total * p.p * (V ? V.p : 1) })),
  };
}
function grafico(c, P) {
  const max = Math.max(...c.barras) * 1.08, d = max < 25000 ? 1 : 0;
  const texto = P.rot.map((r, i) => `${r}: ${mil(c.barras[i], d)} mil`).join(', ');
  return `<div class="d-barras" role="img" aria-label="Faturamento por ${P.eixo}, em mil reais. ${texto}">${c.barras.map((b, i) => `<div class="d-col"><span class="d-val">${mil(b, d)}</span><span class="d-trilho"><i data-b="b${i}" style="--h:${((b / max) * 100).toFixed(1)}%"></i></span><span class="d-rot">${P.rot[i]}</span></div>`).join('')}</div>`;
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
      <div class="d-caixa"><div class="d-caixa-cab"><strong>Por ${P.eixo}</strong><span>mil R$</span></div>${grafico(c, P)}</div>
      <div class="d-caixa"><div class="d-caixa-cab"><strong>Vendedores</strong><span>mil R$</span></div>${ranking('vend', c.vendedores, s.vend)}</div>
      <div class="d-caixa"><div class="d-caixa-cab"><strong>Produtos</strong><span>mil R$</span></div>${ranking('prod', c.produtos, s.prod)}</div>
    </div>
    <div class="d-caixa d-tabela"><div class="d-caixa-cab"><strong>Últimos pedidos</strong><button type="button" class="d-link" data-a="menu" data-v="pedidos" data-k="ver-pedidos">Ver todos</button></div><table class="d-tab"><tbody>
      ${PEDIDOS_V.filter((p) => !s.vend || p.vend === s.vend).slice(0, 3).map((p) => `<tr><td class="d-forte">${p.n}</td><td>${p.cli}</td><td>${botaoVend(p.vend, s.vend)}</td><td class="d-num">${FMT.moeda(p.val)}</td><td><span class="d-etq d-${SIT[p.sit]}">${p.sit}</span></td></tr>`).join('')}
    </tbody></table></div>`;
  } else if (s.menu === 'pedidos') {
    const l = PEDIDOS_V.filter((p) => !s.vend || p.vend === s.vend);
    corpo = `${filtros({ V: c.V })}<div class="d-caixa d-tabela"><table class="d-tab"><thead><tr><th>Pedido</th><th>Cliente</th><th>Vendedor</th><th class="d-num">Valor</th><th>Situação</th></tr></thead><tbody>
      ${l.map((p) => `<tr><td class="d-forte">${p.n}</td><td>${p.cli}</td><td>${botaoVend(p.vend, s.vend)}</td><td class="d-num">${FMT.moeda(p.val)}</td><td><span class="d-etq d-${SIT[p.sit]}">${p.sit}</span></td></tr>`).join('')}
    </tbody></table></div>`;
  } else {
    const l = CLIENTES_V.filter((p) => !s.vend || p.vend === s.vend);
    corpo = `${filtros({ V: c.V })}<div class="d-caixa d-tabela"><table class="d-tab"><thead><tr><th>Cliente</th><th>Cidade</th><th>Vendedor</th><th class="d-num">No mês</th><th>Última compra</th></tr></thead><tbody>
      ${l.map((p) => `<tr><td class="d-forte">${p.cli}</td><td>${p.cid}</td><td>${botaoVend(p.vend, s.vend)}</td><td class="d-num">${FMT.moeda(p.val)}</td><td>${p.ult}</td></tr>`).join('')}
    </tbody></table></div>`;
  }
  return `<div class="d-app">${lado(MV, MENU_V, s.menu)}<div class="d-corpo">
    <div class="d-barra"><strong>${tit}</strong>${s.menu === 'painel' ? seg(s, 'd-seg') : ''}</div>
    <div class="d-cont" data-rolar="c">${corpo}</div></div></div>`;
}
function vendasCel(s) {
  const c = calcVendas(s), P = PERIODOS[s.per];
  const tit = { painel: 'Vendas', pedidos: 'Pedidos', clientes: 'Clientes' }[s.menu];
  let corpo;
  if (s.menu === 'painel') {
    corpo = `${filtros(c)}
      <div class="d-card"><span class="d-rotulo">Faturamento ${P.quando}</span>${num('fat', c.fat, 'moeda', 'd-grande')}
        <span class="d-meta"><i data-b="meta" style="--h:${Math.min(100, c.q.pct).toFixed(1)}%"></i></span>
        <span class="d-rotulo">${num('meta', c.q.pct, 'pct')} ${c.q.rot === 'Meta' ? 'da meta, ' + c.q.sub : c.q.sub}</span>
        <div class="d-mini"><div><span>Pedidos</span>${num('ped', c.pedidos, 'int')}</div><div><span>Ticket médio</span>${num('tic', c.ticket, 'moeda')}</div></div></div>
      <div class="d-card"><div class="d-card-cab"><strong>Por ${P.eixo}</strong><span>mil R$</span></div>${grafico(c, P)}</div>
      <div class="d-card"><div class="d-card-cab"><strong>Vendedores</strong><span>toque para filtrar</span></div>${ranking('vend', c.vendedores, s.vend)}</div>
      <div class="d-card"><div class="d-card-cab"><strong>Produtos</strong><span>mil R$</span></div>${ranking('prod', c.produtos, s.prod)}</div>`;
  } else if (s.menu === 'pedidos') {
    const l = PEDIDOS_V.filter((p) => !s.vend || p.vend === s.vend);
    corpo = `${filtros({ V: c.V })}${l.map((p) => `<div class="d-card d-item-cel"><div class="d-linha-cel"><b>${p.n} · ${p.cli}</b></div><div class="d-linha-cel"><span class="d-mudo">${FMT.moeda(p.val)}</span><span class="d-etq d-${SIT[p.sit]}">${p.sit}</span></div><div class="d-linha-cel">${botaoVend(p.vend, s.vend)}</div></div>`).join('')}`;
  } else {
    const l = CLIENTES_V.filter((p) => !s.vend || p.vend === s.vend);
    corpo = `${filtros({ V: c.V })}${l.map((p) => `<div class="d-card d-item-cel"><div class="d-linha-cel"><b>${p.cli}</b></div><div class="d-linha-cel"><span class="d-mudo">${p.cid} · última ${p.ult}</span><b>${FMT.moeda(p.val)}</b></div><div class="d-linha-cel">${botaoVend(p.vend, s.vend)}</div></div>`).join('')}`;
  }
  return `${cabCel(MV, tit, s.menu === 'painel' ? seg(s, 'd-seg-cel') : '')}<div class="d-rola" data-rolar="c">${corpo}</div>${navCel(MENU_V, s.menu)}`;
}

// =====================================================================
// 2) Estoque e pedidos (Tropeiro, cafés especiais)
// =====================================================================
const ME = { l: 'T', nome: 'Tropeiro', sub: 'Cafés especiais', ini: 'GP', pessoa: 'Gustavo P.', cargo: 'Expedição' };
const PRODUTOS_E = [
  { id: 'bourbon', nome: 'Bourbon amarelo 250 g', qtd: 14, min: 60, un: 'un' },
  { id: 'moedor', nome: 'Moedor manual cerâmico', qtd: 3, min: 15, un: 'un' },
  { id: 'filtro', nome: 'Filtro de papel 103', qtd: 22, min: 50, un: 'cx' },
  { id: 'catuai', nome: 'Catuaí vermelho 1 kg', qtd: 48, min: 20, un: 'un' },
  { id: 'prensa', nome: 'Prensa francesa 600 ml', qtd: 31, min: 12, un: 'un' },
  { id: 'coador', nome: 'Coador de gotejo', qtd: 17, min: 10, un: 'un' },
  { id: 'mogiana', nome: 'Mogiana em grãos 500 g', qtd: 86, min: 40, un: 'un' },
];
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
  const produtos = PRODUTOS_E.map((p) => ({ ...p, baixo: p.qtd < p.min, pedido: !!s.repor[p.id] })).filter((p) => casa(p.nome));
  return {
    cont, produtos,
    pedidos: achados.filter((p) => s.stf === 'todos' || p.st === s.stf),
    baixos: PRODUTOS_E.filter((p) => p.qtd < p.min && !s.repor[p.id]).length,
    novos: s.pedidos.filter((p) => p.st === 'novo').length,
  };
}
const menuE = (c) => [
  { id: 'pedidos', nome: 'Pedidos', ic: 'pedidos', badge: c.novos || '' },
  { id: 'estoque', nome: 'Estoque', ic: 'estoque', badge: c.baixos || '', cls: 'd-vermelho' },
];
const selSt = (p) => `<select class="d-st d-${ST[p.st][1]}" data-a="status" data-v="${p.n}" data-k="st-${p.n}" aria-label="Status do pedido #${p.n}">${Object.entries(ST).map(([k, v]) => `<option value="${k}"${k === p.st ? ' selected' : ''}>${v[0]}</option>`).join('')}</select>`;
const nivel = (p) => `<span class="d-trilho-h d-nivel${p.baixo ? ' d-falta' : ''}"><i data-b="niv-${p.id}" style="--h:${Math.min(100, (p.qtd / p.min) * 100).toFixed(0)}%"></i></span>`;
const acaoRepor = (p) => (p.pedido
  ? `<span class="d-etq d-ok" tabindex="-1" data-k="repor-${p.id}">${ic('check')}Compra pedida, chega em 3 dias</span>`
  : p.baixo ? `<button type="button" class="d-btn d-pri" data-a="repor" data-v="${p.id}" data-k="repor-${p.id}" aria-label="Repor ${p.nome}">Repor</button>` : '<span class="d-mudo">Em dia</span>');
const abasSt = (s, c, cls) => `<div class="${cls}" role="group" aria-label="Filtrar pedidos por status" data-rolar="st">${[['todos', 'Todos'], ...Object.entries(ST).map(([k, v]) => [k, v[2]])].map(([k, n]) => `<button type="button" data-a="stf" data-v="${k}" data-k="stf-${k}" aria-pressed="${k === s.stf}">${n}<b>${c.cont[k]}</b></button>`).join('')}</div>`;
const busca = (s, cls, ph = 'Buscar produto ou pedido') => `<label class="${cls}">${ic('busca')}<span class="d-sr">Buscar produto ou pedido</span><input type="search" data-a="busca" data-k="busca" placeholder="${ph}" value="${esc(s.q)}" autocomplete="off"></label>`;
const vazio = (s, o) => `<p class="d-vazio">Nenhum ${o} para "${esc(s.q.trim())}".</p>`;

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
      <div class="d-caixa"><div class="d-caixa-cab"><strong>Estoque baixo</strong>${c.baixos ? `<span class="d-etq d-ruim">${c.baixos} ${c.baixos === 1 ? 'item' : 'itens'}</span>` : '<span class="d-etq d-ok">Tudo pedido</span>'}</div>
        <div class="d-baixos">${baixos.length ? baixos.map((p) => `<div class="d-baixo"><b>${p.nome}</b><span class="d-mudo">${p.qtd} de ${p.min} ${p.un} (mínimo)</span>${nivel(p)}${acaoRepor(p)}</div>`).join('') : vazio(s, 'item com estoque baixo')}</div>
      </div></div>`;
  } else {
    corpo = `<div class="d-caixa d-tabela">${c.produtos.length ? `<table class="d-tab"><thead><tr><th>Produto</th><th>Em estoque</th><th class="d-num">Mínimo</th><th>Ação</th></tr></thead><tbody>
      ${c.produtos.map((p) => `<tr class="${p.baixo && !p.pedido ? 'd-linha-falta' : ''}"><td class="d-forte">${p.nome}</td><td><span class="d-qtd">${p.qtd} ${p.un}</span>${nivel(p)}</td><td class="d-num">${p.min}</td><td>${acaoRepor(p)}</td></tr>`).join('')}
    </tbody></table>` : vazio(s, 'produto')}</div>`;
  }
  return `<div class="d-app">${lado(ME, menuE(c), s.menu)}<div class="d-corpo">
    <div class="d-barra"><strong>${s.menu === 'pedidos' ? 'Pedidos' : 'Estoque'}</strong>${busca(s, 'd-busca')}</div>
    <div class="d-cont" data-rolar="c">${corpo}</div></div></div>`;
}
function estoqueCel(s) {
  const c = calcEstoque(s);
  let corpo;
  if (s.menu === 'pedidos') {
    corpo = `${c.baixos ? `<button type="button" class="d-alerta" data-a="menu" data-v="estoque" data-k="alerta-baixo">${ic('alerta')}<span><b>${c.baixos} ${c.baixos === 1 ? 'item' : 'itens'} com estoque baixo</b>Toque para repor</span>${ic('dir')}</button>` : ''}
      ${abasSt(s, c, 'd-chips')}
      ${c.pedidos.length ? c.pedidos.map((p) => `<div class="d-card d-item-cel"><div class="d-linha-cel"><b>#${p.n} · ${p.cli}</b></div><div class="d-linha-cel"><span class="d-mudo">${p.cid} · ${p.itens} ${p.itens === 1 ? 'item' : 'itens'}</span><b>${cent(p.val)}</b></div><div class="d-linha-cel">${selSt(p)}</div></div>`).join('') : vazio(s, 'pedido')}`;
  } else {
    corpo = c.produtos.length ? c.produtos.map((p) => `<div class="d-card d-item-cel${p.baixo && !p.pedido ? ' d-card-falta' : ''}"><div class="d-linha-cel"><b>${p.nome}</b></div><div class="d-linha-cel"><span class="d-mudo">${p.qtd} de ${p.min} ${p.un} (mínimo)</span></div>${nivel(p)}<div class="d-linha-cel">${acaoRepor(p)}</div></div>`).join('') : vazio(s, 'produto');
  }
  return `${cabCel(ME, s.menu === 'pedidos' ? 'Pedidos' : 'Estoque', busca(s, 'd-busca-cel', 'Buscar produto'))}<div class="d-rola" data-rolar="c">${corpo}</div>${navCel(menuE(c), s.menu)}`;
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
  { id: 'julia', nome: 'Júlia B.', aula: 'Pilates', cor: '#3b6fd8' },
  { id: 'rafael', nome: 'Rafael M.', aula: 'Personal', cor: '#7b4fd1' },
  { id: 'caio', nome: 'Caio B.', aula: 'Funcional', cor: '#c2740a' },
];
const HORAS = ['08:00', '09:00', '10:00', '11:00', '17:00', '18:00'];
const ALUNOS = ['Mariana T.', 'Jorge L.', 'Patrícia G.', 'Bruna F.', 'Otávio M.', 'Lívia B.', 'Rogério P.', 'Teresa S.', 'Henrique B.', 'Helena P.', 'Theo B.', 'Laura Z.', 'Ivone S.', 'Marcos P.', 'Fábio L.', 'Sílvia R.', 'Gabriel F.', 'Alice W.'];
const ALUNA = 'Carla M.';
// Horários já ocupados: fixos por dia, professor e hora (mesmo resultado a cada visita).
function ocupado(d, p, h) {
  if ((d * 7 + p * 5 + h * 3 + d * p * h) % 7 >= 4) return null;
  return { nome: ALUNOS[(d * 5 + p * 7 + h * 3) % ALUNOS.length], st: (d + p * 2 + h) % 4 === 0 ? 'aguardando' : 'confirmado' };
}
const chave = (d, p, h) => `${d}-${p}-${h}`;
const ler = (k) => { const [d, p, h] = k.split('-'); return { d: +d, prof: PROFS.find((x) => x.id === p), hora: HORAS[+h] }; };

function calcAgenda(s) {
  const profs = s.prof === 'todos' ? PROFS : PROFS.filter((p) => p.id === s.prof);
  let conf = 0, agu = 0, liv = 0;
  PROFS.forEach((p, pi) => HORAS.forEach((h, hi) => {
    const o = ocupado(s.dia, pi, hi), n = s.novos[chave(s.dia, p.id, hi)];
    const st = o ? o.st : n;
    if (st === 'confirmado') conf++; else if (st === 'aguardando') agu++; else liv++;
  }));
  return { profs, conf, agu, liv };
}
function vagaHTML(s, p, hi, cel) {
  const pi = PROFS.indexOf(p), k = chave(s.dia, p.id, hi), o = ocupado(s.dia, pi, hi), n = s.novos[k];
  const quem = cel ? `<span class="d-quem">${p.nome}</span>` : '';
  const quando = `${HORAS[hi]} com ${p.nome}`;
  if (o) return `<div class="d-vaga d-ocup" style="--pc:${p.cor}"><b>${o.nome}</b><span class="d-st-${o.st}">${o.st === 'confirmado' ? 'Confirmado' : 'Aguardando'}</span>${quem}</div>`;
  if (n) return `<button type="button" class="d-vaga d-nova${s.sel === k ? ' d-marcada' : ''}" style="--pc:${p.cor}" data-a="slot" data-v="${k}" data-k="slot-${k}" aria-pressed="${s.sel === k}" aria-label="${ALUNA}, ${quando}, ${n === 'confirmado' ? 'confirmado' : 'aguardando confirmação'}. Selecionar para desmarcar"><b>${ALUNA}</b><span class="d-st-${n}">${n === 'confirmado' ? 'Confirmou no WhatsApp' : 'Lembrete enviado'}</span>${quem}</button>`;
  const sel = s.sel === k;
  return `<button type="button" class="d-vaga d-livre${sel ? ' d-marcada' : ''}" style="--pc:${p.cor}" data-a="slot" data-v="${k}" data-k="slot-${k}" aria-pressed="${sel}" aria-label="${sel ? 'Desmarcar' : 'Marcar'} ${quando}"><b>${sel ? 'Marcado' : 'Livre'}</b><span>${sel ? 'falta confirmar' : cel ? 'toque para marcar' : 'clique para marcar'}</span>${quem}</button>`;
}
const AVISOS = {
  marcado: `Horário marcado para ${ALUNA}. O lembrete saiu pelo WhatsApp.`,
  confirmou: `${ALUNA} confirmou pelo WhatsApp.`,
  desmarcado: 'Horário desmarcado. A vaga voltou para a agenda.',
};
function selecao(s, cel) {
  if (s.sel) {
    const { d, prof, hora } = ler(s.sel), novo = s.novos[s.sel];
    if (novo) return `<div class="d-sel"><p><b>${ALUNA}</b> às ${hora} com ${prof.nome}<span>${DIAS[d].l}</span></p><div class="d-sel-b"><button type="button" class="d-btn" data-a="slot" data-v="${s.sel}" data-k="fechar-sel">Voltar</button><button type="button" class="d-btn d-perigo" data-a="desmarcar" data-k="desmarcar">Desmarcar horário</button></div></div>`;
    return `<div class="d-sel"><p><b>${hora}</b> com ${prof.nome}, aluna ${ALUNA}<span>${DIAS[d].l}</span></p><div class="d-sel-b"><button type="button" class="d-btn" data-a="slot" data-v="${s.sel}" data-k="fechar-sel">Desmarcar</button><button type="button" class="d-btn d-pri" data-a="confirmar" data-k="confirmar">Confirmar horário</button></div></div>`;
  }
  return `<div class="d-sel d-sel-vazia"><p>${s.aviso ? `${ic('whats')}${AVISOS[s.aviso]}` : cel ? 'Toque num horário livre para marcar.' : `${DIAS[s.dia].l}. Clique num horário livre para marcar.`}</p></div>`;
}
const diasBtns = (s, cls) => `<div class="${cls}" role="group" aria-label="Dia">${DIAS.map((x, i) => `<button type="button" data-a="dia" data-v="${i}" data-k="dia-${i}" aria-pressed="${i === s.dia}" aria-label="${x.l}"><span>${x.c}</span><b>${x.n}</b></button>`).join('')}</div>`;
const profBtns = (s, cls) => `<div class="${cls}" role="group" aria-label="Professor">${[{ id: 'todos', nome: 'Todos' }, ...PROFS].map((p) => `<button type="button" data-a="prof" data-v="${p.id}" data-k="prof-${p.id}" aria-pressed="${p.id === s.prof}"${p.cor ? ` style="--pc:${p.cor}"` : ''}>${p.cor ? '<i></i>' : ''}${p.nome}</button>`).join('')}</div>`;

function agendaPC(s) {
  const c = calcAgenda(s);
  const extra = `<div class="d-lado-tit">Professores</div>${profBtns(s, 'd-profs')}
    <div class="d-lado-tit">Resumo do dia</div>
    <div class="d-resumo"><div>${num('conf', c.conf, 'int', 'd-verde')}<span>confirmados</span></div><div>${num('agu', c.agu, 'int', 'd-ambar')}<span>aguardando</span></div><div>${num('liv', c.liv, 'int')}<span>livres</span></div></div>`;
  return `<div class="d-app">${lado(MA, [], '', extra)}<div class="d-corpo">
    <div class="d-barra"><strong>Agenda</strong>
      <div class="d-navdia"><button type="button" class="d-seta" data-a="dia" data-v="${s.dia - 1}" data-k="dia-ant" aria-label="Dia anterior"${s.dia === 0 ? ' disabled' : ''}>${ic('esq')}</button>${diasBtns(s, 'd-dias')}<button type="button" class="d-seta" data-a="dia" data-v="${s.dia + 1}" data-k="dia-prox" aria-label="Próximo dia"${s.dia === DIAS.length - 1 ? ' disabled' : ''}>${ic('dir')}</button></div></div>
    <div class="d-cont d-cont-agenda" data-rolar="c">
      <div class="d-grade" style="--cols:${c.profs.length}">
        <div></div>${c.profs.map((p) => `<div class="d-prof" style="--pc:${p.cor}"><b>${p.nome}</b><span>${p.aula}</span></div>`).join('')}
        ${HORAS.map((h, hi) => `<div class="d-hora">${h}</div>${c.profs.map((p) => vagaHTML(s, p, hi, false)).join('')}`).join('')}
      </div>
    </div>${selecao(s, false)}</div></div>`;
}
function agendaCel(s) {
  const c = calcAgenda(s);
  return `${cabCel(MA, 'Agenda', diasBtns(s, 'd-dias-cel'))}<div class="d-rola" data-rolar="c">${profBtns(s, 'd-chips d-chips-prof')}
    ${HORAS.map((h, hi) => `<div class="d-hl"><span class="d-hl-h">${h}</span><div class="d-hl-c">${c.profs.map((p) => vagaHTML(s, p, hi, true)).join('')}</div></div>`).join('')}
  </div>${selecao(s, true)}`;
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
.demo-lado{display:flex;flex-direction:column;gap:.9rem}
.demo-dica{display:flex;align-items:center;gap:.5rem;margin:0;font-size:.95rem;font-weight:500;line-height:1.35;color:var(--texto-2)}
.demo-dica .d-ic{width:1.15rem;height:1.15rem;stroke:var(--azul)}
.demo-dica-cel,.demo-dica-pc,.demo-modo{display:none}
.demo-note .notebook-tela{padding:1.4cqw 1.4cqw 1.8cqw}
.demo-tela{aspect-ratio:16/10;overflow:hidden;border-radius:.4cqw;background:#f6f7f9}
.demo-cel{position:relative;width:100%;aspect-ratio:9/18.6;display:flex;flex-direction:column;border:10px solid var(--moldura);border-radius:2.6rem;background:var(--moldura);box-shadow:var(--sombra);overflow:hidden}
.demo-cel::before{content:"";position:absolute;z-index:3;top:7px;left:50%;width:30%;height:20px;transform:translateX(-50%);border-radius:12px;background:var(--moldura)}
.d-status{flex:none;height:36px;display:flex;align-items:center;justify-content:space-between;padding:4px 20px 0 24px;background:var(--d-topo);color:#fff;font:600 13px/1 var(--sans);border-radius:1.9rem 1.9rem 0 0;transition:background .3s}
.d-sinais{display:flex;align-items:flex-end;gap:2px;height:11px}
.d-sinais i{width:3px;background:currentColor;border-radius:1px}
.d-sinais i:nth-child(1){height:4px}.d-sinais i:nth-child(2){height:6px}.d-sinais i:nth-child(3){height:8px}.d-sinais i:nth-child(4){height:11px}
.d-bat{width:22px;height:11px;margin-left:5px;border:1.5px solid currentColor;border-radius:3px;position:relative}
.d-bat::after{content:"";position:absolute;inset:1.5px 6px 1.5px 1.5px;background:currentColor;border-radius:1px}
.demo-cel-tela{flex:1;min-height:0;display:flex;flex-direction:column;background:#f3f4f7;border-radius:0 0 1.9rem 1.9rem;overflow:hidden}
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
.d-corpo{display:flex;flex-direction:column;min-width:0;min-height:0;container:corpo/inline-size}
.d-barra{display:flex;align-items:center;gap:12px;flex:none;height:52px;padding:0 16px;background:#fff;border-bottom:1px solid var(--d-linha)}
.d-barra strong{font:700 16px var(--titulo);letter-spacing:-.01em;white-space:nowrap}
.d-cont{flex:1;min-height:0;overflow:auto;display:flex;flex-direction:column;gap:10px;padding:12px 16px;scrollbar-width:thin}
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
.d-col{flex:1;min-width:0;display:flex;flex-direction:column;align-items:center;gap:3px}
.d-trilho{flex:1;width:100%;display:flex;align-items:flex-end;justify-content:center}
.d-trilho i{display:block;width:100%;max-width:32px;height:var(--h);border-radius:4px 4px 2px 2px;background:var(--c);transition:height .55s cubic-bezier(.2,.7,.2,1)}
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
.d-tabela{overflow:hidden}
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
.d-baixo .d-etq{white-space:normal;border-radius:8px;align-items:flex-start}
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
.d-linha-cel>span.d-mudo{min-width:0;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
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

/* telas menores: o celular em destaque e um botão para ver no computador */
@media (max-width:1020px){
  .demo-modo{display:flex;gap:.3rem;width:max-content;max-width:100%;margin:0 auto .75rem;padding:.3rem;border:1px solid var(--linha);border-radius:999px;background:#fff}
  .demo-modo button{position:relative;display:inline-flex;align-items:center;gap:.45rem;min-height:44px;padding:0 1.15rem;border:0;border-radius:999px;background:transparent;font:600 .95rem/1 var(--sans);color:var(--texto-2);cursor:pointer}
  .demo-modo button .d-ic{width:1.15rem;height:1.15rem}
  .demo-modo button[aria-pressed="true"]{background:var(--marinho);color:#fff}
  .demo-modo button:focus-visible{outline:2px solid var(--azul);outline-offset:2px}
  .demo-modo .d-novo::after{content:"";position:absolute;top:7px;right:8px;width:9px;height:9px;border-radius:50%;background:var(--verde);box-shadow:0 0 0 2px #fff}
  .demo-dica-cel,.demo[data-modo="pc"] .demo-dica-pc{display:block;max-width:24rem;margin:0 auto 1rem;text-align:center;font-size:.95rem;color:var(--texto-2)}
  .demo[data-modo="pc"] .demo-dica-cel{display:none}
  .demo-palco{grid-template-columns:minmax(0,1fr);justify-items:center}
  .demo-lado .demo-dica{display:none}
  .demo[data-modo="cel"] .demo-note,.demo[data-modo="pc"] .demo-lado{display:none}
  .demo-note{width:90%}
  .demo-lado{width:min(100%,20rem)}
}
@media (min-width:701px){.demo-dica-pc{display:none!important}}
@media (max-width:700px){
  .demo-note{width:94%}
  .demo-tela{aspect-ratio:auto;height:27rem;overflow:auto;overscroll-behavior:contain}
  .demo-tela .d-app{min-width:790px}
}
@media (prefers-reduced-motion:reduce){
  .demo *,.demo *::before,.demo *::after{transition:none!important;animation:none!important}
  .demo .d-pisca{box-shadow:0 0 0 3px rgba(43,89,195,.55)!important}
}
`;

const CASCA = `
<div class="demo-modo" role="group" aria-label="Ver a demonstração no">
  <button type="button" data-a="modo" data-v="cel" aria-pressed="true">${ic('cel')}Celular</button>
  <button type="button" data-a="modo" data-v="pc" aria-pressed="false">${ic('pc')}Computador</button>
</div>
<p class="demo-dica-cel">Toque na tela e depois em Computador: a mudança aparece lá também.</p>
<p class="demo-dica-pc">Arraste a tela para o lado para ver o sistema inteiro.</p>
<div class="demo-palco">
  <div class="notebook demo-note"><div class="notebook-tela"><div class="demo-tela" data-tela="pc" role="group" aria-label="Sistema na versão para computador" tabindex="-1"></div></div><div class="notebook-base"></div></div>
  <div class="demo-lado">
    <p class="demo-dica">${ic('cursor')}Clique no painel e veja no celular</p>
    <div class="demo-cel"><div class="d-status" aria-hidden="true"><span>10:14</span><span class="d-sinais"><i></i><i></i><i></i><i></i><span class="d-bat"></span></span></div><div class="demo-cel-tela" data-tela="cel" role="group" aria-label="Sistema na versão para celular" tabindex="-1"></div></div>
  </div>
</div>
<p class="d-sr" aria-live="polite" data-voz></p>`;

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
  const sel = abas.findIndex((a) => a.getAttribute('aria-selected') === 'true');

  const st = {
    sis: SIS[Math.max(0, sel)],
    modo: 'cel',
    vendas: { menu: 'painel', per: 'mes', vend: null, prod: null },
    estoque: { menu: 'pedidos', q: '', stf: 'todos', pedidos: PEDIDOS_E.map((p) => ({ ...p })), repor: {} },
    agenda: { dia: 1, prof: 'todos', sel: null, novos: {}, aviso: '' },
  };
  let valores = {}, pagAnterior = '';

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
      // A seta do dia fica desativada no primeiro e no último dia: o foco vai para o dia escolhido, sem se perder.
      if (el && el.disabled) el = telas[foco.t].querySelector(`[data-k="dia-${s.dia}"]`);
      if (el) {
        el.focus({ preventScroll: true });
        if (foco.s != null && el.setSelectionRange) try { el.setSelectionRange(foco.s, foco.e); } catch (x) { /* nada */ }
      } else telas[foco.t].focus({ preventScroll: true });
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
    pagAnterior = pag;
    faixas();
    if (op.k) espelhar(op.k, op.origem);
  }

  // Faixa de abas que não cabe: sombra na borda e uma setinha mostram que ela rola para o lado.
  function faixas() {
    raiz.querySelectorAll('.d-faixa').forEach((f) => {
      const a = f.firstElementChild;
      f.classList.toggle('d-mais-esq', a.scrollLeft > 2);
      f.classList.toggle('d-mais-dir', a.scrollWidth - a.clientWidth - a.scrollLeft > 2);
    });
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

  // Mostra na outra tela onde a mudança aconteceu: um brilho rápido e, se preciso, rola até lá.
  function espelhar(k, origem) {
    const alvos = origem ? [origem === 'pc' ? 'cel' : 'pc'] : ['pc', 'cel'];
    for (const t of alvos) {
      const el = telas[t].querySelector(`[data-k="${k}"]`);
      const alvo = (el && el.closest('label')) || el || telas[t].closest('.demo-cel, .notebook-tela');
      alvo.classList.remove('d-pisca'); void alvo.offsetWidth; alvo.classList.add('d-pisca');
      setTimeout(() => alvo.classList.remove('d-pisca'), 1300);
      const sc = el && el.closest('[data-rolar]');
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

  function acao(a, val, origem, k) {
    if (a === 'modo') {
      st.modo = val;
      raiz.querySelector(`.demo-modo [data-v="${val}"]`).classList.remove('d-novo');
      render();
      return;
    }
    const s = st[st.sis];
    switch (a) {
      case 'menu': s.menu = val; k = 'menu-' + val; break;
      case 'per': s.per = val; break;
      case 'vend': s.vend = s.vend === val ? null : val; k = 'vend-' + val; break;
      case 'prod': s.prod = s.prod === val ? null : val; k = 'prod-' + val; break;
      case 'stf': s.stf = val; break;
      case 'repor': {
        s.repor[val] = true;
        falar(`Compra de ${PRODUTOS_E.find((p) => p.id === val).nome} pedida ao fornecedor.`);
        break;
      }
      case 'prof': s.prof = val; break;
      case 'dia': {
        const d = Math.max(0, Math.min(DIAS.length - 1, +val));
        if (d === s.dia) return;
        s.dia = d; s.sel = null; s.aviso = ''; k = 'dia-' + d;
        break;
      }
      case 'slot': s.sel = s.sel === val ? null : val; s.aviso = ''; k = 'slot-' + val; break;
      case 'confirmar': {
        if (!s.sel) return;
        const c = s.sel;
        s.novos[c] = 'aguardando'; s.sel = null; s.aviso = 'marcado'; k = 'slot-' + c;
        falar(AVISOS.marcado);
        // A aluna "responde" o lembrete pouco depois, como faria no WhatsApp.
        setTimeout(() => {
          if (s.novos[c] !== 'aguardando') return;
          s.novos[c] = 'confirmado'; s.aviso = 'confirmou';
          falar(AVISOS.confirmou);
          if (st.sis === 'agenda') render({ k: 'slot-' + c });
        }, 2200);
        break;
      }
      case 'desmarcar': {
        if (!s.sel) return;
        delete s.novos[s.sel]; k = 'slot-' + s.sel; s.sel = null; s.aviso = 'desmarcado';
        falar(AVISOS.desmarcado);
        break;
      }
      default: return;
    }
    render({ k, origem });
  }

  raiz.addEventListener('click', (e) => {
    const m = e.target.closest('[data-mais]');
    if (m) {
      const a = m.parentElement.firstElementChild;
      a.scrollBy({ left: a.clientWidth * 0.7, behavior: calmo.matches ? 'auto' : 'smooth' });
      return;
    }
    const b = e.target.closest('button[data-a]');
    if (!b || !raiz.contains(b) || b.disabled) return;
    const t = b.closest('[data-tela]');
    acao(b.dataset.a, b.dataset.v, t && t.dataset.tela, b.dataset.k);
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
  raiz.addEventListener('scroll', (e) => { if (e.target.closest && e.target.closest('.d-faixa')) faixas(); }, true);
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
    if (n && n !== st.sis) { st.sis = n; render(); }
  });
  render();
}
