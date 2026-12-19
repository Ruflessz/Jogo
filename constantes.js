
const VERSAO='1.4.0';
const DMG_CAP = 9999999999;
      const CARGA_MAX = 5, CARGA_BONUS = 0.6;
      const FLUXO_MAX = 6, FLUXO_BONUS = 0.5;
      const DOT_MAX = 8, DOT_TIME = 12, DOT_COEF = 1.5;
      const DOT_NEED = 10;
      const CHAIN_MAX = 8, CHAIN_TIME = 18, CHAIN_BONUS = 0.5;
      const PITY = 30;

      const SIL = {
        minDebuffs: 2, perDebuff: 0.2, cap: 1.0,
        ultCr: 6.0, ultDur: 12,
        m: {
          b: [2.2, 2.8, 4.2],
          s1: 30, s2: 42,
          awaken: 40,
          s1x: { rain: 12, fin: 60 },
          s2x: { slash: 16, pierce: 22, fin: 120 },
          tick: 200, tickEnh: 1.6
        }
      };

      const SUP = {
        atk: { per: 0.08, max: 3000 },
        sil: { per: 0.3, max: 3000 }
      };

      const ATK = {
        s1: 3, cuts: 3,
        s2: 18,
        ult: { cut: 3, fin: 1500 }
      };

      const KIT = {
        dots: 15,
        need: 5,
        skillBoom: 0.01,
        boom: 120,
        tick: 14,
        tickEvery: 1,
        ultBoom: 6.0,
        ultConsume: 0.5,
        ultDouble: 2,
        barDur: 10,
        barEvery: 0.5, barDots: 5, barBoom: 0.002,
        m: { s1: 6, s2: 10, bar: 4, ult: { open: 20, rain: 5, slam: 40 } }
      };

      // Golla · suporte natalina (valores em um lugar só)
      const GOL = {
        vuln: 0.5,                 // vulnerabilidade: +50% de todo dano recebido
        def: 6,                    // DEF −600% (o −90% do Debuffer vira ×0,95; aqui 0,5 + 0,5×6 = ×3,5)
        expo: 2,                   // exposto: +200% de dano recebido (×3)
        dots: 2, dotLeft: 20,      // stacks de cada DoT que a S1 aplica e duração do DoT
        field: { cm: 2, cr: 0.7, dot: 2, rec: 1.5, chainEvery: 1.6 }, // crít ×3, +70% taxa crít, DoT ×3, recarga +150%
        amp: 0.5, ampDur: 15,      // depois da torre cair: buffs +50% por 15s
        ult: { dur: 20, share: 0.5, gifts: 20 },
        m: { b: [1, 1.25, 1.75], s1: 6, s2: 6 }
      };

      const EFFECTS = {
        fury:    { c: '#ffc53d', dur: 20, icon: 'sword' },
        eye:     { c: '#ffc53d', dur: 20, icon: 'cross' },
        apo:     { c: '#ffc53d', dur: 18, icon: 'star' },
        brk:     { c: '#a974ff', dur: 20, icon: 'shield', deb: true },
        mark:    { c: '#a974ff', dur: 20, icon: 'target', deb: true },
        col:     { c: '#a974ff', dur: 18, icon: 'skull', deb: true },
        garden:  { c: '#ff7ac3', dur: 20, icon: 'flower' },
        sight:   { c: '#ff7ac3', dur: 20, icon: 'eye' },
        bloom:   { c: '#ff7ac3', dur: 18, icon: 'bloom' },
        curse:   { c: '#4f8dff', dur: 20, icon: 'moon', deb: true },
        frenzy:  { c: '#4f8dff', dur: 15, icon: 'hour', deb: true },
        chain:   { c: '#e8a848', dur: CHAIN_TIME, icon: 'chain' },
        swapAmp: { c: '#38e8ff', dur: 20, icon: 'link' },
        symph:   { c: '#38e8ff', dur: 20, icon: 'wave' },
        kVuln:   { c: '#ff2a6d', dur: 16, icon: 'scythe', deb: true },
        rupt:    { c: '#ff6b5a', dur: 20, icon: 'rupt', deb: true },
        reaw:    { c: '#dfe8ff', dur: SIL.ultDur, icon: 'sword' },
        guia:    { c: '#ffb86b', dur: 15, icon: 'bolt' },
        aurora:  { c: '#ffe9a6', dur: 15, icon: 'bolt' },
        fiss:    { c: '#ff9ad5', dur: 14, icon: 'target', deb: true },
        gvuln:   { c: '#ff5468', dur: 20, icon: 'gift', deb: true },
        gdef:    { c: '#ffb347', dur: 20, icon: 'orn', deb: true },
        gexp:    { c: '#ff7a59', dur: 20, icon: 'target', deb: true },
        girr:    { c: '#7fd6ff', dur: 20, icon: 'snow', deb: true },
        gfield:  { c: '#35c98a', dur: 20, icon: 'tree' },
        gamp:    { c: '#ffe27a', dur: GOL.ampDur, icon: 'star' },
        gult:    { c: '#ff4d6d', dur: GOL.ult.dur, icon: 'gift' }
      };

      const DOTS = {
        burn:   { c: '#ff8a3d', icon: 'flame',  side: [-1, -1], phase: 0.25 },
        poison: { c: '#8be34a', icon: 'poison', side: [1, -1],  phase: 0.5 },
        bleed:  { c: '#ff4d6d', icon: 'drop',   side: [-1, 1],  phase: 0.75 },
        shock:  { c: '#ffe45c', icon: 'bolt',   side: [1, 1],   phase: 1 }
      };

      const ICONS = {
        sword: '<path d="M20 3h1v5l-9 9-5-5 9-9zM5 12l7 7-1.5 1.5-2-2L6 21l-3-3 2.5-2.5-2-2z"/>',
        cross: '<circle cx="12" cy="12" r="6.5" fill="none" stroke="currentColor" stroke-width="2.5"/><path d="M11 1h2v8h-2zM11 15h2v8h-2zM1 11h8v2H1zM15 11h8v2h-8z"/>',
        star: '<path d="M12 1l2.7 7.3L22 6l-4.3 6L22 18l-7.3-2.3L12 23l-2.7-7.3L2 18l4.3-6L2 6l7.3 2.3z"/>',
        shield: '<path fill-rule="evenodd" d="M12 2l8 3v6c0 5-3.5 9-8 11-4.5-2-8-6-8-11V5zm1 2.5L9.5 12l3 1-2 6.5 5-8.5-3-1 2-5z"/>',
        target: '<circle cx="12" cy="12" r="9" fill="none" stroke="currentColor" stroke-width="2.5"/><circle cx="12" cy="12" r="3.5"/>',
        skull: '<path fill-rule="evenodd" d="M12 2c-5 0-9 3.5-9 8 0 3 1.5 5 3 6v5h3v-2h2v2h2v-2h2v2h3v-5c1.5-1 3-3 3-6 0-4.5-4-8-9-8zM8.5 9a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4zm7 0a2.2 2.2 0 1 1 0 4.4 2.2 2.2 0 0 1 0-4.4z"/>',
        flower: '<circle cx="12" cy="6" r="4"/><circle cx="18" cy="10.5" r="4"/><circle cx="15.5" cy="17" r="4"/><circle cx="8.5" cy="17" r="4"/><circle cx="6" cy="10.5" r="4"/><circle cx="12" cy="12" r="2.8" fill="#121723"/>',
        eye: '<path fill-rule="evenodd" d="M1 12s4-7 11-7 11 7 11 7-4 7-11 7S1 12 1 12zm11-4.5a4.5 4.5 0 1 0 0 9 4.5 4.5 0 0 0 0-9z"/><circle cx="12" cy="12" r="2"/>',
        bloom: '<path d="M12 1l8 9h-4v6H8v-6H4zM6 18h12v2H6zM8 21.5h8v2H8z"/>',
        moon: '<path d="M14 2a10 10 0 1 0 8 14.5A8.5 8.5 0 0 1 14 2z"/>',
        hour: '<path d="M5 2h14v3l-5 7 5 7v3H5v-3l5-7-5-7z"/>',
        chain: '<path fill-rule="evenodd" d="M10.5 7.5a3.5 3.5 0 0 1 5 0l1 1a3.5 3.5 0 0 1 0 5l-2 2a3.5 3.5 0 0 1-5 0l1.4-1.4a1.5 1.5 0 0 0 2.2 0l2-2a1.5 1.5 0 0 0 0-2.2l-1-1a1.5 1.5 0 0 0-2.2 0zm3 9a3.5 3.5 0 0 1-5 0l-1-1a3.5 3.5 0 0 1 0-5l2-2a3.5 3.5 0 0 1 5 0l-1.4 1.4a1.5 1.5 0 0 0-2.2 0l-2 2a1.5 1.5 0 0 0 0 2.2l1 1a1.5 1.5 0 0 0 2.2 0z"/>',
        link: '<path d="M4 12l4-4v3h8V8l4 4-4 4v-3H8v3z"/>',
        wave: '<circle cx="12" cy="12" r="3"/><circle cx="12" cy="12" r="7" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="10.5" fill="none" stroke="currentColor" stroke-width="1.4" stroke-dasharray="4 3"/>',
        scythe: '<path d="M5 21L17 4c3 1 5 4 5 7-3-2-6-2-8 0l-7 10z"/>',
        flame: '<path d="M13 1c.5 5 7 7.5 7 13.5a8 8 0 0 1-16 0c0-4 2-5.5 3-8.5 1.5 1 2 2.5 2 4 2.5-2 4.5-5 4-9z"/>',
        poison: '<path d="M8 2h8v3h-1.5v3.2C18 9.4 20 12.4 20 15.5 20 19.5 16.5 22 12 22s-8-2.5-8-6.5c0-3.1 2-6.1 5.5-7.3V5H8z"/><circle cx="9.5" cy="15" r="2" fill="#121723"/><circle cx="14.5" cy="18" r="1.5" fill="#121723"/>',
        drop: '<path d="M12 1C9 7 5 11 5 15.5a7 7 0 0 0 14 0C19 11 15 7 12 1z"/>',
        bolt: '<path d="M13 1L4 14h6l-1 9 11-14h-7z"/>',
        rupt: '<path fill-rule="evenodd" d="M12 1l9 7-3 3 3 3-9 9-9-9 3-3-3-3zm-.8 5.5L9 11l2.3 2.4-1.8 4.6 5-6.2-2.6-2.2z"/>',
        gift: '<path d="M3 8h18v4H3zM4 13h16v9H4z"/><path d="M11 8h2v14h-2z" fill="#121723"/><path d="M12 8C8.5 8 6.5 3.5 9.4 2.6S13.6 5.6 12 8zm0 0c3.5 0 5.5-4.5 2.6-5.4S10.4 5.6 12 8z"/>',
        tree: '<path d="M12 1l5 7h-3l4 6h-4l5 7H5l5-7H6l4-6H7z"/><path d="M11 21h2v2h-2z"/>',
        orn: '<rect x="10" y="1.5" width="4" height="4" rx="1"/><circle cx="12" cy="14" r="8"/><path d="M5.5 12.5q6.5 4 13 0" fill="none" stroke="#121723" stroke-width="1.6"/>',
        snow: '<path d="M11 1h2v22h-2zM1 11h22v2H1zM3.5 4.9l1.4-1.4 15.6 15.6-1.4 1.4zM19.1 3.5l1.4 1.4-15.6 15.6-1.4-1.4z"/>'
      };
      const svgIcon = (name, color) =>
        '<svg viewBox="0 0 24 24" aria-hidden="true" fill="currentColor"' +
        (color ? ' style="color:' + color + '"' : '') + '>' + ICONS[name] + '</svg>';

      const FEATURED_RATE = 0.7;

// ===== economia, progressão e sistemas online (edite aqui os números) =====

// Tiros (invocações). Não são mais infinitos.
const TIROS = { inicial: 30, custo1: 1, custo10: 10 };

// Cópias de personagem (5★ repetido). Cada cópia soma ao dano próprio e à potência do kit.
// Com 5 cópias: dano ×(1 + 5*dano) e efeitos do kit ×(1 + 5*kit).
const COPIA = { max: 5, dano: 0.15, kit: 0.08, excesso: 60 /* núcleos ao passar do máximo */ };

// Provas semanais (reset toda segunda 00:00, horário de Brasília)
const PROVAS = {
  tirosPorBoss: 5,       // 3 bosses x 5 = 15 tiros por semana
  nucleosPorBoss: 100,
  topRanking: 5,         // quem entra no top
  premioRanking: 15      // tiros pelo top (enviados por correio ao fechar a semana; mantenha igual no supabase.sql)
};

// Login diário: ciclo de 7 dias (conta por dia coletado)
const LOGIN = [
  [{ tipo: 'tiros', qtd: 1 }],
  [{ tipo: 'nucleos', qtd: 30 }],
  [{ tipo: 'tiros', qtd: 1 }],
  [{ tipo: 'nucleos', qtd: 50 }],
  [{ tipo: 'tiros', qtd: 2 }],
  [{ tipo: 'nucleos', qtd: 80 }],
  [{ tipo: 'tiros', qtd: 3 }]
];

// Missões. ev = evento contado; meta = quantidade; rec = recompensas
const MISSOES = {
  diaria: [
    { id: 'd_luta',   t: 'Entrar em uma luta (Treino, Prova ou Infinito)', ev: 'luta',    meta: 1,  rec: [{ tipo: 'nucleos', qtd: 15 }] },
    { id: 'd_skill',  t: 'Usar 30 habilidades',                            ev: 'skill',   meta: 30, rec: [{ tipo: 'tiros', qtd: 1 }] },
    { id: 'd_inf',    t: 'Derrotar 3 Sentinelas no Infinito',              ev: 'inf',     meta: 3,  rec: [{ tipo: 'tiros', qtd: 1 }] },
    { id: 'd_inv',    t: 'Fazer 3 invocações',                             ev: 'invocar', meta: 3,  rec: [{ tipo: 'nucleos', qtd: 20 }] },
    { id: 'd_build',  t: 'Melhorar uma peça na Build',                     ev: 'build',   meta: 1,  rec: [{ tipo: 'nucleos', qtd: 20 }] }
  ],
  diariaBonus: [{ tipo: 'tiros', qtd: 1 }],
  semanal: [
    { id: 'w_dias',   t: 'Coletar o login diário em 5 dias',               ev: 'login',   meta: 5,   rec: [{ tipo: 'tiros', qtd: 2 }] },
    { id: 'w_skill',  t: 'Usar 400 habilidades',                           ev: 'skill',   meta: 400, rec: [{ tipo: 'tiros', qtd: 2 }] },
    { id: 'w_inf',    t: 'Derrotar 15 Sentinelas no Infinito',             ev: 'inf',     meta: 15,  rec: [{ tipo: 'tiros', qtd: 3 }] },
    { id: 'w_inv',    t: 'Fazer 30 invocações',                            ev: 'invocar', meta: 30,  rec: [{ tipo: 'tiros', qtd: 2 }] },
    { id: 'w_prova',  t: 'Vencer 2 provas na semana',                      ev: 'prova',   meta: 2,   rec: [{ tipo: 'nucleos', qtd: 150 }] }
  ],
  semanalBonus: [{ tipo: 'tiros', qtd: 3 }]
};
