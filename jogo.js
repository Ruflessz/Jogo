
    (() => {
      'use strict';

      // constantes & roster

      // cópias: cada cópia soma dano próprio (copDmg) e potência dos efeitos do kit (kp)
      const cop = id => (id && save.cop && save.cop[id]) | 0;
      const kp = id => 1 + COPIA.kit * cop(id);
      const K = (...ids) => Math.max(...ids.map(kp));
      const copDmg = id => 1 + COPIA.dano * cop(id);
      const supMult = id => SUP[id] ? 1 + st.sup[id] * SUP[id].per * kp(id) : 1;

      // progresso local
      const SAVE_KEY = 'build7.save';
      const SAVE_ANTIGOS = ['build6.save', 'build5.save', 'build4.save', 'build3.save', 'build02.save', 'build1.save'];
      const save = {};
      const vazio = () => ({
        owned: [...STARTERS],
        team: [...STARTERS],
        pity: { praga: 0, corrente: 0, reawake: 0, nicho: 0, natal: 0 },
        muted: false, opts: { numFont: 'fancy' }, seenAnn: [],
        mats: 0, bld: {}, infBest: 0, hist: [],
        tiros: TIROS.inicial, cop: {}, log: { ult: '', n: 0 },
        mis: { d: '', w: '', dp: {}, dc: {}, dbonus: false, wp: {}, wc: {}, wbonus: false },
        prova: { w: '', cl: {} }, pb: {}, mail: [], ts: 0
      });
      const objNum = (o, max) => { const r = {}; if (o && typeof o === 'object') for (const k of Object.keys(o).slice(0, 60)) if (/^[\w-]{1,40}$/.test(k)) r[k] = Math.max(0, Math.min(max, +o[k] || 0)); return r; };
      const objBool = o => { const r = {}; if (o && typeof o === 'object') for (const k of Object.keys(o).slice(0, 60)) if (/^[\w-]{1,40}$/.test(k) && o[k]) r[k] = true; return r; };
      // preenche o save a partir de um objeto qualquer (localStorage, nuvem, backup), validando tudo
      function carregar(s) {
        for (const k of Object.keys(save)) delete save[k];
        Object.assign(save, vazio());
        if (!s || typeof s !== 'object') return;
        save.owned = [...new Set([...STARTERS, ...(Array.isArray(s.owned) ? s.owned : []).filter(id => ROSTER[id])])];
        save.team = (Array.isArray(s.team) ? s.team : []).filter(id => save.owned.includes(id)).slice(0, 3);
        if (!save.team.length) save.team = [...STARTERS];
        if (typeof s.pity === 'number') save.pity.praga = s.pity | 0;
        else if (s.pity && typeof s.pity === 'object') {
          for (const k of Object.keys(s.pity)) if (/^[a-z0-9][a-z0-9_-]{0,31}$/i.test(k)) save.pity[k] = Math.max(0, s.pity[k] | 0);
        }
        if (Array.isArray(s.seenAnn)) save.seenAnn = s.seenAnn.filter(x => typeof x === 'string').slice(-200);
        if (typeof s.muted === 'boolean') save.muted = s.muted;
        if (s.opts && s.opts.numFont === 'simple') save.opts.numFont = 'simple';
        if (s.opts && s.opts.xmas === false) save.opts.xmas = false;
        if (Array.isArray(s.hist)) save.hist = s.hist.slice(0, 100);
        save.mats = Math.max(0, +s.mats || 0); save.infBest = s.infBest | 0;
        if (s.bld && typeof s.bld === 'object') save.bld = s.bld;
        save.tiros = s.tiros === undefined ? TIROS.inicial : Math.max(0, Math.floor(+s.tiros) || 0);
        const c = objNum(s.cop, COPIA.max); for (const id in c) if (ROSTER[id] && save.owned.includes(id) && c[id]) save.cop[id] = Math.floor(c[id]);
        if (s.log && typeof s.log === 'object') save.log = { ult: typeof s.log.ult === 'string' ? s.log.ult.slice(0, 10) : '', n: Math.max(0, s.log.n | 0) };
        if (s.mis && typeof s.mis === 'object') {
          const m = s.mis;
          save.mis = { d: String(m.d || '').slice(0, 10), w: String(m.w || '').slice(0, 10), dp: objNum(m.dp, 1e9), dc: objBool(m.dc), dbonus: !!m.dbonus, wp: objNum(m.wp, 1e9), wc: objBool(m.wc), wbonus: !!m.wbonus };
        }
        if (s.prova && typeof s.prova === 'object') {
          save.prova.w = String(s.prova.w || '').slice(0, 10);
          const cl = s.prova.cl || {};
          for (const k of ['0', '1', '2']) if (cl[k] && typeof cl[k] === 'object') save.prova.cl[k] = { t: Math.max(0, +cl[k].t || 0), team: (Array.isArray(cl[k].team) ? cl[k].team : []).filter(id => ROSTER[id]).slice(0, 3) };
        }
        save.pb = objNum(s.pb, 1e6);
        if (Array.isArray(s.mail)) save.mail = s.mail.filter(x => typeof x === 'string').slice(-300);
        save.ts = Math.max(0, +s.ts || 0);
      }
      try {
        const raw = localStorage.getItem(SAVE_KEY) || SAVE_ANTIGOS.map(k => localStorage.getItem(k)).find(Boolean);
        carregar(raw ? JSON.parse(raw) : null);
      } catch (_) { carregar(null); }
      // cópia gravável do save (o time de uma prova em andamento não vaza para o save)
      function exportar() {
        let tm = null;
        try { tm = Run.prev; } catch (_) {}
        return tm ? { ...save, team: tm } : save;
      }
      // grava no aparelho e avisa a nuvem. quieto=true não marca como alteração nova (usado ao aplicar save da nuvem)
      function persist(quieto) {
        if (quieto !== true) save.ts = (typeof Sis !== 'undefined' && Sis.agora) ? Sis.agora() : Date.now();
        try { localStorage.setItem(SAVE_KEY, JSON.stringify(exportar())); } catch (_) {}
        if (quieto !== true && typeof Sis !== 'undefined' && Sis.salvou) Sis.salvou();
      }

      // build
      const BTYPES = [
        { k: 'atk', n: 'ATK',        ic: '⚔', per: 0.12, d: 'dano causado' },
        { k: 'cdm', n: 'Dano Crít.', ic: '✹', per: 0.08, d: 'dano crítico' },
        { k: 'cr',  n: 'Taxa Crít.', ic: '◎', per: 0.03, d: 'chance de crítico' },
        { k: 'eng', n: 'Recarga',    ic: '⚡', per: 0.06, d: 'ganho de energia' },
        { k: 'dot', n: 'Dano DoT',   ic: '☠', per: 0.12, d: 'dano contínuo' },
        { k: 'fin', n: 'Dano Final', ic: '✦', per: 0.10, d: 'multiplicador final' }
      ];
      const BMAX = 10, bCost = L => Math.round(20 * Math.pow(L + 1, 1.5));
      const Build = {
        prevE: {},
        slot(id, s) {
          const b = save.bld[id] || (save.bld[id] = []);
          return b[s] || (b[s] = { t: BTYPES[s].k, lv: {} });
        },
        get(id, k) {
          const b = id && save.bld[id]; if (!b) return 0;
          const T = BTYPES.find(x => x.k === k); let n = 0;
          for (let s = 0; s < 6; s++) { const sl = b[s]; if (sl && sl.t === k) n += (sl.lv[k] | 0) * T.per; }
          return n;
        },
        mul(id) { return (1 + this.get(id, 'atk')) * (1 + this.get(id, 'fin')); },
        energyTick() {
          for (const id in st.energy) {
            const cur = st.energy[id], pv = this.prevE[id] === undefined ? cur : this.prevE[id], d = cur - pv, g = this.get(id, 'eng');
            if (d > 0 && g > 0 && cur < 100) st.energy[id] = Math.min(100, cur + d * g);
            this.prevE[id] = st.energy[id];
          }
        }
      };
      let bldId = null;
      function renderBuild() {
        const owned = Object.keys(ROSTER).filter(id => save.owned.includes(id));
        if (!bldId || !owned.includes(bldId)) bldId = owned[0];
        $('bdMats').textContent = save.mats;
        const tabs = $('bdTabs'), box = $('bdSlots'); tabs.textContent = ''; box.textContent = '';
        owned.forEach(id => {
          const b = document.createElement('button'); b.type = 'button'; b.className = 'btab' + (id === bldId ? ' on' : '');
          b.style.setProperty('--c', ROSTER[id].color); b.innerHTML = fighterIcon(id) + '<span>' + ROSTER[id].short + '</span>';
          b.addEventListener('click', () => { sfx.ui(); bldId = id; renderBuild(); });
          tabs.appendChild(b);
        });
        const col = ROSTER[bldId].color;
        for (let s = 0; s < 6; s++) {
          const sl = Build.slot(bldId, s), T = BTYPES.find(x => x.k === sl.t), L = sl.lv[sl.t] | 0;
          const card = document.createElement('div'); card.className = 'bslot'; card.style.setProperty('--c', col);
          let h = '<div class="bh"><b>Slot ' + (s + 1) + ' · ' + T.ic + ' ' + T.n + '</b><span>Nv ' + L + '/' + BMAX + '</span></div><div class="bchips">';
          BTYPES.forEach(x => { h += '<button type="button" class="chip' + (x.k === sl.t ? ' on' : '') + '" data-k="' + x.k + '">' + x.ic + ' ' + x.n + (sl.lv[x.k] ? ' <em>' + sl.lv[x.k] + '</em>' : '') + '</button>'; });
          h += '</div><div class="bfx">+' + Math.round(L * T.per * 100) + '% ' + T.d + (L < BMAX ? ' → +' + Math.round((L + 1) * T.per * 100) + '%' : ' (máx.)') + '</div>';
          card.innerHTML = h;
          const up = document.createElement('button'); up.type = 'button'; up.className = 'big bup';
          const cost = bCost(L);
          up.textContent = L >= BMAX ? 'Nível máximo' : 'Melhorar · ' + cost + ' núcleos';
          up.disabled = L >= BMAX || save.mats < cost;
          up.addEventListener('click', () => { if (save.mats < cost || L >= BMAX) return; save.mats -= cost; sl.lv[sl.t] = L + 1; Sis.ev('build', 1); persist(); sfx.ui(); renderBuild(); });
          card.appendChild(up);
          card.querySelectorAll('.chip').forEach(c => c.addEventListener('click', () => { sfx.ui(); sl.t = c.dataset.k; persist(); renderBuild(); }));
          box.appendChild(card);
        }
        const tot = $('bdTotal'); tot.textContent = BTYPES.map(x => x.n + ' +' + Math.round(Build.get(bldId, x.k) * 100) + '%').join(' · ');
      }

      // áudio: samples recortados dos arquivos de som do jogo (pasta sons/)
      const sfx = (() => {
        const BANCOS = { tap: 4, ok: 3, note: 7, drop: 6, hitL: 5, hitH: 4, kick: 1, sub: 2, ring: 1, zap: 6, glitch: 5, swish: 4, voc: 10, swell: 4, crackle: 4, tick: 3 };
        let ac = null, master = null, carregando = false, vivos = 0;
        const buf = {}, ultimo = {}, quando = {};
        function decodificar(c, dados) {
          return new Promise((ok, erro) => { const p = c.decodeAudioData(dados, ok, erro); if (p && p.catch) p.catch(erro); });
        }
        function carregar(c) {
          if (carregando) return;
          carregando = true;
          Object.keys(BANCOS).forEach(b => {
            for (let i = 1; i <= BANCOS[b]; i++) {
              const nome = b + i;
              Promise.resolve().then(() => { const t = atob((window.SONS || {})[nome] || ''); const u = new Uint8Array(t.length); for (let k = 0; k < t.length; k++) u[k] = t.charCodeAt(k); return decodificar(c, u.buffer); }).then(x => { buf[nome] = x; }).catch(() => {});
            }
          });
        }
        function ensure() {
          if (save.muted) return null;
          if (!ac) {
            const Ctx = window.AudioContext || window.webkitAudioContext;
            if (!Ctx) return null;
            ac = new Ctx();
            const comp = ac.createDynamicsCompressor();
            comp.threshold.value = -14; comp.knee.value = 12; comp.ratio.value = 5; comp.attack.value = 0.004; comp.release.value = 0.16;
            master = ac.createGain(); master.gain.value = 0.9;
            master.connect(comp); comp.connect(ac.destination);
            carregar(ac);
          }
          if (ac.state === 'suspended') ac.resume().catch(() => {});
          return ac;
        }
        // toca um som do banco. o: g volume, r velocidade (altura), d atraso em s, i variação fixa, lo/hi faixa de variações, j sorteio de altura
        function play(banco, o) {
          o = o || {};
          const c = ensure();
          if (!c) return;
          const n = BANCOS[banco];
          const lo = o.lo || 1, hi = Math.min(o.hi || n, n);
          let i = o.i != null ? o.i : lo + Math.floor(Math.random() * (hi - lo + 1));
          if (o.i == null && hi > lo && i === ultimo[banco]) i = i < hi ? i + 1 : lo;
          ultimo[banco] = i;
          const b = buf[banco + i];
          if (!b) return;
          const agora = c.currentTime;
          if (!o.d) {
            if (quando[banco] != null && agora - quando[banco] < (o.gap != null ? o.gap : 0.03)) return;
            quando[banco] = agora;
          }
          if (vivos > 28) return;
          const src = c.createBufferSource();
          src.buffer = b;
          const j = o.j != null ? o.j : 0.05;
          src.playbackRate.value = (o.r || 1) * (1 + (Math.random() * 2 - 1) * j);
          const g = c.createGain();
          g.gain.value = o.g != null ? o.g : 0.6;
          src.connect(g).connect(master);
          vivos++;
          src.onended = () => { vivos--; };
          src.start(agora + (o.d || 0));
        }
        return {
          isEnabled: () => !save.muted,
          toggle() {
            save.muted = !save.muted;
            persist();
            if (!save.muted) this.ok();
            return !save.muted;
          },
          unlock() { ensure(); },
          // menus
          ui() { play('tap', { g: 0.55, r: 1, j: 0.04, gap: 0.04 }); },
          ok() { play('ok', { g: 0.5, r: 1, j: 0.03 }); },
          nav() { play('ok', { g: 0.5, r: 1.12, j: 0.02 }); play('swish', { g: 0.16, r: 1.25, d: 0.02, j: 0.05 }); },
          back() { play('tick', { g: 0.95, r: 0.9 }); play('tap', { g: 0.35, r: 0.8, d: 0.02 }); },
          // golpes
          hit(heavy, crit) {
            if (heavy) { play('hitH', { g: 0.62, r: 1, j: 0.08, gap: 0.05 }); play('sub', { i: 2, g: 0.11, r: 1.1, d: 0.005 }); }
            else play('hitL', { g: 0.5, r: 1, j: 0.1, gap: 0.04 });
            if (crit) { play('ring', { g: 0.22, r: 1.6, d: 0.01, j: 0.03 }); play('zap', { lo: 1, hi: 3, g: 0.22, r: 1.2, d: 0.012 }); }
          },
          // fuzil (zap + percussão seca)
          rifle(heavy) {
            if (heavy) { play('zap', { lo: 1, hi: 3, g: 0.5, r: 0.78, j: 0.06 }); play('hitH', { g: 0.5, r: 1.05, d: 0.004 }); }
            else { play('zap', { lo: 1, hi: 3, g: 0.4, r: 1.05, j: 0.08 }); play('hitL', { g: 0.22, r: 1.2, d: 0.003 }); }
          },
          // foice (ar e vocal granular)
          scythe(heavy) {
            play('swish', { lo: 1, hi: 2, g: heavy ? 0.5 : 0.36, r: heavy ? 0.85 : 1.15, j: 0.06 });
            play('glitch', { lo: 1, hi: 3, g: heavy ? 0.3 : 0.2, r: heavy ? 0.9 : 1.2, d: 0.015 });
            if (heavy) play('voc', { lo: 3, hi: 5, g: 0.16, r: 1.3, d: 0.02 });
          },
          // lâmina (metálico: zap agudo + anel)
          blade(heavy) {
            play('swish', { lo: 3, hi: 4, g: heavy ? 0.42 : 0.3, r: heavy ? 0.9 : 1.3, j: 0.06 });
            play('zap', { lo: 4, hi: 6, g: heavy ? 0.42 : 0.3, r: heavy ? 0.9 : 1.25, d: 0.01 });
            if (heavy) play('ring', { g: 0.2, r: 1.3, d: 0.02 });
          },
          // habilidades e trocas
          link() {
            play('note', { i: 3, g: 0.4, r: 1, j: 0.01 }); play('note', { i: 5, g: 0.38, r: 1, d: 0.06, j: 0.01 }); play('note', { i: 7, g: 0.36, r: 1, d: 0.12, j: 0.01 });
            play('voc', { lo: 1, hi: 4, g: 0.26, r: 1.2, d: 0.03 });
          },
          quickswap() { play('note', { i: 5, g: 0.45, j: 0.01 }); play('note', { i: 7, g: 0.4, d: 0.045, j: 0.01 }); play('tick', { g: 0.3, d: 0.01 }); },
          swap() { play('ok', { g: 0.42, r: 1.2, j: 0.02 }); play('tick', { g: 0.6, d: 0.01 }); },
          skill() { play('glitch', { lo: 1, hi: 5, g: 0.4, r: 1.1 }); play('voc', { lo: 1, hi: 10, g: 0.2, r: 1.4, d: 0.015 }); play('ok', { g: 0.22, r: 1.3, d: 0.02 }); },
          overbreak() {
            play('sub', { i: 1, g: 0.5, r: 0.95 });
            play('glitch', { lo: 1, hi: 5, g: 0.45, r: 0.9, d: 0.01 });
            play('ring', { g: 0.4, r: 1.2, d: 0.03 });
            play('voc', { lo: 5, hi: 10, g: 0.35, r: 0.8, d: 0.04 });
            play('note', { i: 7, g: 0.4, d: 0.12 });
          },
          ultSlash() { play('zap', { g: 0.38, r: 1, j: 0.14, gap: 0.04 }); play('swish', { g: 0.14, r: 1.4, d: 0.01 }); },
          stab() { play('kick', { g: 0.75, r: 1 }); play('zap', { lo: 4, hi: 6, g: 0.4, r: 0.8, d: 0.006 }); play('glitch', { lo: 1, hi: 5, g: 0.2, r: 0.85, d: 0.02 }); },
          whoosh() { play('swish', { g: 0.3, r: 0.95, j: 0.12, gap: 0.06 }); },
          reawake() {
            play('swell', { lo: 1, hi: 4, g: 0.5, r: 1, j: 0.03 });
            play('voc', { lo: 1, hi: 10, g: 0.4, r: 1, d: 0.12, j: 0.03 });
            play('note', { i: 6, g: 0.3, d: 0.28 }); play('ring', { g: 0.28, r: 1.15, d: 0.3 });
          },
          rumble() { play('sub', { i: 1, g: 0.42, r: 1, j: 0.04, gap: 0.12 }); play('swell', { lo: 1, hi: 4, g: 0.22, r: 0.6, d: 0.02 }); },
          shatter() { play('crackle', { lo: 1, hi: 4, g: 0.6, r: 1.1 }); play('glitch', { lo: 1, hi: 5, g: 0.38, r: 1.15, d: 0.005 }); play('tick', { g: 0.65, d: 0.03 }); },
          drop(i) { play('drop', { i: 1 + (i % 6 + 6) % 6, g: 0.3, r: 1 + (Math.floor(i / 6) % 3) * 0.06, j: 0.02, gap: 0.025 }); },
          bells(n) { const f = [3, 4, 5, 6, 5, 4]; for (let i = 0; i < (n || 6); i++) play('note', { i: f[i % 6], g: 0.34, r: 1, d: i * 0.07, j: 0.005 }); },
          cap() {
            play('kick', { g: 0.85, r: 0.95 });
            play('sub', { i: 2, g: 0.38, r: 0.95, d: 0.005 });
            play('ring', { g: 0.3, r: 1.1, d: 0.02 });
            play('glitch', { lo: 1, hi: 5, g: 0.26, r: 0.9, d: 0.03 });
          },
          gacha(stars) {
            if (stars === 5) {
              play('note', { i: 3, g: 0.45, j: 0.005 }); play('note', { i: 5, g: 0.45, d: 0.09, j: 0.005 }); play('note', { i: 7, g: 0.48, d: 0.18, j: 0.005 });
              play('ring', { g: 0.36, r: 1, d: 0.18 }); play('voc', { lo: 1, hi: 4, g: 0.28, d: 0.2 });
            } else if (stars === 4) {
              play('note', { i: 2, g: 0.42, j: 0.005 }); play('note', { i: 5, g: 0.4, d: 0.08, j: 0.005 });
            } else {
              play('ok', { g: 0.4, r: 0.9, j: 0.02 });
            }
          }
        };
      })();

      // utilit\u00e1rios
      const $ = id => document.getElementById(id);
      const clamp = (v, a, b) => v < a ? a : v > b ? b : v;
      const lerp = (a, b, t) => a + (b - a) * t;
      const ease = t => t * t * (3 - 2 * t);
      const rnd = (a, b) => a + Math.random() * (b - a);
      const pick = list => list[Math.floor(Math.random() * list.length)];
      const full = n => Math.round(n).toLocaleString('pt-BR');
      const dec = (n, d) => n.toFixed(d).replace('.', ',');
      function short(n) {
        if (n >= 1e15) return dec(n / 1e15, 2) + ' qua';
        if (n >= 1e12) return dec(n / 1e12, 2) + ' tri';
        if (n >= 1e9)  return dec(n / 1e9, 2) + ' bi';
        if (n >= 1e6)  return dec(n / 1e6, 1) + ' mi';
        if (n >= 1e3)  return dec(n / 1e3, 1) + ' mil';
        return String(Math.round(n));
      }
      const multLabel = m => '×' + (Number.isInteger(Math.round(m * 10) / 10) ? Math.round(m) : dec(m, 1));

      // arquitetura de alvos
      const dummy = { hp: 0, maxHp: 0, res: null, size: 1.7, col: '#a9b2c6', id: 'dummy', name: 'DUMMY', x: 0.5, z: -0.3, yaw: 0.55, r: 1.15, shake: 0, flash: 0, alive: true };
      const enemies = [dummy];
      function getPrimaryTarget() {
        return enemies.find(e => e.alive) || dummy;
      }
      function hitTargetsInRadius(x, z, r, fn) {
        const list = enemies.filter(e => e.alive && Math.hypot(e.x - x, e.z - z) <= r + (e.r || 1));
        if (!list.length) {
          const t = getPrimaryTarget();
          if (t) fn(t);
        } else {
          list.forEach(fn);
        }
      }

      // estado da batalha
      let time = 0, freeze = 0, shake = 0, flash = 0, dim = 0, crackT = 0;
      const timers = {}, dots = {};
      const st = {
        active: 'atk', cd: {}, charges: {}, energy: {}, carga: 0, fluxo: 0,
        combo: 0, comboEnd: 0, busy: 0, lock: 0, ultUntil: 0,
        swapAt: 0, queued: null, dotCount: 0, offNext: 2,
        hitCombo: 0, hitComboTimer: 0, hitPopTimer: 0,
        chainStacks: 0,
        chainProg: {
          zah: { qs1: 0, qs2: 0 },
          lyr: { qs1: 0, qs2: 0 },
          kai: { qs1: 0, qs2: 0 }
        },
        activeFieldAct: null,
        forcedEntry: false,
        forcedExit: {},
        lyraField: 0,
        lyraPulseCd: 0,
        sa: null, reawOn: false, silFin: false,
        bombs: 0, kitPend: 0, bombTick: 1, bar: null,
        sup: { atk: 0, sil: 0 },
        gol: null, ga: null, golChain: 0, golChainI: 0, ornT: 0, golFieldAt: -99, golPortalAt: -99
      };
      const player = { x: -2.3, z: 1.7, y: 0, yaw: 2.2, dash: null, jump: null, spin: 0, bump: 0, moving: false, swing: 0 };
      const cam = { x: -0.9, z: 0.7 };

      let queue = [], nums = [], parts = [], slashes = [], rings = [], orbs = [], pops = [], ghosts = [];
      let beams = [], fieldActors = [], callouts = [];
      let gifts = [], orns = [];
      let banner = null, cine = null;
      let hits = [], total = 0, best = 0, firstHit = null;

      const ambient = Array.from({ length: 24 }, () => ({
        x: rnd(-8, 8), y: rnd(0.2, 3.6), z: rnd(-7, 7),
        vy: rnd(0.12, 0.32), phase: rnd(0, 6.283), s: rnd(1.5, 3)
      }));

      const after = (delay, fn) => queue.push({ t: time + delay, fn });
      const inTeam = id => save.team.includes(id);
      const chainMult = () => 1 + st.chainStacks * CHAIN_BONUS * Math.max(1, ...save.team.filter(isChain).map(kp));
      const isChainUltReady = id => {
        if (!isChain(id)) return st.energy[id] >= 100;
        const p = st.chainProg[id];
        return p.qs1 >= 2 && p.qs2 >= 2 && st.energy[id] >= 100;
      };

      function resetBattle() {
        time = freeze = shake = flash = dim = crackT = 0;
        queue = []; nums = []; parts = []; slashes = []; rings = []; orbs = []; pops = []; ghosts = [];
        beams = []; fieldActors = []; callouts = [];
        gifts = []; orns = [];
        banner = cine = null;
        hits = []; total = best = 0; firstHit = null;
        for (const id in EFFECTS) timers[id] = 0;
        for (const id in DOTS) dots[id] = { stacks: 0, left: 0, tick: 0, atk: 0, gol: false };
        for (const id in ROSTER) {
          st.cd[id] = [0, 0];
          st.charges[id] = [ROSTER[id].s[0].maxCharges || 1, ROSTER[id].s[1].maxCharges || 1];
          st.energy[id] = isChain(id) ? 0 : 100;
          st.forcedExit[id] = false;
        }
        CHAIN_IDS.forEach(id => { st.chainProg[id] = { qs1: 0, qs2: 0 }; });
        Object.assign(st, {
          active: save.team[0], carga: 0, fluxo: 0, combo: 0, comboEnd: 0,
          busy: 0, lock: 0, ultUntil: 0, swapAt: 0, queued: null, dotCount: 0, offNext: 2,
          hitCombo: 0, hitComboTimer: 0, hitPopTimer: 0,
          chainStacks: 0, activeFieldAct: null, forcedEntry: false, lyraField: 0, lyraPulseCd: 0,
          sa: null, reawOn: false, silFin: false,
          bombs: 0, kitPend: 0, bombTick: 1, bar: null,
          sup: { atk: 0, sil: 0 },
          gol: null, ga: null, golChain: 0, golChainI: 0, ornT: 0, golFieldAt: -99, golPortalAt: -99
        });
        Object.assign(player, { x: -2.3, z: 1.7, y: 0, yaw: 2.2, dash: null, jump: null, spin: 0, bump: 0, moving: false, swing: 0 });
        Object.assign(dummy, { shake: 0, flash: 0, alive: true });
        cam.x = -0.9; cam.z = 0.7;
      }

      // sistema de dano
      function buffSnapshot() {
        const symph = st.lyraField > 0;
        const crit = timers.eye > 0 || symph || timers.aurora > 0;
        const kCrit = Math.max(timers.eye > 0 ? kp('buf') : 1, symph ? kp('lyr') : 1, timers.aurora > 0 ? kp('vel') : 1);
        const kDot = Math.max(kCrit, timers.sight > 0 ? kp('iri') : 1);
        // Golla: campo de Natal (buffs) e debuffs dos enfeites. A torre de presentes amplifica os buffs em +50%.
        const gf = timers.gfield > 0, ga = timers.gamp > 0 ? 1 + GOL.amp : 1, kg = kp('gol');
        const gCr = gf ? GOL.field.cr * ga * kg : 0;
        const gCm = gf ? 1 + GOL.field.cm * ga * kg : 1;
        return {
          atk:     (timers.fury > 0 ? 10 * kp('buf') : symph ? 10 * kp('lyr') : 1) * (timers.guia > 0 ? 8 * kp('vel') : 1),
          cr:      (crit ? 1 : 0.3) + gCr,
          cm:      (crit ? 6 * kCrit : 1.5) * gCm,
          final:   (timers.apo > 0 ? 5 * kp('buf') : symph ? 5 * kp('lyr') : 1) * (timers.aurora > 0 ? 5 * kp('vel') : 1),
          def:     Math.max((timers.brk > 0 || symph) ? 0.95 : 0.5, timers.gdef > 0 ? 0.5 + 0.5 * GOL.def * kg : 0),
          vuln:    timers.mark > 0 ? 5 * K('deb', 'mir') : 1,
          col:     timers.col > 0 ? 4 * K('deb', 'mir', 'nox', 'vel') : 1,
          dcr:     (crit || timers.sight > 0 ? 1 : 0.25) + gCr,
          dcm:     (crit || timers.sight > 0 ? 6 * kDot : 1.5) * gCm,
          amp:     timers.bloom > 0 ? 5 * kp('iri') : 1,
          curse:   timers.curse > 0 ? 5 * K('nox', 'mir') : 1,
          frenzy:  timers.frenzy > 0 ? 3 * K('nox', 'mir') : 1,
          chain:   timers.chain > 0 ? chainMult() : 1,
          swapDmg: symph ? 10 * kp('lyr') : (timers.swapAmp > 0 ? 6 * kp('lyr') : 1),
          kVuln:   timers.kVuln > 0 ? 2.5 * kp('kai') : 1,
          rupt:    (timers.rupt > 0 ? 1.5 * K('sil', 'mir') : 1) * (timers.fiss > 0 ? 2 * kp('mir') : 1),
          g:       (timers.gvuln > 0 ? 1 + GOL.vuln * kg : 1) * (timers.gexp > 0 ? 1 + GOL.expo * kg : 1),
          gdot:    gf ? 1 + GOL.field.dot * ga * kg : 1
        };
      }
      const baseMult = b => b.atk * b.def * b.final * b.vuln * b.col * b.rupt * b.g;
      const totalStacks = () => Object.values(dots).reduce((a, d) => a + d.stacks, 0);

      // silver \u00b7 atacante reawake

      const DEBUFF_IDS = Object.keys(EFFECTS).filter(k => EFFECTS[k].deb);
      function debuffCount() {
        let n = 0;
        for (const id of DEBUFF_IDS) if (timers[id] > 0) n++;
        for (const t in dots) if (dots[t].stacks > 0) n++;
        return n;
      }

      function silverStats(b) {
        b = b || buffSnapshot();
        const n = debuffCount(), enh = n >= SIL.minDebuffs;
        const bonus = enh ? Math.min(SIL.cap * kp('sil'), n * SIL.perDebuff * kp('sil')) : 0;
        const ult = timers.reaw > 0 ? SIL.ultCr * kp('sil') : 0;
        const rate = b.cr + bonus + ult, over = Math.max(0, rate - 1);
        return { n, enh, bonus, ult, rate, over, cr: Math.min(1, rate), cm: b.cm + bonus + over };
      }
      const silverEnhanced = () => debuffCount() >= SIL.minDebuffs;

      function silSet(k, dur) { st.sa = { k, t: 0, dur }; }
      const silPose = () => st.sa && st.sa.k && st.sa.t < st.sa.dur ? { k: st.sa.k, p: clamp(st.sa.t / st.sa.dur, 0, 1) } : null;

      function kitSet(k, dur) { st.ka = { k, t: 0, dur }; }
      const kitPoseNow = () => st.ka && st.ka.k && st.ka.t < st.ka.dur ? { k: st.ka.k, p: clamp(st.ka.t / st.ka.dur, 0, 1) } : null;

      function deal(v, crit, opt, target) {
        const tgt = target || getPrimaryTarget();
        v *= rnd(0.96, 1.04);
        if (opt.who && !opt.raw) v *= Build.mul(opt.who) * copDmg(opt.who);
        if (!opt.raw) v = Run.mod(v, crit, opt, tgt);
        const fOb = timers.gfield > 0 && !opt.raw && !opt.overbreak;      // Campo de Natal: qualquer unidade causa Overbreak
        const soft = !!opt.soft || (fOb && !opt.big);
        const free = (!!opt.uncap || fOb || !!opt.raw) && !opt.overbreak;
        const overbreak = !!opt.overbreak || (free && (!!opt.big || fOb) && v > DMG_CAP);
        const capped = !overbreak && !free && v >= DMG_CAP;
        const brokenCap = overbreak && v > DMG_CAP;
        v = (overbreak || free) ? Math.round(v) : Math.min(DMG_CAP, Math.round(v));

        total += v;
        if (st.gol && !opt.raw) st.gol.rec += v;      // Torre de Presentes: dano registrado
        best = Math.max(best, v);
        if (firstHit === null) firstHit = time;
        hits.push({ t: time, v });
        Run.hit(v, opt, tgt);

        st.hitCombo++;
        st.hitComboTimer = 2.5;
        st.hitPopTimer = 0.12;

        spawnNumber(v, crit, capped, { ...opt, soft, brokenCap }, tgt);
        if (!opt.dot || opt.big) {
          tgt.shake = Math.max(tgt.shake, opt.big ? 1 : 0.4);
          tgt.flash = opt.big ? 1 : 0.6;
          burst(tgt.x, 1, tgt.z, opt.color, opt.big ? 24 : 5, opt.big ? 7 : 3.5);
          if (!capped && !brokenCap && !opt.silentHit) sfx.hit(!!opt.big, crit);
        }
        if (brokenCap && soft) {
          shake = Math.max(shake, 0.45);
          flash = Math.max(flash, 0.12);
        } else if (brokenCap) {
          shake = Math.max(shake, 1.8);
          flash = Math.max(flash, 1);
          crackT = 1.15;
          sfx.overbreak();
        } else if (capped) {
          shake = Math.max(shake, 1.2);
          flash = Math.max(flash, 0.7);
          sfx.cap();
        }
        return v;
      }

      function hit(id, mult, b, big, extra, target) {
        let v = ROSTER[id].atk * mult * baseMult(b), cr = b.cr, cm = b.cm;
        if (id === 'kit') {
          v *= (1 + totalStacks() * 0.5) * b.amp * b.gdot;
          cr = Math.max(cr, b.dcr);
          cm = Math.max(cm, b.dcm);
        } else if (isChain(id)) {
          v *= (b.chain || 1);
          if (extra && extra.isSwap) v *= (b.swapDmg || 1) * (b.kVuln || 1);
        }
        if (id === 'sil') { const sc = silverStats(b); cr = sc.cr; cm = sc.cm; }
        cr = Math.min(1, cr + Build.get(id, 'cr')); cm *= 1 + Build.get(id, 'cdm');
        const crit = Math.random() < cr;
        const sup = !!SUP[id];
        if (sup) v *= supMult(id);
        const r = deal(crit ? v * cm : v, crit, { big, color: ROSTER[id].color, who: id, chain: isChain(id), ...(sup ? { uncap: true, soft: true } : {}), ...(extra || {}) }, target);
        if (sup) st.sup[id] = Math.min(SUP[id].max, st.sup[id] + 1);
        return r;
      }

      const dotValue = (type, b) => dots[type].atk * DOT_COEF * dots[type].stacks * baseMult(b) * b.amp * b.curse * b.frenzy * b.gdot * kp(dots[type].who);

      function dotTick(type, mult, big, row) {
        if (!dots[type].stacks) return 0;
        const b = buffSnapshot(), dw = dots[type].who, crit = Math.random() < Math.min(1, b.dcr + Build.get(dw, 'cr'));
        return deal(dotValue(type, b) * mult * (1 + Build.get(dw, 'dot')) * (crit ? b.dcm * (1 + Build.get(dw, 'cdm')) : 1), crit, { dot: type, big, row, color: DOTS[type].c, who: dots[type].who });
      }

      function applyDot(type, n, who) {
        const d = dots[type];
        if (!d.stacks) d.tick = DOTS[type].phase;
        d.stacks = Math.min(DOT_MAX, d.stacks + n);
        d.left = Math.max(d.left, DOT_TIME);
        if (ROSTER[who].atk >= d.atk) d.who = who;
        d.atk = Math.max(d.atk, ROSTER[who].atk);
        st.dotCount = Math.min(DOT_NEED, st.dotCount + 1);
        const t = getPrimaryTarget();
        burst(t.x, 1.4, t.z, DOTS[type].c, 4, 2.5);
      }
      const applyAll = (n, who) => { for (const t in DOTS) applyDot(t, n, who); };

      // kitsu \u00b7 bombas

      const kitUnit = b => ROSTER.kit.atk * baseMult(b) * b.amp * b.curse * b.frenzy * b.gdot * (1 + totalStacks() * 0.5);
      function kitOrbits() { return st.bombs >= 1 ? Math.min(6, 1 + Math.floor(Math.log10(st.bombs + 1) * 2)) : 0; }
      function kitFeed(n) {
        st.kitPend += n;
        const k = Math.floor(st.kitPend / KIT.need);
        if (k <= 0) return;
        st.kitPend -= k * KIT.need;
        st.bombs += k;
        burst(player.x, 1.1, player.z, '#ff9a3d', Math.min(10, 2 + k), 3);
      }

      function kitApply(n) {
        const types = Object.keys(DOTS), base = Math.floor(n / types.length), extra = n % types.length;
        types.forEach((tp, i) => { const q = base + (i < extra ? 1 : 0); if (q > 0) applyDot(tp, q, 'kit'); });
        kitFeed(n);
      }

      function kitBoom(units, mult, o) {
        if (!(units > 0)) return 0;
        const { target, ...opt } = o || {};
        const b = buffSnapshot(), cr = Math.max(b.cr, b.dcr), cm = Math.max(b.cm, b.dcm);
        const v = kitUnit(b) * units * mult * kp('kit'), crit = Math.random() < cr;
        return deal(crit ? v * cm : v, crit, { overbreak: true, kind: 'dot', who: 'kit', color: '#ff9a3d', ...opt }, target);
      }

      function kitSkillBoom(t, big) {
        kitApply(Math.round(KIT.dots * kp('kit')));
        const used = st.bombs * KIT.skillBoom;
        if (!(used > 0)) return 0;
        st.bombs -= used;
        const tg = t || getPrimaryTarget();
        ring(tg.x, tg.z, '#ffb070', 2.4, 0.35, 6);
        burst(tg.x, 1.1, tg.z, '#ff9a3d', 12, 7);
        return kitBoom(used, KIT.boom, { target: tg, big: !!big, silentHit: true, soft: true });
      }
      const kitSpot = () => { const t = getPrimaryTarget(); return { x: t.x + 2.6, y: 1.7 + Math.sin(time * 3) * 0.2, z: t.z + 1.5 }; };

      function kitVolley() {
        const sp = st.active === 'kit' ? { x: player.x, y: 1.0, z: player.z } : kitSpot(), t = getPrimaryTarget();
        shootOrb('#ff9a3d', () => {
          ring(t.x + rnd(-0.6, 0.6), t.z + rnd(-0.6, 0.6), '#ff9a3d', 1.8, 0.3, 4);
          burst(t.x, 1, t.z, '#ffd27a', 8, 6);
          shake = Math.max(shake, 0.15);
          hit('kit', KIT.m.bar, buffSnapshot(), false, { silentHit: true }, t);
          kitApply(KIT.barDots);
          const used = st.bombs * KIT.barBoom;
          if (used > 0) { st.bombs -= used; kitBoom(used, KIT.boom, { target: t, soft: true, silentHit: true }); }
        }, sp);
      }

      // efeitos visuais
      let lane = 0;
      function spawnNumber(v, crit, capped, opt, tgt) {
        const mag = Math.log10(Math.max(v, 10));
        let size = 15 + Math.max(0, mag - 3) * 3.1 + (crit ? 2 : 0) + (opt.big ? 5 : 0);
        const brokenCap = !!opt.brokenCap;
        const n = {
          text: full(v), v, crit, capped, brokenCap, dot: opt.dot,
          pk: opt.chain ? 'chain' : (opt.dot || opt.kind === 'dot') ? 'dot' : crit ? 'crit' : 'norm',
          t: 0, life: brokenCap ? (opt.soft ? 1.3 : 2.4) : opt.big ? 2 : 1.05, top: capped || brokenCap || opt.big ? 1 : 0,
          tx: tgt ? tgt.x : dummy.x, tz: tgt ? tgt.z : dummy.z
        };
        if (opt.dot && !opt.big) {
          const s = DOTS[opt.dot].side;
          size *= 0.8;
          n.ox = s[0] * rnd(62, 104);
          n.oy = s[1] > 0 ? rnd(30, 48) : rnd(-16, 0);
        } else if (opt.row !== undefined) {
          n.ox = 0;
          n.oy = -20 - opt.row * 36;
        } else if (n.top) {
          n.ox = 0;
          n.oy = brokenCap ? -46 : -34;
        } else {
          const l = lane++ % 5;
          n.ox = (l % 2 ? 1 : -1) * rnd(12, 60);
          n.oy = -l * 24;
        }
        n.size = brokenCap ? 42 : capped ? 38 : Math.min(36, size);
        nums.push(n);
        if (nums.length > 55) nums.shift();
      }

      function burst(x, y, z, color, n, speed) {
        for (let i = 0; i < n; i++) {
          const a = rnd(0, 6.283);
          parts.push({
            x, y, z,
            vx: Math.cos(a) * rnd(1, speed),
            vy: rnd(1, speed),
            vz: Math.sin(a) * rnd(1, speed),
            g: 14, t: 0, life: rnd(0.25, 0.55), color, s: rnd(0.06, 0.15)
          });
        }
        if (parts.length > GRAF.particulas) parts.splice(0, parts.length - GRAF.particulas);
      }

      const ring = (x, z, color, r1, dur, width) => rings.push({ x, z, color, r1, dur: dur || 0.45, width: width || 4, t: 0 });
      const popIcon = (id, who) => pops.push({ id, who, t: 0 });
      const callout = (text, x, y, z, color) => callouts.push({ text, x, y, z, color, t: 0, dur: 1.05 });
      const addBeam = (x0, y0, z0, x1, y1, z1, color, width, dur) =>
        beams.push({ x0, y0, z0, x1, y1, z1, color, width: width || 6, t: 0, dur: dur || 0.22 });

      function slashArc(color, step, cx, cz) {
        const tgt = getPrimaryTarget();
        const tx = cx !== undefined ? cx : tgt.x, tz = cz !== undefined ? cz : tgt.z;
        const a0 = player.yaw + Math.PI - 1.4 + rnd(-0.3, 0.3);
        slashes.push({ type: 'arc', color, a0, dir: step === 1 ? -1 : 1, h: [0.7, 1.0, 1.3][step % 3], r: step === 2 ? 1.85 : 1.4, t: 0, dur: 0.18, tx, tz });
      }
      function slashLine(color, len, width, angle, shift, cx, cz) {
        const tgt = getPrimaryTarget();
        const tx = cx !== undefined ? cx : tgt.x, tz = cz !== undefined ? cz : tgt.z;
        slashes.push({ type: 'line', color, a: angle === undefined ? rnd(0, Math.PI) : angle, shift: shift || 0, len, width, t: 0, dur: 0.24, tx, tz });
      }
      const claws = color => [-14, 0, 14].forEach(s => slashLine(color, 2.4, 4.5, -0.9, s));

      // movimento & b\u00e1sicos
      function faceTarget() {
        const t = getPrimaryTarget();
        player.yaw = Math.atan2(t.x - player.x, t.z - player.z);
      }
      const ghost = id => ghosts.push({ x: player.x, z: player.z, yaw: player.yaw, id, t: 0 });

      function approach(maxRange) {
        const t = getPrimaryTarget();
        const limit = maxRange || 2;
        const stopAt = Math.max(1.85, limit - 0.2);
        const dx = t.x - player.x, dz = t.z - player.z, d = Math.hypot(dx, dz);
        faceTarget();
        if (d > limit) {
          const k = (d - stopAt) / d;
          ghost(st.active);
          player.dash = { fx: player.x, fz: player.z, tx: player.x + dx * k, tz: player.z + dz * k, t: 0, dur: 0.09 };
        }
      }

      function teleport(angle) {
        const t = getPrimaryTarget();
        ghost(st.active);
        player.dash = null;
        player.x = t.x + Math.cos(angle) * 1.9;
        player.z = t.z + Math.sin(angle) * 1.9;
        faceTarget();
      }

      function basic() {
        if (cine || time < st.busy || time < st.lock) return;
        const id = st.active, tgt = getPrimaryTarget();
        if (time > st.comboEnd) st.combo = 0;
        const step = st.combo % 3;
        st.combo++;
        st.comboEnd = time + 1.1;
        st.busy = time + (step === 2 ? 0.34 : 0.23);

        if (id === 'zah') {
          approach(4.2);
          player.bump = 1;
          if (step === 2) player.spin = 0.28;
          after(0.06, () => {
            const yaw = Math.atan2(tgt.x - player.x, tgt.z - player.z);
            const fx = player.x + Math.sin(yaw) * 0.65, fz = player.z + Math.cos(yaw) * 0.65;
            if (step === 0) {
              addBeam(fx, player.y + 0.75, fz, tgt.x, 1.0, tgt.z, '#fff4d6', 5, 0.16);
              sfx.rifle(false);
              hit('zah', 1.3, buffSnapshot(), false, { silentHit: true }, tgt);
            } else if (step === 1) {
              addBeam(fx, player.y + 0.8, fz, tgt.x, 1.15, tgt.z, '#e8a848', 6, 0.18);
              addBeam(fx, player.y + 0.65, fz, tgt.x, 0.75, tgt.z, '#fff4d6', 4, 0.18);
              sfx.rifle(false);
              hit('zah', 1.7, buffSnapshot(), false, { silentHit: true }, tgt);
            } else {
              addBeam(fx, player.y + 0.85, fz, tgt.x, 1.0, tgt.z, '#ff9d47', 9, 0.24);
              ring(tgt.x, tgt.z, '#e8a848', 2.6, 0.35, 5);
              burst(tgt.x, 1.0, tgt.z, '#e8a848', 12, 4.5);
              sfx.rifle(true);
              hitTargetsInRadius(tgt.x, tgt.z, 2.5, e => hit('zah', 2.4, buffSnapshot(), false, { silentHit: true }, e));
            }
            st.energy.zah = Math.min(100, st.energy.zah + 3);
          });
          return;
        }

        if (id === 'kai') {
          approach(2.6);
          player.bump = 1;
          player.swing = 0.24;
          if (step === 2) player.spin = 0.3;
          after(0.06, () => {
            sfx.scythe(step === 2);
            if (step === 0) {
              slashArc('#ff2a6d', 0);
              hit('kai', 1.35, buffSnapshot(), false, { silentHit: true }, tgt);
            } else if (step === 1) {
              slashArc('#ffffff', 1);
              slashLine('#ff2a6d', 3.0, 5, 0.6);
              hit('kai', 1.75, buffSnapshot(), false, { silentHit: true }, tgt);
            } else {
              slashArc('#ff2a6d', 2);
              ring(tgt.x, tgt.z, '#ff2a6d', 2.9, 0.35, 6);
              hitTargetsInRadius(tgt.x, tgt.z, 2.8, e => hit('kai', 2.5, buffSnapshot(), false, { silentHit: true }, e));
            }
            st.energy.kai = Math.min(100, st.energy.kai + 3);
          });
          return;
        }

        if (id === 'lyr') {
          approach(3.8);
          player.bump = 1;
          after(0.07, () => {
            addBeam(player.x, player.y + 0.7, player.z, tgt.x, 1.0, tgt.z, '#38e8ff', 4 + step * 2, 0.16);
            sfx.link();
            hit('lyr', [1.0, 1.2, 1.6][step], buffSnapshot(), false, { silentHit: true }, tgt);
            st.energy.lyr = Math.min(100, st.energy.lyr + 3);
          });
          return;
        }

        if (id === 'sil') {
          approach(2.5);
          player.bump = 1;
          player.swing = 0.24;
          silSet(['slashA', 'slashB', 'slashC'][step], step === 2 ? 0.34 : 0.23);
          after(0.07, () => {
            sfx.blade(step === 2);
            if (step === 0) slashArc('#e8eefc', 0);
            else if (step === 1) { slashArc('#ffffff', 1); slashLine('#ff5a47', 3.0, 5, 0.6); }
            else { slashArc('#ff5a47', 2); ring(tgt.x, tgt.z, '#e8eefc', 2.6, 0.35, 6); }
            hit('sil', SIL.m.b[step], buffSnapshot(), false, { silentHit: true }, tgt);
            st.energy.sil = Math.min(100, st.energy.sil + 3);
          });
          return;
        }

        if (id === 'gol') {
          faceTarget();
          player.bump = 1;
          after(0.06, () => {
            shootOrb(pick(GOL_COLORS), () => {
              burst(tgt.x, 1, tgt.z, '#ffffff', 5, 3.5);
              hit('gol', GOL.m.b[step], buffSnapshot(), false, { silentHit: true }, tgt);
              st.energy.gol = Math.min(100, st.energy.gol + 3);
            });
          });
          return;
        }

        approach();
        player.bump = 1;
        if (id === 'kit') kitSet(['spinA', 'spinB', 'spinC'][step], step === 2 ? 0.34 : 0.26);
        if (id === 'atk') st.carga = Math.min(CARGA_MAX, st.carga + 1);
        const count = st.combo;
        after(0.07, () => {
          if (id === 'kit') { slashArc('#ff9a3d', step); burst(tgt.x, 1, tgt.z, '#ffd27a', 5, 4); }
          else slashArc(ROSTER[id].color, step);
          hit(id, [1, 1.25, 1.75][step], buffSnapshot(), false, null, tgt);
          st.energy[id] = Math.min(100, st.energy[id] + 3);
          if (id === 'kit') { applyDot(Object.keys(DOTS)[(count - 1) % 4], 1, id); kitFeed(1); }
          if (step === 2 && id === 'nox') applyDot('poison', 1, id);
          if (step === 2 && id === 'iri') applyDot('shock', 1, id);
        });
      }

      // sistema chain
      function canQuickswap() {
        const a = st.activeFieldAct;
        return a && a.who === st.active && !a.detached && a.t >= a.qsStart && a.t <= a.qsEnd && fieldActors.length === 0;
      }

      function registerChainQS(who, type) {
        if (!isChain(who)) return;
        const p = st.chainProg[who];
        if (type === 's1') p.qs1 = Math.min(2, p.qs1 + 1);
        else if (type === 's2') p.qs2 = Math.min(2, p.qs2 + 1);
        st.energy[who] = Math.min(100, st.energy[who] + 25);
        st.chainStacks = Math.min(CHAIN_MAX, st.chainStacks + 1);
        timers.chain = CHAIN_TIME;
        if (who === 'lyr' && (type === 's1' || type === 's2')) {
          st.forcedEntry = true;
          callout('ELO FORÇADO!', player.x, player.y + 2.0, player.z, '#38e8ff');
        }
      }

      function createFieldAction(who, type, opts) {
        const o = opts || {};
        const tgt = getPrimaryTarget();
        const startX = o.x !== undefined ? o.x : player.x;
        const startZ = o.z !== undefined ? o.z : player.z;
        const yaw = Math.atan2(tgt.x - startX, tgt.z - startZ);
        const side = Math.random() < 0.5 ? 1 : -1;
        const sx = Math.cos(yaw) * side, sz = -Math.sin(yaw) * side;

        const durMap = {
          zah: { s1: 1.35, s2: 1.50, ult: 2.10 },
          lyr: { s1: 1.15, s2: 1.15 },
          kai: { s1: 1.30, s2: 1.55, ult: 2.05 }
        };
        const dur = (durMap[who] && durMap[who][type]) || 1.2;

        const act = {
          who, type,
          t: 0, dur,
          qsStart: 0.04,
          qsEnd: Math.min(dur - 0.1, 0.92),
          detached: !!o.detached,
          isSwap: !!o.isSwap,
          x: startX, y: 0, z: startZ, yaw,
          sx, sz, pillarH: 0, spinAng: 0, step: 0, sum: 0,
          b: buffSnapshot()
        };

        if (act.detached && fieldActors.length >= 1) return null;
        if (act.detached) {
          fieldActors.push(act);
        } else {
          st.activeFieldAct = act;
          st.lock = st.busy = time + (type === 'ult' ? 0.35 : dur);
        }
        ring(startX, startZ, ROSTER[who].color, 2.5, 0.4, 5);
        return act;
      }

      function stepFieldAction(a, dt, isPlayer) {
        a.t += dt;
        const tgt = getPrimaryTarget();
        a.yaw = Math.atan2(tgt.x - a.x, tgt.z - a.z);
        const swapBonus = a.detached || a.isSwap;

        if (a.who === 'zah') {
          if (a.type === 's1') {
            if (a.t < 1.1) {
              const spd = 2.4 * (1 - a.t / 1.25);
              a.x = clamp(a.x + a.sx * spd * dt, -7.2, 7.2);
              a.z = clamp(a.z + a.sz * spd * dt, -6.2, 6.2);
            }
            const shotTimes = [0.14, 0.38, 0.64, 0.90];
            while (a.step < 4 && a.t >= shotTimes[a.step]) {
              a.step++;
              const fx = a.x + Math.sin(a.yaw) * 0.7, fz = a.z + Math.cos(a.yaw) * 0.7;
              addBeam(fx, a.y + 0.85, fz, tgt.x, rnd(0.7, 1.3), tgt.z, a.step % 2 ? '#fff4d6' : '#e8a848', 7, 0.18);
              burst(tgt.x, 1.0, tgt.z, '#e8a848', 8, 5);
              shake = Math.max(shake, 0.25);
              sfx.rifle(false);
              hit('zah', 3.4, a.b, false, { silentHit: true, isSwap: swapBonus }, tgt);
            }
            if (a.step === 4 && a.t >= 1.22) {
              a.step = 5;
              ring(tgt.x, tgt.z, '#e8a848', 4.2, 0.48, 8);
              burst(tgt.x, 1.1, tgt.z, '#fff4d6', 20, 6.5);
              shake = Math.max(shake, 0.65);
              sfx.rifle(true);
              hitTargetsInRadius(tgt.x, tgt.z, 3.6, e => hit('zah', 9.0, a.b, true, { silentHit: true, isSwap: swapBonus }, e));
            }
          } else if (a.type === 's2') {
            if (a.t < 0.25) a.pillarH = a.y = 2.1 * ease(a.t / 0.25);
            else if (a.t < 1.25) a.pillarH = a.y = 2.1;
            else a.pillarH = a.y = 2.1 * (1 - clamp((a.t - 1.25) / 0.25, 0, 1));

            if (a.step === 0 && a.t >= 0.95) {
              a.step = 1;
              const fx = a.x + Math.sin(a.yaw) * 0.7, fz = a.z + Math.cos(a.yaw) * 0.7;
              addBeam(fx, a.y + 0.85, fz, tgt.x, 1.0, tgt.z, '#ffffff', 16, 0.28);
              addBeam(fx, a.y + 0.85, fz, tgt.x, 1.0, tgt.z, '#e8a848', 24, 0.34);
              ring(tgt.x, tgt.z, '#e8a848', 5.2, 0.55, 9);
              burst(tgt.x, 1.0, tgt.z, '#e8a848', 28, 8);
              shake = Math.max(shake, 0.95);
              sfx.rifle(true);
              hitTargetsInRadius(tgt.x, tgt.z, 4.5, e => hit('zah', 17, a.b, true, { silentHit: true, isSwap: swapBonus }, e));
            }
            if (a.step === 1 && a.t >= 1.38) {
              a.step = 2;
              ring(tgt.x, tgt.z, '#8f3e24', 5.6, 0.5, 8);
              hitTargetsInRadius(tgt.x, tgt.z, 4.8, e => hit('zah', 10, a.b, true, { isSwap: swapBonus }, e));
            }
          } else if (a.type === 'ult') {
            a.y = 1.6 * Math.sin(Math.min(1, a.t / a.dur) * Math.PI);
            while (a.step < 6 && a.t >= 0.2 + a.step * 0.16) {
              a.step++;
              const ang = a.step * 1.05;
              const ex = tgt.x + Math.cos(ang) * 4.2, ez = tgt.z + Math.sin(ang) * 4.2;
              addBeam(ex, 2.2, ez, tgt.x, 1.0, tgt.z, a.step % 2 ? '#ffe14d' : '#ff5a47', 12, 0.25);
              burst(tgt.x, 1.1, tgt.z, '#e8a848', 10, 6);
              shake = Math.max(shake, 0.4);
              sfx.rifle(false);
              a.sum += hit('zah', 24, a.b, false, { silentHit: true, isSwap: true }, tgt);
            }
            if (a.step === 6 && a.t >= 1.45) {
              a.step = 7;
              addBeam(a.x, a.y + 0.9, a.z, tgt.x, 1.0, tgt.z, '#ffffff', 24, 0.42);
              addBeam(a.x, a.y + 0.9, a.z, tgt.x, 1.0, tgt.z, '#ffd84d', 42, 0.48);
              addBeam(a.x, a.y + 0.9, a.z, tgt.x, 1.0, tgt.z, '#ff3d5a', 54, 0.36);
              ring(tgt.x, tgt.z, '#ffffff', 8.5, 0.8, 12);
              ring(tgt.x, tgt.z, '#ffd84d', 6.5, 0.65, 10);
              burst(tgt.x, 1.2, tgt.z, '#ffd84d', 48, 10);
              hitTargetsInRadius(tgt.x, tgt.z, 5.5, e => {
                a.sum += hit('zah', 2200, a.b, true, { overbreak: true, isSwap: true, silentHit: true }, e);
              });
              banner = { title: 'OVERBREAK · Calibre Zero', value: a.sum, t: 0, ob: true };
            }
          }
        } else if (a.who === 'lyr') {
          a.y = 0.55 + Math.sin(a.t * 5) * 0.15;
          if (a.step === 0 && a.t >= 0.12) {
            a.step = 1;
            sfx.link();
            if (a.type === 's1') {
              applyEffect('eye', 'player');
              applyEffect('fury', 'player');
              ring(a.x, a.z, '#38e8ff', 4.0, 0.5, 6);
              addBeam(a.x, a.y + 0.7, a.z, tgt.x, 1.0, tgt.z, '#38e8ff', 9, 0.24);
              hit('lyr', 3.2, a.b, false, { silentHit: true, isSwap: swapBonus }, tgt);
            } else {
              applyEffect('brk', 'dummy');
              applyEffect('swapAmp', 'player');
              ring(tgt.x, tgt.z, '#38e8ff', 4.4, 0.55, 7);
              addBeam(a.x, a.y + 0.7, a.z, tgt.x, 1.0, tgt.z, '#8ef3ff', 10, 0.26);
              hit('lyr', 3.6, a.b, false, { silentHit: true, isSwap: swapBonus }, tgt);
            }
          }
          if (a.step === 1 && a.t >= 0.68) {
            a.step = 2;
            ring(tgt.x, tgt.z, '#38e8ff', 3.4, 0.45, 5);
            hitTargetsInRadius(tgt.x, tgt.z, 3.6, e => hit('lyr', 4.5, a.b, false, { isSwap: swapBonus }, e));
          }
        } else if (a.who === 'kai') {
          if (a.type === 's1') {
            const cutTimes = [0.12, 0.36, 0.62, 0.90];
            while (a.step < 4 && a.t >= cutTimes[a.step]) {
              a.step++;
              const ang = a.step * 1.7 + 0.4;
              a.x = tgt.x + Math.cos(ang) * 2.1;
              a.z = tgt.z + Math.sin(ang) * 2.1;
              a.yaw = Math.atan2(tgt.x - a.x, tgt.z - a.z);
              ghosts.push({ x: a.x, z: a.z, yaw: a.yaw, id: 'kai', t: 0 });
              slashLine('#ff2a6d', 4.4, 7, 0.78);
              slashLine('#ffffff', 4.0, 4.5, -0.78);
              sfx.scythe(a.step === 4);
              shake = Math.max(shake, 0.3);
              if (a.step === 1) applyEffect('kVuln', 'dummy');
              hitTargetsInRadius(tgt.x, tgt.z, 3.4, e => hit('kai', a.step === 4 ? 7.5 : 3.6, a.b, a.step === 4, { silentHit: true, isSwap: swapBonus }, e));
            }
          } else if (a.type === 's2') {
            a.spinAng += dt * 16;
            a.y = 0.7 * Math.sin(Math.min(1, a.t / a.dur) * Math.PI);
            const hitTimes = [0.18, 0.44, 0.70, 0.96, 1.24];
            while (a.step < 5 && a.t >= hitTimes[a.step]) {
              a.step++;
              ring(tgt.x, tgt.z, a.step % 2 ? '#ff2a6d' : '#ffffff', 4.6, 0.38, 6);
              slashArc('#ff2a6d', a.step % 3, tgt.x, tgt.z);
              sfx.scythe(a.step === 5);
              shake = Math.max(shake, 0.35);
              hitTargetsInRadius(tgt.x, tgt.z, 4.5, e => hit('kai', a.step === 5 ? 11.5 : 4.2, a.b, a.step === 5, { silentHit: true, isSwap: swapBonus }, e));
            }
          } else if (a.type === 'ult') {
            a.spinAng += dt * 18;
            while (a.step < 7 && a.t >= 0.16 + a.step * 0.16) {
              a.step++;
              const ang = a.step * 1.15;
              a.x = tgt.x + Math.cos(ang) * 2.5;
              a.z = tgt.z + Math.sin(ang) * 2.5;
              a.yaw = Math.atan2(tgt.x - a.x, tgt.z - a.z);
              ghosts.push({ x: a.x, z: a.z, yaw: a.yaw, id: 'kai', t: 0 });
              slashLine(a.step % 2 ? '#ff2a6d' : '#ffffff', 7.5, 8, ang);
              ring(tgt.x, tgt.z, '#ff2a6d', 4.8, 0.4, 6);
              sfx.scythe(false);
              shake = Math.max(shake, 0.35);
              hitTargetsInRadius(tgt.x, tgt.z, 4.6, e => {
                a.sum += hit('kai', 22, a.b, false, { silentHit: true, isSwap: true }, e);
              });
            }
            if (a.step === 7 && a.t >= 1.48) {
              a.step = 8;
              slashLine('#ffffff', 12, 18, 0.72);
              slashLine('#ff2a6d', 12, 16, -0.72);
              ring(tgt.x, tgt.z, '#ffffff', 8.0, 0.75, 11);
              ring(tgt.x, tgt.z, '#ff2a6d', 6.2, 0.6, 9);
              burst(tgt.x, 1.2, tgt.z, '#ff2a6d', 44, 10);
              hitTargetsInRadius(tgt.x, tgt.z, 5.5, e => {
                a.sum += hit('kai', 2000, a.b, true, { overbreak: true, isSwap: true, silentHit: true }, e);
              });
              banner = { title: 'OVERBREAK · Colheita do Abismo', value: a.sum, t: 0, ob: true };
            }
          }
        }

        if (isPlayer) {
          player.x = a.x; player.y = a.y; player.z = a.z; player.yaw = a.yaw;
        }
        if (a.t >= a.dur) {
          if (isPlayer) {
            player.y = 0;
            if (st.activeFieldAct === a) st.activeFieldAct = null;
          } else {
            burst(a.x, a.y + 0.7, a.z, ROSTER[a.who].color, 14, 4);
          }
          return true;
        }
        return false;
      }

      function pickMissingChainSkill(id) {
        if (!isChain(id)) return 's1';
        const p = st.chainProg[id];
        if (p.qs1 < 2) return 's1';
        if (p.qs2 < 2) return 's2';
        return 's1';
      }

      // skills gerais
      function spendCarga() {
        st.fluxo = st.carga > 0 ? Math.min(FLUXO_MAX, st.fluxo + 1) : 0;
        const k = (1 + CARGA_BONUS * st.carga) * (1 + FLUXO_BONUS * st.fluxo);
        st.carga = 0;
        return k;
      }
      function ultMult() {
        const f = Math.min(FLUXO_MAX, st.fluxo + (st.carga > 0 ? 1 : 0));
        return (1 + CARGA_BONUS * st.carga) * (1 + FLUXO_BONUS * f);
      }
      function spendUlt() {
        const k = ultMult();
        if (st.carga > 0) st.fluxo = Math.min(FLUXO_MAX, st.fluxo + 1);
        st.carga = 0;
        return k;
      }
      function nextSkillMult() {
        const f = st.carga > 0 ? Math.min(FLUXO_MAX, st.fluxo + 1) : 0;
        return (1 + CARGA_BONUS * st.carga) * (1 + FLUXO_BONUS * f);
      }

      function applyEffect(id, who) { timers[id] = EFFECTS[id].dur; popIcon(id, who || 'player'); }
      function shootOrb(color, onHit, from) {
        const f = from || { x: player.x, y: 0.7, z: player.z };
        orbs.push({ x: f.x, y: f.y, z: f.z, color, t: 0, dur: 0.24 });
        after(0.24, onHit);
      }
      function ultStart(dur) { st.lock = st.busy = st.ultUntil = time + dur; hideHint(); }

      const irisSpot = () => {
        const t = getPrimaryTarget();
        return { x: t.x - 2.1, y: 2.1 + Math.sin(time * 3) * 0.18, z: t.z - 0.6 };
      };
      const lyraSpot = () => {
        const t = getPrimaryTarget();
        const ang = time * 1.4;
        return { x: t.x + Math.cos(ang) * 2.7, y: 1.9 + Math.sin(time * 3.5) * 0.22, z: t.z + Math.sin(ang) * 2.7 };
      };

      function offFieldDot() {
        const low = Math.min(...Object.values(dots).map(d => d.stacks));
        const type = pick(Object.keys(DOTS).filter(t => dots[t].stacks === low));
        shootOrb(DOTS[type].c, () => applyDot(type, 1, 'iri'), irisSpot());
        st.energy.iri = Math.min(100, st.energy.iri + 2);
      }

      function startSpecial() {
        const t = getPrimaryTarget();
        st.dotCount = 0;
        ghost('nox');
        player.x = t.x - 1.9;
        player.z = t.z + 1;
        player.y = 0;
        player.dash = player.jump = null;
        faceTarget();
        cine = { kind: 'nox', t: 0, hit: false, yaw: player.yaw };
        st.lock = st.busy = st.ultUntil = time + 0.7;
        hideHint();
        sfx.skill();
      }

      function specialImpact() {
        const t = getPrimaryTarget();
        timers.frenzy = EFFECTS.frenzy.dur;
        popIcon('frenzy', 'dummy');
        applyAll(DOT_MAX, 'nox');
        let sum = 0;
        Object.keys(DOTS).forEach((dtType, i) => {
          dots[dtType].left = DOT_TIME + 8;
          sum += dotTick(dtType, 12, true, i);
          ring(t.x, t.z, DOTS[dtType].c, 3 + i * 1.3, 0.5 + i * 0.07, 7);
        });
        st.dotCount = 0;
        slashLine('#ffffff', 11, 16, 0.7);
        slashLine('#4f8dff', 11, 14, -0.7);
        shake = 1.5; flash = 1; freeze = 0.14;
        banner = { title: 'Ruptura do Nox, dano total', value: sum, t: 0 };
      }

      const curse = (color, effect, dot) => () => {
        const t = getPrimaryTarget();
        st.lock = st.busy = time + 0.25;
        faceTarget();
        const id = st.active;
        shootOrb(color, () => {
          applyEffect(effect, 'dummy');
          ring(t.x, t.z, color, 3);
          if (dot) applyDot(dot, 3, id);
          hit(id, 2, buffSnapshot());
        });
      };

      // golla · suporte natalina
      const GOL_COLORS = ['#e63946', '#2fbf71', '#ffd84d', '#4f8dff', '#ff7ac3'];
      const GOL_FX = ['gvuln', 'gdef', 'gexp', 'girr', 'gfield'];      // efeitos de skill que a torre de presentes estende
      const giftSize = i => 0.62 - 0.01 * i;
      const GIFT_Y = (() => { const a = [0]; for (let i = 0; i < GOL.ult.gifts; i++) a.push(a[i] + giftSize(i) * 0.5); return a; })();
      const giftRib = i => i % 5 === 2 ? '#e63946' : '#ffe9a6';
      const xmasOn = () => save.owned.includes('gol') && save.opts.xmas !== false;
      const rechargeMul = () => timers.gfield > 0 ? 1 + GOL.field.rec * (timers.gamp > 0 ? 1 + GOL.amp : 1) * kp('gol') : 1;
      function golSet(k, dur) { st.ga = { k, t: 0, dur }; }
      const golPoseNow = () => st.ga && st.ga.k && st.ga.t < st.ga.dur ? { k: st.ga.k, p: clamp(st.ga.t / st.ga.dur, 0, 1) } : null;
      const golTower = () => { const t = getPrimaryTarget(); return { x: t.x - 3.3, z: t.z - 2.7 }; };
      const golSpot = () => { const w = golTower(); return { x: w.x + 1.6, z: w.z + 0.9 }; };

      // neve (passiva da Golla e Campo de Natal)
      const snow = Array.from({ length: 150 }, () => ({ x: rnd(-9, 9), y: rnd(0, 7), z: rnd(-8, 8), vy: rnd(0.6, 1.3), ph: rnd(0, 6.283), s: rnd(1.6, 3.2) }));
      const snowCount = () => Math.min(snow.length, Math.round(GRAF.particulas * ((timers.gfield > 0 ? 0.5 : 0) + (xmasOn() ? 0.16 : 0) + (cine && cine.kind === 'gol' ? 0.6 : 0))));
      function updateSnow(dt) {
        const n = snowCount();
        for (let i = 0; i < n; i++) {
          const f = snow[i];
          f.y -= f.vy * dt;
          if (f.y < 0) { f.y = 7; f.x = rnd(-9, 9); f.z = rnd(-8, 8); }
        }
      }

      function updateGolla(dt) {
        if (timers.gvuln > 0) {                      // enfeites caindo do portal
          st.ornT -= dt;
          if (st.ornT <= 0 && orns.length < 26) {
            st.ornT = 0.2;
            const t = getPrimaryTarget(), a = rnd(0, 6.283), r = rnd(0.2, 1.9);
            orns.push({ x: t.x + Math.cos(a) * r, y: 4.2, z: t.z + Math.sin(a) * r, vy: -rnd(1, 3), t: 0, color: pick(GOL_COLORS), s: rnd(0.2, 0.3) });
          }
        }
        if (timers.gfield > 0) golChainTick(dt);
        const g = st.gol;
        if (!g) return;
        g.t += dt;
        for (const k of GOL_FX) if (timers[k] > 0) timers[k] = EFFECTS[k].dur;        // efeitos estendidos até a torre cair
        for (const ty in dots) if (dots[ty].gol && dots[ty].stacks) dots[ty].left = Math.max(dots[ty].left, GOL.dotLeft);
        timers.gult = Math.max(0.01, g.dur - g.t);
        const n = Math.min(GOL.ult.gifts, Math.floor(g.t / g.dur * (GOL.ult.gifts + 1)));
        while (g.n < n) {
          g.born[g.n] = g.t; g.n++;
          const w = golTower();
          ring(w.x, w.z, GOL_COLORS[g.n % 5], 1.4, 0.35, 4);
          burst(w.x, GIFT_Y[g.n] + 0.3, w.z, GOL_COLORS[g.n % 5], 6, 3);
          sfx.drop(g.n);
        }
        if (g.t >= g.dur) { if (Run.done) golFall(); else golCine('fin'); }
      }

      // Campo de Natal: força os Chains dos aliados (um a cada poucos segundos)
      function golChainTick(dt) {
        st.golChain -= dt;
        if (st.golChain > 0 || cine) return;
        const list = save.team.filter(id => isChain(id) && id !== st.active);
        if (!list.length) { st.golChain = 0.5; return; }
        const id = list[st.golChainI++ % list.length], sk = pickMissingChainSkill(id);
        const a = createFieldAction(id, sk, { detached: true, isSwap: true, x: player.x, z: player.z });
        if (!a) { st.golChain = 0.25; return; }
        st.golChain = GOL.field.chainEvery;
        registerChainQS(id, sk);
        callout('CHAIN FORÇADO · ' + ROSTER[id].short + '!', player.x, player.y + 2.2, player.z, '#35c98a');
        sfx.quickswap();
      }

      // a torre cai: 50% do dano registrado da equipe
      function golFall() {
        const g = st.gol, t = getPrimaryTarget(), w = golTower();
        st.gol = null; timers.gult = 0;
        applyEffect('gamp', 'player');
        const n = Math.max(6, g.n), each = g.rec * GOL.ult.share / n;
        let sum = 0;
        callout('A TORRE CAI!', w.x, GIFT_Y[Math.min(g.n, GOL.ult.gifts)] + 1.6, w.z, '#ffe9a6');
        shake = Math.max(shake, 0.8); sfx.rumble();
        for (let i = 0; i < n; i++) {
          const gi = Math.min(i, Math.max(0, g.n - 1)), last = i === n - 1;
          after(i * 0.08, () => {
            gifts.push({ x0: w.x, y0: GIFT_Y[gi] + 0.2, z0: w.z, x1: t.x + rnd(-0.7, 0.7), z1: t.z + rnd(-0.7, 0.7), t: 0, dur: 0.55,
              color: GOL_COLORS[gi % 5], rib: giftRib(gi), s: giftSize(gi) + 0.1, yaw: rnd(0, 6.283) });
          });
          after(i * 0.08 + 0.55, () => {
            const v = deal(each, false, { big: last, soft: !last, raw: true, uncap: true, color: '#ffd84d', who: 'gol', silentHit: true }, t);
            sum += v;
            ring(t.x, t.z, GOL_COLORS[i % 5], 2.2 + (i % 3), 0.4, 6);
            burst(t.x, 1.2, t.z, GOL_COLORS[i % 5], 10, 6);
            sfx.drop(i);
            if (last) {
              shake = 1.6; flash = 0.9; freeze = 0.08; sfx.cap();
              banner = { title: 'Torre de Presentes · ' + Math.round(GOL.ult.share * 100) + '% do dano registrado (' + short(g.rec) + ')', value: sum, t: 0 };
            }
          });
        }
      }

      const SKILLS = {
        atk: [
          () => {
            approach();
            const k = spendCarga(), b = buffSnapshot();
            st.lock = st.busy = time + 0.36;
            [0.06, 0.16, 0.27].forEach((d, i) => after(d, () => {
              slashLine('#ff8a7a', 2.6 + i * 0.3, 6);
              shake = Math.max(shake, 0.25);
              hit('atk', ATK.s1 * k, b);
            }));
          },
          () => {
            approach();
            const k = spendCarga(), b = buffSnapshot(), t = getPrimaryTarget();
            st.lock = st.busy = time + 0.46;
            player.jump = { t: 0, dur: 0.38, h: 2.6 };
            after(0.38, () => {
              ring(t.x, t.z, '#ff5a47', 4, 0.5, 7);
              shake = Math.max(shake, 0.8);
              hitTargetsInRadius(t.x, t.z, 3.6, e => hit('atk', ATK.s2 * k, b, true, null, e));
            });
          },
          () => {
            approach();
            const k = spendUlt(), b = buffSnapshot(), t = getPrimaryTarget();
            let sum = 0;
            ultStart(1.75);
            dim = 1.75;
            ring(player.x, player.z, '#ff5a47', 3, 0.5, 6);
            for (let i = 0; i < 8; i++) after(0.22 + i * 0.11, () => {
              teleport(i * 2.4);
              slashLine(i % 2 ? '#ffffff' : '#ff5a47', 5, 5);
              shake = Math.max(shake, 0.3);
              sfx.ultSlash();
              sum += hit('atk', ATK.ult.cut * k, b);
            });
            after(1.12, () => { teleport(2.3); player.jump = { t: 0, dur: 0.42, h: 3.6 }; });
            after(1.54, () => {
              slashLine('#ffffff', 11, 16);
              slashLine('#ff5a47', 9, 9);
              ring(t.x, t.z, '#ffffff', 7, 0.7, 10);
              ring(t.x, t.z, '#ff5a47', 5, 0.55, 8);
              shake = 1.5; flash = 1;
              sum += hit('atk', ATK.ult.fin * k, b, true, { overbreak: true, soft: false });
              freeze = 0.16;
              banner = { title: 'Lâmina do Fim, dano total', value: sum, t: 0 };
            });
          }
        ],
        buf: [
          () => {
            st.lock = st.busy = time + 0.25; approach();
            applyEffect('fury'); ring(player.x, player.z, '#ffc53d', 3.5);
            after(0.1, () => { slashArc('#ffc53d', 2); hit('buf', 2, buffSnapshot()); });
          },
          () => {
            st.lock = st.busy = time + 0.25; approach();
            applyEffect('eye'); ring(player.x, player.z, '#ffe9a6', 3.5);
            after(0.1, () => { slashLine('#ffc53d', 3, 6); hit('buf', 2, buffSnapshot()); });
          },
          () => {
            st.lock = st.busy = time + 0.6; approach();
            applyEffect('apo');
            for (let i = 0; i < 3; i++) after(i * 0.12, () => ring(player.x, player.z, '#ffc53d', 4 + i * 1.5, 0.6, 8));
            shake = Math.max(shake, 0.6); flash = 0.35;
            after(0.35, () => { burst(player.x, 1, player.z, '#ffc53d', 30, 6); hit('buf', 8, buffSnapshot(), true); });
          }
        ],
        deb: [
          curse('#a974ff', 'brk'),
          curse('#e07bff', 'mark'),
          () => {
            const t = getPrimaryTarget();
            st.lock = st.busy = time + 0.6; faceTarget();
            for (let i = 0; i < 3; i++) after(i * 0.12, () => ring(t.x, t.z, '#a974ff', 6 - i * 1.6, 0.5, 8));
            shootOrb('#a974ff', () => {});
            after(0.4, () => {
              applyEffect('col', 'dummy'); shake = Math.max(shake, 0.8); flash = 0.35;
              burst(t.x, 1, t.z, '#a974ff', 36, 7);
              hit('deb', 8, buffSnapshot(), true);
            });
          }
        ],
        kit: [

          () => {
            approach(3.0);
            const t = getPrimaryTarget();
            st.lock = st.busy = time + 0.42;
            player.bump = 1; player.swing = 0.3;
            kitSet('s1', 0.42);
            sfx.whoosh();
            [0.07, 0.18, 0.29].forEach((d, i) => after(d, () => {
              addBeam(player.x, 0.95, player.z, t.x, 1.0, t.z, i % 2 ? '#ffffff' : '#ff9a3d', 7, 0.14);
              slashLine(i % 2 ? '#ffffff' : '#ff9a3d', 3.0, 5, -0.9 + i * 0.9);
              ring(t.x, t.z, '#ff9a3d', 2.2 + i * 0.5, 0.3, 5);
              burst(t.x, 1, t.z, '#ffd27a', 8, 6);
              shake = Math.max(shake, 0.3);
              hit('kit', KIT.m.s1 / 3, buffSnapshot(), false, null, t);
              if (i === 2) kitSkillBoom(t, false);
            }));
          },

          () => {
            approach(3.0);
            const t = getPrimaryTarget();
            st.lock = st.busy = time + 0.62;
            player.jump = { t: 0, dur: 0.4, h: 2.6 };
            kitSet('s2', 0.66);
            sfx.whoosh();
            after(0.34, () => {
              for (let i = 0; i < 3; i++) after(i * 0.06, () => ring(t.x, t.z, i % 2 ? '#ffd27a' : '#ff7a3d', 3 + i * 1.4, 0.5, 8));
              burst(t.x, 1, t.z, '#ff9a3d', 30, 8);
              shake = Math.max(shake, 0.9); flash = Math.max(flash, 0.3);
              sfx.stab();
              hit('kit', KIT.m.s2, buffSnapshot(), true, { silentHit: true }, t);
              kitSkillBoom(t, true);
            });
          },

          () => kitCine()
        ],
        iri: [
          () => {
            const t = getPrimaryTarget();
            st.lock = st.busy = time + 0.25; approach();
            applyEffect('garden'); ring(t.x, t.z, '#ff7ac3', 3);
            st.offNext = 0.5;
            after(0.1, () => { applyDot('burn', 1, 'iri'); applyDot('shock', 1, 'iri'); hit('iri', 2, buffSnapshot()); });
          },
          () => {
            st.lock = st.busy = time + 0.25; approach();
            applyEffect('sight'); ring(player.x, player.z, '#ff7ac3', 3.5);
            after(0.1, () => { slashLine('#ff7ac3', 3, 6); hit('iri', 2, buffSnapshot()); });
          },
          () => {
            const t = getPrimaryTarget();
            st.lock = st.busy = time + 0.6; approach();
            applyEffect('bloom');
            for (let i = 0; i < 3; i++) after(i * 0.12, () => ring(t.x, t.z, '#ff7ac3', 2.5 + i * 1.4, 0.6, 8));
            shake = Math.max(shake, 0.6); flash = 0.35;
            after(0.35, () => { applyAll(1, 'iri'); burst(t.x, 1, t.z, '#ff7ac3', 30, 6); hit('iri', 8, buffSnapshot(), true); });
          }
        ],
        nox: [
          curse('#4f8dff', 'brk', 'poison'),
          curse('#7aa8ff', 'curse', 'bleed'),
          () => {
            const t = getPrimaryTarget();
            st.lock = st.busy = time + 0.6; faceTarget();
            for (let i = 0; i < 3; i++) after(i * 0.12, () => ring(t.x, t.z, '#4f8dff', 6 - i * 1.6, 0.5, 8));
            shootOrb('#4f8dff', () => {});
            after(0.4, () => {
              applyEffect('col', 'dummy'); applyAll(2, 'nox'); shake = Math.max(shake, 0.8); flash = 0.35;
              burst(t.x, 1, t.z, '#4f8dff', 36, 7);
              hit('nox', 8, buffSnapshot(), true);
            });
          }
        ],
        zah: [
          () => { createFieldAction('zah', 's1'); },
          () => { createFieldAction('zah', 's2'); },
          () => {
            st.chainProg.zah = { qs1: 0, qs2: 0 };
            createFieldAction('zah', 'ult', { isSwap: true });
            hideHint();
          }
        ],
        lyr: [
          () => { createFieldAction('lyr', 's1'); },
          () => { createFieldAction('lyr', 's2'); },
          () => {
            st.chainProg.lyr = { qs1: 0, qs2: 0 };
            st.lyraField = 20;
            st.forcedEntry = true;
            applyEffect('symph', 'player');
            applyEffect('eye', 'player');
            applyEffect('fury', 'player');
            applyEffect('brk', 'dummy');
            applyEffect('swapAmp', 'player');
            applyEffect('apo', 'player');
            sfx.link();
            const t = getPrimaryTarget();
            ring(player.x, player.z, '#38e8ff', 6.0, 0.7, 9);
            ring(t.x, t.z, '#38e8ff', 5.5, 0.65, 8);
            callout('SINFONIA PERPÉTUA 20s!', player.x, player.y + 2.1, player.z, '#38e8ff');
            hitTargetsInRadius(t.x, t.z, 5.0, e => hit('lyr', 12, buffSnapshot(), true, { isSwap: true, silentHit: true }, e));
            hideHint();
          }
        ],
        kai: [
          () => { createFieldAction('kai', 's1'); },
          () => { createFieldAction('kai', 's2'); },
          () => {
            st.chainProg.kai = { qs1: 0, qs2: 0 };
            createFieldAction('kai', 'ult', { isSwap: true });
            hideHint();
          }
        ],
        sil: [

          () => {
            if (silverEnhanced()) return silverCine('s1');
            approach(2.7);
            const t = getPrimaryTarget();
            st.lock = st.busy = time + 0.52;
            silSet('stab', 0.52);
            sfx.whoosh();
            after(0.2, () => {
              const yaw = Math.atan2(t.x - player.x, t.z - player.z);
              const fx = player.x + Math.sin(yaw) * 0.9, fz = player.z + Math.cos(yaw) * 0.9;
              applyEffect('rupt', 'dummy');
              addBeam(fx, player.y + 0.9, fz, t.x, 1.0, t.z, '#ffffff', 9, 0.2);
              addBeam(fx, player.y + 0.9, fz, t.x, 1.0, t.z, '#ff5a47', 20, 0.28);
              slashLine('#ffffff', 5.4, 6, Math.atan2(1.0 - 0.9, 3) + 0.02);
              ring(t.x, t.z, '#ff5a47', 3.6, 0.42, 7);
              burst(t.x, 1.0, t.z, '#e8eefc', 14, 6);
              shake = Math.max(shake, 0.6);
              sfx.stab();
              hit('sil', SIL.m.s1, buffSnapshot(), true, { silentHit: true }, t);
            });
          },

          () => {
            if (silverEnhanced()) return silverCine('s2');
            approach(2.7);
            const t = getPrimaryTarget();
            st.lock = st.busy = time + 0.66;
            silSet('swing', 0.66);
            [0.17, 0.4].forEach((dl, i) => after(dl, () => {
              slashArc(i ? '#ffffff' : '#ff5a47', i ? 2 : 1);
              slashLine(i ? '#ff5a47' : '#e8eefc', 5.2, 8, i ? 0.7 : -0.7);
              ring(t.x, t.z, i ? '#ff5a47' : '#e8eefc', 3.4, 0.38, 7);
              shake = Math.max(shake, 0.55);
              sfx.blade(true);
              hitTargetsInRadius(t.x, t.z, 3.0, e => hit('sil', SIL.m.s2, buffSnapshot(), true, { silentHit: true }, e));
            }));
          },

          () => {
            approach(2.7);
            const t = getPrimaryTarget();
            ultStart(1.3);
            dim = 1.3;
            silSet('raise', 1.3);
            ring(player.x, player.z, '#cfd8ff', 3, 0.5, 6);
            sfx.reawake();
            after(0.7, () => {
              applyEffect('reaw', 'player');
              st.reawOn = true;
              for (let i = 0; i < 3; i++) after(i * 0.1, () => ring(player.x, player.z, i % 2 ? '#ff5a47' : '#e8eefc', 3.2 + i * 1.6, 0.6, 8));
              burst(player.x, 1.0, player.z, '#e8eefc', 36, 8);
              shake = Math.max(shake, 1.0); flash = Math.max(flash, 0.55);
              callout('REAWAKE!', player.x, player.y + 2.2, player.z, '#e8eefc');
              sfx.cap();
              hitTargetsInRadius(t.x, t.z, 4, e => hit('sil', SIL.m.awaken, buffSnapshot(), true, { silentHit: true }, e));
            });
          }
        ],

        vel: [
          () => {
            const t = getPrimaryTarget();
            st.lock = st.busy = time + 0.4; faceTarget();
            applyEffect('guia');
            for (let i = 0; i < 3; i++) after(i * 0.07, () => ring(player.x, player.z, '#ffb86b', 2 + i * 0.9, 0.5, 6));
            burst(player.x, 0.8, player.z, '#ffb86b', 22, 6);
            shootOrb('#ffb86b', () => { burst(t.x, 1, t.z, '#ffd9a0', 14, 6); hit('vel', 3, buffSnapshot(), false, { silentHit: true }, t); });
            callout('BRASA GUIA', player.x, player.y + 2, player.z, '#ffb86b');
          },
          () => {
            st.lock = st.busy = time + 0.5;
            for (const id of save.team) {
              st.cd[id][0] = Math.max(0, st.cd[id][0] - 4); st.cd[id][1] = Math.max(0, st.cd[id][1] - 4);
              if (!isChain(id)) st.energy[id] = Math.min(100, st.energy[id] + 30);
            }
            if (inTeam('sil')) { st.cd.sil = [0, 0]; st.energy.sil = 100; }
            for (let i = 0; i < 4; i++) after(i * 0.08, () => ring(player.x, player.z, i % 2 ? '#ffe9a6' : '#ffb86b', 1.6 + i * 1.3, 0.6, 7));
            burst(player.x, 1, player.z, '#ffe9a6', 30, 7); flash = Math.max(flash, 0.25);
            callout('MARÉ DO TEMPO', player.x, player.y + 2, player.z, '#ffe9a6');
            hit('vel', 2, buffSnapshot(), false, { silentHit: true });
          },
          () => {
            ultStart(1.4); dim = 1.4;
            applyEffect('aurora');
            if (inTeam('sil')) { st.energy.sil = 100; st.cd.sil = [0, 0]; if (timers.reaw > 0) timers.reaw += 8; }
            for (let i = 0; i < 5; i++) after(i * 0.12, () => ring(player.x, player.z, i % 2 ? '#fff4d6' : '#ffb86b', 2.5 + i * 1.5, 0.7, 9 - i));
            after(0.5, () => { burst(player.x, 1, player.z, '#ffe9a6', 60, 10); shake = Math.max(shake, 0.9); flash = 0.6; sfx.cap();
              callout('AURORA TOTAL!', player.x, player.y + 2.3, player.z, '#fff4d6'); hit('vel', 6, buffSnapshot(), true); });
          }
        ],

        mir: [
          () => {
            approach(3); const t = getPrimaryTarget();
            st.lock = st.busy = time + 0.35;
            after(0.12, () => {
              applyEffect('fiss', 'dummy'); applyEffect('mark', 'dummy');
              slashLine('#ff9ad5', 5, 7, 0.6); slashLine('#ffffff', 5, 4, -0.6);
              ring(t.x, t.z, '#ff9ad5', 3.2, 0.45, 7); burst(t.x, 1, t.z, '#ff9ad5', 14, 6);
              hit('mir', 3, buffSnapshot(), false, { silentHit: true }, t);
            });
          },
          () => {
            const t = getPrimaryTarget(), t0 = total;
            st.lock = st.busy = time + 0.3; faceTarget();
            applyEffect('brk', 'dummy'); applyEffect('col', 'dummy');
            ring(t.x, t.z, '#ff9ad5', 2.2, 0.5, 6);
            callout('ECO...', t.x, 2.2, t.z, '#ff9ad5');
            for (let i = 1; i <= 3; i++) after(i * 0.5, () => ring(t.x, t.z, '#ff9ad5', 3.4 - i * 0.7, 0.3, 4 + i));
            after(2, () => {
              const gained = Math.max(0, total - t0);
              [3, 5, 7].forEach((r, k) => ring(t.x, t.z, k % 2 ? '#ffffff' : '#ff9ad5', r, 0.5 + k * 0.08, 9 - k * 2));
              burst(t.x, 1, t.z, '#ff9ad5', 40, 9); shake = Math.max(shake, 1); sfx.cap();
              callout('ECO!', t.x, 2.2, t.z, '#ffffff');
              hit('mir', 6, buffSnapshot(), true, { silentHit: true }, t);
              deal(gained * 0.6, false, { big: true, color: '#ff9ad5', who: 'mir', silentHit: true }, t);
            });
          },
          () => {
            approach(3); const t = getPrimaryTarget();
            ultStart(1.7); dim = 1.7;
            ['fiss', 'curse', 'mark', 'col', 'brk', 'frenzy'].forEach(k => applyEffect(k, 'dummy'));
            for (let i = 0; i < 5; i++) after(0.2 + i * 0.17, () => {
              teleport(i * 1.3); slashLine(['#ff9ad5', '#ffffff', '#9ad5ff'][i % 3], 5.5, 6, i * 0.6);
              ring(t.x, t.z, '#ff9ad5', 2.5 + i * 0.5, 0.35, 5); shake = Math.max(shake, 0.3); sfx.ultSlash();
              hit('mir', 2 + i, buffSnapshot(), false, { silentHit: true }, t);
            });
            after(1.25, () => {
              const n = debuffCount(), b = buffSnapshot();
              [3, 5, 7, 9].forEach((r, k) => ring(t.x, t.z, ['#ff9ad5', '#fff', '#9ad5ff', '#ff9ad5'][k], r, 0.5 + k * 0.1, 10 - k * 2));
              burst(t.x, 1, t.z, '#ff9ad5', 60, 11); shake = 1.6; flash = 1; sfx.cap();
              const v = hit('mir', 10 + 5 * n, b, true, { silentHit: true }, t);
              banner = { title: 'Colapso Prisma (' + n + ' debuffs), dano', value: v, t: 0 };
            });
          }
        ],

        gol: [
          () => {                                    // Enfeites de Natal
            const t = getPrimaryTarget();
            st.lock = st.busy = time + 0.75; faceTarget();
            golSet('snap', 0.75);
            after(0.28, () => {
              callout('*ESTALA!*', player.x, player.y + 2.1, player.z, '#ffe9a6');
              ring(player.x, player.z, '#ffe9a6', 1.8, 0.35, 5);
              burst(player.x, 1.1, player.z, '#ffe9a6', 14, 5);
            });
            after(0.5, () => {
              ['gvuln', 'gdef', 'gexp', 'girr'].forEach(k => applyEffect(k, 'dummy'));
              st.golPortalAt = time;
              applyAll(GOL.dots, 'gol');
              for (const ty in dots) if (dots[ty].stacks) { dots[ty].left = Math.max(dots[ty].left, GOL.dotLeft); dots[ty].gol = true; }
              for (let i = 0; i < 3; i++) after(i * 0.1, () => ring(t.x, t.z, GOL_COLORS[i], 2.6 + i * 1.5, 0.6, 7));
              for (let i = 0; i < 14; i++) after(i * 0.03, () => {
                const a = rnd(0, 6.283), r = rnd(0.2, 2);
                orns.push({ x: t.x + Math.cos(a) * r, y: 4.2, z: t.z + Math.sin(a) * r, vy: -rnd(2, 5), t: 0, color: pick(GOL_COLORS), s: rnd(0.2, 0.32) });
              });
              shake = Math.max(shake, 0.6); flash = Math.max(flash, 0.2);
              callout('ENFEITES DE NATAL!', t.x, 2.7, t.z, '#ff8a96');
              hit('gol', GOL.m.s1, buffSnapshot(), true, { silentHit: true }, t);
            });
          },
          () => {                                    // Campo de Natal
            st.lock = st.busy = time + 0.9;
            golSet('raise', 0.9);
            callout('JINGLE...', player.x, player.y + 2.1, player.z, '#9ff0c4');
            after(0.4, () => {
              applyEffect('gfield', 'player');
              st.golFieldAt = time; st.golChain = 0.2;
              for (let i = 0; i < 4; i++) after(i * 0.1, () => ring(player.x, player.z, i % 2 ? '#e63946' : '#35c98a', 3 + i * 2.2, 0.7, 8));
              burst(player.x, 1, player.z, '#ffffff', 44, 8);
              shake = Math.max(shake, 0.9); flash = Math.max(flash, 0.4); sfx.cap();
              callout('CAMPO DE NATAL!', player.x, player.y + 2.4, player.z, '#9ff0c4');
              hit('gol', GOL.m.s2, buffSnapshot(), true, { silentHit: true });
            });
          },
          () => golCine('open')                      // Torre de Presentes (cinemática de abertura; o final é golCine('fin'))
        ]
      };

      function cast(slot) {
        if (cine) return;
        const id = st.active;
        const skillDef = ROSTER[id].s[slot];
        if (slot < 2) {
          if (skillDef.maxCharges) {
            if (st.charges[id][slot] <= 0) return;
          } else if (st.cd[id][slot] > 0) return;
        }
        if (slot === 2 && !isChainUltReady(id)) return;
        if (slot === 2 && id === 'gol' && st.gol) return;
        if (time < st.lock && !(isChain(id) && slot === 2)) {
          st.queued = { slot, id, until: time + 0.45 };
          return;
        }
        st.queued = null;

        if (slot < 2) {
          if (skillDef.maxCharges) {
            const wasFull = st.charges[id][slot] === skillDef.maxCharges;
            st.charges[id][slot]--;
            if (wasFull) st.cd[id][slot] = skillDef.cd;
          } else {
            st.cd[id][slot] = skillDef.cd;
          }
          if (!isChain(id)) st.energy[id] = Math.min(100, st.energy[id] + 10);
        } else {
          st.energy[id] = 0;
        }
        sfx.skill();
        Sis.ev('skill', 1);
        SKILLS[id][slot]();
      }

      function swap(slot) {
        const id = save.team[slot];
        if (!id || id === st.active || cine || time < st.ultUntil) return;
        if (id === 'gol' && st.gol) { const w = golSpot(); callout('GOLLA ESTÁ EMPILHANDO!', w.x, 2.4, w.z, '#ffe9a6'); return; }

        const prevId = st.active;
        const qs = canQuickswap();
        if (!qs && time < st.swapAt) return;

        if (qs) {
          const a = st.activeFieldAct;
          a.detached = true;
          a.isSwap = true;
          fieldActors.push(a);
          st.activeFieldAct = null;
          registerChainQS(prevId, a.type);
          sfx.quickswap();
          callout('QUICKSWAP!', a.x, a.y + 1.8, a.z, '#ffe14d');
          popIcon('chain', 'player');
          ring(a.x, a.z, '#ffd84d', 3.4, 0.45, 6);
          st.swapAt = time + 0.15;
        } else {
          st.swapAt = time + 0.4;
          sfx.swap();
        }

        if (st.forcedExit[prevId]) {
          st.forcedExit[prevId] = false;
          if (isChain(prevId)) {
            const sk = pickMissingChainSkill(prevId);
            createFieldAction(prevId, sk, { detached: true, isSwap: true, x: player.x, z: player.z });
            registerChainQS(prevId, sk);
            callout('SAÍDA FORÇADA · ' + sk.toUpperCase() + '!', player.x, player.y + 2.2, player.z, '#38e8ff');
            sfx.quickswap();
          }
        }

        st.active = id;
        st.combo = 0;
        st.queued = null;
        st.lock = 0;
        st.busy = time + 0.08;
        player.jump = null;
        player.y = 0;
        player.spin = 0;
        player.bump = 1;
        ring(player.x, player.z, ROSTER[id].color, 2.2, 0.35, 5);
        burst(player.x, 0.8, player.z, ROSTER[id].color, 14, 4);

        if (st.lyraField > 0) {
          const ls = lyraSpot(), tgt = getPrimaryTarget();
          addBeam(ls.x, ls.y, ls.z, tgt.x, 1.0, tgt.z, '#38e8ff', 10, 0.24);
          hit('lyr', 6.5, buffSnapshot(), false, { isSwap: true, silentHit: true }, tgt);
          st.forcedEntry = true;
        }

        if (st.forcedEntry && id !== 'lyr') {
          st.forcedEntry = false;
          if (isChain(id)) {
            const sk = pickMissingChainSkill(id);
            createFieldAction(id, sk, { detached: true, isSwap: true, x: player.x, z: player.z });
            registerChainQS(id, sk);
            st.forcedExit[id] = true;
            callout('ELO: AUTO-' + sk.toUpperCase() + '!', player.x, player.y + 2.0, player.z, '#38e8ff');
            sfx.link();
          } else {
            st.forcedExit[id] = true;
            callout('ELO ATIVO!', player.x, player.y + 1.9, player.z, '#38e8ff');
          }
        }

        if (id === 'nox' && st.dotCount >= DOT_NEED) startSpecial();
        refreshKit();
      }

      // atualiza\u00e7\u00e3o
      function age(list, dt) { for (const o of list) o.t += dt; }

      function updateAmbient(dt) {
        for (const a of ambient) {
          a.y += a.vy * dt;
          if (a.y > 4.2) { a.y = 0.1; a.x = rnd(-8, 8); a.z = rnd(-7, 7); }
        }
      }

      function updateFx(dt) {
        for (const p of parts) {
          p.t += dt;
          p.vy -= p.g * dt;
          p.x += p.vx * dt;
          p.y = Math.max(0, p.y + p.vy * dt);
          p.z += p.vz * dt;
        }
        parts = parts.filter(p => p.t < p.life);
        age(slashes, dt); slashes = slashes.filter(o => o.t < o.dur);
        age(rings, dt);   rings   = rings.filter(o => o.t < o.dur);
        age(orbs, dt);    orbs    = orbs.filter(o => o.t < o.dur);
        age(pops, dt);    pops    = pops.filter(o => o.t < 1.1);
        age(ghosts, dt);  ghosts  = ghosts.filter(o => o.t < 0.25);
        age(beams, dt);   beams   = beams.filter(o => o.t < o.dur);
        age(callouts, dt); callouts = callouts.filter(o => o.t < o.dur);
        age(gifts, dt);   gifts   = gifts.filter(o => o.t < o.dur);
        for (const o of orns) {
          o.t += dt; o.vy -= 9 * dt; o.y += o.vy * dt;
          if (o.y <= 0.12) { o.dead = true; burst(o.x, 0.2, o.z, o.color, 3, 2.5); }
        }
        orns = orns.filter(o => !o.dead && o.t < 4);
      }

      function update(dt, input) {
        updateAmbient(dt);
        updateSnow(dt);
        age(nums, dt); nums = nums.filter(n => n.t < n.life);
        shake = Math.max(0, shake - dt * 3.5);
        flash = Math.max(0, flash - dt * 3);
        crackT = Math.max(0, crackT - dt);
        if (st.hitComboTimer > 0) {
          st.hitComboTimer -= dt;
          if (st.hitComboTimer <= 0) st.hitCombo = 0;
        }
        if (st.hitPopTimer > 0) st.hitPopTimer = Math.max(0, st.hitPopTimer - dt);

        if (banner) { banner.t += dt; if (banner.t > 2.8) banner = null; }

        if (cine) {
          cine.t += dt;
          if (cine.kind === 'sil') { silverCineStep(dt); updateFx(dt); return; }
          if (cine.kind === 'kit') { kitCineStep(dt); updateFx(dt); return; }
          if (cine.kind === 'gol') { golCineStep(dt); updateFx(dt); return; }
          if (cine.kind === 'nox') {
            if (!cine.hit && cine.t >= 1.3) { cine.hit = true; specialImpact(); }
            if (cine.t >= 2) cine = null;
            else if (!cine.hit) { updateFx(dt); return; }
          }
        }

        if (freeze > 0) { freeze -= dt; return; }

        time += dt;
        if (time > 8) hideHint();
        dim = Math.max(0, dim - dt);

        if (st.lyraField > 0) {
          st.lyraField = Math.max(0, st.lyraField - dt);
          timers.symph = st.lyraField;
          timers.eye = Math.max(timers.eye, st.lyraField);
          timers.fury = Math.max(timers.fury, st.lyraField);
          timers.brk = Math.max(timers.brk, st.lyraField);
          timers.swapAmp = Math.max(timers.swapAmp, st.lyraField);
          timers.apo = Math.max(timers.apo, st.lyraField);
          st.lyraPulseCd -= dt;
          if (st.lyraPulseCd <= 0) {
            st.lyraPulseCd = 1.6;
            const ls = lyraSpot(), tgt = getPrimaryTarget();
            addBeam(ls.x, ls.y, ls.z, tgt.x, 1.0, tgt.z, '#38e8ff', 6, 0.2);
            hit('lyr', 3.5, buffSnapshot(), false, { isSwap: true, silentHit: true }, tgt);
          }
        }

        for (const id in EFFECTS) {
          if (id === 'symph' && st.lyraField > 0) continue;
          timers[id] = Math.max(0, timers[id] - dt);
          if (id === 'chain' && timers.chain <= 0) st.chainStacks = 0;
        }
        if (st.sa) st.sa.t += dt;
        if (st.ga) st.ga.t += dt;
        if (st.ka) st.ka.t += dt;
        if (st.reawOn && timers.reaw <= 0) { st.reawOn = false; st.silFin = true; }
        if (st.silFin && !cine) { st.silFin = false; if (!Run.done) { silverCine('fin'); return; } }
        updateGolla(dt);

        const rm = rechargeMul();      // Campo de Natal: recarga
        for (const id of save.team) {
          for (let s = 0; s < 2; s++) {
            const def = ROSTER[id].s[s];
            if (def.maxCharges) {
              if (st.charges[id][s] < def.maxCharges) {
                st.cd[id][s] = Math.max(0, st.cd[id][s] - dt * rm);
                if (st.cd[id][s] <= 0) {
                  st.charges[id][s]++;
                  if (st.charges[id][s] < def.maxCharges) st.cd[id][s] = def.cd;
                }
              } else {
                st.cd[id][s] = 0;
              }
            } else {
              st.cd[id][s] = Math.max(0, st.cd[id][s] - dt * rm);
            }
          }
          if (!isChain(id)) st.energy[id] = Math.min(100, st.energy[id] + 5 * dt * rm);
        }

        if (st.activeFieldAct && st.activeFieldAct.who === st.active) {
          stepFieldAction(st.activeFieldAct, dt, true);
        }
        fieldActors = fieldActors.filter(a => !stepFieldAction(a, dt, false));

        for (const type in dots) {
          const d = dots[type];
          if (!d.stacks) continue;
          d.left -= dt;
          d.tick -= dt;
          if (d.tick <= 0) { d.tick += 1; dotTick(type, 1); if (timers.girr > 0) after(0.15, () => dotTick(type, 1)); }
          if (d.left <= 0) { d.stacks = 0; d.left = 0; d.atk = 0; d.gol = false; }
          else if (Math.random() < dt * 5) {
            const t = getPrimaryTarget();
            parts.push({
              x: t.x + rnd(-0.8, 0.8), y: rnd(0.2, 1.6), z: t.z + rnd(0.5, 0.9),
              vx: 0, vy: rnd(0.6, 1.3), vz: 0, g: -1, t: 0, life: 0.6,
              color: DOTS[type].c, s: rnd(0.08, 0.14)
            });
          }
        }

        if (st.bombs > 0) {
          st.bombTick -= dt;
          if (st.bombTick <= 0) {
            st.bombTick += KIT.tickEvery;
            const t = getPrimaryTarget();
            burst(t.x, 0.9, t.z, '#ff9a3d', 4, 3);
            kitBoom(st.bombs, KIT.tick, { target: t, soft: true, silentHit: true, row: 2 });
            if (timers.girr > 0) after(0.15, () => kitBoom(st.bombs, KIT.tick, { target: t, soft: true, silentHit: true, row: 2 }));
          }
        } else st.bombTick = KIT.tickEvery;

        if (st.bar) {
          st.bar.left -= dt; st.bar.next -= dt;
          while (st.bar && st.bar.next <= 0) {
            st.bar.next += KIT.barEvery;
            kitVolley();
            if (st.bar.left <= 0) st.bar = null;
          }
          if (st.bar && st.bar.left <= 0) st.bar = null;
        }

        if (inTeam('iri') && (timers.garden > 0 || st.active !== 'iri')) {
          st.offNext -= dt;
          if (st.offNext <= 0) {
            st.offNext = timers.garden > 0 ? 1 : 2.5;
            offFieldDot();
          }
        }

        if (queue.length) {
          queue.sort((a, b) => a.t - b.t);
          while (queue.length && queue[0].t <= time) queue.shift().fn();
        }

        if (input.hold) basic();
        if (st.queued && time >= st.lock) {
          const q = st.queued; st.queued = null;
          if (q.id === st.active && time <= q.until) cast(q.slot);
        }

        let mx = input.x, mz = input.z;
        const m = Math.hypot(mx, mz);
        if (m > 1) { mx /= m; mz /= m; }
        player.moving = false;
        if (player.dash) {
          const d = player.dash; d.t += dt;
          const p = Math.min(1, d.t / d.dur);
          player.x = d.fx + (d.tx - d.fx) * p;
          player.z = d.fz + (d.tz - d.fz) * p;
          if (p >= 1) player.dash = null;
        } else if (m > 0.08 && time >= st.lock) {
          player.x += mx * 6 * dt;
          player.z += mz * 6 * dt;
          player.yaw = Math.atan2(mx, mz);
          player.moving = true;
        }

        const t = getPrimaryTarget();
        const dx = player.x - t.x, dz = player.z - t.z, dist = Math.hypot(dx, dz);
        if (dist < 1.65 && dist > 0.001) {
          player.x = t.x + dx / dist * 1.65;
          player.z = t.z + dz / dist * 1.65;
        }
        player.x = clamp(player.x, -7.5, 7.5);
        player.z = clamp(player.z, -6.5, 6.5);

        if (player.jump) {
          const j = player.jump; j.t += dt;
          const p = j.t / j.dur;
          if (p >= 1) { player.y = 0; player.jump = null; }
          else player.y = j.h * Math.sin(Math.PI * p);
        }

        player.spin = Math.max(0, player.spin - dt);
        player.swing = Math.max(0, player.swing - dt);
        player.bump = Math.max(0, player.bump - dt * 7);
        for (const e of enemies) {
          e.shake = Math.max(0, e.shake - dt * 4);
          e.flash = Math.max(0, e.flash - dt * 7);
        }
        updateFx(dt);

        const tx = (t.x + player.x) / 2, tz = (t.z + player.z) / 2;
        const k = Math.min(1, dt * 6);
        cam.x += (tx - cam.x) * k;
        cam.z += (tz - cam.z) * k;
      }

      // renderiza\u00e7\u00e3o 2.5d
      const root = $('game'), cv = $('cv');
      const ctx = cv.getContext('2d');
      const PITCH = 0.66, SP = Math.sin(PITCH), CP = Math.cos(PITCH);
      const FONT = '"Barlow Semi Condensed", "Arial Narrow", system-ui, sans-serif';
      const NUMFONT = '"Bodoni Moda", "Didot", "Times New Roman", Georgia, serif';
      let W = 390, H = 700, S = 36, DPR = 1, originY = 0.45;
      let ox = 0, oy = 0;
      const view = { x: 0, y: 0, z: 0, s: 36, oy: 0.45, rot: 0, cr: 1, sr: 0 };
      const proj = (x, y, z) => {
        const dx = x - view.x, dz = z - view.z;
        const rx = dx * view.cr + dz * view.sr, rz = -dx * view.sr + dz * view.cr;
        return [W / 2 + rx * view.s + ox, H * view.oy + (rz * SP - (y - view.y) * CP) * view.s + oy];
      };

      const iconImg = {};
      for (const [k, e] of [...Object.entries(EFFECTS), ...Object.entries(DOTS)]) {
        const img = new Image();
        img.src = 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(
          '<svg xmlns="http://www.w3.org/2000/svg" width="48" height="48" viewBox="0 0 24 24" fill="' + e.c + '" color="' + e.c + '">' + ICONS[e.icon] + '</svg>'
        );
        iconImg[k] = img;
      }

      function poly(c, pts) {
        c.beginPath();
        pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
        c.closePath();
      }

      const CORNERS = [[-1,0,-1],[1,0,-1],[1,0,1],[-1,0,1],[-1,1,-1],[1,1,-1],[1,1,1],[-1,1,1]];
      const FACES = [
        { v: [3,2,6,7], n: [0,0,1], front: true },
        { v: [1,0,4,5], n: [0,0,-1] },
        { v: [2,1,5,6], n: [1,0,0] },
        { v: [0,3,7,4], n: [-1,0,0] },
        { v: [7,6,5,4], n: [0,1,0] }
      ];
      const LIGHT = [-0.45, 0.78, 0.44];
      const rgbCache = {};
      const rgb = hex => rgbCache[hex] || (rgbCache[hex] = [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16)));
      const shade = (hex, lit, white) =>
        'rgb(' + rgb(hex).map(v => Math.round(Math.min(255, v * lit) * (1 - white) + 255 * white)).join(',') + ')';

      function drawBox(c, P, x, y, z, sx, sy, sz, yaw, color, white, alpha, faceDetail) {
        const cs = Math.cos(yaw), sn = Math.sin(yaw);
        const yc = P === proj ? yaw + view.rot : yaw, cs2 = Math.cos(yc), sn2 = Math.sin(yc);
        const hx = sx / 2, hz = sz / 2;
        const toW = (lx, ly, lz) => P(x + (lx * hx * cs + lz * hz * sn), y + ly * sy, z + (-lx * hx * sn + lz * hz * cs));
        const pts = CORNERS.map(([lx, ly, lz]) => toW(lx, ly, lz));

        c.save();
        c.globalAlpha *= alpha === undefined ? 1 : alpha;
        c.lineJoin = 'round';
        c.lineWidth = 1.35;

        for (const f of FACES) {
          const nx = f.n[0] * cs2 + f.n[2] * sn2, ny = f.n[1], nz = -f.n[0] * sn2 + f.n[2] * cs2;
          if (ny * SP + nz * CP <= 0.001) continue;
          const lit = 0.46 + 0.58 * Math.max(0, nx * LIGHT[0] + ny * LIGHT[1] + nz * LIGHT[2]);
          poly(c, f.v.map(i => pts[i]));
          c.fillStyle = shade(color, lit, white || 0);
          c.fill();
          c.strokeStyle = 'rgba(8, 10, 16, 0.48)';
          c.stroke();

          if (f.front && faceDetail) {
            if (faceDetail.type === 'visor') {
              poly(c, [toW(-0.62, 0.56, 1.01), toW(0.62, 0.56, 1.01), toW(0.62, 0.72, 1.01), toW(-0.62, 0.72, 1.01)]);
              c.fillStyle = 'rgba(8, 11, 20, 0.75)';
              c.fill();
              poly(c, [toW(-0.46, 0.6, 1.02), toW(-0.14, 0.6, 1.02), toW(-0.14, 0.68, 1.02), toW(-0.46, 0.68, 1.02)]);
              c.fillStyle = faceDetail.color;
              c.fill();
              poly(c, [toW(0.14, 0.6, 1.02), toW(0.46, 0.6, 1.02), toW(0.46, 0.68, 1.02), toW(0.14, 0.68, 1.02)]);
              c.fill();
            } else if (faceDetail.type === 'dummy') {
              poly(c, [toW(-0.88, 0.44, 1.01), toW(0.88, 0.44, 1.01), toW(0.88, 0.58, 1.01), toW(-0.88, 0.58, 1.01)]);
              c.fillStyle = 'rgba(20, 25, 38, 0.62)';
              c.fill();
              const center = toW(0, 0.51, 1.02);
              const edge = toW(0.32, 0.51, 1.02);
              const r = Math.max(2, Math.hypot(edge[0] - center[0], edge[1] - center[1]));
              c.strokeStyle = '#ff5a47';
              c.lineWidth = Math.max(1.5, r * 0.24);
              c.beginPath();
              c.arc(center[0], center[1], r, 0, 6.283);
              c.stroke();
              c.fillStyle = '#ff5a47';
              c.beginPath();
              c.arc(center[0], center[1], r * 0.38, 0, 6.283);
              c.fill();
            }
          }
        }
        c.restore();
      }

      function drawCube(c, P, x, y, z, size, yaw, color, white, alpha, squash, faceDetail) {
        const sq = squash || 0;
        const w = size * (1 + sq * 0.18), h = size * (1 - sq * 0.16);
        drawBox(c, P, x, y, z, w, h, w, yaw, color, white, alpha, faceDetail);
      }

      function drawEar(c, P, x, y, z, half, height, yaw, color, alpha) {
        const cs = Math.cos(yaw), sn = Math.sin(yaw);
        const base = [[-1,-1],[1,-1],[1,1],[-1,1]].map(([a, b]) => [x + (a * cs + b * sn) * half, y, z + (-a * sn + b * cs) * half]);
        const tip = [x, y + height, z];
        const faces = base.map((p, i) => {
          const q = base[(i + 1) % 4], mx = (p[0] + q[0]) / 2 - x, mz = (p[2] + q[2]) / 2 - z, len = Math.hypot(mx, mz) || 1;
          return { pts: [p, q, tip], depth: (p[2] + q[2] + tip[2]) / 3, lit: 0.55 + 0.5 * Math.max(0, mx / len * LIGHT[0] + 0.35 + mz / len * LIGHT[2]) };
        }).sort((a, b) => a.depth - b.depth);
        c.save();
        c.globalAlpha *= alpha;
        c.lineJoin = 'round';
        c.lineWidth = 1.2;
        for (const f of faces) {
          poly(c, f.pts.map(p => P(p[0], p[1], p[2])));
          c.fillStyle = shade(color, f.lit, 0);
          c.fill();
          c.strokeStyle = 'rgba(8, 10, 16, 0.45)';
          c.stroke();
        }
        c.restore();
      }

      function drawZahir(c, P, x, y, z, size, yaw, opt) {
        const o = opt || {};
        const alpha = o.alpha === undefined ? 1 : o.alpha;
        const s = size * (1 - (o.squash || 0) * 0.1);
        const t = performance.now() / 1000;
        const cs = Math.cos(yaw), sn = Math.sin(yaw);
        const local = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
        const glow = o.glow || (isChainUltReady('zah') ? 0.35 : 0);
        const orbCount = o.orbs !== undefined ? o.orbs : Math.min(6, 2 + st.chainStacks);
        const parts3d = [];

        parts3d.push({ d: z, fn: () => drawBox(c, P, x, y, z, s * 0.72, s * 0.62, s * 0.62, yaw, '#8f3e24', glow * 0.2, alpha) });
        parts3d.push({ d: z + 0.01, fn: () => drawBox(c, P, x, y + s * 0.44, z, s * 0.76, s * 0.54, s * 0.56, yaw, '#e8a848', glow * 0.25, alpha) });
        const sway = Math.sin(t * 3.2) * 0.06;
        const [mx, mz] = local(0, -s * 0.16);
        parts3d.push({ d: mz, fn: () => drawBox(c, P, mx, y + s * 0.78 + sway * s * 0.3, mz, s * 0.98, s * 0.22, s * 0.72, yaw + sway, '#a9512d', 0, alpha) });
        parts3d.push({ d: z + 0.02, fn: () => drawBox(c, P, x, y + s * 0.96, z, s * 0.56, s * 0.46, s * 0.56, yaw, '#e8a848', glow * 0.2, alpha, { type: 'visor', color: '#fff4d6' }) });
        parts3d.push({
          d: z + 0.03,
          fn: () => {
            drawBox(c, P, x, y + s * 1.38, z, s * 1.18, s * 0.08, s * 1.14, yaw, '#6e2e1a', 0, alpha);
            drawBox(c, P, x, y + s * 1.46, z, s * 0.62, s * 0.28, s * 0.62, yaw, '#8f3e24', 0, alpha);
            drawBox(c, P, x, y + s * 1.46, z, s * 0.65, s * 0.07, s * 0.65, yaw, '#e8a848', glow * 0.4, alpha);
          }
        });
        const rYaw = yaw + (o.aiming ? 0 : 0.15);
        const [rx, rz] = local(s * 0.52, s * 0.28);
        const [bx, bz] = local(s * 0.52, s * 0.98);
        const [sx, sz] = local(s * 0.52, s * 0.44);
        parts3d.push({
          d: rz + 0.05,
          fn: () => {
            drawBox(c, P, rx, y + s * 0.58, rz, s * 0.16, s * 0.2, s * 0.78, rYaw, '#5c2818', 0, alpha);
            drawBox(c, P, bx, y + s * 0.64, bz, s * 0.11, s * 0.11, s * 1.05, rYaw, '#fff4d6', Math.max(glow, o.aiming ? 0.45 : 0.1), alpha);
            drawBox(c, P, sx, y + s * 0.80, sz, s * 0.09, s * 0.09, s * 0.42, rYaw, '#e8a848', Math.max(glow, 0.2), alpha);
          }
        });
        for (let i = 0; i < orbCount; i++) {
          const ang = t * 2.1 + (i * 6.283 / Math.max(1, orbCount));
          const ox2 = x + Math.cos(ang) * s * 0.95, oz2 = z + Math.sin(ang) * s * 0.95;
          const oy2 = y + s * (0.45 + 0.35 * Math.sin(t * 3 + i * 1.4));
          parts3d.push({ d: oz2, fn: () => drawCube(c, P, ox2, oy2, oz2, s * 0.16, ang * 2, i % 2 ? '#fff4d6' : '#e8a848', glow * 0.6, alpha) });
        }
        parts3d.sort((a, b) => a.d - b.d).forEach(p => p.fn());
      }

      function drawKairo(c, P, x, y, z, size, yaw, opt) {
        const o = opt || {};
        const alpha = o.alpha === undefined ? 1 : o.alpha;
        const s = size * (1 - (o.squash || 0) * 0.1);
        const t = performance.now() / 1000;
        const cs = Math.cos(yaw), sn = Math.sin(yaw);
        const local = (lx, lz) => [x + lx * cs + lz * sn, z - lx * sn + lz * cs];
        const glow = o.glow || (isChainUltReady('kai') ? 0.35 : 0);
        const parts3d = [];

        parts3d.push({ d: z, fn: () => drawBox(c, P, x, y, z, s * 0.64, s * 0.56, s * 0.56, yaw, '#2a1322', 0, alpha) });
        parts3d.push({ d: z + 0.01, fn: () => drawBox(c, P, x, y + s * 0.42, z, s * 0.72, s * 0.52, s * 0.54, yaw, '#ff2a6d', glow * 0.25, alpha) });

        const flap = Math.sin(t * 5.2) * 0.12;
        const [l1x, l1z] = local(-s * 0.26, -s * 0.38);
        const [l2x, l2z] = local(s * 0.26, -s * 0.38);
        parts3d.push({ d: l1z, fn: () => drawBox(c, P, l1x, y + s * 0.26 + flap * s, l1z, s * 0.24, s * 0.74, s * 0.16, yaw + flap, '#b31246', 0, alpha) });
        parts3d.push({ d: l2z, fn: () => drawBox(c, P, l2x, y + s * 0.26 - flap * s, l2z, s * 0.24, s * 0.74, s * 0.16, yaw - flap, '#b31246', 0, alpha) });

        parts3d.push({ d: z + 0.02, fn: () => drawBox(c, P, x, y + s * 0.92, z, s * 0.54, s * 0.46, s * 0.54, yaw, '#ff2a6d', glow * 0.2, alpha, { type: 'visor', color: '#ffd6e4' }) });
        parts3d.push({ d: z + 0.03, fn: () => drawBox(c, P, x, y + s * 1.32, z, s * 0.68, s * 0.16, s * 0.68, yaw, '#2a1322', 0, alpha) });

        const swingOff = o.spinAng || (o.swing ? o.swing * 8 : 0);
        const sYaw = yaw + 0.35 + swingOff;
        const scs = Math.cos(sYaw), ssn = Math.sin(sYaw);
        const sLocal = (lx, lz) => [x + lx * scs + lz * ssn, z - lx * ssn + lz * scs];
        const [hx, hz] = sLocal(s * 0.58, s * 0.12);
        const [tipx, tipz] = sLocal(s * 0.58, s * 1.08);
        const [b1x, b1z] = sLocal(s * 0.18, s * 1.25);
        const [b2x, b2z] = sLocal(-s * 0.32, s * 1.05);

        parts3d.push({
          d: tipz + 0.1,
          fn: () => {

            drawBox(c, P, hx, y + s * 0.55, hz, s * 0.09, s * 0.10, s * 2.15, sYaw, '#2a2f3d', 0, alpha);

            drawBox(c, P, tipx, y + s * 0.58, tipz, s * 0.16, s * 0.16, s * 0.22, sYaw, '#ff2a6d', 0.3, alpha);

            c.save();
            c.globalAlpha *= alpha;
            const p0 = P(tipx, y + s * 0.66, tipz);
            const p1 = P(b1x, y + s * 0.72, b1z);
            const p2 = P(b2x, y + s * 0.55, b2z);
            const p3 = P(b1x, y + s * 0.52, b1z);
            poly(c, [p0, p1, p2, p3]);
            c.fillStyle = '#eef4ff';
            c.fill();
            c.strokeStyle = '#ff2a6d';
            c.lineWidth = 2.4;
            c.stroke();
            c.restore();
          }
        });

        parts3d.sort((a, b) => a.d - b.d).forEach(p => p.fn());
      }

      // golla · modelo (cubo padrão + capa e gorro de Papai Noel) e cenário de Natal
      function drawGolla(c, P, x, y, z, size, yaw, o, alpha) {
        const t = performance.now() / 1000, pose = o.pose, pr = pose ? pose.p : 0;
        let lift = 0, sq = o.squash || 0, spin = 0;
        if (pose && pose.k === 'snap') { if (pr < 0.3) sq += 0.9 * pr / 0.3; else lift = Math.sin((pr - 0.3) / 0.7 * Math.PI) * 0.42 * size; }
        else if (pose && pose.k === 'raise') { lift = Math.sin(Math.PI * pr) * 0.8 * size; spin = pr * 12.566; }
        else if (pose && pose.k === 'toss') { lift = Math.abs(Math.sin(pr * Math.PI)) * 0.22 * size; sq += 0.3 * (1 - pr); }
        const yy = y + lift, ya = yaw + spin, sn = Math.sin(ya), cs = Math.cos(ya), wh = '#f7f7fb';
        const sw = Math.sin(t * (o.moving ? 9 : 2.2)) * (o.moving ? 0.09 : 0.025);
        drawBox(c, P, x - sn * size * 0.58, yy + size * 0.04, z - cs * size * 0.58, size * 1.06, size * 0.9, size * 0.08, ya + sw, '#a8142a', 0, alpha);      // capa
        drawBox(c, P, x - sn * size * 0.6, yy + size * 0.02, z - cs * size * 0.6, size * 1.1, size * 0.1, size * 0.1, ya + sw, wh, 0, alpha);                // barra de pele da capa
        drawCube(c, P, x, yy, z, size, ya, ROSTER.gol.color, 0, alpha, sq, { type: 'visor', color: ROSTER.gol.eye });
        drawBox(c, P, x, yy + size * 0.8, z, size * 1.1, size * 0.16, size * 1.1, ya, wh, 0, alpha);                                                         // gola de pele
        drawCube(c, P, x + sn * size * 0.58, yy + size * 0.7, z + cs * size * 0.58, size * 0.13, ya, '#ffd84d', 0.15, alpha);                                // broche dourado
        drawBox(c, P, x, yy + size * 0.98, z, size * 0.92, size * 0.17, size * 0.92, ya, wh, 0, alpha);                                                      // gorro: barra de pele
        drawBox(c, P, x, yy + size * 1.12, z, size * 0.76, size * 0.26, size * 0.76, ya, '#c81d31', 0, alpha);
        drawEar(c, P, x - sn * size * 0.04, yy + size * 1.36, z - cs * size * 0.04, size * 0.38, size * 0.34, ya, '#c81d31', alpha);
        drawCube(c, P, x - sn * size * 0.14, yy + size * 1.7, z - cs * size * 0.14, size * 0.2, ya, wh, 0, alpha);                                           // pompom
      }

      function drawGift(c, P, x, y, z, size, h, yaw, col, rib, alpha) {
        drawBox(c, P, x, y, z, size, h, size, yaw, col, 0, alpha);
        drawBox(c, P, x, y, z, size * 1.03, h * 1.03, size * 0.16, yaw, rib, 0, alpha);
        drawBox(c, P, x, y, z, size * 0.16, h * 1.04, size * 1.03, yaw, rib, 0, alpha);
        drawCube(c, P, x, y + h, z, size * 0.17, yaw, rib, 0.1, alpha);
      }

      const TREES = [[-7.6, -6.3, 1.2], [7.6, -6.5, 1.0], [-7.9, -2.6, 0.9], [7.9, -1.6, 1.15], [-7.7, 2.4, 1.0], [7.8, 3.8, 0.9], [-3.4, -7.0, 0.85], [3.0, -7.1, 0.95], [-5.4, 6.8, 0.9], [5.2, 6.9, 1.05]];
      const ELVES = [[-5.6, -6.8], [-2.8, -7.1], [0, -7.2], [2.8, -7.1], [5.6, -6.8], [-7.6, -3.2], [7.6, -2.8], [-7.8, 0.6], [7.8, 1.0], [-7.6, 4.2], [7.6, 4.4], [-5.2, 7.0], [0.4, 7.2], [5.2, 7.0]];

      function drawTree(c, P, x, z, s) {
        const t = performance.now() / 1000, k = 0.8 * s;
        drawBox(c, P, x, 0, z, 0.3 * k, 0.5 * k, 0.3 * k, 0, '#6b4226', 0, 1);
        drawEar(c, P, x, 0.4 * k, z, 0.98 * k, 1.35 * k, 0, '#1b7442', 1);
        drawEar(c, P, x, 1.15 * k, z, 0.8 * k, 1.25 * k, 0, '#238a4b', 1);
        drawEar(c, P, x, 1.85 * k, z, 0.6 * k, 1.1 * k, 0, '#2ca358', 1);
        drawCube(c, P, x, 2.85 * k, z, 0.22 * k, t * 1.5, '#ffd84d', 0.35, 1);
        for (let i = 0; i < 9; i++) {
          const h = 0.55 + i * 0.28, r = Math.max(0.05, (1.0 - h / 3.0) * 0.85) * k * 1.05, a = i * 2.4 + h;
          const q = P(x + Math.cos(a) * r * 0.9, h * k, z + Math.sin(a) * r * 0.9);
          c.globalAlpha = 0.5 + 0.5 * Math.sin(t * 4 + i * 1.7);
          c.fillStyle = GOL_COLORS[i % 5];
          c.beginPath(); c.arc(q[0], q[1], 2.4, 0, 6.283); c.fill();
        }
        c.globalAlpha = 1;
      }

      function drawElf(c, P, x, z, size, yaw, i, k) {
        const t = performance.now() / 1000, s = size * (0.3 + 0.7 * k), hop = Math.abs(Math.sin(t * 5 + i * 1.3)) * 0.3 * s;
        const body = i % 2 ? '#2fa84f' : '#d62839', hat = i % 2 ? '#d62839' : '#2fa84f';
        drawCube(c, P, x, hop, z, s, yaw, body, 0, 1, 0, { type: 'visor', color: '#ffffff' });
        drawBox(c, P, x, hop + s * 0.2, z, s * 1.05, s * 0.12, s * 1.05, yaw, '#ffd84d', 0, 1);
        drawEar(c, P, x, hop + s * 0.98, z, s * 0.56, s * 0.95, yaw, hat, 1);
        drawCube(c, P, x, hop + s * 1.9, z, s * 0.17, yaw, '#ffffff', 0, 1);
      }

      function drawPortal(tg) {
        const q = proj(tg.x, 4.3, tg.z), R = 1.55 * view.s;
        const k = clamp(Math.min((time - st.golPortalAt) * 3, timers.gvuln * 1.5), 0, 1);
        if (k <= 0.01) return;
        ctx.save();
        ctx.translate(q[0], q[1]);
        ctx.scale(1, SP);
        ctx.globalAlpha = k;
        const g = ctx.createRadialGradient(0, 0, R * 0.08, 0, 0, R);
        g.addColorStop(0, 'rgba(255,255,255,0.7)');
        g.addColorStop(0.45, 'rgba(53,201,138,0.38)');
        g.addColorStop(0.8, 'rgba(230,57,70,0.3)');
        g.addColorStop(1, 'rgba(230,57,70,0)');
        ctx.fillStyle = g;
        ctx.beginPath(); ctx.arc(0, 0, R, 0, 6.283); ctx.fill();
        for (let i = 0; i < 3; i++) {
          ctx.save();
          ctx.rotate(time * (i % 2 ? -1 : 1) * (1.2 + i * 0.5));
          ctx.setLineDash([R * 0.28, R * 0.16]);
          ctx.lineWidth = 3.2 - i * 0.6;
          ctx.strokeStyle = ['#e63946', '#35c98a', '#ffe9a6'][i];
          ctx.beginPath(); ctx.arc(0, 0, R * (0.52 + i * 0.22), 0, 6.283); ctx.stroke();
          ctx.restore();
        }
        ctx.restore();
      }

      function drawSnow() {
        const n = snowCount();
        if (!n) return;
        ctx.fillStyle = 'rgba(255,255,255,0.88)';
        for (let i = 0; i < n; i++) {
          const f = snow[i], q = proj(f.x + Math.sin(time * 0.7 + f.ph) * 0.25, f.y, f.z);
          ctx.fillRect(q[0], q[1], f.s, f.s);
        }
      }

      function drawFighter(c, P, id, x, y, z, size, yaw, opt) {
        const o = opt || {}, char = ROSTER[id], color = char.color, alpha = o.alpha === undefined ? 1 : o.alpha;
        const breathe = o.idle ? Math.sin(performance.now() / 360) * 0.035 * size : 0;
        const py = y + breathe;

        if (char.zah) { drawZahir(c, P, x, py, z, size, yaw, o); return; }
        if (char.kai) { drawKairo(c, P, x, py, z, size, yaw, o); return; }
        if (char.sil) { drawSilver(c, P, x, py, z, size, yaw, o, alpha); return; }
        if (char.gol) { drawGolla(c, P, x, py, z, size, yaw, o, alpha); return; }

        const visor = { type: 'visor', color: char.eye || '#ffffff' };
        const body = () => drawCube(c, P, x, py, z, size, yaw, color, 0, alpha, o.squash, visor);

        if (char.lyr) {
          body();
          const t = performance.now() / 1000;
          for (let i = 0; i < 3; i++) {
            const ang = t * 2.4 + i * 2.094;
            drawCube(c, P, x + Math.cos(ang) * size * 0.85, py + size * 0.5 + Math.sin(t * 3 + i) * 0.14, z + Math.sin(ang) * size * 0.85, size * 0.16, ang * 2, '#e0fbff', 0.4, alpha);
          }
          return;
        }

        if (char.kit && !o.cube) { drawKitsu(c, P, x, py, z, size, yaw, o, alpha); return; }
        if (!char.kit) return body();

        body();
        drawBox(c, P, x, py + size * 0.97, z, size * 0.84, size * 0.17, size * 0.84, yaw, '#f1f4ff', 0, alpha);
        drawBox(c, P, x, py + size * 0.97, z, size * 0.86, size * 0.06, size * 0.86, yaw, '#2d4bd0', 0, alpha);
        const nb = o.bombs !== undefined ? o.bombs : (o.orbs || 0), tk = performance.now() / 1000;
        for (let i = 0; i < nb; i++) {
          const ang = tk * 2.2 + i * 6.283 / nb, bx = x + Math.cos(ang) * size * 0.95, bz = z + Math.sin(ang) * size * 0.95, by = py + size * 0.5 + Math.sin(tk * 3 + i) * 0.08 * size;
          drawCube(c, P, bx, by, bz, size * 0.2, ang * 2, '#1d2136', 0, alpha);
          drawCube(c, P, bx, by + size * 0.2, bz, size * 0.07, 0, '#ff9a3d', 0.5, alpha);
        }
        return;
      }

      function drawKitsune(c, P, x, y, z, size, yaw, o, color, alpha) {

        const t = performance.now() / 1000, run = o.moving ? 1 : 0, ph = t * 11, bump = o.squash || 0, air = o.air ? 1 : 0;
        const idle = !run && !bump && !air, K = 0.8, PI2 = Math.PI / 2;
        const bob = run ? Math.abs(Math.sin(ph)) * 0.05 : Math.sin(t * 2) * 0.012;
        const lean = bump * 0.3 + run * 0.12 + air * 0.2, lunge = bump * 0.25 + air * 0.1;
        const twist = run * Math.sin(ph) * 0.14 - bump * 0.5;
        const hp = -lean * 0.7 - bump * 0.15 + (idle ? Math.sin(t * 1.9) * 0.03 : 0), hy = idle ? Math.sin(t * 0.9) * 0.22 : -twist * 0.7;
        const R = (v, r, p) => {
          let a = v[0] - p[0], b = v[1] - p[1], d = v[2] - p[2], s = Math.sin(r[0]), k = Math.cos(r[0]), n;
          n = b * k - d * s; d = b * s + d * k; b = n;
          s = Math.sin(r[1]); k = Math.cos(r[1]);
          n = a * k + d * s; d = -a * s + d * k; a = n;
          s = Math.sin(r[2]); k = Math.cos(r[2]);
          n = a * k - b * s; b = a * s + b * k; a = n;
          return [a + p[0], b + p[1], d + p[2]];
        };
        const parts = [], HP = [0, 1.24, 0.02], BP = [0, 0.78, 0], O = [0, 0, 0];

        const lim = (piv, l, w0, d0, w1, d1, r, fl) => parts.push({ b: [piv[0], piv[1], piv[2] + l / 2, w0, d0, l, w1, d1], piv, r, head: fl & 1, up: fl & 2 });
        const end = (piv, l, r) => R([piv[0], piv[1], piv[2] + l], r, piv);

        lim([0, 0.74, 0], 0.16, 0.34, 0.24, 0.36, 0.25, [-PI2, 0, 0], 0);
        lim([0, 0.9, 0], 0.34, 0.36, 0.25, 0.5, 0.3, [-PI2, 0, 0], 2);
        lim([0, 1.24, 0], 0.1, 0.16, 0.14, 0.14, 0.14, [-PI2, 0, 0], 3);

        parts.push({ b: [0, 1.38, 0.05, 0.28, 0.26, 0.26, 0.24, 0.22], piv: O, r: O, head: 1, up: 2 });
        parts.push({ b: [0, 1.34, 0.3, 0.15, 0.13, 0.26, 0.05, 0.06], piv: O, r: O, head: 1, up: 2 });
        for (const sx of [-1, 1]) {
          parts.push({ b: [sx * 0.14, 1.35, 0.08, 0.1, 0.12, 0.14, 0.02, 0.08], piv: O, r: O, head: 1, up: 2 });
          const flick = Math.sin(t * 0.8 + sx) > 0.7 ? Math.sin(t * 22 + sx) * 0.07 : 0;
          lim([sx * 0.09, 1.49, -0.01], 0.28, 0.12, 0.05, 0.02, 0.02, [-PI2 - run * 0.3 - bump * 0.4, 0, -sx * (0.2 + flick)], 3);
        }

        for (const sx of [-1, 1]) {
          const phs = ph + (sx > 0 ? 0 : Math.PI), sh = [sx * 0.29, 1.17, 0];
          let a = run ? -Math.sin(phs) * 0.8 : Math.sin(t * 1.6 + sx) * 0.05, e = run ? -0.9 : -0.25;
          a += sx > 0 ? -1.7 * bump : 0.7 * bump; e -= sx > 0 ? bump * 0.5 : 0;
          if (air) { a = 0.9; e = -0.3; }
          const r1 = [PI2 + a, 0, sx * 0.12], r2 = [PI2 + a + e, 0, sx * 0.12];
          lim(sh, 0.3, 0.12, 0.12, 0.1, 0.1, r1, 2);
          const el = end(sh, 0.3, r1);
          lim(el, 0.28, 0.1, 0.1, 0.08, 0.08, r2, 2);
          lim(end(el, 0.28, r2), 0.1, 0.09, 0.09, 0.06, 0.06, r2, 2);
        }

        for (const sx of [-1, 1]) {
          const phs = ph + (sx > 0 ? 0 : Math.PI), hip = [sx * 0.1, 0.8, 0];
          let th = run ? Math.sin(phs) * 0.75 : Math.sin(t * 1.1 + sx) * 0.02, sh = run ? 0.15 + Math.max(0, -Math.sin(phs + 0.6)) * 1.1 : 0.1;
          th += sx > 0 ? -bump * 0.5 : bump * 0.35; sh += bump * 0.25;
          if (air) { th = sx > 0 ? -0.7 : 0.3; sh = 1.1; }
          const r1 = [PI2 + th, 0, 0], r2 = [PI2 + th + sh, 0, 0];
          lim(hip, 0.38, 0.17, 0.17, 0.12, 0.12, r1, 0);
          const kn = end(hip, 0.38, r1);
          lim(kn, 0.38, 0.12, 0.12, 0.09, 0.09, r2, 0);
          lim(end(kn, 0.38, r2), 0.2, 0.1, 0.06, 0.08, 0.05, O, 0);
        }

        const tw = [0.12, 0.22, 0.3, 0.28, 0.16, 0.03], L = 0.22;
        let tp = [0, 0.82, -0.14];
        for (let i = 0; i < 5; i++) {
          const yw = Math.PI + Math.sin(t * 2.4 - i * 0.7) * (0.2 + run * 0.25 + bump * 0.3) * (0.4 + i * 0.25);
          const pt = -0.1 + i * 0.24 - bump * 0.2 - run * 0.15;
          const r = [-pt, yw, 0];
          lim(tp, L, tw[i], tw[i] * 0.9, tw[i + 1], tw[i + 1] * 0.9, r, 0);
          tp = end(tp, L, r);
        }
        const cs = Math.cos(yaw), sn = Math.sin(yaw);
        const Wd = v => {
          const a = v[0] * size * K, b = (v[1] + bob) * size * K, d = (v[2] + lunge) * size * K;
          return [x + a * cs + d * sn, y + b, z - a * sn + d * cs];
        };
        const FI = [[0, 1, 2, 3], [7, 6, 5, 4], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
        const ring = (a, b, d) => [[-a, -b, d], [a, -b, d], [a, b, d], [-a, b, d]];
        const faces = [];
        for (const p of parts) {
          const [cx, cy, cz, w, h, l, tw2, th2] = p.b;
          const V = [...ring(w / 2, h / 2, -l / 2), ...ring(tw2 / 2, th2 / 2, l / 2)].map(v => {
            let q = R([v[0] + cx, v[1] + cy, v[2] + cz], p.r, p.piv);
            if (p.head) q = R(q, [hp, hy, 0], HP);
            if (p.up) q = R(q, [lean, twist, 0], BP);
            return Wd(q);
          });
          const mid = [0, 1, 2].map(k => V.reduce((acc, q) => acc + q[k], 0) / 8);
          for (const f of FI) {
            const [a, b, , d] = f.map(i => V[i]);
            let n = [
              (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]),
              (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]),
              (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])
            ];
            const g = [0, 1, 2].map(k => f.reduce((acc, i) => acc + V[i][k], 0) / 4);
            if (n[0] * (g[0] - mid[0]) + n[1] * (g[1] - mid[1]) + n[2] * (g[2] - mid[2]) < 0) n = n.map(u => -u);
            const m = Math.hypot(n[0], n[1], n[2]) || 1;
            n = n.map(u => u / m);
            if (n[1] * SP + n[2] * CP <= 0.001) continue;
            faces.push({ pts: f.map(i => V[i]), d: g[1] * SP + g[2] * CP,
              lit: 0.4 + 0.78 * Math.max(0, n[0] * LIGHT[0] + n[1] * LIGHT[1] + n[2] * LIGHT[2]) });
          }
        }
        faces.sort((p, q) => p.d - q.d);
        c.save();
        c.globalAlpha *= alpha;
        c.lineJoin = 'round';
        c.lineWidth = 0.9;
        for (const f of faces) {
          const col = shade(color, f.lit, 0);
          poly(c, f.pts.map(q => P(q[0], q[1], q[2])));
          c.fillStyle = col; c.fill();
          c.strokeStyle = col; c.stroke();
        }
        c.restore();
      }

      // modelo \u00b7 silver
      const SILC = {
        fur: '#f1e9da', fur2: '#d9cdb8', orange: '#e6a65e', stripe: '#25212b', coat: '#1c1d36', coat2: '#2b2d57',
        gold: '#e3b04c', white: '#f6f3fa', blue: '#3a50d8', trouser: '#dcd8ea', boot: '#15151f', red: '#7d2030',
        blade: '#eef3ff', eye: '#ffd36a', nose: '#e98aa0'
      };
      const sEase = v => v * v * (3 - 2 * v);
      const sLerp = (a, b, v) => a + (b - a) * v;

      function silverPose(o, t) {
        const PI2 = Math.PI / 2, pk = o.pose ? o.pose.k : null, p = o.pose ? clamp(o.pose.p, 0, 1) : 0, e = sEase(p);
        const run = o.moving ? 1 : 0, bump = o.squash || 0, air = o.air ? 1 : 0;
        const P = {
          R: [-0.55, -1.75, 0.15], L: [0.5, -1.7, -0.75], lean: 0.02, twist: 0, hp: 0, hy: 0, lunge: 0, lid: 0.9,
          legs: null, sw: [-PI2 - 0.45, 0.1, 0.2], mode: 'hand', yOff: 0, crouch: 0, smirk: 0.5
        };
        if (o.show || pk === 'show') {
          P.hp = -0.32; P.hy = 0.1; P.lid = 0.42; P.smirk = 1; P.lean = -0.06;
          P.R = [-0.45, -1.9, 0.2]; P.L = [0.55, -1.75, -0.85];
          P.sw = [-PI2 - 0.55, 0.15, 0.25];
          if (pk !== 'show') { P.hy = Math.sin(t * 0.8) * 0.18; }
        } else if (!pk) {
          P.hp = Math.sin(t * 1.7) * 0.02; P.hy = Math.sin(t * 0.8) * 0.16; P.lean = 0.02 + Math.sin(t * 1.9) * 0.012;
        }
        if (run && !pk) {
          P.R = [0.35, -1.0, 0.1]; P.L = [-0.5, -0.9, -0.1]; P.sw = [PI2 - 1.25, 0.1, 0.1]; P.lean = 0.2; P.lid = 0.85;
        }
        if (air && !pk) { P.R = [-1.2, -0.4, 0.1]; P.L = [0.2, -0.6, -0.6]; P.sw = [-0.4, 0.1, 0]; P.lean = 0.15; }
        if (bump && !pk) { P.lean = 0.25 * bump; P.lunge = 0.12 * bump; }
        const f = (a, b) => sLerp(a, b, e);
        switch (pk) {
          case 'slashA':
            P.R = [f(-2.5, -0.6), -0.25, 0.1]; P.L = [0.5, -1.2, -0.6];
            P.sw = [f(-2.0, 0.1), f(-0.5, 0.5), f(0.7, -0.2)]; P.lean = f(-0.1, 0.35); P.twist = f(0.6, -0.5); P.lunge = f(0, 0.2); P.hp = 0.1; P.lid = 0.7; break;
          case 'slashB':
            P.R = [f(-1.0, -1.4), f(-0.2, -0.1), 0.1]; P.L = [0.6, -1.2, -0.7];
            P.sw = [f(0.05, 0), f(1.5, -1.3), 0]; P.lean = 0.2; P.twist = f(0.8, -0.8); P.lunge = f(0, 0.18); P.lid = 0.7; break;
          case 'slashC':
            P.R = [e < 0.4 ? f(-0.8, -3.0) * 0 + sLerp(-0.8, -3.0, e / 0.4) : sLerp(-3.0, -0.3, (e - 0.4) / 0.6), -0.2, 0.1];
            P.L = [0.8, -1.0, -0.6];
            P.sw = [e < 0.4 ? sLerp(-1.4, -2.7, e / 0.4) : sLerp(-2.7, 0.4, (e - 0.4) / 0.6), 0, 0];
            P.lean = e < 0.4 ? -0.15 : 0.4; P.twist = e < 0.4 ? 0.2 : -0.3; P.lunge = e < 0.4 ? 0 : 0.28; P.hp = 0.12; P.lid = 0.6; break;
          case 'stab': {
            const w = e < 0.35 ? sEase(e / 0.35) : 1, th = e < 0.35 ? 0 : sEase((e - 0.35) / 0.3);
            P.R = [sLerp(-0.6, -0.5, w) + th * -0.95, sLerp(-1.2, -0.1, th), 0.05]; P.L = [0.7, -1.0, -0.9];
            P.sw = [sLerp(-0.8, 0.0, w), sLerp(0.5, 0, th), 0]; P.lean = sLerp(-0.1, 0.5, th); P.lunge = th * 0.42;
            P.twist = sLerp(0.5, -0.2, th); P.legs = [[-0.55 * th, 0.7 * th], [0.5 * th, 0.2]]; P.lid = 0.55; break;
          }
          case 'swing': {
            const k2 = e < 0.5 ? e / 0.5 : (e - 0.5) / 0.5, dir = e < 0.5 ? 1 : -1, s2 = sEase(k2);
            P.R = [-1.3 + (dir > 0 ? 0 : -0.1), -0.2, 0.1]; P.L = [0.7, -1.0, -0.7];
            P.sw = [0, dir * sLerp(1.7, -1.5, s2), dir * 0.15]; P.twist = dir * sLerp(0.9, -0.9, s2);
            P.lean = 0.25; P.lunge = 0.14; P.lid = 0.6; break;
          }
          case 'raise':
            P.R = [sLerp(-0.6, -3.0, e), -0.1, 0.2]; P.L = [sLerp(0.5, -0.3, e), -0.6, -1.0 + e * 0.4];
            P.sw = [sLerp(-1.2, -PI2 + 0.1, e), 0, 0]; P.hp = -0.35 * e; P.lean = -0.12 * e; P.lid = 0.5; P.smirk = 1; break;
          case 'surf':
            P.R = [-0.2, -0.1, 0.9]; P.L = [-0.2, -0.1, -0.9]; P.mode = 'none'; P.lean = 0.12;
            P.legs = [[0.3, 0.45], [-0.2, 0.5]]; P.lid = 0.6; P.hp = -0.1; break;
          case 'sheath':
            P.R = [-0.2, -1.4, 0.3]; P.L = [0.2, -1.2, -0.5]; P.sw = [PI2 - 0.2 + (1 - e) * 1.2, 0, 0.1];
            P.mode = e > 0.85 ? 'sheath' : 'hand'; P.hp = -0.18; P.lid = 0.4; P.smirk = 1; break;
          case 'throwWind':
            P.R = [sLerp(-0.6, 0.6, e), -0.3, 0.2]; P.L = [sLerp(-1.2, -1.6, e), -0.2, -0.3];
            P.sw = [sLerp(-0.5, -0.12, e), 0.0, 0]; P.lean = sLerp(0.0, -0.28, e); P.twist = sLerp(0, 0.6, e); P.hp = 0.1;
            P.legs = [[sLerp(0, -0.4, e), 0.2], [sLerp(0, 0.5, e), 0.25]]; P.lid = 0.55; break;
          case 'throw':
            P.R = [sLerp(0.6, -1.7, e), -0.1, 0.1]; P.L = [-1.3 + e * 1.3, -0.2, -0.5];
            P.sw = [sLerp(-0.12, -0.05, e), 0, 0]; P.lean = sLerp(-0.28, 0.45, e); P.twist = sLerp(0.6, -0.5, e); P.lunge = e * 0.3;
            P.legs = [[-0.6 * e, 0.5], [0.45, 0.2]]; P.mode = e > 0.35 ? 'none' : 'hand'; P.lid = 0.55; break;
          case 'point':
            P.R = [-1.5, -0.1, 0.1]; P.sw = [-0.05, 0, 0]; P.L = [0.5, -1.7, -0.8]; P.hp = -0.2; P.lid = 0.45; P.smirk = 1; break;
          case 'crouch':
            P.crouch = 1; P.lean = 0.35; P.R = [-0.9, -0.8, 0.1]; P.sw = [-0.5, 0, 0]; break;
          case 'ready':
            P.R = [-1.0, -1.1, 0.1]; P.L = [0.3, -1.4, -0.6]; P.sw = [-0.9, 0.1, 0.1]; P.lean = 0.12; P.lid = 0.65; break;
          default: break;
        }
        if (o.hideSword) P.mode = 'none';
        return P;
      }

      function drawSilver(c, P, x, y, z, size, yaw, o, alpha) {
        const t = o.t !== undefined ? o.t : performance.now() / 1000;
        const PI2 = Math.PI / 2, K = 0.92, O = [0, 0, 0];
        const PS = silverPose(o, t);
        const run = o.moving ? 1 : 0, ph = t * 11, air = o.air ? 1 : 0;
        const bob = run ? Math.abs(Math.sin(ph)) * 0.05 : Math.sin(t * 2) * 0.012;
        const lean = PS.lean, twist = PS.twist + (run ? Math.sin(ph) * 0.12 : 0);
        const hp = PS.hp - lean * 0.6, hy = PS.hy - twist * 0.6;
        const R = (v, r, p) => {
          let a = v[0] - p[0], b = v[1] - p[1], d = v[2] - p[2], s = Math.sin(r[0]), k = Math.cos(r[0]), n;
          n = b * k - d * s; d = b * s + d * k; b = n;
          s = Math.sin(r[1]); k = Math.cos(r[1]);
          n = a * k + d * s; d = -a * s + d * k; a = n;
          s = Math.sin(r[2]); k = Math.cos(r[2]);
          n = a * k - b * s; b = a * s + b * k; a = n;
          return [a + p[0], b + p[1], d + p[2]];
        };
        const cr = PS.crouch ? 0.16 : 0, HP = [0, 1.26 - cr, 0.02], BP = [0, 0.8 - cr, 0];
        const parts = [];
        const add = (b, piv, r, fl, col, bias) => parts.push({ b, piv, r, head: fl & 1, up: fl & 2, col, bias: bias || 0 });
        const lim = (piv, l, w0, d0, w1, d1, r, fl, col, bias) => add([piv[0], piv[1], piv[2] + l / 2, w0, d0, l, w1, d1], piv, r, fl, col, bias);
        const end = (piv, l, r) => R([piv[0], piv[1], piv[2] + l], r, piv);
        const box = (cx, cy, cz, w, h, l, col, fl, bias, tw, th) => add([cx, cy, cz, w, h, l, tw === undefined ? w : tw, th === undefined ? h : th], O, O, fl, col, bias);
        const UP = 2, HD = 3;
        const CO = SILC;

        lim([0, 0.76 - cr, 0], 0.14, 0.34, 0.24, 0.35, 0.25, [-PI2, 0, 0], 0, CO.trouser);
        lim([0, 0.88 - cr, 0], 0.4, 0.37, 0.25, 0.5, 0.3, [-PI2, 0, 0], UP, CO.coat);
        lim([0, 0.88 - cr, 0.135], 0.38, 0.1, 0.02, 0.16, 0.02, [-PI2, 0, 0], UP, CO.gold, 0.02);
        box(0, 0.9 - cr, 0, 0.4, 0.07, 0.27, CO.white, UP, 0.01);
        box(0, 0.9 - cr, 0.146, 0.09, 0.08, 0.03, CO.gold, UP, 0.03);
        lim([0, 1.25 - cr, 0], 0.1, 0.2, 0.16, 0.2, 0.16, [-PI2, 0, 0], UP | 1, CO.fur);
        box(0, 1.2 - cr, 0.02, 0.28, 0.07, 0.24, CO.gold, UP, 0.02);

        for (const sx of [-1, 1]) {
          const sw2 = (run ? Math.sin(ph + (sx > 0 ? 0 : Math.PI)) * 0.3 : Math.sin(t * 1.4 + sx) * 0.03);
          lim([sx * 0.13, 0.84 - cr, 0.1], 0.46, 0.16, 0.035, 0.2, 0.035, [PI2 + 0.05 + sw2 * 0.4, 0, 0], UP, CO.coat2, 0.01);
          lim([sx * 0.13, 0.84 - cr, -0.12], 0.5, 0.18, 0.035, 0.22, 0.035, [PI2 - 0.12 - sw2 * 0.5 + 0.2, 0, 0], UP, CO.coat);
          lim([sx * 0.13, 0.4, 0.1], 0.03, 0.16, 0.04, 0.16, 0.04, O, UP, CO.gold, 0.02);
        }

        const hb = o => o;
        add([0, 1.4 - cr, 0.04, 0.3, 0.27, 0.27, 0.27, 0.24], O, O, HD | UP, CO.fur);
        add([0, 1.34 - cr, 0.27, 0.17, 0.12, 0.2, 0.09, 0.09], O, O, HD | UP, CO.fur, 0.0);
        box(0, 1.355 - cr, 0.375, 0.055, 0.035, 0.03, CO.nose, HD | UP, 0.03);
        box(0, 1.305 - cr, 0.32, 0.12 * (0.7 + PS.smirk * 0.3), 0.012, 0.03, CO.stripe, HD | UP, 0.03);
        box(0.07 * PS.smirk, 1.31 - cr, 0.325, 0.03, 0.02, 0.025, CO.stripe, HD | UP, 0.035);
        for (const sx of [-1, 1]) {
          box(sx * 0.15, 1.34 - cr, 0.08, 0.1, 0.13, 0.15, CO.fur2, HD | UP, 0);
          box(sx * 0.2, 1.31 - cr, 0.08, 0.05, 0.06, 0.09, CO.fur, HD | UP, 0);

          const eh = 0.05 * clamp(PS.lid, 0.15, 1);
          box(sx * 0.075, 1.41 - cr - (0.05 - eh) / 2, 0.178, 0.07, eh, 0.012, CO.eye, HD | UP, 0.05);
          box(sx * 0.07, 1.41 - cr - (0.05 - eh) / 2, 0.186, 0.022, eh * 0.9, 0.01, CO.stripe, HD | UP, 0.06);
          box(sx * 0.078, 1.448 - cr + (1 - clamp(PS.lid, 0.15, 1)) * -0.012, 0.18, 0.085, 0.016, 0.012, CO.stripe, HD | UP, 0.06);
          box(sx * 0.075, 1.455 - cr, 0.178, 0.085, 0.012 + (1 - PS.lid) * 0.04, 0.012, CO.fur2, HD | UP, 0.045);

          box(sx * 0.14, 1.37 - cr, 0.176, 0.07, 0.014, 0.012, CO.stripe, HD | UP, 0.03);
          box(sx * 0.15, 1.34 - cr, 0.17, 0.06, 0.014, 0.012, CO.stripe, HD | UP, 0.03);
          box(sx * 0.04, 1.51 - cr, 0.12, 0.03, 0.02, 0.1, CO.stripe, HD | UP, 0.03);

          const fl = Math.sin(t * 0.8 + sx) > 0.8 ? Math.sin(t * 24 + sx) * 0.06 : 0;
          lim([sx * 0.11, 1.5 - cr, -0.02], 0.15, 0.13, 0.05, 0.07, 0.04, [-PI2 + 0.1, 0, -sx * (0.35 + fl)], HD | UP, CO.fur);
          lim([sx * 0.112, 1.5 - cr, -0.0], 0.1, 0.07, 0.02, 0.03, 0.02, [-PI2 + 0.1, 0, -sx * (0.35 + fl)], HD | UP, CO.nose, 0.02);
          lim([sx * 0.11, 1.5 - cr, -0.035], 0.05, 0.13, 0.02, 0.1, 0.02, [-PI2 + 0.1, 0, -sx * (0.35 + fl)], HD | UP, CO.stripe, -0.02);
        }

        box(0.05, 1.52 - cr, 0.16, 0.09, 0.05, 0.05, CO.fur, HD | UP, 0.01);

        const spx = -0.3, spy = 1.19 - cr;
        box(spx - 0.02, spy + 0.05, 0, 0.17, 0.09, 0.22, CO.gold, UP, 0.0, 0.22, 0.05);
        for (let i = 0; i < 3; i++) lim([spx - 0.04 - i * 0.015, spy + 0.1, -0.06 + i * 0.06], 0.17 - i * 0.02, 0.045, 0.045, 0.01, 0.01, [-PI2 + 0.15, 0, 0.5 + i * 0.1], UP, CO.gold);

        box(0.04, 1.2 - cr, -0.01, 0.52, 0.09, 0.3, CO.white, UP, 0.0);
        const cp = run ? 0.5 : 0.18 + Math.sin(t * 1.6) * 0.05;
        let cpv = [0.17, 1.17 - cr, -0.14];
        for (let i = 0; i < 3; i++) {
          const sway = Math.sin(t * 2.2 - i * 0.8) * (0.08 + run * 0.12);
          const r = [PI2 + cp + i * 0.05 + (o.cape || 0), sway, 0.0];
          lim(cpv, 0.3, 0.4 - i * 0.02, 0.03, 0.38 - i * 0.03, 0.03, r, UP, CO.blue, 0.0);
          lim([cpv[0], cpv[1], cpv[2] - 0.028], 0.3, 0.4 - i * 0.02, 0.03, 0.38 - i * 0.03, 0.03, r, UP, CO.white, -0.02);
          lim([cpv[0], cpv[1], cpv[2] - 0.03], 0.28 * (i === 2 ? 0.2 : 0.03), 0.36, 0.034, 0.36, 0.034, r, UP, CO.gold, -0.03);
          cpv = end(cpv, 0.3, r);
        }

        for (let i = 0; i < 4; i++) box(0.07 + i * 0.012, 1.14 - cr - i * 0.06, 0.146, 0.025, 0.04, 0.02, CO.gold, UP, 0.04);
        box(0.12, 0.96 - cr, 0.146, 0.05, 0.07, 0.02, CO.gold, UP, 0.04);

        const sh = [[-0.29, 1.17 - cr, 0], [0.29, 1.17 - cr, 0]];
        let hand = null;
        for (const sx of [-1, 1]) {
          const A = sx > 0 ? PS.R : PS.L, s0 = sh[sx > 0 ? 1 : 0];
          const r1 = [PI2 + A[0], 0, sx * 0.12 + A[2]], r2 = [PI2 + A[0] + A[1], 0, sx * 0.12 + A[2]];
          lim(s0, 0.3, 0.14, 0.14, 0.12, 0.12, r1, UP, CO.coat);
          const el = end(s0, 0.3, r1);
          lim(el, 0.27, 0.12, 0.12, 0.1, 0.1, r2, UP, CO.coat);
          const wr = end(el, 0.27, r2);
          lim(wr, 0.045, 0.12, 0.12, 0.12, 0.12, r2, UP, CO.gold);
          lim(end(wr, 0.045, r2), 0.1, 0.095, 0.095, 0.075, 0.075, r2, UP, CO.fur);
          if (sx > 0) hand = end(wr, 0.09, r2);
        }

        for (const sx of [-1, 1]) {
          const phs = ph + (sx > 0 ? 0 : Math.PI), hip = [sx * 0.1, 0.8 - cr, 0];
          let th = run ? Math.sin(phs) * 0.75 : Math.sin(t * 1.1 + sx) * 0.02, shn = run ? 0.15 + Math.max(0, -Math.sin(phs + 0.6)) * 1.1 : 0.1;
          if (PS.crouch) { th = sx > 0 ? -0.9 : -0.5; shn = 1.5; }
          if (PS.legs) { th = PS.legs[sx > 0 ? 0 : 1][0]; shn = PS.legs[sx > 0 ? 0 : 1][1]; }
          if (air && !PS.legs) { th = sx > 0 ? -0.7 : 0.3; shn = 1.1; }
          const r1 = [PI2 + th, 0, 0], r2 = [PI2 + th + shn, 0, 0];
          lim(hip, 0.38, 0.19, 0.19, 0.14, 0.14, r1, 0, CO.trouser);
          const kn = end(hip, 0.38, r1);
          lim(kn, 0.34, 0.15, 0.15, 0.12, 0.12, r2, 0, CO.boot);
          lim(kn, 0.03, 0.17, 0.17, 0.17, 0.17, r2, 0, CO.gold, 0.02);
          const an = end(kn, 0.34, r2);
          lim(an, 0.22, 0.12, 0.07, 0.1, 0.05, O, 0, CO.boot);
          lim(end(an, 0.17, O), 0.05, 0.1, 0.05, 0.1, 0.05, O, 0, CO.gold);
        }

        const tw = [0.11, 0.17, 0.2, 0.2, 0.16, 0.05]; let tp = [0, 0.82 - cr, -0.13];
        for (let i = 0; i < 5; i++) {
          const yw = Math.PI + Math.sin(t * 2.2 - i * 0.7) * (0.2 + run * 0.25) * (0.4 + i * 0.25);
          const pt = 0.1 + i * 0.3 - run * 0.45 + (o.tailUp || 0);
          const r = [pt, yw, 0];
          lim(tp, 0.2, tw[i], tw[i] * 0.9, tw[i + 1], tw[i + 1] * 0.9, r, 0, i % 2 ? CO.stripe : CO.fur);
          tp = end(tp, 0.2, r);
        }

        const sp0 = [-0.21, 0.86 - cr, -0.02], sr = [PI2 + 0.55, 0.08, 0.05];
        lim(sp0, 0.72, 0.07, 0.05, 0.05, 0.04, sr, UP, CO.red);
        lim(sp0, 0.05, 0.085, 0.065, 0.085, 0.065, sr, UP, CO.gold, 0.02);
        lim(end(sp0, 0.66, sr), 0.07, 0.06, 0.045, 0.05, 0.04, sr, UP, CO.gold, 0.02);
        lim(end(sp0, 0.18, sr), 0.035, 0.085, 0.065, 0.085, 0.065, sr, UP, CO.boot, 0.03);
        lim(end(sp0, 0.4, sr), 0.035, 0.085, 0.065, 0.085, 0.065, sr, UP, CO.boot, 0.03);
        if (PS.mode === 'sheath') {
          const hr = [sr[0] + Math.PI, sr[1], sr[2]];
          lim(sp0, 0.2, 0.04, 0.035, 0.04, 0.035, hr, UP, CO.boot, 0.03);
          lim(end(sp0, 0.2, hr), 0.025, 0.16, 0.04, 0.16, 0.04, hr, UP, CO.gold, 0.03);
        }

        if (PS.mode === 'hand' && hand && !o.hideSword) {
          const sw = PS.sw, m = o.morph || 0;
          const base = end(hand, -0.05 - m * 0.55, sw);
          lim(base, 0.2 + m * 0.5, 0.04, 0.04, 0.04, 0.04, sw, UP, CO.boot, 0.02);
          lim(end(base, 0.2 + m * 0.5, sw), 0.04, 0.22, 0.05, 0.22, 0.05, sw, UP, CO.gold, 0.03);
          const bl = sLerp(1.18, 0.5, m), bs = 0.24 + m * 0.55;
          const b0 = end(base, 0.24 + m * 0.5, sw);
          if (m > 0.02) lim(end(base, 0.2 + m * 0.5, sw), 0.3 + m * 0.4, 0.04, 0.04, 0.04, 0.04, sw, UP, CO.fur2, 0.01);
          lim(b0, bl, 0.07, 0.045, sLerp(0.045, 0.01, 1 - m * 0.4), 0.02, sw, UP, CO.blade, 0.03);
          lim(b0, bl, 0.012, 0.05, 0.012, 0.025, sw, UP, '#8fa4d8', 0.04);
          lim(end(base, -0.02, sw), 0.03, 0.06, 0.06, 0.06, 0.06, sw, UP, CO.gold, 0.02);
        }

        const rot = P === proj ? view.rot : 0, crr = P === proj ? view.cr : 1, srr = P === proj ? view.sr : 0;
        const cs = Math.cos(yaw), sn = Math.sin(yaw), lunge = PS.lunge + (o.lunge || 0);
        const Wd = v => {
          const a = v[0] * size * K, b = (v[1] + bob + (PS.yOff || 0) + (o.yOff || 0)) * size * K, d = (v[2] + lunge) * size * K;
          return [x + a * cs + d * sn, y + b, z - a * sn + d * cs];
        };
        const FI = [[0, 1, 2, 3], [7, 6, 5, 4], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
        const ring4 = (a, b, d) => [[-a, -b, d], [a, -b, d], [a, b, d], [-a, b, d]];
        const faces = [], hr3 = [hp, hy, 0], ur3 = [lean, twist, 0];
        for (const p of parts) {
          const [cx, cy, cz, w, h, l, tw2, th2] = p.b;
          const V = [...ring4(w / 2, h / 2, -l / 2), ...ring4(tw2 / 2, th2 / 2, l / 2)].map(v => {
            let q = R([v[0] + cx, v[1] + cy, v[2] + cz], p.r, p.piv);
            if (p.head) q = R(q, hr3, HP);
            if (p.up) q = R(q, ur3, BP);
            return Wd(q);
          });
          const mid = [0, 1, 2].map(k => V.reduce((acc, q) => acc + q[k], 0) / 8);
          for (const f of FI) {
            const [a, b, , d] = f.map(i => V[i]);
            let n = [
              (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]),
              (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]),
              (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])
            ];
            const g = [0, 1, 2].map(k => f.reduce((acc, i) => acc + V[i][k], 0) / 4);
            if (n[0] * (g[0] - mid[0]) + n[1] * (g[1] - mid[1]) + n[2] * (g[2] - mid[2]) < 0) n = n.map(u => -u);
            const m = Math.hypot(n[0], n[1], n[2]) || 1;
            n = n.map(u => u / m);
            const nx = n[0] * crr + n[2] * srr, nz = -n[0] * srr + n[2] * crr;
            if (n[1] * SP + nz * CP <= 0.001) continue;
            const gz = -(g[0] - view.x) * srr + (g[2] - view.z) * crr;
            faces.push({ pts: f.map(i => V[i]), d: g[1] * SP + (P === proj ? gz : g[2]) * CP + p.bias * size,
              lit: 0.42 + 0.78 * Math.max(0, nx * LIGHT[0] + n[1] * LIGHT[1] + nz * LIGHT[2]), col: p.col });
          }
        }
        faces.sort((p, q) => p.d - q.d);
        c.save();
        c.globalAlpha *= alpha;
        c.lineJoin = 'round';
        c.lineWidth = 0.9;
        for (const f of faces) {
          const col = shade(f.col, f.lit, o.white || 0);
          poly(c, f.pts.map(q => P(q[0], q[1], q[2])));
          c.fillStyle = col; c.fill();
          c.strokeStyle = col; c.stroke();
        }
        c.restore();
      }

      // modelo \u00b7 kitsu
      const KITC = {
        skin: '#f2c9a5', skin2: '#dfae88', hair: '#2fd6b5', hair2: '#1fa88f', tie: '#ff7a2a',
        navy: '#1c2b66', navy2: '#2c4cae', white: '#f4f6ff', scarf: '#ff5530', scarf2: '#d63a1c',
        skirt: '#22327a', skirt2: '#2f449c', short: '#171d3a', boot: '#4a2c1c', boot2: '#6e4529',
        gold: '#e3b04c', leather: '#6a4630', leather2: '#3a2517', rope: '#d9b27a',
        steel: '#59627d', steel2: '#a4adc6', dark: '#1d2136', eye: '#ff9a2a', iris: '#ff6a10', pupil: '#fff1a0',
        lip: '#7a2a2a', scar: '#b0584a', band: '#2d4bd0', brow: '#157a66', blush: '#f4a28c'
      };

      function kitPose(o, t) {
        const PI2 = Math.PI / 2, pk = o.pose ? o.pose.k : null;
        const p = o.pose ? clamp(o.pose.p === undefined ? 1 : o.pose.p, 0, 1) : 0, e = sEase(p), eo = 1 - Math.pow(1 - p, 3);
        const run = o.moving ? 1 : 0, bump = o.squash || 0, air = o.air ? 1 : 0, ph = t * 11;
        const Q = {
          R: [-0.5, -1.95, 0.15], L: [-0.75, -1.25, -0.3], lean: 0.03, twist: 0, hp: 0, hy: 0, lunge: 0, lid: 0.9,
          legs: null, sw: [-PI2 - 0.6, 0, 0], mode: 'anchor', chain: 0, yOff: 0, crouch: 0, smirk: 0.7,
          bomb: 0, bombHand: 'R', toss: 0, keg: 0, kegTilt: 0, foot: 0, ground: 0
        };
        const f = (a, b) => sLerp(a, b, e), g = (a, b) => sLerp(a, b, eo);

        const thrR = u => {
          const k = clamp(u / 0.55, 0, 1), ke = sEase(k), fo = sEase(clamp((u - 0.55) / 0.45, 0, 1));
          Q.R = [sLerp(-3.3, -1.45, ke) + fo, sLerp(-0.8, -0.1, ke), 0.1];
          Q.L = [sLerp(-0.3, 0.6, ke), -1.2, -0.6];
          Q.lean = sLerp(-0.2, 0.15, ke) + fo * 0.18; Q.twist = sLerp(0.7, -0.45, ke); Q.lunge = ke * 0.06 + fo * 0.08;
          Q.hp = 0.05; Q.lid = 0.7; Q.mode = 'hip'; Q.bomb = u < 0.55 ? 1 : 0; Q.bombHand = 'R'; Q.smirk = 1;
          Q.legs = [[-0.45 * ke, 0.45], [0.35, 0.25]];
        };
        const thrL = u => {
          const k = clamp(u / 0.55, 0, 1), ke = sEase(k), fo = sEase(clamp((u - 0.55) / 0.45, 0, 1));
          Q.L = [sLerp(0.9, -1.35, ke) - fo * 0.2, sLerp(-0.3, -0.1, ke), -0.15];
          Q.R = [sLerp(-1.2, 0.6, ke), -1.0, 0.45];
          Q.lean = 0.1 + ke * 0.1 + fo * 0.1; Q.twist = sLerp(-0.8, 0.7, ke); Q.lunge = ke * 0.08 + fo * 0.08;
          Q.hp = 0.05; Q.lid = 0.7; Q.mode = 'hip'; Q.bomb = u < 0.55 ? 1 : 0; Q.bombHand = 'L'; Q.smirk = 1;
          Q.legs = [[0.35, 0.25], [-0.45 * ke, 0.45]];
        };
        if (o.show || pk === 'show') {
          Q.hp = -0.28; Q.hy = 0.12; Q.lid = 0.45; Q.smirk = 1; Q.lean = -0.08; Q.legs = [[-1.35, 1.1], [0.12, 0.12]]; Q.foot = 1;
          if (pk === 'show') {
            Q.R = [f(-1.0, -2.7), f(-0.9, -0.25), 0.25]; Q.L = [f(-0.4, 0.35), f(-1.2, -2.1), -0.85];
            Q.sw = [f(-0.9, -PI2 - 0.25), 0, 0.1]; Q.foot = e;
          } else {
            Q.R = [-2.7, -0.25, 0.25]; Q.L = [0.35, -2.1, -0.85]; Q.sw = [-PI2 - 0.25, 0, 0.1]; Q.hy = Math.sin(t * 0.8) * 0.2;
          }
        } else if (!pk) {
          Q.hp = Math.sin(t * 1.7) * 0.02; Q.hy = Math.sin(t * 0.8) * 0.18; Q.lean = 0.03 + Math.sin(t * 1.9) * 0.012; Q.toss = 1;
        }
        if (run && !pk) {
          Q.R = [0.35 + Math.sin(ph) * 0.12, -1.0, 0.1]; Q.L = [-0.3 + Math.sin(ph + Math.PI) * 0.7, -1.1, -0.1];
          Q.sw = [PI2 + 0.45, 0, 0]; Q.lean = 0.22; Q.lid = 0.85; Q.toss = 0; Q.smirk = 1;
        }
        if (air && !pk) { Q.R = [-1.3, -0.4, 0.35]; Q.L = [-1.0, -0.5, -0.5]; Q.sw = [-PI2 - 0.3, 0, 0]; Q.lean = 0.15; Q.toss = 0; }
        if (bump && !pk) { Q.lean = 0.22 * bump; Q.lunge = 0.1 * bump; }
        switch (pk) {
          case 'slashA': thrR(p); break;
          case 'slashB': thrL(p); break;
          case 's1': {
            const ph3 = p * 3, idx = Math.min(2, Math.floor(ph3)), u = ph3 - idx;
            if (idx === 1) thrL(u); else thrR(u);
            if (idx === 2) Q.lunge += 0.06;
            break;
          }
          case 's2': {
            const sl = sEase(clamp((p - 0.4) / 0.15, 0, 1)), rec = sEase(clamp((p - 0.55) / 0.45, 0, 1));
            Q.keg = p < 0.57 ? 1 : 0; Q.kegTilt = sl * 0.9;
            Q.R = [sLerp(-2.75, -0.9, sl) + rec * 0.5, -0.18, 0.12]; Q.L = [sLerp(-2.75, -0.9, sl) + rec * 0.5, -0.18, -0.12];
            Q.lean = sLerp(-0.2, 0.55, sl) - rec * 0.3; Q.lunge = sl * 0.22; Q.hp = -0.1 * (1 - sl) - 0.1 * sl; Q.lid = 0.6; Q.smirk = 1;
            Q.crouch = sl * 0.45 * (1 - rec * 0.5); Q.mode = 'hip';
            Q.legs = [[sLerp(-1.1, -0.5, sl), sLerp(1.5, 0.6, sl)], [sLerp(-0.5, 0.2, sl), sLerp(1.4, 0.6, sl)]];
            if (sl > 0.8) Q.legs = [[-1.25 * Q.crouch / 0.45 * 0.6, 1.8 * Q.crouch / 0.45 * 0.6], [-1.0 * Q.crouch / 0.45 * 0.6, 1.8 * Q.crouch / 0.45 * 0.6]];
            break;
          }
          case 'raise':
            Q.R = [f(-0.8, -2.85), f(-0.3, -0.12), 0.55]; Q.L = [f(-0.7, -2.85), f(-0.3, -0.12), -0.55];
            Q.hp = -0.4 * e; Q.lean = -0.14 * e; Q.lid = 0.5; Q.smirk = 1; Q.mode = 'hip'; Q.legs = [[-0.15 * e, 0.15], [0.25 * e, 0.15]]; break;
          case 'crouch':
            Q.crouch = e; Q.lean = 0.5 * e; Q.R = [f(-0.9, -0.12), f(-0.9, -0.15), 0.1]; Q.L = [f(-0.5, -0.35), f(-1.2, -0.6), -0.3];
            Q.hp = -0.5 * e; Q.lid = 0.5; Q.smirk = 1; Q.mode = 'hip'; Q.ground = e > 0.7 ? 1 : 0; break;
          case 'ready':
            Q.R = [-1.0, -1.1, 0.12]; Q.sw = [-0.75, 0, 0]; Q.L = [-0.4, -1.3, -0.5]; Q.lean = 0.14; Q.lid = 0.65; Q.crouch = 0.15; Q.smirk = 1; Q.toss = 0; break;
          case 'spinA':
            Q.R = [-1.25, -0.15, 0.55]; Q.L = [0.6, -1.0, -0.5]; Q.sw = [-0.05, sLerp(-3.8, 2.4, eo), 0];
            Q.chain = clamp(Math.sin(p * Math.PI) * 1.7, 0, 1); Q.twist = sLerp(0.9, -1.0, eo); Q.lean = 0.2; Q.lunge = 0.12 * eo; Q.lid = 0.65; Q.smirk = 1;
            Q.legs = [[-0.35 * eo, 0.35], [0.3, 0.2]]; break;
          case 'spinB':
            Q.R = [sLerp(-3.0, -0.6, eo), -0.15, 0.12]; Q.L = [0.6, -1.0, -0.6]; Q.sw = [sLerp(-3.4, 1.3, eo), 0, 0];
            Q.chain = clamp(Math.sin(p * Math.PI) * 1.7, 0, 0.9); Q.twist = sLerp(-0.6, 0.6, eo); Q.lean = sLerp(-0.1, 0.35, eo); Q.lunge = 0.15 * eo; Q.lid = 0.6; Q.smirk = 1;
            Q.legs = [[-0.4 * eo, 0.4], [0.35, 0.2]]; break;
          case 'spinC':
            Q.R = [sLerp(-3.1, -0.5, eo), -0.15, 0.1]; Q.L = [0.8, -0.9, -0.6]; Q.sw = [sLerp(-3.0, 1.0, eo), 0, 0];
            Q.chain = 0.25 * (1 - eo); Q.twist = sLerp(0.3, -0.35, eo); Q.lean = sLerp(-0.15, 0.45, eo); Q.lunge = 0.28 * eo; Q.hp = 0.12; Q.lid = 0.55; Q.smirk = 1;
            Q.legs = [[-0.6 * eo, 0.55], [0.4, 0.2]]; break;
          default: break;
        }
        return Q;
      }

      function kitBombSpr(c, qx, qy, R, tt, seed, glow) {
        if (R < 1.3) return;
        c.save();
        if (glow) {
          c.globalCompositeOperation = 'lighter';
          const gl = c.createRadialGradient(qx, qy, 0, qx, qy, R * 2.6);
          gl.addColorStop(0, glow); gl.addColorStop(1, 'rgba(255,120,40,0)');
          c.fillStyle = gl; c.fillRect(qx - R * 2.6, qy - R * 2.6, R * 5.2, R * 5.2);
          c.globalCompositeOperation = 'source-over';
        }
        const g2 = c.createRadialGradient(qx - R * 0.35, qy - R * 0.4, R * 0.08, qx, qy, R);
        g2.addColorStop(0, '#7a84a8'); g2.addColorStop(0.45, '#252a46'); g2.addColorStop(1, '#07080f');
        c.fillStyle = g2; c.beginPath(); c.arc(qx, qy, R, 0, 6.283); c.fill();
        if (R > 3) {
          c.strokeStyle = '#eef3ff'; c.lineWidth = Math.max(0.8, R * 0.12);
          c.beginPath(); c.ellipse(qx, qy + R * 0.1, R * 0.98, R * 0.3, 0, 0.15, Math.PI - 0.15); c.stroke();
        }
        if (R > 7) {
          c.lineWidth = Math.max(1, R * 0.09);
          c.beginPath(); c.moveTo(qx, qy - R * 0.2); c.lineTo(qx, qy + R * 0.42);
          c.moveTo(qx - R * 0.2, qy - R * 0.08); c.lineTo(qx + R * 0.2, qy - R * 0.08);
          c.arc(qx, qy + R * 0.28, R * 0.24, 0.2, Math.PI - 0.2); c.stroke();
        }
        const cx0 = qx + R * 0.12, cy0 = qy - R * 0.96;
        c.fillStyle = '#8a8fa8'; c.fillRect(cx0 - R * 0.26, cy0 - R * 0.1, R * 0.52, R * 0.3);
        c.strokeStyle = '#d9b27a'; c.lineWidth = Math.max(1, R * 0.12); c.lineCap = 'round';
        c.beginPath(); c.moveTo(cx0, cy0 - R * 0.08); c.quadraticCurveTo(cx0 + R * 0.45, cy0 - R * 0.6, cx0 + R * 0.85, cy0 - R * 0.38); c.stroke();
        kitSpark(c, cx0 + R * 0.85, cy0 - R * 0.38, R, tt, seed);
        c.restore();
      }
      function kitSpark(c, qx, qy, R, tt, seed) {
        c.save();
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = Math.sin(tt * 40 + seed * 3) > 0 ? '#fff3b0' : '#ff9a3d';
        c.beginPath(); c.arc(qx, qy, R * (0.17 + 0.06 * Math.sin(tt * 55 + seed)), 0, 6.283); c.fill();
        if (R > 2.5) {
          c.strokeStyle = 'rgba(255,200,90,0.85)'; c.lineWidth = Math.max(0.6, R * 0.05); c.lineCap = 'round';
          c.beginPath();
          for (let k = 0; k < 3; k++) {
            const a = tt * 31 + seed * 5 + k * 2.1, l = R * (0.25 + 0.25 * Math.abs(Math.sin(tt * 23 + k + seed)));
            c.moveTo(qx + Math.cos(a) * R * 0.12, qy + Math.sin(a) * R * 0.12); c.lineTo(qx + Math.cos(a) * l, qy + Math.sin(a) * l);
          }
          c.stroke();
        }
        c.restore();
      }

      function kitKegSpr(c, qx, qy, W, H, tt, tilt) {
        c.save();
        c.translate(qx, qy); c.rotate(tilt * 0.55);
        const hw = W / 2, hh = H / 2, bw = hw * 0.86;
        const g = c.createLinearGradient(-hw, 0, hw, 0);
        g.addColorStop(0, '#4a2a16'); g.addColorStop(0.35, '#9a6334'); g.addColorStop(0.7, '#7a4a26'); g.addColorStop(1, '#3a2010');
        c.fillStyle = g; c.strokeStyle = '#24140a'; c.lineWidth = Math.max(1, W * 0.04);
        c.beginPath();
        c.moveTo(-bw, -hh); c.quadraticCurveTo(-hw * 1.18, 0, -bw, hh); c.lineTo(bw, hh); c.quadraticCurveTo(hw * 1.18, 0, bw, -hh); c.closePath();
        c.fill(); c.stroke();
        c.strokeStyle = 'rgba(30,16,8,0.55)'; c.lineWidth = Math.max(0.6, W * 0.02);
        c.beginPath(); for (const u of [-0.45, -0.15, 0.15, 0.45]) { c.moveTo(hw * u, -hh * 0.95); c.lineTo(hw * u * 1.1, hh * 0.95); } c.stroke();
        c.fillStyle = '#e3b04c';
        for (const yy of [-0.62, -0.2, 0.2, 0.62]) {
          const k = 1 + 0.15 * (1 - Math.abs(yy) * 1.4), w = bw * 1.04 * k;
          c.fillRect(-w, hh * yy - H * 0.028, w * 2, H * 0.056);
        }
        c.fillStyle = '#f4f6ff'; c.fillRect(-hw * 0.5, -H * 0.05, hw, H * 0.1);
        c.fillStyle = '#7a4a26'; c.beginPath(); c.ellipse(0, -hh, bw, W * 0.13, 0, 0, 6.283); c.fill(); c.strokeStyle = '#24140a'; c.stroke();
        c.strokeStyle = '#d9b27a'; c.lineWidth = Math.max(1.2, W * 0.05); c.lineCap = 'round';
        c.beginPath(); c.moveTo(0, -hh); c.quadraticCurveTo(hw * 0.15, -hh - H * 0.18, hw * 0.38, -hh - H * 0.16); c.stroke();
        kitSpark(c, hw * 0.38, -hh - H * 0.16, W * 0.45, tt, 4);
        c.restore();
      }

      function drawKitsu(c, P, x, y, z, size, yaw, o, alpha) {
        const t = o.t !== undefined ? o.t : performance.now() / 1000;
        const PI2 = Math.PI / 2, K = 0.88, O = [0, 0, 0], CO = KITC;
        const PS = kitPose(o, t);
        const run = o.moving ? 1 : 0, ph = t * 11, air = o.air ? 1 : 0;
        const bob = run ? Math.abs(Math.sin(ph)) * 0.05 : Math.sin(t * 2) * 0.012;
        const lean = PS.lean, twist = PS.twist + (run ? Math.sin(ph) * 0.12 : 0);
        const hp = PS.hp - lean * 0.6, hy = PS.hy - twist * 0.6;
        const R = (v, r, p) => {
          let a = v[0] - p[0], b = v[1] - p[1], d = v[2] - p[2], s = Math.sin(r[0]), k = Math.cos(r[0]), n;
          n = b * k - d * s; d = b * s + d * k; b = n;
          s = Math.sin(r[1]); k = Math.cos(r[1]);
          n = a * k + d * s; d = -a * s + d * k; a = n;
          s = Math.sin(r[2]); k = Math.cos(r[2]);
          n = a * k - b * s; b = a * s + b * k; a = n;
          return [a + p[0], b + p[1], d + p[2]];
        };
        const cr = 0.3 * PS.crouch, HIP = 0.72 - cr, HP = [0, 1.24 - cr, 0.02], BP = [0, 0.76 - cr, 0];
        const parts = [];
        const add = (b, piv, r, fl, col, bias) => parts.push({ b, piv, r, head: fl & 1, up: fl & 2, col, bias: bias || 0 });
        const lim = (piv, l, w0, d0, w1, d1, r, fl, col, bias) => add([piv[0], piv[1], piv[2] + l / 2, w0, d0, l, w1, d1], piv, r, fl, col, bias);
        const end = (piv, l, r) => R([piv[0], piv[1], piv[2] + l], r, piv);
        const box = (cx, cy, cz, w, h, l, col, fl, bias, tw, th) => add([cx, cy, cz, w, h, l, tw === undefined ? w : tw, th === undefined ? h : th], O, O, fl, col, bias);
        const rbox = (cx, cy, cz, w, h, l, rz, col, fl, bias) => add([cx, cy, cz, w, h, l, w, h], [cx, cy, cz], [0, 0, rz], fl, col, bias);
        const UP = 2, HD = 3;
        const hr3 = [hp, hy, 0], ur3 = [lean, twist, 0];
        const rot = P === proj ? view.rot : 0, crr = P === proj ? view.cr : 1, srr = P === proj ? view.sr : 0;
        const cs = Math.cos(yaw), sn = Math.sin(yaw), lunge = PS.lunge + (o.lunge || 0);
        const Wd = v => {
          const a = v[0] * size * K, b = (v[1] + bob + (PS.yOff || 0) + (o.yOff || 0)) * size * K, d = (v[2] + lunge) * size * K;
          return [x + a * cs + d * sn, y + b, z - a * sn + d * cs];
        };
        const place = (v, fl) => { let q = v; if (fl & 1) q = R(q, hr3, HP); if (fl & 2) q = R(q, ur3, BP); return Wd(q); };
        const pxs = P === proj ? view.s : (P(1, 0, 0)[0] - P(0, 0, 0)[0]), rs = size * K * pxs;
        const sprs = [];
        const sprite = (v, fl, bias, fn) => sprs.push({ w: place(v, fl), bias, fn });
        const nb = o.bombs !== undefined ? o.bombs : (o.orbs || 0);
        const glow = clamp(0.12 + Math.max(0, nb - 2) / 4 * 0.85 + (o.glow || 0) * 0.5, 0, 1);

        lim([0, HIP, 0], 0.1, 0.3, 0.21, 0.31, 0.22, [-PI2, 0, 0], 0, CO.short);
        lim([0, 0.8 - cr, 0], 0.36, 0.33, 0.22, 0.43, 0.26, [-PI2, 0, 0], UP, CO.navy);
        for (const fr of [0.22, 0.46, 0.7]) {
          const w0 = sLerp(0.33, 0.43, fr) + 0.008, d0 = sLerp(0.22, 0.26, fr) + 0.008, w1 = sLerp(0.33, 0.43, fr + 0.07) + 0.008, d1 = sLerp(0.22, 0.26, fr + 0.07) + 0.008;
          lim([0, 0.8 - cr + fr * 0.36, 0], 0.025, w0, d0, w1, d1, [-PI2, 0, 0], UP, CO.white, 0.012);
        }
        lim([0, 1.13 - cr, 0], 0.1, 0.15, 0.13, 0.15, 0.13, [-PI2, 0, 0], UP | 1, CO.skin);
        box(0, 0.82 - cr, 0, 0.35, 0.05, 0.236, CO.leather2, UP, 0.016);
        box(0, 0.82 - cr, 0.122, 0.07, 0.06, 0.03, CO.gold, UP, 0.03);
        box(0, 0.82 - cr, 0.14, 0.032, 0.032, 0.012, CO.dark, UP, 0.04);

        for (let i = 0; i < 8; i++) {
          const a = i * Math.PI / 4 + Math.PI / 8, sway = run ? Math.sin(ph + i) * 0.13 : Math.sin(t * 1.5 + i) * 0.02 + air * 0.5;
          const pv = [Math.sin(a) * 0.15, 0.81 - cr, Math.cos(a) * 0.105], rr = [PI2 - 0.42 - sway, a, 0], col = i % 2 ? CO.skirt : CO.skirt2;
          lim(pv, 0.2, 0.11, 0.025, 0.19, 0.03, rr, UP, col, 0);
          lim(end(pv, 0.17, rr), 0.035, 0.19, 0.032, 0.195, 0.034, rr, UP, CO.white, 0.012);
        }

        lim([0, 1.15 - cr, -0.12], 0.28, 0.43, 0.03, 0.46, 0.03, [PI2 + 0.08, 0, 0], UP, CO.navy2, 0.0);
        box(0, 0.93 - cr, -0.152, 0.47, 0.014, 0.04, CO.white, UP, 0.012);
        box(0, 0.965 - cr, -0.15, 0.46, 0.014, 0.04, CO.white, UP, 0.012);
        for (const sx of [-1, 1]) {
          lim([sx * 0.13, 1.14 - cr, 0.135], 0.17, 0.075, 0.016, 0.06, 0.016, [PI2, 0, -sx * 0.72], UP, CO.navy2, 0.02);
          lim([sx * 0.13, 1.14 - cr, 0.145], 0.17, 0.016, 0.014, 0.014, 0.014, [PI2, 0, -sx * 0.72], UP, CO.white, 0.026);
          const sw2 = Math.sin(t * 2.2 + sx) * 0.08 + run * 0.15;
          lim([sx * 0.025, 1.065 - cr, 0.152], 0.19, 0.06, 0.014, 0.036, 0.012, [PI2 - 0.1 + sw2, 0, sx * 0.14], UP, sx > 0 ? CO.scarf : CO.scarf2, 0.03);
        }
        box(0, 1.15 - cr, 0.0, 0.26, 0.05, 0.2, CO.scarf, UP, 0.012);
        box(0, 1.075 - cr, 0.15, 0.075, 0.07, 0.04, CO.scarf2, UP, 0.035);

        rbox(0.01, 1.0 - cr, 0.133, 0.42, 0.05, 0.03, 0.68, CO.leather, UP, 0.02);
        rbox(0.01, 1.0 - cr, -0.133, 0.42, 0.05, 0.03, 0.68, CO.leather, UP, 0.02);
        box(0.17, 1.13 - cr, 0.14, 0.05, 0.05, 0.02, CO.gold, UP, 0.03);
        box(0, 1.02 - cr, 0, 0.402, 0.02, 0.256, CO.rope, UP, 0.015);
        const slots = [], bomb = (px, py, pz, r) => slots.push([px, py, pz, r]);
        for (let i = 0; i < 4; i++) { const u = 0.18 + i * 0.22; slots.push([-0.15 + 0.32 * u, 0.87 + 0.26 * u - cr, 0.17, 0.062]); }
        slots.push([0.13, 0.79 - cr, 0.155, 0.056], [-0.13, 0.79 - cr, 0.155, 0.056]);
        slots.forEach((s, i) => {
          if (i < nb) {
            const sd = i * 1.7;
            sprite([s[0], s[1], s[2]], UP, 0.05, (q) => {
              kitBombSpr(c, q[0], q[1], s[3] * rs * 1.12, t, sd, 0);
            });
          } else if (i < 4) box(s[0], s[1], 0.146, 0.05, 0.034, 0.02, CO.leather2, UP, 0.03);
        });
        for (const sx of [-1, 1]) {
          lim([sx * 0.1, 1.12 - cr, -0.14], 0.12, 0.025, 0.025, 0.02, 0.02, [PI2 + 0.55, 0, 0], UP, CO.rope, 0);
          lim([sx * 0.1, 1.12 - cr, -0.15], 0.1, 0.02, 0.02, 0.02, 0.02, [PI2 + 0.1, 0, sx * 0.2], UP, CO.rope, 0);
          sprite([sx * 0.1, 0.9 - cr, -0.235], UP, -0.02, (q) => kitBombSpr(c, q[0], q[1], 0.115 * rs, t, 3 + sx, 0));
        }

        box(-0.255, 1.165 - cr, 0, 0.1, 0.03, 0.17, CO.gold, UP, 0.02);
        for (let i = 0; i < 3; i++) lim([-0.285, 1.15 - cr, -0.05 + i * 0.05], 0.06, 0.012, 0.012, 0.006, 0.006, [PI2, 0, -0.25], UP, CO.gold, 0.02);
        for (let i = 0; i < 4; i++) box(-0.085 - i * 0.012, 1.1 - cr - i * 0.045, 0.145, 0.022, 0.035, 0.02, CO.gold, UP, 0.04);
        box(-0.135, 0.92 - cr, 0.146, 0.04, 0.05, 0.02, CO.gold, UP, 0.04);

        add([0, 1.38 - cr, 0.03, 0.31, 0.27, 0.28, 0.29, 0.25], O, O, HD | UP, CO.skin);
        add([0, 1.39 - cr, -0.1, 0.335, 0.29, 0.1, 0.315, 0.27], O, O, HD | UP, CO.hair, 0.0);
        for (const sx of [-1, 1]) {
          box(sx * 0.163, 1.385 - cr, 0.0, 0.03, 0.22, 0.2, CO.hair, HD | UP, 0.0);
          box(sx * 0.18, 1.462 - cr, -0.04, 0.055, 0.055, 0.055, CO.tie, HD | UP, 0.01);
        }
        [[-0.105, 0.085, 0.052], [-0.035, 0.07, 0.074], [0.04, 0.08, 0.046], [0.112, 0.085, 0.066]].forEach(b =>
          box(b[0], 1.472 - cr - b[2] / 2, 0.176, b[1], b[2], 0.022, CO.hair, HD | UP, 0.03));
        const lidv = clamp(PS.lid, 0.2, 1), eh = 0.1 * (0.45 + 0.55 * lidv), ey = 1.372 - cr - (0.1 - eh) / 2;
        const flick = Math.sin(t * 31) > 0 ? CO.pupil : '#ffd27a';
        for (const sx of [-1, 1]) {
          box(sx * 0.082, ey, 0.172, 0.104, eh + 0.008, 0.012, CO.leather2, HD | UP, 0.05);
          box(sx * 0.082, ey, 0.176, 0.09, eh - 0.004, 0.012, CO.eye, HD | UP, 0.055);
          box(sx * 0.084, ey - 0.004, 0.18, 0.054, eh * 0.78, 0.01, CO.iris, HD | UP, 0.06);
          box(sx * 0.085, ey, 0.184, 0.03, eh * 0.55, 0.01, flick, HD | UP, 0.065);
          box(sx * 0.082 - 0.022, ey + eh * 0.24, 0.188, 0.02, 0.02, 0.01, '#ffffff', HD | UP, 0.07);
          box(sx * 0.082, ey + eh / 2 + 0.006, 0.186, 0.112, 0.016, 0.012, CO.leather2, HD | UP, 0.07);
          box(sx * 0.135, ey + eh / 2 + 0.014, 0.186, 0.026, 0.014, 0.012, CO.leather2, HD | UP, 0.07);
          rbox(sx * 0.085, 1.455 - cr - (sx > 0 ? PS.smirk * 0.008 : 0), 0.176, 0.09, 0.018, 0.012, sx * (0.28 + PS.smirk * 0.08), CO.brow, HD | UP, 0.06);
          box(sx * 0.105, 1.31 - cr, 0.171, 0.05, 0.025, 0.01, CO.blush, HD | UP, 0.02);

          rbox(sx * 0.05, 1.298 - cr + (sx > 0 ? 0.012 * PS.smirk : -0.004 * PS.smirk), 0.173, 0.034, 0.013, 0.012, sx * (0.55 + (sx > 0 ? PS.smirk * 0.3 : -PS.smirk * 0.25)), CO.lip, HD | UP, 0.045);
        }
        box(0, 1.29 - cr, 0.172, 0.09, 0.022, 0.012, CO.lip, HD | UP, 0.04);
        box(0.004, 1.297 - cr, 0.178, 0.07, 0.01, 0.01, CO.white, HD | UP, 0.05);
        box(0, 1.335 - cr, 0.176, 0.022, 0.02, 0.014, CO.skin2, HD | UP, 0.04);
        rbox(-0.112, 1.322 - cr, 0.172, 0.075, 0.011, 0.01, 0.65, CO.scar, HD | UP, 0.05);
        rbox(-0.112, 1.322 - cr, 0.172, 0.04, 0.011, 0.01, -0.7, CO.scar, HD | UP, 0.05);
        box(-0.14, 1.345 - cr, 0.172, 0.01, 0.01, 0.01, CO.dark, HD | UP, 0.055);
        box(-0.085, 1.3 - cr, 0.172, 0.01, 0.01, 0.01, CO.dark, HD | UP, 0.055);
        box(-0.125, 1.292 - cr, 0.172, 0.008, 0.008, 0.01, CO.dark, HD | UP, 0.055);

        const cy0 = 1.49 - cr, cpv = [0, cy0, 0.02], cR = [0, 0, 0.07];
        add([0, cy0, 0.02, 0.338, 0.055, 0.312, 0.338, 0.055], cpv, cR, HD | UP, CO.band, 0.02);
        lim([0, cy0 + 0.02, 0.02], 0.085, 0.325, 0.295, 0.27, 0.245, [-PI2, 0, 0.07], HD | UP, CO.white, 0.025);
        add([0, cy0 - 0.018, 0.2, 0.23, 0.02, 0.1, 0.2, 0.02], cpv, cR, HD | UP, CO.white, 0.03);
        add([0, cy0 - 0.03, 0.2, 0.22, 0.012, 0.095, 0.19, 0.012], cpv, cR, HD | UP, CO.band, 0.028);
        add([0, cy0 - 0.002, 0.18, 0.012, 0.05, 0.01, 0.012, 0.05], cpv, cR, HD | UP, CO.gold, 0.06);
        add([0, cy0 + 0.01, 0.18, 0.036, 0.011, 0.01, 0.036, 0.011], cpv, cR, HD | UP, CO.gold, 0.06);
        add([0, cy0 + 0.021, 0.18, 0.016, 0.012, 0.01, 0.016, 0.012], cpv, cR, HD | UP, CO.gold, 0.06);
        for (const s of [-1, 1]) add([s * 0.015, cy0 - 0.019, 0.18, 0.026, 0.01, 0.01, 0.026, 0.01], [s * 0.015, cy0 - 0.019, 0.18], [0, 0, -s * 0.6], HD | UP, CO.gold, 0.06);

        for (const sx of [-1, 1]) {
          const ps = run ? 0.55 : 0.06 + Math.sin(t * 1.7) * 0.04, wd = [0.085, 0.075, 0.06, 0.045, 0.02];
          let pp = [sx * 0.185, 1.45 - cr, -0.045];
          for (let i = 0; i < 4; i++) {
            const xp = PI2 + 0.3 + i * 0.1 + ps * (0.5 + i * 0.45) + Math.sin(t * 3.1 - i * 0.9 + sx) * (0.04 + run * 0.16) - air * 0.9;
            const rr = [xp, 0, sx * (0.5 - i * 0.12) + Math.sin(t * 2.3 + i) * 0.05 + run * sx * Math.sin(ph * 0.5 + i) * 0.12];
            lim(pp, 0.11, wd[i], wd[i] * 0.85, wd[i + 1], wd[i + 1] * 0.85, rr, HD | UP, i % 2 ? CO.hair2 : CO.hair, 0);
            pp = end(pp, 0.11, rr);
          }
        }

        const sh = [[-0.25, 1.12 - cr, 0], [0.25, 1.12 - cr, 0]], hands = {};
        for (const sx of [-1, 1]) {
          const A = sx > 0 ? PS.R : PS.L, s0 = sh[sx > 0 ? 1 : 0];
          const r1 = [PI2 + A[0], 0, sx * 0.12 + A[2]], r2 = [PI2 + A[0] + A[1], 0, sx * 0.12 + A[2]];
          lim(s0, 0.27, 0.13, 0.13, 0.115, 0.115, r1, UP, CO.navy);
          const el = end(s0, 0.27, r1);
          lim(el, 0.1, 0.115, 0.115, 0.11, 0.11, r2, UP, CO.navy);
          lim(end(el, 0.08, r2), 0.022, 0.118, 0.118, 0.118, 0.118, r2, UP, CO.white, 0.01);
          lim(el, 0.24, 0.1, 0.1, 0.085, 0.085, r2, UP, CO.skin, -0.01);
          const wr = end(el, 0.24, r2);
          lim(end(el, 0.17, r2), 0.07, 0.1, 0.1, 0.1, 0.1, r2, UP, CO.leather, 0.01);
          lim(end(el, 0.17, r2), 0.018, 0.108, 0.108, 0.108, 0.108, r2, UP, CO.gold, 0.02);
          lim(wr, 0.095, 0.085, 0.085, 0.07, 0.07, r2, UP, CO.skin);
          const hnd = end(wr, 0.09, r2), up = R([wr[0], wr[1], wr[2] + 1], r2, wr);
          hands[sx > 0 ? 'R' : 'L'] = { p: hnd, d: [up[0] - wr[0], up[1] - wr[1], up[2] - wr[2]] };
        }

        let footPos = null;
        for (const sx of [-1, 1]) {
          const phs = ph + (sx > 0 ? 0 : Math.PI), hip = [sx * 0.085, HIP, 0];
          let th = run ? Math.sin(phs) * 0.75 : Math.sin(t * 1.1 + sx) * 0.02, shn = run ? 0.15 + Math.max(0, -Math.sin(phs + 0.6)) * 1.1 : 0.1;
          if (PS.crouch) { th = (sx > 0 ? -1.25 : -1.0) * PS.crouch; shn = 1.8 * PS.crouch; }
          if (PS.legs) { th = PS.legs[sx > 0 ? 0 : 1][0]; shn = PS.legs[sx > 0 ? 0 : 1][1]; }
          if (air && !PS.legs && !PS.crouch) { th = sx > 0 ? -0.7 : 0.3; shn = 1.1; }
          const r1 = [PI2 + th, 0, 0], r2 = [PI2 + th + shn, 0, 0];
          lim(hip, 0.15, 0.165, 0.165, 0.15, 0.15, r1, 0, CO.short);
          lim(end(hip, 0.14, r1), 0.2, 0.13, 0.13, 0.115, 0.115, r1, 0, CO.skin);
          const kn = end(hip, 0.34, r1);
          lim(kn, 0.3, 0.14, 0.14, 0.11, 0.11, r2, 0, CO.boot);
          lim(kn, 0.045, 0.158, 0.158, 0.158, 0.158, r2, 0, CO.boot2, 0.015);
          lim(end(kn, 0.07, r2), 0.022, 0.15, 0.15, 0.15, 0.15, r2, 0, CO.gold, 0.02);
          add([0, 0.08, 0.08, 0.05, 0.026, 0.05, 0.05, 0.026], kn, r2, 0, CO.gold, 0.035);
          lim(end(kn, 0.25, r2), 0.022, 0.12, 0.12, 0.12, 0.12, r2, 0, CO.gold, 0.02);
          const an = end(kn, 0.32, r2);
          lim(an, 0.22, 0.115, 0.07, 0.1, 0.05, O, 0, CO.boot);
          lim(end(an, 0.14, O), 0.07, 0.1, 0.055, 0.09, 0.045, O, 0, CO.leather2, 0.01);
          if (sx > 0) footPos = an;
        }

        const anchor = (p0, sw, hl, cl) => {
          let q = p0;
          if (hl > 0) {
            lim(end(q, -0.06, sw), hl + 0.06, 0.045, 0.045, 0.045, 0.045, sw, UP, CO.leather2, 0.02);
            lim(end(q, -0.07, sw), 0.035, 0.068, 0.068, 0.068, 0.068, sw, UP, CO.gold, 0.03);
            q = end(q, hl, sw);
          }
          const nl = Math.round(cl / 0.065);
          for (let i = 0; i < nl; i++) {
            const a = i % 2 ? [0.05, 0.022] : [0.022, 0.05];
            lim(q, 0.07, a[0], a[1], a[0], a[1], sw, UP, CO.steel2, 0.02);
            q = end(q, 0.065, sw);
          }
          lim(q, 0.045, 0.07, 0.03, 0.07, 0.03, sw, UP, CO.gold, 0.03);
          const q1 = end(q, 0.045, sw);
          lim(q1, 0.04, 0.32, 0.04, 0.32, 0.04, sw, UP, CO.dark, 0.02);
          lim(q1, 0.34, 0.055, 0.045, 0.075, 0.06, sw, UP, CO.steel, 0.025);
          const q2 = end(q1, 0.33, sw);
          for (const s of [-1, 1]) {
            const ra = [sw[0] + s * 1.95, sw[1], sw[2]];
            lim(q2, 0.17, 0.065, 0.05, 0.05, 0.04, ra, UP, CO.steel, 0.025);
            lim(end(q2, 0.15, ra), 0.075, 0.075, 0.045, 0.02, 0.02, ra, UP, CO.gold, 0.03);
          }
        };
        if (PS.mode === 'anchor') anchor(hands.R.p, PS.sw, 0.26, 0.5 * PS.chain);
        else if (PS.mode === 'hip') {
          const hs = run ? Math.sin(ph) * 0.5 : Math.sin(t * 2) * 0.05;
          anchor([-0.2, 0.82 - cr, 0.02], [PI2 + 0.1 + hs, 0, -0.3 + (air ? 0.8 : 0)], 0, 0.14);
        }
        if (PS.mode === 'anchor') {
          for (let i = 0; i < 3; i++) box(-0.2, 0.78 - cr - i * 0.05, 0.02, i % 2 ? 0.05 : 0.022, 0.05, i % 2 ? 0.022 : 0.05, CO.steel2, UP, 0.02);
        }

        const bH = hands[PS.bombHand];
        if (PS.bomb) sprite([bH.p[0] + bH.d[0] * 0.06, bH.p[1] + bH.d[1] * 0.06, bH.p[2] + bH.d[2] * 0.06], UP, 0.06, q => kitBombSpr(c, q[0], q[1], 0.1 * rs, t, 7, 'rgba(255,130,50,0.35)'));
        if (PS.toss) {
          const th = 0.1 + 0.13 * Math.abs(Math.sin(t * 2.4)), hL = hands.L.p;
          sprite([hL[0], hL[1] + th, hL[2] + 0.04], UP, 0.06, q => kitBombSpr(c, q[0], q[1], 0.085 * rs, t, 9, 0));
        }
        if (PS.keg) {
          const a = hands.R.p, b = hands.L.p, dd = hands.R.d, kc = [(a[0] + b[0]) / 2 + dd[0] * 0.17, (a[1] + b[1]) / 2 + dd[1] * 0.17, (a[2] + b[2]) / 2 + dd[2] * 0.17];
          sprite(kc, UP, 0.07, q => kitKegSpr(c, q[0], q[1], 0.34 * rs, 0.4 * rs, t, PS.kegTilt));
        }
        if (PS.foot && footPos) {
          const rb = 0.15, bc = [footPos[0], footPos[1] - 0.04 - rb, footPos[2] + 0.06];
          sprite(bc, 0, -0.03, q => kitBombSpr(c, q[0], q[1], rb * rs * 1.08, t, 11, 'rgba(255,120,40,0.3)'));
        }
        if (PS.ground) {
          const hR = hands.R.p;
          sprite([hR[0], hR[1] - 0.02, hR[2] + 0.05], UP, 0.06, q => { kitBombSpr(c, q[0], q[1], 0.07 * rs, t, 13, 'rgba(255,130,50,0.4)'); });
        }

        if (glow > 0.05) for (const sx of [-1, 1]) sprite([sx * 0.082, ey, 0.19], HD | UP, 0.09, q => {
          c.save(); c.globalCompositeOperation = 'lighter';
          const R2 = 0.11 * rs * (0.8 + glow * 0.9), gl = c.createRadialGradient(q[0], q[1], 0, q[0], q[1], R2);
          gl.addColorStop(0, 'rgba(255,200,90,' + (0.25 + 0.55 * glow) + ')'); gl.addColorStop(1, 'rgba(255,110,30,0)');
          c.fillStyle = gl; c.fillRect(q[0] - R2, q[1] - R2, R2 * 2, R2 * 2); c.restore();
        });

        const FI = [[0, 1, 2, 3], [7, 6, 5, 4], [0, 1, 5, 4], [1, 2, 6, 5], [2, 3, 7, 6], [3, 0, 4, 7]];
        const ring4 = (a, b, d) => [[-a, -b, d], [a, -b, d], [a, b, d], [-a, b, d]];
        const faces = [];
        for (const p of parts) {
          const [cx, cy, cz, w, h, l, tw2, th2] = p.b;
          const V = [...ring4(w / 2, h / 2, -l / 2), ...ring4(tw2 / 2, th2 / 2, l / 2)].map(v => {
            let q = R([v[0] + cx, v[1] + cy, v[2] + cz], p.r, p.piv);
            if (p.head) q = R(q, hr3, HP);
            if (p.up) q = R(q, ur3, BP);
            return Wd(q);
          });
          const mid = [0, 1, 2].map(k => V.reduce((acc, q) => acc + q[k], 0) / 8);
          for (const f of FI) {
            const [a, b, , d] = f.map(i => V[i]);
            let n = [
              (b[1] - a[1]) * (d[2] - a[2]) - (b[2] - a[2]) * (d[1] - a[1]),
              (b[2] - a[2]) * (d[0] - a[0]) - (b[0] - a[0]) * (d[2] - a[2]),
              (b[0] - a[0]) * (d[1] - a[1]) - (b[1] - a[1]) * (d[0] - a[0])
            ];
            const g = [0, 1, 2].map(k => f.reduce((acc, i) => acc + V[i][k], 0) / 4);
            if (n[0] * (g[0] - mid[0]) + n[1] * (g[1] - mid[1]) + n[2] * (g[2] - mid[2]) < 0) n = n.map(u => -u);
            const m = Math.hypot(n[0], n[1], n[2]) || 1;
            n = n.map(u => u / m);
            const nx = n[0] * crr + n[2] * srr, nz = -n[0] * srr + n[2] * crr;
            if (n[1] * SP + nz * CP <= 0.001) continue;
            const gz = -(g[0] - view.x) * srr + (g[2] - view.z) * crr;
            faces.push({ pts: f.map(i => V[i]), d: g[1] * SP + (P === proj ? gz : g[2]) * CP + p.bias * size,
              lit: 0.42 + 0.78 * Math.max(0, nx * LIGHT[0] + n[1] * LIGHT[1] + nz * LIGHT[2]), col: p.col });
          }
        }
        for (const s of sprs) {
          const gz = -(s.w[0] - view.x) * srr + (s.w[2] - view.z) * crr;
          faces.push({ spr: s, d: s.w[1] * SP + (P === proj ? gz : s.w[2]) * CP + s.bias * size });
        }
        faces.sort((p, q) => p.d - q.d);
        c.save();
        c.globalAlpha *= alpha;
        c.lineJoin = 'round';
        c.lineWidth = 0.9;
        for (const f of faces) {
          if (f.spr) { c.save(); f.spr.fn(P(f.spr.w[0], f.spr.w[1], f.spr.w[2])); c.restore(); continue; }
          const col = shade(f.col, f.lit, o.white || 0);
          poly(c, f.pts.map(q => P(q[0], q[1], q[2])));
          c.fillStyle = col; c.fill();
          c.strokeStyle = col; c.stroke();
        }
        c.restore();
      }

      // cinem\u00e1ticas do silver
      const camSet = (x, z, y, k, oy, rot) => {
        view.x = x; view.z = z; view.y = y; view.s = S * k; view.oy = oy; view.rot = rot; view.cr = Math.cos(rot); view.sr = Math.sin(rot);
      };
      const bodyDepth = b => (b.x === undefined || !view.rot) ? b.z : -(b.x - view.x) * view.sr + (b.z - view.z) * view.cr;

      function silverCine(id) {
        const t = getPrimaryTarget(), enh = silverEnhanced();
        const dx = t.x - player.x, dz = t.z - player.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
        const dist = id === 'fin' ? 4.2 : id === 's2' ? 3.0 : 2.7;
        const sx = clamp(t.x - ux * dist, -7.6, 7.6), sz = clamp(t.z - uz * dist, -6.7, 6.7);
        const yaw0 = Math.atan2(t.x - sx, t.z - sz);
        const c = {
          kind: 'sil', id, t: 0, dur: id === 's1' ? 5.6 : id === 's2' ? 6.1 : 4.8, sum: 0, enh,
          S: { x: sx, y: 0, z: sz, yaw: yaw0, pose: { k: 'ready', p: 1 }, morph: 0, hide: false },
          tx: t.x, tz: t.z, ux, uz, ev: [], ei: 0, sw: [], cracks: null, crackP: 0, glow: 0, spear: null, strike: null, gh: 0
        };
        const E = (tm, fn) => c.ev.push([tm, fn]);
        const H = (m, big, tg) => { c.sum += hit('sil', m, buffSnapshot(), !!big, { silentHit: true }, tg || t); };
        const Hall = (m, big, r) => hitTargetsInRadius(t.x, t.z, r || 3.2, e => { c.sum += hit('sil', m, buffSnapshot(), !!big, { silentHit: true }, e); });
        ghost('sil');
        player.dash = player.jump = null;
        player.x = sx; player.z = sz; player.y = 0; player.yaw = yaw0;

        if (id === 's1') {
          const N = 15;
          for (let i = 0; i < N; i++) {
            const a = i * 2.39996, r = 0.15 + Math.sqrt(i / N) * 1.9;
            const ha = i / N * Math.PI * 2;
            c.sw.push({ ox: Math.cos(a) * r, oz: Math.sin(a) * r, hx: Math.cos(ha) * 3.1, hz: Math.sin(ha) * 3.1, hy: 7 + (i % 3) * 0.35, T: 1.6 + i * 0.12, f: 0.3, sc: 1, landed: false, spawn: 0.75 + i * 0.04 });
          }
          c.sw.push({ ox: 0, oz: 0, hx: 0, hz: 0, hy: 8.2, T: 3.45, f: 0.5, sc: 3.1, landed: false, spawn: 1.2, giant: true });
          E(0.05, () => sfx.whoosh());
          E(0.5, () => {
            applyEffect('rupt', 'dummy');
            ring(c.S.x, c.S.z, '#cfd8ff', 3, 0.5, 6); sfx.reawake(); flash = Math.max(flash, 0.3);
            callout('CHUVA DE LÂMINAS', c.S.x, 2.3, c.S.z, '#e8eefc');
          });
          c.sw.forEach((s, i) => E(s.T + s.f, () => {
            s.landed = true; s.lt = c.t;
            if (s.giant) {
              Hall(SIL.m.s1x.fin, true, 3.6);
              [3, 5, 7].forEach((r, k) => ring(t.x, t.z, k % 2 ? '#ff5a47' : '#ffffff', r, 0.5 + k * 0.1, 10 - k * 2));
              burst(t.x, 1, t.z, '#e8eefc', 50, 10); burst(t.x, 1, t.z, '#ff5a47', 30, 9);
              shake = 1.6; flash = 1; sfx.stab(); sfx.shatter(); sfx.rumble();
              slashLine('#ffffff', 11, 14, 0.8); slashLine('#ff5a47', 9, 9, -0.8);
              c.crackP = 0.01; c.cracks = silCracks(t.x, t.z, 12, 3.8);
            } else {
              H(SIL.m.s1x.rain, false);
              ring(t.x + s.ox, t.z + s.oz, i % 2 ? '#ff5a47' : '#e8eefc', 1.5, 0.3, 4);
              burst(t.x + s.ox, 1, t.z + s.oz, '#e8eefc', 5, 5);
              shake = Math.max(shake, 0.35); sfx.drop(i); if (i % 3 === 0) sfx.blade(false);
            }
          }));
          E(3.4, () => sfx.rumble());
        } else if (id === 's2') {
          const a0 = Math.atan2(sz - t.z, sx - t.x), dir = Math.random() < 0.5 ? 1 : -1, TURN = Math.PI * 2.7;
          c.a0 = a0; c.dir = dir; c.TURN = TURN; c.aEnd = a0 + dir * TURN;
          c.bx = t.x + Math.cos(c.aEnd) * 3.0; c.bz = t.z + Math.sin(c.aEnd) * 3.0;
          E(0.05, () => sfx.whoosh());
          E(0.45, () => { sfx.reawake(); ring(c.S.x, c.S.z, '#cfd8ff', 2.6, 0.45, 6); callout('DANÇA DA LÂMINA', c.S.x, 2.3, c.S.z, '#e8eefc'); });
          [1.15, 1.7, 2.25, 2.78].forEach((tm, i) => E(tm, () => {
            c.strike = { t0: c.t, k: ['slashA', 'slashB', 'slashC', 'stab'][i] };
            H(SIL.m.s2x.slash, i === 3);
            slashLine(i % 2 ? '#ff5a47' : '#ffffff', 7, 8, -0.8 + i * 0.55);
            slashLine('#e8eefc', 6, 5, 0.9 - i * 0.5);
            ring(t.x, t.z, i % 2 ? '#ff5a47' : '#e8eefc', 3.2, 0.4, 7);
            burst(t.x, 1, t.z, '#e8eefc', 10, 6);
            shake = Math.max(shake, 0.7); sfx.blade(true);
          }));
          E(3.2, () => { c.cut = true; c.S.x = c.bx; c.S.z = c.bz; c.S.y = 0; c.S.yaw = Math.atan2(t.x - c.bx, t.z - c.bz); sfx.whoosh(); });

          for (let i = 0; i < 9; i++) {
            const ph = i * 0.7 + 0.3, el = 0.15 + (i % 4) * 0.22, T = 3.5 + i * 0.14;
            const sw = { ph, el, T, f: 0.12, landed: false, jx: rnd(-0.25, 0.25), jz: rnd(-0.25, 0.25) };
            c.sw.push(sw);
            E(T + sw.f, () => {
              sw.landed = true;
              H(SIL.m.s2x.pierce, false);
              ring(t.x, t.z, i % 2 ? '#ff5a47' : '#e8eefc', 2 + (i % 3) * 0.4, 0.3, 5);
              burst(t.x, 1, t.z, '#e8eefc', 8, 6);
              shake = Math.max(shake, 0.5); t.shake = Math.max(t.shake || 0, 0.6); sfx.stab();
            });
          }
          E(4.85, () => { sfx.whoosh(); });
          E(5.3, () => {
            c.shattered = true;
            Hall(SIL.m.s2x.fin, true, 3.6);
            burst(t.x, 1, t.z, '#e8eefc', 70, 11); burst(t.x, 1.2, t.z, '#ff5a47', 40, 9);
            [3, 5, 7].forEach((r, k) => ring(t.x, t.z, k % 2 ? '#ff5a47' : '#ffffff', r, 0.5 + k * 0.1, 10 - k * 2));
            shake = 1.7; flash = 1; sfx.shatter(); sfx.cap();
            slashLine('#ffffff', 12, 16, 0.6); slashLine('#ff5a47', 10, 10, -0.7);
          });
        } else {
          const k = enh ? SIL.m.tickEnh : 1;
          c.beta = Math.atan2(t.z - sz, t.x - sx);
          E(0.35, () => { sfx.reawake(); ring(c.S.x, c.S.z, '#ff5a47', 2.8, 0.5, 6); callout('LANÇA DO REAWAKE', c.S.x, 2.4, c.S.z, '#ff5a47'); });
          E(2.1, () => {
            c.S.hide = true; c.spear = { fly: true, t0: c.t };
            sfx.whoosh();
          });
          E(2.3, () => {
            c.spear.fly = false; c.spear.hit = c.t;
            c.cracks = silCracks(t.x, t.z, 11, 4.2); c.crackP = 0.01;
            [3, 5].forEach((r, i) => ring(t.x, t.z, i ? '#ff5a47' : '#ffffff', r, 0.5, 9));
            burst(t.x, 1, t.z, '#cfe8ff', 40, 10);
            shake = 1.5; flash = 0.9; sfx.stab(); sfx.rumble();
          });
          for (let i = 0; i < 9; i++) E(2.5 + i * 0.2, () => {
            const last = i === 8;
            Hall(SIL.m.tick * k, last, 3.4);
            c.glow = 1;
            ring(t.x, t.z, i % 2 ? '#ff5a47' : '#e8eefc', 2.2 + i * 0.35, 0.45, 5 + (i % 3));
            burst(t.x, 0.8, t.z, i % 2 ? '#ff5a47' : '#cfe8ff', 10, 7);
            shake = Math.max(shake, last ? 1.8 : 0.7); t.shake = Math.max(t.shake || 0, 0.5);
            sfx.rumble(); if (i % 2) sfx.blade(true);
            if (last) {
              flash = 1; sfx.shatter(); sfx.cap(); c.spear = null; c.shattered = true;
              burst(t.x, 1.3, t.z, '#ffffff', 70, 12); burst(t.x, 1, t.z, '#ff5a47', 40, 10);
              [3, 5, 7, 9].forEach((r, j) => ring(t.x, t.z, j % 2 ? '#ff5a47' : '#ffffff', r, 0.55 + j * 0.1, 11 - j * 2));
              slashLine('#ffffff', 13, 16, 0.7); slashLine('#ff5a47', 11, 10, -0.7);
            }
          });
        }
        c.title = id === 's1' ? 'Chuva de Lâminas, dano total' : id === 's2' ? 'Dança da Lâmina, dano total' : 'Lança do Reawake, dano total';
        cine = c;
        hideHint();
        st.silFin = false;
      }

      function silCracks(x, z, n, len) {
        const out = [];
        for (let i = 0; i < n; i++) {
          const a0 = i / n * Math.PI * 2 + rnd(-0.2, 0.2), L = len * rnd(0.6, 1.1), pts = [[x, z]];
          let a = a0, r = 0;
          while (r < L) { r += rnd(0.35, 0.6); a += rnd(-0.28, 0.28); pts.push([x + Math.cos(a) * r, z + Math.sin(a) * r]); }
          out.push(pts);
          if (i % 2 === 0) {
            const k = Math.min(pts.length - 1, 2), b = [pts[k]]; let ab = a0 + (i % 4 ? 0.7 : -0.7), rb = 0;
            while (rb < L * 0.45) { rb += rnd(0.3, 0.5); ab += rnd(-0.3, 0.3); b.push([pts[k][0] + Math.cos(ab) * rb, pts[k][1] + Math.sin(ab) * rb]); }
            out.push(b);
          }
        }
        return out;
      }

      function silverCineStep(dt) {
        const c = cine, T = c.t, S0 = c.S, t = getPrimaryTarget();
        while (c.ei < c.ev.length && c.ev[c.ei][0] <= T) { const fn = c.ev[c.ei][1]; c.ei++; fn(); }
        c.glow = Math.max(0, c.glow - dt * 3.2);
        if (c.crackP > 0 && c.crackP < 1) c.crackP = Math.min(1, c.crackP + dt * 2.2);
        for (const e of enemies) { e.shake = Math.max(0, (e.shake || 0) - dt * 2.5); e.flash = Math.max(0, (e.flash || 0) - dt * 4); }

        if (c.id === 's1') {
          if (T < 0.45) S0.pose = { k: 'ready', p: 1 };
          else if (T < 1.55) S0.pose = { k: 'raise', p: (T - 0.45) / 0.7 };
          else if (T < 3.45) { const ph = (T - 1.55) / 0.28; S0.pose = { k: ['slashA', 'slashB'][Math.floor(ph) % 2], p: ph % 1 }; }
          else if (T < 4.05) S0.pose = { k: 'raise', p: 1 };
          else S0.pose = { k: 'show', p: 1 };
        } else if (c.id === 's2') {
          if (!c.cut) {
            const u = clamp((T - 0.7) / 2.5, 0, 1), a = c.a0 + c.dir * c.TURN * sEase(u), R = 3.0 - 0.8 * Math.sin(u * Math.PI);
            c.a = a;
            if (T < 0.7) { S0.pose = { k: 'throw', p: clamp(T / 0.4, 0, 1) }; S0.y = T > 0.35 ? 0.62 * sEase((T - 0.35) / 0.35) : 0; }
            else {
              S0.x = t.x + Math.cos(a) * R; S0.z = t.z + Math.sin(a) * R; S0.y = 0.62 + Math.sin(T * 6) * 0.03;
              const fx = -Math.sin(a) * c.dir, fz = Math.cos(a) * c.dir;
              c.tang = [fx, fz];
              S0.yaw = Math.atan2(fx, fz);
              S0.pose = { k: 'surf', p: 1 };
              if (c.strike && T - c.strike.t0 < 0.26) { S0.pose = { k: c.strike.k, p: (T - c.strike.t0) / 0.26 }; S0.yaw = Math.atan2(t.x - S0.x, t.z - S0.z); }
              if (u > 0 && u < 1 && (c.gh -= dt) <= 0) { c.gh = 0.05; ghosts.push({ x: S0.x, z: S0.z, yaw: S0.yaw, id: 'sil', t: 0 }); }
            }
            if (T < 0.7) c.tang = [-Math.sin(c.a0) * c.dir, Math.cos(c.a0) * c.dir];
            S0.hide = false;
          } else {
            S0.hide = false; S0.y = 0;
            S0.pose = T < 4.75 ? { k: 'ready', p: 1 } : { k: 'sheath', p: clamp((T - 4.75) / 0.55, 0, 1) };
          }
        } else {
          const mph = clamp((T - 0.45) / 0.8, 0, 1);
          S0.morph = sEase(mph);
          if (T < 0.4) S0.pose = { k: 'ready', p: 1 };
          else if (T < 1.3) S0.pose = { k: 'ready', p: 1 };
          else if (T < 2.0) S0.pose = { k: 'throwWind', p: sEase((T - 1.3) / 0.7) };
          else if (T < 3.3) S0.pose = { k: 'throw', p: sEase(clamp((T - 2.0) / 0.2, 0, 1)) };
          else S0.pose = { k: 'show', p: 1 };
          if (T > 0.45 && T < 1.4 && Math.random() < dt * 40) parts.push({ x: S0.x + c.ux * 0.7 + rnd(-0.3, 0.3), y: rnd(0.8, 2.0), z: S0.z + c.uz * 0.7 + rnd(-0.3, 0.3), vx: rnd(-1, 1), vy: rnd(0.5, 2), vz: rnd(-1, 1), g: 4, t: 0, life: 0.35, color: Math.random() < 0.5 ? '#cfe8ff' : '#ff5a47', s: rnd(0.06, 0.12) });
        }

        if (c.t >= c.dur) {
          player.x = S0.x; player.z = S0.z; player.y = 0; player.yaw = Math.atan2(c.tx - S0.x, c.tz - S0.z);
          cine = null;
          banner = { title: c.title, value: c.sum, t: 0 };
          st.lock = st.busy = time + 0.2; st.combo = 0;
          st.energy.sil = Math.min(100, st.energy.sil + 6);
          view.rot = 0; view.cr = 1; view.sr = 0;
        }
      }

      function silverCam() {
        const c = cine, T = c.t, S0 = c.S, tx = c.tx, tz = c.tz;
        const mx = (S0.x + tx) / 2, mz = (S0.z + tz) / 2;
        if (c.id === 's1') {
          if (T < 0.5) camSet(S0.x + c.ux * 0.8, S0.z + c.uz * 0.8, 0.9, 1.5, 0.55, 0);
          else if (T < 1.7) { const u = sEase((T - 0.5) / 1.2); camSet(lerp(S0.x, tx, 0.5 * u + 0.3 * (1 - u)), lerp(S0.z, tz, 0.5 * u + 0.3 * (1 - u)), lerp(0.9, 4.2, u), lerp(1.5, 0.62, u), lerp(0.55, 0.68, u), 0); }
          else if (T < 3.5) { const u = (T - 1.7) / 1.8; camSet(lerp(mx, tx, 0.5), lerp(mz, tz, 0.5), lerp(4.2, 3.2, u), lerp(0.62, 0.78, u), 0.66, 0); }
          else if (T < 4.05) { const u = sEase((T - 3.5) / 0.55); camSet(lerp(mx, tx, 0.6), lerp(mz, tz, 0.6), lerp(3.2, 1.2, u), lerp(0.78, 1.35, u), lerp(0.66, 0.55, u), 0); }
          else { const u = clamp((T - 4.05) / 1.5, 0, 1), rot0 = 0.55 - S0.yaw - u * 0.2; camSet(S0.x, S0.z, 1.65, 3.3 + u * 0.35, 0.58, rot0); }
        } else if (c.id === 's2') {
          if (!c.cut) {
            if (T < 0.7) camSet(S0.x, S0.z, 0.8, 1.3 + 0.2 * T, 0.55, 0);
            else { const a = c.a || c.a0; camSet(lerp(tx, S0.x, 0.15), lerp(tz, S0.z, 0.15), 1.0, 1.25, 0.58, (a - c.a0) * c.dir * 0.55 * c.dir); }
          } else {
            const rotB = c.aEnd - Math.PI / 2, u = clamp((T - 3.2) / 2.8, 0, 1);
            camSet(lerp(tx, S0.x, 0.3), lerp(tz, S0.z, 0.3), 1.25, 1.55 + 0.25 * u, 0.7, rotB);
          }
        } else {
          const u = clamp(T / 2.0, 0, 1);
          camSet(lerp(mx, tx, 0.1 + 0.25 * (T > 2.3 ? 1 : 0)), lerp(mz, tz, 0.1 + 0.25 * (T > 2.3 ? 1 : 0)), 1.0, 1.15 + 0.2 * sEase(u), 0.55, c.beta);
        }
      }

      function drawBlade(bx, by, bz, dx, dy, dz, len, wid, o) {
        o = o || {};
        const ln = Math.hypot(dx, dy, dz) || 1; dx /= ln; dy /= ln; dz /= ln;
        const a = proj(bx, by, bz), b = proj(bx + dx * len, by + dy * len, bz + dz * len);
        const sx = b[0] - a[0], sy = b[1] - a[1], sl = Math.hypot(sx, sy) || 1, ex = sx / sl, ey = sy / sl, px = -ey, py = ex, w = wid * view.s;
        const c = ctx;
        c.save();
        c.globalAlpha *= o.alpha === undefined ? 1 : o.alpha;
        c.lineCap = 'round'; c.lineJoin = 'round';
        if (o.glow) {
          c.globalCompositeOperation = 'lighter';
          c.strokeStyle = o.glow; c.globalAlpha *= 0.28; c.lineWidth = w * 3.4;
          c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.stroke();
          c.globalAlpha /= 0.28; c.globalCompositeOperation = 'source-over';
        }
        if (o.kind === 'spear') {
          const hx = a[0] + sx * 0.76, hy = a[1] + sy * 0.76;
          c.strokeStyle = '#242650'; c.lineWidth = Math.max(2, w * 0.55);
          c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(hx, hy); c.stroke();
          c.strokeStyle = '#e3b04c'; c.lineWidth = Math.max(3, w * 0.7);
          for (const f of [0.08, 0.3, 0.55, 0.74]) { c.beginPath(); c.moveTo(a[0] + sx * f, a[1] + sy * f); c.lineTo(a[0] + sx * (f + 0.03), a[1] + sy * (f + 0.03)); c.stroke(); }
          c.beginPath();
          c.moveTo(hx + px * w * 0.95, hy + py * w * 0.95); c.lineTo(b[0], b[1]); c.lineTo(hx - px * w * 0.95, hy - py * w * 0.95);
          c.lineTo(hx - ex * w * 0.5, hy - ey * w * 0.5); c.closePath();
          c.fillStyle = '#eaf4ff'; c.fill(); c.strokeStyle = '#8fd0ff'; c.lineWidth = 1.2; c.stroke();
          c.strokeStyle = '#ff5a47'; c.lineWidth = Math.max(1.5, w * 0.25);
          c.beginPath(); c.moveTo(hx, hy); c.lineTo(b[0] - ex * 3, b[1] - ey * 3); c.stroke();
        } else {
          const hl = Math.min(sl * 0.2, 0.34 * view.s);
          c.strokeStyle = '#15151f'; c.lineWidth = Math.max(2, w * 0.7);
          c.beginPath(); c.moveTo(a[0] - ex * hl, a[1] - ey * hl); c.lineTo(a[0], a[1]); c.stroke();
          c.strokeStyle = '#e3b04c'; c.lineWidth = Math.max(2, w * 0.38);
          c.beginPath(); c.moveTo(a[0] - px * w * 1.2, a[1] - py * w * 1.2); c.lineTo(a[0] + px * w * 1.2, a[1] + py * w * 1.2); c.stroke();
          const g = c.createLinearGradient(a[0] + px * w, a[1] + py * w, a[0] - px * w, a[1] - py * w);
          g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, '#e6ecff'); g.addColorStop(1, '#8fa4d8');
          c.beginPath();
          c.moveTo(a[0] + px * w * 0.55, a[1] + py * w * 0.55); c.lineTo(b[0], b[1]); c.lineTo(a[0] - px * w * 0.55, a[1] - py * w * 0.55); c.closePath();
          c.fillStyle = g; c.fill(); c.strokeStyle = 'rgba(40,55,100,0.8)'; c.lineWidth = 1; c.stroke();
          c.strokeStyle = 'rgba(110,135,205,0.9)'; c.lineWidth = Math.max(1, w * 0.12);
          c.beginPath(); c.moveTo(a[0] + ex * 6, a[1] + ey * 6); c.lineTo(b[0] - ex * 4, b[1] - ey * 4); c.stroke();
        }
        c.restore();
      }

      function drawSigil(cx, cy, cz, R, ang, alpha, col) {
        const c = ctx, ring3 = (r, a0, a1, n) => { c.beginPath(); for (let i = 0; i <= n; i++) { const a = a0 + (a1 - a0) * i / n, q = proj(cx + Math.cos(a) * r, cy, cz + Math.sin(a) * r); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } };
        c.save(); c.globalAlpha *= alpha; c.lineCap = 'round'; c.strokeStyle = col;
        const ce = proj(cx, cy, cz), gr = c.createRadialGradient(ce[0], ce[1], 0, ce[0], ce[1], R * view.s);
        gr.addColorStop(0, 'rgba(255,255,255,0.35)'); gr.addColorStop(0.6, 'rgba(160,185,255,0.14)'); gr.addColorStop(1, 'rgba(160,185,255,0)');
        c.save(); c.translate(ce[0], ce[1]); c.scale(1, SP); c.translate(-ce[0], -ce[1]); c.fillStyle = gr; c.beginPath(); c.arc(ce[0], ce[1], R * view.s, 0, 6.283); c.fill(); c.restore();
        c.lineWidth = 3; ring3(R, 0, 6.283, 56); c.stroke();
        c.lineWidth = 1.6; ring3(R * 0.82, 0, 6.283, 56); c.stroke();
        c.lineWidth = 2; ring3(R * 0.38, 0, 6.283, 40); c.stroke();
        c.lineWidth = 1.6;
        for (let i = 0; i < 28; i++) { const a = ang + i / 28 * 6.283, q0 = proj(cx + Math.cos(a) * R * 0.84, cy, cz + Math.sin(a) * R * 0.84), q1 = proj(cx + Math.cos(a) * R * (i % 2 ? 0.93 : 0.97), cy, cz + Math.sin(a) * R * (i % 2 ? 0.93 : 0.97)); c.beginPath(); c.moveTo(q0[0], q0[1]); c.lineTo(q1[0], q1[1]); c.stroke(); }
        c.lineWidth = 2;
        for (let k = 0; k < 2; k++) { c.beginPath(); for (let i = 0; i <= 3; i++) { const a = -ang * 1.3 + k * 0.5236 + i * 2.0944, q = proj(cx + Math.cos(a) * R * 0.8, cy, cz + Math.sin(a) * R * 0.8); i ? c.lineTo(q[0], q[1]) : c.moveTo(q[0], q[1]); } c.closePath(); c.stroke(); }
        c.restore();
      }

      function silverCineGround() {
        const c = cine, T = c.t;
        const dark = c.id === 's1' ? clamp(T / 0.9, 0, 0.6) * (T > 4.05 ? clamp(1 - (T - 4.05) / 0.3, 0.35, 1) : 1) : c.id === 'fin' ? clamp(T / 0.8, 0, 0.42) : (c.cut ? 0.4 : clamp(T / 0.6, 0, 0.28));
        ctx.fillStyle = 'rgba(4, 3, 14, ' + dark + ')'; ctx.fillRect(0, 0, W, H);

        for (const e of enemies) if (e.alive) shadow(e.x, e.z, e.r, 0.42);
        shadow(c.S.x, c.S.z, 0.72 * (1 - Math.min(0.5, c.S.y * 0.5)), 0.42);
        if (c.id === 's1' && T > 0.4 && T < 4.2) drawSigil(c.tx, 0.02, c.tz, 3.1, T * 0.6, clamp((T - 0.4) / 0.6, 0, 1) * 0.55, '#bcd0ff');
        if (c.cracks) {
          const cp = c.crackP || 0, pulse = 0.5 + 0.5 * Math.sin(T * 14);
          ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          for (const pass of [0, 1, 2]) {
            ctx.strokeStyle = pass === 0 ? 'rgba(6,4,10,0.95)' : pass === 1 ? 'rgba(255,90,60,' + (0.55 + c.glow * 0.4 + pulse * 0.15) + ')' : 'rgba(255,255,255,' + (0.35 + c.glow * 0.65) + ')';
            ctx.lineWidth = pass === 0 ? 7 : pass === 1 ? 3.4 : 1.4;
            ctx.beginPath();
            for (const pl of c.cracks) {
              const n = Math.max(2, Math.ceil(pl.length * cp));
              for (let i = 0; i < n && i < pl.length; i++) { const q = proj(pl[i][0], 0, pl[i][1]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
            }
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      function silverCineBodies(bodies) {
        const c = cine, S0 = c.S;
        bodies.push({
          z: S0.z, x: S0.x,
          f: () => drawFighter(ctx, proj, 'sil', S0.x, S0.y, S0.z, 1.2, S0.yaw, { pose: S0.pose, morph: S0.morph, hideSword: S0.hide, t: performance.now() / 1000, cape: c.id === 's2' && !c.cut ? 0.3 : 0 })
        });

        if (c.id === 's2' && !c.cut && c.t > 0.3 && c.tang) {
          const tg = c.tang, y0 = S0.y - 0.06, fade = c.t < 0.7 ? clamp((c.t - 0.3) / 0.25, 0, 1) : 1;
          bodies.push({ z: S0.z - 0.01, x: S0.x, f: () => drawBlade(S0.x - tg[0] * 0.95, y0, S0.z - tg[1] * 0.95, tg[0], 0, tg[1], 2.1, 0.1, { alpha: fade, glow: 'rgba(200,220,255,1)' }) });
        }
      }

      function silverCineFx() {
        const c = cine, T = c.t, t = { x: c.tx, z: c.tz };
        if (c.id === 's1') {
          if (T > 0.5 && T < 4.1) drawSigil(c.tx, 7.2, c.tz, 3.6, T * 0.8, clamp((T - 0.5) / 0.7, 0, 1) * (T > 3.9 ? clamp((4.1 - T) / 0.2, 0, 1) : 1), '#dfe8ff');
          for (const s of c.sw) {
            const baseA = clamp((T - s.spawn) / 0.3, 0, 1);
            if (baseA <= 0) continue;
            const L = s.giant ? 4.6 : 1.55, W0 = s.giant ? 0.34 : 0.12;
            if (!s.landed && T < s.T) {
              const bob = Math.sin(T * 3 + s.hx) * 0.12;
              drawBlade(c.tx + s.hx, s.hy + bob + L, c.tz + s.hz, 0, -1, 0, L, W0, { alpha: baseA, glow: 'rgba(190,210,255,1)' });
            } else if (!s.landed) {
              const u = clamp((T - s.T) / s.f, 0, 1), e2 = u * u;
              const x1 = c.tx + s.ox, z1 = c.tz + s.oz, y1 = s.giant ? 0.0 : 0.5;
              const x = lerp(c.tx + s.hx, x1, e2), z = lerp(c.tz + s.hz, z1, e2), y = lerp(s.hy, y1, e2);
              const dx = x1 - (c.tx + s.hx), dz = z1 - (c.tz + s.hz), dy = y1 - s.hy, dl = Math.hypot(dx, dy, dz);
              drawBlade(x - dx / dl * L, y - dy / dl * L, z - dz / dl * L, dx, dy, dz, L, W0, { glow: s.giant ? 'rgba(255,120,100,1)' : 'rgba(190,210,255,1)' });
            } else {
              const age = T - s.lt, al = s.giant ? clamp(1 - (age - 0.5) / 0.4, 0, 1) : clamp(1 - (age - 0.25) / 0.5, 0, 1);
              if (al > 0) {
                const x1 = c.tx + s.ox, z1 = c.tz + s.oz, dx = x1 - (c.tx + s.hx), dz = z1 - (c.tz + s.hz), dy = (s.giant ? 0 : 0.5) - s.hy, dl = Math.hypot(dx, dy, dz);
                drawBlade(x1 - dx / dl * L, (s.giant ? 0 : 0.5) - dy / dl * L, z1 - dz / dl * L, dx, dy, dz, L, W0, { alpha: al });
              }
            }
          }
        } else if (c.id === 's2') {
          if (c.cut) {
            for (const s of c.sw) {
              if (T < s.T || c.shattered) continue;
              const ce = Math.cos(s.el), dx = Math.cos(s.ph) * ce, dz = Math.sin(s.ph) * ce, dy = Math.sin(s.el);
              const u = clamp((T - s.T) / s.f, 0, 1), dist = 1.95 + (1 - u * u) * 4.5;

              drawBlade(c.tx + dx * dist + s.jx * 0.2, 0.9 + dy * dist, c.tz + dz * dist + s.jz * 0.2, -dx, -dy, -dz, 2.0, 0.1, { glow: 'rgba(190,210,255,1)' });
            }
          }
        } else if (c.spear) {
          const k = c.spear, u = k.fly ? clamp((T - k.t0) / 0.2, 0, 1) : 1;
          const sx0 = c.S.x + c.ux * 0.6, sz0 = c.S.z + c.uz * 0.6;
          const tipx = lerp(sx0 + c.ux * 1.6, c.tx - c.ux * 0.35, u), tipz = lerp(sz0 + c.uz * 1.6, c.tz - c.uz * 0.35, u), tipy = lerp(1.7, 0.95, u);
          const vib = k.hit !== undefined ? Math.sin(T * 60) * 0.03 * (0.4 + c.glow) : 0;
          const dx = c.ux, dy = -0.3 + vib, dz = c.uz, L = 2.7, dl = Math.hypot(dx, dy, dz);
          drawBlade(tipx - dx / dl * L, tipy - dy / dl * L, tipz - dz / dl * L, dx, dy, dz, L, 0.11, { kind: 'spear', glow: 'rgba(130,200,255,1)' });
          if (k.hit !== undefined) {
            ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.strokeStyle = 'rgba(160,220,255,0.9)'; ctx.lineWidth = 1.6;
            for (let i = 0; i < 3; i++) {
              let q = proj(tipx, tipy, tipz); ctx.beginPath(); ctx.moveTo(q[0], q[1]);
              for (let j = 0; j < 5; j++) { q = [q[0] + rnd(-16, 16), q[1] + rnd(-16, 6)]; ctx.lineTo(q[0], q[1]); }
              ctx.stroke();
            }
            ctx.restore();
          }
        }

        if (c.id === 'fin' && T > 0.4 && T < 2.2) {
          const q = proj(c.S.x + c.ux * 0.7, 1.2, c.S.z + c.uz * 0.7), p = clamp((T - 0.4) / 1.2, 0, 1);
          ctx.save(); ctx.globalCompositeOperation = 'lighter';
          const g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], 70 * p + 10);
          g.addColorStop(0, 'rgba(255,255,255,0.55)'); g.addColorStop(0.4, 'rgba(255,90,71,0.28)'); g.addColorStop(1, 'rgba(255,90,71,0)');
          ctx.fillStyle = g; ctx.fillRect(q[0] - 90, q[1] - 90, 180, 180); ctx.restore();
        }
      }

      // cinem\u00e1tica \u00b7 armada detonante
      function drawBomb(x, y, z, r, o) {
        o = o || {};
        const c = ctx, q = proj(x, y + r, z), R = Math.max(2, r * view.s), tt = o.t !== undefined ? o.t : performance.now() / 1000;
        c.save();
        c.globalAlpha *= o.alpha === undefined ? 1 : o.alpha;
        if (o.glow) {
          c.globalCompositeOperation = 'lighter';
          const g = c.createRadialGradient(q[0], q[1], 0, q[0], q[1], R * 2.8);
          g.addColorStop(0, o.glow); g.addColorStop(1, 'rgba(255,120,40,0)');
          c.fillStyle = g; c.fillRect(q[0] - R * 3, q[1] - R * 3, R * 6, R * 6);
          c.globalCompositeOperation = 'source-over';
        }
        const g2 = c.createRadialGradient(q[0] - R * 0.35, q[1] - R * 0.4, R * 0.08, q[0], q[1], R);
        g2.addColorStop(0, '#7a84a8'); g2.addColorStop(0.45, '#252a46'); g2.addColorStop(1, '#07080f');
        c.fillStyle = g2; c.beginPath(); c.arc(q[0], q[1], R, 0, 6.283); c.fill();
        c.strokeStyle = 'rgba(130,150,210,0.55)'; c.lineWidth = 1; c.stroke();

        c.strokeStyle = '#eef3ff'; c.lineWidth = Math.max(1, R * 0.12);
        c.beginPath(); c.ellipse(q[0], q[1] + R * 0.1, R * 0.98, R * 0.3, 0, 0.15, Math.PI - 0.15); c.stroke();
        c.lineWidth = Math.max(1, R * 0.09);
        c.beginPath(); c.moveTo(q[0], q[1] - R * 0.2); c.lineTo(q[0], q[1] + R * 0.42);
        c.moveTo(q[0] - R * 0.2, q[1] - R * 0.08); c.lineTo(q[0] + R * 0.2, q[1] - R * 0.08);
        c.arc(q[0], q[1] + R * 0.28, R * 0.24, 0.2, Math.PI - 0.2); c.stroke();

        const cx0 = q[0] + R * 0.12, cy0 = q[1] - R * 0.96;
        c.fillStyle = '#8a8fa8'; c.fillRect(cx0 - R * 0.26, cy0 - R * 0.1, R * 0.52, R * 0.3);
        c.strokeStyle = '#d9b27a'; c.lineWidth = Math.max(1.5, R * 0.12); c.lineCap = 'round';
        c.beginPath(); c.moveTo(cx0, cy0 - R * 0.08); c.quadraticCurveTo(cx0 + R * 0.45, cy0 - R * 0.6, cx0 + R * 0.85, cy0 - R * 0.38); c.stroke();
        c.globalCompositeOperation = 'lighter';
        c.fillStyle = Math.sin(tt * 40 + x * 3) > 0 ? '#fff3b0' : '#ff9a3d';
        c.beginPath(); c.arc(cx0 + R * 0.85, cy0 - R * 0.38, R * (0.17 + 0.06 * Math.sin(tt * 55)), 0, 6.283); c.fill();
        c.restore();
      }

      function kitCine() {
        const t = getPrimaryTarget();
        const dx = t.x - player.x, dz = t.z - player.z, d = Math.hypot(dx, dz) || 1, ux = dx / d, uz = dz / d;
        const sx = clamp(t.x - ux * 4.2, -7.6, 7.6), sz = clamp(t.z - uz * 4.2, -6.7, 6.7);
        const yaw0 = Math.atan2(t.x - sx, t.z - sz);
        const c = {
          kind: 'kit', t: 0, dur: 7.0, sum: 0, roll: 0,
          S: { x: sx, y: 0, z: sz, yaw: yaw0, pose: 'ready', pp: 1 },
          tx: t.x, tz: t.z, ux: Math.cos(Math.atan2(t.z - sz, t.x - sx)), uz: Math.sin(Math.atan2(t.z - sz, t.x - sx)),
          beta: Math.atan2(t.z - sz, t.x - sx),
          ev: [], ei: 0, shells: [], mines: [], blasts: [], cracks: null, crackP: 0, glow: 0, B: 0, charge: 0
        };
        const E = (tm, fn) => c.ev.push([tm, fn]);
        const H = (m, big) => { c.sum += hit('kit', m, buffSnapshot(), !!big, { silentHit: true }, t); };
        const K = (units, big) => { c.sum += kitBoom(units, KIT.boom, { target: t, big: !!big, silentHit: true, soft: !big }); };
        const blast = (x, z, r) => c.blasts.push({ x, z, r, t0: c.t, dur: 0.5 });
        ghost('kit');
        player.dash = player.jump = null;
        player.x = sx; player.z = sz; player.y = 0; player.yaw = yaw0;
        const O = KIT.m.ult;

        E(0.05, () => sfx.whoosh());
        E(0.45, () => {
          sfx.reawake(); ring(c.S.x, c.S.z, '#ff9a3d', 3.2, 0.5, 6); flash = Math.max(flash, 0.35);
          callout('ARMADA DETONANTE', c.S.x, 2.5, c.S.z, '#ffb070');
          kitApply(KIT.dots);
        });

        E(1.0, () => {
          flash = Math.max(flash, 0.22); sfx.whoosh();
          H(O.open, true);
          ring(t.x, t.z, '#ff9a3d', 4, 0.5, 8); burst(t.x, 1, t.z, '#ffd27a', 24, 8); shake = Math.max(shake, 0.9);
        });
        const N = 18;
        for (let i = 0; i < N; i++) {
          const a = i * 2.39996, r = 0.2 + Math.sqrt(i / N) * 2.2, T0 = 1.08 + i * 0.085;
          const sh = { T0, fl: 0.7, lx: Math.cos(a) * r, lz: Math.sin(a) * r };
          c.shells.push(sh);
          E(T0 + sh.fl, () => {
            H(O.rain, false);
            ring(t.x + sh.lx, t.z + sh.lz, i % 2 ? '#ffd27a' : '#ff7a3d', 1.7, 0.3, 4);
            blast(t.x + sh.lx, t.z + sh.lz, 0.9);
            burst(t.x + sh.lx, 0.8, t.z + sh.lz, '#ff9a3d', 7, 6);
            shake = Math.max(shake, 0.35); sfx.drop(i);
          });
        }
        E(1.9, () => kitApply(KIT.dots));
        E(2.8, () => kitApply(KIT.dots));

        E(3.2, () => {
          flash = Math.max(flash, 0.2); sfx.rumble();
          callout('CAMPO MINADO', t.x, 2.7, t.z, '#ffb070');
          [[1.5, 8], [2.7, 12], [3.9, 16]].forEach(([r, n], k) => {
            for (let j = 0; j < n; j++) {
              const a = j / n * 6.283 + k * 0.4;
              c.mines.push({ x: t.x + Math.cos(a) * r, z: t.z + Math.sin(a) * r, k, T0: c.t + k * 0.1 + j * 0.012, dead: false });
            }
          });
        });

        E(3.8, () => {
          c.B = st.bombs; st.bombs = c.B * (1 - KIT.ultConsume);
          callout('BOMBAS ×' + Math.round(KIT.ultBoom * 100) + '%', t.x, 3.0, t.z, '#ffe9a6');
          sfx.cap();
        });
        const WV = [0.08, 0.10, 0.14, 0.18, 0.22];
        WV.forEach((w, k) => E(4.0 + k * 0.3, () => {
          if (k < 3) {
            for (const m of c.mines) if (!m.dead && m.k === k) { m.dead = true; m.lt = c.t; blast(m.x, m.z, 1.5); ring(m.x, m.z, k % 2 ? '#ffd27a' : '#ff7a3d', 1.8, 0.35, 5); }
          } else {
            for (let i = 0; i < 4; i++) { const a = rnd(0, 6.283), r = rnd(0.3, 4.2); blast(t.x + Math.cos(a) * r, t.z + Math.sin(a) * r, 1.6); }
          }
          K(c.B * KIT.ultBoom * w, false);
          [2.5 + k * 1.1].forEach(r => ring(t.x, t.z, k % 2 ? '#ffffff' : '#ffb070', r, 0.5, 8));
          burst(t.x, 1, t.z, '#ff9a3d', 18, 9);
          shake = Math.max(shake, 0.9); t.shake = Math.max(t.shake || 0, 0.7);
          sfx.stab(); sfx.rumble(); c.glow = 1;
        }));
        E(5.65, () => {
          for (const m of c.mines) if (!m.dead) { m.dead = true; m.lt = c.t; blast(m.x, m.z, 1.6); }
          flash = 1; shake = 2.2; sfx.shatter(); sfx.cap();
          K(c.B * KIT.ultBoom * 0.28, true);
          H(O.slam, true);
          c.cracks = silCracks(t.x, t.z, 12, 4.4); c.crackP = 0.01;
          [3, 5, 7, 9].forEach((r, j) => ring(t.x, t.z, j % 2 ? '#ff9a3d' : '#ffffff', r, 0.55 + j * 0.1, 11 - j * 2));
          burst(t.x, 1.3, t.z, '#ffffff', 70, 12); burst(t.x, 1, t.z, '#ff7a3d', 50, 10);
          blast(t.x, t.z, 4.5);
          slashLine('#ffffff', 13, 16, 0.7); slashLine('#ff9a3d', 11, 10, -0.7);
        });
        E(5.95, () => {
          st.bombs *= KIT.ultDouble;
          callout('BOMBAS ×' + KIT.ultDouble, c.S.x, 2.6, c.S.z, '#ffe9a6'); sfx.reawake();
        });
        c.title = 'Armada Detonante, dano total';
        cine = c;
        hideHint();
        st.silFin = false;
      }

      function kitCineStep(dt) {
        const c = cine, T = c.t, S0 = c.S;
        while (c.ei < c.ev.length && c.ev[c.ei][0] <= T) { const fn = c.ev[c.ei][1]; c.ei++; fn(); }
        c.glow = Math.max(0, c.glow - dt * 3.2);
        if (c.crackP > 0 && c.crackP < 1) c.crackP = Math.min(1, c.crackP + dt * 2.2);
        for (const e of enemies) { e.shake = Math.max(0, (e.shake || 0) - dt * 2.5); e.flash = Math.max(0, (e.flash || 0) - dt * 4); }
        c.charge = T > 0.45 && T < 1.05 ? clamp((T - 0.45) / 0.6, 0, 1) : 0;

        if (T < 0.45) { S0.pose = 'ready'; S0.pp = 1; }
        else if (T < 1.05) { S0.pose = 'raise'; S0.pp = (T - 0.45) / 0.6; }
        else if (T < 3.0) { const ph = (T - 1.05) / 0.28; S0.pose = ['slashA', 'slashB'][Math.floor(ph) % 2]; S0.pp = ph % 1; }
        else if (T < 5.9) { S0.pose = 'crouch'; S0.pp = clamp((T - 3.0) / 0.35, 0, 1); }
        else { S0.pose = 'show'; S0.pp = clamp((T - 5.9) / 0.4, 0, 1); }
        if (T > 0.45 && T < 1.05 && Math.random() < dt * 40) parts.push({ x: S0.x + c.ux * 0.3 + rnd(-0.4, 0.4), y: rnd(1.2, 2.6), z: S0.z + c.uz * 0.3 + rnd(-0.4, 0.4), vx: rnd(-1, 1), vy: rnd(0.5, 2), vz: rnd(-1, 1), g: 4, t: 0, life: 0.35, color: Math.random() < 0.5 ? '#ffd27a' : '#ff7a3d', s: rnd(0.06, 0.12) });
        if (c.t >= c.dur) {
          player.x = S0.x; player.z = S0.z; player.y = 0; player.yaw = Math.atan2(c.tx - S0.x, c.tz - S0.z);
          cine = null;
          banner = { title: c.title, value: c.sum, t: 0 };
          st.lock = st.busy = time + 0.2; st.combo = 0;
          view.rot = 0; view.cr = 1; view.sr = 0;
          st.bar = { left: KIT.barDur, next: 0.35 };
          callout('ARMADA EM AÇÃO', player.x, player.y + 2.2, player.z, '#ffb070');
        }
      }

      function kitCam() {
        const c = cine, T = c.t, S0 = c.S, tx = c.tx, tz = c.tz, b = c.beta, PI2 = Math.PI / 2;
        const mx = (S0.x + tx) / 2, mz = (S0.z + tz) / 2;
        c.roll = 0;
        if (T < 1.0) {
          const u = sEase(T / 1.0);
          camSet(S0.x + c.ux * 0.3, S0.z + c.uz * 0.3, 1.0, lerp(3.3, 2.5, u), 0.62, b - PI2 + lerp(0.45, 0, u));
          c.roll = lerp(-0.11, 0.03, u);
        } else if (T < 2.1) {
          const u = (T - 1.0) / 1.1;
          camSet(lerp(S0.x, mx, sEase(u)), lerp(S0.z, mz, sEase(u)), 1.4 + u * 0.4, lerp(1.55, 1.1, sEase(u)), 0.58, b);
          c.roll = 0.03 * Math.sin(T * 3);
        } else if (T < 3.2) {
          const u = (T - 2.1) / 1.1;
          camSet(lerp(S0.x, tx, 0.55), lerp(S0.z, tz, 0.55), lerp(2.4, 1.6, u), lerp(1.0, 1.3, u), 0.6, b + PI2 - u * 0.25);
          c.roll = -0.04 + 0.03 * u;
        } else if (T < 5.6) {
          const u = (T - 3.2) / 2.4;
          camSet(tx, tz, lerp(0.7, 1.0, u), lerp(0.95, 1.7, sEase(u)), 0.52, b - PI2 + (T - 3.2) * 1.0);
          c.roll = 0.045 * Math.sin(T * 3.2);
        } else if (T < 5.95) {
          camSet(tx, tz, 1.0, 2.5, 0.58, b + PI2 + 0.3);
          c.roll = 0.15;
        } else {
          const u = clamp((T - 5.95) / 1.05, 0, 1);
          camSet(S0.x + c.ux * 0.5, S0.z + c.uz * 0.5, 1.1, lerp(2.9, 2.2, sEase(u)), 0.6, b - PI2 + 0.2 * u);
          c.roll = lerp(0.06, 0, u);
        }
      }

      function kitCineGround() {
        const c = cine, T = c.t;
        const dark = clamp(T / 0.7, 0, 0.5) * (T > 6.2 ? clamp(1 - (T - 6.2) / 0.7, 0, 1) : 1);
        ctx.fillStyle = 'rgba(4, 3, 14, ' + dark + ')'; ctx.fillRect(0, 0, W, H);
        for (const e of enemies) if (e.alive) shadow(e.x, e.z, e.r, 0.42);
        shadow(c.S.x, c.S.z, 0.72, 0.42);
        if (T > 2.9 && T < 5.9) drawSigil(c.tx, 0.02, c.tz, 4.6, T * 0.5, clamp((T - 2.9) / 0.5, 0, 1) * 0.6 * (T > 5.4 ? clamp((5.9 - T) / 0.5, 0, 1) : 1), '#ffb070');
        if (c.cracks) {
          const cp = c.crackP || 0, pulse = 0.5 + 0.5 * Math.sin(T * 14);
          ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
          for (const pass of [0, 1, 2]) {
            ctx.strokeStyle = pass === 0 ? 'rgba(6,4,10,0.95)' : pass === 1 ? 'rgba(255,140,50,' + (0.55 + c.glow * 0.4 + pulse * 0.15) + ')' : 'rgba(255,255,255,' + (0.35 + c.glow * 0.65) + ')';
            ctx.lineWidth = pass === 0 ? 7 : pass === 1 ? 3.4 : 1.4;
            ctx.beginPath();
            for (const pl of c.cracks) {
              const n = Math.max(2, Math.ceil(pl.length * cp));
              for (let i = 0; i < n && i < pl.length; i++) { const q = proj(pl[i][0], 0, pl[i][1]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
            }
            ctx.stroke();
          }
          ctx.restore();
        }
      }

      function kitCineBodies(bodies) {
        const c = cine, S0 = c.S, tt = performance.now() / 1000;
        bodies.push({
          z: S0.z, x: S0.x,
          f: () => drawFighter(ctx, proj, 'kit', S0.x, S0.y, S0.z, 1.2, S0.yaw, { pose: { k: S0.pose, p: S0.pp }, t: tt, bombs: kitOrbits() })
        });
        for (const m of c.mines) {
          if (m.dead || c.t < m.T0) continue;
          const u = clamp((c.t - m.T0) / 0.25, 0, 1);
          const blink = 0.5 + 0.5 * Math.sin(c.t * 12 + m.x * 5 + m.z * 3);
          bodies.push({ z: m.z, x: m.x, f: () => drawBomb(m.x, 0, m.z, 0.3 * (u < 1 ? u * 1.15 : 1), { glow: 'rgba(255,110,40,' + (0.25 + blink * 0.4) + ')', t: c.t }) });
        }
      }

      function kitCineFx() {
        const c = cine, T = c.t;

        if (T > 0.45 && T < 1.08) {
          const p = clamp((T - 0.45) / 0.6, 0, 1);
          drawBomb(c.S.x, 2.0 + Math.sin(T * 8) * 0.06, c.S.z, 0.15 + 0.6 * sEase(p), { glow: 'rgba(255,130,50,' + (0.3 + 0.4 * p) + ')', t: T });
        }

        for (const s of c.shells) {
          if (T < s.T0 || T >= s.T0 + s.fl) continue;
          const u = (T - s.T0) / s.fl;
          const x0 = c.S.x + c.ux * 0.6, z0 = c.S.z + c.uz * 0.6, x1 = c.tx + s.lx, z1 = c.tz + s.lz;
          const x = lerp(x0, x1, u), z = lerp(z0, z1, u), y = lerp(1.7, 0.2, u) + 5.2 * 4 * u * (1 - u);
          const sp = proj(x, 0, z);
          ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(sp[0], sp[1], 9 * (1 - y * 0.05), 4, 0, 0, 6.283); ctx.fill();
          drawBomb(x, y, z, 0.2, { glow: 'rgba(255,120,40,0.45)', t: T });
        }

        ctx.save(); ctx.globalCompositeOperation = 'lighter';
        for (const bl of c.blasts) {
          const p = (T - bl.t0) / bl.dur;
          if (p < 0 || p >= 1) continue;
          const q = proj(bl.x, 0.5 + p * 0.5, bl.z), R = bl.r * view.s * (0.35 + 0.9 * Math.sqrt(p));
          const g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], R);
          g.addColorStop(0, 'rgba(255,250,220,' + (0.95 * (1 - p)) + ')');
          g.addColorStop(0.35, 'rgba(255,170,60,' + (0.75 * (1 - p)) + ')');
          g.addColorStop(1, 'rgba(255,70,20,0)');
          ctx.fillStyle = g; ctx.fillRect(q[0] - R, q[1] - R, R * 2, R * 2);
        }
        ctx.restore();
      }

      // cinemáticas da golla · abertura (Torre de Presentes) e final (a torre cai)
      const wrapPI = a => Math.atan2(Math.sin(a), Math.cos(a));
      const GOL_INTRO = { dur: 3.9, orbit: 4, ornaments: 10 };

      // posição de um presente da torre durante o final (a torre balança e tomba em direção ao alvo)
      function golTowerPos(c, i, T) {
        const h = GIFT_Y[Math.min(i, GOL.ult.gifts)];
        const a = clamp((T - 0.35) / 1.1, 0, 1), L = a * a;
        const wob = T > 0.1 ? Math.sin(T * 26 + i * 0.7) * 0.035 * Math.min(1, (T - 0.1) / 0.5) * (0.3 + h * 0.25) : 0;
        return {
          x: c.wx + c.dx * L * h * 0.55 - c.dz * wob,
          y: h * (1 - L * 0.12),
          z: c.wz + c.dz * L * h * 0.55 + c.dx * wob,
          yaw: i * 0.9 + L * 0.3 * h
        };
      }

      function golOrbitPos(c, k, T) {
        const ang = T * 4.5 + k * (6.283 / GOL_INTRO.orbit), rr = 1.2 + 0.5 * sEase(clamp((T - 0.5) / 0.6, 0, 1));
        return { x: c.sx0 + Math.cos(ang) * rr, y: 0.7 + 1.0 * sEase(clamp((T - 0.5) / 0.7, 0, 1)) + Math.sin(T * 3 + k) * 0.15, z: c.sz0 + Math.sin(ang) * rr };
      }

      function golCine(id) {
        const fin = id === 'fin', t = getPrimaryTarget(), w = golTower(), gs = golSpot();
        const ld = Math.hypot(t.x - w.x, t.z - w.z) || 1;
        const c = {
          kind: 'gol', id, t: 0, dur: fin ? 6 : GOL_INTRO.dur, sum: 0, roll: 0, glow: 0,
          tx: t.x, tz: t.z, wx: w.x, wz: w.z, gx: gs.x, gz: gs.z,
          dx: (t.x - w.x) / ld, dz: (t.z - w.z) / ld, b2: Math.atan2(t.z - w.z, t.x - w.x),
          ev: [], ei: 0, fly: [], orb: [], landed: 0, landT: [], pile: [], blasts: [], cracks: null, crackP: 0, pillar: -9,
          launched: {}, golIn: false, golOut: false, confetti: false
        };
        const E = (tm, fn) => c.ev.push([tm, fn]);
        const blast = (x, z, r) => c.blasts.push({ x, z, r, t0: c.t, dur: 0.5 });
        hideHint();

        if (!fin) {
          // ---------- ABERTURA: Golla gira, ribbons de luz, presentes em órbita voam e formam a base da torre ----------
          const sx = player.x, sz = player.z, ux0 = t.x - sx, uz0 = t.z - sz, ud = Math.hypot(ux0, uz0) || 1;
          player.dash = player.jump = null; player.y = 0;
          c.sx0 = sx; c.sz0 = sz; c.ux = ux0 / ud; c.uz = uz0 / ud; c.b = Math.atan2(uz0, ux0);
          c.S = { x: sx, y: 0, z: sz, yaw: Math.atan2(ux0, uz0), pose: { k: 'ready', p: 1 } };
          const S0 = c.S;
          for (let k = 0; k < GOL_INTRO.orbit; k++) c.orb.push({ k, show: 0.55 + k * 0.1, T0: 1.95 + k * 0.14, dur: 0.6, x0: 0, y0: 0, z0: 0 });
          for (let k = 0; k < GOL_INTRO.orbit; k++) {
            const o = c.orb[k];
            E(o.T0, () => { const p = golOrbitPos(c, k, c.t); o.x0 = p.x; o.y0 = p.y; o.z0 = p.z; sfx.whoosh(); });
            E(o.T0 + o.dur, () => {
              c.landed = k + 1; c.landT[k] = c.t;
              ring(w.x, w.z, GOL_COLORS[k % 5], 1.8, 0.4, 5);
              burst(w.x, GIFT_Y[k] + 0.3, w.z, GOL_COLORS[k % 5], 10, 5);
              shake = Math.max(shake, 0.3); sfx.drop(k + 2);
            });
          }
          E(0.05, () => sfx.whoosh());
          E(0.4, () => {
            sfx.reawake(); flash = Math.max(flash, 0.3);
            ring(S0.x, S0.z, '#e63946', 3.2, 0.55, 7); ring(S0.x, S0.z, '#35c98a', 4.6, 0.75, 5);
          });
          E(1.0, () => {
            sfx.bells(7); c.glow = 1; shake = Math.max(shake, 0.6); flash = Math.max(flash, 0.4);
            burst(S0.x, 1.4, S0.z, '#ffd84d', 34, 8); burst(S0.x, 1.4, S0.z, '#ffffff', 24, 6);
            [2.4, 3.6, 4.8].forEach((r, i) => ring(S0.x, S0.z, GOL_COLORS[i], r, 0.6 + i * 0.1, 8 - i * 2));
          });
          E(1.25, () => { sfx.cap(); shake = Math.max(shake, 0.5); });
          E(1.9, () => {
            sfx.whoosh();
            for (let i = 0; i < GOL_INTRO.ornaments; i++) burst(S0.x + Math.cos(i * 0.63) * 2, 1.2, S0.z + Math.sin(i * 0.63) * 2, GOL_COLORS[i % 5], 4, 5);
          });
          E(2.2, () => sfx.whoosh());
          E(3.0, () => {
            c.pillar = c.t; sfx.rumble(); sfx.bells(5); shake = Math.max(shake, 0.8); flash = Math.max(flash, 0.4);
            for (let i = 0; i < 3; i++) ring(w.x, w.z, GOL_COLORS[i], 2.4 + i * 1.5, 0.6 + i * 0.1, 8 - i * 2);
            burst(w.x, 1, w.z, '#ffd84d', 40, 9); burst(w.x, 2.4, w.z, '#ffffff', 24, 6);
          });
          ghost('gol');
        } else {
          // ---------- FINAL: a torre balança, tomba e os presentes caem em chuva sobre o inimigo ----------
          const g = st.gol, n = Math.max(6, g.n), each = g.rec * GOL.ult.share / n, extra = n - g.n;
          c.g = g; c.n = n; c.each = each;
          st.gol = null; timers.gult = 0;
          c.tLast = 1.45 + (n - 1) * 0.09 + 0.62; c.tG = c.tLast + 0.55; c.dur = c.tLast + 2.6;
          c.S = { x: gs.x, y: 0, z: gs.z, yaw: Math.atan2(t.x - gs.x, t.z - gs.z), pose: { k: 'ready', p: 1 } };
          E(0.15, () => { sfx.rumble(); applyEffect('gamp', 'player'); });
          E(0.55, () => { sfx.rumble(); shake = Math.max(shake, 0.5); ring(w.x, w.z, '#ffe9a6', 2.6, 0.6, 7); });
          E(1.1, () => { sfx.rumble(); shake = Math.max(shake, 0.9); sfx.bells(4); });
          for (let k = 0; k < n; k++) {
            const T0 = 1.45 + k * 0.09, last = k === n - 1;
            const s = k < extra ? g.n : g.n - 1 - (k - extra);          // presentes saem de cima para baixo
            const f = { T0, dur: 0.62, s, k, x1: t.x + rnd(-0.7, 0.7), z1: t.z + rnd(-0.7, 0.7), yaw: rnd(0, 6.283), real: k >= extra };
            c.fly.push(f);
            if (f.real) E(T0, () => { c.launched[s] = true; });
            E(T0, () => { if (k % 3 === 0) sfx.whoosh(); });
            E(T0 + f.dur, () => {
              const v = deal(each, false, { big: last, soft: !last, raw: true, uncap: true, color: '#ffd84d', who: 'gol', silentHit: true }, t);
              c.sum += v;
              const si = Math.min(s, GOL.ult.gifts - 1);
              c.pile.push({ x: t.x + rnd(-1.3, 1.3), z: t.z + rnd(-1.1, 1.1), s: rnd(0.28, 0.4), col: GOL_COLORS[(si + k) % 5], rib: giftRib(si + k), yaw: rnd(0, 6.283), born: c.t });
              ring(t.x + rnd(-0.5, 0.5), t.z + rnd(-0.5, 0.5), GOL_COLORS[k % 5], 2.0 + (k % 3), 0.4, 6);
              burst(t.x, 1.1, t.z, GOL_COLORS[k % 5], 10, 6);
              blast(t.x + rnd(-1, 1), t.z + rnd(-1, 1), 1.1);
              shake = Math.max(shake, 0.35); t.shake = Math.max(t.shake || 0, 0.6); t.flash = Math.max(t.flash || 0, 0.7);
              sfx.drop(k);
            });
          }
          E(c.tLast, () => {
            flash = 1; shake = 2.2; sfx.cap(); sfx.shatter(); sfx.rumble(); c.glow = 1; c.confetti = true;
            c.cracks = silCracks(t.x, t.z, 12, 4.4); c.crackP = 0.01;
            [3, 5, 7, 9].forEach((r, j) => ring(t.x, t.z, j % 2 ? '#e63946' : '#ffd84d', r, 0.55 + j * 0.1, 11 - j * 2));
            burst(t.x, 1.3, t.z, '#ffffff', 70, 12); burst(t.x, 1, t.z, '#ffd84d', 50, 10); burst(t.x, 1, t.z, '#35c98a', 36, 9);
            blast(t.x, t.z, 4.6);
            slashLine('#ffffff', 13, 16, 0.7); slashLine('#e63946', 11, 10, -0.7); slashLine('#35c98a', 11, 8, 1.6);
          });
          E(c.tG, () => {
            c.golIn = true; sfx.bells(6);
            burst(gs.x, 1, gs.z, '#ffffff', 26, 6); burst(gs.x, 1, gs.z, '#e63946', 16, 5);
            ring(gs.x, gs.z, '#e63946', 2.6, 0.5, 6); ring(gs.x, gs.z, '#35c98a', 3.6, 0.7, 4);
          });
          E(c.dur - 0.5, () => {
            c.golOut = true; sfx.whoosh();
            burst(gs.x, 1, gs.z, '#ffffff', 30, 7); ring(gs.x, gs.z, '#ffe9a6', 3, 0.5, 6);
          });
        }
        c.ev.sort((a, b) => a[0] - b[0]);
        cine = c;
      }

      function golCineStep(dt) {
        const c = cine, T = c.t, fin = c.id === 'fin', S0 = c.S, w = { x: c.wx, z: c.wz };
        while (c.ei < c.ev.length && c.ev[c.ei][0] <= T) { const fn = c.ev[c.ei][1]; c.ei++; fn(); }
        c.glow = Math.max(0, c.glow - dt * 3);
        if (c.crackP > 0 && c.crackP < 1) c.crackP = Math.min(1, c.crackP + dt * 2.2);
        for (const e of enemies) { e.shake = Math.max(0, (e.shake || 0) - dt * 2.5); e.flash = Math.max(0, (e.flash || 0) - dt * 4); }
        const room = () => parts.length < GRAF.particulas * 1.4;

        if (!fin) {
          if (T < 0.45) S0.pose = { k: 'ready', p: 1 };
          else if (T < 1.45) S0.pose = { k: 'raise', p: (T - 0.45) / 1.0 };
          else if (T < 2.2) S0.pose = { k: 'snap', p: (T - 1.45) / 0.75 };
          else if (T < 3.0) {
            const u = (T - 2.2) / 0.8, e = sEase(u);
            S0.x = lerp(c.sx0, c.gx, e); S0.z = lerp(c.sz0, c.gz, e); S0.y = Math.sin(Math.PI * u) * 2.2;
            S0.yaw = Math.atan2(c.wx - S0.x, c.wz - S0.z);
            S0.pose = { k: 'raise', p: u * 0.5 };
          } else {
            S0.x = c.gx; S0.z = c.gz; S0.y = 0; S0.yaw = Math.atan2(c.wx - c.gx, c.wz - c.gz);
            S0.pose = { k: 'toss', p: (T % 0.6) / 0.6 };
          }
          if (T > 0.45 && T < 1.45 && room() && Math.random() < dt * 60) {
            const a = rnd(0, 6.283), r = rnd(0.4, 1.4);
            parts.push({ x: S0.x + Math.cos(a) * r, y: rnd(0.1, 0.6), z: S0.z + Math.sin(a) * r, vx: 0, vy: rnd(2, 4.5), vz: 0, g: -1, t: 0, life: 0.6, color: pick(GOL_COLORS), s: rnd(0.07, 0.13) });
          }
          if (T > 2.2 && T < 3.0 && room() && Math.random() < dt * 70) parts.push({ x: S0.x, y: S0.y + 0.4, z: S0.z, vx: rnd(-1, 1), vy: rnd(-0.5, 1), vz: rnd(-1, 1), g: 2, t: 0, life: 0.45, color: pick(GOL_COLORS), s: rnd(0.07, 0.12) });
        } else {
          for (const f of c.fly) {                       // rastro dos presentes em voo
            if (T < f.T0 || T >= f.T0 + f.dur || !room()) continue;
            const p = golFlyPos(c, f, T);
            parts.push({ x: p.x, y: p.y, z: p.z, vx: rnd(-0.4, 0.4), vy: rnd(-0.2, 0.6), vz: rnd(-0.4, 0.4), g: 0, t: 0, life: 0.28, color: GOL_COLORS[f.k % 5], s: rnd(0.07, 0.11) });
          }
          if (T < 1.45 && room() && Math.random() < dt * 30) {
            const top = GIFT_Y[Math.min(c.g.n, GOL.ult.gifts)] + 0.4;
            parts.push({ x: c.wx + rnd(-0.4, 0.4), y: top + rnd(0, 0.5), z: c.wz + rnd(-0.4, 0.4), vx: rnd(-0.6, 0.6), vy: rnd(0.5, 1.6), vz: rnd(-0.6, 0.6), g: 1, t: 0, life: 0.5, color: '#ffe9a6', s: rnd(0.06, 0.1) });
          }
          if (c.confetti && T < c.tLast + 1.6 && room()) {
            for (let i = 0; i < 2; i++) parts.push({ x: c.tx + rnd(-3.2, 3.2), y: rnd(4, 6.5), z: c.tz + rnd(-3, 3), vx: rnd(-0.7, 0.7), vy: -rnd(1.4, 3), vz: rnd(-0.7, 0.7), g: 0, t: 0, life: rnd(1, 1.8), color: pick(GOL_COLORS.concat(['#ffffff', '#ffe9a6'])), s: rnd(0.08, 0.14) });
          }
          if (c.golIn && !c.golOut) {
            const k = T - c.tG;
            S0.pose = k < 0.9 ? { k: 'raise', p: k / 0.9 } : { k: 'toss', p: (T % 0.6) / 0.6 };
          }
        }

        if (c.t >= c.dur) {
          view.rot = 0; view.cr = 1; view.sr = 0;
          cine = null;
          st.lock = st.busy = time + 0.2; st.combo = 0;
          if (fin) {
            banner = { title: 'Torre de Presentes · ' + Math.round(GOL.ult.share * 100) + '% do dano registrado (' + short(c.g.rec) + ')', value: c.sum, t: 0 };
          } else {
            const n0 = c.landed;
            st.gol = { t: 0, dur: GOL.ult.dur, rec: 0, n: n0, born: Array.from({ length: n0 }, () => -9) };
            timers.gult = GOL.ult.dur; popIcon('gult', 'player');
            ring(player.x, player.z, '#e63946', 3, 0.6, 7);
            st.ultUntil = 0; st.swapAt = 0;
            const me = save.team.indexOf('gol');
            for (let k = 1; k < save.team.length; k++) { const s = (me + k) % save.team.length; if (save.team[s] !== 'gol') { swap(s); break; } }
          }
        }
      }

      function golFlyPos(c, f, T) {
        const u = clamp((T - f.T0) / f.dur, 0, 1), a = golTowerPos(c, f.s, f.T0);
        return { x: lerp(a.x, f.x1, u), z: lerp(a.z, f.z1, u), y: lerp(a.y + 0.2, 0.9, u) + Math.sin(Math.PI * u) * 4.2, u, yaw: a.yaw + u * 8 };
      }

      function golCam() {
        const c = cine, T = c.t, fin = c.id === 'fin', PI2 = Math.PI / 2;
        c.roll = 0;
        if (!fin) {
          const rotA = c.b - 0.3, rotE = rotA - 0.1, rotB = rotE + wrapPI(c.b2 - rotE);
          const sx = c.sx0, sz = c.sz0, mx = lerp(sx, c.wx, 0.85), mz = lerp(sz, c.wz, 0.85);
          if (T < 1.45) {
            const u = T / 1.45, e = sEase(u);
            camSet(sx - c.ux * 0.2, sz - c.uz * 0.2, lerp(0.9, 1.7, u), lerp(3.4, 2.2, e), lerp(0.62, 0.6, u), rotA + lerp(0.5, -0.1, e));
            c.roll = lerp(-0.12, 0.04, u);
          } else if (T < 2.0) {
            const e = sEase((T - 1.45) / 0.55);
            camSet(lerp(sx, mx, e), lerp(sz, mz, e), lerp(1.7, 1.6, e), lerp(2.2, 1.7, e), 0.6, lerp(rotE, rotB, e));
            c.roll = lerp(0.04, 0, e);
          } else {
            const u = clamp((T - 2.0) / 1.9, 0, 1), e = sEase(clamp((T - 2.0) / 0.6, 0, 1));
            camSet(lerp(mx, c.wx + 0.5, e), lerp(mz, c.wz + 0.3, e), lerp(1.6, 1.5, u), lerp(1.7, 2.0, sEase(u)), 0.62, rotB + 0.12 * Math.sin(T * 1.5));
            c.roll = 0.02 * Math.sin(T * 3);
          }
        } else {
          const b2 = c.b2, mx = (c.wx + c.tx) / 2, mz = (c.wz + c.tz) / 2;
          if (T < 1.45) {
            const u = sEase(T / 1.45);
            camSet(lerp(c.wx, c.wx + c.dx * 1.2, u), lerp(c.wz, c.wz + c.dz * 1.2, u), lerp(2.0, 2.7, u), lerp(2.5, 2.0, u), 0.68, b2 + lerp(0.35, 0, u));
            c.roll = 0.025 * Math.sin(T * 24) * clamp(T / 0.8, 0, 1);
          } else if (T < c.tLast) {
            const e = sEase(clamp((T - 1.45) / Math.max(0.8, c.tLast - 1.45 - 0.3), 0, 1));
            camSet(lerp(c.wx + c.dx * 1.2, mx, e), lerp(c.wz + c.dz * 1.2, mz, e), lerp(2.7, 1.3, e), lerp(2.0, 1.45, e), lerp(0.68, 0.62, e), b2 + 0.3 * e);
            c.roll = 0.03 * Math.sin(T * 9);
          } else if (T < c.tLast + 0.4) {
            const u = (T - c.tLast) / 0.4;
            camSet(c.tx, c.tz, 1.0, lerp(3.0, 2.4, u), 0.56, b2 - 0.5 + u * 0.3);
            c.roll = lerp(0.16, 0.0, u);
          } else {
            const u = sEase(clamp((T - c.tLast - 0.4) / (c.dur - c.tLast - 0.4), 0, 1));
            camSet(lerp(c.tx, lerp(c.tx, c.gx, 0.62), u), lerp(c.tz, lerp(c.tz, c.gz, 0.62), u), lerp(1.0, 1.5, u), lerp(2.4, 1.3, u), 0.6, b2 + lerp(-0.2, 0.15, u));
            c.roll = 0.02 * Math.sin(T * 2.4);
          }
        }
      }

      function golDrawCracks(c) {
        if (!c.cracks) return;
        const T = c.t, cp = c.crackP || 0, pulse = 0.5 + 0.5 * Math.sin(T * 14);
        ctx.save(); ctx.lineCap = 'round'; ctx.lineJoin = 'round';
        for (const pass of [0, 1, 2]) {
          ctx.strokeStyle = pass === 0 ? 'rgba(6,4,10,0.95)' : pass === 1 ? 'rgba(255,216,77,' + (0.55 + c.glow * 0.4 + pulse * 0.15) + ')' : 'rgba(255,255,255,' + (0.35 + c.glow * 0.65) + ')';
          ctx.lineWidth = pass === 0 ? 7 : pass === 1 ? 3.4 : 1.4;
          ctx.beginPath();
          for (const pl of c.cracks) {
            const n = Math.max(2, Math.ceil(pl.length * cp));
            for (let i = 0; i < n && i < pl.length; i++) { const q = proj(pl[i][0], 0, pl[i][1]); i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]); }
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      function golCineGround() {
        const c = cine, T = c.t, fin = c.id === 'fin';
        const fade = T > c.dur - 0.55 ? clamp((c.dur - T) / 0.55, 0, 1) : 1;
        const dark = (fin ? clamp(T / 0.5, 0, 0.38) : clamp(T / 0.6, 0, 0.5)) * fade;
        ctx.fillStyle = 'rgba(14, 4, 16, ' + dark + ')'; ctx.fillRect(0, 0, W, H);
        for (const e of enemies) if (e.alive) shadow(e.x, e.z, e.r, 0.42);
        if (!fin) {
          shadow(c.S.x, c.S.z, 0.72, 0.42);
          const a = clamp((T - 0.4) / 0.4, 0, 1) * (T > 1.9 ? clamp((2.4 - T) / 0.5, 0, 1) : 1);
          if (a > 0) drawSigil(c.sx0, 0.02, c.sz0, 2.7, T * 0.9, a * 0.7, '#ff8a96');
          if (T > 1.9) drawSigil(c.wx, 0.02, c.wz, 2.4, -T * 0.7, clamp((T - 1.9) / 0.5, 0, 1) * 0.65 * fade, '#7dffb8');
        } else {
          const a = 0.65 * (1 - clamp((T - 1.2) / 0.5, 0, 1));
          if (a > 0) drawSigil(c.wx, 0.02, c.wz, 2.4, -T * 0.7, a, '#ffe9a6');
          if (T > c.tLast) drawSigil(c.tx, 0.02, c.tz, 4.4, T * 0.6, clamp((T - c.tLast) / 0.4, 0, 1) * 0.55 * fade, '#ffd84d');
          golDrawCracks(c);
        }
      }

      function golCineBodies(bodies) {
        const c = cine, T = c.t, fin = c.id === 'fin', tt = performance.now() / 1000, S0 = c.S;
        const gift = (x, y, z, s, yaw, col, rib, al) => bodies.push({ z, x, f: () => { if (al !== undefined) ctx.globalAlpha = al; drawGift(ctx, proj, x, y, z, s, s * 0.5, yaw, col, rib, 1); ctx.globalAlpha = 1; } });
        if (!fin) {
          bodies.push({ z: S0.z, x: S0.x, f: () => drawFighter(ctx, proj, 'gol', S0.x, S0.y, S0.z, 1.2, S0.yaw, { pose: S0.pose, t: tt }) });
          if (T > 0.6 && T < 1.9) {                                  // enfeites em órbita
            const k = clamp((T - 0.6) / 0.3, 0, 1) * clamp((1.9 - T) / 0.2, 0, 1);
            for (let i = 0; i < GOL_INTRO.ornaments; i++) {
              const a = -T * 3 + i * 0.628, r = 1.9 + 0.4 * Math.sin(T * 2 + i), y = 1.1 + 0.6 * Math.sin(i + T * 2.4);
              const x = c.sx0 + Math.cos(a) * r, z = c.sz0 + Math.sin(a) * r;
              bodies.push({ z, x, f: () => drawCube(ctx, proj, x, y, z, 0.2 * k, T * 3 + i, GOL_COLORS[i % 5], 0.25, 1) });
            }
          }
          for (const o of c.orb) {
            if (T < o.show) continue;
            if (T < o.T0) {                                            // orbitando Golla
              const p = golOrbitPos(c, o.k, T), s = giftSize(o.k) * clamp((T - o.show) / 0.25, 0, 1);
              if (s > 0.02) gift(p.x, p.y, p.z, s, T * 3 + o.k, GOL_COLORS[o.k % 5], giftRib(o.k));
            } else if (T < o.T0 + o.dur) {                             // voando até a torre
              const u = (T - o.T0) / o.dur, e = sEase(u);
              gift(lerp(o.x0, c.wx, e), lerp(o.y0, GIFT_Y[o.k] + 0.2, e) + Math.sin(Math.PI * u) * 1.9, lerp(o.z0, c.wz, e), giftSize(o.k), o.k * 0.9 + u * 7, GOL_COLORS[o.k % 5], giftRib(o.k));
            }
          }
          if (c.landed > 0) {
            bodies.push({ z: c.wz, x: c.wx, f: () => {
              shadow(c.wx, c.wz, 0.6, 0.35);
              for (let i = 0; i < c.landed; i++) {
                const age = T - c.landT[i], drop = age < 0.3 ? Math.pow(1 - age / 0.3, 2) * 1.6 : 0;
                drawGift(ctx, proj, c.wx + Math.sin(i * 12.9) * 0.07, GIFT_Y[i] + drop, c.wz + Math.cos(i * 7.7) * 0.07, giftSize(i), giftSize(i) * 0.5, i * 0.9, GOL_COLORS[i % 5], giftRib(i), 1);
              }
            } });
          }
        } else {
          const g = c.g;
          bodies.push({ z: c.wz, x: c.wx, f: () => {
            shadow(c.wx, c.wz, 0.6, 0.35);
            for (let i = 0; i < g.n; i++) {
              if (c.launched[i]) continue;
              const p = golTowerPos(c, i, T);
              drawGift(ctx, proj, p.x, p.y, p.z, giftSize(i), giftSize(i) * 0.5, p.yaw, GOL_COLORS[i % 5], giftRib(i), 1);
            }
          } });
          for (const f of c.fly) {
            if (T < f.T0 || T >= f.T0 + f.dur) continue;
            const p = golFlyPos(c, f, T), si = Math.min(f.s, GOL.ult.gifts - 1);
            bodies.push({ z: p.z, x: p.x, f: () => {
              const sp = proj(p.x, 0, p.z);
              ctx.fillStyle = 'rgba(0,0,0,0.3)'; ctx.beginPath(); ctx.ellipse(sp[0], sp[1], 9 * (1 - p.y * 0.05), 4, 0, 0, 6.283); ctx.fill();
              drawGift(ctx, proj, p.x, p.y, p.z, giftSize(si) + 0.1, (giftSize(si) + 0.1) * 0.5, p.yaw, GOL_COLORS[si % 5], giftRib(si), 1);
            } });
          }
          const endA = T > c.dur - 0.5 ? clamp((c.dur - T) / 0.5, 0, 1) : 1;
          for (const p of c.pile) {
            const age = T - p.born, bounce = age < 0.35 ? Math.pow(1 - age / 0.35, 2) * 0.7 : 0;
            gift(p.x, bounce, p.z, p.s, p.yaw, p.col, p.rib, endA);
          }
          if (c.golIn && !c.golOut) {
            const k = clamp((T - c.tG) / 0.3, 0, 1), sz = 0.95 * (1 + 0.25 * Math.sin(k * Math.PI)) * k;
            bodies.push({ z: S0.z, x: S0.x, f: () => { shadow(S0.x, S0.z, 0.7 * k, 0.4); drawFighter(ctx, proj, 'gol', S0.x, 0, S0.z, Math.max(0.05, sz), S0.yaw, { pose: S0.pose, t: tt }); } });
          }
        }
      }

      function golCineFx() {
        const c = cine, T = c.t, fin = c.id === 'fin';
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.lineCap = 'round';
        if (!fin) {
          if (T > 0.4 && T < 2.3) {                                    // fitas de luz em espiral
            const p = clamp((T - 0.4) / 0.7, 0, 1), fade = T > 1.9 ? clamp((2.3 - T) / 0.4, 0, 1) : 1;
            ['#ff4d5e', '#4dffa8', '#ffd84d'].forEach((col, r) => {
              ctx.strokeStyle = col; ctx.lineWidth = 3.2; ctx.globalAlpha = 0.85 * fade;
              ctx.beginPath();
              for (let i = 0; i <= 46; i++) {
                const f = i / 46, h = f * 3.8 * p, a = T * 5 + r * 2.094 + f * 7, rad = 0.5 + 0.45 * Math.sin(f * Math.PI) + 0.1 * Math.sin(T * 6 + f * 9);
                const q = proj(c.sx0 + Math.cos(a) * rad, h, c.sz0 + Math.sin(a) * rad);
                i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]);
              }
              ctx.stroke();
            });
            ctx.globalAlpha = 1;
          }
          if (T > 1.0 && T < 1.6) {                                    // raios de estrela
            const p = (T - 1.0) / 0.6, q = proj(c.sx0, 1.3, c.sz0), R = lerp(20, Math.max(W, H) * 0.7, sEase(p));
            for (let i = 0; i < 16; i++) {
              const a = i / 16 * 6.283 + 0.2;
              ctx.strokeStyle = i % 2 ? '#fff6c8' : '#ff8a96'; ctx.globalAlpha = (1 - p) * 0.8; ctx.lineWidth = i % 2 ? 2 : 4;
              ctx.beginPath(); ctx.moveTo(q[0] + Math.cos(a) * R * 0.2, q[1] + Math.sin(a) * R * 0.2); ctx.lineTo(q[0] + Math.cos(a) * R, q[1] + Math.sin(a) * R); ctx.stroke();
            }
            ctx.globalAlpha = 1;
          }
          if (c.glow > 0) {
            const q = proj(c.sx0, 1.2, c.sz0), R = 130 * c.glow + 20, g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], R);
            g.addColorStop(0, 'rgba(255,240,200,' + 0.6 * c.glow + ')'); g.addColorStop(1, 'rgba(255,90,110,0)');
            ctx.fillStyle = g; ctx.fillRect(q[0] - R, q[1] - R, R * 2, R * 2);
          }
          if (c.pillar > -1) {                                         // coluna de luz sobre a torre
            const p = clamp((T - c.pillar) / 0.9, 0, 1), q0 = proj(c.wx, 0, c.wz), q1 = proj(c.wx, 9, c.wz), bw = 0.9 * view.s * (1 - p * 0.5);
            const g = ctx.createLinearGradient(q0[0] - bw, 0, q0[0] + bw, 0);
            g.addColorStop(0, 'rgba(255,216,77,0)'); g.addColorStop(0.5, 'rgba(255,246,200,' + 0.85 * (1 - p) + ')'); g.addColorStop(1, 'rgba(255,216,77,0)');
            ctx.fillStyle = g; ctx.fillRect(q0[0] - bw, q1[1], bw * 2, q0[1] - q1[1]);
          }
        } else {
          if (T < 1.5) {                                               // halo dourado pulsando no topo da torre
            const p = golTowerPos(c, c.g.n, T), q = proj(p.x, p.y + 0.5, p.z);
            const R = (60 + 24 * Math.sin(T * 14)) * (view.s / S), g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], R);
            g.addColorStop(0, 'rgba(255,240,190,0.55)'); g.addColorStop(1, 'rgba(255,200,80,0)');
            ctx.fillStyle = g; ctx.fillRect(q[0] - R, q[1] - R, R * 2, R * 2);
          }
          for (const bl of c.blasts) {
            const p = (T - bl.t0) / bl.dur;
            if (p < 0 || p >= 1) continue;
            const q = proj(bl.x, 0.5 + p * 0.5, bl.z), R = bl.r * view.s * (0.35 + 0.9 * Math.sqrt(p)), g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], R);
            g.addColorStop(0, 'rgba(255,252,225,' + 0.95 * (1 - p) + ')'); g.addColorStop(0.35, 'rgba(255,216,77,' + 0.7 * (1 - p) + ')'); g.addColorStop(0.7, 'rgba(230,57,70,' + 0.4 * (1 - p) + ')'); g.addColorStop(1, 'rgba(53,201,138,0)');
            ctx.fillStyle = g; ctx.fillRect(q[0] - R, q[1] - R, R * 2, R * 2);
          }
          if (c.glow > 0) {
            const q = proj(c.tx, 1, c.tz), R = 220 * c.glow + 30, g = ctx.createRadialGradient(q[0], q[1], 0, q[0], q[1], R);
            g.addColorStop(0, 'rgba(255,250,225,' + 0.7 * c.glow + ')'); g.addColorStop(1, 'rgba(255,200,80,0)');
            ctx.fillStyle = g; ctx.fillRect(q[0] - R, q[1] - R, R * 2, R * 2);
          }
        }
        ctx.restore();
      }

      function golStar(c, x, y, r, rot) {
        c.beginPath();
        for (let i = 0; i < 8; i++) {
          const a = rot + i * Math.PI / 4, rr = i % 2 ? r * 0.28 : r;
          i ? c.lineTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr) : c.moveTo(x + Math.cos(a) * rr, y + Math.sin(a) * rr);
        }
        c.closePath(); c.fill();
      }

      // faixa diagonal de título (entra pela esquerda, sai pela direita)
      function golBand(txt, sub, k, yf) {
        const c = ctx, h = clamp(W * 0.27, 84, 128), y = H * (yf || 0.4), sk = 26, tw = performance.now() / 1000;
        c.save();
        c.translate(k * W * 1.1 + ox * 0.5, oy * 0.5);
        const g = c.createLinearGradient(0, 0, W, 0);
        g.addColorStop(0, 'rgba(90,6,22,0.94)'); g.addColorStop(0.5, 'rgba(200,28,52,0.96)'); g.addColorStop(1, 'rgba(90,6,22,0.94)');
        c.fillStyle = g;
        c.beginPath(); c.moveTo(-40, y - h / 2 + sk); c.lineTo(W + 40, y - h / 2 - sk); c.lineTo(W + 40, y + h / 2 - sk); c.lineTo(-40, y + h / 2 + sk); c.closePath(); c.fill();
        c.lineWidth = 3; c.strokeStyle = '#ffd84d';
        c.beginPath(); c.moveTo(-40, y - h / 2 + sk); c.lineTo(W + 40, y - h / 2 - sk); c.stroke();
        c.strokeStyle = '#35c98a';
        c.beginPath(); c.moveTo(-40, y + h / 2 + sk); c.lineTo(W + 40, y + h / 2 - sk); c.stroke();
        c.lineWidth = 1.2; c.strokeStyle = 'rgba(255,255,255,0.7)';
        c.beginPath(); c.moveTo(-40, y - h / 2 + sk - 8); c.lineTo(W + 40, y - h / 2 - sk - 8); c.moveTo(-40, y + h / 2 + sk + 8); c.lineTo(W + 40, y + h / 2 - sk + 8); c.stroke();
        c.translate(W / 2, y); c.rotate(Math.atan2(-2 * sk, W + 80));
        let fs = 46;
        const fam = 'Bungee, "Arial Black", Impact, sans-serif';
        c.font = fs + 'px ' + fam;
        while (fs > 16 && c.measureText(txt).width > W * 0.9) { fs -= 2; c.font = fs + 'px ' + fam; }
        c.textAlign = 'center'; c.textBaseline = 'middle'; c.lineJoin = 'round';
        c.lineWidth = fs * 0.22; c.strokeStyle = 'rgba(40,0,10,0.95)'; c.strokeText(txt, 0, -h * 0.08);
        const tg = c.createLinearGradient(0, -h * 0.08 - fs * 0.5, 0, -h * 0.08 + fs * 0.5);
        tg.addColorStop(0, '#fffbe6'); tg.addColorStop(0.5, '#ffe58c'); tg.addColorStop(1, '#eaa826');
        c.fillStyle = tg; c.fillText(txt, 0, -h * 0.08);
        let sf = Math.round(clamp(W * 0.036, 12, 16));
        c.font = '700 ' + sf + 'px ' + FONT;
        while (sf > 9 && c.measureText(sub).width > W * 0.82) { sf--; c.font = '700 ' + sf + 'px ' + FONT; }
        c.lineWidth = 3; c.strokeStyle = 'rgba(40,0,10,0.9)'; c.strokeText(sub, 0, h * 0.3);
        c.fillStyle = '#c9ffe0'; c.fillText(sub, 0, h * 0.3);
        c.fillStyle = '#fff6c8';
        golStar(c, -W * 0.43, -h * 0.34, 9 + 3 * Math.sin(tw * 7), tw);
        golStar(c, W * 0.42, -h * 0.4, 7 + 3 * Math.sin(tw * 6 + 1), -tw);
        golStar(c, W * 0.44, h * 0.3, 8 + 3 * Math.sin(tw * 8 + 2), tw * 1.3);
        c.restore();
      }

      function golCineOverlay() {
        const c = cine, T = c.t, fin = c.id === 'fin';
        ctx.save();
        if (!fin) {
          if (T > 1.25 && T < 3.1) {
            const inn = sEase(clamp((T - 1.25) / 0.28, 0, 1)), out = sEase(clamp((T - 2.75) / 0.3, 0, 1));
            golBand('PRESENTES PARA TODOS!', 'TORRE DE PRESENTES · REGISTRANDO O DANO POR ' + GOL.ult.dur + 's', (inn - 1) + out);
          }
        } else {
          if (T < 1.9) {
            const a = clamp((1.9 - T) / 0.3, 0, 1);
            ctx.globalAlpha = a;
            label('DANO REGISTRADO', W / 2, H * 0.2, 13, '#ffe9a6', true);
            label(short(c.g.rec), W / 2, H * 0.2 + 40, 36, 'gold', 'num', null, { age: T, big: true });
            ctx.globalAlpha = 1;
          }
          if (T > 0.3 && T < 1.65) {
            const inn = sEase(clamp((T - 0.3) / 0.28, 0, 1)), out = sEase(clamp((T - 1.3) / 0.3, 0, 1));
            golBand('A TORRE CAI!', Math.round(GOL.ult.share * 100) + '% DO DANO REGISTRADO VOLTA EM PRESENTES', (inn - 1) + out);
          }
          if (T > 1.6 && T < c.tLast + 1.6) {
            const a = clamp((T - 1.6) / 0.3, 0, 1) * (T > c.tLast + 1.2 ? clamp((c.tLast + 1.6 - T) / 0.4, 0, 1) : 1);
            ctx.globalAlpha = a;
            label('DANO DOS PRESENTES', W / 2, H * 0.78, 12, '#ffe9a6', true);
            label(full(c.sum), W / 2, H * 0.78 + 36, Math.min(34, Math.round(W / 11.5)), 'gold', 'num', null, { age: T, big: true });
            ctx.globalAlpha = 1;
          }
          if (T > c.tLast + 0.4 && T < c.dur - 0.1) {
            const inn = sEase(clamp((T - c.tLast - 0.4) / 0.3, 0, 1)), out = sEase(clamp((T - (c.dur - 0.55)) / 0.4, 0, 1));
            golBand('FELIZ NATAL!', 'GOLLA · SUPORTE DE NATAL', (inn - 1) + out, 0.26);
          }
        }
        ctx.restore();
      }

      function shadow(x, z, r, a) {
        const p = proj(x, 0, z);
        ctx.fillStyle = 'rgba(0, 0, 0, ' + a + ')';
        ctx.beginPath();
        ctx.ellipse(p[0], p[1], r * view.s, r * view.s * SP, 0, 0, 6.283);
        ctx.fill();
      }

      function groundSquare(x, z, r, angle, color) {
        poly(ctx, [0, 1, 2, 3].map(i => {
          const a = angle + i * Math.PI / 2;
          return proj(x + Math.cos(a) * r, 0, z + Math.sin(a) * r);
        }));
        ctx.strokeStyle = color;
        ctx.lineWidth = 2.5;
        ctx.stroke();
      }

      function drawFloor() {
        ctx.fillStyle = '#0d1018';
        ctx.fillRect(0, 0, W, H);
        const X = 8.5, Z = 7.5;
        const edge = () => poly(ctx, [proj(-X, 0, -Z), proj(X, 0, -Z), proj(X, 0, Z), proj(-X, 0, Z)]);
        edge();
        ctx.fillStyle = '#151b2a';
        ctx.fill();
        if (xmasOn() || timers.gfield > 0) {                       // neve no chão
          edge();
          ctx.fillStyle = timers.gfield > 0 ? 'rgba(214, 238, 255, 0.2)' : 'rgba(214, 230, 255, 0.13)';
          ctx.fill();
          ctx.fillStyle = 'rgba(240, 247, 255, 0.2)';
          for (let i = 0; i < 20; i++) {
            const p = proj(((i * 7.13) % 16) - 8, 0, ((i * 5.71) % 14) - 7), r = 0.45 + (i % 5) * 0.22;
            ctx.beginPath();
            ctx.ellipse(p[0], p[1], r * view.s, r * view.s * SP, 0, 0, 6.283);
            ctx.fill();
          }
        }

        ctx.lineWidth = 1;
        ctx.strokeStyle = '#242d46';
        ctx.beginPath();
        for (let x = -8; x <= 8; x++) {
          const a = proj(x, 0, -Z), b = proj(x, 0, Z);
          ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
        }
        for (let z = -7; z <= 7; z++) {
          const a = proj(-X, 0, z), b = proj(X, 0, z);
          ctx.moveTo(a[0], a[1]); ctx.lineTo(b[0], b[1]);
        }
        ctx.stroke();

        const c0 = proj(0, 0, 0);
        ctx.strokeStyle = 'rgba(92, 114, 168, 0.36)';
        ctx.lineWidth = 1.6;
        ctx.beginPath();
        ctx.ellipse(c0[0], c0[1], 3.2 * view.s, 3.2 * view.s * SP, 0, 0, 6.283);
        ctx.stroke();
        ctx.beginPath();
        ctx.ellipse(c0[0], c0[1], 1.1 * view.s, 1.1 * view.s * SP, 0, 0, 6.283);
        ctx.stroke();

        ctx.strokeStyle = '#5a6d9c';
        ctx.lineWidth = 2.2;
        const corners = [[-X, -Z, 1, 1], [X, -Z, -1, 1], [X, Z, -1, -1], [-X, Z, 1, -1]];
        ctx.beginPath();
        for (const [cx, cz, sx, sz] of corners) {
          const p0 = proj(cx, 0, cz), px = proj(cx + sx * 1.1, 0, cz), pz = proj(cx, 0, cz + sz * 1.1);
          ctx.moveTo(px[0], px[1]); ctx.lineTo(p0[0], p0[1]); ctx.lineTo(pz[0], pz[1]);
        }
        ctx.stroke();

        edge();
        ctx.strokeStyle = '#3f4d73';
        ctx.lineWidth = 1.8;
        ctx.stroke();

        if (timers.gfield > 0) {                                    // borda do Campo de Natal
          const k = clamp(Math.min((time - st.golFieldAt) * 3, timers.gfield * 1.2), 0, 1);
          ctx.save();
          ctx.globalAlpha = k;
          ctx.lineWidth = 6;
          ctx.setLineDash([18, 18]);
          ctx.lineDashOffset = -time * 40;
          ctx.strokeStyle = '#e63946'; edge(); ctx.stroke();
          ctx.lineDashOffset = -time * 40 - 18;
          ctx.strokeStyle = '#ffffff'; edge(); ctx.stroke();
          ctx.restore();
        }
      }

      function drawAmbientAndVignette() {
        ctx.fillStyle = 'rgba(155, 182, 240, 0.28)';
        for (const a of ambient) {
          const q = proj(a.x, a.y, a.z);
          ctx.fillRect(q[0], q[1], a.s, a.s);
        }
        const g = ctx.createRadialGradient(W / 2, H / 2, Math.min(W, H) * 0.35, W / 2, H / 2, Math.max(W, H) * 0.78);
        g.addColorStop(0, 'rgba(0,0,0,0)');
        g.addColorStop(1, 'rgba(4,6,12,0.52)');
        ctx.fillStyle = g;
        ctx.fillRect(0, 0, W, H);
      }

      // floreio de dano

      const FL_K = 0.76, FL_W = 800, FL_H = 228, FL_AR = FL_W / FL_H;
      const FL_PAL = {
        crit:  { hi: '#fff6d6', mid: '#ffc15a', lo: '#ff8a1f', tr: '#ff6a3c', leaf: '#ff8fa0', leaf2: '#ffd2c8', glow: '255,150,60' },
        chain: { hi: '#f0fdff', mid: '#7fe8ff', lo: '#1fa6d8', tr: '#3a8dff', leaf: '#7fd0ff', leaf2: '#d8f6ff', glow: '70,200,255' },
        dot:   { hi: '#f4fff0', mid: '#9af08a', lo: '#35b85a', tr: '#2f9f6a', leaf: '#8fe3a8', leaf2: '#e0ffe6', glow: '90,230,120' },
        norm:  { hi: '#ffffff', mid: '#f0dca8', lo: '#e0a040', tr: '#d9785a', leaf: '#f2a8a0', leaf2: '#ffe6dc', glow: '255,205,130' },
        gold:  { hi: '#fffbe0', mid: '#ffe27a', lo: '#e0a020', tr: '#d98a1a', leaf: '#ffd05a', leaf2: '#fff1b8', glow: '255,210,90' },
        mag:   { hi: '#fff0fb', mid: '#ff9ae8', lo: '#c23ad0', tr: '#a1219a', leaf: '#ff8ae0', leaf2: '#ffd9f6', glow: '255,120,230' },
        sil:   { hi: '#ffffff', mid: '#dfe8ff', lo: '#8fa6ff', tr: '#ff6a7a', leaf: '#ff8fa0', leaf2: '#ffe0e6', glow: '170,190,255' }
      };
      const flCache = {};

      function flBez(p0, p1, p2, p3, u) {
        const a = 1 - u, k0 = a * a * a, k1 = 3 * a * a * u, k2 = 3 * a * u * u, k3 = u * u * u;
        return [k0 * p0[0] + k1 * p1[0] + k2 * p2[0] + k3 * p3[0], k0 * p0[1] + k1 * p1[1] + k2 * p2[1] + k3 * p3[1]];
      }
      function flSpiral(cx, cy, r0, r1, a0, turns, dir, n) {
        const pts = [];
        for (let i = 0; i <= n; i++) {
          const u = i / n, a = a0 + dir * turns * 6.2832 * u, r = r0 + (r1 - r0) * u;
          pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r]);
        }
        return pts;
      }

      function flRibbon(c, pts, wfn, fill) {
        const L = [], R = [], n = pts.length;
        for (let i = 0; i < n; i++) {
          const a = pts[Math.max(0, i - 1)], b = pts[Math.min(n - 1, i + 1)];
          let tx = b[0] - a[0], ty = b[1] - a[1];
          const m = Math.hypot(tx, ty) || 1;
          tx /= m; ty /= m;
          const w = wfn(i / (n - 1));
          L.push([pts[i][0] - ty * w, pts[i][1] + tx * w]);
          R.push([pts[i][0] + ty * w, pts[i][1] - tx * w]);
        }
        c.beginPath();
        L.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1]));
        for (let i = n - 1; i >= 0; i--) c.lineTo(R[i][0], R[i][1]);
        c.closePath();
        c.fillStyle = fill;
        c.fill();
      }
      function flLeaf(c, x, y, ang, len, wid, p) {
        c.save();
        c.translate(x, y); c.rotate(ang);
        c.beginPath();
        c.moveTo(0, 0);
        c.quadraticCurveTo(len * 0.45, -wid, len, 0);
        c.quadraticCurveTo(len * 0.45, wid, 0, 0);
        const g = c.createLinearGradient(0, 0, len, 0);
        g.addColorStop(0, p.leaf); g.addColorStop(1, p.leaf2);
        c.fillStyle = g; c.fill();
        c.lineWidth = 1.8; c.strokeStyle = p.tr; c.globalAlpha *= 0.85; c.stroke();
        c.globalAlpha = 1;
        c.beginPath(); c.moveTo(len * 0.08, 0); c.lineTo(len * 0.8, 0);
        c.strokeStyle = p.leaf2; c.lineWidth = 1.2; c.stroke();
        c.restore();
      }

      function makeFlourish(key) {
        const p = FL_PAL[key] || FL_PAL.crit;
        const cv2 = document.createElement('canvas');
        cv2.width = FL_W; cv2.height = FL_H;
        const c = cv2.getContext('2d');
        c.scale(FL_K, FL_K);
        c.lineCap = 'round'; c.lineJoin = 'round';

        const main = [], N = 70;
        for (let i = 0; i <= N; i++) main.push(flBez([105, 118], [330, 48], [560, 182], [868, 126], i / N));
        const hw = u => 2 + 19 * Math.pow(Math.sin(Math.PI * Math.pow(Math.min(1, u), 0.78)), 0.85);

        c.save();
        c.globalCompositeOperation = 'lighter';
        flRibbon(c, main, u => hw(u) * 2.6, 'rgba(' + p.glow + ',0.12)');
        flRibbon(c, main, u => hw(u) * 1.7, 'rgba(' + p.glow + ',0.16)');
        c.restore();

        const strand = (a, b, d, e, w, col, al) => {
          const pts = [];
          for (let i = 0; i <= 50; i++) pts.push(flBez(a, b, d, e, i / 50));
          c.globalAlpha = al;
          flRibbon(c, pts, u => w * Math.sin(Math.PI * Math.min(1, u * 0.96 + 0.02)) + 0.4, col);
          c.globalAlpha = 1;
        };
        strand([140, 152], [330, 182], [560, 208], [770, 168], 5.2, p.tr, 0.55);
        strand([200, 172], [420, 216], [640, 228], [830, 180], 3.4, p.tr, 0.38);
        strand([150, 88], [340, 28], [560, 100], [800, 112], 3.4, p.hi, 0.8);

        const gx = c.createLinearGradient(105, 0, 868, 0);
        gx.addColorStop(0, p.lo); gx.addColorStop(0.3, p.mid); gx.addColorStop(0.72, p.hi); gx.addColorStop(1, '#ffffff');
        c.save();
        c.shadowColor = 'rgba(' + p.glow + ',0.9)'; c.shadowBlur = 16 * GRAF.brilho;
        flRibbon(c, main, hw, gx);
        c.restore();

        const top = main.map(q => [q[0], q[1] - 4]);
        c.globalAlpha = 0.85;
        flRibbon(c, top, u => hw(u) * 0.36, p.hi);
        c.globalAlpha = 0.5;
        const low = main.map(q => [q[0], q[1] + 7]);
        flRibbon(c, low, u => hw(u) * 0.3, p.tr);
        c.globalAlpha = 1;

        const sp1 = flSpiral(80, 94, 27, 5, 0.75, 1.5, 1, 56);
        c.save(); c.shadowColor = 'rgba(' + p.glow + ',0.8)'; c.shadowBlur = 10 * GRAF.brilho;
        flRibbon(c, sp1, u => 9 * (1 - u * 0.78) + 1.4, gx);
        c.restore();

        const tail = [];
        for (let i = 0; i <= 50; i++) tail.push(flBez([112, 126], [52, 158], [28, 226], [88, 268], i / 50));
        c.save(); c.shadowColor = 'rgba(' + p.glow + ',0.8)'; c.shadowBlur = 10 * GRAF.brilho;
        flRibbon(c, tail, u => 10 * Math.sin(Math.PI * (0.12 + u * 0.8)) + 1.4, gx);
        const hook = flSpiral(106, 252, 25, 5, 2.35, 1.1, -1, 40);
        flRibbon(c, hook, u => 7 * (1 - u * 0.75) + 1.2, p.mid);
        c.restore();

        c.save();
        c.globalCompositeOperation = 'lighter';
        const hg = c.createRadialGradient(862, 128, 2, 862, 128, 54);
        hg.addColorStop(0, 'rgba(255,255,255,0.95)'); hg.addColorStop(0.3, 'rgba(255,248,220,0.6)');
        hg.addColorStop(0.65, 'rgba(' + p.glow + ',0.28)'); hg.addColorStop(1, 'rgba(' + p.glow + ',0)');
        c.fillStyle = hg;
        c.beginPath(); c.ellipse(862, 128, 58, 44, 0, 0, 6.2832); c.fill();
        c.restore();

        const stem = [];
        for (let i = 0; i <= 40; i++) stem.push(flBez([872, 118], [912, 76], [944, 62], [986, 8], i / 40));
        flRibbon(c, stem, u => 4.6 * (1 - u * 0.7) + 0.8, p.leaf);
        [[0.16, -1, 62, 17], [0.3, 1, 56, 15], [0.45, -1, 52, 14], [0.6, 1, 46, 12], [0.78, -1, 38, 10], [0.9, 1, 30, 8]].forEach(([u, s, len, wid]) => {
          const q = flBez([872, 118], [912, 76], [944, 62], [986, 8], u);
          const q2 = flBez([872, 118], [912, 76], [944, 62], [986, 8], Math.min(1, u + 0.03));
          const base = Math.atan2(q2[1] - q[1], q2[0] - q[0]);
          flLeaf(c, q[0], q[1], base + s * 0.85, len, wid, p);
        });

        const curlPath = [];
        for (let i = 0; i <= 40; i++) curlPath.push(flBez([856, 138], [906, 170], [938, 206], [918, 232], i / 40));
        flRibbon(c, curlPath, u => 5.5 * (1 - u * 0.4), p.mid);
        const curl = flSpiral(905, 236, 14, 4, 0.2, 1.2, 1, 30);
        flRibbon(c, curl, u => 4.4 * (1 - u * 0.7) + 0.8, p.hi);

        [[940, 132, 4.5], [972, 108, 3.6], [1002, 66, 4.2], [992, 152, 3], [958, 26, 3]].forEach(([x, y, r]) => {
          c.beginPath(); c.arc(x, y, r, 0, 6.2832); c.fillStyle = p.leaf2; c.fill();
        });
        return cv2;
      }

      const flourishSprite = key => flCache[key] || (flCache[key] = makeFlourish(key));

      function flStar(c, x, y, r, rot, a, col) {
        if (a <= 0.02) return;
        c.save();
        c.translate(x, y); c.rotate(rot);
        c.globalAlpha = Math.min(1, a);
        c.fillStyle = col || '#fff';
        c.beginPath();
        for (let i = 0; i < 8; i++) {
          const rr = i % 2 ? r * 0.16 : r, ang = i * Math.PI / 4;
          c.lineTo(Math.sin(ang) * rr, -Math.cos(ang) * rr);
        }
        c.closePath(); c.fill();
        c.restore();
      }
      const FL_SPARKS = [[0.035, 0.14, 1], [0.012, 0.52, 0.62], [0.05, 0.7, 0.5], [0.74, 0.12, 0.58], [0.62, 0.86, 0.42], [0.975, 0.58, 0.52]];

      function drawFlourish(c, x0, y0, w, h, key, age, alpha, mini) {
        if (alpha <= 0.01) return;
        const spr = flourishSprite(key), p = FL_PAL[key] || FL_PAL.crit;
        const rv = clamp(age / 0.28, 0, 1), e = 1 - Math.pow(1 - rv, 3);
        c.save();
        c.globalAlpha *= alpha;
        if (rv < 1) { c.beginPath(); c.rect(x0 - 2, y0 - 6, w * (0.06 + 0.97 * e), h + 12); c.clip(); }
        c.drawImage(spr, x0, y0, w, h);
        c.restore();

        c.save();
        c.globalCompositeOperation = 'lighter';

        if (rv < 1) {
          const hx = x0 + w * (0.1 + 0.73 * e), hy = y0 + h * 0.42, rad = h * 0.55;
          const g = c.createRadialGradient(hx, hy, 1, hx, hy, rad);
          g.addColorStop(0, 'rgba(255,255,255,' + (0.95 * alpha) + ')');
          g.addColorStop(0.35, 'rgba(' + p.glow + ',' + (0.5 * alpha) + ')');
          g.addColorStop(1, 'rgba(' + p.glow + ',0)');
          c.fillStyle = g;
          c.fillRect(hx - rad, hy - rad, rad * 2, rad * 2);
        }

        const sw = (age - 0.2) / 0.42;
        if (sw > 0 && sw < 1) {
          const sx = x0 + w * (0.08 + 0.76 * sw), bw = w * 0.07;
          c.save();
          c.beginPath(); c.rect(sx - bw, y0 - 4, bw * 2, h + 8); c.clip();
          c.globalAlpha = 0.85 * alpha * Math.sin(Math.PI * sw);
          c.drawImage(spr, x0, y0, w, h);
          c.restore();
        }

        if (!mini) {
          const fade = clamp(alpha, 0, 1), sr = Math.max(5, h * 0.2);
          for (let i = 0; i < FL_SPARKS.length; i++) {
            const s = FL_SPARKS[i];
            const tw = Math.max(0, Math.sin(age * 10 + i * 1.9));
            flStar(c, x0 + w * s[0], y0 + h * s[1], sr * s[2] * (0.5 + tw * 0.7), age * 0.8 + i, tw * tw * fade * 0.95, '#fff6dc');
          }
        }
        c.restore();
      }

      const PALS = {
        crit:  { g: ['#fffaf4', '#ffd2c8', '#f2727f', '#b3203f'], out: '#4a0f20', halo: '255,90,110', edge: 'rgba(255,110,130,0.75)' },
        chain: { g: ['#f4feff', '#aef1ff', '#3dbbea', '#136aa0'], out: '#06304a', halo: '60,200,255', edge: 'rgba(90,220,255,0.7)' },
        dot:   { g: ['#f6fff8', '#bdf6d0', '#42c48c', '#157a52'], out: '#06352a', halo: '70,230,140', edge: 'rgba(110,240,170,0.7)' },
        norm:  { g: ['#ffffff', '#f7efe6', '#dccdbd', '#a8927a'], out: '#2e2230', halo: '255,225,190', edge: 'rgba(255,205,160,0.6)' },
        gold:  { g: ['#fffbe6', '#ffe58c', '#eaa826', '#9a5a08'], out: '#4a2c05', halo: '255,200,70', edge: 'rgba(255,215,100,0.75)' },
        mag:   { g: ['#fff2fc', '#ffb6ee', '#d04ad6', '#7a1a86'], out: '#4a0a46', halo: '255,110,230', edge: 'rgba(255,140,240,0.75)' },
        sil:   { g: ['#ffffff', '#e6edff', '#9fb4ff', '#4a5fd0'], out: '#10163a', halo: '150,175,255', edge: 'rgba(170,190,255,0.75)' }
      };

      function numLabel(str, x, y, size, key, c, fx) {
        const p = PALS[key] || PALS.norm;
        if (save.opts.numFont === 'simple') {

          size = Math.round(size * 0.9);
          c.font = '800 ' + size + 'px ' + FONT;
          c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round';
          const sw = c.measureText(str).width, sx = clamp(x, sw / 2 + 8, Math.max(sw / 2 + 8, W - sw / 2 - 8));
          c.lineWidth = Math.max(3, size * 0.2); c.strokeStyle = p.out; c.strokeText(str, sx, y);
          c.fillStyle = p.g[1]; c.fillText(str, sx, y);
          return;
        }
        size = Math.round(size * 0.86);
        c.font = 'italic 800 ' + size + 'px ' + NUMFONT;
        c.textAlign = 'center'; c.textBaseline = 'alphabetic'; c.lineJoin = 'round'; c.miterLimit = 2;
        const w = c.measureText(str).width, cx = clamp(x, w / 2 + 8, Math.max(w / 2 + 8, W - w / 2 - 8));

        if (fx && size >= 11) {
          const mini = !!fx.mini;
          const fh = size * (fx.big ? 1.45 : 1.1) * (mini ? 0.68 : 1);
          const fw = clamp(w * 1.5 + size * 0.9, fh * FL_AR * 0.8, fh * FL_AR * 1.7);

          drawFlourish(c, cx - fw / 2, y + size * 0.5 - fh * 0.42, fw, fh, FL_PAL[key] ? key : 'crit', fx.age, mini ? 0.62 : 1, mini);
        }

        c.lineWidth = size * 0.36; c.strokeStyle = 'rgba(' + p.halo + ',0.14)'; c.strokeText(str, cx, y);
        c.lineWidth = size * 0.24; c.strokeStyle = 'rgba(' + p.halo + ',0.24)'; c.strokeText(str, cx, y);

        c.lineWidth = Math.max(2.4, size * 0.115);
        c.strokeStyle = p.out; c.strokeText(str, cx, y);

        const g = c.createLinearGradient(0, y - size * 0.78, 0, y + size * 0.08);
        g.addColorStop(0, p.g[0]); g.addColorStop(0.42, p.g[1]); g.addColorStop(0.72, p.g[2]); g.addColorStop(1, p.g[3]);
        c.fillStyle = g; c.fillText(str, cx, y);

        c.lineWidth = Math.max(0.9, size * 0.035); c.strokeStyle = p.edge; c.strokeText(str, cx, y);

        if (fx && fx.age < 0.42) {
          const gp = clamp(fx.age / 0.34, 0, 1), gx = cx - w / 2 - size * 0.4 + (w + size * 0.8) * gp, gw = size * 1.1;
          const gl = c.createLinearGradient(gx - gw, 0, gx + gw, 0);
          gl.addColorStop(0, 'rgba(255,255,255,0)'); gl.addColorStop(0.5, 'rgba(255,255,255,0.9)'); gl.addColorStop(1, 'rgba(255,255,255,0)');
          c.fillStyle = gl; c.fillText(str, cx, y);
        }
      }

      function label(str, x, y, size, color, italic, c, fx) {
        c = c || ctx;
        if (italic === 'num') return numLabel(str, x, y, size, color, c, fx);
        c.font = (italic ? 'italic ' : '') + '700 ' + size + 'px ' + FONT;
        c.textAlign = 'center';
        c.textBaseline = 'alphabetic';
        c.lineJoin = 'round';
        const w = c.measureText(str).width;
        const cx = clamp(x, w / 2 + 8, Math.max(w / 2 + 8, W - w / 2 - 8));
        c.lineWidth = Math.max(3, size * 0.2);
        c.strokeStyle = 'rgba(8, 9, 16, 0.9)';
        c.strokeText(str, cx, y);
        c.fillStyle = color;
        c.fillText(str, cx, y);
      }

      function zoomAmount() {
        if (!cine || cine.kind !== 'nox') return 0;
        return cine.t < 0.3 ? ease(cine.t / 0.3) : cine.t < 1.05 ? 1 : cine.t < 1.3 ? 1 - ease((cine.t - 1.05) / 0.25) : 0;
      }
      function barAmount() {
        if (cine && (cine.kind === 'sil' || cine.kind === 'kit' || cine.kind === 'gol')) return clamp(Math.min(cine.t / 0.3, (cine.dur - cine.t) / 0.3), 0, 1);
        if (!cine || cine.kind !== 'nox') return 0;
        return cine.t < 0.2 ? cine.t / 0.2 : cine.t < 1.7 ? 1 : Math.max(0, (2 - cine.t) / 0.3);
      }

      function setView() {
        if (cine && cine.kind === 'sil') { silverCam(); return 0; }
        if (cine && cine.kind === 'kit') { kitCam(); return 0; }
        if (cine && cine.kind === 'gol') { golCam(); return 0; }
        view.rot = 0; view.cr = 1; view.sr = 0;
        const k = zoomAmount();
        view.x = lerp(cam.x, player.x, k);
        view.z = lerp(cam.z, player.z, k);
        view.y = 0.65 * k;
        view.s = S * (1 + 2.1 * k);
        view.oy = lerp(originY, 0.5, k);
        return k;
      }

      function drawCloseBackdrop(k) {
        ctx.fillStyle = 'rgba(5, 7, 18, ' + 0.86 * k + ')';
        ctx.fillRect(0, 0, W, H);
        const p = proj(player.x, player.y + 0.55, player.z);
        ctx.save();
        ctx.globalAlpha = k;
        ctx.translate(p[0], p[1]);
        ctx.rotate(-0.35);
        ctx.fillStyle = 'rgba(79, 141, 255, 0.32)';
        ctx.fillRect(-W * 1.4, -H * 0.11, W * 2.8, H * 0.22);
        ctx.fillStyle = '#cfe0ff';
        ctx.fillRect(-W * 1.4, -H * 0.11 - 4, W * 2.8, 3);
        ctx.fillRect(-W * 1.4, H * 0.11, W * 2.8, 3);
        ctx.restore();
      }

      function drawCracks() {
        if (crackT <= 0) return;
        const a = Math.min(1, crackT * 1.3);
        const tgt = getPrimaryTarget();
        const c = proj(tgt.x, 1.0, tgt.z);
        ctx.save();
        ctx.globalAlpha = a;
        ctx.strokeStyle = '#ffe9a6';
        ctx.lineWidth = 2.5;
        for (let i = 0; i < 10; i++) {
          const ang = i * 0.628 + 0.2;
          ctx.beginPath();
          ctx.moveTo(c[0], c[1]);
          let r = 0;
          for (let s = 1; s <= 4; s++) {
            r += 48 + (i % 3) * 18;
            const jitter = (s % 2 ? 1 : -1) * 0.14;
            ctx.lineTo(c[0] + Math.cos(ang + jitter) * r, c[1] + Math.sin(ang + jitter) * r);
          }
          ctx.stroke();
        }
        ctx.restore();
      }

      function drawPop(p) {
        const tgt = getPrimaryTarget();
        const who = p.who === 'dummy' ? proj(tgt.x, 0, tgt.z) : proj(player.x, player.y, player.z);
        const y = who[1] + (p.who === 'dummy' ? 40 : 34) - Math.min(1, p.t * 5) * 6;
        ctx.globalAlpha = p.t > 0.8 ? Math.max(0, (1.1 - p.t) / 0.3) : 1;
        ctx.beginPath();
        ctx.arc(who[0], y, 15, 0, 6.283);
        ctx.fillStyle = 'rgba(14, 18, 28, 0.92)';
        ctx.fill();
        ctx.lineWidth = 2;
        ctx.strokeStyle = EFFECTS[p.id].c;
        ctx.stroke();
        if (iconImg[p.id] && iconImg[p.id].complete) ctx.drawImage(iconImg[p.id], who[0] - 10, y - 10, 20, 20);
        ctx.globalAlpha = 1;
      }

      function drawChainLinks() {
        const tgt = getPrimaryTarget();
        const pPos = proj(player.x, player.y + 0.6, player.z);
        const tPos = proj(tgt.x, 0.9, tgt.z);

        ctx.save();
        ctx.lineCap = 'round';

        if (st.lyraField > 0) {
          const ls = lyraSpot(), lPos = proj(ls.x, ls.y + 0.3, ls.z);
          ctx.strokeStyle = 'rgba(56, 232, 255, 0.55)';
          ctx.lineWidth = 2.5;
          ctx.setLineDash([7, 5]);
          ctx.beginPath();
          ctx.moveTo(lPos[0], lPos[1]); ctx.lineTo(pPos[0], pPos[1]);
          ctx.moveTo(lPos[0], lPos[1]); ctx.lineTo(tPos[0], tPos[1]);
          ctx.stroke();
        }

        for (const fa of fieldActors) {
          const fPos = proj(fa.x, fa.y + 0.6, fa.z);
          ctx.strokeStyle = ROSTER[fa.who].color;
          ctx.globalAlpha = 0.45;
          ctx.lineWidth = 2;
          ctx.setLineDash([5, 5]);
          ctx.beginPath();
          ctx.moveTo(fPos[0], fPos[1]); ctx.lineTo(pPos[0], pPos[1]);
          ctx.stroke();
        }
        ctx.restore();
      }

      function draw() {
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        ox = shake ? rnd(-1, 1) * shake * 9 * GRAF.tremor : 0;
        oy = shake ? rnd(-1, 1) * shake * 9 * GRAF.tremor : 0;
        const zoom = setView();
        const sk = !!cine && cine.kind === 'sil', kk = !!cine && cine.kind === 'kit', gk = !!cine && cine.kind === 'gol', sc = sk || kk || gk;

        ctx.fillStyle = '#0d1018'; ctx.fillRect(0, 0, W, H);
        const roll = (kk || gk) ? (cine.roll || 0) : 0;
        if (roll) { const zr = 1 + Math.abs(roll) * 1.9; ctx.translate(W / 2, H / 2); ctx.rotate(roll); ctx.scale(zr, zr); ctx.translate(-W / 2, -H / 2); }
        drawFloor();
        if (sk) silverCineGround();
        if (kk) kitCineGround();
        if (gk) golCineGround();
        if (dim > 0) { ctx.fillStyle = 'rgba(5, 3, 10, ' + Math.min(0.55, dim * 1.4) + ')'; ctx.fillRect(0, 0, W, H); }
        if (zoom > 0) drawCloseBackdrop(zoom);

        const close = zoom > 0.55, color = ROSTER[st.active].color, tgt = getPrimaryTarget();
        if (!close && !sc) {
          for (const e of enemies) if (e.alive) shadow(e.x, e.z, e.r, 0.42);
          drawChainLinks();
        }
        if (!sc) shadow(player.x, player.z, 0.72 * (1 - Math.min(0.5, player.y * 0.12)), 0.42);
        for (const fa of fieldActors) shadow(fa.x, fa.z, 0.72, 0.32);

        if (!zoom && !sc) {
          if (timers.fury > 0 || timers.eye > 0) groundSquare(player.x, player.z, 1.05, time * 1.6, 'rgba(255,197,61,.85)');
          if (timers.apo > 0) groundSquare(player.x, player.z, 1.35, -time * 2.2, 'rgba(255,230,150,.9)');
          if (timers.chain > 0 || st.lyraField > 0) groundSquare(player.x, player.z, 1.25, time * 2.4, st.lyraField > 0 ? 'rgba(56,232,255,.9)' : 'rgba(232,168,72,.85)');
          if (timers.brk > 0 || timers.mark > 0) groundSquare(tgt.x, tgt.z, 1.65, -time * 1.2, 'rgba(169,116,255,.85)');
          if (timers.kVuln > 0) groundSquare(tgt.x, tgt.z, 1.9, time * 2.1, 'rgba(255,42,109,.85)');
        }

        for (const r of rings) {
          const p = r.t / r.dur, c = proj(r.x, 0, r.z), rad = Math.max(0.05, r.r1 * (1 - Math.pow(1 - p, 3)));
          ctx.globalAlpha = 1 - p;
          ctx.strokeStyle = r.color;
          ctx.lineWidth = r.width * (1 - p * 0.6);
          ctx.beginPath();
          ctx.ellipse(c[0], c[1], rad * view.s, rad * view.s * SP, 0, 0, 6.283);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        const yaw = cine && cine.kind === 'nox' && !cine.hit ? cine.yaw - 0.5 + cine.t * 0.75
          : player.yaw + (player.spin > 0 ? player.spin / 0.36 * 6.283 : 0);
        const isIdle = !player.moving && !player.dash && !player.jump && player.spin <= 0 && !st.activeFieldAct;
        const bodies = [];

        if (st.activeFieldAct && st.activeFieldAct.who === st.active && st.activeFieldAct.pillarH > 0.05) {
          const a = st.activeFieldAct;
          bodies.push({ z: a.z - 0.02, f: () => drawBox(ctx, proj, a.x, 0, a.z, 1.05, a.pillarH, 1.05, a.yaw, '#b87a3d', 0.05, 0.95) });
        }

        if (!sc || (gk && cine.id === 'fin')) bodies.push({
          z: player.z,
          f: () => drawFighter(ctx, proj, st.active, player.x, player.y, player.z, 1.05, yaw, {
            squash: player.bump,
            idle: isIdle,
            moving: player.moving,
            air: !!(player.jump || player.dash),
            swing: player.swing,
            spinAng: st.activeFieldAct && st.activeFieldAct.who === st.active ? st.activeFieldAct.spinAng : 0,
            aiming: st.active === 'zah' && !!st.activeFieldAct,
            pose: st.active === 'sil' ? silPose() : st.active === 'kit' ? kitPoseNow() : st.active === 'gol' ? golPoseNow() : null,
            bombs: st.active === 'kit' ? kitOrbits() : undefined
          })
        });

        if (!close) {
          for (const fa of fieldActors) {
            if (fa.pillarH > 0.05) {
              bodies.push({ z: fa.z - 0.02, f: () => drawBox(ctx, proj, fa.x, 0, fa.z, 1.05, fa.pillarH, 1.05, fa.yaw, '#b87a3d', 0.1, 0.82) });
            }
            bodies.push({
              z: fa.z,
              f: () => drawFighter(ctx, proj, fa.who, fa.x, fa.y, fa.z, 1.05, fa.yaw, { alpha: 0.88, aiming: true, glow: 0.35, spinAng: fa.spinAng })
            });
          }

          if (st.lyraField > 0 && st.active !== 'lyr') {
            const ls = lyraSpot();
            bodies.push({ z: ls.z, f: () => drawFighter(ctx, proj, 'lyr', ls.x, ls.y, ls.z, 0.72, time * 1.5, { alpha: 0.92 }) });
          }

          if (st.bar && st.active !== 'kit') {
            const ks = kitSpot();
            bodies.push({ z: ks.z, f: () => drawFighter(ctx, proj, 'kit', ks.x, ks.y, ks.z, 0.72, time * 1.5, { alpha: 0.92, bombs: kitOrbits(), pose: { k: ['slashA', 'slashB'][Math.floor(time / 0.28) % 2], p: (time / 0.28) % 1 } }) });
          }
          for (const e of enemies) {
            if (!e.alive) continue;
            const jitter = e.shake ? Math.sin(performance.now() / 14) * e.shake * 0.18 : 0;
            bodies.push({
              z: e.z, x: e.x,
              f: () => drawCube(ctx, proj, e.x + jitter, 0, e.z, e.size || 1.7, e.yaw, e.col || '#a9b2c6', e.flash * 0.75, 1, e.shake * 0.5, { type: 'dummy' })
            });
          }

          for (const g of ghosts) {
            bodies.push({ z: g.z, f: () => drawFighter(ctx, proj, g.id, g.x, 0, g.z, 1.05, g.yaw, { alpha: 0.38 * (1 - g.t / 0.25) }) });
          }
          if (inTeam('iri') && st.active !== 'iri') {
            const s = irisSpot();
            bodies.push({ z: s.z, f: () => drawCube(ctx, proj, s.x, s.y, s.z, 0.46, time * 1.8, ROSTER.iri.color) });
          }
          if (timers.garden > 0) {
            for (let i = 0; i < 4; i++) {
              const a = time * 1.3 + i * Math.PI / 2, x = tgt.x + Math.cos(a) * 2.3, z = tgt.z + Math.sin(a) * 2.3;
              bodies.push({ z, f: () => drawCube(ctx, proj, x, 0.15 + Math.sin(time * 4 + i) * 0.1, z, 0.28, a * 2, i % 2 ? '#ff7ac3' : '#ffc4e4') });
            }
          }
        }
        if (!close && (!sc || gk)) {
          if (xmasOn()) TREES.slice(0, gfx.q === 'baixa' ? 6 : TREES.length).forEach(([tx, tz, ts]) => bodies.push({ z: tz, x: tx, f: () => drawTree(ctx, proj, tx, tz, ts) }));
          if (timers.gfield > 0) {
            const age0 = time - st.golFieldAt;
            ELVES.slice(0, gfx.q === 'baixa' ? 8 : ELVES.length).forEach(([ex, ez], i) => {
              const k = clamp(Math.min(age0 * 2.2 - i * 0.05, timers.gfield * 1.5), 0, 1);
              if (k <= 0.02) return;
              bodies.push({ z: ez, x: ex, f: () => drawElf(ctx, proj, ex, ez, 0.72, Math.atan2(-ex, -ez), i, k) });
            });
          }
          for (const o of orns) bodies.push({ z: o.z, x: o.x, f: () => { drawCube(ctx, proj, o.x, o.y, o.z, o.s, o.t * 3, o.color, 0.2, 1); drawCube(ctx, proj, o.x, o.y + o.s, o.z, o.s * 0.3, 0, '#ffd84d', 0.1, 1); } });
          for (const gf of gifts) {
            const p = gf.t / gf.dur, gx = lerp(gf.x0, gf.x1, p), gz = lerp(gf.z0, gf.z1, p), gy = lerp(gf.y0, 0.9, p) + Math.sin(Math.PI * p) * 3.2;
            bodies.push({ z: gz, x: gx, f: () => drawGift(ctx, proj, gx, gy, gz, gf.s, gf.s * 0.5, gf.yaw + p * 6, gf.color, gf.rib, 1) });
          }
          if (st.gol) {
            const g = st.gol, w = golTower(), gs = golSpot();
            bodies.push({ z: w.z, x: w.x, f: () => {
              shadow(w.x, w.z, 0.6, 0.35);
              for (let i = 0; i < g.n; i++) {
                const age = g.t - g.born[i], drop = age < 0.3 ? Math.pow(1 - age / 0.3, 2) * 1.6 : 0;
                drawGift(ctx, proj, w.x + Math.sin(i * 12.9) * 0.07, GIFT_Y[i] + drop, w.z + Math.cos(i * 7.7) * 0.07, giftSize(i), giftSize(i) * 0.5, i * 0.9, GOL_COLORS[i % 5], giftRib(i), 1);
              }
            } });
            bodies.push({ z: gs.z, x: gs.x, f: () => drawFighter(ctx, proj, 'gol', gs.x, 0, gs.z, 0.85, Math.atan2(w.x - gs.x, w.z - gs.z), { pose: { k: 'toss', p: (time % 0.6) / 0.6 } }) });
          }
          if (timers.gvuln > 0) drawPortal(tgt);
        }
        if (sk) silverCineBodies(bodies);
        if (kk) kitCineBodies(bodies);
        if (gk) golCineBodies(bodies);
        bodies.sort((a, b) => bodyDepth(a) - bodyDepth(b)).forEach(b => b.f());
        if (sk) silverCineFx();
        if (kk) kitCineFx();
        if (gk) golCineFx();

        ctx.lineCap = 'round';
        for (const b of beams) {
          const p = b.t / b.dur;
          const q0 = proj(b.x0, b.y0, b.z0), q1 = proj(b.x1, b.y1, b.z1);
          ctx.globalAlpha = 1 - p;
          ctx.strokeStyle = b.color;
          ctx.lineWidth = Math.max(1, b.width * (1 - p * 0.7));
          ctx.beginPath();
          ctx.moveTo(q0[0], q0[1]); ctx.lineTo(q1[0], q1[1]);
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        for (const o of orbs) {
          const p = o.t / o.dur;
          drawCube(ctx, proj, lerp(o.x, tgt.x, p), lerp(o.y, 0.7, p) + Math.sin(p * Math.PI) * 1.2, lerp(o.z, tgt.z, p), 0.34, p * 9, o.color, 0.25);
        }

        if (!close) {
          for (const p of parts) {
            const q = proj(p.x, p.y, p.z), s = p.s * view.s * (1 - p.t / p.life);
            ctx.fillStyle = p.color;
            ctx.fillRect(q[0] - s / 2, q[1] - s / 2, s, s);
          }
        }

        for (const s of slashes) {
          const p = s.t / s.dur;
          ctx.globalAlpha = 1 - p;
          ctx.strokeStyle = s.color;
          ctx.beginPath();
          if (s.type === 'arc') {
            ctx.lineWidth = 8 * (1 - p * 0.5);
            const span = 2.8 * Math.min(1, p * 2.2);
            for (let i = 0; i <= 14; i++) {
              const a = s.a0 + (s.dir > 0 ? span * i / 14 : 2.8 - span * i / 14);
              const q = proj(s.tx + Math.sin(a) * s.r, s.h, s.tz + Math.cos(a) * s.r);
              i ? ctx.lineTo(q[0], q[1]) : ctx.moveTo(q[0], q[1]);
            }
          } else {
            const c = proj(s.tx, 0.9, s.tz), l = s.len * view.s / 2 * Math.min(1, 0.35 + p * 2);
            const cx = c[0] - Math.sin(s.a) * s.shift, cy = c[1] + Math.cos(s.a) * s.shift;
            ctx.lineWidth = s.width * (1 - p);
            ctx.moveTo(cx - Math.cos(s.a) * l, cy - Math.sin(s.a) * l);
            ctx.lineTo(cx + Math.cos(s.a) * l, cy + Math.sin(s.a) * l);
          }
          ctx.stroke();
          ctx.globalAlpha = 1;
        }

        if (!zoom) { drawSnow(); drawAmbientAndVignette(); }
        drawCracks();

        const pf = proj(player.x, 0, player.z), df = proj(tgt.x, 0, tgt.z);
        if (!zoom && !sc) {
          label(ROSTER[st.active].name, pf[0], pf[1] + 0.72 * S * SP + 14, 11, color);
          label(tgt.name, df[0], df[1] + 1.15 * S * SP + 14, 11, '#c3cbdd');
          pops.forEach(drawPop);
          if (st.gol) {
            const w = golTower(), q = proj(w.x, 0, w.z);
            label('REGISTRADO · ' + Math.ceil(st.gol.dur - st.gol.t) + 's', q[0], q[1] + 18, 12, '#ffe9a6');
            label(short(st.gol.rec), q[0], q[1] + 40, 20, '#ffd84d', true);
          }
          for (const co of callouts) {
            const q = proj(co.x, co.y, co.z);
            const p = co.t / co.dur;
            ctx.globalAlpha = p > 0.65 ? (1 - p) / 0.35 : 1;
            label(co.text, q[0], q[1] - p * 28, 14, co.color, true);
            ctx.globalAlpha = 1;
          }
        }

        const scale = clamp(W / 420, 0.82, 1.15);
        if (!close) {
          for (const n of [...nums].sort((a, b) => a.top - b.top)) {
            const head = proj(n.tx, 2, n.tz);
            const p = n.t / n.life;
            const size = n.size * scale * (1 + Math.max(0, 0.12 - n.t) * 5);
            const y = Math.max(size + 6, head[1] + n.oy - p * 42);
            ctx.globalAlpha = p > 0.7 ? (1 - p) / 0.3 : 1;
            let col = n.pk;
            if (n.capped) col = Math.floor(n.t * 14) % 2 ? 'norm' : 'gold';
            if (n.brokenCap) col = ['norm', 'gold', 'mag'][Math.floor(n.t * 18) % 3];
            label(n.text, head[0] + n.ox, y, Math.round(size), col, 'num', null, { age: n.t, big: !!n.top, mini: !!n.dot && !n.top });
            if (n.brokenCap) label('OVERBREAK!', head[0], y - size - 4, 15, 'gold', 'num');
            else if (n.capped) label('TETO DE DANO!', head[0], y - size - 2, 14, 'crit', 'num');
            ctx.globalAlpha = 1;
          }
        }

        if (banner && !(cine && cine.t < 1.3)) {
          const a = Math.min(1, banner.t * 5) * (banner.t > 2.3 ? Math.max(0, (2.8 - banner.t) * 2) : 1);
          const y = Math.min(H * 0.66, df[1] + 1.15 * S * SP + 78);
          ctx.globalAlpha = a;
          ctx.fillStyle = banner.ob ? 'rgba(26, 12, 8, 0.9)' : 'rgba(10, 8, 16, 0.84)';
          ctx.fillRect(0, y - 30, W, 86);
          ctx.fillStyle = banner.ob ? '#ffd84d' : color;
          ctx.fillRect(0, y - 30, W, 2);
          ctx.fillRect(0, y + 54, W, 2);
          label(banner.title, W / 2, y - 9, 13, banner.ob ? '#ffe9a6' : '#dfe5f5');
          label(full(banner.value), W / 2, y + 24, Math.min(34, Math.round(W / 11.5)), 'gold', 'num', null, { age: banner.t, big: true });
          ctx.globalAlpha = 1;
        }

        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        if (gk) golCineOverlay();
        const bars = barAmount();
        if (bars > 0) {
          const h = H * 0.12 * bars;
          ctx.fillStyle = '#000';
          ctx.fillRect(0, 0, W, h);
          ctx.fillRect(0, H - h, W, h);
        }
        if (flash > 0) {
          ctx.fillStyle = 'rgba(255, 240, 225, ' + flash * 0.45 * GRAF.flash + ')';
          ctx.fillRect(0, 0, W, H);
        }
      }

      /* ---------- palco dos menus ----------
         Um personagem (ou o time) por tela. Ao trocar de tela o anterior sai deslizando e o novo entra girando,
         e a cor da tela (--tela) passa a ser a cor do personagem. Só desenha: não mexe em nenhuma regra. */
      const PALCO = {
        menu:     { ids: () => save.team.slice(0, 3), modo: 'linha', de: 'b' },
        news:     { ids: () => ['sil'], de: 'l' },
        gacha:    { ids: () => ['iri'], de: 'l' },
        team:     { ids: () => save.team.slice(0, 3), modo: 'pilha', de: 'l' },
        conta:    { ids: () => ['lyr'], de: 'l' },
        correio:  { ids: () => ['vel'], de: 'l' },
        missoes:  { ids: () => ['buf'], de: 'l' },
        ranking:  { ids: () => ['zah'], de: 'l' },
        build:    { ids: () => ['kit'], de: 'l' },
        modes:    { ids: () => ['kai'], de: 'l' },
        bosspick: { ids: () => ['atk'], de: 'l' },
        result:   { ids: () => ['sil'], de: 'b' },
        options:  { ids: () => ['nox'], de: 'l' },
        credits:  { ids: () => ['kit', 'sil'], modo: 'pilha', de: 'l' }
      };
      const palco = { nome: null, atores: [], px: 0 };
      const easeBack = x => { x = clamp(x, 0, 1); const c1 = 1.5, c3 = c1 + 1; return 1 + c3 * Math.pow(x - 1, 3) + c1 * Math.pow(x - 1, 2); };
      const easeIn = x => { x = clamp(x, 0, 1); return x * x * x; };
      function palcoIr(nome) {
        const agora = performance.now() / 1000;
        palco.atores.forEach(a => { if (!a.saindo) { a.saindo = true; a.t1 = agora; } });
        palco.nome = nome;
        const cfg = PALCO[nome];
        if (!cfg || nome === 'play') return;
        const ids = cfg.ids().filter(id => ROSTER[id]);
        ids.forEach((id, i) => palco.atores.push({ id, i, n: ids.length, cfg, t0: agora + i * 0.09, saindo: false }));
        if (ids.length) {
          const lider = ids.length > 1 ? ids[Math.floor(ids.length / 2)] : ids[0];
          root.style.setProperty('--tela', ROSTER[lider].color);
          root.dataset.char = lider;
        }
      }
      addEventListener('pointermove', e => { palco.px = (e.clientX / Math.max(1, W)) - 0.5; }, { passive: true });

      function drawPalco(t) {
        ctx.setTransform(DPR, 0, 0, DPR, 0, 0);
        ctx.clearRect(0, 0, W, H);
        const agora = performance.now() / 1000;
        const land = W > H;
        palco.atores = palco.atores.filter(a => !(a.saindo && agora - a.t1 > 0.5));
        // quem sai desenha primeiro (fica atrás)
        const ordem = palco.atores.slice().sort((p, q) => (q.saindo ? 1 : 0) - (p.saindo ? 1 : 0));
        ordem.forEach(a => {
          const cfg = a.cfg, linha = cfg.modo === 'linha', pilha = cfg.modo === 'pilha';
          const entrou = clamp((agora - a.t0) / 0.75, 0, 1);
          const e = a.saindo ? 1 - easeIn((agora - a.t1) / 0.4) : easeBack(entrou);
          const v = 1 - e;                        // 1 = fora da tela, 0 = no lugar
          if (!a.saindo && agora < a.t0) return;
          // posição base (pés) e escala
          let cx, by, s, size = 1.2, alpha = a.saindo ? clamp(e + 0.1, 0, 1) : clamp(entrou * 3, 0, 1);
          if (land) {
            s = H * (linha ? 0.15 : 0.19);
            if (linha) { cx = W * (0.435 + (a.i - (a.n - 1) / 2) * 0.1); by = H * (a.i === Math.floor(a.n / 2) ? 0.86 : 0.82); if (a.n > 1 && a.i === Math.floor(a.n / 2)) size = 1.4; }
            else if (pilha) { cx = W * (0.1 + a.i * 0.085); by = H * (0.88 - a.i * 0.08); s = H * (0.17 - a.i * 0.015); }
            else { cx = W * 0.2; by = H * 0.88; }
          } else {
            s = W * (linha ? 0.1 : 0.16);
            if (linha) { cx = W * (0.7 + (a.i - (a.n - 1) / 2) * 0.17); by = H * (a.i === Math.floor(a.n / 2) ? 0.17 : 0.155); s = W * 0.075; size = 1.15; }
            else if (pilha) { cx = W * (0.6 + a.i * 0.12); by = H * (0.27 - a.i * 0.02); s = W * (0.14 - a.i * 0.015); }
            else { cx = W * 0.74; by = H * 0.3; }
          }
          if (ROSTER[a.id].kit || ROSTER[a.id].sil || ROSTER[a.id].zah || ROSTER[a.id].kai) s *= 1.5;   // modelos detalhados são mais baixos que os cubos
          let dx = 0, dy = 0, giro = 0;
          const de = cfg.de;
          if (de === 'l') { dx = -W * 0.55 * v; giro = -v * 4.2; }
          else if (de === 'r') { dx = W * 0.55 * v; giro = v * 4.2; }
          else { dy = H * 0.55 * v; giro = v * 3.1; }
          if (a.saindo) { dx = -dx * 0.6; giro = -giro * 0.4; }
          const flutua = Math.sin(t * 2 + a.i * 1.7) * 0.1;
          const yaw = (land ? 0.55 : 0.4) + giro + Math.sin(t * 0.7 + a.i * 2) * 0.3 + palco.px * 0.9;
          ctx.save();
          ctx.globalAlpha = alpha;
          const px = cx + dx, py = by + dy;
          ctx.fillStyle = 'rgba(0,0,0,.34)';
          ctx.beginPath(); ctx.ellipse(px, py + s * 0.04, s * size * 0.7 * (1 - flutua * 0.6), s * size * 0.2, 0, 0, 6.283); ctx.fill();
          drawFighter(ctx, miniProj(px, py, s), a.id, 0, 0.12 + flutua, 0, size, yaw, { show: true, idle: true });
          ctx.restore();
        });
      }

      // navega\u00e7\u00e3o & \u00edcones
      let screen = 'menu';
      let activeBanner = 'praga';
      let liveHook = null;

      const newsBanner = () => bannerList.find(b => b.featured && b.featured.length && isFinite(b.endMs)) || bannerList[0];
      const shortTitle = b => b.title.replace(/^Banner:\s*/i, '');
      function paintNews(cv, b, t) {
        const [c, w, h] = fitCanvas(cv);
        if (!w || !h) return;
        const ids = b.pool.slice().sort((p, q) => (b.featured || []).includes(q) - (b.featured || []).includes(p)).slice(0, 3);
        const s = Math.min(w / (ids.length * 2 + 0.6), h / 3.2);
        ids.forEach((id, i) => {
          const cx = w / 2 + (i - (ids.length - 1) / 2) * s * 2;
          drawFighter(c, miniProj(cx, h * 0.72, s), id, 0, 0.1 + Math.sin(t * 2 + i * 2) * 0.08, 0, 1.1, 0.5, { show: true });
        });
      }
      function drawNewsCard(t) {
        const b = newsBanner();
        const n = Live.anns().find(a => a.img), im = $('newsImg');
        $('newsName').textContent = n ? n.title : shortTitle(b);
        const src = n ? n.img : b.img;
        im.hidden = !src; $('newsCv').hidden = !!src;
        if (src) { if (im.getAttribute('src') !== src) im.src = src; } else paintNews($('newsCv'), b, t);
      }
      let newsShown = null, filtro = 'tudo';
      ['tudo', ...Object.keys(TXT.tipos)].forEach(k => {
        const b = document.createElement('button'); b.type = 'button'; b.className = 'btab' + (k === 'tudo' ? ' on' : ''); b.textContent = TXT.tipos[k] || 'Tudo';
        b.addEventListener('click', () => { sfx.ui(); filtro = k; [...$('newsTabs').children].forEach(x => x.classList.toggle('on', x === b)); renderNews(); });
        $('newsTabs').append(b);
      });
      function renderNews() {
        newsShown = bannerList;
        const box = $('newsList'); box.textContent = '';
        const card = (title, text) => {
          const el = document.createElement('article'); el.className = 'ncard';
          const d = document.createElement('div'), h3 = document.createElement('h3'), p = document.createElement('p');
          h3.textContent = title; p.textContent = text; d.append(h3, p); el.append(d); box.append(el);
          return el;
        };
        const irPara = (el, id) => {
          if (!getBanner(id)) return;
          const bt = document.createElement('button'); bt.type = 'button'; bt.className = 'big primary'; bt.textContent = TXT.invocarAqui;
          bt.addEventListener('click', () => { sfx.ui(); activeBanner = id; go('gacha'); });
          el.lastChild.append(bt);
        };
        const foto = (el, src) => { const im = new Image(); im.className = 'nimg'; im.alt = ''; im.onerror = () => im.remove(); im.src = src; el.prepend(im); };
        Live.anns().filter(a => filtro === 'tudo' || a.tipo === filtro).forEach(a => {
          const el = card(a.title || 'Novidade', [a.text, ...a.itens.map(x => '• ' + x)].join('\n'));
          const tag = document.createElement('small'); tag.className = 'ntag ' + a.tipo;
          tag.textContent = TXT.tipos[a.tipo] + (a.data ? '  ' + a.data.split('-').reverse().join('/') : '');
          el.lastChild.prepend(tag);
          if (a.img) foto(el, a.img);
          irPara(el, a.banner);
        });
        if (filtro === 'tudo' || filtro === 'banner') bannerList.forEach(b => {
          const left = b.endMs - Live.now();
          const el = card(shortTitle(b), b.desc + (isFinite(left) ? '\nTermina em ' + fmtLeft(left) : ''));
          if (b.img) foto(el, b.img); else { const cv = document.createElement('canvas'); cv._b = b; el.prepend(cv); }
          irPara(el, b.id);
        });
        Live.markSeen();
      }

      function go(name) {
        if (name === 'play') startBattle();
        screen = name;
        root.dataset.screen = name;
        palcoIr(name);
        holdBtn = holdKey = false;
        keys.clear();
        joyReset();
        if (name === 'gacha') refreshBanner();
        if (name === 'team') refreshTeamScreen();
        if (name === 'build') renderBuild();
        if (name === 'news') renderNews();
        if (name === 'options') renderOptions();
        if (name === 'modes') renderModes();
        Sis.tela(name);
        if (name !== 'play' && name !== 'result') Run.restore();
        if (liveHook) liveHook();
      }

      const applyNumFont = () => root.classList.toggle('plainnum', save.opts.numFont === 'simple');
      function renderOptions() {
        applyNumFont();
        $('optNatal').textContent = 'Cenário de Natal: ' + (save.opts.xmas === false ? 'desligado' : 'ligado') + (save.owned.includes('gol') ? '' : ' (precisa da Golla)');
        $('optNatal').classList.toggle('on', save.opts.xmas !== false);
        document.querySelectorAll('[data-numfont]').forEach(b => b.classList.toggle('on', b.dataset.numfont === save.opts.numFont));
        const cv2 = $('optPrev'), c2 = cv2.getContext('2d');
        c2.setTransform(1, 0, 0, 1, 0, 0); c2.clearRect(0, 0, cv2.width, cv2.height);
        numLabel('1.234.567', 160, 62, 40, 'crit', c2, { age: 1, big: true });
        numLabel('98.765', 70, 88, 20, 'norm', c2, null);
        numLabel('4,2 bi', 250, 88, 20, 'chain', c2, null);
      }
      $('optNatal').addEventListener('click', () => { sfx.ui(); save.opts.xmas = save.opts.xmas === false; persist(); renderOptions(); });
      document.querySelectorAll('[data-numfont]').forEach(b => b.addEventListener('click', () => {
        sfx.ui(); save.opts.numFont = b.dataset.numfont; persist(); renderOptions();
      }));
      document.querySelectorAll('[data-go]').forEach(b => b.addEventListener('click', () => {
        sfx.nav();
        go(b.dataset.go);
      }));

      const soundBtns = [...document.querySelectorAll('[data-sound]')];
      function syncSoundBtns() {
        const on = sfx.isEnabled();
        soundBtns.forEach(b => {
          b.textContent = on ? 'Som: ON' : 'Som: OFF';
          b.classList.toggle('muted', !on);
          b.setAttribute('aria-pressed', String(on));
        });
      }
      soundBtns.forEach(b => b.addEventListener('click', () => { sfx.toggle(); syncSoundBtns(); }));
      syncSoundBtns();
      addEventListener('pointerdown', () => sfx.unlock(), { once: true });

      // tela cheia
      const fsEl = () => document.fullscreenElement || document.webkitFullscreenElement;
      const fsReq = document.documentElement.requestFullscreen || document.documentElement.webkitRequestFullscreen;
      const fsBtns = [...document.querySelectorAll('[data-full]')];
      const standalone = matchMedia('(display-mode: fullscreen), (display-mode: standalone)').matches || navigator.standalone;
      const syncFs = () => fsBtns.forEach(b => { b.textContent = fsEl() ? 'Sair da tela cheia' : 'Tela cheia'; });
      function fsHelp(b) {
        b.textContent = 'Use "Adicionar à Tela de Início"';
        setTimeout(syncFs, 3500);
      }
      fsBtns.forEach(b => {
        if (standalone && !fsReq) b.hidden = true;
        b.addEventListener('click', () => {
          sfx.ui();
          if (fsEl()) { (document.exitFullscreen || document.webkitExitFullscreen).call(document); return; }
          if (!fsReq) return fsHelp(b);
          Promise.resolve(fsReq.call(document.documentElement)).catch(() => fsHelp(b));
        });
      });
      document.addEventListener('fullscreenchange', syncFs);
      document.addEventListener('webkitfullscreenchange', syncFs);

      // uma estrela especial dourada por cópia (até COPIA.max)
      const copStars = n => n > 0 ? '<span class="cstars" title="' + n + ' de ' + COPIA.max + ' cópias">' + Array.from({ length: COPIA.max }, (_, i) => '<i' + (i < n ? ' class="on"' : '') + '></i>').join('') + '</span>' : '';
      function fighterIcon(id) {
        const c = ROSTER[id].color;
        if (ROSTER[id].zah) {
          return '<svg class="cube" viewBox="-6 -6 38 38" aria-hidden="true">'
            + '<polygon points="13,2 25,8 13,13 1,8" fill="#8f3e24"/>'
            + '<polygon points="6,4 20,4 18,-2 8,-2" fill="#e8a848"/>'
            + '<polygon points="5,10 13,14 13,26 5,21" fill="' + c + '" opacity=".85"/>'
            + '<polygon points="21,10 13,14 13,26 21,21" fill="#8f3e24" opacity=".85"/>'
            + '<line x1="-2" y1="24" x2="28" y2="6" stroke="#fff4d6" stroke-width="3" stroke-linecap="round"/>'
            + '</svg>';
        }
        if (ROSTER[id].kai) {
          return '<svg class="cube" viewBox="-6 -6 38 38" aria-hidden="true">'
            + '<polygon points="13,2 24,8 13,14 2,8" fill="#2a1322"/>'
            + '<polygon points="2,8 13,14 13,26 2,20" fill="' + c + '" opacity=".85"/>'
            + '<polygon points="24,8 13,14 13,26 24,20" fill="#8f1239" opacity=".85"/>'
            + '<line x1="0" y1="26" x2="24" y2="2" stroke="#eef4ff" stroke-width="2.6" stroke-linecap="round"/>'
            + '<path d="M24,2 Q32,8 28,17 Q24,10 18,8 Z" fill="#eef4ff" stroke="' + c + '" stroke-width="1.5"/>'
            + '</svg>';
        }
        if (ROSTER[id].sil) {
          return '<svg class="cube" viewBox="-6 -6 38 38" aria-hidden="true">'
            + '<polygon points="3,8 4,-4 12,3" fill="#f2e8d6"/><polygon points="23,8 22,-4 14,3" fill="#f2e8d6"/>'
            + '<polygon points="13,2 24,8 13,14 2,8" fill="#1b1c33"/>'
            + '<polygon points="2,8 13,14 13,26 2,20" fill="' + c + '" opacity=".92"/>'
            + '<polygon points="24,8 13,14 13,26 24,20" fill="#7d89a8" opacity=".92"/>'
            + '<polyline points="13,14 13,26" stroke="#e0ae4a" stroke-width="1.6" fill="none"/>'
            + '<line x1="-1" y1="27" x2="26" y2="0" stroke="#ffffff" stroke-width="2.4" stroke-linecap="round"/>'
            + '<line x1="2.5" y1="19" x2="8" y2="24" stroke="#e0ae4a" stroke-width="2.4" stroke-linecap="round"/>'
            + '</svg>';
        }
        if (ROSTER[id].gol) {
          return '<svg class="cube" viewBox="-6 -6 38 38" aria-hidden="true">'
            + '<polygon points="2,10 -3,25 13,31 13,17" fill="#a8142a"/><polygon points="24,10 29,25 13,31 13,17" fill="#7d0f1f"/>'
            + '<polygon points="13,2 24,8 13,14 2,8" fill="' + c + '"/>'
            + '<polygon points="2,8 13,14 13,26 2,20" fill="' + c + '" opacity=".85"/>'
            + '<polygon points="24,8 13,14 13,26 24,20" fill="' + c + '" opacity=".58"/>'
            + '<polygon points="1.5,8 13,14.4 24.5,8 24.5,11.6 13,18 1.5,11.6" fill="#f7f7fb"/>'
            + '<circle cx="13" cy="17.3" r="1.4" fill="#ffd84d"/>'
            + '<polygon points="3,4.6 13,9.8 23,4.6 23,1.6 13,6.8 3,1.6" fill="#f7f7fb"/>'
            + '<polygon points="5,2.4 13,6.6 21,2.4 17,-3 9,-5.6" fill="#c81d31"/>'
            + '<circle cx="8.6" cy="-5.8" r="2.5" fill="#f7f7fb"/>'
            + '</svg>';
        }
        if (ROSTER[id].kit) {
          return '<svg class="cube" viewBox="-6 -6 38 38" aria-hidden="true">'
            + '<polygon points="2,6 -4,9 -5,18 -1,15.5 2,11" fill="#2fd6b5"/><polygon points="24,6 30,9 31,18 27,15.5 24,11" fill="#2fd6b5"/>'
            + '<polygon points="3,19 23,19 25,28 1,28" fill="#1c2b66"/>'
            + '<polygon points="2.6,22.2 23.4,22.2 23.8,23.6 2.2,23.6" fill="#f4f6ff"/><polygon points="1.8,25.2 24.2,25.2 24.6,26.6 1.4,26.6" fill="#f4f6ff"/>'
            + '<polygon points="8,18.5 18,18.5 13,25.5" fill="#ff5530"/>'
            + '<rect x="4" y="5" width="18" height="14" rx="1.6" fill="#f2c9a5"/>'
            + '<polygon points="4,7.1 22,7.1 22,11.4 18,9.8 14,11.8 10,9.8 4,11.4" fill="#2fd6b5"/>'
            + '<rect x="6.8" y="12" width="4.4" height="4.6" rx="0.9" fill="#ff9a2a"/><circle cx="9" cy="14.4" r="1.15" fill="#fff1a0"/>'
            + '<rect x="14.8" y="12" width="4.4" height="4.6" rx="0.9" fill="#ff9a2a"/><circle cx="17" cy="14.4" r="1.15" fill="#fff1a0"/>'
            + '<path d="M10,17.8 Q13,19.8 16.4,17.4" stroke="#7a2a2a" stroke-width="1.2" fill="none" stroke-linecap="round"/>'
            + '<polygon points="3,6 23,6 21,-1.5 5,-1.5" fill="#f4f6ff"/><rect x="3" y="4.4" width="20" height="2.8" fill="#2d4bd0"/><circle cx="13" cy="5.8" r="1.15" fill="#e3b04c"/>'
            + '<circle cx="24.5" cy="24.5" r="5.2" fill="#1d2136" stroke="#ff9a3d" stroke-width="1.4"/><path d="M20,25.5 Q24.5,27.6 29,25.5" stroke="#eef3ff" stroke-width="1" fill="none"/>'
            + '<line x1="25.6" y1="19.4" x2="27.6" y2="16.2" stroke="#ffd27a" stroke-width="1.6" stroke-linecap="round"/><circle cx="27.8" cy="15.8" r="1.2" fill="#fff3b0"/>'
            + '</svg>';
        }
        const kit = false;
        return '<svg class="cube" viewBox="-6 -6 38 38" aria-hidden="true">'
          + '<polygon points="13,2 24,8 13,14 2,8" fill="' + c + '"/>'
          + '<polygon points="2,8 13,14 13,26 2,20" fill="' + c + '" opacity=".72"/>'
          + '<polygon points="24,8 13,14 13,26 24,20" fill="' + c + '" opacity=".48"/>'
          + (kit ? '<polygon points="13,-4 23,1 13,6 3,1" fill="#f1f4ff"/><polygon points="3,1 13,6 13,8 3,3" fill="#2d4bd0"/><circle cx="25" cy="23" r="5.2" fill="#1d2136" stroke="#ff9a3d" stroke-width="1.4"/><line x1="26" y1="18" x2="28" y2="15" stroke="#ffd27a" stroke-width="1.6" stroke-linecap="round"/>' : '')
          + '</svg>';
      }

      // hud de combate
      const atkBtn = $('b-atk');
      const skillBtns = [$('b-s1'), $('b-s2'), $('b-ult')];
      const txt = (el, v) => { if (el._t !== v) { el._t = v; el.textContent = v; } };
      let members = [];

      function buildSwitcher() {
        $('team').textContent = '';
        members = save.team.map((id, slot) => {
          const c = ROSTER[id], b = document.createElement('button');
          b.type = 'button';
          b.className = 'member';
          b.style.setProperty('--c', c.color);
          b.setAttribute('aria-label', 'Trocar para ' + c.name);
          const hasBadge = id === 'nox' || id === 'sil' || id === 'kit' || id === 'gol' || isChain(id);
          b.innerHTML = fighterIcon(id) + '<span>' + c.short + '</span><span class="bar"><i></i></span>'
            + '<span class="qs-tag">QS!</span>'
            + '<span class="field-tag">EM CAMPO</span>'
            + (hasBadge ? '<em class="badge"></em>' : '');
          b.addEventListener('pointerdown', e => { e.preventDefault(); swap(slot); });
          b.addEventListener('click', e => { if (e.detail === 0) swap(slot); });
          $('team').appendChild(b);
          return b;
        });
      }

      function configureGauge(id) {
        const g = $('gauge'), r1 = $('g-row1'), r2 = $('g-row2');
        if (id === 'atk') {
          g.hidden = false;
          r1.className = 'gr';
          r2.className = 'gr fl';
          r1.innerHTML = '<span>Carga</span><i></i><i></i><i></i><i></i><i></i>';
          r2.innerHTML = '<span>Fluxo</span><i></i><i></i><i></i><i></i><i></i><i></i>';
          txt($('g-foot-lbl'), 'Próxima skill');
          txt($('g-sub'), '');
        } else if (isChain(id)) {
          g.hidden = false;
          r1.className = 'gr qs1';
          r2.className = 'gr qs2';
          r1.innerHTML = '<span>QS S1</span><i></i><i></i>';
          r2.innerHTML = '<span>QS S2</span><i></i><i></i>';
          txt($('g-foot-lbl'), 'Elo Chain');
        } else if (id === 'kit') {
          g.hidden = false;
          r1.className = 'gr kb1';
          r2.className = 'gr kb2';
          r1.innerHTML = '<span>DoT</span><i></i><i></i><i></i><i></i><i></i>';
          r2.innerHTML = '<span>Armada</span><i></i><i></i><i></i><i></i><i></i><i></i>';
          txt($('g-foot-lbl'), 'Bombas');
        } else if (id === 'sil') {
          g.hidden = false;
          r1.className = 'gr sv1';
          r2.className = 'gr sv2';
          r1.innerHTML = '<span>Debuff</span><i></i><i></i><i></i><i></i><i></i>';
          r2.innerHTML = '<span>Reawake</span><i></i><i></i><i></i><i></i><i></i><i></i>';
          txt($('g-foot-lbl'), 'Crít · dano');
        } else if (id === 'gol') {
          g.hidden = false;
          r1.className = 'gr gl1';
          r2.className = 'gr gl2';
          r1.innerHTML = '<span>Debuff</span><i></i><i></i><i></i><i></i>';
          r2.innerHTML = '<span>Campo</span><i></i><i></i><i></i><i></i><i></i><i></i>';
          txt($('g-foot-lbl'), 'Campo de Natal');
        } else {
          g.hidden = true;
        }
      }

      function refreshKit() {
        const c = ROSTER[st.active];
        [atkBtn, ...skillBtns].forEach(b => b.style.setProperty('--c', c.color));
        skillBtns.forEach((b, i) => txt(b.querySelector('.nm'), (i === 2 ? 'ULT ' : '') + c.s[i].n));
        members.forEach((m, i) => {
          const on = save.team[i] === st.active;
          m.classList.toggle('on', on);
          m.setAttribute('aria-pressed', String(on));
        });
        configureGauge(st.active);
      }

      const iconEls = {};
      for (const [id, e] of [...Object.entries(EFFECTS), ...Object.entries(DOTS)]) {
        const d = document.createElement('div');
        d.className = 'ic' + (DOTS[id] ? ' dot' : '');
        d.hidden = true;
        d.style.setProperty('--c', e.c);
        d.innerHTML = svgIcon(e.icon) + '<b></b><i></i>';
        $('icons').appendChild(d);
        iconEls[id] = d;
      }

      function updateIcons() {
        for (const id in iconEls) {
          const el = iconEls[id], isDot = !!DOTS[id];
          const left = isDot ? dots[id].left : timers[id];
          const on = isDot ? dots[id].stacks > 0 : left > 0;
          if (el.hidden === on) el.hidden = !on;
          if (!on) continue;
          const max = isDot ? Math.max(DOT_TIME, left) : EFFECTS[id].dur;
          el.style.setProperty('--left', (left / max).toFixed(3));
          txt(el.querySelector('b'), String(Math.ceil(left)));
          txt(el.querySelector('i'), isDot ? String(dots[id].stacks) : (id === 'chain' ? String(st.chainStacks) : ''));
        }
      }

      const comboBox = $('comboBox'), comboNum = $('comboNum');

      const totFx = $('totFx'), totFxC = totFx.getContext('2d');
      const hudFx = { age: 9, last: 0, t: performance.now(), hot: 0 };
      function hudFxFrame() {
        const cw = totFx.clientWidth, ch = totFx.clientHeight;
        if (!cw || !ch) return;
        if (totFx.width !== Math.round(cw * DPR) || totFx.height !== Math.round(ch * DPR)) {
          totFx.width = Math.round(cw * DPR); totFx.height = Math.round(ch * DPR);
        }
        const now = performance.now(), dt = Math.min(0.1, (now - hudFx.t) / 1000);
        hudFx.t = now;
        if (total !== hudFx.last) {
          if (hudFx.age > 0.5 || total < hudFx.last) hudFx.age = 0;
          hudFx.last = total; hudFx.hot = 0.7;
        }
        hudFx.age += dt; hudFx.hot = Math.max(0, hudFx.hot - dt);
        totFxC.setTransform(DPR, 0, 0, DPR, 0, 0);
        totFxC.clearRect(0, 0, cw, ch);
        drawFlourish(totFxC, 0, 0, cw, ch, 'crit', hudFx.age, total > 0 ? 0.62 + Math.min(0.38, hudFx.hot) : 0.26);
      }

      function updateHud() {
        hudFxFrame();
        const id = st.active, c = ROSTER[id], silEnh = id === 'sil' && silverEnhanced();
        root.classList.toggle('cinema', !!cine && (cine.kind === 'sil' || cine.kind === 'kit' || cine.kind === 'gol' || cine.t < 1.7));

        skillBtns.forEach((b, i) => {
          let cd = 0, sec = '', cooling = false, hasChg = false;
          const chgEl = b.querySelector('.chg');
          if (i < 2) {
            const def = c.s[i], left = st.cd[id][i];
            if (def.maxCharges) {
              const cur = st.charges[id][i];
              if (chgEl) txt(chgEl, cur + '/' + def.maxCharges);
              cd = left / def.cd;
              if (cur === 0) {
                cooling = true;
                sec = left < 1 ? dec(left, 1) : String(Math.ceil(left));
              } else {
                hasChg = true;
                sec = left > 0 ? Math.ceil(left) + 's' : '';
              }
            } else {
              if (chgEl) txt(chgEl, '');
              cd = left / def.cd;
              cooling = cd > 0;
              if (left > 0) sec = left < 1 ? dec(left, 1) : String(Math.ceil(left));
            }
          } else {
            const ready = isChainUltReady(id);
            cd = ready ? 0 : 1 - st.energy[id] / 100;
            cooling = !ready;
            if (!ready) {
              if (isChain(id)) {
                const p = st.chainProg[id];
                sec = (p.qs1 + p.qs2) + '/4';
              } else {
                sec = Math.floor(st.energy[id]) + '%';
              }
            }
            const obReady = (id === 'zah' || id === 'kai') && ready;
            b.classList.toggle('ready', ready);
            b.classList.toggle('overbreak', obReady);
            txt(b.querySelector('.fx'), obReady ? 'OVERBREAK' : (id === 'atk' ? multLabel(ultMult()) : c.s[2].fx));
          }
          b.style.setProperty('--cd', cd.toFixed(3));
          b.classList.toggle('cooling', cooling);
          b.classList.toggle('has-chg', hasChg);
          txt(b.querySelector('.sec'), sec);
          if (i < 2) {
            if (id === 'sil') { b.classList.toggle('enh', silEnh); txt(b.querySelector('.nm'), silEnh ? c.s[i].n2 : c.s[i].n); }
            else b.classList.remove('enh');
            txt(b.querySelector('.fx'), id === 'atk' ? multLabel(nextSkillMult()) : (silEnh ? 'APRIMORADA' : c.s[i].fx));
          }
        });

        if (id === 'atk') {
          $('gauge').classList.remove('ob-ready');
          $('g-row1').querySelectorAll('i').forEach((e, i) => e.classList.toggle('on', i < st.carga));
          $('g-row2').querySelectorAll('i').forEach((e, i) => e.classList.toggle('on', i < st.fluxo));
          txt($('next'), multLabel(nextSkillMult()));
          txt($('g-sub'), 'Superação ×' + short(supMult('atk')) + ' (' + st.sup.atk + ')');
        } else if (isChain(id)) {
          const p = st.chainProg[id], ready = isChainUltReady(id);
          $('gauge').classList.toggle('ob-ready', ready);
          $('g-row1').querySelectorAll('i').forEach((e, i) => e.classList.toggle('on', i < p.qs1));
          $('g-row2').querySelectorAll('i').forEach((e, i) => e.classList.toggle('on', i < p.qs2));
          txt($('next'), ready ? (id === 'lyr' ? 'SINFONIA PRONTA!' : 'OVERBREAK PRONTO!') : multLabel(chainMult()));
          const subText = st.lyraField > 0 ? 'Sinfonia: ' + Math.ceil(st.lyraField) + 's'
            : st.forcedExit[id] ? 'Saída Forçada armada'
            : st.forcedEntry ? 'Elo Forçado na próxima troca' : '';
          txt($('g-sub'), subText);
        } else if (id === 'kit') {
          $('gauge').classList.toggle('ob-ready', st.bombs >= 1);
          $('g-row1').querySelectorAll('i').forEach((e, i) => e.classList.toggle('on', i < st.kitPend));
          const lit = st.bar ? Math.ceil(clamp(st.bar.left / KIT.barDur, 0, 1) * 6) : 0;
          $('g-row2').querySelectorAll('i').forEach((e, i) => e.classList.toggle('on', i < lit));
          txt($('next'), short(st.bombs));
          txt($('g-sub'), st.bar ? 'Armada: ' + Math.ceil(st.bar.left) + 's' : 'Tick/s: ' + short(kitUnit(buffSnapshot()) * st.bombs * KIT.tick));
        } else if (id === 'sil') {
          const ss = silverStats(), lit = Math.ceil(clamp(timers.reaw / SIL.ultDur, 0, 1) * 6);
          $('gauge').classList.toggle('ob-ready', ss.enh);
          $('g-row1').querySelectorAll('i').forEach((e, i) => e.classList.toggle('on', i < Math.min(5, ss.n)));
          $('g-row2').querySelectorAll('i').forEach((e, i) => e.classList.toggle('on', i < lit));
          txt($('next'), Math.round(ss.rate * 100) + '% · ×' + dec(ss.cm, 1));
          txt($('g-sub'), (ss.enh ? 'APRIMORADA +' + Math.round(ss.bonus * 100) + '%' : 'Precisa de ' + SIL.minDebuffs + ' debuffs (' + ss.n + ')') + ' · Superação ×' + short(supMult('sil')));
        } else if (id === 'gol') {
          const lit = ['gvuln', 'gdef', 'gexp', 'girr'].filter(k => timers[k] > 0).length, fl = Math.ceil(clamp(timers.gfield / EFFECTS.gfield.dur, 0, 1) * 6);
          $('gauge').classList.remove('ob-ready');
          $('g-row1').querySelectorAll('i').forEach((e, i) => e.classList.toggle('on', i < lit));
          $('g-row2').querySelectorAll('i').forEach((e, i) => e.classList.toggle('on', i < fl));
          txt($('next'), timers.gfield > 0 ? 'Recarga ×' + dec(rechargeMul(), 1) : 'Sem campo');
          txt($('g-sub'), timers.gamp > 0 ? 'Buffs +' + Math.round(GOL.amp * 100) + '% · ' + Math.ceil(timers.gamp) + 's' : (timers.gfield > 0 && save.team.some(isChain) ? 'Chains forçados' : ''));
        }

        const qsOpen = canQuickswap();
        members.forEach((m, i) => {
          const who = save.team[i];
          m.querySelector('.bar i').style.width = st.energy[who] + '%';
          m.classList.toggle('full', isChainUltReady(who));
          const isEloTarget = st.forcedEntry && who !== st.active && who !== 'lyr';
          m.classList.toggle('qs-open', qsOpen && who !== st.active);
          m.classList.toggle('elo-ready', !qsOpen && isEloTarget);
          txt(m.querySelector('.qs-tag'), qsOpen ? 'QS!' : 'ELO!');
          const inField = (who === 'lyr' && st.lyraField > 0) || fieldActors.some(a => a.who === who);
          m.classList.toggle('in-field', inField);

          if (who === 'nox') {
            const ready = st.dotCount >= DOT_NEED;
            m.classList.toggle('special', ready);
            txt(m.querySelector('.badge'), ready ? '!' : st.dotCount + '/' + DOT_NEED);
          } else if (who === 'kit') {
            m.classList.toggle('special', st.bombs >= 1 && st.active !== 'kit' && isChainUltReady('kit'));
            txt(m.querySelector('.badge'), st.bombs >= 1 ? short(st.bombs) : st.kitPend + '/' + KIT.need);
          } else if (who === 'sil') {
            const n = debuffCount(), enh = n >= SIL.minDebuffs;
            m.classList.toggle('special', enh && st.active !== 'sil');
            txt(m.querySelector('.badge'), enh ? 'APR!' : n + '/' + SIL.minDebuffs);
          } else if (who === 'gol') {
            m.classList.toggle('locked', !!st.gol);
            txt(m.querySelector('.badge'), st.gol ? Math.ceil(st.gol.dur - st.gol.t) + 's' : timers.gfield > 0 ? Math.ceil(timers.gfield) + 's' : '');
          } else if (isChain(who)) {
            const ready = isChainUltReady(who), p = st.chainProg[who];
            m.classList.toggle('special', ready);
            txt(m.querySelector('.badge'), ready ? (who === 'lyr' ? 'ULT!' : 'OB!') : p.qs1 + '+' + p.qs2);
          }
        });
        updateIcons();

        const showCombo = st.hitCombo > 0 && st.hitComboTimer > 0;
        comboBox.classList.toggle('show', showCombo);
        comboBox.classList.toggle('pop', showCombo && st.hitPopTimer > 0);
        if (showCombo) txt(comboNum, String(st.hitCombo));

        while (hits.length && hits[0].t < time - 5) hits.shift();
        let dps = 0;
        if (hits.length) dps = hits.reduce((a, h) => a + h.v, 0) / clamp(time - firstHit, 1, 5);
        else firstHit = null;
        $('gauge').style.opacity = banner ? 0 : 1;
        txt($('dps'), short(dps));
        txt($('total'), short(total));
        txt($('best'), full(best));
        Run.hud();
      }

      let hintGone = false;
      function hideHint() { if (!hintGone) { hintGone = true; $('hint').style.opacity = 0; } }

      function startBattle() {
        Sis.ev('luta', 1);
        resetBattle();
        Run.setup();
        buildSwitcher();
        refreshKit();
        hintGone = false;
        $('hint').style.opacity = 1;
        setTimeout(() => { if (Run.on) txt($('hint'), roomAt(Run.room).name + ': fraco a ' + roomAt(Run.room).tag.toLowerCase() + '. Use o time ideal e mate o boss.'); }, 0);
        txt($('hint'),
          inTeam('gol')
            ? 'Golla: S1 enfraquece o inimigo, S2 turbina o time (20s) e a ULT registra o dano da equipe e devolve 50% em presentes.'
            : inTeam('sil')
            ? 'Silver: 2+ debuffs no inimigo liberam a passiva (+20% crít/dano por debuff) e as skills aprimoradas. Use Debuffer, Kitsu ou Nox.'
            : save.team.some(isChain)
            ? 'Time Chain: use S1/S2 e troque na hora (QS!). 2× S1 + 2× S2 libera Sinfonia (Lyra) e OVERBREAK (Zahir/Kairo)!'
            : inTeam('nox') ? 'Aplique 10 DoTs e troque para o Nox.'
            : inTeam('atk') ? 'Alterne: ataque, skill, ataque, skill.'
            : 'Use as skills e a ULT no dummy.'
        );
      }

      $('reset').addEventListener('click', () => {
        sfx.ui();
        total = 0; best = 0; hits = []; firstHit = null;
        st.hitCombo = 0; st.hitComboTimer = 0;
      });

      // controles
      let holdBtn = false, holdKey = false;
      atkBtn.addEventListener('pointerdown', e => {
        e.preventDefault();
        try { atkBtn.setPointerCapture(e.pointerId); } catch (_) {}
        holdBtn = true;
        basic();
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => atkBtn.addEventListener(n, () => { holdBtn = false; }));
      atkBtn.addEventListener('click', e => { if (e.detail === 0) basic(); });

      skillBtns.forEach((b, i) => {
        b.addEventListener('pointerdown', e => { e.preventDefault(); cast(i); });
        b.addEventListener('click', e => { if (e.detail === 0) cast(i); });
      });

      const joy = { id: null, ox: 0, oy: 0, x: 0, y: 0 };
      const joyEl = $('joy'), knob = $('knob');
      function joyReset() {
        joy.id = null; joy.x = joy.y = 0;
        knob.style.transform = '';
        joyEl.style.left = '';
        joyEl.style.top = '';
        joyEl.classList.remove('on');
      }
      function localPos(e) {
        const r = root.getBoundingClientRect();
        return [e.clientX - r.left, e.clientY - r.top];
      }

      cv.addEventListener('pointerdown', e => {
        const [px, py] = localPos(e);
        if (screen !== 'play' || joy.id !== null || px > W * 0.6) return;
        joy.id = e.pointerId; joy.ox = px; joy.oy = py; joy.x = joy.y = 0;
        try { cv.setPointerCapture(e.pointerId); } catch (_) {}
        joyEl.style.left = px + 'px';
        joyEl.style.top = py + 'px';
        joyEl.classList.add('on');
      });
      cv.addEventListener('pointermove', e => {
        if (e.pointerId !== joy.id) return;
        const [px, py] = localPos(e);
        let dx = px - joy.ox, dy = py - joy.oy;
        const d = Math.hypot(dx, dy);
        if (d > 44) { dx *= 44 / d; dy *= 44 / d; }
        joy.x = dx / 44; joy.y = dy / 44;
        knob.style.transform = 'translate(' + dx + 'px,' + dy + 'px)';
      });
      ['pointerup', 'pointercancel', 'lostpointercapture'].forEach(n => cv.addEventListener(n, e => {
        if (e.pointerId === joy.id) joyReset();
      }));
      root.addEventListener('contextmenu', e => e.preventDefault());

      const keys = new Set();
      const MOVE = ['w', 'a', 's', 'd', 'arrowup', 'arrowdown', 'arrowleft', 'arrowright'];
      addEventListener('keydown', e => {
        const k = e.key.toLowerCase();
        if (k === 'escape' && screen !== 'menu') {
          if (screen === 'gacha' && pull) { closePull(); return; }
          sfx.ui();
          go('menu');
          return;
        }
        if (screen !== 'play') return;
        if (MOVE.includes(k)) { keys.add(k); e.preventDefault(); return; }
        if (k === 'j' || k === ' ') { e.preventDefault(); holdKey = true; if (!e.repeat) basic(); return; }
        if (e.repeat) return;
        if (k === 'k') cast(0);
        else if (k === 'l') cast(1);
        else if (k === 'i') cast(2);
        else if (k === '1' || k === '2' || k === '3') swap(+k - 1);
      });
      addEventListener('keyup', e => {
        const k = e.key.toLowerCase();
        keys.delete(k);
        if (k === 'j' || k === ' ') holdKey = false;
      });
      addEventListener('blur', () => { keys.clear(); holdKey = holdBtn = false; });

      const padPrev = {};
      function padState() {
        const o = { x: 0, z: 0, hold: false };
        const gp = [...(navigator.getGamepads ? navigator.getGamepads() : [])].find(g => g && g.connected);
        if (!gp) return o;
        const B = i => !!(gp.buttons[i] && gp.buttons[i].pressed);
        const ax = gp.axes[0] || 0, ay = gp.axes[1] || 0;
        if (Math.hypot(ax, ay) > 0.22) { o.x = ax; o.z = ay; }
        o.hold = B(0) || B(7);
        const edge = (i, fn) => { const d = B(i); if (d && !padPrev[i] && screen === 'play') fn(); padPrev[i] = d; };
        edge(2, () => cast(0)); edge(3, () => cast(1)); edge(1, () => cast(2)); edge(5, () => cast(2));
        edge(14, () => swap(0)); edge(12, () => swap(1)); edge(15, () => swap(2));
        edge(4, () => swap((save.team.indexOf(st.active) + save.team.length - 1) % save.team.length));
        edge(9, () => go('menu'));
        return o;
      }

      function readInput() {
        let x = joy.x, z = joy.y;
        if (keys.has('a') || keys.has('arrowleft')) x -= 1;
        if (keys.has('d') || keys.has('arrowright')) x += 1;
        if (keys.has('w') || keys.has('arrowup')) z -= 1;
        if (keys.has('s') || keys.has('arrowdown')) z += 1;
        const p = padState();
        return { x: x + p.x, z: z + p.z, hold: holdBtn || holdKey || p.hold };
      }

      // montar time
      // detalhes das unidades
      const fx$ = k => EFFECTS[k].dur + 's';
      const UNIT_INFO = {
        atk: { passive: 'SUPERAÇÃO: cada golpe dele soma 1 stack (+' + dec(SUP.atk.per * 100, 0) + '% de dano por stack, sem limite de dano por golpe). Cada golpe básico gera 1 Carga (máx ' + CARGA_MAX + '). A próxima skill/ult gasta a Carga: +' + (CARGA_BONUS * 100) + '% de dano por Carga. Gastar com Carga guardada soma Fluxo (+' + (FLUXO_BONUS * 100) + '% por nível, máx ' + FLUXO_MAX + ').',
          basic: '×1 / ×1,25 / ×1,75',
          s: ['3 cortes de ×' + ATK.s1 + ' cada (× bônus de Carga/Fluxo).', 'Salto e impacto em área (raio 3,6): ×' + ATK.s2 + '.', '8 cortes teleportados de ×' + dec(ATK.ult.cut, 1) + ' cada e golpe final ×' + ATK.ult.fin + ' (Overbreak, ignora o teto de dano; tudo × bônus de Carga/Fluxo). Consome toda a energia.'] },
        buf: { passive: 'Suporte de buffs: efeitos duram ' + fx$('fury') + ' e valem para o time todo.', basic: '×1 / ×1,25 / ×1,75',
          s: ['Fúria: ATK ×10 por ' + fx$('fury') + ' + golpe ×2.', 'Olho Crítico: crítico 100% e dano crítico ×6 (crít. de DoT também) por ' + fx$('eye') + ' + golpe ×2.', 'Apoteose: dano final ×5 por ' + fx$('apo') + ' + golpe ×8.'] },
        deb: { passive: 'Enfraquece o inimigo; seus debuffs contam para a passiva do Silver.', basic: '×1 / ×1,25 / ×1,75',
          s: ['Ruptura de Escudo: defesa do inimigo cai (dano ×0,5 → ×0,95, ou seja ×1,9) por ' + fx$('brk') + ' + golpe ×2.', 'Marca: inimigo recebe dano ×5 por ' + fx$('mark') + ' + golpe ×2.', 'Colapso: inimigo recebe dano ×4 por ' + fx$('col') + ' + golpe ×8.'] },
        kit: { passive: 'Reawake · Bombamaníaca. A cada ' + KIT.need + ' DoTs aplicados por ela, eles são consumidos e viram 1 bomba. As bombas acumulam sem limite e causam dano a cada ' + KIT.tickEvery + 's (ticks com Overbreak), mesmo fora de campo. Seus golpes ainda ganham +50% por stack de DoT no inimigo.', basic: '×1 / ×1,25 / ×1,75 (+1 DoT por golpe)',
          s: ['Âncora Bomba: 3 golpes (×' + KIT.m.s1 + ' no total), aplica ' + KIT.dots + ' DoTs e explode 1% das bombas.', 'Barril de Pólvora: impacto em área ×' + KIT.m.s2 + ', aplica ' + KIT.dots + ' DoTs e explode 1% das bombas.', 'Armada Detonante (cinemática): muito dano, aplica DoT e explode ' + Math.round(KIT.ultBoom * 100) + '% das bombas (só ' + Math.round(KIT.ultConsume * 100) + '% são consumidas). Depois as bombas restantes ×' + KIT.ultDouble + ' e a Armada ataca por ' + KIT.barDur + 's mesmo fora de campo, aplicando DoT.'] },
        iri: { passive: 'Fora de campo, solta DoTs sozinha (a cada 2,5s; a cada 1s com o Jardim ativo).', basic: '×1 / ×1,25 / ×1,75',
          s: ['Jardim (' + fx$('garden') + '): +1 Queimadura e +1 Choque, golpe ×2 e DoTs automáticos mais rápidos.', 'Visão (' + fx$('sight') + '): crítico de DoT 100% e dano crítico de DoT ×6 + golpe ×2.', 'Florescer (' + fx$('bloom') + '): DoTs causam ×5; +1 stack de cada DoT e golpe ×8.'] },
        nox: { passive: 'Ao aplicar ' + DOT_NEED + ' DoTs e trocar para ele, libera a Ruptura Especial (cinemática): DoTs ×3 por ' + fx$('frenzy') + ', todos a ' + DOT_MAX + ' stacks e 4 explosões de ×12.', basic: '×1 / ×1,25 / ×1,75 (3º golpe aplica Veneno)',
          s: ['Ruptura de Escudo (' + fx$('brk') + ') + 3 Veneno + golpe ×2.', 'Maldição (' + fx$('curse') + '): DoTs causam ×5 + 3 Sangramento + golpe ×2.', 'Colapso (' + fx$('col') + ', inimigo ×4) + 2 stacks de todos os DoTs + golpe ×8.'] },
        zah: { passive: 'Chain: cada skill dele soma Elo (+' + (CHAIN_BONUS * 100) + '% de dano por Elo, máx ' + CHAIN_MAX + ', ' + CHAIN_TIME + 's). Skills de campo permitem Quickswap; trocas em Quickswap ganham bônus de troca.', basic: '×1,3 / ×1,7 / ×2,4 (área)',
          s: ['4 tiros de ×3,4 + explosão final ×9 (área 3,6).', 'Coluna de tiro: ×17 em área (4,5) e ×10 em área (4,8).', 'Calibre Zero: 6 raios de ×24 e disparo final ×2200 (Overbreak, ignora o teto de dano).'] },
        lyr: { passive: 'Chain: Elo +' + (CHAIN_BONUS * 100) + '% por stack. Marca de Saída Forçada: ao sair, dispara um Quickswap extra.', basic: '×1 / ×1,2 / ×1,6',
          s: ['Elo Forçado: Olho Crítico + Fúria (crít 100%/×6, ATK ×10) ao time + golpes ×3,2 e ×4,5.', 'Ruptura + Amp. de Troca (' + fx$('swapAmp') + ', troca ×6) + golpes ×3,6 e ×4,5.', 'Sinfonia Perpétua (' + fx$('symph') + '): ATK ×10, final ×5, crít 100%, ruptura e troca ×10 pro time; pulso ×3,5 a cada 1,6s e a cada troca; golpe de ×12 ao entrar.'] },
        kai: { passive: 'Chain: Elo +' + (CHAIN_BONUS * 100) + '% por stack. Trocas em Quickswap sobre alvos com Vulnerabilidade da Colheita causam ×' + 2.5 + '.', basic: '×1,35 / ×1,75 / ×2,5 (área)',
          s: ['Série de golpes ×3,6 em área e final ×7,5.', 'Série de golpes ×4,2 em área e final ×11,5.', 'Colheita do Abismo: 7 cortes de ×22 e final ×2000 (Overbreak, ignora o teto).'] },
        sil: { passive: 'SUPERAÇÃO: cada golpe dele soma 1 stack (+' + dec(SUP.sil.per * 100, 0) + '% de dano por stack, sem limite de dano por golpe). Com 2+ debuffs no inimigo (Ruptura conta): cada debuff dá +' + (SIL.perDebuff * 100) + '% de taxa crítica e de dano crítico (máx +' + (SIL.cap * 100) + '%). Taxa crítica acima de 100% vira dano crítico extra 1:1. Com 2+ debuffs, as skills 1 e 2 e a lança da ult ficam aprimoradas (cinemáticas).', basic: '×' + SIL.m.b.join(' / ×'),
          s: ['Estocada ×' + SIL.m.s1 + ' + Ruptura (dano recebido ×1,5, ' + fx$('rupt') + '). APRIMORADA — Chuva de Lâminas: 15 espadas ×' + SIL.m.s1x.rain + ' + espada gigante ×' + SIL.m.s1x.fin + '.',
            'Duplo Corte: 2 golpes de ×' + SIL.m.s2 + ' (área). APRIMORADA — Dança da Lâmina: 4 cortes ×' + SIL.m.s2x.slash + ', 9 perfurações ×' + SIL.m.s2x.pierce + ' e finalização ×' + SIL.m.s2x.fin + '.',
            'Reawake: +' + (SIL.ultCr * 100) + '% de taxa crítica por ' + SIL.ultDur + 's (golpe ×' + SIL.m.awaken + '). Ao fim, lança arremessada: 9 ticks de ×' + SIL.m.tick + ' (×' + SIL.m.tickEnh + ' se aprimorada).'] },
        vel: { passive: 'Suporte feito para o Silver: a Maré do Tempo e a Aurora zeram recargas e enchem a energia dele; a Aurora ainda prolonga o Reawake em 8s.', basic: '×1 / ×1,25 / ×1,75',
          s: ['Brasa Guia: ATK ×8 por ' + fx$('guia') + ' + golpe ×3.', 'Maré do Tempo: −4s de recarga das skills de todos, +30 de energia a todos; zera as recargas do Silver e deixa a energia dele em 100. Golpe ×2.', 'Aurora Total: dano final ×5 e crítico 100% por ' + fx$('aurora') + ' + golpe ×6. Silver: energia 100, recargas zeradas, Reawake +8s.'] },
        mir: { passive: 'Debuffer em massa: seus debuffs contam para a passiva do Silver (2+ liberam as skills aprimoradas).', basic: '×1 / ×1,25 / ×1,75',
          s: ['Fissura: inimigo recebe dano ×2 (' + fx$('fiss') + ') + Marca (×5, ' + fx$('mark') + ') + golpe ×3.', 'Eco Retardado: aplica Ruptura de Escudo (×1,9) e Colapso (×4); em 2s devolve 60% de todo o dano causado nesse tempo + golpe ×6.', 'Colapso Prisma: aplica Fissura, Maldição, Marca, Colapso, Ruptura e Frenesi (6 debuffs); 5 cortes de ×2 a ×6 e estouro ×(10 + 5 por debuff).'] },
        gol: { passive: 'Suporte All-Round: debuffa o inimigo e turbina qualquer nicho (DoT, Chain, crítico, taxa e dano). Seus debuffs contam para a passiva do Silver. Com a Golla na conta, o cenário de batalha ganha árvores de Natal e neve leve (dá para desligar em Opções).', basic: '×1 / ×1,25 / ×1,75 (enfeites arremessados)',
          s: ['Estala os dedos e abre um portal sobre o inimigo que derruba enfeites por ' + fx$('gvuln') + ': Vulnerabilidade (dano recebido +' + Math.round(GOL.vuln * 100) + '%), DEF −' + Math.round(GOL.def * 100) + '% (dano ×' + dec(0.5 + 0.5 * GOL.def, 1) + '), Exposto (dano recebido +' + Math.round(GOL.expo * 100) + '%, ×' + (1 + GOL.expo) + ') e Irrevogável (DoTs aplicam 2 vezes). Aplica ' + GOL.dots + ' stacks de cada DoT por ' + GOL.dotLeft + 's + golpe ×' + GOL.m.s1 + '.',
            'Campo de Natal (' + fx$('gfield') + '): duendes nas bordas do mapa e neve. Dano crítico +' + Math.round(GOL.field.cm * 100) + '%, taxa crítica +' + Math.round(GOL.field.cr * 100) + '%, dano de DoT +' + Math.round(GOL.field.dot * 100) + '%, recarga +' + Math.round(GOL.field.rec * 100) + '% e qualquer unidade causa Overbreak. Com Chain no time, força os Chains dos aliados a cada ' + dec(GOL.field.chainEvery, 1) + 's. Golpe ×' + GOL.m.s2 + '.',
            'Cinemática de abertura e de final. Registra todo o dano da equipe por ' + GOL.ult.dur + 's enquanto a Golla empilha presentes fora de campo (não dá para trocar para ela). Os efeitos das skills 1 e 2 ficam estendidos até a torre cair. Então os presentes caem e causam ' + Math.round(GOL.ult.share * 100) + '% do dano registrado; depois os buffs ficam +' + Math.round(GOL.amp * 100) + '% mais fortes por ' + GOL.ampDur + 's. Consome toda a energia.'] }
      };

      function openUnit(id) {
        const c = ROSTER[id], inf = UNIT_INFO[id] || { passive: '', basic: '', s: [] }, el = $('uinfo');
        el.style.setProperty('--c', c.color);
        const sk = [0, 1, 2].map(i => {
          const def = c.s[i], cd = i < 2 ? (def.maxCharges ? 'cargas ' + def.maxCharges + ' · recarga ' + def.cd + 's' : 'recarga ' + def.cd + 's') : 'precisa de 100 de energia';
          return '<div class="sk"><em>' + ['Skill 1', 'Skill 2', 'Ultimate'][i] + ' · ' + cd + '</em><b>' + def.n + (def.n2 ? ' / ' + def.n2 : '') + '</b><p>' + (inf.s[i] || def.fx) + '</p></div>';
        }).join('');
        el.innerHTML = '<button type="button" class="back" id="uiBack">Voltar</button><div class="uh">' + fighterIcon(id) + '<div><h3>' + c.name + '</h3><div class="role">' + c.role + '</div></div></div>'
          + '<div class="ust"><span class="cpt">Cópias ' + cop(id) + '/' + COPIA.max + ' ' + copStars(cop(id) || 0) + ' · dano +' + Math.round(cop(id) * COPIA.dano * 100) + '% · kit +' + Math.round(cop(id) * COPIA.kit * 100) + '%</span><span>ATK ' + c.atk + '</span><span>Crítico base 30% · ×1,5</span><span>Básico: ' + inf.basic + '</span></div>'
          + '<div class="sk"><em>Passiva / Função</em><p>' + inf.passive + '</p></div>' + sk;
        el.classList.add('open');
        $('uiBack').addEventListener('click', () => { sfx.back(); el.classList.remove('open'); });
      }

      function refreshTeamScreen() {
        const slots = $('slots'), roster = $('roster');
        slots.textContent = '';
        roster.textContent = '';
        for (let i = 0; i < 3; i++) {
          const id = save.team[i], b = document.createElement('button');
          b.type = 'button';
          b.className = 'slot';
          if (id) {
            b.style.setProperty('--c', ROSTER[id].color);
            b.innerHTML = fighterIcon(id) + '<b>' + ROSTER[id].name + '</b>' + copStars(cop(id)) + '<small>tirar</small>';
            b.addEventListener('click', () => {
              sfx.ui();
              save.team.splice(i, 1);
              persist();
              refreshTeamScreen();
            });
          } else {
            b.classList.add('empty');
            b.innerHTML = '<b>Vazio</b>';
            b.disabled = true;
          }
          slots.appendChild(b);
        }

        for (const id in ROSTER) {
          const c = ROSTER[id], has = save.owned.includes(id), used = save.team.includes(id);
          const b = document.createElement('button');
          b.type = 'button';
          b.className = 'card' + (used ? ' used' : '') + (has ? '' : ' locked');
          b.style.setProperty('--c', c.color);
          b.innerHTML = fighterIcon(id) + '<span><b>' + c.name + '</b>' + (has ? copStars(cop(id)) : '') + '<small>' + c.role + '</small><em>'
            + (!has ? (bannerFor(id) ? 'Pegar no banner' : 'Fora de banner') : used ? 'No time' : save.team.length >= 3 ? 'Time cheio' : 'Colocar') + '</em></span>';
          b.addEventListener('click', () => {
            sfx.ui();
            if (!has) {
              const bk = bannerFor(id);
              if (!bk) return;
              activeBanner = bk.id;
              return go('gacha');
            }
            if (used) save.team.splice(save.team.indexOf(id), 1);
            else if (save.team.length < 3) save.team.push(id);
            else return;
            persist();
            refreshTeamScreen();
          });
          if (has || true) {
            const ib = document.createElement('i'); ib.className = 'inf-btn'; ib.textContent = 'i'; ib.setAttribute('role', 'button'); ib.setAttribute('aria-label', 'Detalhes');
            ib.addEventListener('click', ev => { ev.stopPropagation(); sfx.ui(); openUnit(id); });
            b.appendChild(ib);
          }
          roster.appendChild(b);
        }
        $('playTeam').disabled = !save.team.length;
        document.querySelector('#menu [data-go="play"]').disabled = !save.team.length;
      }

      // gacha

      const BANNER_SIZE = { sil: 1.3, kit: 1.2, zah: 1.15, lyr: 0.92, kai: 1.02, iri: 1.05, nox: 1.05, vel: 1.15, mir: 1.15, gol: 1.15 };
      const builtinList = () => Object.keys(BANNERS).map(id => ({
        id, title: BANNERS[id].title, tab: BANNERS[id].tab || BANNERS[id].title, desc: BANNERS[id].desc,
        pool: BANNERS[id].pool.filter(c => ROSTER[c]), featured: [], rate: FEATURED_RATE,
        rerun: false, color: BANNERS[id].color || '#ffc53d', endMs: Infinity
      }));
      let bannerList = builtinList();
      let pendingList = null;
      const getBanner = id => bannerList.find(b => b.id === id);
      const bannerFor = id => bannerList.find(b => b.pool.includes(id));
      function curBanner() {
        let b = getBanner(activeBanner);
        if (!b) { b = bannerList[0]; activeBanner = b.id; }
        return b;
      }
      const esc = s => String(s).replace(/[&<>"']/g, ch => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch]));

      const bannerTabsEl = $('bannerTabs');
      function renderBannerTabs() {
        bannerTabsEl.textContent = '';
        bannerList.forEach(b => {
          const el = document.createElement('button');
          el.type = 'button';
          el.className = 'btab' + (b.id === activeBanner ? ' on' : '');
          el.dataset.banner = b.id;
          el.style.setProperty('--c', b.color);
          el.textContent = b.tab;
          bannerTabsEl.appendChild(el);
        });
      }
      bannerTabsEl.addEventListener('click', ev => {
        const t = ev.target.closest('.btab');
        if (!t || !getBanner(t.dataset.banner)) return;
        sfx.ui();
        activeBanner = t.dataset.banner;
        refreshBanner();
      });

      function setBanners(list) { pendingList = list; if (!pull) flushBanners(); }
      function flushBanners() {
        if (!pendingList) return;
        bannerList = pendingList;
        pendingList = null;
        if (!getBanner(activeBanner)) activeBanner = bannerList[0].id;
        renderBannerTabs();
        if (screen === 'gacha' && !pull) refreshBanner();
      }

      function fmtLeft(ms) {
        const m = Math.floor(ms / 60000), d = Math.floor(m / 1440), h = Math.floor(m % 1440 / 60);
        return d ? d + ' d ' + h + ' h' : h ? h + ' h ' + (m % 60) + ' min' : Math.max(1, m) + ' min';
      }
      function refreshBanner() {
        const cfg = curBanner(), left = cfg.endMs - Live.now();
        $('tirosTxt').textContent = 'Tiros: ' + save.tiros;
        document.querySelectorAll('[data-pull]').forEach(b => { b.disabled = save.tiros < +b.dataset.pull; });
        bannerTabsEl.querySelectorAll('.btab').forEach(b => b.classList.toggle('on', b.dataset.banner === cfg.id));
        $('bannerTitle').innerHTML = esc(cfg.title) + (cfg.rerun ? ' <span class="rr">Rerun</span>' : '');
        $('bannerSub').innerHTML = esc(cfg.desc) + ' · 5★ 6% · 4★ 20% · 3★ 74% · 5★ garantido em <b id="pity">' + (PITY - (save.pity[cfg.id] | 0)) + '</b>'
          + (isFinite(left) ? ' · termina em ' + fmtLeft(left) : '');
        const list = cfg.pool.slice().sort((a, b) => cfg.featured.includes(b) - cfg.featured.includes(a));
        $('pityBar').style.width = (save.pity[cfg.id] | 0) / PITY * 100 + '%';
        $('featured').innerHTML = list.map(id => {
          const up = cfg.featured.includes(id);
          return '<div' + (up ? ' class="up"' : '') + ' style="--c:' + ROSTER[id].color + '">' + fighterIcon(id) + '<b>' + ROSTER[id].name + '</b><small>'
            + (save.owned.includes(id) ? 'obtido' : '★★★★★') + (up ? ' · DESTAQUE' : '') + '</small></div>';
        }).join('');
      }

      function pickFeatured(cands, b) {
        const up = cands.filter(id => b.featured.includes(id)), rest = cands.filter(id => !b.featured.includes(id));
        if (!up.length || !rest.length) return pick(cands);
        return Math.random() < b.rate ? pick(up) : pick(rest);
      }
      // entrega um personagem: novo, cópia (até COPIA.max) ou núcleos se já estiver no máximo
      function darPersonagem(id, qtd) {
        const r = { isNew: false, cop: 0, excesso: 0 };
        for (let i = 0; i < (qtd || 1); i++) {
          if (!save.owned.includes(id)) { save.owned.push(id); r.isNew = true; }
          else if (cop(id) >= COPIA.max) { save.mats += COPIA.excesso; r.excesso += COPIA.excesso; }
          else save.cop[id] = cop(id) + 1;
        }
        r.cop = cop(id);
        return r;
      }
      function roll(n) {
        const b = curBanner(), out = [];
        save.tiros -= n;
        for (let i = 0; i < n; i++) {
          const r = Math.random();
          save.pity[b.id] = (save.pity[b.id] | 0) + 1;
          if (save.pity[b.id] >= PITY || r < 0.06) {
            save.pity[b.id] = 0;
            const missing = b.pool.filter(id => !save.owned.includes(id));
            const id = pickFeatured(missing.length ? missing : b.pool, b), g = darPersonagem(id);
            out.push({ stars: 5, id, isNew: g.isNew, cop: g.cop, excesso: g.excesso });
          } else {
            out.push({ stars: r < 0.26 ? 4 : 3 });
          }
        }
        save.hist = out.map(r => ({ s: r.stars, id: r.id || '', b: b.title, d: Date.now() })).reverse().concat(save.hist).slice(0, 100);
        persist();
        return out;
      }

      const pullEl = $('pull');
      let pull = null;
      function startPull(n) {
        if (save.tiros < n) { Sis.aviso('Tiros insuficientes. Ganhe mais em Missões, Login, Provas e Correio.'); sfx.ui(); return false; }
        const results = roll(n);
        Sis.ev('invocar', n);
        const top = Math.max(...results.map(r => r.stars));
        pull = {
          n, results, t: 0, phase: 'fall', bid: activeBanner,
          color: top === 5 ? '#ffd84d' : top === 4 ? '#b57bff' : '#5aa2ff',
          reveals: results.filter(r => r.stars === 5)
        };
        pullEl.hidden = false;
        setPhase('fall');
        sfx.gacha(top);
        refreshBanner();
      }

      function setPhase(phase) {
        pull.phase = phase;
        pull.t = 0;
        pullEl.dataset.phase = phase;
        const info = $('pullInfo'), grid = $('pullGrid');
        info.textContent = '';
        grid.textContent = '';
        if (phase === 'reveal') {
          const r = pull.current, c = ROSTER[r.id];
          info.innerHTML = '<div class="stars">★★★★★</div><h3 style="color:' + c.color + '">' + c.name + '</h3><p>' + c.role + '</p>' + (r.isNew ? '' : '<div class="copinfo">' + copStars(r.cop) + '</div>')
            + '<small>' + (r.isNew ? 'Novo!' : r.excesso ? 'Cópias no máximo · +' + r.excesso + ' núcleos' : 'Cópia ' + r.cop + '/' + COPIA.max + ' · kit e dano aprimorados') + ' · toque para continuar</small>';
          sfx.gacha(5);
        }
        if (phase === 'grid') {
          grid.innerHTML = pull.results.map((r, i) => {
            const style = 'style="animation-delay:' + i * 0.05 + 's"';
            if (r.stars === 5) return '<div class="res s5" ' + style + '>' + fighterIcon(r.id) + '<b>' + ROSTER[r.id].name + '</b><small>' + (r.isNew ? 'NOVO' : r.excesso ? '+' + r.excesso + ' núcleos' : 'Cópia ' + r.cop + '/' + COPIA.max) + '</small></div>';
            const four = r.stars === 4;
            return '<div class="res s' + r.stars + '" ' + style + '>' + svgIcon(four ? 'star' : 'drop', four ? '#b57bff' : '#5aa2ff') + '<b>' + (four ? 'Núcleo' : 'Fragmento') + '</b><small>' + '★'.repeat(r.stars) + '</small></div>';
          }).join('');
          txt($('again'), 'Mais ' + pull.n); $('again').disabled = save.tiros < pull.n;
          $('toTeam').hidden = !pull.results.some(r => r.isNew);
        }
      }

      function advancePull() {
        if (!pull || pull.phase === 'grid' || pull.t < 0.25) return;
        pull.current = pull.reveals.shift();
        setPhase(pull.current ? 'reveal' : 'grid');
      }
      function closePull() { pull = null; pullEl.hidden = true; flushBanners(); refreshBanner(); }

      $('pullStage').addEventListener('click', advancePull);
      $('again').addEventListener('click', () => {
        const n = pull.n, bid = pull.bid;
        if (save.tiros < n) return;
        flushBanners();
        if (!getBanner(bid)) { closePull(); return; }
        startPull(n);
      });
      $('skip').addEventListener('click', () => { sfx.ui(); pull.reveals = []; setPhase('grid'); });
      function painel(titulo, linhas) {
        $('gpTitle').textContent = titulo;
        $('gpList').textContent = linhas.join('\n');
        $('gpanel').hidden = false;
      }
      $('gpClose').addEventListener('click', () => { sfx.back(); $('gpanel').hidden = true; });
      $('btRates').addEventListener('click', () => {
        const b = curBanner();
        painel(TXT.taxas, ['5★  6%', '4★  20%', '3★  74%', '', TXT.garantia(PITY),
          b.featured.length ? TXT.destaque(Math.round(b.rate * 100), b.featured.map(i => ROSTER[i].name).join(', ')) : TXT.semDestaque,
          TXT.prioridade, '', 'Personagens: ' + b.pool.map(i => ROSTER[i].name).join(', ')]);
      });
      $('btHist').addEventListener('click', () => painel(TXT.historico, save.hist.length ? save.hist.map(r =>
        '★'.repeat(r.s) + '  ' + (r.id && ROSTER[r.id] ? ROSTER[r.id].name : r.s === 4 ? 'Núcleo' : 'Fragmento') + '  (' + r.b + ', ' + new Date(r.d).toLocaleDateString('pt-BR') + ')') : [TXT.vazio]));
      $('closePull').addEventListener('click', () => { sfx.back(); closePull(); });
      $('toTeam').addEventListener('click', () => { sfx.ui(); closePull(); go('team'); });
      document.querySelectorAll('[data-pull]').forEach(b => b.addEventListener('click', () => { if (startPull(+b.dataset.pull) !== false) persist(); }));

      // canvas do banner e tiros
      function fitCanvas(el) {
        const w = el.clientWidth, h = el.clientHeight;
        if (el.width !== Math.round(w * DPR) || el.height !== Math.round(h * DPR)) {
          el.width = Math.round(w * DPR);
          el.height = Math.round(h * DPR);
        }
        const c = el.getContext('2d');
        c.setTransform(DPR, 0, 0, DPR, 0, 0);
        c.clearRect(0, 0, w, h);
        return [c, w, h];
      }
      const miniProj = (cx, cy, s) => (x, y, z) => [cx + x * s, cy + (z * SP - y * CP) * s];

      function drawBanner(t) {
        const [c, w, h] = fitCanvas($('bannerCv'));
        if (!w || !h) return;

        const bn = curBanner(), pool = bn.pool;
        const arte = bn.img && imagem(bn.img);
        if (arte) {
          const k = Math.max(w / arte.width, h / arte.height);
          c.drawImage(arte, (w - arte.width * k) / 2, (h - arte.height * k) / 2, arte.width * k, arte.height * k);
          return;
        }
        pool.forEach((id, i) => {
          c.fillStyle = ROSTER[id].color;
          c.globalAlpha = 0.16;
          const nn = pool.length, x = w * (i / nn);
          c.beginPath();
          c.moveTo(x + 30, 0); c.lineTo(x + w / nn + 30, 0);
          c.lineTo(x + w / nn - 30, h); c.lineTo(x - 30, h);
          c.closePath();
          c.fill();
          c.globalAlpha = 1;
        });

        const nP = pool.length, gap = nP === 2 ? 3.8 : 2.0;
        const span = nP === 1 ? 1.1 : (nP - 1) * gap / 2 + 1.1;
        const s = Math.min(w / (2 * Math.max(3.1, span)), h / 3.1);
        const slots = pool.map((_, i) => nP === 1 ? 0 : (i - (nP - 1) / 2) * gap);
        const bySlot = slots.map((_, i) => i).sort((p, q) => Math.abs(slots[p]) - Math.abs(slots[q]) || p - q);
        const order = pool.slice().sort((p, q) => bn.featured.includes(q) - bn.featured.includes(p));

        const sizeOf = (id, x) => { const z = BANNER_SIZE[id] || 1.1; return nP < 3 ? z : x === 0 ? Math.max(z, 1.1) : Math.min(z, 1.02); };
        const layout = bySlot.map((si, k) => [order[k], slots[si], sizeOf(order[k], slots[si])])
          .sort((p, q) => Math.abs(q[1]) - Math.abs(p[1]) || p[1] - q[1]);

        layout.forEach(([id, dx, size], i) => {
          const cx = w / 2 + dx * s, P = miniProj(cx, h * 0.82, s);
          c.fillStyle = 'rgba(0,0,0,.4)';
          c.beginPath();
          c.ellipse(cx, h * 0.84, size * s * 0.72, size * s * 0.26, 0, 0, 6.283);
          c.fill();
          drawFighter(c, P, id, 0, 0.1 + Math.sin(t * 2 + i * 2) * 0.08, 0, size, 0.65 + Math.sin(t * 0.8 + i) * 0.55, { glow: 0.25, orbs: 4, show: true });
        });
      }

      function drawPull(t) {
        const [c, w, h] = fitCanvas($('pullCv'));
        if (!w || !h) return;
        const cx = w / 2, cy = h * 0.46, s = Math.min(w / 4.2, h / 6, 100);
        if (pull.phase === 'fall') {
          const q = Math.min(1, pull.t / 0.9), y = lerp(-h * 0.2, cy, q * q);
          c.strokeStyle = pull.color;
          c.lineCap = 'round';
          for (let i = 0; i < 7; i++) {
            const x = cx + (i - 3) * s * 0.16;
            c.globalAlpha = (1 - q * 0.6) * 0.6;
            c.lineWidth = 3;
            c.beginPath();
            c.moveTo(x, y - s * 0.6);
            c.lineTo(x, y - s * (1.6 + (i % 3) * 0.5));
            c.stroke();
          }
          c.globalAlpha = 1;
          drawCube(c, miniProj(cx, y + s * 0.4, s), 0, 0, 0, 1, pull.t * 7, pull.color);
          if (q >= 1) {
            const r = (pull.t - 0.9) * s * 7;
            c.globalAlpha = Math.max(0, 1 - (pull.t - 0.9) * 2);
            c.lineWidth = 6;
            c.beginPath();
            c.ellipse(cx, cy + s * 0.4, r, r * SP, 0, 0, 6.283);
            c.stroke();
            c.globalAlpha = 1;
          }
          if (pull.t > 1.4) advancePull();
        } else if (pull.phase === 'reveal') {
          const id = pull.current.id, color = ROSTER[id].color, grow = 1 + Math.max(0, 0.35 - pull.t) * 1.6;
          c.save();
          c.translate(cx, cy);
          c.rotate(t * 0.25);
          c.fillStyle = color;
          c.globalAlpha = 0.14;
          for (let i = 0; i < 12; i++) {
            c.rotate(Math.PI / 6);
            c.beginPath();
            c.moveTo(0, 0); c.lineTo(-24, -h); c.lineTo(24, -h);
            c.closePath();
            c.fill();
          }
          c.restore();
          drawFighter(c, miniProj(cx, cy + s * 0.6 * grow, s * grow), id, 0, 0, 0, 1.25, 0.6 + Math.sin(t * 1.2) * 0.6, { glow: 0.35, orbs: 5, show: true });
          if (pull.t < 0.3) {
            c.fillStyle = 'rgba(255,255,255,' + (1 - pull.t / 0.3) + ')';
            c.fillRect(0, 0, w, h);
          }
        }
      }

      // modo provas

      const BOSS_LIMIT = 120;
      const ROOMS = [
        { n: 'Boss 1', name: 'Guardião Fendido', weak: 'crit',  tag: 'Dano crítico',        rec: ['atk', 'buf', 'deb'], hp: 1.5e14, color: '#ff5a47' },
        { n: 'Boss 2', name: 'Colosso Podre',    weak: 'dot',   tag: 'Dano contínuo (DoT)', rec: ['kit', 'iri', 'nox'], hp: 3.0e14, color: '#2fd6b5' },
        { n: 'Boss 3', name: 'Elo Partido',      weak: 'chain', tag: 'Dano Chain',          rec: ['zah', 'lyr', 'kai'], hp: 5.0e14, color: '#38e8ff' }
      ];
      const RES_BASE = 0.6;
      const fmtT = s => Math.floor(s / 60) + ':' + dec(s % 60, 1).padStart(4, '0');
      const canRoom = i => true;
      const TEAMS_KEY = 'build6.bossteams';
      // semana das provas: cada boss só pode ser vencido 1x por semana e cada vitória "gasta" os personagens do time
      const bossSemana = () => { const w = Sis.semana(); if (save.prova.w !== w) { save.prova = { w, cl: {} }; persist(); } return save.prova; };
      const bossFeito = i => !!bossSemana().cl[i];
      const bloqueados = i => { const cl = bossSemana().cl, set = {}; for (const k in cl) if (+k !== i) cl[k].team.forEach(id => { set[id] = +k; }); return set; };
      const proximoBoss = () => ROOMS.findIndex((_, i) => !bossFeito(i));
      function loadBossTeams() {
        let t = null;
        try { t = JSON.parse(localStorage.getItem(TEAMS_KEY)); } catch (_) {}
        return ROOMS.concat([INF]).map((r, i) => {
          const bl = i < ROOMS.length ? bloqueados(i) : {}, ok = id => ROSTER[id] && save.owned.includes(id) && !bl[id];
          const own = ((t && t[i]) || r.rec).filter(ok).slice(0, 3);
          return own.length ? own : r.rec.filter(ok);
        });
      }
      function saveBossTeams(arr) { try { localStorage.setItem(TEAMS_KEY, JSON.stringify(arr)); } catch (_) {} }
      const INF = { n: 'Infinito', name: 'Sentinela Infinita', tag: 'muda a cada nível', rec: ['atk', 'buf', 'deb'], hp: 1.2e11, color: '#c58bff' };
      const infHp = lv => 1.2e11 * Math.pow(1.4, lv - 1), infMats = lv => Math.round(15 * Math.pow(1.12, lv - 1));
      const roomAt = i => i >= ROOMS.length ? INF : ROOMS[i];
      const infRoom = lv => { const w = ROOMS[(lv - 1) % 3]; return { name: 'Sentinela Infinita · Nv ' + lv, weak: w.weak, color: w.color, hp: infHp(lv) }; };
      const Run = {
        inf: null, on: false, room: 0, pending: false, prev: null, done: null, dmg: 0, contrib: {},
        begin(i, team, inf) {
          if (!inf && bossFeito(i)) { Sis.aviso('Este boss já foi vencido nesta semana.'); return go('modes'); }
          if (!inf) { const bl = bloqueados(i); team = (team || []).filter(id => !bl[id]); if (!team.length) return go('modes'); }
          this.room = i; this.pending = true; this.inf = inf ? { lv: 1, mats: 0 } : null;
          if (!this.prev) this.prev = save.team.slice();
          this.lastTeam = (team || this.lastTeam || roomAt(i).rec).slice();
          save.team = this.lastTeam.slice();
          go('play');
        },
        restore() { if (this.prev) { save.team = this.prev; this.prev = null; } },
        setup() {
          if (!this.pending) {
            this.on = false; this.inf = null; this.restore();
            Object.assign(dummy, { name: 'DUMMY', hp: 0, maxHp: 0, res: null, size: 1.7, col: '#a9b2c6', r: 1.15 });
            root.classList.remove('run'); $('bossbar').hidden = true;
            return;
          }
          this.pending = false; this.on = true; this.done = null; this.dmg = 0; this.contrib = {}; this.premio = '';
          const r = this.inf ? infRoom(1) : ROOMS[this.room]; this.t0 = 0; this.respawn = 0;
          save.team.forEach(id => { this.contrib[id] = 0; });
          Object.assign(dummy, { name: r.name.toUpperCase(), hp: r.hp, maxHp: r.hp, size: 2.1, col: r.color, r: 1.4,
            res: { crit: RES_BASE, hit: RES_BASE, dot: RES_BASE, chain: RES_BASE } });
          dummy.res[r.weak] = 1;
          root.classList.add('run'); $('bossbar').hidden = false;
          $('bName').textContent = r.name;
        },
        spawn() {
          const r = infRoom(this.inf.lv);
          Object.assign(dummy, { name: 'SENTINELA Nv ' + this.inf.lv, hp: r.hp, maxHp: r.hp, col: r.color, alive: true, shake: 0, flash: 0,
            res: { crit: RES_BASE, hit: RES_BASE, dot: RES_BASE, chain: RES_BASE } });
          dummy.res[r.weak] = 1; this.t0 = time; this.respawn = 0;
          $('bName').textContent = r.name;
          burst(dummy.x, 1, dummy.z, r.color, 40, 8); ring(dummy.x, dummy.z, r.color, 8, 0.7, 10);
        },
        // vitória numa prova: trava o boss até o reset, gasta o time, paga recompensas e manda o tempo ao ranking
        vitoria() {
          const w = bossSemana();
          if (w.cl[this.room]) return;
          const team = this.lastTeam.slice(), t = Math.round(this.done.at * 100) / 100;
          w.cl[this.room] = { t, team };
          save.tiros += PROVAS.tirosPorBoss; save.mats += PROVAS.nucleosPorBoss;
          const k = String(this.room); if (!save.pb[k] || t < save.pb[k]) save.pb[k] = t;
          this.premio = PROVAS.tirosPorBoss + ' tiros e ' + PROVAS.nucleosPorBoss + ' núcleos';
          persist(); Sis.ev('prova', 1); Sis.enviarTempo(this.room, t, team);
        },
        kind(crit, o) { return o.kind || (o.dot ? 'dot' : o.chain ? 'chain' : crit ? 'crit' : 'hit'); },
        mod(v, crit, o, t) { return this.on && t === dummy && !this.done && !this.respawn ? v * dummy.res[this.kind(crit, o)] : v; },
        hit(v, o, t) {
          if (!this.on || t !== dummy || this.done || this.respawn) return;
          const w = o.who || 'kit';
          this.dmg += v; this.contrib[w] = (this.contrib[w] || 0) + v;
          dummy.hp = Math.max(0, dummy.hp - v);
          if (dummy.hp > 0) return;
          if (this.inf) {
            const g = infMats(this.inf.lv); this.inf.mats += g; save.mats += g; this.inf.lv++; save.infBest = Math.max(save.infBest, this.inf.lv - 1); Sis.ev('inf', 1); persist();
            dummy.alive = false; this.respawn = time + 1.4;
            shake = 2; flash = 1; freeze = 0.2; crackT = 1; burst(dummy.x, 1, dummy.z, '#c58bff', 60, 10); ring(dummy.x, dummy.z, '#ffffff', 9, 0.8, 12); sfx.cap();
            banner = { title: 'Nv ' + (this.inf.lv - 1) + ' derrotado · +' + g + ' núcleos', value: this.dmg, t: 0, ob: true };
            return;
          }
          this.done = { at: time };
          this.vitoria();
          dummy.alive = false;
          shake = 2; flash = 1; freeze = 0.2; crackT = 1;
          burst(dummy.x, 1, dummy.z, ROSTER[st.active].color, 60, 10);
          ring(dummy.x, dummy.z, '#ffffff', 9, 0.8, 12);
          sfx.cap();
          banner = { title: 'Boss derrotado', value: this.dmg, t: 0, ob: true };
        },
        hud() {
          if (!this.on) return;
          $('bFill').style.width = (dummy.hp / dummy.maxHp * 100).toFixed(2) + '%';
          txt($('bHp'), short(dummy.hp) + ' / ' + short(dummy.maxHp));
          if (this.inf && this.respawn && time >= this.respawn) this.spawn();
          const t0 = this.inf ? this.t0 : 0, left = Math.max(0, BOSS_LIMIT - ((this.done ? this.done.at : time) - t0));
          txt($('bTime'), (this.done && !this.done.fail && !this.inf ? 'Tempo ' + fmtT(this.done.at) : fmtT(left)));
          $('bTime').style.color = !this.done && left < 20 ? '#ff4257' : '';
          if (!this.done && !this.respawn && time - t0 >= BOSS_LIMIT) {
            this.done = { at: time, fail: true };
            banner = { title: this.inf ? 'Tempo esgotado · Nv ' + this.inf.lv : 'Tempo esgotado, dano total', value: this.dmg, t: 0 };
            shake = 1; sfx.cap();
          }
          if (this.done && time - this.done.at > 1.8) this.finish();
        },
        finish() {
          const r = this.inf ? INF : ROOMS[this.room], list = Object.entries(this.contrib).sort((a, b) => b[1] - a[1]);
          const fail = !!this.done.fail;
          $('rTitle').textContent = this.inf ? 'Infinito · caiu no Nv ' + this.inf.lv + ' (recorde Nv ' + save.infBest + ')' : (fail ? 'FALHOU · ' : 'Vitória · ') + r.n + ' · ' + r.name;
          $('rDmg').textContent = full(this.dmg);
          $('rTime').textContent = this.inf ? (this.inf.lv - 1) + ' bosses · +' + this.inf.mats + ' núcleos' : fail ? 'Faltaram ' + dec(dummy.hp / dummy.maxHp * 100, 1) + '% da vida' : fmtT(this.done.at);
          $('rList').innerHTML = list.map(([id, v]) => {
            const c = ROSTER[id], p = this.dmg ? v / this.dmg * 100 : 0;
            return '<div class="rrow" style="--c:' + c.color + '">' + fighterIcon(id) + '<div class="rb"><div class="rt"><b>' + c.name
              + '</b><span>' + short(v) + ' · ' + dec(p, 1) + '%</span></div><div class="rbar"><i style="width:' + p.toFixed(1) + '%"></i></div></div></div>';
          }).join('');
          $('rReward').textContent = !fail && !this.inf ? 'Recompensa: ' + this.premio + ' · boss travado até o reset da semana' : '';
          $('rAgain').hidden = !fail && !this.inf;
          $('rNext').hidden = !!this.inf || fail || proximoBoss() < 0;
          if (fail) sfx.ui(); else sfx.gacha(5);
          go('result');
        }
      };
      $('rAgain').addEventListener('click', () => { sfx.ui(); Run.begin(Run.room, Run.lastTeam, !!Run.inf); });
      $('rNext').addEventListener('click', () => { sfx.ui(); Run.restore(); openPick(proximoBoss()); });

      function renderModes() {
        const el = $('roomList'), teams = loadBossTeams(), w = bossSemana();
        el.textContent = '';
        $('bdMats2').textContent = save.mats;
        $('modesReset').textContent = 'Reinicia em ' + fmtLeft(Sis.proximoReset() - Live.now()) + ' · cada boss rende ' + PROVAS.tirosPorBoss + ' tiros + ' + PROVAS.nucleosPorBoss + ' núcleos, 1 vez por semana';
        ROOMS.forEach((r, i) => {
          const done = w.cl[i], bl = bloqueados(i), nbl = Object.keys(bl).length;
          const b = document.createElement('button');
          b.type = 'button'; b.className = 'room' + (done ? ' done' : '');
          b.style.setProperty('--c', r.color);
          b.innerHTML = '<div class="rh"><b>' + r.n + '</b><span>' + r.name + '</span>' + (done ? '<i class="rtag">VENCIDO ' + fmtT(done.t) + '</i>' : '') + '</div>'
            + '<div class="rw">Fraco a <em>' + r.tag + '</em> · resiste ' + Math.round((1 - RES_BASE) * 100) + '% ao resto</div>'
            + '<div class="rteam">' + (done ? done.team : teams[i]).map(id => '<span>' + fighterIcon(id) + ROSTER[id].short + '</span>').join('') + (!done && !teams[i].length ? '<span class="no">sem time disponível</span>' : '') + '</div>'
            + '<div class="rhp">Vida: ' + short(r.hp) + ' · limite ' + fmtT(BOSS_LIMIT) + (done ? ' · volta no próximo reset' : nbl ? ' · ' + nbl + ' personagem(ns) gastos em outros bosses' : ' · toque para montar o time') + '</div>';
          b.addEventListener('click', () => { sfx.ui(); if (done) return Sis.aviso(r.name + ' já foi vencido nesta semana.'); openPick(i); });
          el.appendChild(b);
        });
        const bi = document.createElement('button');
        bi.type = 'button'; bi.className = 'room'; bi.style.setProperty('--c', INF.color);
        bi.innerHTML = '<div class="rh"><b>Infinito</b><span>' + INF.name + '</span></div>'
          + '<div class="rw">Farm livre, sem trava semanal e sem restrição de personagens. Cada vez que cai, <em>renasce com mais vida</em> e outra fraqueza. Ganhe núcleos para melhorar as peças da Build.</div>'
          + '<div class="rteam">' + (teams[ROOMS.length].length ? teams[ROOMS.length].map(id => '<span>' + fighterIcon(id) + ROSTER[id].short + '</span>').join('') : '<span class="no">sem time</span>') + '</div>'
          + '<div class="rhp">Recorde: Nv ' + save.infBest + ' · ' + fmtT(BOSS_LIMIT) + ' por boss · toque para montar o time</div>';
        bi.addEventListener('click', () => { sfx.ui(); openPick(ROOMS.length); });
        el.appendChild(bi);
      }

      let pickRoom = 0, pickTeam = [];
      function openPick(i) {
        if (i < 0 || i > ROOMS.length) return go('modes');
        if (i < ROOMS.length && bossFeito(i)) return go('modes');
        pickRoom = i; pickTeam = loadBossTeams()[i].slice();
        go('bosspick');
        renderPick();
      }
      function renderPick() {
        const r = roomAt(pickRoom), sl = $('pkSlots'), ro = $('pkRoster');
        $('pkTitle').textContent = r.n + ' · ' + r.name;
        $('pkInfo').innerHTML = (pickRoom >= ROOMS.length ? 'Vida inicial <b>' + short(r.hp) + '</b> · cresce a cada vitória · cada boss em <b>' + fmtT(BOSS_LIMIT) + '</b>. ' : 'Vida <b>' + short(r.hp) + '</b> · fraco a <b>' + r.tag + '</b> · derrote em <b>' + fmtT(BOSS_LIMIT) + '</b> ou falha. ') + (pickRoom < ROOMS.length ? (Sis.rankAviso() ? '<b>' + Sis.rankAviso() + '</b> ' : '') + 'Personagens que venceram outro boss nesta semana ficam bloqueados aqui. ' : '') + 'Escolha até 3 unidades.';
        $('pkBox').style.setProperty('--c', r.color);
        sl.textContent = ''; ro.textContent = '';
        for (let k = 0; k < 3; k++) {
          const id = pickTeam[k], b = document.createElement('button');
          b.type = 'button'; b.className = 'slot';
          if (id) {
            b.style.setProperty('--c', ROSTER[id].color);
            b.innerHTML = fighterIcon(id) + '<b>' + ROSTER[id].name + '</b>' + copStars(cop(id)) + '<small>tirar</small>';
            b.addEventListener('click', () => { sfx.ui(); pickTeam.splice(k, 1); renderPick(); });
          } else { b.classList.add('empty'); b.innerHTML = '<b>Vazio</b>'; b.disabled = true; }
          sl.appendChild(b);
        }
        const bl = pickRoom < ROOMS.length ? bloqueados(pickRoom) : {};
        for (const id in ROSTER) {
          if (!save.owned.includes(id)) continue;
          const c = ROSTER[id], used = pickTeam.includes(id), b = document.createElement('button');
          b.type = 'button'; b.className = 'card' + (used ? ' used' : '') + (bl[id] !== undefined ? ' travado' : '');
          if (bl[id] !== undefined) b.disabled = true;
          b.style.setProperty('--c', c.color);
          b.innerHTML = fighterIcon(id) + '<span><b>' + c.name + '</b>' + copStars(cop(id)) + '<small>' + c.role + '</small><em>' + (bl[id] !== undefined ? 'Usado no Boss ' + (bl[id] + 1) : used ? 'No time' : pickTeam.length >= 3 ? 'Time cheio' : 'Colocar') + '</em></span>';
          b.addEventListener('click', () => {
            sfx.ui();
            if (used) pickTeam.splice(pickTeam.indexOf(id), 1); else if (pickTeam.length < 3) pickTeam.push(id); else return;
            renderPick();
          });
          const ib = document.createElement('i'); ib.className = 'inf-btn'; ib.textContent = 'i';
          ib.addEventListener('click', ev => { ev.stopPropagation(); sfx.ui(); openUnit(id); });
          b.appendChild(ib);
          ro.appendChild(b);
        }
        $('pkGo').disabled = !pickTeam.length;
      }
      $('pkGo').addEventListener('click', () => {
        sfx.ui();
        const all = loadBossTeams(); all[pickRoom] = pickTeam.slice(); saveBossTeams(all);
        Run.begin(pickRoom, pickTeam, pickRoom >= ROOMS.length);
      });

      // notícias, banners e atualização
      const Live = (() => {
        const CONFIG_URL = 'config.json';
        const POLL_MS = 10 * 60 * 1000;
        const TIMEOUT_MS = 8000;
        const TZ = '-03:00';
        const STORE_KEY = 'build6.live';
        const ID_RE = /^[a-z0-9][a-z0-9_-]{0,31}$/i;
        const CALM = ['menu', 'gacha', 'team', 'build', 'modes', 'options', 'credits', 'conta', 'correio', 'missoes', 'ranking'];
        const warn = m => console.warn('[live] ' + m);
        const inRoster = x => typeof x === 'string' && Object.prototype.hasOwnProperty.call(ROSTER, x);

        let cfg = null, offset = 0, timeSrc = 'device', status = 'builtin';
        let lastFetch = 0, inflight = null, lastSig = null, updateReady = false, regP = null;
        let queue = [], qTotal = 0;
        const now = () => Date.now() + offset;
        const modal = $('annModal');

        function parseWhen(v, isEnd) {
          if (v == null || v === '') return isEnd ? Infinity : -Infinity;
          if (typeof v !== 'string') return NaN;
          const s = v.trim();
          if (/^\d{4}-\d{2}-\d{2}$/.test(s)) return Date.parse(s + 'T00:00:00' + TZ) + (isEnd ? 864e5 : 0);
          if (/T\d{2}:\d{2}(:\d{2}(\.\d+)?)?$/.test(s)) return Date.parse(s + TZ);
          return Date.parse(s);
        }

        const str = (v, max) => typeof v === 'string' ? v.trim().slice(0, max) : '';
        function ids(list, where) {
          const out = [];
          for (const x of Array.isArray(list) ? list : []) {
            if (inRoster(x)) { if (!out.includes(x)) out.push(x); }
            else warn(where + ': personagem "' + x + '" não existe no ROSTER, ignorado');
          }
          return out;
        }
        function sanitize(raw) {
          if (!raw || typeof raw !== 'object' || Array.isArray(raw)) throw new Error('config inválida');
          const out = { announcements: [], banners: [] }, seenA = new Set(), seenB = new Set();
          const lista = raw.noticias || raw.announcements;
          for (const a of (Array.isArray(lista) ? lista : []).slice(0, 40)) {
            if (!a || typeof a !== 'object') continue;
            const id = str(a.id, 64), title = str(a.titulo || a.title, 120), text = str(a.texto || a.text, 3000);
            if (!id || seenA.has(id) || !(title || text)) continue;
            const startMs = parseWhen(a.inicio || a.start, false), endMs = parseWhen(a.fim || a.end, true);
            if (Number.isNaN(startMs) || Number.isNaN(endMs)) continue;
            seenA.add(id);
            out.announcements.push({ id, title, text, startMs, endMs, tipo: TXT.tipos[a.tipo] ? a.tipo : 'aviso',
              img: urlImagem(a.imagem), itens: (Array.isArray(a.itens) ? a.itens : []).slice(0, 30).map(x => str(x, 200)).filter(Boolean),
              popup: a.popup !== false, banner: str(a.banner, 32), data: str(a.inicio || a.start, 10) });
          }
          out.correio = [];
          const seenM = new Set();
          for (const m of (Array.isArray(raw.correio) ? raw.correio : []).slice(0, 60)) {
            if (!m || typeof m !== 'object') continue;
            const id = str(m.id, 64), titulo = str(m.titulo, 80), texto = str(m.texto, 1500);
            if (!id || seenM.has(id) || !titulo) continue;
            const startMs = parseWhen(m.inicio, false), endMs = parseWhen(m.fim, true);
            if (Number.isNaN(startMs) || Number.isNaN(endMs)) continue;
            const rec = Sis.limparRec(m.recompensas, inRoster);
            seenM.add(id);
            out.correio.push({ id: 'g:' + id, titulo, texto, rec, startMs, endMs });
          }
          out.versao = str(raw.versao, 20);
          for (const b of (Array.isArray(raw.banners) ? raw.banners : []).slice(0, 12)) {
            if (!b || typeof b !== 'object') continue;
            if (typeof b.id !== 'string' || !ID_RE.test(b.id) || seenB.has(b.id)) { warn('banner com id inválido/repetido ignorado'); continue; }
            const pool = ids(b.pool, 'banner "' + b.id + '"');
            if (!pool.length) { warn('banner "' + b.id + '": pool sem personagens válidos, ignorado'); continue; }
            const startMs = parseWhen(b.start, false), endMs = parseWhen(b.end, true);
            if (Number.isNaN(startMs) || Number.isNaN(endMs)) { warn('banner "' + b.id + '": data inválida, ignorado'); continue; }
            const featured = ids(b.featured, 'banner "' + b.id + '" (featured)').filter(x => pool.includes(x));
            const rate = typeof b.featuredRate === 'number' && b.featuredRate >= 0 && b.featuredRate <= 1 ? b.featuredRate : FEATURED_RATE;
            const color = typeof b.color === 'string' && /^#[0-9a-f]{3,8}$/i.test(b.color) ? b.color : ROSTER[featured[0] || pool[0]].color;
            const title = str(b.title, 60) || b.id;
            seenB.add(b.id);
            out.banners.push({ id: b.id, title, tab: str(b.tab, 28) || str(b.title, 28) || b.id, desc: str(b.desc, 120),
              pool, featured, rate, rerun: b.rerun === true, color, img: urlImagem(b.imagem), startMs, endMs });
          }
          return out;
        }

        function loadStored() {
          try {
            const o = JSON.parse(localStorage.getItem(STORE_KEY));
            if (o && o.raw) { cfg = sanitize(o.raw); offset = +o.offset || 0; timeSrc = o.timeSrc === 'server' ? 'server' : 'device'; status = 'cache'; }
          } catch (_) { cfg = null; }
        }
        function store(raw) {
          try { localStorage.setItem(STORE_KEY, JSON.stringify({ raw, offset, timeSrc, at: Date.now() })); } catch (_) {}
        }

        async function fetchConfig() {
          const ctl = new AbortController(), to = setTimeout(() => ctl.abort(), TIMEOUT_MS), t0 = Date.now();
          try {
            const res = await fetch(CONFIG_URL + '?t=' + Date.now(), { cache: 'no-store', signal: ctl.signal });
            const t1 = Date.now();
            if (!res.ok) throw new Error('HTTP ' + res.status);
            const raw = await res.json();
            const clean = sanitize(raw);
            const srv = Date.parse(res.headers.get('date') || '');
            if (isFinite(srv)) {
              offset = srv + (+res.headers.get('age') || 0) * 1000 - (t0 + t1) / 2;
              timeSrc = 'server';
            }
            cfg = clean; status = 'online';
            store(raw);
          } finally { clearTimeout(to); }
        }
        function poll() {
          if (inflight) return inflight;
          lastFetch = Date.now();
          inflight = fetchConfig()
            .catch(e => {
              status = cfg ? 'cache' : 'builtin';
              warn('config remota indisponível (' + (e && e.message || e) + '): usando ' + (cfg ? 'a cópia salva' : 'os banners embutidos'));
            })
            .then(() => { inflight = null; recompute(); showUpdate(); });
          return inflight;
        }

        const activeBanners = () => { const t = now(); return cfg ? cfg.banners.filter(b => t >= b.startMs && t < b.endMs) : []; };
        const activeMails = () => { const t = now(); return cfg && cfg.correio ? cfg.correio.filter(m => t >= m.startMs && t < m.endMs) : []; };
        const activeAnns = () => { const t = now(); return cfg ? cfg.announcements.filter(a => t >= a.startMs && t < a.endMs) : []; };
        function recompute() {
          const act = activeBanners();
          const sig = JSON.stringify(act.map(b => [b.id, b.title, b.tab, b.desc, b.pool, b.featured, b.rate, b.rerun, b.color, b.img, b.endMs]));
          if (sig !== lastSig) { lastSig = sig; setBanners(act.length ? act.map(b => ({ ...b })) : builtinList()); }
          else if (screen === 'gacha' && !pull) refreshBanner();
          updateAnnBadge();
          maybeAnnounce();
          Sis.correioMudou();
        }

        function renderAnn() {
          const a = queue[0], idx = qTotal - queue.length + 1;
          txt($('annCount'), qTotal > 1 ? 'Aviso ' + idx + ' de ' + qTotal : 'Aviso');
          txt($('annTitle'), a.title || 'Novidade');
          txt($('annText'), [a.text, ...a.itens.map(x => '• ' + x)].join('\n'));
          const im = $('annImg'); im.hidden = !a.img; if (a.img) im.src = a.img; else im.removeAttribute('src');
          txt($('annOk'), queue.length > 1 ? 'Próximo' : 'Entendi');
        }
        function maybeAnnounce(force) {
          if (!modal.hidden || $('boot')) return;
          if (!force && (!CALM.includes(screen) || pull)) return;
          const list = force ? activeAnns() : activeAnns().filter(a => a.popup && !save.seenAnn.includes(a.id));
          if (!list.length) return;
          queue = list.slice(); qTotal = queue.length;
          modal.hidden = false;
          renderAnn();
        }
        function closeAnn() {
          const a = queue.shift();
          if (a && !save.seenAnn.includes(a.id)) { save.seenAnn.push(a.id); save.seenAnn = save.seenAnn.slice(-200); persist(); }
          if (queue.length) renderAnn();
          else { modal.hidden = true; updateAnnBadge(); maybeAnnounce(); }
        }
        function updateAnnBadge() {
          const all = activeAnns(), unseen = all.filter(a => !save.seenAnn.includes(a.id)).length;
                    txt($('annBadge'), unseen ? String(unseen) : '');
          $('annBadge').hidden = !unseen;
        }
        $('annOk').addEventListener('click', () => { sfx.ui(); closeAnn(); });
        $('annBtn').addEventListener('click', () => { sfx.ui(); go('news'); });
        addEventListener('keydown', e => {
          if (!modal.hidden && (e.key === 'Escape' || e.key === 'Enter')) { e.stopImmediatePropagation(); e.preventDefault(); closeAnn(); }
        }, true);

        function registerSW() {
          if ('serviceWorker' in navigator && /^https?:$/.test(location.protocol)) navigator.serviceWorker.register('sw.js').catch(() => {});
        }
        const novaVersao = () => !!(cfg && cfg.versao && cfg.versao.localeCompare(VERSAO, undefined, { numeric: true }) > 0);
        async function atualizar() {
          try { for (const k of await caches.keys()) await caches.delete(k); } catch (_) {}
          location.reload();
        }
        function showUpdate() { if (novaVersao() && CALM.includes(screen)) $('updToast').hidden = false; }
        $('updBtn').addEventListener('click', atualizar);

        function init() {
          loadStored();
          recompute();
          registerSW();
          const primeira = poll();
          setInterval(poll, POLL_MS);
          setInterval(recompute, 60000);
          document.addEventListener('visibilitychange', () => {
            if (document.hidden) return;
            if (Date.now() - lastFetch > 60000) poll(); else recompute();
          });
          addEventListener('online', () => poll());
          return primeira;
        }

        return {
          init, novaVersao, atualizar, poll, now, parseWhen, sanitize, recompute, POLL_MS,
          onScreen() { if (!$('boot') && screen !== 'news') maybeAnnounce(); showUpdate(); },
          anns: activeAnns, mails: activeMails,
          markSeen() { activeAnns().forEach(a => { if (!save.seenAnn.includes(a.id)) save.seenAnn.push(a.id); }); persist(); updateAnnBadge(); },
          info: () => ({ status, timeSrc, offset, now: now(), banners: activeBanners().map(b => b.id), announcements: activeAnns().map(a => a.id) })
        };
      })();
      liveHook = () => Live.onScreen();

      renderBannerTabs();

      root.dataset.target = matchMedia('(pointer: coarse)').matches ? 'mobile' : 'pc';
      // loop principal
      function resize() {
        W = root.clientWidth || 390;
        H = root.clientHeight || 700;
        DPR = Math.min(GRAF.dpr, window.devicePixelRatio || 1);
        cv.width = Math.round(W * DPR);
        cv.height = Math.round(H * DPR);
        const land = W > H;
        S = clamp(Math.min(W / 11, H / (land ? 9.5 : 14)), 24, 58);
        originY = land ? 0.56 : 0.45;
      }
      addEventListener('resize', resize);
      if (window.ResizeObserver) new ResizeObserver(resize).observe(root);

      let last = performance.now();
      function frame(now) {
        if (now - last < 1000 / GRAF.fps - 3) { requestAnimationFrame(frame); return; }
        contarFps(now);
        const dt = Math.min(0.05, Math.max(0, (now - last) / 1000));
        last = now;
        const t = now / 1000;
        if (screen === 'play') {
          update(dt, readInput());
          Build.energyTick();
          draw();
          updateHud();
        } else {
          drawPalco(t);
          if (screen === 'menu') drawNewsCard(t);
          else if (screen === 'news') {
            if (newsShown !== bannerList) renderNews();
            document.querySelectorAll('#newsList canvas').forEach(cv => paintNews(cv, cv._b, t));
          } else if (screen === 'gacha') {
            if (pull) { pull.t += dt; drawPull(t); }
            else drawBanner(t);
          }
        }
        requestAnimationFrame(frame);
      }

      aoMudarGraficos(resize);
      async function iniciar() {
        const passo = (p, t) => { $('bootBar').style.width = p + '%'; $('bootMsg').textContent = t; };
        const limite = (p, ms) => Promise.race([p, new Promise(r => setTimeout(r, ms))]).catch(() => {});
        applyNumFont(); resetBattle(); resize(); go('menu');
        requestAnimationFrame(frame);
        passo(10, TXT.boot.update);
        await limite(Live.init(), 9000);
        if (Live.novaVersao() && !sessionStorage.getItem('atualizou')) {
          sessionStorage.setItem('atualizou', '1');
          passo(40, TXT.boot.baixando);
          return Live.atualizar();
        }
        passo(55, TXT.boot.fontes);
        if (document.fonts) await limite(document.fonts.ready, 4000);
        passo(75, TXT.boot.imagens);
        const urls = [...Live.anns(), ...bannerList].map(x => x.img).filter(Boolean);
        await limite(Promise.all(urls.map(carregarImagem)), 6000);
        passo(100, TXT.boot.pronto);
        $('bootGo').hidden = false;
      }
      $('bootGo').addEventListener('click', () => { sfx.unlock(); $('boot').remove(); palcoIr(screen); Live.onScreen(); });
      Sis.iniciar({
        save, persist, exportar, carregar, go, sfx, ROSTER, fighterIcon, darPersonagem,
        now: Live.now, mails: Live.mails, tela: () => screen,
        refresh() { applyNumFont(); syncSoundBtns(); if (screen !== 'play' && screen !== 'result' && screen !== 'bosspick') go(screen); }
      });
      iniciar();
    })();
