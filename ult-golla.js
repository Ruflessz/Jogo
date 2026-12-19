/* Golla · animação da ULT (abertura) — BETA 0.2 (personagem em pixel art)
   Uso no jogo:  UltGolla.play(canvasDeCutscene, { snapshot: canvasDoJogo, onEnd: () => {...} })
   Tudo em Canvas 2D, sem imagens externas. 1280x720 interno (16:9). */
(function (g) {
  'use strict';
  const W = 1280, H = 720, TAU = Math.PI * 2, DUR = 14, B0 = 5.6;
  const cl = (v, a = 0, b = 1) => Math.min(b, Math.max(a, v));
  const lerp = (a, b, t) => a + (b - a) * t;
  const sm = t => t * t * (3 - 2 * t);
  const io = t => (t < .5 ? 4 * t * t * t : 1 - Math.pow(-2 * t + 2, 3) / 2);
  const seg = (t, a, b) => cl((t - a) / (b - a));
  const rng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;

  /* ---------- Golla · PIXEL ART (estilo Limbus Company / Library of Ruina) ----------
     Só 9 sprites, desenhados numa grade 100x80 e animados "em passos":
       back(2)  costas, respirando      turn(1)  meio giro
       side(2)  de perfil               arm(2)   braço erguido + presente
       flare(2) capa aberta (clímax)
     Cada troca de pose é um corte seco com "pop" (squash + flash branco), e o idle
     só alterna 2 quadros (cabeça/pompom/barra da capa). Câmera e cenário continuam suaves. */
  function blob(c, x, y, r) { c.beginPath(); c.arc(x, y, r, 0, TAU); c.fill(); }

  const SW = 100, SH = 80, CX = 46;
  const hx = h => [parseInt(h.slice(1, 3), 16), parseInt(h.slice(3, 5), 16), parseInt(h.slice(5, 7), 16)];
  const PAL = {};
  Object.entries({
    ol: '#1a0a14', red: '#c4172b', redB: '#d4202f', redL: '#e8404f', redM: '#a31225', redD: '#74101f', redC: '#8f1224', redDD: '#560a16',
    fur: '#fbfbff', furS: '#b9c2d6', hair: '#eceff6', hairS: '#a9b2c8', skin: '#f3cdb6', skinS: '#d4a18a',
    blk: '#0c0c10', blkL: '#3b3b4a', gold: '#ffd84d', goldD: '#c8952a', grn: '#1f6a3a', grnD: '#0f3d28', grnL: '#34985c',
    lip: '#d3162f', lens: '#cfe6ff', gift: '#d3162f', giftD: '#8d0e1f', rib: '#ffe9a6'
  }).forEach(([k, v]) => PAL[k] = hx(v));
  const pick = (c, x, y) => (typeof c === 'function' ? c(x, y) : c);

  function Px() {
    const d = new Uint8ClampedArray(SW * SH * 4);
    const P = { d };
    P.set = (x, y, c, a) => { x = Math.round(x); y = Math.round(y); if (x < 0 || y < 0 || x >= SW || y >= SH) return; const i = (y * SW + x) * 4; d[i] = c[0]; d[i + 1] = c[1]; d[i + 2] = c[2]; d[i + 3] = a === undefined ? 255 : a; };
    P.rect = (x, y, w, h, c) => { for (let j = Math.round(y); j < Math.round(y) + h; j++) for (let i = Math.round(x); i < Math.round(x) + w; i++) P.set(i, j, pick(c, i, j)); };
    P.ell = (cx, cy, rx, ry, c) => {
      for (let y = Math.floor(cy - ry); y <= Math.ceil(cy + ry); y++) for (let x = Math.floor(cx - rx); x <= Math.ceil(cx + rx); x++) {
        const dx = (x + .5 - cx) / rx, dy = (y + .5 - cy) / ry; if (dx * dx + dy * dy <= 1) P.set(x, y, pick(c, x, y));
      }
    };
    P.poly = (pts, c) => {
      let y0 = 1e9, y1 = -1e9; pts.forEach(p => { y0 = Math.min(y0, p[1]); y1 = Math.max(y1, p[1]); });
      for (let y = Math.floor(y0); y <= Math.ceil(y1); y++) {
        const yc = y + .5, xs = [];
        for (let i = 0; i < pts.length; i++) { const a = pts[i], b = pts[(i + 1) % pts.length]; if ((a[1] <= yc && b[1] > yc) || (b[1] <= yc && a[1] > yc)) xs.push(a[0] + (yc - a[1]) / (b[1] - a[1]) * (b[0] - a[0])); }
        xs.sort((p, q) => p - q);
        for (let k = 0; k + 1 < xs.length; k += 2) for (let x = Math.round(xs[k]); x < Math.round(xs[k + 1]); x++) P.set(x, y, pick(c, x, y));
      }
    };
    P.line = (x0, y0, x1, y1, th, c) => { const n = Math.max(Math.abs(x1 - x0), Math.abs(y1 - y0)) * 2 + 1; for (let i = 0; i <= n; i++) { const u = i / n; P.rect(Math.round(lerp(x0, x1, u) - th / 2 + .5), Math.round(lerp(y0, y1, u) - th / 2 + .5), th, th, c); } };
    P.limb = (pts, th, c) => { for (let i = 0; i < pts.length - 1; i++) P.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], th + 2, PAL.ol); for (let i = 0; i < pts.length - 1; i++) P.line(pts[i][0], pts[i][1], pts[i + 1][0], pts[i + 1][1], th, c); };
    P.outline = () => { const o = new Uint8ClampedArray(d); for (let y = 0; y < SH; y++) for (let x = 0; x < SW; x++) { const i = (y * SW + x) * 4; if (d[i + 3]) continue; const n = (xx, yy) => xx >= 0 && yy >= 0 && xx < SW && yy < SH && d[(yy * SW + xx) * 4 + 3] > 200; if (n(x - 1, y) || n(x + 1, y) || n(x, y - 1) || n(x, y + 1)) { o[i] = PAL.ol[0]; o[i + 1] = PAL.ol[1]; o[i + 2] = PAL.ol[2]; o[i + 3] = 255; } } d.set(o); };
    P.shadow = hw => { for (let y = 74; y < SH; y++) for (let x = 0; x < SW; x++) { const dx = (x + .5 - CX) / hw, dy = (y + .5 - 78) / 2.3; const i = (y * SW + x) * 4; if (dx * dx + dy * dy <= 1 && !d[i + 3]) { d[i] = 0; d[i + 1] = 0; d[i + 2] = 8; d[i + 3] = 120; } } };
    return P;
  }

  const sRng = s => () => (s = (s * 16807) % 2147483647) / 2147483647;
  function furBall(P, x, y, r) { P.ell(x + .5, y + 1, r, r * .95, PAL.furS); P.ell(x, y, r * .9, r * .86, PAL.fur); }
  function furRow(P, x0, x1, y, r, st) { for (let x = x0; x <= x1; x += st) P.ell(x + .5, y + 1, r, r * .95, PAL.furS); for (let x = x0; x <= x1; x += st) P.ell(x, y, r * .9, r * .86, PAL.fur); }

  function poinsettia(P, x, y) {
    P.ell(x - 3.5, y + 2, 2.2, 1.4, PAL.grn); P.ell(x + 3.5, y + 2, 2.2, 1.4, PAL.grn); P.ell(x, y + 3.5, 1.6, 2, PAL.grn);
    for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; P.ell(x + Math.cos(a) * 2.4, y + Math.sin(a) * 2.4, 1.9, 1.9, i % 2 ? PAL.redB : PAL.redD); }
    P.rect(x - 1, y - 1, 2, 2, PAL.gold);
  }

  function hair(P, x, y, rx, ry) {
    const r = sRng(11), B = [];
    for (let i = 0; i < 30; i++) { const a = r() * TAU, d = Math.sqrt(r()); B.push([x + Math.cos(a) * rx * (.3 + .7 * d) * .8, y + Math.sin(a) * ry * (.3 + .7 * d) * .8 + (i > 20 ? ry * .25 : 0), 3.3 + r() * 1.5]); }
    B.forEach(b => P.ell(b[0] + 1, b[1] + 1.3, b[2], b[2], PAL.hairS));
    B.forEach(b => P.ell(b[0], b[1], b[2] * .93, b[2] * .93, PAL.hair));
    B.forEach((b, i) => { if (i % 3 === 0) P.set(b[0] - 1, b[1] - 1.5, PAL.fur); });
  }
  function hat(P, x, y, f, drop) {
    const pts = [[x - 9, y], [x - 8, y - 6], [x - 12, y - 9], [x - 19, y - 6 + drop], [x - 19, y - 3 + drop], [x - 12, y - 4], [x - 2, y - 3], [x + 9, y]];
    P.poly(pts.map(p => [p[0] + 1, p[1] + 1]), PAL.redM); P.poly(pts, PAL.redB);
    P.rect(x - 8, y - 7, 2, 4, PAL.redL);
    furRow(P, x - 9, x + 9, y, 2.8, 3);
    furBall(P, x - 19, y - 4 + drop + f, 3.4);
    P.rect(x + 1, y - 2, 2, 2, PAL.gold);
  }
  function faceSide(P, x, y) {
    P.ell(x + .5, y + .8, 5, 6.4, PAL.skinS); P.ell(x, y, 5, 6.4, PAL.skin);
    P.rect(x + 4, y, 3, 2, PAL.skin); P.set(x + 5, y + 2, PAL.skinS); P.set(x + 6, y + 1, PAL.skinS);
    P.rect(x + 3, y + 4, 3, 1, PAL.lip);
    P.ell(x + 3.5, y - 1, 3.4, 3.4, PAL.blk); P.ell(x + 3.5, y - 1, 2.3, 2.3, PAL.lens); P.set(x + 2.5, y - 2, PAL.fur);
    P.line(x + .5, y - 1, x - 5, y - 2, 1, PAL.blk);
    P.rect(x - 4, y + 5, 1, 1, PAL.gold); P.rect(x - 4, y + 6, 1, 2, PAL.grn);
  }
  function shoes(P, x, side) {
    if (side) { P.ell(x - 2, 76, 3.6, 1.8, PAL.blk); P.ell(x + 3.5, 76, 4.6, 1.9, PAL.blk); P.set(x + 5, 75, PAL.blkL); }
    else { P.ell(x - 3.5, 76.5, 3.4, 1.6, PAL.blk); P.ell(x + 3.5, 76.5, 3.4, 1.6, PAL.blk); }
  }
  function legs(P, x) {
    P.rect(x - 3, 49, 4, 27, PAL.redM); P.rect(x + 1, 49, 4, 27, PAL.red); P.rect(x + 3, 49, 1, 27, PAL.redM);
  }
  function cape(P, cx, o) {
    const hw = o.hw, hem = 73, f = o.f;
    if (o.wings) for (const d of [-1, 1]) {
      const wy = -f * 2, W = hw + 16;
      P.poly([[cx + d * 6, 23], [cx + d * (hw + 10), 38 + wy], [cx + d * W, 60 + wy], [cx + d * (hw + 11), 75], [cx + d * hw * .5, 75]],
        (x) => { const t = Math.abs(x - cx) / W; return t > .8 ? PAL.grnL : t < .45 ? PAL.grnD : PAL.grn; });
      for (let i = 0; i < 5; i++) { const gy = 46 + i * 6 + wy, gx = cx + d * (hw * .6 + 3 + i * 2.6 + (i % 2) * 2); P.set(gx, gy + (f && i % 2 ? 1 : 0), PAL.gold); }
    }
    const wave = i => Math.round(Math.sin(i * 1.7 + f * 2.2) * 1.2);
    const pts = [[cx - 8, 22], [cx + 8, 22], [cx + hw * .92, 42]];
    for (let i = 0; i <= 8; i++) pts.push([cx + hw - i * hw / 4, hem + wave(i)]);
    pts.push([cx - hw * .92, 42]);
    P.poly(pts, (x, y) => {
      const u = (x - (cx - hw)) / (2 * hw), k = clamp01((y - 22) / (hem - 22)), sp = lerp(8, 2 * hw, k);
      let c = o.dark ? (u < .25 ? PAL.redDD : u > .8 ? PAL.redD : PAL.redC) : (u < .2 ? PAL.redD : u > .82 ? PAL.redM : PAL.red);
      if (Math.abs(x + .5 - (cx - .17 * sp)) < .6 || Math.abs(x + .5 - (cx + .17 * sp)) < .6) c = o.dark ? PAL.redDD : PAL.redD;
      if (!o.dark && Math.abs(x + .5 - cx) < .6 && y % 3) c = PAL.redL;
      return c;
    });
    furRow(P, Math.round(cx - hw), Math.round(cx + hw), hem + 1, 3.2, 4);
    furRow(P, cx - 8, cx + 8, 22, 2.8, 3);
    const px = Math.max(10, hw * .7); poinsettia(P, cx - px, 62); poinsettia(P, cx + px, 62);
    P.rect(cx - 9, 24, 1, 3, PAL.gold); P.rect(cx + 8, 24, 1, 3, PAL.gold);
  }
  function clamp01(v) { return Math.min(1, Math.max(0, v)); }
  function giftBox(P, x, y, f) {
    P.rect(x - 4, y - 3, 8, 7, PAL.gift); P.rect(x + 2, y - 3, 2, 7, PAL.giftD);
    P.rect(x - 1, y - 3, 2, 7, PAL.rib); P.rect(x - 4, y, 8, 1, PAL.rib);
    P.ell(x - 2, y - 4.5, 2, 1.3, PAL.gold); P.ell(x + 2, y - 4.5, 2, 1.3, PAL.gold);
    const sp = (sx, sy) => { P.set(sx, sy, PAL.gold); P.set(sx - 1, sy, PAL.gold); P.set(sx + 1, sy, PAL.gold); P.set(sx, sy - 1, PAL.gold); P.set(sx, sy + 1, PAL.gold); };
    if (f) { sp(x + 8, y - 6); } else { sp(x - 8, y - 5); P.set(x + 8, y + 2, PAL.gold); }
  }
  function armAt(P, sx, sy, mx, my, ex, ey) {
    P.limb([[sx, sy], [mx, my], [ex, ey]], 3, PAL.redB);
    P.ell(ex + .5, ey + .5, 3, 2.8, PAL.blk); P.set(ex - 1, ey - 1, PAL.blkL);
  }

  function build(key, f) {
    const P = Px(), hy = 15 + f;
    if (key === 'back') {
      cape(P, CX, { hw: 19, f }); shoes(P, CX, 0);
      hair(P, CX, hy, 12, 10.5); hat(P, CX, hy - 4, f, 0);
    } else if (key === 'turn') {
      const cx = CX - 4;
      P.poly([[CX - 4, 22], [CX + 8, 22], [CX + 7, 49], [CX - 4, 49]], PAL.redM); legs(P, CX + 1); shoes(P, CX + 2, 1);
      armAt(P, CX + 6, 24, CX + 8, 32, CX + 9, 40);
      cape(P, cx, { hw: 14, f: 0 });
      hair(P, CX - 2, hy, 12, 10.5);
      P.ell(CX + 8, hy + 2, 2.2, 5, PAL.skin); P.set(CX + 9, hy, PAL.blk); P.set(CX + 9, hy + 1, PAL.blk); P.set(CX + 9, hy + 5, PAL.lip);
      hat(P, CX - 2, hy - 4, 0, 0);
    } else {
      const look = key === 'side' ? 0 : key === 'arm' ? 1 : key === 'flare' ? 2 : -1;
      cape(P, CX - 9, { hw: key === 'flare' ? 14 : 12, f, wings: key === 'flare', dark: true });
      legs(P, CX); shoes(P, CX, 1);
      P.poly([[CX - 4, 22], [CX + 6, 22], [CX + 5, 49], [CX - 4, 49]], (x) => x > CX + 3 ? PAL.redM : x < CX - 2 ? PAL.redL : PAL.redB);
      P.rect(CX - 4, 42, 10, 2, PAL.blk); P.rect(CX + 2, 41, 3, 4, PAL.gold); P.rect(CX + 3, 42, 1, 2, PAL.blk);
      P.poly([[CX - 1, 22], [CX + 2, 28], [CX + 5, 22]], PAL.blk);
      if (key === 'side') armAt(P, CX + 1, 25, CX + 3, 33, CX + 5, 41);
      if (key === 'arm') armAt(P, CX + 1, 25, CX + 8, 33, CX + 14, 25);
      if (key === 'flare') armAt(P, CX + 1, 25, CX + 10, 30, CX + 19, 20);
      if (key === 'wind') { armAt(P, CX + 1, 25, CX + 9, 35, CX + 15, 45); P.ell(CX + 17.5, 47, 1.9, 1.7, PAL.blk); }
      if (key === 'flick') {
        armAt(P, CX + 1, 25, CX + 11, 35, CX + 20, 45); P.line(CX + 21, 46, CX + 26, 47, 2, PAL.blk);
        [[29, 43], [31, 46], [30, 50], [27, 41], [33, 48]].forEach(q => P.set(CX + q[0], q[1], PAL.fur));
      }
      hair(P, CX - 3, hy, 11.5, 10.5);
      faceSide(P, CX + 4, hy + 1 - look);
      for (let i = 0; i < 4; i++) P.ell(CX - 1 + i * 3, hy - 6 - look, 2.8, 2.8, PAL.hair);
      hat(P, CX - 1, hy - 4 - look, f, Math.max(0, look));
      if (key === 'arm') giftBox(P, CX + 21, 14 + f, f);
      if (key === 'flare') giftBox(P, CX + 28, 9 + f, f);
    }
    P.outline(); P.shadow(key === 'flare' ? 30 : 20);
    return P.d;
  }

  const FRAMES = { back: 2, turn: 1, side: 2, arm: 2, flare: 2, wind: 1, flick: 1 };
  let ATLAS = null;
  function atlas() {
    if (ATLAS) return ATLAS; ATLAS = {};
    const mk = d => { const cv = document.createElement('canvas'); cv.width = SW; cv.height = SH; cv.getContext('2d').putImageData(new ImageData(d, SW, SH), 0, 0); return cv; };
    for (const k in FRAMES) for (let f = 0; f < FRAMES[k]; f++) {
      const d = build(k, f), w = new Uint8ClampedArray(d);
      for (let i = 0; i < w.length; i += 4) if (w[i + 3] > 200) { w[i] = 255; w[i + 1] = 246; w[i + 2] = 225; } else w[i + 3] = 0;
      ATLAS[k + f] = { img: mk(d), flash: mk(w) };
    }
    return ATLAS;
  }

  /* p: { pose, since (início da pose, p/ o "pop"), t, alpha } */
  function golla(c, x, y, s, p) {
    const t = p.t || 0, key = p.pose, n = FRAMES[key];
    const step = key === 'flare' ? .28 : .42;
    const f = n === 1 ? 0 : ((Math.floor(t / step) % 2) + 2) % 2;
    const sp = atlas()[key + f], pt = t - (p.since === undefined ? -99 : p.since);
    const pop = pt < 0 ? 0 : pt < .08 ? 1 : pt < .16 ? .5 : pt < .24 ? .2 : 0;
    const k = s * 1.1 / SH;
    c.save(); c.imageSmoothingEnabled = false; c.globalAlpha = p.alpha === undefined ? 1 : p.alpha;
    c.translate(x, y); c.scale(k * (1 + .09 * pop), k * (1 - .06 * pop));
    c.drawImage(sp.img, -CX, -78);
    if (pt >= 0 && pt < .12) { c.globalAlpha *= pt < .06 ? .9 : .4; c.drawImage(sp.flash, -CX, -78); }
    c.restore();
  }
  function poseA(t) { return t < 3.9 ? ['back', -99] : t < 4.3 ? ['turn', 3.9] : t < 4.9 ? ['side', 4.3] : t < 5.3 ? ['arm', 4.9] : ['flare', 5.3]; }
  function poseB(tb) { return tb < 2.1 ? ['side', -99] : tb < 5.4 ? ['arm', 2.1] : ['flare', 5.4]; }

  /* ---------- Cenário 1: quarto escuro ---------- */
  const R2 = rng(5), MOTES = Array.from({ length: 80 }, () => ({ x: R2(), y: R2(), ph: R2() * 6, sp: .3 + R2() }));
  function room(c, t, lit, cam) {
    c.save(); c.translate(W / 2, H / 2); c.rotate(cam.roll); c.scale(cam.z, cam.z); c.translate(-W / 2, -H / 2 + cam.y);
    const par = (k, fn) => { c.save(); c.translate(-cam.x * k, 0); fn(); c.restore(); };
    let g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#03050b'); g.addColorStop(.66, '#0c1322'); g.addColorStop(1, '#1b1011');
    c.fillStyle = g; c.fillRect(-300, -300, W + 600, H + 600);
    par(.25, () => {
      g = c.createLinearGradient(0, 120, 0, 400); g.addColorStop(0, '#294a78'); g.addColorStop(1, '#0c1a30'); c.fillStyle = g; c.fillRect(860, 110, 230, 300);
      c.fillStyle = '#05080f'; c.fillRect(970, 110, 10, 300); c.fillRect(860, 250, 230, 10);
      c.fillStyle = 'rgba(255,255,255,.8)'; for (let i = 0; i < 26; i++) c.fillRect(860 + (i * 53 + t * 14 * (1 + i % 3)) % 230, 110 + (i * 97 + t * 40) % 300, 2, 2);
    });
    par(.5, () => {
      c.fillStyle = '#060911'; c.fillRect(60, 80, 250, 500);
      c.fillStyle = '#0d1424'; for (let i = 0; i < 5; i++) c.fillRect(60, 150 + i * 90, 250, 6);
      c.globalCompositeOperation = 'lighter';
      for (let i = 0; i < 26; i++) { const a = .35 + .35 * Math.sin(t * 2.2 + i * 1.9), x = 80 + (i * 61) % 220, y = 140 + Math.floor(i / 4) * 90;
        const gg = c.createRadialGradient(x, y, 0, x, y, 18); gg.addColorStop(0, `rgba(255,${190 + i % 3 * 20},120,${a})`); gg.addColorStop(1, 'rgba(255,160,80,0)'); c.fillStyle = gg; c.fillRect(x - 18, y - 18, 36, 36); }
      c.beginPath(); c.moveTo(-100, 40); c.quadraticCurveTo(640, 150, 1400, 40); c.strokeStyle = 'rgba(255,200,140,.18)'; c.lineWidth = 2; c.stroke();
      for (let i = 0; i < 18; i++) { const u = i / 17, x = lerp(-100, 1400, u), y = (1 - 4 * (u - .5) * (u - .5)) * 110 + 40 - 110 * 0 + 0; const a = .5 + .5 * Math.sin(t * 3 + i * 2.2);
        const gg = c.createRadialGradient(x, 40 + (1 - Math.pow(2 * u - 1, 2)) * 55, 0, x, 40 + (1 - Math.pow(2 * u - 1, 2)) * 55, 14); gg.addColorStop(0, `rgba(255,${i % 2 ? 120 : 220},${i % 2 ? 120 : 150},${a * .8})`); gg.addColorStop(1, 'rgba(255,0,0,0)'); c.fillStyle = gg; c.fillRect(x - 14, 26 + (1 - Math.pow(2 * u - 1, 2)) * 55, 28, 28); }
      c.globalCompositeOperation = 'source-over';
    });
    g = c.createLinearGradient(0, 500, 0, H + 100); g.addColorStop(0, '#120b0d'); g.addColorStop(1, '#2a1a16'); c.fillStyle = g; c.fillRect(-300, 500, W + 600, 400);
    c.strokeStyle = 'rgba(0,0,0,.5)'; c.lineWidth = 2; for (let i = -14; i <= 14; i++) { c.beginPath(); c.moveTo(640 + i * 30, 500); c.lineTo(640 + i * 190, H + 120); c.stroke(); }
    c.globalCompositeOperation = 'lighter';
    g = c.createLinearGradient(0, H + 40, 0, 500); g.addColorStop(0, `rgba(255,214,150,${.5 * lit})`); g.addColorStop(1, 'rgba(255,214,150,0)');
    c.fillStyle = g; c.beginPath(); c.moveTo(300, H + 40); c.lineTo(980, H + 40); c.lineTo(720, 500); c.lineTo(560, 500); c.closePath(); c.fill();
    c.globalCompositeOperation = 'source-over';
    const pa = poseA(t), gp = { t, pose: pa[0], since: pa[1], alpha: .12 + .88 * lit };
    golla(c, 640, 640, 400, gp);
    c.globalCompositeOperation = 'lighter';
    MOTES.forEach(m => { const x = 380 + m.x * 520 + Math.sin(t * .4 * m.sp + m.ph) * 24, y = ((m.y * 700 - t * 12 * m.sp) % 700 + 700) % 700 + 40, inb = cl(1 - Math.abs(x - 640) / (200 + (y - 500) * .5)); c.fillStyle = `rgba(255,230,180,${.55 * inb * lit})`; c.fillRect(x, y, 2.2, 2.2); });
    c.globalCompositeOperation = 'source-over'; c.restore();
    g = c.createRadialGradient(W / 2, H / 2, 200, W / 2, H / 2, 780); g.addColorStop(0, 'rgba(0,0,0,0)'); g.addColorStop(1, 'rgba(0,0,0,.78)'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  }

  /* ---------- Portas com o gameplay ---------- */
  function doors(c, t, snap) {
    const a = io(seg(t, .5, 2.5)) * 1.46, N = 36, d = 760;
    if (a <= 0) { c.drawImage(snap, 0, 0, W, H); return; }
    const sw = snap.width / W;
    for (const side of [0, 1]) for (let j = 0; j < N; j++) {
      const u0 = j / N * W / 2, u1 = (j + 1) / N * W / 2, pj = u => { const z = u * Math.sin(a), x = u * Math.cos(a), sc = d / (d + z); return [W / 2 + ((side ? W - x : x) - W / 2) * sc, sc]; };
      const p0 = pj(u0), p1 = pj(u1), sc = (p0[1] + p1[1]) / 2, xa = Math.min(p0[0], p1[0]), wd = Math.abs(p1[0] - p0[0]) + .8;
      const sx = side ? W - u1 : u0;
      c.drawImage(snap, sx * sw, 0, (u1 - u0) * sw, snap.height, xa, H / 2 - H * sc / 2, wd, H * sc);
      c.fillStyle = `rgba(0,0,0,${.65 * a / 1.46 * (1 - sc * .3)})`; c.fillRect(xa, H / 2 - H * sc / 2, wd, H * sc);
    }
    const gl = c.createLinearGradient(W / 2 - 40, 0, W / 2 + 40, 0); gl.addColorStop(0, 'rgba(255,220,160,0)'); gl.addColorStop(.5, `rgba(255,230,180,${.5 * (1 - seg(t, 1.6, 2.6))})`); gl.addColorStop(1, 'rgba(255,220,160,0)');
    c.globalCompositeOperation = 'lighter'; c.fillStyle = gl; c.fillRect(W / 2 - 40, 0, 80, H); c.globalCompositeOperation = 'source-over';
  }
  function sceneA(c, t, snap) {
    const pr = io(seg(t, 1.8, 6.2)), lit = io(seg(t, 1.2, 3));
    room(c, t, lit, { x: lerp(-60, 70, pr), y: lerp(0, -50, pr), z: 1 + .32 * pr, roll: lerp(-.014, .012, pr) });
    if (t < 2.9) doors(c, t, snap);
  }

  /* ---------- Cenário 2: a árvore gigante ---------- */
  const R3 = rng(23), TIERS = [], ORN = ['#e63946', '#ffd84d', '#4aa8ff', '#f4a6d7', '#35c98a'];
  for (let i = 0; i < 7; i++) {
    const yb = -i * 390, ap = yb - 760, hw = 820 * (1 - i * .115), o = [], l = [];
    for (let k = 0; k < 14; k++) { const y = ap + (yb - ap) * (.25 + .7 * R3()), h = hw * (y - ap) / (yb - ap); o.push({ x: (R3() * 2 - 1) * h * .8, y, r: 16 + R3() * 14, c: ORN[k % 5] }); }
    for (let k = 0; k < 40; k++) { const y = ap + (yb - ap) * (.12 + .85 * R3()), h = hw * (y - ap) / (yb - ap); l.push({ x: (R3() * 2 - 1) * h * .9, y, ph: R3() * 9, c: ORN[(k * 3) % 5] }); }
    TIERS.push({ yb, ap, hw, o, l });
  }
  const R4 = rng(77), STARS = Array.from({ length: 140 }, () => ({ x: R4() * W, y: R4() * 2400 - 1400, ph: R4() * 9, r: .6 + R4() * 1.5 }));
  const GIFTS = [[-640, 90, '#c4172b', '#ffd84d'], [-470, 70, '#1f6f4a', '#f4f4ff'], [380, 110, '#2b57c9', '#ffd84d'], [560, 80, '#d3162f', '#fff'], [760, 120, '#8a2be2', '#ffe9a6'], [-880, 110, '#e8a317', '#c4172b']];
  function treeTier(c, T, t) {
    const { yb, ap, hw } = T, n = 8; c.beginPath(); c.moveTo(0, ap); c.quadraticCurveTo(-hw * .45, (ap + yb) / 2 + 20, -hw, yb);
    for (let j = 0; j < n; j++) { const x1 = -hw + (j + 1) * 2 * hw / n; c.quadraticCurveTo(x1 - hw / n, yb + 70, x1, yb); }
    c.quadraticCurveTo(hw * .45, (ap + yb) / 2 + 20, 0, ap); c.closePath();
    const g = c.createLinearGradient(-hw, 0, hw, 0); g.addColorStop(0, '#06241a'); g.addColorStop(.55, '#12532f'); g.addColorStop(1, '#2f9158'); c.fillStyle = g; c.fill();
    c.fillStyle = 'rgba(235,244,255,.9)'; for (let j = 0; j < n * 2; j++) { c.beginPath(); c.ellipse(-hw + (j + .5) * hw / n, yb + 12 + (j % 2) * 8, 52, 20, 0, 0, TAU); c.fill(); }
    c.strokeStyle = '#ffd24a'; c.lineWidth = 9; c.lineCap = 'round';
    for (let k = 0; k < 2; k++) { const y = ap + (yb - ap) * (.55 + k * .3), h = hw * (y - ap) / (yb - ap) * .92; c.beginPath(); c.moveTo(-h, y); c.quadraticCurveTo(0, y + 120, h, y - 10); c.stroke(); }
    T.o.forEach(q => { const g2 = c.createRadialGradient(q.x - q.r * .35, q.y - q.r * .35, q.r * .1, q.x, q.y, q.r); g2.addColorStop(0, '#fff'); g2.addColorStop(.25, q.c); g2.addColorStop(1, 'rgba(0,0,0,.55)'); c.fillStyle = g2; blob(c, q.x, q.y, q.r); });
    c.globalCompositeOperation = 'lighter';
    T.l.forEach(q => { const a = .35 + .65 * Math.max(0, Math.sin(t * 3 + q.ph)), g3 = c.createRadialGradient(q.x, q.y, 0, q.x, q.y, 26); g3.addColorStop(0, q.c); g3.addColorStop(.25, q.c); g3.addColorStop(1, 'rgba(0,0,0,0)'); c.globalAlpha = a * .75; c.fillStyle = g3; c.fillRect(q.x - 26, q.y - 26, 52, 52); });
    c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  }
  function star(c, t, boost) {
    c.save(); c.translate(0, -2770); c.globalCompositeOperation = 'lighter';
    const R = 380 + 120 * boost + Math.sin(t * 3) * 25, g = c.createRadialGradient(0, 0, 0, 0, 0, R); g.addColorStop(0, 'rgba(255,240,180,.95)'); g.addColorStop(.3, 'rgba(255,200,90,.35)'); g.addColorStop(1, 'rgba(255,160,40,0)'); c.fillStyle = g; c.fillRect(-R, -R, 2 * R, 2 * R);
    c.rotate(t * .25); c.fillStyle = `rgba(255,235,170,${.18 + .15 * boost})`; for (let i = 0; i < 8; i++) { c.rotate(TAU / 8); c.beginPath(); c.moveTo(-14, 0); c.lineTo(0, -R * 1.4); c.lineTo(14, 0); c.fill(); }
    c.globalCompositeOperation = 'source-over'; c.rotate(-t * .25); c.beginPath();
    for (let i = 0; i < 10; i++) { const r = i % 2 ? 42 : 100, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(Math.cos(a) * r, Math.sin(a) * r); }
    c.closePath(); const sg = c.createLinearGradient(-80, -90, 80, 90); sg.addColorStop(0, '#fff6c8'); sg.addColorStop(1, '#f0a826'); c.fillStyle = sg; c.fill(); c.restore();
  }
  function sceneB(c, tb) {
    const e1 = io(seg(tb, .6, 6.4)), e2 = io(seg(tb, .6, 7.2)), e3 = io(seg(tb, 0, 7));
    const cam = { x: lerp(-240, 130, e3) + Math.sin(tb * .9) * 6, y: lerp(-250, -2500, e1), z: lerp(1, .58, e2), roll: lerp(.035, -.016, e3) + Math.sin(tb * 1.3) * .002 };
    const L = (k, fn) => { c.save(); c.translate(W / 2, H / 2); c.rotate(cam.roll); const s = 1 + (cam.z - 1) * k; c.scale(s, s); c.translate(-cam.x * k, -cam.y * k); fn(); c.restore(); };
    let g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#02030a'); g.addColorStop(.7, '#0e1c3a'); g.addColorStop(1, '#233a66'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    L(.04, () => { STARS.forEach(s => { c.fillStyle = `rgba(255,255,255,${.4 + .5 * Math.sin(tb * 2 + s.ph)})`; c.fillRect(s.x - W / 2, s.y - H / 2, s.r, s.r); }); const mg = c.createRadialGradient(380, -150, 10, 380, -150, 150); mg.addColorStop(0, '#fffbe8'); mg.addColorStop(.4, '#dfe9ff'); mg.addColorStop(1, 'rgba(160,190,255,0)'); c.fillStyle = mg; blob(c, 380, -150, 150); });
    L(.15, () => { c.fillStyle = '#17294a'; c.beginPath(); c.moveTo(-1800, 700); [[-1500, -60], [-1100, 120], [-700, -140], [-250, 90], [200, -90], [650, 130], [1100, -60], [1600, 100], [1900, 700]].forEach(p => c.lineTo(p[0], 200 + p[1])); c.closePath(); c.fill(); });
    L(.4, () => { c.fillStyle = '#0a1830'; for (let i = -20; i < 20; i++) { const x = i * 110, h = 160 + (i * 37 % 90 + 90) % 90; c.beginPath(); c.moveTo(x, 150 - h); c.lineTo(x - 55, 150); c.lineTo(x + 55, 150); c.fill(); } c.fillRect(-3000, 150, 6000, 900); });
    L(1, () => {
      g = c.createLinearGradient(0, 0, 0, 500); g.addColorStop(0, '#c9d8f0'); g.addColorStop(1, '#6f86b3'); c.fillStyle = g; c.fillRect(-3000, 0, 6000, 4000);
      c.globalCompositeOperation = 'lighter'; const pg = c.createRadialGradient(0, 40, 0, 0, 40, 1300); pg.addColorStop(0, 'rgba(255,200,110,.45)'); pg.addColorStop(1, 'rgba(255,170,80,0)'); c.save(); c.scale(1, .3); c.fillStyle = pg; c.fillRect(-1300, -1300 + 40 / .3, 2600, 2600); c.restore(); c.globalCompositeOperation = 'source-over';
      c.fillStyle = '#4a2a18'; c.fillRect(-90, -200, 180, 240);
      TIERS.forEach(T => treeTier(c, T, tb));
      star(c, tb, seg(tb, 5.5, 7.4));
      GIFTS.forEach(q => { const x = q[0], s = q[1]; c.fillStyle = q[2]; c.fillRect(x - s / 2, -s * .8 + 40, s, s * .8); c.fillStyle = q[3]; c.fillRect(x - s * .07, -s * .8 + 40, s * .14, s * .8); c.fillRect(x - s / 2, -s * .45 + 40, s, s * .12); blob(c, x - s * .1, -s * .8 + 28, s * .1); blob(c, x + s * .1, -s * .8 + 28, s * .1); });
    });
    L(1.02, () => { const pb = poseB(tb); golla(c, -330, 30, 320, { t: tb, pose: pb[0], since: pb[1] }); });
    L(1.3, () => { c.fillStyle = '#0a0f1e'; c.fillRect(-980, 40, 230, 160); c.fillStyle = '#7a0f1e'; c.fillRect(-980, 40, 230, 24); c.fillRect(760, 60, 260, 180); });
    c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 90; i++) { const dp = (i % 3) + 1, x = ((i * 137.5 + Math.sin(tb * .6 + i) * 30 * dp) % W + W) % W, y = ((i * 71 + tb * 40 * dp) % (H + 20)) - 10; c.fillStyle = `rgba(255,255,255,${.25 + dp * .18})`; blob(c, x, y, dp * 1.2 + (dp > 2 ? 2 : 0)); }
    const fl = seg(tb, 5.8, 8.2); if (fl > 0) { const gg = c.createRadialGradient(W / 2, 130, 0, W / 2, 130, 700 * fl); gg.addColorStop(0, `rgba(255,240,190,${.8 * fl})`); gg.addColorStop(1, 'rgba(255,200,100,0)'); c.fillStyle = gg; c.fillRect(0, 0, W, H); }
    c.globalCompositeOperation = 'source-over';
  }

  /* ---------- Transição com a capa da Golla ---------- */
  function edge(y, base, t, ph) { return base + Math.sin(y * .012 + t * 6 + ph) * 26 + Math.sin(y * .0035 + ph) * 70; }
  function capeSweep(c, t, snap) {
    const pr = seg(t, 5.5, 7.4), bw = 900, lead = lerp(W + 120, -bw - 120, io(pr)), tr = lead + bw;
    const poly = (b1, b2, dir) => { c.beginPath(); c.moveTo(dir ? b1(-20) : b1(-20), -20); for (let y = -20; y <= H + 20; y += 20) c.lineTo(b1(y), y); for (let y = H + 20; y >= -20; y -= 20) c.lineTo(b2(y), y); c.closePath(); };
    const ld = y => edge(y, lead, t, 0), td = y => edge(y, tr, t, 2);
    c.save(); c.beginPath(); c.moveTo(-50, -20); for (let y = -20; y <= H + 20; y += 20) c.lineTo(ld(y), y); c.lineTo(-50, H + 20); c.closePath(); c.clip(); sceneA(c, t, snap); c.restore();
    c.save(); c.beginPath(); c.moveTo(W + 50, -20); for (let y = -20; y <= H + 20; y += 20) c.lineTo(td(y), y); c.lineTo(W + 50, H + 20); c.closePath(); c.clip(); sceneB(c, t - B0); c.restore();
    c.save(); poly(ld, td); c.clip();
    const g = c.createLinearGradient(lead, 0, tr, 0); g.addColorStop(0, '#8f1224'); g.addColorStop(.35, '#d4202f'); g.addColorStop(.8, '#a31225'); g.addColorStop(1, '#0f3d28'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(0,0,0,.2)'; c.lineWidth = 3; for (let i = 0; i < 9; i++) { c.beginPath(); for (let y = 0; y <= H; y += 30) c.lineTo(lerp(ld(y), td(y), .08 + i * .1), y); c.stroke(); }
    c.fillStyle = '#e8c15a'; for (let i = 0; i < 18; i++) blob(c, td((i * 97) % H) - 40 - (i % 3) * 25, (i * 97) % H, 4);
    c.restore();
    c.save(); c.scale(1, 1);
    const fr = (fn, r) => { const n = Math.ceil(H / (r * 1.5)); c.fillStyle = '#b9c2d6'; for (let i = -1; i <= n; i++) { const y = i * r * 1.5; blob(c, fn(y) + 6, y + 6, r); } c.fillStyle = '#fbfbff'; for (let i = -1; i <= n; i++) { const y = i * r * 1.5; blob(c, fn(y), y, r * (.9 + .12 * Math.sin(i * 2.1))); } };
    if (pr > 0 && pr < 1) { fr(ld, 62); fr(td, 62); }
    c.restore();
  }

  /* ---------- Gameplay falso (só para o preview) ---------- */
  function fakeSnap() {
    const s = document.createElement('canvas'); s.width = W; s.height = H; const c = s.getContext('2d');
    const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#16233f'); g.addColorStop(1, '#0c1426'); c.fillStyle = g; c.fillRect(0, 0, W, H);
    c.strokeStyle = 'rgba(120,170,255,.25)'; c.lineWidth = 2; for (let i = -10; i <= 10; i++) { c.beginPath(); c.moveTo(640 + i * 40, 300); c.lineTo(640 + i * 150, H); c.stroke(); } for (let i = 0; i < 8; i++) { const y = 300 + Math.pow(i / 7, 2) * 420; c.beginPath(); c.moveTo(0, y); c.lineTo(W, y); c.stroke(); }
    [[400, 560, '#e63946'], [560, 600, '#6ec1ff'], [700, 540, '#ffc53d']].forEach(q => { c.fillStyle = q[2]; c.fillRect(q[0], q[1] - 80, 80, 80); c.fillStyle = '#fff'; c.fillRect(q[0] + 30, q[1] - 55, 40, 12); });
    c.fillStyle = '#7d4bd8'; c.fillRect(900, 300, 180, 180); c.fillStyle = '#222'; c.fillRect(40, 30, 1200, 22); c.fillStyle = '#e63946'; c.fillRect(44, 34, 900, 14); return s;
  }


  /* ---------- Quadro do jogo -> 16:9 (o jogo é retrato no celular) ---------- */
  function fitSnap(src) {
    const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d');
    const sw = src.width, sh = src.height;
    c.fillStyle = '#05070d'; c.fillRect(0, 0, W, H);
    const cover = Math.max(W / sw, H / sh);
    try { c.filter = 'blur(18px)'; } catch (e) { }
    c.drawImage(src, (W - sw * cover) / 2, (H - sh * cover) / 2, sw * cover, sh * cover);
    try { c.filter = 'none'; } catch (e) { }
    c.fillStyle = 'rgba(0,0,0,.45)'; c.fillRect(0, 0, W, H);
    const fit = Math.min(W / sw, H / sh);
    c.drawImage(src, (W - sw * fit) / 2, (H - sh * fit) / 2, sw * fit, sh * fit);
    return cv;
  }

  /* ---------- Fechamento: Golla gigante dá um peteleco na árvore ---------- */
  const DURC = 9.4, CAM_Y = 640, T_FLICK = 5.35, T_HIT = 6.95;
  const R5 = rng(31), CSTARS = Array.from({ length: 110 }, () => ({ x: R5() * W, y: R5() * 330, ph: R5() * 9, r: .7 + R5() * 1.5 }));
  const CCOL = ['#e63946', '#ffd84d', '#4aa8ff', '#f4a6d7', '#35c98a'];
  const ORN2 = [[-.12, .22, 0], [.14, .3, 1], [-.08, .42, 2], [.1, .52, 3], [-.05, .62, 4], [.06, .72, 0], [-.03, .82, 1], [.2, .2, 3], [-.2, .18, 4]];
  const TREE = { x: 545, y: 500, h: 170, R: (CAM_Y + 380 - 500) / 170 };      // a ponta cai no centro da arena
  function maskTop(snap) {
    const m = document.createElement('canvas'); m.width = W; m.height = H; const c = m.getContext('2d');
    c.drawImage(snap, 0, 0); c.globalCompositeOperation = 'destination-out';
    const g = c.createLinearGradient(0, 0, 0, 190); g.addColorStop(0, 'rgba(0,0,0,1)'); g.addColorStop(1, 'rgba(0,0,0,0)'); c.fillStyle = g; c.fillRect(0, 0, W, 190);
    return m;
  }
  function worldC(c, t) {
    let g = c.createLinearGradient(0, -300, 0, 330); g.addColorStop(0, '#02030a'); g.addColorStop(.7, '#0e1c3a'); g.addColorStop(1, '#35508c'); c.fillStyle = g; c.fillRect(-100, -300, W + 200, 630);
    CSTARS.forEach(s => { c.fillStyle = `rgba(255,255,255,${.35 + .5 * Math.sin(t * 2 + s.ph)})`; c.fillRect(s.x, s.y, s.r, s.r); });
    g = c.createRadialGradient(1030, 110, 6, 1030, 110, 95); g.addColorStop(0, '#fffbe8'); g.addColorStop(.45, '#dfe9ff'); g.addColorStop(1, 'rgba(160,190,255,0)'); c.fillStyle = g; blob(c, 1030, 110, 95);
    c.fillStyle = '#17294a'; c.beginPath(); c.moveTo(-50, 345); [[0, 250], [180, 300], [360, 230], [560, 290], [760, 240], [980, 300], [1180, 235], [1330, 300]].forEach(p => c.lineTo(p[0], p[1])); c.lineTo(1330, 345); c.fill();
    g = c.createLinearGradient(0, 330, 0, CAM_Y); g.addColorStop(0, '#2c4472'); g.addColorStop(.25, '#1a2c52'); g.addColorStop(1, '#0c1426'); c.fillStyle = g; c.fillRect(-100, 330, W + 200, CAM_Y - 328);
    c.strokeStyle = 'rgba(150,190,255,.12)'; c.lineWidth = 2;
    for (let i = -12; i <= 12; i++) { c.beginPath(); c.moveTo(640 + i * 60, 330); c.lineTo(640 + i * 260, CAM_Y); c.stroke(); }
    for (let i = 1; i < 7; i++) { const y = 330 + Math.pow(i / 6, 2) * 310; c.beginPath(); c.moveTo(-100, y); c.lineTo(W + 100, y); c.stroke(); }
  }
  function treeFall(c, th, t) {
    const { x: bx, y: by, h: H0, R } = TREE, s = Math.sin(th), co = Math.cos(th);
    const P = (x, h) => { const sc = 1 + h * s * 3.2; return [bx + x * H0 * sc, by - h * H0 * co + h * H0 * s * R, sc]; };
    const tri = (a, b, d) => { c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.closePath(); c.fill(); };
    c.fillStyle = 'rgba(0,0,0,.4)'; c.beginPath(); c.ellipse(bx, by + 4, H0 * .42, H0 * .06, 0, 0, TAU); c.fill();
    c.fillStyle = '#5a3318'; { const a = P(-.04, 0), b = P(.04, 0), d = P(.04, .22), e = P(-.04, .22); c.beginPath(); c.moveTo(a[0], a[1]); c.lineTo(b[0], b[1]); c.lineTo(d[0], d[1]); c.lineTo(e[0], e[1]); c.fill(); }
    for (let i = 0; i < 6; i++) {
      const h0 = .14 + i * .14, h1 = Math.min(1, h0 + .3), w = .36 - i * .052, A = P(-w, h0), B = P(w, h0), T = P(0, h1), M = P(0, h0);
      c.fillStyle = '#0f4a2a'; tri(A, T, M); c.fillStyle = '#1d7c47'; tri(M, T, B);
      c.fillStyle = '#eef4ff'; for (let j = -3; j <= 3; j++) { const q = P(w * j / 3.4, h0 + .005); blob(c, q[0], q[1], H0 * .032 * q[2]); }
    }
    ORN2.forEach(o => { const q = P(o[0], o[1]); c.fillStyle = CCOL[o[2]]; blob(c, q[0], q[1], H0 * .03 * q[2]); c.fillStyle = 'rgba(255,255,255,.7)'; blob(c, q[0] - 1, q[1] - 1, H0 * .01 * q[2]); });
    const q = P(0, 1.03), r = H0 * .075 * q[2];
    c.globalCompositeOperation = 'lighter'; const gg = c.createRadialGradient(q[0], q[1], 0, q[0], q[1], r * 4); gg.addColorStop(0, 'rgba(255,230,150,.7)'); gg.addColorStop(1, 'rgba(255,200,90,0)'); c.fillStyle = gg; c.fillRect(q[0] - r * 4, q[1] - r * 4, r * 8, r * 8); c.globalCompositeOperation = 'source-over';
    c.fillStyle = '#ffd84d'; c.beginPath(); for (let i = 0; i < 10; i++) { const rr = i % 2 ? r * .45 : r, a = -Math.PI / 2 + i * Math.PI / 5; c.lineTo(q[0] + Math.cos(a) * rr, q[1] + Math.sin(a) * rr); } c.closePath(); c.fill();
  }
  function poseC(t) { return t < 2 ? ['side', -99] : t < 3.9 ? ['side', 2] : t < 4.7 ? ['arm', 3.9] : t < T_FLICK ? ['wind', 4.7] : ['flick', T_FLICK]; }
  function sceneC(c, t, S) {
    const cam = t < 2.2 ? CAM_Y * (1 - io(seg(t, 0, 2.2))) : t < 5.85 ? 0 : CAM_Y * Math.pow(seg(t, 5.85, T_HIT), 2);
    const pt = t - T_HIT, ft = t - T_FLICK;
    const sh = (ft > 0 && ft < .25 ? 6 * (1 - ft / .25) : 0) + (t > 5.9 && pt < 0 ? 4 * seg(t, 5.9, T_HIT) : 0) + (pt > 0 ? 22 * (1 - seg(pt, 0, 1)) : 0);
    const wob = ft > 0 && ft < .3 ? .035 * Math.sin(ft * 40) * (1 - ft / .3) : 0;
    const th = Math.max(0, Math.PI / 2 * Math.pow(seg(t, 5.45, T_HIT), 2.2)) + wob;
    const z = 1 + .05 * io(seg(t, 2.2, 5.4)) * (1 - seg(t, 5.5, 5.9));
    c.save(); c.translate(W / 2 + Math.sin(t * 93) * sh, H / 2 + Math.cos(t * 77) * sh); c.scale(z, z); c.translate(-W / 2, -H / 2 - cam);
    worldC(c, t);
    c.drawImage(S.mask, 0, CAM_Y); c.globalAlpha = seg(cam, 380, CAM_Y); c.drawImage(S.snap, 0, CAM_Y); c.globalAlpha = 1;
    const pc = poseC(t); golla(c, 420, 470, 334.5, { t, pose: pc[0], since: pc[1] });
    treeFall(c, th, t);
    [[-100, 34, '#c4172b', '#ffd84d'], [-62, 26, '#2b57c9', '#ffe9a6'], [112, 38, '#8a2be2', '#ffe9a6'], [150, 24, '#e8a317', '#c4172b']].forEach(q => { const x = TREE.x + q[0], y = TREE.y + 6, w = q[1]; c.fillStyle = q[2]; c.fillRect(x - w / 2, y - w * .8, w, w * .8); c.fillStyle = q[3]; c.fillRect(x - w * .07, y - w * .8, w * .14, w * .8); });
    if (ft > 0 && ft < .4) {                                     // estalo do peteleco na ponta da árvore
      const k = 1 - ft / .4, fx = 540, fy = 330; c.globalCompositeOperation = 'lighter'; c.strokeStyle = `rgba(255,246,220,${k})`; c.lineWidth = 4;
      for (let i = 0; i < 10; i++) { const a = i / 10 * TAU, r0 = 14 + ft * 120, r1 = r0 + 36 * k; c.beginPath(); c.moveTo(fx + Math.cos(a) * r0, fy + Math.sin(a) * r0); c.lineTo(fx + Math.cos(a) * r1, fy + Math.sin(a) * r1); c.stroke(); }
      c.beginPath(); c.arc(fx, fy, 10 + ft * 160, 0, TAU); c.stroke(); c.globalCompositeOperation = 'source-over';
    }
    c.restore();
    if (pt > 0) {                                                // impacto na arena
      const ix = 640, iy = 380;
      for (let k = 0; k < 3; k++) { const r = (pt - k * .12) * 1100; if (r > 0) { c.strokeStyle = `rgba(255,${216 + k * 12},${120 + k * 40},${Math.max(0, 1 - r / 1000)})`; c.lineWidth = 12 - k * 3; c.beginPath(); c.ellipse(ix, iy + 40, r, r * .38, 0, 0, TAU); c.stroke(); } }
      for (let i = 0; i < 40; i++) { const a = i * 2.4, sp = 260 + (i * 37) % 420, x = ix + Math.cos(a) * sp * pt, y = iy + Math.sin(a) * sp * pt * .55 - 380 * pt + 640 * pt * pt; c.globalAlpha = Math.max(0, 1 - seg(pt, .5, 1.7)); c.fillStyle = i % 4 === 3 ? '#fff' : CCOL[i % 5]; c.fillRect(x, y, 9 - (i % 3) * 2, 9 - (i % 3) * 2); }
      c.globalAlpha = 1;
      const fl = 1 - seg(pt, 0, .55); if (fl > 0) { c.fillStyle = `rgba(255,250,235,${fl})`; c.fillRect(0, 0, W, H); }
      const ta = seg(pt, .25, .45) * (1 - seg(t, 8.5, 9));
      if (ta > 0) { c.save(); c.globalAlpha = ta; c.translate(W / 2, 170); c.scale(1 + .25 * (1 - seg(pt, .25, .6)), 1 + .25 * (1 - seg(pt, .25, .6))); c.textAlign = 'center'; c.font = 'italic 800 84px "Bodoni Moda", Bodoni, Georgia, serif'; c.lineWidth = 10; c.strokeStyle = '#7a0f1e'; c.strokeText('A TORRE CAI!', 0, 0); c.fillStyle = '#ffe9a6'; c.fillText('A TORRE CAI!', 0, 0); c.restore(); }
    }
  }

  /* ---------- Player ---------- */
  function play(canvas, o) {
    o = o || {}; canvas.width = W; canvas.height = H; const c = canvas.getContext('2d');
    const snap = o.snapshot ? fitSnap(o.snapshot) : fakeSnap(); let t0 = null, raf = 0, dead = false;
    const fin = () => { if (dead) return; dead = true; cancelAnimationFrame(raf); if (o.onEnd) o.onEnd(); };
    function frame(now) {
      if (dead) return; if (t0 === null) t0 = now; const t = o.freeze !== undefined ? o.freeze : (now - t0) / 1000 * (o.speed || 1);
      c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
      if (t < 5.5) sceneA(c, t, snap); else if (t < 7.4) capeSweep(c, t, snap); else sceneB(c, t - B0);
      const bar = lerp(0, 56, io(seg(t, 0, 1.2))); c.fillStyle = '#000'; c.fillRect(0, 0, W, bar); c.fillRect(0, H - bar, W, bar);
      const ti = seg(t, 9.6, 10.6) * (1 - seg(t, 12.4, 13)); if (ti > 0) { c.globalAlpha = ti; c.fillStyle = '#fff4d8'; c.font = 'italic 44px "Bodoni Moda", Bodoni, Georgia, serif'; c.textAlign = 'left'; c.fillText('Golla — Torre de Presentes', 70, H - 96); c.globalAlpha = 1; }

      if (o.hint !== false && t > 1.2 && t < DUR - 1) { c.globalAlpha = .45; c.fillStyle = '#fff'; c.font = '15px system-ui, sans-serif'; c.textAlign = 'right'; c.fillText('toque para pular', W - 24, H - 22); c.globalAlpha = 1; }
      const fl = seg(t, 12.6, 14); if (fl > 0) { c.fillStyle = `rgba(255,246,220,${fl})`; c.fillRect(0, 0, W, H); }
      if (o.freeze !== undefined) return; if (t >= DUR) return fin(); raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return { stop: fin };
  }


  function playClose(canvas, o) {
    o = o || {}; canvas.width = W; canvas.height = H; const c = canvas.getContext('2d');
    const snap = o.snapshot ? fitSnap(o.snapshot) : fakeSnap(), S = { snap, mask: maskTop(snap) };
    let t0 = null, raf = 0, dead = false;
    const fin = () => { if (dead) return; dead = true; cancelAnimationFrame(raf); if (o.onEnd) o.onEnd(); };
    function frame(now) {
      if (dead) return; if (t0 === null) t0 = now; const t = o.freeze !== undefined ? o.freeze : (now - t0) / 1000 * (o.speed || 1);
      c.fillStyle = '#000'; c.fillRect(0, 0, W, H);
      sceneC(c, t, S);
      const bar = lerp(0, 56, io(seg(t, 0, 1))); c.fillStyle = '#000'; c.fillRect(0, 0, W, bar); c.fillRect(0, H - bar, W, bar);
      if (o.hint !== false && t > 1.2 && t < 8.4) { c.globalAlpha = .45; c.fillStyle = '#fff'; c.font = '15px system-ui, sans-serif'; c.textAlign = 'right'; c.fillText('toque para pular', W - 24, H - 22); c.globalAlpha = 1; }
      const fl = seg(t, 8.5, DURC); if (fl > 0) { c.fillStyle = `rgba(255,246,220,${fl})`; c.fillRect(0, 0, W, H); }
      if (o.freeze !== undefined) return; if (t >= DURC) return fin(); raf = requestAnimationFrame(frame);
    }
    raf = requestAnimationFrame(frame);
    return { stop: fin };
  }
  g.UltGolla = { play, playClose, DUR, DURC, _build: build, _frames: FRAMES, _size: [SW, SH] };
})(window);
