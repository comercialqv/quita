// Prova de conceito: "mudar situação" / "baixar" rodando como Supabase Edge Function (fora do Apps Script).
// Faz só o trabalho de banco (rápido). O espelho da planilha e o recálculo do painel continuam no Apps Script,
// chamados pelo site em segundo plano — por isso a ação responde na hora.
import { createClient } from 'https://esm.sh/@supabase/supabase-js@2';

const SITUACOES = ['Ativo', 'Aguardando celebração', 'Atualizar', 'Concluído', 'Cancelado', 'Rompido'];
const STATUS_INATIVO = /encerr|rompid|liquid|quitad|cancel|inativ|exclu|conclu/i;
const cors = {
  'Access-Control-Allow-Origin': '*',
  'Access-Control-Allow-Headers': 'authorization, content-type, apikey',
  'Access-Control-Allow-Methods': 'POST, OPTIONS',
};
const json = (b: unknown, s = 200) =>
  new Response(JSON.stringify(b), { status: s, headers: { ...cors, 'Content-Type': 'application/json' } });

function semAcento(s: unknown) {
  return String(s || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toUpperCase().replace(/[^A-Z0-9]/g, '');
}
function digitosNum(n: unknown) {
  const d = String(n || '').replace(/\D/g, '');
  return d.length > 12 ? d.slice(-12) : d.replace(/^0+(?=\d{5,})/, '');
}
function numConfere(a: unknown, b: unknown) {
  const da = digitosNum(a), db = digitosNum(b);
  if (!da) return true;
  return da === db || db.endsWith(da) || da.endsWith(db) || db.includes(da) || da.includes(db);
}

Deno.serve(async (req) => {
  if (req.method === 'OPTIONS') return new Response('ok', { headers: cors });
  try {
    const jwt = (req.headers.get('Authorization') || '').replace(/^Bearer\s+/i, '');
    if (!jwt) return json({ ok: false, erro: 'Entre de novo no Quita.' }, 401);
    const sb = createClient(Deno.env.get('SUPABASE_URL')!, Deno.env.get('SUPABASE_SERVICE_ROLE_KEY')!, {
      auth: { persistSession: false },
    });
    const { data: ures } = await sb.auth.getUser(jwt);
    const user = ures?.user;
    if (!user) return json({ ok: false, erro: 'Sessão expirada. Entre de novo no Quita.' }, 401);
    const { data: papel } = await sb.rpc('papel_do_membro', { uid: user.id });
    if (!papel) return json({ ok: false, erro: 'Este usuário não tem acesso ao Quita.' }, 403);
    if (papel !== 'admin') return json({ ok: false, erro: 'Seu acesso é só de leitura.' }, 403);

    const d = await req.json();
    const situacao = String(d.situacao || '').trim();
    const baixaMes = d.baixaMes === true || situacao === '__baixames';
    const baixa = d.baixa === true || situacao === '__baixa';
    if (!baixa && !baixaMes && SITUACOES.indexOf(situacao) < 0) return json({ ok: false, erro: 'Situação inválida.' }, 400);

    const id0 = parseInt(d.id, 10) || 0, linha = parseInt(d.linha, 10) || 0;
    if (!id0 && !linha) return json({ ok: false, erro: 'Parcelamento não informado.' }, 400);
    const q = sb.from('parcelamentos').select('id,situacao,numero,tipo,clientes(nome)').limit(1);
    const { data: ps } = id0 ? await q.eq('id', id0) : await q.eq('linha_planilha', linha);
    const p = ps && ps[0];
    if (!p) return json({ ok: false, erro: 'Parcelamento não encontrado. Atualize a tela.' }, 404);

    const conf = d.conferir || {};
    const empOk = conf.empresa == null || semAcento((p.clientes as { nome?: string })?.nome) === semAcento(conf.empresa);
    if (!empOk || !numConfere(conf.numero, p.numero))
      return json({ ok: false, erro: 'Esse parcelamento mudou desde que a tela abriu. Atualize e tente de novo.' }, 409);

    const mes = /^\d{4}-\d{2}$/.test(String(d.mes || '')) ? d.mes : new Date().toISOString().slice(0, 7);
    const quando = new Date().toLocaleDateString('pt-BR', { timeZone: 'America/Sao_Paulo' });
    const { data: aj } = await sb.from('anotacoes').select('texto').eq('parcelamento_id', p.id).eq('mes', mes).limit(1);
    const ja = aj && aj[0];
    const gravar = (texto: string) =>
      sb.from('anotacoes').upsert({ parcelamento_id: p.id, mes, texto }, { onConflict: 'parcelamento_id,mes' });

    if (baixa || baixaMes) {
      const nota = baixaMes ? `Baixado este mês (marcado ${quando})` : `Cliente entra e baixa a guia sozinho (marcado ${quando})`;
      const jaMarca = baixaMes ? /baixado este m/i : /entra e baixa/i;
      const txt = ja?.texto ? (jaMarca.test(ja.texto) ? ja.texto : String(ja.texto).trim() + ' | ' + nota) : nota;
      await gravar(txt);
      return json({ ok: true, id: p.id, baixa, baixaMes });
    }

    const antes = p.situacao || '—';
    if (situacao !== p.situacao) await sb.from('parcelamentos').update({ situacao }).eq('id', p.id);
    const linhaNota = `Situação: ${antes} → ${situacao} (${quando})` + (d.nota && String(d.nota).trim() ? ' — ' + String(d.nota).trim() : '');
    await gravar(ja?.texto ? String(ja.texto).trim() + ' | ' + linhaNota : linhaNota);
    return json({ ok: true, id: p.id, situacao, inativo: STATUS_INATIVO.test(situacao) });
  } catch (e) {
    return json({ ok: false, erro: String((e as Error)?.message || e) }, 500);
  }
});
