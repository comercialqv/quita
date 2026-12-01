// Gera uma base FICTÍCIA no mesmo formato e tamanho da base real do Quita
// (112 clientes, ~264 parcelamentos, anotações de vários meses, painel do mês).
// Nenhum dado de cliente real: nomes, CNPJs e e-mails são inventados.
// Uso: const d = require('./dados-ficticios')({ hoje: '2026-12-01', competencia: '2026-12' })
'use strict';

function rnd(seed) { let s = seed >>> 0; return () => { s = (s * 1664525 + 1013904223) >>> 0; return s / 4294967296; }; }

const RAIZES = ['Alvorada', 'Brasa Forte', 'Rota Sul', 'Ponto Fit', 'Litoral Sul', 'Serra Azul', 'Nova Era', 'Atlas', 'Verde Vale', 'Estúdio Norte',
  'Ponte Alta', 'Horizonte', 'Matriz Paulista', 'Cristal', 'Bandeirantes', 'Ipiranga', 'Aurora', 'Jequitibá', 'Mantiqueira', 'Paineiras', 'Tamboré', 'Guarapiranga'];
const RAMOS = ['Comércio de Alimentos', 'Restaurante', 'Transportes', 'Academia', 'Viagens e Turismo', 'Madeireira', 'Serviços Médicos', 'Engenharia e Obras',
  'Cosméticos', 'Arquitetura', 'Participações', 'Clínica Odontológica', 'Distribuidora de Bebidas e Conveniência', 'Confecções', 'Tecnologia da Informação', 'Agência de Turismo e Eventos Corporativos'];
const TIPOS = ['Simples Nacional - Simples Nacional', 'PGFN - PGFN', 'Outros - Simplificado', 'Estadual - SEFAZ / Dívida Ativa Estadual',
  'Municipal - Prefeitura (PPI)', 'Municipal - Prefeitura (PAT)', 'Parcelamento MEI', 'Estadual - SEFAZ / Dívida Ativa Estadual Acordo Paulista', 'Parcelamento'];
const SITS = ['Ativo', 'Ativo', 'Ativo', 'Ativo', 'Ativo', 'Atualizar', 'Aguardando celebração', 'Concluído', 'Cancelado', 'Rompido'];
const ANOT = ['Enviado', 'Enviado', 'Enviado', 'Cliente entra e baixa', 'Parcela paga', '12 parcelas em atraso', 'Baixado este mês (marcado 26/11/2026)',
  'Cadastro completado pela guia (conferir): MEI nº 2 — 30/11', 'Procuração expirada', 'Verificar'];

function mesesAte(comp, n) { const [a, m] = comp.split('-').map(Number); const r = []; for (let i = n - 1; i >= 0; i--) { let mm = m - 1 - i, aa = a; while (mm < 0) { mm += 12; aa--; } r.push(aa + '-' + String(mm + 1).padStart(2, '0')); } return r; }
function cnpjFake(r) { let s = ''; for (let i = 0; i < 14; i++) s += Math.floor(r() * 10); return s; }

module.exports = function gerar(op) {
  op = Object.assign({ hoje: '2026-12-01', competencia: '2026-12', seed: 7 }, op || {});
  const r = rnd(op.seed);
  const pick = a => a[Math.floor(r() * a.length)];
  const clientes = [];
  for (let i = 0; i < 112; i++) {
    let nome = pick(RAIZES) + ' ' + pick(RAMOS) + (r() < .7 ? ' Ltda' : ' Eireli');
    if (i % 17 === 0) nome = nome.toUpperCase();
    if (i === 3) nome = 'Eleven Eleven (início em set.25 em 38 parcelas)';
    if (i === 5) nome = 'Companhia Paulista de Distribuição de Bebidas e Conveniência Ltda'; // 65 caracteres (máximo real)
    while (clientes.some(c => c.nome === nome)) nome += ' ' + (i + 1);
    const email = r() < .35;
    clientes.push({ id: i + 1, nome, cnpj: i === 3 ? null : cnpjFake(r), canal: email ? 'email' : 'whatsapp',
      email_para: email ? ['financeiro@empresa' + (i + 1) + '.com.br'].concat(r() < .2 ? ['contabil@empresa' + (i + 1) + '.com.br', 'diretoria.administrativa@empresa' + (i + 1) + '.com.br'] : []) : [],
      email_cc: [], assunto_fio: 'PARCELAMENTOS - ' + nome.toUpperCase(), saudacao: 'Bom dia, Simone.', nota_mes: null, enviar_ate: r() < .1 ? 20 : null,
      envio_ativo: true, telefone: email ? null : '(11) 9' + Math.floor(r() * 9e7 + 1e7), observacao: null, ultimo_envio: '26/11/2026 16:51:54' });
  }
  const parcelamentos = []; let pid = 1;
  clientes.forEach((c, i) => {
    const n = 1 + Math.floor(r() * 4) + (i % 9 === 0 ? 2 : 0);
    for (let k = 0; k < n && parcelamentos.length < 264; k++) {
      const tipo = pick(TIPOS);
      parcelamentos.push({ id: pid, cliente_id: c.id, tipo, numero: r() < .05 ? null : (tipo.startsWith('Estadual') ? String(Math.floor(r() * 9e7 + 1e7)) + '-' + Math.floor(r() * 9) : String(Math.floor(r() * 9e9))),
        numero_conferir: r() < .05, adesao: r() < .8 ? '202' + (3 + Math.floor(r() * 4)) + '-0' + (1 + Math.floor(r() * 9)) + '-1' + Math.floor(r() * 9) : null,
        situacao: pick(SITS), quem_paga: r() < .1 ? 'qv' : 'cliente', observacao: r() < .05 ? 'Guia paga pela REQ Beach — confirmar todo mês antes do envio' : null, linha_planilha: pid + 1 });
      pid++;
    }
  });
  const meses = mesesAte(op.competencia, 6), mesesAnot = mesesAte(op.competencia, op.meses || 6);
  const anotacoes = [];
  parcelamentos.forEach(p => mesesAnot.forEach((m, j) => {
    if (j === mesesAnot.length - 1 && op.competencia === op.hoje.slice(0, 7) && r() < .85) return; // mês corrente quase vazio
    if (r() < .55) anotacoes.push({ parcelamento_id: p.id, mes: m, texto: j < 2 && r() < .6 ? 'Enviado' : pick(ANOT) });
  }));

  // ---- painel (o que o script do Google devolve em quitaPainel)
  const cliPorId = {}; clientes.forEach(c => { cliPorId[c.id] = c; });
  const ativo = p => /^(ativo|atualizar|aguardando)/i.test(p.situacao);
  const cat = t => /simples/i.test(t) ? 'Simples Nacional' : /pgfn/i.test(t) ? 'PGFN' : /simplificado/i.test(t) ? 'Simplificado' : /^estadual/i.test(t) ? 'Estadual' : /^municipal/i.test(t) ? 'Municipal' : /mei/i.test(t) ? 'MEI' : 'Parcelamento';
  const [ano, mm] = op.competencia.split('-').map(Number);
  const diasMes = new Date(ano, mm, 0).getDate();
  const venc = op.competencia + '-' + String(diasMes).padStart(2, '0');
  const parc = parcelamentos.map(p => {
    const c = cliPorId[p.cliente_id], an = {};
    anotacoes.filter(a => a.parcelamento_id === p.id).forEach(a => { an[a.mes] = a.texto; });
    const sit = !ativo(p) ? 'encerrado' : /atraso/i.test(an[meses[5]] || '') ? 'atraso' : p.situacao === 'Atualizar' ? 'atualizar' : p.situacao.startsWith('Aguard') ? 'aguardando' : 'dia';
    return { id: 'l' + p.linha_planilha, linha: p.linha_planilha, cli: c.nome, cnpj: c.cnpj || '', mod: cat(p.tipo), sub: cat(p.tipo), tipoOrig: p.tipo, num: p.numero || '', sit, status: p.situacao,
      paga: p.quem_paga, canal: c.canal === 'email' ? 'E-mail' : 'WhatsApp', val: r() < .7 ? Math.round(r() * 900000) / 100 : null, venc: '', parc: '', saldo: '', adesao: p.adesao ? p.adesao.split('-').reverse().join('/') : '',
      atrasadas: sit === 'atraso' ? 2 : 0, textoMes: an[meses[5]] || '', meses: meses.map((m, j) => j === 5 ? 'atual' : /enviado/i.test(an[m] || '') ? 'env' : an[m] ? 'base' : 'nada') };
  });
  const guiasCli = [], envios = [];
  clientes.forEach(c => {
    const ps = parcelamentos.filter(p => p.cliente_id === c.id && ativo(p)); if (!ps.length) return;
    const gs = ps.filter(() => r() < .6).map((p, k) => ({ id: 'g' + c.id + '_' + k, qv: p.quem_paga === 'qv', arq: c.nome + ' - ' + cat(p.tipo) + ' ' + (p.numero || '') + ' - ' + op.competencia.slice(5) + '-' + op.competencia.slice(0, 4) + '.pdf',
      mod: cat(p.tipo), num: p.numero || '', rep: false, val: Math.round(r() * 900000) / 100, lida: true, link: 'https://drive.google.com/file/d/x/view', parc: '', venc: venc.split('-').reverse().join('/'), linha: String(p.linha_planilha) }));
    const falta = ps.filter(p => !gs.some(g => g.linha === String(p.linha_planilha))).map(p => ({ num: p.numero || '', rot: cat(p.tipo) + ' ' + (p.numero || ''), tipo: cat(p.tipo), linha: p.linha_planilha }));
    const baixa = r() < .08;
    guiasCli.push({ cli: c.nome, cnpj: c.cnpj || '', sit: baixa ? 'baixa' : falta.length ? 'falta' : 'pronto', falta, guias: gs, pasta: 'https://drive.google.com/drive/folders/x', _pendEnv: !falta.length, _faltaEnv: falta.length, _esperaEnv: ps.length });
    const sitE = baixa ? 'baixa' : !gs.length ? 'semguia' : falta.length ? 'falta' : c.canal === 'email' ? 'pronto' : 'whats_pronto';
    envios.push({ id: (c.assunto_fio || c.nome).replace(/\W/g, '') + '|' + (c.email_para[0] || c.telefone || ''), canal: baixa ? 'baixa' : c.canal === 'email' ? 'email' : 'whatsapp', sit: sitE, empresas: [c.nome],
      para: c.email_para, cc: c.email_cc, fone: c.telefone || '', saud: c.saudacao, assunto: c.assunto_fio, ate: c.enviar_ate || 0, guias: gs.map(g => Object.assign({ empresa: c.nome, kb: 107 }, g)),
      pastas: [{ url: 'https://drive.google.com/drive/folders/x', empresa: c.nome }], quando: '', motivo: '', faltam: null, esperadas: ps.length, espera_parc: ps.length, faltam_guias: falta.length, conferindo: false });
  });
  const fila = [];
  envios.filter(e => e.sit === 'pronto').slice(0, 9).forEach(e => fila.push({ g: 'envio', id: e.id, cli: e.empresas[0], cnpj: '', mot: e.guias[0].mod + ' ' + e.guias[0].num + ' · guia pronta', val: e.guias[0].val, prz: venc, ac: 'email', lab: 'Enviar por e-mail', sel: true }));
  envios.filter(e => e.sit === 'whats_pronto').slice(0, 5).forEach(e => fila.push({ g: 'envio', id: e.id, cli: e.empresas[0], cnpj: '', mot: 'Recebe pelo WhatsApp · guia pronta', val: e.guias[0].val, prz: venc, ac: 'wpp', lab: 'Marcar como enviado' }));
  parc.filter(p => p.paga === 'qv' && p.sit !== 'encerrado').slice(0, 4).forEach(p => fila.push({ g: 'qv', id: 'q' + p.linha, cli: p.cli, cnpj: p.cnpj, mot: p.mod + ' ' + p.num + ' · a Q&V paga', val: p.val, prz: venc, ac: 'guia', lab: 'Abrir guia', link: 'https://drive.google.com/x' }));
  parc.filter(p => p.sit === 'atraso').slice(0, 3).forEach(p => fila.push({ g: 'risco', id: 'r' + p.linha, cli: p.cli, cnpj: p.cnpj, mot: p.mod + ' · 2 parcelas em atraso · risco de rescisão', val: p.val, prz: venc, ac: 'ver', lab: 'Ver o que houve' }));
  fila.push({ g: 'novo', id: 'n1', cli: clientes[5].nome, cnpj: clientes[5].cnpj, mot: 'PGFN · nova adesão lida na guia · nº 15.884.210', val: 980, prz: null, ac: 'confirmar', lab: 'Confirmar parcelamento', linhaNovo: 999 });
  const esperando = envios.filter(e => e.canal !== 'baixa').length;
  const painel = {
    escritorio: 'Queiroz & Venâncio', usuario: 'Lucas', competencia: op.competencia, hoje: op.hoje, limite: 27, diasMes,
    esperando, enviados: op.competencia < op.hoje.slice(0, 7) ? esperando - 6 : 0, baixaSozinho: envios.filter(e => e.canal === 'baixa').length,
    ultimaRodada: { quando: '24/11/2026 07:43', ok: 33, total: 33, estado: 'ok' }, proxima: 'todo dia 11, às 10:00',
    rodada: { fim: '', estado: 'concluida', inicio: '07:43', etapas: [{ st: 'ok', nome: 'Consultar Serpro', nota: '', feito: 33, total: 33 }, { st: 'esp', nome: 'Emitir guias do Simples', feito: 0, total: 0 },
      { st: 'esp', nome: 'Guias PGFN', nota: 'robô no escritório', feito: 0, total: 0 }, { st: 'ok', nome: 'Guias lidas no Drive', feito: 9, total: 9 }] },
    mes: [{ r: 'Guias na pasta', v: '9', c: '9 lidas (valor e vencimento)' }, { r: 'Enviadas por e-mail', v: '0 de 18', c: '−19 em relação ao mês anterior', d: 'down' },
      { r: 'Enviadas pelo WhatsApp', v: '0 de 39', c: '−35 em relação ao mês anterior', d: 'down' }, { r: 'Cliente entra e baixa', v: '7', c: 'nenhuma guia esperada' }],
    avisos: [], fila, parc, guias: { clientes: guiasCli, entrada: [] }, envios,
    clientes: clientes.map(c => { const ps = parcelamentos.filter(p => p.cliente_id === c.id); return { cli: c.nome, cnpj: c.cnpj || '', ativos: ps.filter(ativo).length, encerrados: ps.filter(p => !ativo(p)).length,
      mods: [...new Set(ps.filter(ativo).map(p => cat(p.tipo)))], qv: ps.filter(p => p.quem_paga === 'qv').length, emAtraso: 0, canal: c.canal, canalAba: c.canal, para: c.email_para, cc: [], saud: c.saudacao,
      assunto: c.assunto_fio, nota: '', ate: c.enviar_ate || 0, ativoEnvio: true, situacaoMes: 'falta', ultimoEnvio: c.ultimo_envio }; }),
    opcoes: { tipos: TIPOS, situacoes: ['Ativo', 'Aguardando celebração', 'Atualizar', 'Concluído', 'Cancelado', 'Rompido'] },
    rodadas: [{ erro: '', erros: 0, guias: 0, linhas: '87', origem: 'pedido', quando: '24/11/2026 07:43:42', clientes: 33, consultas: 165, divergencias: '' },
      { erro: '', erros: 0, guias: 40, linhas: '87', origem: 'manual', quando: '23/11/2026 13:57:29', clientes: 33, consultas: 205, divergencias: '' }],
    config: { copia: '30/11/2026 07:03 - Planilha parcelamentos geral - copia 2026-11-30', nomes: 7, agenda: { dia: '11', hora: '10', ativa: 'Sim' },
      alerta: { dia: '27', hora: '9', para: 'lucas@exemplo.com.br', ativo: 'Sim', ultimo: '2026-11-30', repetir: 'Sim', ultimo_resumo: '13 cliente(s) pendente(s) (30/11/2026 09:59)' },
      pedido: 'concluido', outlook: { conta: 'lucas@exemplo.com.br', conectado: true }, faltando: 50, renomear: 'Sim', envioAuto: { dia: '25', hora: '9', modo: 'Aprovar', ultimo: '01/12/2026 09:14: 0 e-mail(s) aguardando sua aprovacao' },
      rodouHoje: false, duplicadas: 0, certificado: '09/11/2027', emailTabela: 'Sim' },
    links: { raiz: 'https://drive.google.com/x', entrada: 'https://drive.google.com/x', pastaMes: 'https://drive.google.com/x', planilha: 'https://docs.google.com/x', melhorias: 'https://docs.google.com/x' }
  };
  return { clientes, parcelamentos, anotacoes, painel, envio_status: [], config: [{ chave: 'script_url', valor: 'https://script.google.com/macros/s/TESTE/exec' }] };
};
