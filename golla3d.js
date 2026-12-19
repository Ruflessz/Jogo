/* Golla 3D · renderizador WebGL mínimo (sem bibliotecas, funciona offline no PWA)
   Lê o arquivo golla.glb (malha estática + textura de cor) e desenha o modelo como um "sprite"
   por cima do canvas 2D do jogo, usando a MESMA câmera 2.5D (inclinação PITCH, giro da câmera,
   luz fixa na tela). As animações do jogo (pulo, giro, agachar, andar, respirar) são aplicadas
   no modelo inteiro pelo drawGolla() em jogo.js.

   Para trocar o modelo: substitua golla.glb (tem que ser um GLB com 1 malha: POSITION, NORMAL,
   TEXCOORD_0, índices e textura de cor). Ele é recentralizado e escalado sozinho.
   Se o WebGL falhar ou o arquivo não carregar, o jogo volta ao cubo antigo da Golla. */
(function (g) {
  'use strict';
  const PITCH = 0.66, SP = Math.sin(PITCH), CP = Math.cos(PITCH);
  const LIGHT = [-0.45, 0.78, 0.44];       // mesma luz dos cubos (jogo.js)
  const ALTURA = 1.9;                      // altura do modelo, em múltiplos de "size" (o cubo + gorro tinha ~1.8)
  const BORDA = 1.4;                       // contorno escuro, em px (os cubos usam ~1.35)
  const MAXPX = 768;

  const S = { pronto: false, falhou: false, gl: null, cv: null, prog: null, loc: null, modelo: null, prims: [], lado: 0 };

  /* ---------- GLB ---------- */
  function lerGLB(buf) {
    const dv = new DataView(buf);
    if (dv.getUint32(0, true) !== 0x46546C67) throw new Error('não é um GLB');
    let off = 12, json = null, bin = null;
    while (off + 8 <= dv.byteLength) {
      const len = dv.getUint32(off, true), tipo = dv.getUint32(off + 4, true);
      if (tipo === 0x4E4F534A) json = JSON.parse(new TextDecoder().decode(new Uint8Array(buf, off + 8, len)));
      else if (tipo === 0x004E4942) bin = buf.slice(off + 8, off + 8 + len);
      off += 8 + len;
    }
    if (!json || !bin) throw new Error('GLB incompleto');
    return { json, bin };
  }
  const NCOMP = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4 };
  function acessor(j, bin, i) {
    const a = j.accessors[i], v = j.bufferViews[a.bufferView], n = NCOMP[a.type];
    const T = { 5126: Float32Array, 5123: Uint16Array, 5125: Uint32Array, 5121: Uint8Array }[a.componentType];
    if (!T) throw new Error('tipo ' + a.componentType + ' não suportado');
    const base = (v.byteOffset || 0) + (a.byteOffset || 0), stride = v.byteStride || n * T.BYTES_PER_ELEMENT;
    const out = new T(a.count * n);
    if (stride === n * T.BYTES_PER_ELEMENT) out.set(new T(bin, base, a.count * n));
    else {
      const dv = new DataView(bin);
      const get = { 5126: 'getFloat32', 5123: 'getUint16', 5125: 'getUint32', 5121: 'getUint8' }[a.componentType];
      for (let k = 0; k < a.count; k++) for (let c = 0; c < n; c++) out[k * n + c] = dv[get](base + k * stride + c * T.BYTES_PER_ELEMENT, true);
    }
    return out;
  }
  function matrizNo(nd) {
    if (nd.matrix) return nd.matrix;
    const t = nd.translation || [0, 0, 0], q = nd.rotation || [0, 0, 0, 1], s = nd.scale || [1, 1, 1];
    const [x, y, z, w] = q;
    return [
      (1 - 2 * (y * y + z * z)) * s[0], 2 * (x * y + z * w) * s[0], 2 * (x * z - y * w) * s[0], 0,
      2 * (x * y - z * w) * s[1], (1 - 2 * (x * x + z * z)) * s[1], 2 * (y * z + x * w) * s[1], 0,
      2 * (x * z + y * w) * s[2], 2 * (y * z - x * w) * s[2], (1 - 2 * (x * x + y * y)) * s[2], 0,
      t[0], t[1], t[2], 1];
  }
  // junta as malhas da cena, aplica a matriz de cada nó e normaliza (pés em y=0, centro em x/z=0, altura 1)
  function montarModelo({ json: j, bin }) {
    const prims = [];
    const visita = i => {
      const nd = j.nodes[i], m = matrizNo(nd);
      if (nd.mesh !== undefined) for (const p of j.meshes[nd.mesh].primitives) {
        if ((p.mode !== undefined && p.mode !== 4) || p.indices === undefined) continue;
        const P = acessor(j, bin, p.attributes.POSITION).slice(), N = p.attributes.NORMAL !== undefined ? acessor(j, bin, p.attributes.NORMAL).slice() : null;
        const UV = p.attributes.TEXCOORD_0 !== undefined ? acessor(j, bin, p.attributes.TEXCOORD_0) : new Float32Array(P.length / 3 * 2);
        for (let k = 0; k < P.length; k += 3) {
          const x = P[k], y = P[k + 1], z = P[k + 2];
          P[k] = m[0] * x + m[4] * y + m[8] * z + m[12]; P[k + 1] = m[1] * x + m[5] * y + m[9] * z + m[13]; P[k + 2] = m[2] * x + m[6] * y + m[10] * z + m[14];
          if (N) {
            const a = N[k], b = N[k + 1], c = N[k + 2];
            const nx = m[0] * a + m[4] * b + m[8] * c, ny = m[1] * a + m[5] * b + m[9] * c, nz = m[2] * a + m[6] * b + m[10] * c, l = Math.hypot(nx, ny, nz) || 1;
            N[k] = nx / l; N[k + 1] = ny / l; N[k + 2] = nz / l;
          }
        }
        const mat = j.materials && j.materials[p.material] || {}, pbr = mat.pbrMetallicRoughness || {};
        const tx = pbr.baseColorTexture ? j.textures[pbr.baseColorTexture.index] : null;
        prims.push({ P, N, UV, I: acessor(j, bin, p.indices), cor: pbr.baseColorFactor || [1, 1, 1, 1], img: tx ? tx.source : null });
      }
      (nd.children || []).forEach(visita);
    };
    (j.scenes[j.scene || 0].nodes || []).forEach(visita);
    if (!prims.length) throw new Error('GLB sem malha');
    let mn = [1e9, 1e9, 1e9], mx = [-1e9, -1e9, -1e9];
    for (const p of prims) for (let k = 0; k < p.P.length; k += 3) for (let c = 0; c < 3; c++) { mn[c] = Math.min(mn[c], p.P[k + c]); mx[c] = Math.max(mx[c], p.P[k + c]); }
    const h = (mx[1] - mn[1]) || 1, cx = (mn[0] + mx[0]) / 2, cz = (mn[2] + mx[2]) / 2;
    for (const p of prims) {
      for (let k = 0; k < p.P.length; k += 3) { p.P[k] = (p.P[k] - cx) / h; p.P[k + 1] = (p.P[k + 1] - mn[1]) / h; p.P[k + 2] = (p.P[k + 2] - cz) / h; }
      if (!p.N) p.N = normaisSuaves(p.P, p.I);
    }
    return prims;
  }
  function normaisSuaves(P, I) {
    const N = new Float32Array(P.length);
    for (let t = 0; t < I.length; t += 3) {
      const a = I[t] * 3, b = I[t + 1] * 3, c = I[t + 2] * 3;
      const ux = P[b] - P[a], uy = P[b + 1] - P[a + 1], uz = P[b + 2] - P[a + 2], vx = P[c] - P[a], vy = P[c + 1] - P[a + 1], vz = P[c + 2] - P[a + 2];
      const nx = uy * vz - uz * vy, ny = uz * vx - ux * vz, nz = ux * vy - uy * vx;
      for (const q of [a, b, c]) { N[q] += nx; N[q + 1] += ny; N[q + 2] += nz; }
    }
    for (let k = 0; k < N.length; k += 3) { const l = Math.hypot(N[k], N[k + 1], N[k + 2]) || 1; N[k] /= l; N[k + 1] /= l; N[k + 2] /= l; }
    return N;
  }
  function imagem(j, bin, i) {
    const im = j.images[i], v = j.bufferViews[im.bufferView];
    const blob = new Blob([new Uint8Array(bin, v.byteOffset || 0, v.byteLength)], { type: im.mimeType || 'image/png' });
    const url = URL.createObjectURL(blob);
    return new Promise((ok, erro) => {
      const el = new Image();
      el.onload = () => { URL.revokeObjectURL(url); ok(el); };
      el.onerror = () => { URL.revokeObjectURL(url); erro(new Error('textura inválida')); };
      el.src = url;
    });
  }

  /* ---------- WebGL ---------- */
  const VERT = `
attribute vec3 aP; attribute vec3 aN; attribute vec2 aT;
uniform mat4 uM; uniform vec3 uC; uniform float uD; uniform float uOut;
varying vec2 vT; varying float vL;
void main() {
  vec3 n = normalize(mat3(uM) * aN);
  vec3 w = (uM * vec4(aP, 1.0)).xyz + n * uOut;
  float sy = w.z * ${SP.toFixed(6)} - w.y * ${CP.toFixed(6)};
  gl_Position = vec4((w.x - uC.x) / uC.z, -(sy - uC.y) / uC.z, -(w.y * ${SP.toFixed(6)} + w.z * ${CP.toFixed(6)}) / uD, 1.0);
  vT = aT;
  vL = 0.46 + 0.58 * max(0.0, dot(n, vec3(${LIGHT.map(v => v.toFixed(3)).join(',')})));
}`;
  const FRAG = `
precision mediump float;
uniform sampler2D uTex; uniform vec4 uCol; uniform float uFlat; uniform vec3 uFlatCol;
varying vec2 vT; varying float vL;
void main() {
  if (uFlat > 0.5) { gl_FragColor = vec4(uFlatCol, 1.0); return; }
  vec3 c = texture2D(uTex, vT).rgb * uCol.rgb;
  gl_FragColor = vec4(min(c * vL * 1.06, vec3(1.0)), 1.0);
}`;
  function shader(gl, tipo, src) {
    const s = gl.createShader(tipo); gl.shaderSource(s, src); gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    return s;
  }
  function iniciarGL() {
    const cv = S.cv || document.createElement('canvas');
    cv.width = cv.height = S.lado = S.lado || 256;
    const gl = cv.getContext('webgl', { alpha: true, antialias: true, premultipliedAlpha: true, depth: true, powerPreference: 'high-performance' });
    if (!gl) throw new Error('sem WebGL');
    const prog = gl.createProgram();
    gl.attachShader(prog, shader(gl, gl.VERTEX_SHADER, VERT));
    gl.attachShader(prog, shader(gl, gl.FRAGMENT_SHADER, FRAG));
    gl.linkProgram(prog);
    if (!gl.getProgramParameter(prog, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(prog));
    S.loc = {};
    for (const n of ['aP', 'aN', 'aT']) S.loc[n] = gl.getAttribLocation(prog, n);
    for (const n of ['uM', 'uC', 'uD', 'uOut', 'uTex', 'uCol', 'uFlat', 'uFlatCol']) S.loc[n] = gl.getUniformLocation(prog, n);
    S.gl = gl; S.cv = cv; S.prog = prog;
    if (!cv._golla) {
      cv._golla = true;
      cv.addEventListener('webglcontextlost', e => { e.preventDefault(); S.pronto = false; });
      cv.addEventListener('webglcontextrestored', () => { try { iniciarGL(); enviar(); S.pronto = true; } catch (_) { S.falhou = true; } });
    }
  }
  function enviar() {
    const gl = S.gl;
    const buf = (alvo, dados) => { const b = gl.createBuffer(); gl.bindBuffer(alvo, b); gl.bufferData(alvo, dados, gl.STATIC_DRAW); return b; };
    const idx32 = gl.getExtension('OES_element_index_uint');
    S.prims = S.modelo.map(p => {
      const grande = p.P.length / 3 > 65535;
      if (grande && !idx32) throw new Error('malha grande demais');
      const tex = gl.createTexture();
      gl.bindTexture(gl.TEXTURE_2D, tex);
      if (p.imgEl) {
        gl.pixelStorei(gl.UNPACK_FLIP_Y_WEBGL, false);
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, p.imgEl);
        const pot = v => (v & (v - 1)) === 0;
        if (pot(p.imgEl.width) && pot(p.imgEl.height)) { gl.generateMipmap(gl.TEXTURE_2D); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR); }
        else gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.REPEAT); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.REPEAT);
      } else {
        gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, 1, 1, 0, gl.RGBA, gl.UNSIGNED_BYTE, new Uint8Array([255, 255, 255, 255]));
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR);
        gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, gl.CLAMP_TO_EDGE); gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
      }
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MAG_FILTER, gl.LINEAR);
      return {
        bp: buf(gl.ARRAY_BUFFER, p.P), bn: buf(gl.ARRAY_BUFFER, p.N), bt: buf(gl.ARRAY_BUFFER, p.UV),
        bi: buf(gl.ELEMENT_ARRAY_BUFFER, grande ? new Uint32Array(p.I) : new Uint16Array(p.I)),
        n: p.I.length, tipo: grande ? gl.UNSIGNED_INT : gl.UNSIGNED_SHORT, tex, cor: p.cor
      };
    });
  }

  /* ---------- matrizes (coluna-maior) ---------- */
  const mul = (a, b) => {
    const o = new Float32Array(16);
    for (let c = 0; c < 4; c++) for (let r = 0; r < 4; r++) o[c * 4 + r] = a[r] * b[c * 4] + a[4 + r] * b[c * 4 + 1] + a[8 + r] * b[c * 4 + 2] + a[12 + r] * b[c * 4 + 3];
    return o;
  };
  const rotY = a => { const c = Math.cos(a), s = Math.sin(a); return [c, 0, -s, 0, 0, 1, 0, 0, s, 0, c, 0, 0, 0, 0, 1]; };   // igual ao drawBox: x' = x·cos + z·sin ; z' = −x·sin + z·cos
  const rotX = a => { const c = Math.cos(a), s = Math.sin(a); return [1, 0, 0, 0, 0, c, s, 0, 0, -s, c, 0, 0, 0, 0, 1]; };      // a > 0: a cabeça vai para a frente (+z local)
  const rotZ = a => { const c = Math.cos(a), s = Math.sin(a); return [c, s, 0, 0, -s, c, 0, 0, 0, 0, 1, 0, 0, 0, 0, 1]; };
  const esc = (x, y, z) => [x, 0, 0, 0, 0, y, 0, 0, 0, 0, z, 0, 0, 0, 0, 1];

  /* ---------- desenho ---------- */
  // c: contexto 2D · P: projeção do jogo · (x,y,z): pés no mundo · size: tamanho do personagem
  // yaw: giro total (já com view.rot) · a: { sq: squash, lean: inclinação p/ frente, roll: balanço lateral, sy: esticar, sx: afinar }
  function desenhar(c, P, x, y, z, size, yaw, a, alpha) {
    if (!S.pronto) return false;
    const p0 = P(x, y, z), p1 = P(x, y + 1, z);
    const s = Math.hypot(p1[0] - p0[0], p1[1] - p0[1]) / CP;           // px por unidade de mundo
    if (!(s > 0.01) || !isFinite(p0[0] + p0[1])) return false;
    a = a || {};
    const H = ALTURA * size, R = H * 0.8, cy = -H * CP * 0.5;
    const m = c.getTransform ? c.getTransform() : null, k = m ? Math.hypot(m.a, m.b) || 1 : 1;
    const lado = 2 * R * s;                                              // tamanho do sprite em px CSS
    if (lado < 2 || p0[0] + lado < -50 || p0[1] + lado < -50) return true;   // fora da tela: nada a desenhar
    const n = Math.max(16, Math.min(MAXPX, Math.ceil(lado * k)));
    const gl = S.gl;
    if (n > S.lado) { S.lado = S.cv.width = S.cv.height = Math.min(MAXPX, Math.ceil(n / 64) * 64); }
    const sq = a.sq || 0, w = 1 + sq * 0.18, hh = 1 - sq * 0.16;
    const M = mul(mul(mul(rotY(yaw), rotX(a.lean || 0)), rotZ(a.roll || 0)), esc(H * w * (a.sx || 1), H * hh * (a.sy || 1), H * w * (a.sx || 1)));

    gl.viewport(0, 0, n, n);
    gl.enable(gl.SCISSOR_TEST); gl.scissor(0, 0, n, n);
    gl.clearColor(0, 0, 0, 0); gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(S.prog);
    gl.enable(gl.DEPTH_TEST); gl.depthFunc(gl.LESS); gl.disable(gl.BLEND); gl.enable(gl.CULL_FACE);
    gl.uniformMatrix4fv(S.loc.uM, false, M);
    gl.uniform3f(S.loc.uC, 0, cy, R);
    gl.uniform1f(S.loc.uD, H * 3);
    gl.uniform1i(S.loc.uTex, 0);
    for (const passe of [0, 1]) {                                        // 0: contorno (casco invertido) · 1: modelo
      gl.cullFace(passe ? gl.BACK : gl.FRONT);
      gl.uniform1f(S.loc.uOut, passe ? 0 : BORDA / s);
      gl.uniform1f(S.loc.uFlat, passe ? 0 : 1);
      gl.uniform3f(S.loc.uFlatCol, 0.03, 0.04, 0.063);
      for (const q of S.prims) {
        gl.bindBuffer(gl.ARRAY_BUFFER, q.bp); gl.enableVertexAttribArray(S.loc.aP); gl.vertexAttribPointer(S.loc.aP, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, q.bn); gl.enableVertexAttribArray(S.loc.aN); gl.vertexAttribPointer(S.loc.aN, 3, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ARRAY_BUFFER, q.bt); gl.enableVertexAttribArray(S.loc.aT); gl.vertexAttribPointer(S.loc.aT, 2, gl.FLOAT, false, 0, 0);
        gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, q.bi);
        gl.activeTexture(gl.TEXTURE0); gl.bindTexture(gl.TEXTURE_2D, q.tex);
        gl.uniform4fv(S.loc.uCol, q.cor);
        gl.drawElements(gl.TRIANGLES, q.n, q.tipo, 0);
      }
    }
    c.save();
    c.globalAlpha *= alpha === undefined ? 1 : alpha;
    c.drawImage(S.cv, 0, S.cv.height - n, n, n, p0[0] - R * s, p0[1] + (cy - R) * s, lado, lado);
    c.restore();
    return true;
  }

  /* ---------- carregamento ---------- */
  function carregar(url) {
    return fetch(url).then(r => { if (!r.ok) throw new Error('HTTP ' + r.status); return r.arrayBuffer(); }).then(async buf => {
      const glb = lerGLB(buf);
      S.modelo = montarModelo(glb);
      await Promise.all(S.modelo.map(async p => { if (p.img !== null) { try { p.imgEl = await imagem(glb.json, glb.bin, p.img); } catch (_) {} } }));
      iniciarGL(); enviar();
      S.pronto = true;
    }).catch(e => { S.falhou = true; console.warn('Golla 3D indisponível, usando o cubo:', e && e.message || e); });
  }

  g.Golla3D = { carregar, desenhar, pronto: () => S.pronto, falhou: () => S.falhou, estado: S };
  if (typeof document !== 'undefined') carregar('golla.glb');
})(window);
