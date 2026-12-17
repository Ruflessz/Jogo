// opções gráficas
const PRESETS = {
  baixa: { dpr: 1, particulas: 70, brilho: 0, flash: 0.4 },
  media: { dpr: 1.5, particulas: 160, brilho: 0.6, flash: 0.8 },
  alta: { dpr: 2, particulas: 280, brilho: 1, flash: 1 }
};
const gfx = { q: (navigator.hardwareConcurrency || 8) <= 4 ? 'media' : 'alta', fps: 60, tremor: 1, contador: false };
try { Object.assign(gfx, JSON.parse(localStorage.getItem('mare.gfx') || localStorage.getItem('marinheira.gfx'))); } catch (_) {}
const GRAF = {};
let avisarGraficos = () => {};
const aoMudarGraficos = fn => { avisarGraficos = fn; };

function aplicarGraficos() {
  Object.assign(GRAF, PRESETS[gfx.q] || PRESETS.alta, { fps: gfx.fps, tremor: gfx.tremor });
  const $id = id => document.getElementById(id);
  $id('game').classList.toggle('leve', gfx.q === 'baixa');
  document.querySelectorAll('[data-q]').forEach(b => b.classList.toggle('on', b.dataset.q === gfx.q));
  $id('optFps').textContent = 'Limite: ' + gfx.fps + ' FPS';
  $id('optTremor').textContent = 'Tremor: ' + (gfx.tremor ? 'ligado' : 'desligado');
  $id('optContador').textContent = 'Mostrar FPS: ' + (gfx.contador ? 'sim' : 'não');
  $id('fpsBox').hidden = !gfx.contador;
  avisarGraficos();
}
function mudar(chave, valor) {
  gfx[chave] = valor;
  try { localStorage.setItem('mare.gfx', JSON.stringify(gfx)); } catch (_) {}
  aplicarGraficos();
}
let quadros = 0, marca = 0;
function contarFps(agora) {
  quadros++;
  if (agora - marca < 1000) return;
  document.getElementById('fpsBox').textContent = quadros + ' FPS';
  quadros = 0; marca = agora;
}

// imagens
const cacheImg = {};
function urlImagem(v) {
  if (typeof v !== 'string') return '';
  const s = v.trim();
  if (/^https:\/\/\S+$/.test(s) || /^(img\/)?[\w\-]+\.(png|jpe?g|webp|gif)$/i.test(s)) return s;
  const e = s.match(/^emoji:(\d{15,22})$/);
  return e ? 'https://cdn.discordapp.com/emojis/' + e[1] + '.png?size=512' : '';
}
function carregarImagem(url) {
  if (!cacheImg[url]) {
    const im = new Image();
    cacheImg[url] = { im, pronta: new Promise(r => { im.onload = im.onerror = r; }) };
    im.src = url;
  }
  return cacheImg[url].pronta;
}
function imagem(url) {
  carregarImagem(url);
  return cacheImg[url].im.naturalWidth ? cacheImg[url].im : null;
}

// interface
document.querySelectorAll('[data-q]').forEach(b => b.addEventListener('click', () => mudar('q', b.dataset.q)));
document.getElementById('optFps').addEventListener('click', () => mudar('fps', gfx.fps === 60 ? 30 : 60));
document.getElementById('optTremor').addEventListener('click', () => mudar('tremor', gfx.tremor ? 0 : 1));
document.getElementById('optContador').addEventListener('click', () => mudar('contador', !gfx.contador));
addEventListener('beforeinstallprompt', e => {
  e.preventDefault();
  const b = document.getElementById('optInstalar');
  b.hidden = false;
  b.onclick = () => { e.prompt(); b.hidden = true; };
});
aplicarGraficos();
addEventListener('DOMContentLoaded', () => { document.getElementById('ver').textContent = VERSAO; });
