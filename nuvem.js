// Nuvem: contas, save na nuvem, ranking e correio pessoal (Supabase, só com fetch, sem biblioteca).
// Sem URL/chave abaixo o jogo funciona normalmente no modo local (sem conta online e sem ranking).
// Passo a passo no LEIA-ME.md.
const NUVEM_CONFIG = {
  url: 'https://jbzswcnkkjtvwheceubx.supabase.co',      // ex.: 'https://abcdxyz.supabase.co'
  chave: 'sb_publishable_5sbK-Fa5VLmFYvc-CKwubw_5z-zGZNT',    // chave "Publishable key" (sb_publishable_...) ou a antiga "anon public". NUNCA a secret (é pública por design; a segurança está nas regras do supabase.sql)
  dominio: 'mare-argentea.app' // domínio fictício para transformar usuário em e-mail
};

const Nuvem = (() => {
  const C = NUVEM_CONFIG, KEY = 'mare.sessao';
  const ativa = !!(C.url && C.chave);
  let ses = null;
  try { ses = JSON.parse(localStorage.getItem(KEY)); } catch (_) {}
  const guardar = s => { ses = s; try { s ? localStorage.setItem(KEY, JSON.stringify(s)) : localStorage.removeItem(KEY); } catch (_) {} };
  const USER_RE = /^[a-z0-9_]{3,16}$/;
  const email = u => u + '@' + C.dominio;

  class Erro extends Error { constructor(m, cod) { super(m); this.cod = cod; } }
  const msgAuth = (j, st) => {
    const m = String((j && (j.msg || j.error_description || j.message || j.error)) || '').toLowerCase();
    if (/already|registered|exists/.test(m)) return 'Esse usuário já existe.';
    if (/invalid login|invalid_credentials|invalid grant/.test(m)) return 'Usuário ou senha incorretos.';
    if (/password/.test(m) && /(short|least|weak|characters)/.test(m)) return 'Senha muito curta (mínimo 6 caracteres).';
    if (/rate|too many|limit/.test(m)) return 'Muitas tentativas. Aguarde um pouco.';
    if (/confirm/.test(m)) return 'Confirmação de e-mail ligada no servidor. Desligue em Authentication > Providers > Email.';
    return 'Erro ' + st + (m ? ': ' + m.slice(0, 80) : '');
  };

  async function req(path, { method = 'GET', body, auth = true, headers = {}, tentou } = {}) {
    if (!ativa) throw new Erro('Nuvem não configurada', 'off');
    const h = { apikey: C.chave, 'Content-Type': 'application/json', ...headers };
    if (auth && ses) h.Authorization = 'Bearer ' + ses.token;
    else if (/^eyJ/.test(C.chave)) h.Authorization = 'Bearer ' + C.chave; // chave antiga (JWT); as novas sb_publishable_ vão só em apikey
    const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), 12000);
    let r;
    try { r = await fetch(C.url + path, { method, headers: h, body: body === undefined ? undefined : JSON.stringify(body), signal: ctl.signal }); }
    catch (e) { throw new Erro('Sem conexão com o servidor.', 'rede'); }
    finally { clearTimeout(to); }
    if (r.status === 401 && auth && ses && !tentou) {
      if (await renovar()) return req(path, { method, body, auth, headers, tentou: true });
      guardar(null); throw new Erro('Sessão expirada. Entre novamente.', 'sessao');
    }
    let j = null; const t = await r.text(); try { j = t ? JSON.parse(t) : null; } catch (_) {}
    if (!r.ok) throw new Erro(msgAuth(j, r.status), r.status);
    return j;
  }
  async function renovar() {
    if (!ses || !ses.refresh) return false;
    try {
      const r = await fetch(C.url + '/auth/v1/token?grant_type=refresh_token', { method: 'POST', headers: { apikey: C.chave, 'Content-Type': 'application/json' }, body: JSON.stringify({ refresh_token: ses.refresh }) });
      if (!r.ok) return false;
      const j = await r.json(); guardar({ ...ses, token: j.access_token, refresh: j.refresh_token });
      return true;
    } catch (_) { return false; }
  }
  const sessaoDe = (j, nome) => ({ id: j.user.id, nome, token: j.access_token, refresh: j.refresh_token });
  const nomeValido = u => USER_RE.test(u);

  async function criar(usuario, senha) {
    usuario = String(usuario || '').trim().toLowerCase();
    if (!nomeValido(usuario)) throw new Erro('Usuário: 3 a 16 letras, números ou _.');
    if (String(senha || '').length < 6) throw new Erro('Senha muito curta (mínimo 6 caracteres).');
    const j = await req('/auth/v1/signup', { method: 'POST', auth: false, body: { email: email(usuario), password: senha, data: { nome: usuario } } });
    if (!j || !j.access_token) throw new Erro(msgAuth({ msg: 'confirm' }, 0));
    guardar(sessaoDe(j, usuario));
    try { await req('/rest/v1/perfis', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' }, body: { user_id: ses.id, nome: usuario } }); }
    catch (e) { if (e.cod === 409) { guardar(null); throw new Erro('Esse usuário já existe.'); } throw e; }
    return ses;
  }
  async function entrar(usuario, senha) {
    usuario = String(usuario || '').trim().toLowerCase();
    if (!nomeValido(usuario)) throw new Erro('Usuário: 3 a 16 letras, números ou _.');
    const j = await req('/auth/v1/token?grant_type=password', { method: 'POST', auth: false, body: { email: email(usuario), password: senha } });
    guardar(sessaoDe(j, usuario));
    return ses;
  }
  const sair = () => guardar(null);

  async function baixarSave() {
    const j = await req('/rest/v1/perfis?user_id=eq.' + ses.id + '&select=save,atualizado_ms');
    return j && j[0] && j[0].save ? { save: j[0].save, ts: +j[0].atualizado_ms || 0 } : null;
  }
  async function enviarSave(save, ts) {
    await req('/rest/v1/perfis?on_conflict=user_id', { method: 'POST', headers: { Prefer: 'resolution=merge-duplicates,return=minimal' },
      body: { user_id: ses.id, nome: ses.nome, save, atualizado_ms: ts } });
  }
  const enviarTempo = (boss, tempo, equipe) => req('/rest/v1/rpc/enviar_tempo', { method: 'POST', body: { p_boss: boss, p_tempo: tempo, p_equipe: equipe } });
  const ranking = (boss, semana, limite) => req('/rest/v1/ranking?semana=eq.' + encodeURIComponent(semana) + '&boss=eq.' + (boss | 0)
    + '&select=nome,tempo,equipe,user_id&order=tempo.asc,criado.asc&limit=' + (limite || 20));
  const fecharSemanas = () => req('/rest/v1/rpc/fechar_semanas', { method: 'POST', body: {} });
  const correio = () => req('/rest/v1/correio_pessoal?select=chave,titulo,texto,recompensas,criado&order=criado.desc&limit=50');

  return { ativa, nomeValido, criar, entrar, sair, baixarSave, enviarSave, enviarTempo, ranking, fecharSemanas, correio,
    get sessao() { return ses; } };
})();
