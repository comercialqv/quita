#!/usr/bin/env node
// Testes de funcionamento do Quita (com dados fictícios, sem tocar no banco real).
// Cobre: virada de mês, mês passado/futuro, Excel com meses escolhidos, Planilha com mais de 1000 anotações,
// perfis (admin/operador/leitura) e botões sem ação.
// Uso: node testes/funcional.js
'use strict';
const path = require('path'), fs = require('fs'), http = require('http');
const { chromium } = require(process.env.PLAYWRIGHT || 'playwright');
const gerar = require('./dados-ficticios');
const RAIZ = path.resolve(__dirname, '..');
let falhas = 0, ok = 0;
const conf = (cond, nome, det) => { if (cond) { ok++; console.log('  ✓ ' + nome); } else { falhas++; console.log('  ✗ ' + nome + (det ? ' — ' + det : '')); } };

function servidor() {
  return new Promise(res => { const s = http.createServer((q, r) => { let f = decodeURIComponent(q.url.split('?')[0]); if (f === '/') f = '/index.html'; const p = path.join(RAIZ, f); if (!p.startsWith(RAIZ) || !fs.existsSync(p)) { r.writeHead(404); return r.end(); } r.writeHead(200, { 'Content-Type': p.endsWith('.html') ? 'text/html; charset=utf-8' : 'text/javascript' }); fs.createReadStream(p).pipe(r); }).listen(0, () => res(s)); });
}
const mesAnt = c => { const [a, m] = c.split('-').map(Number); return m === 1 ? (a - 1) + '-12' : a + '-' + String(m - 1).padStart(2, '0'); };

async function abrir(nav, porta, op) {
  op = Object.assign({ agora: '2026-12-01T15:00:00-03:00', tela: 'hoje', papel: 'admin', w: 1366, h: 900 }, op);
  const hoje = op.agora.slice(0, 10), comp = hoje.slice(0, 7);
  const fix = gerar({ hoje, competencia: comp, meses: 12 });
  const paineis = {}; [comp, mesAnt(comp), mesAnt(mesAnt(comp)), '2026-12', '2026-11'].forEach(m => { paineis[m] = gerar({ hoje, competencia: m }).painel; });
  const ctx = await nav.newContext({ viewport: { width: op.w, height: op.h }, acceptDownloads: true, locale: 'pt-BR', timezoneId: 'America/Sao_Paulo' });
  await ctx.addInitScript(({ fix, papel }) => {
    window.__FIX = { clientes: fix.clientes, parcelamentos: fix.parcelamentos, anotacoes: fix.anotacoes, envio_status: [], config: fix.config, painel: [] };
    window.__RPC = { meu_papel: papel };
  }, { fix, papel: op.papel });
  const page = await ctx.newPage(), erros = [];
  await page.clock.install({ time: new Date(op.agora) });
  page.on('pageerror', e => erros.push(e.message));
  await page.route('**/vendor/supabase-*.js', r => r.fulfill({ path: path.join(__dirname, 'supabase-falso.js'), contentType: 'text/javascript' }));
  await page.route('https://script.google.com/**', async r => {
    const b = JSON.parse(r.request().postData() || '{}'), a = b.args || [];
    (page.__chamadas = page.__chamadas || []).push(b.fn);
    const resp = /quitaPainel|quitaSincronizar/.test(b.fn) ? (paineis[a[0] || comp] || gerar({ hoje, competencia: a[0] || comp }).painel) : { ok: true };
    await r.fulfill({ contentType: 'application/json', body: JSON.stringify({ ok: true, r: resp }) });
  });
  await page.route(/^https?:\/\/(?!127\.0\.0\.1|script\.google\.com).*/, r => r.abort());
  await page.goto(`http://127.0.0.1:${porta}/index.html?tela=${op.tela}`);
  await page.waitForFunction(() => window.VM && S.estado === 'completo', null, { timeout: 8000 });
  await page.waitForTimeout(200);
  return { page, ctx, erros, fix };
}

(async () => {
  const srv = await servidor(), porta = srv.address().port;
  const nav = await chromium.launch({ executablePath: fs.existsSync('/usr/bin/google-chrome') ? '/usr/bin/google-chrome' : undefined });

  console.log('\n1. Mês aberto e virada do mês');
  { const { page, ctx, erros } = await abrir(nav, porta, { agora: '2026-12-01T09:00:00-03:00' });
    conf(await page.evaluate(() => VM.competencia) === '2026-12', 'abre no mês corrente (dez/2026)');
    await page.click('[data-acao="competencia"]');
    const itens = await page.$$eval('.menu-comp [data-comp]', b => b.map(x => x.getAttribute('data-comp')));
    conf(itens[0] === '2026-12' && itens.includes('2026-11'), 'menu do mês tem dezembro no topo e novembro logo abaixo', itens.join(','));
    await page.click('[data-comp="2026-11"]'); await page.waitForFunction(() => VM && VM.competencia === '2026-11');
    const tit = await page.textContent('.manchete');
    conf(/Mês encerrado/.test(tit) && !/Prazo em 26 dias/.test(tit), 'novembro aberto em dezembro mostra "Mês encerrado", não "Prazo em 26 dias"', tit.trim());
    conf(!(await page.$('.regua-mes .marcas span:has-text("hoje")')), 'régua de novembro não marca "hoje"');
    conf(!erros.length, 'sem erro de JavaScript', erros.join(' | ')); await ctx.close(); }
  { const { page, ctx } = await abrir(nav, porta, { agora: '2026-11-30T23:58:00-03:00' });
    conf(await page.evaluate(() => VM.competencia) === '2026-11', 'aberto em 30/11 às 23:58 mostra novembro');
    await page.clock.fastForward('05:00');
    await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.waitForFunction(() => VM && VM.competencia === '2026-12', null, { timeout: 5000 }).catch(() => { });
    conf(await page.evaluate(() => VM && VM.competencia) === '2026-12', 'com o Quita aberto, à meia-noite passa sozinho para dezembro');
    await ctx.close(); }
  { const { page, ctx } = await abrir(nav, porta, { agora: '2026-12-31T23:58:00-03:00' });
    await page.clock.fastForward('05:00'); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange')));
    await page.waitForFunction(() => VM && VM.competencia === '2027-01', null, { timeout: 5000 }).catch(() => { });
    conf(await page.evaluate(() => VM && VM.competencia) === '2027-01', 'virada de ano: 31/12 → janeiro/2027');
    await page.click('[data-acao="competencia"]');
    const it2 = await page.$$eval('.menu-comp [data-comp]', b => b.map(x => x.getAttribute('data-comp')));
    conf(it2[0] === '2027-01' && it2[1] === '2026-12', 'menu em janeiro mostra jan/2027 e dez/2026', it2.join(','));
    await ctx.close(); }
  { const { page, ctx } = await abrir(nav, porta, { agora: '2026-11-30T23:58:00-03:00' });
    await page.click('[data-acao="competencia"]'); await page.click('[data-comp="2026-10"]'); await page.waitForFunction(() => VM && VM.competencia === '2026-10');
    await page.clock.fastForward('05:00'); await page.evaluate(() => document.dispatchEvent(new Event('visibilitychange'))); await page.waitForTimeout(500);
    conf(await page.evaluate(() => VM.competencia) === '2026-10', 'se a pessoa escolheu outubro à mão, a virada não troca o mês dela');
    await ctx.close(); }

  console.log('\n2. Planilha e Excel');
  { const { page, ctx, fix } = await abrir(nav, porta, { tela: 'planilha' });
    await page.waitForFunction(() => BASE.ok, null, { timeout: 8000 });
    const n = await page.evaluate(() => Object.values(BASE.anot).reduce((s, o) => s + Object.keys(o).length, 0));
    conf(fix.anotacoes.length > 1000 && n === fix.anotacoes.length, 'Planilha carrega todas as ' + fix.anotacoes.length + ' anotações (mais de 1000)', 'carregou ' + n);
    const rot = await page.$eval('[data-pl-f="meses"] option[value="1"]', o => o.textContent);
    conf(rot === 'Só dez/26', 'seletor de meses diz o mês: "' + rot + '"');
    await page.click('[data-pl-acao="exportar"]');
    const pres = await page.$$eval('[data-exp-mrel]', b => b.map(x => x.textContent));
    conf(pres[0] === 'Só dez/26', 'Excel: atalho do mês aberto é "Só dez/26"', pres.join(','));
    const disp = await page.$$eval('[data-exp-mes]', b => b.map(x => x.getAttribute('data-exp-mes')));
    conf(disp[0] === '2026-12' && disp.includes('2026-11') && disp.length >= 12, 'Excel: dá para escolher dezembro, novembro e os outros meses um a um (' + disp.length + ' meses)');
    await page.click('[data-exp-mrel="3"]');
    let res = await page.textContent('.exp-resumo'); conf(/out\/26 · nov\/26 · dez\/26/.test(res), 'Excel: "Últimos 3" = out, nov, dez', res);
    await page.click('summary[data-exp-vermeses]').catch(() => { });
    await page.uncheck('[data-exp-mes="2026-10"]');
    res = await page.textContent('.exp-resumo'); conf(/nov\/26 · dez\/26/.test(res) && !/out\/26/.test(res), 'Excel: desmarcar outubro deixa só nov e dez', res);
    const [dl] = await Promise.all([page.waitForEvent('download'), page.click('[data-exp-baixar]')]);
    const arq = path.join('/tmp', 'quita-teste.xlsx'); await dl.saveAs(arq);
    const { execSync } = require('child_process');
    let xml = ''; try { xml = execSync(`unzip -p ${arq} xl/worksheets/sheet1.xml`).toString(); } catch (e) { }
    conf(/nov\/26/.test(xml) && /dez\/26/.test(xml) && !/out\/26/.test(xml), 'Excel baixado tem as colunas nov/26 e dez/26 (e não out/26)');
    // muda o mês no topo: o atalho relativo acompanha
    await page.click('[data-acao="fecharGaveta"]').catch(() => { });
    await ctx.close(); }

  console.log('\n3. Perfis de acesso');
  for (const papel of ['operador', 'leitura']) {
    const { page, ctx } = await abrir(nav, porta, { papel, tela: 'planilha' });
    await page.waitForFunction(() => BASE.ok && document.body.getAttribute('data-papel'), null, { timeout: 8000 });
    conf(await page.evaluate(() => document.body.getAttribute('data-papel')) === papel, papel + ': perfil lido do banco');
    conf(await page.$eval('[data-pl-acao="novo"]', b => getComputedStyle(b).display === 'none'), papel + ': botão "Novo parcelamento" escondido');
    await page.evaluate(() => { const td = document.querySelector('td.ed[data-ed*="|tipo"], td.ed:not([data-ed*="|m:"])'); td.click(); });
    conf(!(await page.evaluate(() => !!EDIT)), papel + ': não consegue editar cadastro na Planilha');
    await page.evaluate(() => { const td = document.querySelector('td.ed[data-ed*="|m:"]'); td && td.click(); });
    const editMes = await page.evaluate(() => !!EDIT);
    conf(papel === 'operador' ? editMes : !editMes, papel + (papel === 'operador' ? ': consegue anotar o mês' : ': não consegue anotar o mês'));
    await page.goto(page.url().replace('tela=planilha', 'tela=hoje')); await page.waitForFunction(() => window.VM && S.estado === 'completo' && document.body.getAttribute('data-papel'));
    const rodar = await page.$$eval('[data-acao="rodar"]', b => b.filter(x => getComputedStyle(x).display !== 'none').length);
    conf(rodar === 0, papel + ': não vê "Rodar agora" (consulta paga no Serpro)');
    const antes = (page.__chamadas || []).filter(f => f === 'quitaEnviar').length;
    await page.evaluate(() => { const b = [...document.querySelectorAll('[data-linha]')].find(b => VM.fila.some(x => x.id === b.getAttribute('data-linha') && x.ac === 'email')); b && b.click(); });
    await page.waitForTimeout(300);
    conf((page.__chamadas || []).filter(f => f === 'quitaEnviar').length === antes, papel + ': não consegue disparar e-mail');
    await ctx.close();
  }

  console.log('\n4. Botões sem ação');
  { const { page, ctx } = await abrir(nav, porta, {});
    const telas = ['hoje', 'parcelamentos', 'guias', 'anexar', 'envios', 'planilha', 'rodadas', 'clientes', 'config'];
    const mortos = [];
    for (const t of telas) {
      await page.goto(page.url().replace(/tela=\w+/, 'tela=' + t)); await page.waitForFunction(() => window.VM && S.estado === 'completo'); await page.waitForTimeout(300);
      const m = await page.$$eval('button', bs => bs.filter(b => { const s = getComputedStyle(b); if (s.display === 'none' || b.closest('.demo,.paleta')) return false; const a = [...b.attributes].some(x => /^data-/.test(x.name)) || b.type === 'submit' || b.closest('[data-pl-ord],[data-pf-ord],label,summary'); return !a; }).map(b => (b.innerText || b.getAttribute('aria-label') || '').trim().slice(0, 40)));
      m.forEach(x => mortos.push(t + ': "' + x + '"'));
    }
    conf(!mortos.length, 'nenhum botão visível sem ação', mortos.slice(0, 8).join(' · '));
    await ctx.close(); }

  await nav.close(); srv.close();
  console.log('\n' + ok + ' ok, ' + falhas + ' falha(s).');
  process.exitCode = falhas ? 1 : 0;
})();
