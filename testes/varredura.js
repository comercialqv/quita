#!/usr/bin/env node
// Varredura automática do Quita: abre o site com dados fictícios, passa por todas as telas
// em vários tamanhos de tela e procura: erros de JavaScript, texto sobreposto, texto cortado,
// rolagem lateral, botões pequenos demais para o dedo, telas vazias/sem função e meses errados.
// Uso: node testes/varredura.js [--hoje=2026-12-01] [--saida=testes/saida] [--so=celular]
'use strict';
const path = require('path'), fs = require('fs'), http = require('http');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const gerar = require('./dados-ficticios');

const arg = (k, d) => { const a = process.argv.find(x => x.startsWith('--' + k + '=')); return a ? a.split('=')[1] : d; };
const RAIZ = path.resolve(__dirname, '..');
const SAIDA = path.resolve(RAIZ, arg('saida', 'testes/saida'));
const HOJE = arg('hoje', '2026-12-01');
const SO = arg('so', '');
fs.mkdirSync(SAIDA, { recursive: true });

const TAMANHOS = [
  { nome: 'celular-360', w: 360, h: 740, mobile: true },
  { nome: 'celular-390', w: 390, h: 844, mobile: true },
  { nome: 'tablet-768', w: 768, h: 1024, mobile: true },
  { nome: 'notebook-1366', w: 1366, h: 768, mobile: false },
].filter(t => !SO || (SO === 'celular' ? t.mobile && t.w < 500 : t.nome.includes(SO)));
const TELAS = ['hoje', 'parcelamentos', 'guias', 'anexar', 'envios', 'planilha', 'rodadas', 'clientes', 'config', 'mais'];

function servidor() {
  const tipos = { '.html': 'text/html; charset=utf-8', '.js': 'text/javascript; charset=utf-8', '.json': 'application/json' };
  return new Promise(ok => {
    const s = http.createServer((q, r) => {
      let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html';
      const p = path.join(RAIZ, f);
      if (!p.startsWith(RAIZ) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); }
      r.writeHead(200, { 'Content-Type': tipos[path.extname(p)] || 'application/octet-stream' }); fs.createReadStream(p).pipe(r);
    }).listen(0, () => ok(s));
  });
}

// roda dentro da página: procura problemas visuais na tela atual
function inspecionar(mobile) {
  const W = innerWidth, achados = [];
  const visivel = el => { if (el.closest('.sr, [aria-hidden="true"]')) return false; const dt = el.closest('details:not([open])'); if (dt && !el.closest('summary')) return false; const s = getComputedStyle(el); if (s.visibility === 'hidden' || s.display === 'none' || +s.opacity === 0) return false; const r = el.getBoundingClientRect(); return r.width > 1 && r.height > 1; };
  const nome = el => (el.id ? '#' + el.id : '') + (el.className && typeof el.className === 'string' ? '.' + el.className.trim().split(/\s+/).slice(0, 2).join('.') : '') + ' "' + (el.innerText || el.value || el.getAttribute('aria-label') || '').trim().replace(/\s+/g, ' ').slice(0, 40) + '"';
  const dentroDeRolagem = el => { for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (/(auto|scroll)/.test(s.overflowX) && p.scrollWidth > p.clientWidth + 1) return true; } return false; };
  // retângulo realmente visível: corta pelo que os pais com overflow escondem
  const recorte = el => { const r = el.getBoundingClientRect(); let x1 = r.left, y1 = r.top, x2 = r.right, y2 = r.bottom; for (let p = el.parentElement; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p); if (s.overflowX !== 'visible' || s.overflowY !== 'visible') { const q = p.getBoundingClientRect(); x1 = Math.max(x1, q.left); y1 = Math.max(y1, q.top); x2 = Math.min(x2, q.right); y2 = Math.min(y2, q.bottom); } } return { left: x1, top: y1, right: x2, bottom: y2 }; };
  const escondidoPorPai = el => { const r = recorte(el); return r.right - r.left < 1 || r.bottom - r.top < 1; };
  // 1. rolagem lateral da página inteira
  const sw = document.documentElement.scrollWidth; if (sw > W + 1) achados.push({ tipo: 'rolagem-lateral', det: 'página com ' + sw + 'px numa tela de ' + W + 'px' });
  // 2. elementos de texto: sobreposição e corte
  const folhas = [];
  document.querySelectorAll('body *').forEach(el => {
    if (/^(SCRIPT|STYLE|SVG|PATH|svg|path|OPTION)$/.test(el.tagName) || el.closest('svg') || el.closest('.demo')) return;
    const temTexto = [...el.childNodes].some(n => n.nodeType === 3 && n.textContent.trim()) || /^(INPUT|SELECT|TEXTAREA|BUTTON)$/.test(el.tagName);
    if (!temTexto || !visivel(el) || escondidoPorPai(el)) return;
    const r = recorte(el); if (r.bottom < 0 || r.top > innerHeight * 3) return;
    const rs = getComputedStyle(el).display === 'inline' ? [...el.getClientRects()].map(q => ({ left: Math.max(q.left, r.left), top: Math.max(q.top, r.top), right: Math.min(q.right, r.right), bottom: Math.min(q.bottom, r.bottom) })) : [r];
    rs.forEach(q => folhas.push({ el, r: q }));
    const s = getComputedStyle(el);
    if (el.scrollWidth > el.clientWidth + 2 && s.overflowX === 'hidden' && s.textOverflow !== 'ellipsis' && !/^(INPUT|SELECT|TEXTAREA)$/.test(el.tagName)) achados.push({ tipo: 'texto-cortado', det: nome(el) });
    if (r.right > W + 1 && !dentroDeRolagem(el) && !el.closest('.gaveta[aria-hidden="true"]')) achados.push({ tipo: 'fora-da-tela', det: nome(el) + ' termina em ' + Math.round(r.right) + 'px' });
  });
  const fixo = el => { for (let p = el; p && p !== document.body; p = p.parentElement) { const s = getComputedStyle(p).position; if (s === 'fixed' || s === 'sticky') return p; } return null; };
  for (let i = 0; i < folhas.length; i++) for (let j = i + 1; j < folhas.length; j++) {
    const a = folhas[i], b = folhas[j];
    if (a.el === b.el || a.el.contains(b.el) || b.el.contains(a.el)) continue;
    const fa = fixo(a.el), fb = fixo(b.el); if (fa !== fb) continue; // camadas fixas (barra inferior, toasts) se cruzam com o conteúdo de propósito
    const x = Math.min(a.r.right, b.r.right) - Math.max(a.r.left, b.r.left), y = Math.min(a.r.bottom, b.r.bottom) - Math.max(a.r.top, b.r.top);
    if (x > 3 && y > 3) achados.push({ tipo: 'sobreposicao', det: nome(a.el) + ' × ' + nome(b.el) });
  }
  // 3. alvos de toque
  if (mobile) document.querySelectorAll('button, a[href], input[type=checkbox], select, [role=button]').forEach(el => {
    if (!visivel(el) || escondidoPorPai(el) || el.closest('.demo')) return; const r = el.getBoundingClientRect();
    if (r.top > innerHeight * 3) return;
    const alvo = el.closest('label') ? el.closest('label').getBoundingClientRect() : r; if (alvo.height < 24 || alvo.width < 24) achados.push({ tipo: 'toque-pequeno', det: nome(el) + ' ' + Math.round(r.width) + '×' + Math.round(r.height) });
  });
  // 4. telas sem função
  const txt = document.getElementById('conteudo').innerText;
  if (/entra na próxima fase/.test(txt)) achados.push({ tipo: 'tela-sem-funcao', det: txt.slice(0, 80) });
  if (/undefined|NaN|\[object Object\]|null\/|Invalid Date/.test(document.body.innerText)) achados.push({ tipo: 'texto-quebrado', det: (document.body.innerText.match(/.{0,30}(undefined|NaN|\[object Object\]|null\/|Invalid Date).{0,30}/) || [''])[0] });
  // tira duplicatas
  const vistos = {}; return achados.filter(a => { const k = a.tipo + a.det; if (vistos[k]) return false; vistos[k] = 1; return true; });
}

(async () => {
  const srv = await servidor(), porta = srv.address().port;
  const navegador = await chromium.launch({ executablePath: process.env.CHROME || (fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined) });
  const relatorio = { hoje: HOJE, quando: new Date().toISOString(), telas: [] };
  const comp = HOJE.slice(0, 7);
  for (const t of TAMANHOS) {
    const ctx = await navegador.newContext({ viewport: { width: t.w, height: t.h }, isMobile: t.mobile, hasTouch: t.mobile, deviceScaleFactor: 1, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
    const fix = gerar({ hoje: HOJE, competencia: comp, meses: 12 });
    const pAnt = gerar({ hoje: HOJE, competencia: (() => { const [a, m] = comp.split('-').map(Number); return m === 1 ? (a - 1) + '-12' : a + '-' + String(m - 1).padStart(2, '0'); })() }).painel;
    const paineis = { [comp]: fix.painel, [pAnt.competencia]: pAnt };
    await ctx.addInitScript(({ fix, hoje }) => {
      window.__RPC = { meu_papel: 'admin' };
      window.__FIX = { clientes: fix.clientes, parcelamentos: fix.parcelamentos, anotacoes: fix.anotacoes, envio_status: [], config: fix.config, painel: [] };
      try { localStorage.setItem('quita.reguaDia', hoje); } catch (e) { }
    }, { fix, hoje: HOJE });
    const page = await ctx.newPage();
    await page.clock.install({ time: new Date(HOJE + 'T15:00:00-03:00') });
    const erros = [];
    page.on('pageerror', e => erros.push('JS: ' + e.message));
    page.on('console', m => { if (m.type() === 'error' && !/favicon|ERR_FILE_NOT_FOUND|ERR_FAILED|404/.test(m.text())) erros.push('console: ' + m.text()); });
    await page.route('**/vendor/supabase-*.js', r => r.fulfill({ path: path.join(__dirname, 'supabase-falso.js'), contentType: 'text/javascript' }));
    await page.route('https://script.google.com/**', async r => {
      const b = JSON.parse(r.request().postData() || '{}'), fn = b.fn, a = b.args || [];
      const resp = /quitaPainel|quitaSincronizar/.test(fn) ? (paineis[a[0]] || Object.assign({}, fix.painel, { competencia: a[0] || comp, fila: [], envios: [] })) : { ok: true, lidas: 0, linha: 1 };
      await r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, r: resp }) });
    });
    await page.route(/^https?:\/\/(?!127\.0\.0\.1|localhost|script\.google\.com).*/, r => r.abort());
    for (const tela of TELAS) {
      if (tela === 'mais' && !t.mobile) continue;
      const ant = erros.length;
      await page.goto(`http://127.0.0.1:${porta}/index.html?tela=${tela}`);
      await page.waitForFunction(() => window.VM && window.S && S.estado === 'completo', null, { timeout: 8000 }).catch(() => erros.push('não carregou a tela ' + tela));
      if (tela === 'planilha') await page.waitForFunction(() => window.BASE && BASE.ok, null, { timeout: 8000 }).catch(() => erros.push('Planilha não carregou a base'));
      await page.waitForTimeout(350);
      const ach = await page.evaluate(inspecionar, t.mobile);
      const extra = await page.evaluate(() => ({ comp: VM && VM.competencia, nAnot: window.BASE && BASE.ok ? Object.values(BASE.anot).reduce((s, o) => s + Object.keys(o).length, 0) : null, nFix: window.__FIX.anotacoes.length }));
      if (extra.nAnot != null && extra.nAnot < extra.nFix) ach.push({ tipo: 'dados-perdidos', det: 'Planilha carregou ' + extra.nAnot + ' de ' + extra.nFix + ' anotações (limite de 1000 linhas do Supabase)' });
      if (extra.comp && extra.comp !== comp) ach.push({ tipo: 'mes-errado', det: 'abriu em ' + extra.comp + ', hoje é ' + comp });
      const arq = `${t.nome}-${tela}.png`;
      await page.screenshot({ path: path.join(SAIDA, arq), fullPage: tela !== 'planilha' });
      relatorio.telas.push({ tamanho: t.nome, tela, achados: ach, erros: erros.slice(ant), print: arq });
    }
    // interações que abrem camadas: menu do mês, exportar Excel, busca, gaveta
    const interacoes = [
      ['menu-competencia', 'hoje', async () => { await page.click('[data-acao="competencia"]'); }],
      ['exportar-excel', 'planilha', async () => { await page.waitForFunction(() => BASE.ok); await page.evaluate(() => { document.querySelector('[data-pl-acao="exportar"]').click(); }); }],
      ['busca', 'hoje', async () => { await page.evaluate(() => abrirBusca()); await page.keyboard.type('alv'); }],
      ['gaveta-envio', 'envios', async () => { await page.evaluate(() => { const l = document.querySelector('button[data-env]'); if (l) l.click(); else throw new Error('sem envio para abrir'); }); }],
      ['gaveta-cliente', 'clientes', async () => { await page.evaluate(() => { const l = document.querySelector('[data-cli]'); if (l) l.click(); else throw new Error('sem cliente'); }); }],
      ['tema-claro-hoje', 'hoje', async () => { await page.evaluate(() => { document.querySelector('[data-acao="tema"]') ? document.querySelector('[data-acao="tema"]').click() : (document.documentElement.dataset.theme = 'claro'); }); }],
      ['novo-parcelamento', 'planilha', async () => { await page.waitForFunction(() => BASE.ok); await page.click('[data-pl-acao="novo"]'); }],
      ['gaveta-parcelamento', 'parcelamentos', async () => { await page.evaluate(() => { const l = document.querySelector('tr[data-parc]'); if (l) l.click(); else throw new Error('sem parcelamento para abrir'); }); }],
    ];
    for (const [nomeI, tela, acao] of interacoes) {
      const ant = erros.length;
      await page.goto(`http://127.0.0.1:${porta}/index.html?tela=${tela}`);
      await page.waitForFunction(() => window.VM && S.estado === 'completo', null, { timeout: 8000 }).catch(() => { });
      try { await acao(); } catch (e) { erros.push('interação ' + nomeI + ': ' + e.message.split('\n')[0]); }
      await page.waitForTimeout(400);
      const ach = await page.evaluate(inspecionar, t.mobile);
      const arq = `${t.nome}-x-${nomeI}.png`;
      await page.screenshot({ path: path.join(SAIDA, arq) });
      relatorio.telas.push({ tamanho: t.nome, tela: 'interação: ' + nomeI, achados: ach, erros: erros.slice(ant), print: arq });
    }
    await ctx.close();
  }
  await navegador.close(); srv.close();
  fs.writeFileSync(path.join(SAIDA, 'relatorio.json'), JSON.stringify(relatorio, null, 1));
  // resumo legível
  const porTipo = {}; let n = 0;
  relatorio.telas.forEach(x => { x.achados.forEach(a => { porTipo[a.tipo] = (porTipo[a.tipo] || 0) + 1; n++; }); x.erros.forEach(() => { porTipo.erro_js = (porTipo.erro_js || 0) + 1; n++; }); });
  console.log('Varredura de ' + HOJE + ': ' + n + ' achado(s) em ' + relatorio.telas.length + ' telas.', JSON.stringify(porTipo));
  relatorio.telas.forEach(x => { if (!x.achados.length && !x.erros.length) return; console.log('\n■ ' + x.tamanho + ' · ' + x.tela); x.erros.forEach(e => console.log('   ERRO ' + e)); x.achados.slice(0, 12).forEach(a => console.log('   ' + a.tipo + ': ' + a.det)); if (x.achados.length > 12) console.log('   … +' + (x.achados.length - 12)); });
  process.exitCode = n ? 1 : 0;
})();
