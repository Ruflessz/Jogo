/* Menus da Maré Argêntea: fundo do mar por tela, transição em onda e ondas ao toque.
   Só mexe na aparência. Os personagens de cada tela são desenhados em jogo.js (palco). */
(() => {
  'use strict';
  const game = document.getElementById('game');
  const bg = document.getElementById('mare-bg');
  const wipe = document.getElementById('mare-wipe');
  const wipeWord = document.getElementById('wipeWord');
  if (!game) return;
  const calmo = () => matchMedia('(prefers-reduced-motion: reduce)').matches;

  // palavra grande de cada tela (aparece no fundo e na cortina de transição)
  const PALAVRA = {
    menu: 'Maré', news: 'Notícias', gacha: 'Invocar', team: 'Unidades', conta: 'Conta', correio: 'Correio',
    missoes: 'Missões', ranking: 'Ranking', build: 'Builds', modes: 'Provas', bosspick: 'O time',
    result: 'Resultado', options: 'Opções', credits: 'Créditos', play: ''
  };

  let atual = game.dataset.screen;
  const aplica = tela => {
    if (!bg) return;
    bg.dataset.s = tela;
    bg.dataset.word = PALAVRA[tela] || '';
  };
  aplica(atual);

  /* ---------- cortina de maré ---------- */
  let limpa = 0, segura = 0, destino = null;
  function cobrir(tela) {
    if (!wipe || calmo()) return;
    clearTimeout(limpa); clearTimeout(segura);
    wipeWord.textContent = PALAVRA[tela] || '';
    wipe.className = 'cobre';
    // se a tela não trocar logo, solta a cortina sozinha
    segura = setTimeout(() => revelar(), 900);
  }
  function revelar() {
    if (!wipe || calmo()) return;
    clearTimeout(segura); clearTimeout(limpa);
    wipeWord.textContent = PALAVRA[game.dataset.screen] || '';
    wipe.className = 'revela';
    limpa = setTimeout(() => { wipe.className = ''; }, 760);
  }

  new MutationObserver(() => {
    const nova = game.dataset.screen;
    if (nova === atual) return;
    const veio = atual;
    atual = nova;
    aplica(nova);
    if (nova !== 'play' && veio !== 'play') revelar();
    else if (wipe) wipe.className = '';
  }).observe(game, { attributes: true, attributeFilter: ['data-screen'] });

  // clique em botão de navegação: a cortina fecha antes de trocar de tela
  document.addEventListener('click', e => {
    const b = e.target.closest && e.target.closest('[data-go]');
    if (!b || b._livre || calmo()) return;
    const alvo = b.dataset.go;
    if (!alvo || alvo === 'play' || alvo === game.dataset.screen || b.disabled) return;
    if (game.dataset.screen === 'play' || document.getElementById('boot')) return;
    e.stopImmediatePropagation();
    e.preventDefault();
    destino = alvo;
    cobrir(alvo);
    setTimeout(() => {
      b._livre = true;
      b.click();
      b._livre = false;
    }, 230);
  }, true);

  /* ---------- toque: onda que se abre no ponto tocado ---------- */
  document.addEventListener('pointerdown', e => {
    const b = e.target.closest && e.target.closest('.mi, .big, .back, .btab, .chip-btn, .top-btn, .mlink');
    if (!b || b.disabled || calmo()) return;
    const r = b.getBoundingClientRect();
    const o = document.createElement('span');
    o.className = 'onda';
    const d = Math.max(r.width, r.height) * 2.2;
    o.style.cssText = 'width:' + d + 'px;height:' + d + 'px;left:' + (e.clientX - r.left - d / 2) + 'px;top:' + (e.clientY - r.top - d / 2) + 'px';
    b.append(o);
    setTimeout(() => o.remove(), 650);
  }, { passive: true });
})();
