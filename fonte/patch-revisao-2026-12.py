#!/usr/bin/env python3
# Revisão dez/2026 do Quita: meses, celular, permissões, textos e botões mortos.
import sys
P = sys.argv[1]
s = open(P, encoding='utf-8').read()
n_ok = 0
def troca(a, b, n=1):
    global s, n_ok
    c = s.count(a)
    if c != n:
        sys.exit('ERRO: esperado %d ocorrência(s), achei %d:\n%s' % (n, c, a[:160]))
    s = s.replace(a, b); n_ok += 1

# ───────────────────────── 1. Prazo e régua sempre relativos ao MÊS ABERTO ─────────────────────────
troca("""function diasAte(iso) {""", """// prazo do mês aberto no topo, comparado com hoje (mês passado, atual ou futuro)
function prazoDoMes() {
  var c = VM.competencia, hm = String(VM.hoje || '').slice(0, 7), n = VM.diasMes || new Date(+c.slice(0, 4), +c.slice(5), 0).getDate();
  var limDia = Math.max(1, Math.min(+VM.limite || n, n)), limIso = c + '-' + String(limDia).padStart(2, '0');
  return { n: n, limDia: limDia, limTxt: String(limDia).padStart(2, '0') + '/' + c.slice(5), dias: diasAte(limIso), encerrado: c < hm, futuro: c > hm,
    hojeDia: c === hm ? +VM.hoje.slice(8) : c < hm ? n + 1 : 0 };
}
function diasAte(iso) {""")
troca("""  var falta = VM.esperando - VM.enviados, dias = VM.limite - +VM.hoje.slice(8);
  var lim = String(VM.limite).padStart(2, '0') + '/' + VM.competencia.slice(5);
  var tit = falta ? plural(falta, 'cliente sem guia enviada.', 'clientes sem guia enviada.') + ' <span class="t3">' + (dias > 1 ? 'Prazo em ' + dias + ' dias.' : dias === 1 ? 'Prazo amanhã.' : dias === 0 ? 'Prazo hoje.' : 'Prazo vencido.') + '</span>'""",
"""  var pz = prazoDoMes(), falta = VM.esperando - VM.enviados, dias = pz.dias, lim = pz.limTxt;
  var tit = falta ? plural(falta, 'cliente sem guia enviada.', 'clientes sem guia enviada.') + ' <span class="t3">' + (pz.encerrado ? 'Mês encerrado; o prazo era ' + lim + '.' : dias > 1 ? 'Prazo em ' + dias + ' dias.' : dias === 1 ? 'Prazo amanhã.' : dias === 0 ? 'Prazo hoje.' : 'Prazo vencido em ' + lim + '.') + '</span>'""")
troca("""  var n = VM.diasMes, hoje = +VM.hoje.slice(8), lim = VM.limite;""",
      """  var pz = prazoDoMes(), n = pz.n, hoje = pz.hojeDia, lim = pz.limDia, noMes = hoje >= 1 && hoje <= n;""")
troca("""role="img" aria-label="Dia ' + hoje + ' de ' + n + '. Data limite dia ' + lim + '. '""",
      """role="img" aria-label="' + (noMes ? 'Dia ' + hoje + ' de ' + n + '. ' : pz.encerrado ? 'Mês encerrado. ' : 'Mês ainda não começou. ') + 'Data limite dia ' + lim + '. '""")
troca("""'<div class="marcas"><span style="left:' + pos(hoje) + ';color:var(--accent-fg)">hoje</span>""",
      """'<div class="marcas">' + (noMes ? '<span style="left:' + pos(hoje) + ';color:var(--accent-fg)">hoje</span>' : '') + '""")

# ───────────────────────── 2. Excel: meses escolhidos de verdade (não só "últimos N") ─────────────────────────
troca("""    (x.colunas.indexOf('mes') >= 0 ? '<label class="campo" style="margin-top:10px"><span class="sr">Quantos meses</span><select data-exp-meses>' + [1, 2, 3, 6, 12].map(function (k) { return '<option value="' + k + '"' + (x.meses === k ? ' selected' : '') + '>' + (k === 1 ? 'Só ' + mesCurto(mesBase()) : 'Últimos ' + k + ' meses') + '</option>'; }).join('') + '</select></label>' : '') + '</div>' +""",
      """    (x.colunas.indexOf('mes') >= 0 ? blocoMesesExport(x) : '') + '</div>' +""")
troca("""function linhasExport(x) {""", """// meses que podem ir para o Excel: últimos 12 até o mês atual (ou o aberto, se for à frente) + todo mês que tenha anotação
function mesesDisponiveis() {
  var o = {}, topo = mesAtualCli() > mesBase() ? mesAtualCli() : mesBase();
  ultimosMeses(topo, 12).forEach(function (m) { o[m] = 0; });
  Object.keys(BASE.anot).forEach(function (id) { Object.keys(BASE.anot[id]).forEach(function (m) { o[m] = (o[m] || 0) + 1; }); });
  return Object.keys(o).sort().reverse().map(function (m) { return [m, o[m]]; });
}
// meses do export: os escolhidos um a um, ou "últimos N" contados a partir do mês aberto no topo
function mesesDoExport(x) {
  if (x.mesesFixos && x.mesesFixos.length) return x.mesesFixos.slice().sort();
  return ultimosMeses(mesBase(), x.meses || 1);
}
function blocoMesesExport(x) {
  var ms = mesesDoExport(x), fixo = !!(x.mesesFixos && x.mesesFixos.length);
  return '<div class="exp-meses"><div class="seg" role="group" aria-label="Meses no Excel">' + [[1, 'Só ' + mesCurto(mesBase())], [2, 'Últimos 2'], [3, 'Últimos 3'], [6, 'Últimos 6'], [12, 'Últimos 12']].map(function (o) {
    return '<button type="button" data-exp-mrel="' + o[0] + '" aria-pressed="' + (!fixo && (x.meses || 1) === o[0]) + '">' + o[1] + '</button>'; }).join('') + '</div>' +
    '<details class="exp-escolher"' + (fixo || x.verMeses ? ' open' : '') + '><summary data-exp-vermeses>Escolher os meses um a um</summary><div class="exp-ck exp-mes-ck">' + mesesDisponiveis().map(function (m) {
      return '<label><input type="checkbox" class="cb" data-exp-mes="' + m[0] + '"' + (ms.indexOf(m[0]) >= 0 ? ' checked' : '') + '><span>' + mesCurto(m[0]) + (m[0] === mesAtualCli() ? ' <span class="t3">· atual</span>' : '') + '</span>' + (m[1] ? '<span class="t3 num" title="anotações neste mês">' + m[1] + '</span>' : '') + '</label>'; }).join('') + '</div></details>' +
    '<p class="t3 exp-resumo">Vão para o Excel: <b>' + ms.map(mesCurto).join(' · ') + '</b>' + (fixo ? '' : ' <span>(acompanha o mês aberto no topo)</span>') + '</p></div>';
}
function linhasExport(x) {""")
troca("""  var md = t.closest('[data-exp-modelo]');""",
      """  var mr = t.closest('[data-exp-mrel]'); if (mr) { x.meses = +mr.getAttribute('data-exp-mrel'); x.mesesFixos = null; x.modeloAtual = ''; return gaveta(); }
  if (t.closest('[data-exp-vermeses]')) { x.verMeses = !x.verMeses; return; }
  var md = t.closest('[data-exp-modelo]');""")
troca("""  if (t.matches('[data-exp-meses]')) { x.meses = +t.value; return; }""",
      """  if (t.matches('[data-exp-meses]')) { x.meses = +t.value; return; }
  if (t.matches('[data-exp-mes]')) { if (!x.mesesFixos) x.mesesFixos = mesesDoExport(x).slice(); x.verMeses = true; tog(x.mesesFixos, t.getAttribute('data-exp-mes'), t.checked); if (!x.mesesFixos.length) { x.mesesFixos = null; x.meses = 1; aviso('Nenhum mês marcado: voltei para ' + mesCurto(mesBase()) + '.'); } return gaveta(); }""")
troca("""var novo = { nome: nome, cats: x.cats, sit: x.sit, paga: x.paga, colunas: x.colunas, meses: x.meses, porTipo: x.porTipo, ordem: x.ordem };""",
      """var novo = { nome: nome, cats: x.cats, sit: x.sit, paga: x.paga, colunas: x.colunas, meses: x.meses, mesesFixos: x.mesesFixos || null, porTipo: x.porTipo, ordem: x.ordem };""")
troca("""  var linhas = linhasExport(x), ms = ultimosMeses(mesBase(), x.meses || 1);""",
      """  var linhas = linhasExport(x), ms = mesesDoExport(x);""")
troca("""colunas: ['empresa', 'cnpj', 'tipo', 'numero', 'adesao', 'situacao', 'paga', 'mes', 'obs'], meses: 1, porTipo: false, ordem: 'empresa' };""",
      """colunas: ['empresa', 'cnpj', 'tipo', 'numero', 'adesao', 'situacao', 'paga', 'mes', 'obs'], meses: 1, mesesFixos: null, porTipo: false, ordem: 'empresa' };""")
# Planilha: o seletor de meses diz QUAL é o mês
troca("""(n === 1 ? 'Só o mês atual' : 'Últimos ' + n + ' meses')""", """(n === 1 ? 'Só ' + mesCurto(mesBase()) : 'Últimos ' + n + ' meses')""")

# ───────────────────────── 3. Planilha lia no máximo 1000 anotações (limite do Supabase) ─────────────────────────
troca("""function carregarBase(forcar) {""", """// lê a tabela inteira em páginas de 1000 (o Supabase corta cada pedido em 1000 linhas)
function lerTudo(tabela, colunas, ordens) {
  var tam = 1000, tudo = [];
  function pagina(de) {
    var q = SB.from(tabela).select(colunas);
    (ordens || []).forEach(function (o) { q = q.order(o[0], o[1] || { ascending: true }); });
    return q.range(de, de + tam - 1).then(function (r) {
      if (r.error) return r;
      tudo = tudo.concat(r.data || []);
      return (r.data || []).length < tam ? { data: tudo, error: null } : pagina(de + tam);
    });
  }
  return pagina(0);
}
function carregarBase(forcar) {""")
troca("""    SB.from('clientes').select('*').order('nome').range(0, 4999),
    SB.from('parcelamentos').select('*').order('linha_planilha', { ascending: true, nullsFirst: false }).range(0, 9999),
    SB.from('anotacoes').select('parcelamento_id,mes,texto').range(0, 49999)""",
      """    lerTudo('clientes', '*', [['nome'], ['id']]),
    lerTudo('parcelamentos', '*', [['linha_planilha', { ascending: true, nullsFirst: false }], ['id']]),
    lerTudo('anotacoes', 'parcelamento_id,mes,texto', [['parcelamento_id'], ['mes']])""")

# ───────────────────────── 4. Virada do mês com o Quita aberto ─────────────────────────
troca("""function entrarNoApp() {""", """// se o Quita ficou aberto e o mês virou, abre o mês novo sozinho (só se a pessoa estava no mês corrente)
function checarVirada() {
  if (!REAL || !VM || !S.mesAuto || document.hidden) return;
  var m = mesAtualCli();
  if (m > S.mesAuto && VM.competencia === S.mesAuto) { S.mesAuto = m; aviso('Virou o mês: abrindo ' + mesExt(m) + '.'); carregar(m); if (BASE.ok) BASE.velho = true; }
}
document.addEventListener('visibilitychange', checarVirada);
setInterval(checarVirada, 5 * 60 * 1000);
function entrarNoApp() {""")
troca("""  document.body.classList.remove('sem-sessao');
  carregar('');""", """  document.body.classList.remove('sem-sessao');
  S.mesAuto = mesAtualCli();
  lerPapel();
  carregar('');""")
troca("""var cp2 = t.closest('[data-comp]'); if (cp2) { S.compAberto = false;""",
      """var cp2 = t.closest('[data-comp]'); if (cp2) { S.compAberto = false; S.mesAuto = cp2.getAttribute('data-comp') === mesAtualCli() ? mesAtualCli() : null; if (BASE.ok) BASE.velho = true;""")
# menu do mês: marca qual é o mês corrente
troca("""'" aria-current="' + (m === VM.competencia) + '">' + esc(mesExt(m)) + '</button>'""",
      """'" aria-current="' + (m === VM.competencia) + '">' + esc(mesExt(m)) + (m === mesAtualCli() ? ' <span class="t3">· atual</span>' : '') + '</button>'""")

# ───────────────────────── 5. Botões que não faziam nada ─────────────────────────
troca("""[{ id: 'erro', tipo: 'risk', texto: VM.erro, acao: 'Tentar agora' }]""", """[{ id: 'erro', tipo: 'risk', texto: VM.erro, acao: 'Tentar agora', fazer: 'recarregar' }]""")
troca("""(a.acao ? '<button class="btn p"' + (a.fazer ? ' data-acao="' + a.fazer + '"' : '') + '>' + esc(a.acao) + '</button>' : '')""",
      """(a.acao && (a.fazer || a.link) ? (a.fazer ? '<button class="btn p" data-acao="' + esc(a.fazer) + '">' : '<button class="btn p" data-abrir="' + esc(a.link) + '">') + esc(a.acao) + '</button>' : '')""")
troca("""  if (ac === 'buscar') return abrirBusca();""", """  if (ac === 'buscar') return abrirBusca();
  if (ac === 'escritorio') { S.tela = 'config'; S.parcAberto = null; S.envAberto = null; S.cliAberto = null; return desenhar(); }""")
# barra inferior do celular: "Mais" fica acesa quando a tela está dentro dele
troca("""    return '<button data-tela="' + t[0] + '"' + (S.tela === t[0] ? ' aria-current="page"' : '') + '>' + ic(t[2]) + t[1] + '</button>';""",
      """    var atual = S.tela === t[0] || (t[0] === 'mais' && /^(planilha|anexar|rodadas|clientes|config)$/.test(S.tela));
    return '<button data-tela="' + t[0] + '"' + (atual ? ' aria-current="page"' : '') + '>' + ic(t[2]) + t[1] + '</button>';""")
# barra de lote no celular: texto curto para caber
troca("""'Enviar ' + plural(ids.length, 'guia', 'guias') + ' por e-mail</button>'""",
      """'<span class="longo">Enviar ' + plural(ids.length, 'guia', 'guias') + ' por e-mail</span><span class="curto">Enviar ' + ids.length + '</span></button>'""")

# ───────────────────────── 6. Textos que ainda falavam da planilha antiga ─────────────────────────
troca("""'<span style="color:var(--warn)">falta na planilha</span>'""", """'<span style="color:var(--warn)">não informada</span>'""")
troca("""'<p class="nota" style="margin:0">Dados da planilha de controle, linha ' + p.linha + '.</p></div>'""",
      """'<p class="nota" style="margin:0">Cadastro do Quita' + (p.linha ? ' · registro ' + p.linha : '') + '.</p></div>'""")
troca("""selo('alerta', 'Dados faltando na planilha',""", """selo('alerta', 'Dados faltando no cadastro',""")
troca("""campo('Empresa (como aparece na coluna B)',""", """campo('Empresa',""")
troca("""campo('Modalidade (como na coluna A)', 'tipo', tipoAtual, ' list="lst-tipo" required autocomplete="off"', 'As opções são as que já existem na planilha.')""",
      """campo('Modalidade', 'tipo', tipoAtual, ' list="lst-tipo" required autocomplete="off"', 'Escolha uma modalidade já usada ou digite uma nova.')""")
troca("""campo('Nome do cliente (coluna B)',""", """campo('Nome do cliente',""")
troca("""aviso(renomeou ? 'Cliente renomeado na planilha, na aba Envio e nas pastas.' : 'Dados do cliente salvos.');""",
      """aviso(renomeou ? 'Cliente renomeado no Quita e nas pastas do Drive.' : 'Dados do cliente salvos.');""")
troca("""aviso('Gravado no controle (linha ' + r.linha + '). Complete a data de adesão.');""", """aviso('Parcelamento confirmado no Quita. Complete a data de adesão.');""")
troca("""aviso('Parcelamento gravado na planilha.');""", """aviso('Parcelamento confirmado.');""")

# ───────────────────────── 7. Perfis: admin, operador, leitura ─────────────────────────
troca("""function iniciarSite() {""", r"""/* ---- perfis de acesso ----
   admin    : tudo
   operador : vê tudo, anota o mês, marca WhatsApp/e-mail como enviado e anexa guias. Não envia e-mail, não roda Serpro,
              não exclui nem mexe em cadastro ou configurações.
   leitura  : só vê.
   A proteção de verdade está no banco (RLS) e no script do Google; aqui a tela só esconde e bloqueia o que o perfil não pode. */
var PAPEL = 'admin', PODE = { editar: true, excluir: true, enviar: true, rodar: true, config: true, anexar: true, marcar: true, anotar: true };
var NOME_PAPEL = { admin: 'Administrador', operador: 'Operador', leitura: 'Somente leitura' };
function definirPapel(p) {
  PAPEL = NOME_PAPEL[p] ? p : 'leitura';
  var adm = PAPEL === 'admin', op = PAPEL === 'operador';
  PODE = { editar: adm, excluir: adm, enviar: adm, rodar: adm, config: adm, anexar: adm || op, marcar: adm || op, anotar: adm || op };
  document.body.setAttribute('data-papel', PAPEL);
  if (VM) desenhar();
}
function lerPapel() {
  if (!SB) return;
  SB.rpc('meu_papel').then(function (r) {
    // função ainda não criada no banco (versão antiga): mantém admin, o banco continua barrando quem não é admin
    if (r.error) return definirPapel(/PGRST202|does not exist|Could not find/i.test(r.error.message || r.error.code || '') ? 'admin' : 'leitura');
    definirPapel(r.data);
  }, function () { definirPapel('leitura'); });
}
var REGRAS_PAPEL = [
  ['enviar', '[data-acao="enviarTodos"],[data-acao="enviarSel"],[data-acao="enviarEsel"],[data-acao="enviarEnv"],[data-acao="testeEnv"],[data-acao="enviarProntos"],[data-acao="selTodos"],[data-acao="outlook"]'],
  ['rodar', '[data-acao="rodar"],[data-acao="rodarTodos"],[data-acao="rodarDeNovo"],[data-acao="rodarAlguns"],[data-acao="confirmaRodada"],[data-acao="gerarGuia"]'],
  ['editar', '[data-acao="novoParc"],[data-acao="novoParcCli"],[data-acao="editarParc"],[data-acao="editarCli"],[data-salvar-parc],[data-acao="salvarCli"],[data-pl-acao="novo"],[data-acao="baixarEmp"],[data-lixo],[data-pl-lote-sel],[data-pl-lote^="canal"],[data-pl-lote^="envio_ativo"],[data-exp-salvarmodelo],[data-exp-apagar]'],
  ['excluir', '[data-pl-acao="excluir"],[data-pl-acao="simExcluir"]'],
  ['config', '[data-salvar]'],
  ['anexar', '[data-acao="abrirAnexar"],[data-anx-arq],[data-acao="lerGuias"],[data-acao="relerEmp"]'],
  ['marcar', '[data-wpp],[data-desfazer],[data-mail-enviado],[data-desfazer-mail]'],
  ['anotar', '[data-pl-lote^="mes:"]']
];
var FRASE_PODE = { enviar: 'enviar e-mails', rodar: 'rodar consultas no Serpro', editar: 'alterar cadastros', excluir: 'excluir', config: 'mudar configurações', anexar: 'anexar guias', marcar: 'marcar envios', anotar: 'anotar o mês' };
function permissaoDo(el) {
  for (var i = 0; i < REGRAS_PAPEL.length; i++) if (el.closest(REGRAS_PAPEL[i][1])) return REGRAS_PAPEL[i][0];
  var ln = el.closest('[data-linha]');
  if (ln && VM && VM.fila) { var x = VM.fila.filter(function (y) { return y.id === ln.getAttribute('data-linha'); })[0]; if (x) return x.ac === 'email' ? 'enviar' : x.ac === 'wpp' ? 'marcar' : x.ac === 'confirmar' ? 'editar' : null; }
  var td = el.closest('td.ed'); if (td) return /\|m:/.test(td.getAttribute('data-ed') || '') ? 'anotar' : 'editar';
  if (el.closest('[data-sit-linha]')) return 'editar';
  return null;
}
function barrarSemPermissao(ev) {
  if (PAPEL === 'admin' || !ev.target || !ev.target.closest) return;
  var need = permissaoDo(ev.target); if (!need || PODE[need]) return;
  ev.preventDefault(); ev.stopImmediatePropagation();
  if (ev.type !== 'keydown') aviso('Seu perfil (' + NOME_PAPEL[PAPEL] + ') não pode ' + FRASE_PODE[need] + '. Peça ao administrador.');
}
document.addEventListener('click', barrarSemPermissao, true);
document.addEventListener('change', barrarSemPermissao, true);
document.addEventListener('keydown', function (ev) { if (ev.key === 'Enter' || ev.key === 'F2') barrarSemPermissao(ev); }, true);
function iniciarSite() {""")
# anexar por arrastar também respeita o perfil
troca("""function anexar(lista) {""", """function anexar(lista) {
  if (!PODE.anexar) return aviso('Seu perfil (' + NOME_PAPEL[PAPEL] + ') não pode anexar guias.');""")
# selo do perfil no topo
troca("""  document.getElementById('topo').innerHTML = h;""",
      """  if (PAPEL !== 'admin') h = h.replace('<div class="dir">', '<div class="dir"><span class="selo neu chip-papel" title="Seu perfil de acesso">' + esc(NOME_PAPEL[PAPEL]) + '</span>');
  document.getElementById('topo').innerHTML = h;""")

# ───────────────────────── 8. CSS: celular, tablet e perfis ─────────────────────────
troca("""@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}""",
"""@media (prefers-reduced-motion:reduce){*,*::before,*::after{animation:none!important;transition:none!important}}
/* ===== revisão dez/2026: celular, tablet, Excel e perfis ===== */
.filtros{min-width:0;max-width:100%}
.seg{max-width:100%;overflow-x:auto;scrollbar-width:none}.seg::-webkit-scrollbar{display:none}
.gm-cab b{display:block;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
.exp-meses{margin-top:10px;display:flex;flex-direction:column;gap:8px}
.exp-escolher summary{cursor:pointer;color:var(--text-2);font-size:var(--t-13);padding:4px 0}
.exp-mes-ck{margin-top:6px}
.exp-resumo{margin:0;font-size:var(--t-12)}.exp-resumo b{color:var(--text-1);font-weight:500}
.lote .curto{display:none}
.chip-papel{white-space:nowrap}
@media (max-width:1180px){.chip-rodada .txt{display:none}}
@media (max-width:1100px){.tab-wrap{overflow-x:auto}}
@media (min-width:761px) and (max-width:1023px){
  .busca{min-width:0;flex:1 1 auto;max-width:260px}.busca kbd{display:none}
  .busca span{overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
}
@media (max-width:1023px){
  .topo .btn.pri .longo{display:none}.topo .btn.pri .curto{display:inline}
  .chip-atual .txt{display:none}
}
@media (max-width:760px){
  .cab-tela>div:last-child:not(:first-child){margin-left:0!important;width:100%;flex-wrap:wrap}
  .cab-tela>div:last-child:not(:first-child)>.btn{flex:1 1 auto;justify-content:center}
  .lote{gap:8px;padding:8px 8px 8px 12px}
  .gm-acoes{flex-wrap:wrap}
}
@media (max-width:420px){.lote .longo{display:none}.lote .curto{display:inline}.lote .t2{display:none}}
@media (max-width:380px){.topo{padding:0 10px;gap:6px}.topo [data-acao="competencia"]{padding:0 8px}.topo .btn.pri{padding:0 10px}}
@media (pointer:coarse){
  .cb{width:24px;height:24px}
  .sel-sit{min-height:34px}
  .btn.p.ico{min-width:36px;min-height:36px}
  .tab th button,.pl-tab th button{min-height:32px}
}
/* perfis sem permissão não veem os botões que não podem usar */
body[data-papel="operador"] [data-acao="rodar"],body[data-papel="operador"] [data-acao="enviarTodos"],body[data-papel="operador"] [data-acao="selTodos"],
body[data-papel="operador"] [data-acao="novoParc"],body[data-papel="operador"] [data-pl-acao="novo"],body[data-papel="operador"] [data-acao="editarParc"],
body[data-papel="operador"] [data-acao="editarCli"],body[data-papel="operador"] [data-pl-acao="excluir"],body[data-papel="operador"] .sel-sit,
body[data-papel="operador"] [data-acao="baixarEmp"],body[data-papel="operador"] [data-salvar],
body[data-papel="leitura"] [data-acao="rodar"],body[data-papel="leitura"] [data-acao="enviarTodos"],body[data-papel="leitura"] [data-acao="selTodos"],
body[data-papel="leitura"] [data-acao="novoParc"],body[data-papel="leitura"] [data-pl-acao="novo"],body[data-papel="leitura"] [data-acao="editarParc"],
body[data-papel="leitura"] [data-acao="editarCli"],body[data-papel="leitura"] .pl-lote,body[data-papel="leitura"] .sel-sit,body[data-papel="leitura"] [data-acao="baixarEmp"],
body[data-papel="leitura"] [data-acao="relerEmp"],body[data-papel="leitura"] [data-acao="lerGuias"],body[data-papel="leitura"] [data-tela="anexar"],
body[data-papel="leitura"] [data-salvar],body[data-papel="leitura"] [data-wpp],body[data-papel="leitura"] [data-mail-enviado],body[data-papel="leitura"] .lin .cbx input,
body[data-papel="leitura"] [data-pl-sel],body[data-papel="leitura"] [data-pl-todos]{display:none!important}
body[data-papel="leitura"] .pl-tab td.ed{cursor:default}""")

open(P, 'w', encoding='utf-8').write(s)
print('ok:', n_ok, 'trocas')
# NOTA: a régua também ganhou o tratamento 'hoje é o limite' / rótulos em duas linhas (ver commit 'régua: hoje e limite sem sobrepor').
