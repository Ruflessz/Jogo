/* Tema dos menus (estilo "carta de resgate"): letras recortadas, fundo animado e transição entre telas.
   Só mexe na aparência. Não altera nenhuma regra do jogo. */
(() => {
  'use strict';
  const game = document.getElementById('game');
  const bg = document.getElementById('p5bg');
  const wipe = document.getElementById('p5wipe');
  if (!game) return;
  const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  /* ---------- letras recortadas ---------- */
  const FONTES = ['fa', 'fa', 'fa', 'fp', 'fb', 'fs'];   // Anton aparece mais, para manter a leitura
  const TIPOS = ['t0', 't0', 't1', 't2', 't0', 't1'];     // t0 = só a letra, t1/t2 = letra sobre recorte
  const hash = n => { n = Math.imul(n ^ (n >>> 15), 2246822507); n = Math.imul(n ^ (n >>> 13), 3266489909); return (n ^ (n >>> 16)) >>> 0; };

  function ransom(el, seed) {
    const txt = (el.dataset.p5txt || el.textContent).replace(/\s+/g, ' ').trim();
    if (!txt) return;
    el.dataset.p5txt = txt;
    if (el.tagName === 'H2') el.dataset.long = txt.length > 13 ? '1' : '0';
    el.setAttribute('aria-label', txt);
    const box = document.createElement('span');
    box.className = 'rz';
    box.setAttribute('aria-hidden', 'true');
    const big = el.dataset.p5 === 'title';
    let n = seed || 0;
    txt.split(' ').forEach(word => {
      const w = document.createElement('span');
      w.className = 'rw';
      [...word].forEach(ch => {
        n++;
        const h = hash(n * 97 + ch.charCodeAt(0) * 13 + (seed || 0));
        const i = document.createElement('i');
        if (ch === '✦') { i.className = 'rl star'; i.style.setProperty('--r', ((h % 40) - 20) + 'deg'); w.append(i); return; }
        const acento = ch.normalize('NFD').length > 1;   // letras com acento ficam em Anton (garante o acento)
        const f = acento ? 'fa' : FONTES[h % FONTES.length];
        const t = TIPOS[(h >> 3) % TIPOS.length];
        // minúscula só nas fontes serifadas/máquina; Anton e Bungee ficam em caixa alta
        const baixa = (f === 'fp' || f === 'fs') && ((h >> 7) & 1) && !big;
        i.className = 'rl ' + f + ' ' + t + (baixa ? ' lc' : '');
        i.textContent = baixa ? ch.toLowerCase() : ch.toUpperCase();
        i.style.setProperty('--r', (((h >> 9) % 9) - 4) + 'deg');
        i.style.setProperty('--y', (((h >> 13) % 7) - 3) * (big ? 1.4 : 0.6) + 'px');
        i.style.setProperty('--s', (0.92 + ((h >> 17) % 18) / 100).toFixed(2));
        w.append(i);
      });
      box.append(w, ' ');
    });
    el.replaceChildren(box);
  }

  // textos que mudam (título da prova, resultado...) são refeitos sozinhos
  const vigia = new MutationObserver(ms => {
    ms.forEach(m => {
      const el = m.target.nodeType === 1 ? m.target : m.target.parentElement;
      const alvo = el && el.closest('[data-p5], .screen > header > h2');
      if (!alvo || (el.closest('.rz') && alvo.dataset.p5txt === undefined)) return;
      const novo = [...alvo.childNodes].some(c => c.nodeType === 3 && c.textContent.trim());
      if (novo) { delete alvo.dataset.p5txt; refaz(alvo); }
    });
  });
  function refaz(el) { vigia.disconnect(); ransom(el, [...el.textContent].length * 7); observa(); }
  const alvos = () => [...document.querySelectorAll('[data-p5], .screen > header > h2, #pkTitle, #rTitle')];
  function observa() { alvos().forEach(el => vigia.observe(el, { childList: true, characterData: true, subtree: false })); }
  alvos().forEach((el, k) => { ransom(el, k * 31 + 5); });
  observa();

  /* ---------- palavra gigante do fundo + transição ---------- */
  const PALAVRA = {
    menu: 'MENU', news: 'NEWS', gacha: 'INVOCAR', team: 'UNIDADES', conta: 'CONTA', correio: 'CORREIO',
    missoes: 'MISSÕES', ranking: 'RANKING', build: 'BUILD', modes: 'PROVAS', bosspick: 'TIME', result: 'RESULTADO',
    options: 'OPÇÕES', credits: 'CRÉDITOS'
  };
  let atual = game.dataset.screen;
  const aplica = tela => {
    if (bg) { bg.dataset.s = tela; bg.dataset.word = PALAVRA[tela] || 'MENU'; }
    document.documentElement.style.setProperty('--p5-tela', '"' + tela + '"');
  };
  aplica(atual);

  let faxina = 0;
  function varrer() {
    if (!wipe || calmo()) return;
    clearTimeout(faxina);
    wipe.classList.remove('go');
    void wipe.offsetWidth;            // reinicia a animação
    wipe.classList.add('go');
    faxina = setTimeout(() => wipe.classList.remove('go'), 760);
  }
  new MutationObserver(() => {
    const nova = game.dataset.screen;
    if (nova === atual) return;
    const veio = atual;
    atual = nova;
    aplica(nova);
    if (nova !== 'play' && veio !== undefined) varrer();
  }).observe(game, { attributes: true, attributeFilter: ['data-screen'] });

  /* ---------- toque: faísca vermelha no botão ---------- */
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest && e.target.closest('.p5i, .big, .back, .btab, .chip-btn');
    if (!b || b.disabled || calmo()) return;
    b.classList.remove('hit'); void b.offsetWidth; b.classList.add('hit');
    setTimeout(() => b.classList.remove('hit'), 320);
  }, { passive: true });
})();
