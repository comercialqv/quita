// Substitui o vendor/supabase-*.js durante os testes. Serve os dados de window.__FIX
// e imita o PostgREST, inclusive o limite de 1000 linhas por pedido (max-rows padrão do Supabase).
(function () {
  var MAX = 1000;
  function Q(tabela) { this.t = tabela; this.f = []; this.op = 'select'; this.lim = null; this.um = false; this.ord = null; this.payload = null; }
  Q.prototype.select = function () { if (this.op === 'select') this.op = 'select'; this.ret = true; return this; };
  Q.prototype.eq = function (c, v) { this.f.push(function (r) { return r[c] === v; }); return this; };
  Q.prototype.neq = function (c, v) { this.f.push(function (r) { return r[c] !== v; }); return this; };
  Q.prototype.in = function (c, vs) { this.f.push(function (r) { return vs.indexOf(r[c]) >= 0; }); return this; };
  Q.prototype.gte = function (c, v) { this.f.push(function (r) { return r[c] >= v; }); return this; };
  Q.prototype.lte = function (c, v) { this.f.push(function (r) { return r[c] <= v; }); return this; };
  Q.prototype.order = function (c, o) { this.ord = [c, !o || o.ascending !== false]; return this; };
  Q.prototype.range = function (a, b) { this.lim = [a, b]; return this; };
  Q.prototype.limit = function (n) { this.lim = [0, n - 1]; return this; };
  Q.prototype.maybeSingle = function () { this.um = true; return this; };
  Q.prototype.single = function () { this.um = true; return this; };
  Q.prototype.update = function (p) { this.op = 'update'; this.payload = p; return this; };
  Q.prototype.upsert = function (p) { this.op = 'upsert'; this.payload = p; return this; };
  Q.prototype.insert = function (p) { this.op = 'insert'; this.payload = p; return this; };
  Q.prototype.delete = function () { this.op = 'delete'; return this; };
  Q.prototype.then = function (ok, ko) {
    var self = this, db = window.__FIX, rows = db[self.t] || (db[self.t] = []);
    (window.__LOG = window.__LOG || []).push(self.t + ':' + self.op);
    var res;
    if (window.__SOMENTE_LEITURA && self.op !== 'select') res = { data: [], error: null }; // RLS: escrita bloqueada vira 0 linhas
    else if (self.op === 'select') {
      var l = rows.filter(function (r) { return self.f.every(function (f) { return f(r); }); });
      if (self.ord) { var c = self.ord[0], asc = self.ord[1]; l = l.slice().sort(function (a, b) { return (a[c] > b[c] ? 1 : a[c] < b[c] ? -1 : 0) * (asc ? 1 : -1); }); }
      var a = self.lim ? self.lim[0] : 0, b = self.lim ? self.lim[1] : l.length - 1;
      b = Math.min(b, a + MAX - 1);
      l = l.slice(a, b + 1);
      if (self.t === 'painel') l = l.map(function (r) { return { dados: r.dados, gerado_em: r.gerado_em }; });
      res = { data: self.um ? (l[0] || null) : l, error: null };
    } else if (self.op === 'update') {
      var m = rows.filter(function (r) { return self.f.every(function (f) { return f(r); }); });
      m.forEach(function (r) { Object.assign(r, self.payload); });
      res = { data: m.map(function (r) { return { id: r.id }; }), error: null };
    } else if (self.op === 'delete') {
      var fica = rows.filter(function (r) { return !self.f.every(function (f) { return f(r); }); }), sai = rows.length - fica.length;
      db[self.t] = fica; res = { data: new Array(sai).fill({}), error: null };
    } else {
      var ps = [].concat(self.payload);
      ps.forEach(function (p) {
        var achou = self.t === 'anotacoes' ? rows.filter(function (r) { return r.parcelamento_id === p.parcelamento_id && r.mes === p.mes; })[0] : self.t === 'config' ? rows.filter(function (r) { return r.chave === p.chave; })[0] : null;
        if (achou) Object.assign(achou, p); else { if (self.t === 'parcelamentos' || self.t === 'clientes') p.id = p.id || Math.max.apply(null, rows.map(function (r) { return r.id; }).concat([0])) + 1; rows.push(p); }
      });
      res = { data: ps, error: null };
    }
    return Promise.resolve(res).then(ok, ko);
  };
  var sessao = { access_token: 'teste', user: { id: 'u1', email: 'lucas@exemplo.com.br' } };
  window.supabase = { createClient: function () {
    return {
      from: function (t) { return new Q(t); },
      rpc: function (fn) { (window.__LOG = window.__LOG || []).push('rpc:' + fn); var r = window.__RPC && window.__RPC[fn]; return Promise.resolve({ data: r === undefined ? null : r, error: null }); },
      auth: {
        getSession: function () { return Promise.resolve({ data: { session: window.__SEM_SESSAO ? null : sessao } }); },
        getUser: function () { return Promise.resolve({ data: { user: sessao.user } }); },
        onAuthStateChange: function () { return { data: { subscription: { unsubscribe: function () { } } } }; },
        signInWithPassword: function () { window.__SEM_SESSAO = false; return Promise.resolve({ data: { session: sessao }, error: null }); },
        signOut: function () { window.__SEM_SESSAO = true; return Promise.resolve({ error: null }); },
        resetPasswordForEmail: function () { return Promise.resolve({ error: null }); },
        updateUser: function () { return Promise.resolve({ error: null }); }
      }
    };
  } };
})();
