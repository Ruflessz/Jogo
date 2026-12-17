// Sistemas: conta/nuvem, login diário, missões, correio, ranking, avisos.
// As regras e os números ficam em constantes.js. O jogo (jogo.js) chama Sis.iniciar(api) ao abrir.
const Sis = (() => {
  const TZ_MS = -3 * 3600e3;                       // horário de Brasília (sem horário de verão)
  let A = null, relogio = Date.now;
  const agora = () => relogio();
  const dia = t => new Date((t === undefined ? agora() : t) + TZ_MS).toISOString().slice(0, 10);
  const semana = t => {
    const d = new Date((t === undefined ? agora() : t) + TZ_MS);
    d.setUTCDate(d.getUTCDate() - (d.getUTCDay() + 6) % 7);
    return d.toISOString().slice(0, 10);
  };
  const proximoReset = () => Date.parse(semana() + 'T00:00:00-03:00') + 7 * 864e5;
  const proximoDia = () => Date.parse(dia() + 'T00:00:00-03:00') + 864e5;
  const $ = id => document.getElementById(id);
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const left = ms => {
    const m = Math.max(0, Math.floor(ms / 60000)), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60);
    return d ? d + ' d ' + h + ' h' : h ? h + ' h ' + (m % 60) + ' min' : Math.max(1, m) + ' min';
  };
  const fmtTempo = s => Math.floor(s / 60) + ':' + (s % 60).toFixed(2).replace('.', ',').padStart(5, '0');

  // ---------- recompensas ----------
  function limparRec(list, inRoster) {
    const out = [];
    for (const r of (Array.isArray(list) ? list : []).slice(0, 12)) {
      if (!r || typeof r !== 'object') continue;
      let tipo = r.tipo === 'personagem' ? 'copia' : r.tipo;
      const qtd = Math.max(1, Math.min(99999, Math.floor(+r.qtd) || 1));
      if (tipo === 'tiros' || tipo === 'nucleos') out.push({ tipo, qtd });
      else if (tipo === 'copia' && typeof r.id === 'string' && (!inRoster || inRoster(r.id))) out.push({ tipo, qtd: Math.min(qtd, 10), id: r.id });
    }
    return out;
  }
  const recTexto = recs => recs.map(r => r.tipo === 'tiros' ? '✦ ' + r.qtd + (r.qtd > 1 ? ' tiros' : ' tiro')
    : r.tipo === 'nucleos' ? '◆ ' + r.qtd + ' núcleos'
    : '★ ' + (A && A.ROSTER[r.id] ? A.ROSTER[r.id].name : r.id) + (r.qtd > 1 ? ' ×' + r.qtd : '')).join('  ·  ');
  function dar(recs) {
    const S = A.save, extra = [];
    for (const r of recs) {
      if (r.tipo === 'tiros') S.tiros += r.qtd;
      else if (r.tipo === 'nucleos') S.mats += r.qtd;
      else if (r.tipo === 'copia' && A.ROSTER[r.id]) {
        const g = A.darPersonagem(r.id, r.qtd);
        extra.push(g.isNew ? A.ROSTER[r.id].name + ' desbloqueado!' : g.excesso ? A.ROSTER[r.id].name + ' no máximo: +' + g.excesso + ' núcleos' : A.ROSTER[r.id].name + ': cópia ' + g.cop + '/' + COPIA.max);
      }
    }
    return extra;
  }
  function receber(recs, titulo) {
    const extra = dar(recs);
    A.persist(); chips(true); badges();
    aviso((titulo ? titulo + ': ' : 'Recebido: ') + recTexto(recs), 'ok');
    extra.forEach(e => aviso(e, 'ok'));
    A.sfx.ui();
  }

  // ---------- avisos e diálogos ----------
  function aviso(msg, tipo) {
    const box = $('toasts'); if (!box) return;
    const t = document.createElement('div'); t.className = 'toast ' + (tipo || ''); t.textContent = msg;
    box.appendChild(t);
    while (box.children.length > 4) box.firstChild.remove();
    setTimeout(() => t.classList.add('sai'), 3200);
    setTimeout(() => t.remove(), 3600);
  }
  function dialogo(titulo, corpo, botoes) {
    const d = $('dlg'); $('dlgT').textContent = titulo;
    const p = $('dlgP'); p.textContent = ''; if (typeof corpo === 'string') p.textContent = corpo; else p.append(corpo);
    const b = $('dlgB'); b.textContent = '';
    botoes.forEach(x => {
      const e = document.createElement('button'); e.type = 'button'; e.className = 'big' + (x.p ? ' primary' : ''); e.textContent = x.t;
      e.addEventListener('click', () => { d.hidden = true; if (x.f) x.f(); }); b.append(e);
    });
    d.hidden = false;
  }
  const fechar = () => { $('dlg').hidden = true; };

  // ---------- chips / badges ----------
  let ultTiros = null;
  function chips(anima) {
    if (!A) return;
    const S = A.save, ses = Nuvem.sessao;
    $('contaNome').textContent = ses ? ses.nome : 'Entrar';
    const tc = $('tirosChip');
    if (tc.textContent !== String(S.tiros)) {
      tc.textContent = S.tiros;
      if (anima && ultTiros !== null && S.tiros > ultTiros) { tc.classList.remove('pulse'); void tc.offsetWidth; tc.classList.add('pulse'); }
    }
    ultTiros = S.tiros;
    ['corTiros', 'misTiros'].forEach(i => { $(i).textContent = S.tiros; });
    $('tirosTxt').textContent = 'Tiros: ' + S.tiros;
  }
  function badges() {
    if (!A) return;
    ciclo();
    $('misDot').hidden = !(loginPronto() || coletaveis().length);
    $('correioDot').hidden = !correioLista().some(m => !m.lido);
  }

  // ---------- missões e login ----------
  function ciclo() {
    const M = A.save.mis, d = dia(), w = semana();
    if (M.d !== d) { M.d = d; M.dp = {}; M.dc = {}; M.dbonus = false; }
    if (M.w !== w) { M.w = w; M.wp = {}; M.wc = {}; M.wbonus = false; }
  }
  let sujo = null;
  function ev(nome, n) {
    if (!A) return;
    ciclo();
    const M = A.save.mis;
    MISSOES.diaria.forEach(m => { if (m.ev === nome) M.dp[m.id] = Math.min(m.meta, (M.dp[m.id] || 0) + n); });
    MISSOES.semanal.forEach(m => { if (m.ev === nome) M.wp[m.id] = Math.min(m.meta, (M.wp[m.id] || 0) + n); });
    clearTimeout(sujo); sujo = setTimeout(() => { A.persist(); badges(); }, 1500);
  }
  const loginPronto = () => A.save.log.ult !== dia();
  const feito = (tipo, m) => (tipo === 'd' ? A.save.mis.dp[m.id] : A.save.mis.wp[m.id]) >= m.meta;
  const coletado = (tipo, m) => !!(tipo === 'd' ? A.save.mis.dc[m.id] : A.save.mis.wc[m.id]);
  function coletaveis() {
    const r = [];
    MISSOES.diaria.forEach(m => { if (feito('d', m) && !coletado('d', m)) r.push(['d', m]); });
    MISSOES.semanal.forEach(m => { if (feito('w', m) && !coletado('w', m)) r.push(['w', m]); });
    if (bonusPronto('d')) r.push(['db']); if (bonusPronto('w')) r.push(['wb']);
    return r;
  }
  const bonusPronto = t => t === 'd' ? !A.save.mis.dbonus && MISSOES.diaria.every(m => coletado('d', m)) : !A.save.mis.wbonus && MISSOES.semanal.every(m => coletado('w', m));
  function coletarLogin() {
    if (!loginPronto()) return;
    const L = A.save.log, recs = LOGIN[L.n % LOGIN.length];
    A.save.log = { ult: dia(), n: L.n + 1 };
    ev('login', 1);
    receber(recs, 'Login diário (dia ' + (L.n % LOGIN.length + 1) + ')');
    renderMissoes();
  }
  function coletarMissao(tipo, m) {
    if (!feito(tipo, m) || coletado(tipo, m)) return;
    (tipo === 'd' ? A.save.mis.dc : A.save.mis.wc)[m.id] = true;
    receber(m.rec, 'Missão'); renderMissoes();
  }
  function coletarBonus(t) {
    if (!bonusPronto(t)) return;
    if (t === 'd') A.save.mis.dbonus = true; else A.save.mis.wbonus = true;
    receber(t === 'd' ? MISSOES.diariaBonus : MISSOES.semanalBonus, 'Bônus ' + (t === 'd' ? 'diário' : 'semanal')); renderMissoes();
  }
  let aba = 'd';
  function renderMissoes() {
    ciclo(); chips();
    const S = A.save, pos = S.log.n % LOGIN.length, pronto = loginPronto();
    const lb = $('loginBox'); lb.textContent = '';
    const h = document.createElement('div'); h.className = 'lh';
    h.innerHTML = '<b>Login diário</b><span>' + (pronto ? 'Disponível!' : 'Próximo em ' + left(proximoDia() - agora())) + '</span>';
    const g = document.createElement('div'); g.className = 'lgrid';
    LOGIN.forEach((r, i) => {
      const c = document.createElement('div');
      const feitos = pronto ? S.log.n % LOGIN.length : (S.log.n % LOGIN.length === 0 && S.log.n > 0 ? LOGIN.length : S.log.n % LOGIN.length), passou = i < feitos;
      c.className = 'lday' + (passou ? ' ok' : '') + (pronto && i === pos ? ' hoje' : '');
      c.innerHTML = '<small>Dia ' + (i + 1) + '</small><span>' + esc(recTexto(r).replace(/ tiros?| núcleos/, '')) + '</span><i>' + (passou ? '✓' : '') + '</i>';
      g.append(c);
    });
    const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'big primary'; bt.disabled = !pronto;
    bt.textContent = pronto ? 'Coletar: ' + recTexto(LOGIN[pos]) : 'Já coletado hoje';
    bt.addEventListener('click', coletarLogin);
    lb.append(h, g, bt);

    const tabs = $('misTabs'); tabs.textContent = '';
    [['d', 'Diárias'], ['w', 'Semanais']].forEach(([k, t]) => {
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btab' + (aba === k ? ' on' : ''); b.textContent = t;
      b.addEventListener('click', () => { A.sfx.ui(); aba = k; renderMissoes(); }); tabs.append(b);
    });
    const box = $('misList'); box.textContent = '';
    const rn = document.createElement('p'); rn.className = 'mnote'; rn.textContent = 'Reinicia em ' + left((aba === 'd' ? proximoDia() : proximoReset()) - agora()) + '.'; box.append(rn);
    const lista = aba === 'd' ? MISSOES.diaria : MISSOES.semanal, prog = aba === 'd' ? S.mis.dp : S.mis.wp;
    lista.forEach(m => {
      const v = Math.min(m.meta, prog[m.id] || 0), ok = v >= m.meta, got = coletado(aba, m);
      const row = document.createElement('div'); row.className = 'srow' + (got ? ' got' : ok ? ' ready' : '');
      row.innerHTML = '<div class="st"><b>' + esc(m.t) + '</b><small>' + esc(recTexto(m.rec)) + '</small><div class="pbar"><i style="width:' + (v / m.meta * 100) + '%"></i></div><em>' + v + ' / ' + m.meta + '</em></div>';
      const b = document.createElement('button'); b.type = 'button'; b.className = 'big' + (ok && !got ? ' primary' : '');
      b.textContent = got ? 'Coletado' : ok ? 'Coletar' : 'Em andamento'; b.disabled = got || !ok;
      b.addEventListener('click', () => coletarMissao(aba, m)); row.append(b); box.append(row);
    });
    const bon = aba === 'd' ? MISSOES.diariaBonus : MISSOES.semanalBonus, got = aba === 'd' ? S.mis.dbonus : S.mis.wbonus, pr = bonusPronto(aba);
    const row = document.createElement('div'); row.className = 'srow bonus' + (got ? ' got' : pr ? ' ready' : '');
    row.innerHTML = '<div class="st"><b>Bônus: concluir todas as missões ' + (aba === 'd' ? 'do dia' : 'da semana') + '</b><small>' + esc(recTexto(bon)) + '</small></div>';
    const b = document.createElement('button'); b.type = 'button'; b.className = 'big' + (pr ? ' primary' : '');
    b.textContent = got ? 'Coletado' : pr ? 'Coletar' : 'Bloqueado'; b.disabled = got || !pr;
    b.addEventListener('click', () => coletarBonus(aba)); row.append(b); box.append(row);
    badges();
  }
  let autoLogin = false;
  function abrirLoginAuto() {
    const m = A.tela();
    if (autoLogin || m !== 'menu' || $('boot') || !$('dlg').hidden || !$('annModal').hidden || !loginPronto()) return;
    autoLogin = true;
    const pos = A.save.log.n % LOGIN.length;
    dialogo('Login diário', 'Dia ' + (pos + 1) + ' de ' + LOGIN.length + ': ' + recTexto(LOGIN[pos]), [
      { t: 'Depois' }, { t: 'Coletar', p: true, f: coletarLogin }]);
  }

  // ---------- correio ----------
  let nuvemCorreio = [], nuvemCorreioOk = false;
  function correioLista() {
    const S = A.save, lista = [];
    A.mails().forEach(m => lista.push({ id: m.id, titulo: m.titulo, texto: m.texto, rec: m.rec, lido: S.mail.includes(m.id) }));
    nuvemCorreio.forEach(m => lista.push({ ...m, lido: S.mail.includes(m.id) }));
    return lista.sort((a, b) => a.lido - b.lido);
  }
  async function buscarCorreio() {
    if (!Nuvem.ativa || !Nuvem.sessao) return;
    try {
      const j = await Nuvem.correio();
      nuvemCorreio = (j || []).map(m => ({ id: 'p:' + m.chave, titulo: String(m.titulo || '').slice(0, 80), texto: String(m.texto || '').slice(0, 1500),
        rec: limparRec(m.recompensas, id => !!A.ROSTER[id]) })).filter(m => m.titulo);
      nuvemCorreioOk = true;
    } catch (_) {}
    badges(); if (A.tela() === 'correio') renderCorreio();
  }
  function coletarMail(m) {
    if (A.save.mail.includes(m.id)) return;
    A.save.mail.push(m.id); A.save.mail = A.save.mail.slice(-300);
    receber(m.rec, m.titulo);
  }
  function renderCorreio() {
    chips(); const box = $('corList'); box.textContent = '';
    const lista = correioLista();
    $('corTudo').disabled = !lista.some(m => !m.lido);
    if (!lista.length) { const p = document.createElement('p'); p.className = 'vazio'; p.textContent = 'Nenhuma mensagem por enquanto.'; box.append(p); }
    lista.forEach(m => {
      const row = document.createElement('div'); row.className = 'srow mail' + (m.lido ? ' got' : ' ready');
      const st = document.createElement('div'); st.className = 'st';
      const b = document.createElement('b'); b.textContent = m.titulo;
      const p = document.createElement('p'); p.textContent = m.texto;
      const r = document.createElement('small'); r.textContent = recTexto(m.rec);
      st.append(b, p, r);
      const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'big' + (m.lido ? '' : ' primary');
      bt.textContent = m.lido ? 'Coletado' : m.rec.length ? 'Coletar' : 'Marcar lido'; bt.disabled = m.lido;
      bt.addEventListener('click', () => { coletarMail(m); renderCorreio(); });
      row.append(st, bt); box.append(row);
    });
    badges();
  }
  $('corTudo').addEventListener('click', () => {
    const todos = correioLista().filter(m => !m.lido);
    if (!todos.length) return;
    const recs = []; todos.forEach(m => { A.save.mail.push(m.id); recs.push(...m.rec); });
    A.save.mail = A.save.mail.slice(-300);
    receber(recs, 'Correio (' + todos.length + ')'); renderCorreio();
  });

  // ---------- nuvem: sincronização ----------
  let status = '', syncTimer = null, sincronizando = false, ultSync = 0;
  const logado = () => Nuvem.ativa && !!Nuvem.sessao;
  async function enviar() {
    if (!logado()) return;
    await Nuvem.enviarSave(A.exportar(), A.save.ts); ultSync = Date.now(); status = 'Sincronizado';
  }
  function salvou() {
    chips(true); badges();
    if (!logado()) return;
    status = 'Alterações pendentes';
    clearTimeout(syncTimer); syncTimer = setTimeout(() => enviar().catch(e => { status = 'Falha ao sincronizar: ' + e.message; if (e.cod === 'sessao') renderConta(); }), 5000);
  }
  const resumo = s => (s && s.owned ? s.owned.length : 0) + ' personagens · ' + (s && s.tiros | 0) + ' tiros · ' + (s && s.mats | 0) + ' núcleos · Infinito Nv ' + (s && s.infBest | 0);
  function aplicarNuvem(save, ts) {
    A.carregar(save); A.save.ts = ts; A.persist(true); chips(); badges(); A.refresh();
  }
  async function sincronizar(pergunta) {
    if (!logado() || sincronizando) return;
    sincronizando = true;
    try {
      const c = await Nuvem.baixarSave(), local = A.save.ts;
      if (!c) { await enviar(); }
      else if (pergunta && local > 0 && c.ts !== local) {
        await new Promise(res => dialogo('Qual progresso usar?',
          'Nuvem: ' + resumo(c.save) + '\nEste aparelho: ' + resumo(A.save), [
            { t: 'Usar este aparelho', f: () => { enviar().catch(() => {}).then(res); } },
            { t: 'Usar a nuvem', p: true, f: () => { aplicarNuvem(c.save, c.ts); status = 'Sincronizado'; res(); } }]));
      } else if (c.ts > local) { aplicarNuvem(c.save, c.ts); status = 'Sincronizado'; aviso('Progresso da nuvem carregado', 'ok'); }
      else if (c.ts < local) await enviar();
      else status = 'Sincronizado';
      ultSync = Date.now();
      await pendencias();
      Nuvem.fecharSemanas().catch(() => {}).then(buscarCorreio);
    } catch (e) { status = 'Falha ao sincronizar: ' + e.message; if (e.cod === 'sessao') { renderConta(); } }
    finally { sincronizando = false; chips(); if (A.tela() === 'conta') renderConta(); }
  }

  // ---------- ranking ----------
  const PEND = 'mare.rankpend';
  const lerPend = () => { try { return JSON.parse(localStorage.getItem(PEND)) || []; } catch (_) { return []; } };
  const gravarPend = l => { try { localStorage.setItem(PEND, JSON.stringify(l.slice(-10))); } catch (_) {} };
  async function pendencias() {
    let l = lerPend().filter(x => x.w === semana());
    gravarPend(l);
    for (const x of l.slice()) { try { await Nuvem.enviarTempo(x.boss, x.t, x.team); l = l.filter(y => y !== x); gravarPend(l); } catch (e) { if (e.cod !== 'rede') { l = l.filter(y => y !== x); gravarPend(l); } } }
  }
  async function enviarTempo(boss, t, team) {
    if (!Nuvem.ativa) return;
    if (!Nuvem.sessao) { aviso('Sem conta: este tempo não entrou no ranking.', 'erro'); return; }
    const l = lerPend(); l.push({ w: semana(), boss, t, team }); gravarPend(l);
    try { await pendencias(); aviso('Tempo ' + fmtTempo(t) + ' enviado ao ranking!', 'ok'); } catch (_) {}
  }
  const rankAviso = () => Nuvem.ativa ? (Nuvem.sessao ? 'Seu tempo entra no ranking (top ' + PROVAS.topRanking + ' ganha ' + PROVAS.premioRanking + ' tiros).' : 'Você está sem conta: o tempo desta vitória NÃO entrará no ranking. Entre em Conta antes.') : '';
  let rkBoss = 0, rkSem = 0;
  async function renderRanking() {
    const box = $('rkList'), tabs = $('rkTabs'); tabs.textContent = '';
    const nomes = ['Boss 1', 'Boss 2', 'Boss 3'];
    nomes.forEach((n, i) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btab' + (rkBoss === i ? ' on' : ''); b.textContent = n;
      b.addEventListener('click', () => { A.sfx.ui(); rkBoss = i; renderRanking(); }); tabs.append(b); });
    [['Esta semana', 0], ['Semana passada', 1]].forEach(([n, v]) => { const b = document.createElement('button'); b.type = 'button'; b.className = 'btab' + (rkSem === v ? ' on' : ''); b.textContent = n;
      b.addEventListener('click', () => { A.sfx.ui(); rkSem = v; renderRanking(); }); tabs.append(b); });
    $('rkInfo').textContent = 'O top ' + PROVAS.topRanking + ' de cada boss ganha ' + PROVAS.premioRanking + ' tiros no reset (segunda 00:00), pelo Correio. Reinicia em ' + left(proximoReset() - agora()) + '. Vale o tempo da sua vitória na semana.';
    box.textContent = '';
    const meu = A.save.pb[rkBoss];
    const local = document.createElement('p'); local.className = 'vazio'; local.textContent = 'Seu melhor tempo (neste aparelho): ' + (meu ? fmtTempo(meu) : '—'); box.append(local);
    if (!Nuvem.ativa) { const p = document.createElement('p'); p.className = 'vazio'; p.textContent = 'O ranking online ainda não foi configurado pelo criador (veja o LEIA-ME).'; box.append(p); return; }
    if (!Nuvem.sessao) { const b = document.createElement('button'); b.type = 'button'; b.className = 'big primary'; b.textContent = 'Entrar para ver e participar'; b.addEventListener('click', () => A.go('conta')); box.append(b); return; }
    const carregando = document.createElement('p'); carregando.className = 'vazio'; carregando.textContent = 'Carregando...'; box.append(carregando);
    const sem = rkSem ? semana(Date.parse(semana() + 'T12:00:00-03:00') - 7 * 864e5) : semana(), meuBoss = rkBoss;
    try {
      const j = await Nuvem.ranking(rkBoss, sem, 20);
      if (A.tela() !== 'ranking' || meuBoss !== rkBoss) return;
      carregando.remove();
      if (!j.length) { const p = document.createElement('p'); p.className = 'vazio'; p.textContent = 'Ninguém venceu este boss ainda.'; box.append(p); }
      j.forEach((r, i) => {
        const row = document.createElement('div'); row.className = 'rk' + (i < PROVAS.topRanking ? ' top' : '') + (r.user_id === Nuvem.sessao.id ? ' eu' : '');
        const pos = document.createElement('i'); pos.textContent = i + 1;
        const nm = document.createElement('b'); nm.textContent = r.nome;
        const eq = document.createElement('span'); eq.className = 'rteam'; eq.innerHTML = (r.equipe || []).filter(id => A.ROSTER[id]).map(id => A.fighterIcon(id)).join('');
        const tm = document.createElement('em'); tm.textContent = fmtTempo(+r.tempo);
        row.append(pos, nm, eq, tm); box.append(row);
      });
    } catch (e) { carregando.textContent = 'Não foi possível carregar: ' + e.message; }
  }

  // ---------- conta ----------
  const bkp = () => btoa(unescape(encodeURIComponent(JSON.stringify(A.exportar()))));
  function renderConta() {
    const box = $('contaBox'); box.textContent = '';
    const add = (tag, txt, cls) => { const e = document.createElement(tag); if (txt) e.textContent = txt; if (cls) e.className = cls; box.append(e); return e; };
    const btn = (txt, f, cls) => { const b = add('button', txt, 'big ' + (cls || '')); b.type = 'button'; b.addEventListener('click', f); return b; };
    const ses = Nuvem.sessao;
    if (!Nuvem.ativa) {
      add('h3', 'Modo local');
      add('p', 'A conta online ainda não foi ligada pelo criador (veja o LEIA-ME). Seu progresso fica salvo neste aparelho. Para não perder nada ao trocar de aparelho ou limpar o navegador, use o código de backup abaixo.');
    } else if (ses) {
      add('h3', 'Conta: ' + ses.nome);
      add('p', 'Seu progresso é salvo na nuvem automaticamente.\nStatus: ' + (status || 'conectado') + (ultSync ? ' · última sincronização ' + new Date(ultSync).toLocaleTimeString('pt-BR') : ''));
      btn('Sincronizar agora', async () => { status = 'Sincronizando...'; renderConta(); await sincronizar(false); aviso(status.startsWith('Falha') ? status : 'Sincronizado', status.startsWith('Falha') ? 'erro' : 'ok'); renderConta(); }, 'primary');
      btn('Sair da conta', () => dialogo('Sair da conta?', 'O progresso continua salvo na nuvem e neste aparelho.', [{ t: 'Cancelar' }, { t: 'Sair', p: true, f: () => { Nuvem.sair(); nuvemCorreio = []; chips(); renderConta(); badges(); aviso('Você saiu da conta'); } }]));
    } else {
      add('h3', 'Entrar ou criar conta');
      add('p', 'Com uma conta o progresso fica na nuvem, entra no ranking e acompanha você em qualquer aparelho. Se você já jogou aqui, esse progresso é mantido ao criar a conta.');
      const u = add('input'); u.placeholder = 'Usuário (3-16 letras, números ou _)'; u.autocomplete = 'username'; u.maxLength = 16; u.autocapitalize = 'none';
      const p = add('input'); p.placeholder = 'Senha (mínimo 6)'; p.type = 'password'; p.autocomplete = 'current-password';
      const msg = add('p', '', 'erro');
      const fazer = async criar => {
        msg.textContent = ''; bs.forEach(b => { b.disabled = true; });
        try {
          if (criar) await Nuvem.criar(u.value, p.value); else await Nuvem.entrar(u.value, p.value);
          aviso('Bem-vindo, ' + Nuvem.sessao.nome + '!', 'ok'); chips(); renderConta();
          await sincronizar(true);
        } catch (e) { msg.textContent = e.message; bs.forEach(b => { b.disabled = false; }); }
      };
      const bs = [btn('Entrar', () => fazer(false), 'primary'), btn('Criar conta', () => fazer(true))];
      add('p', 'Atenção: não há recuperação de senha. Anote a sua.', 'peq');
    }
    add('h3', 'Backup manual');
    add('p', 'Copie o código e guarde em um lugar seguro. Cole-o aqui em outro aparelho para restaurar.');
    const ta = add('textarea'); ta.rows = 3; ta.placeholder = 'Código de backup'; ta.spellcheck = false;
    const row = add('div', '', 'optrow');
    const b1 = document.createElement('button'); b1.type = 'button'; b1.className = 'big'; b1.textContent = 'Gerar código';
    b1.addEventListener('click', () => { ta.value = bkp(); ta.select(); try { navigator.clipboard.writeText(ta.value).then(() => aviso('Código copiado', 'ok')); } catch (_) {} });
    const b2 = document.createElement('button'); b2.type = 'button'; b2.className = 'big'; b2.textContent = 'Restaurar do código';
    b2.addEventListener('click', () => {
      let o; try { o = JSON.parse(decodeURIComponent(escape(atob(ta.value.trim())))); if (!o || !o.owned) throw 0; } catch (_) { return aviso('Código inválido', 'erro'); }
      dialogo('Restaurar backup?', 'Substitui o progresso deste aparelho por:\n' + resumo(o), [{ t: 'Cancelar' }, { t: 'Restaurar', p: true, f: () => { A.carregar(o); A.save.ts = 0; A.persist(); chips(); badges(); A.refresh(); aviso('Backup restaurado', 'ok'); } }]);
    });
    row.append(b1, b2);
  }
  $('contaBtn').addEventListener('click', () => { A.sfx.ui(); A.go('conta'); });

  // ---------- integração ----------
  function tela(nome) {
    if (!A) return;
    chips(); badges();
    if (nome === 'conta') renderConta();
    else if (nome === 'correio') { renderCorreio(); buscarCorreio(); }
    else if (nome === 'missoes') renderMissoes();
    else if (nome === 'ranking') renderRanking();
  }
  function iniciar(api) {
    A = api; relogio = api.now; chips(); badges();
    setInterval(abrirLoginAuto, 1500);
    // ondinha e vibração leve nos botões (fora da batalha)
    document.addEventListener('pointerdown', e => {
      const b = e.target.closest && e.target.closest('.big, .mbtn, .back, .btab, .room, .card, .slot');
      if (!b || b.disabled || A.tela() === 'play') return;
      const r = b.getBoundingClientRect(), d = Math.max(r.width, r.height) * 2, sp = document.createElement('span');
      sp.className = 'rip'; sp.style.cssText = 'width:' + d + 'px;height:' + d + 'px;left:' + (e.clientX - r.left - d / 2) + 'px;top:' + (e.clientY - r.top - d / 2) + 'px';
      b.append(sp); setTimeout(() => sp.remove(), 600);
      try { if (navigator.vibrate && !matchMedia('(prefers-reduced-motion: reduce)').matches) navigator.vibrate(6); } catch (_) {}
    }, { passive: true });
    setInterval(() => { badges(); }, 60000);
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) { clearTimeout(sujo); A.persist(); if (logado() && status.startsWith('Alter')) enviar().catch(() => {}); }
      else if (logado() && Date.now() - ultSync > 60000) sincronizar(false);
    });
    addEventListener('online', () => sincronizar(false));
    if (logado()) sincronizar(false);
  }

  return {
    iniciar, tela, ev, aviso, dialogo, fechar, limparRec, receber, salvou, semana, dia, proximoReset, agora, rankAviso,
    enviarTempo, correioMudou() { if (A) { badges(); if (A.tela() === 'correio') renderCorreio(); } },
    set relogio(f) { relogio = f; }
  };
})();
