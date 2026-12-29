// Corpo humano em 3D da tela Sistemas, em WebGL2 puro (sem biblioteca).
// As formas ficam em corpo3dPecas.js; aqui ficam cor, câmera, luz e toque.
//
// Novo órgão: desenhe em PECAS (corpo3dPecas.js) e acrescente em ORGAOS com o
// mesmo id usado em regras/sistemas.js.

import { malhaDaPeca, sub, cruz, ponto, unit, limitar, CENTRO_CORACAO } from './corpo3dPecas.js';

const VERMELHO = [0.784, 0.063, 0.18];

/**
 * ancora = ponto da etiqueta · fino = tubo (folga maior no toque) · fluxo = brilho correndo
 * foco (opcional) = câmera; sem ele, a câmera enquadra o tamanho do órgão.
 */
export const ORGAOS = {
  coracao: { cor: VERMELHO, ancora: [0.055, 1.27, 0.06], foco: { alvo: [0.008, 1.3, 0], altura: 0.46, largura: 0.34 } },
  arterias: { cor: VERMELHO, fino: true, fluxo: 1, ancora: [0.098, 0.66, 0.015], foco: { alvo: [0, 0.98, 0], altura: 1.62, largura: 0.98 } },
  veias: { cor: [0.27, 0.31, 0.42], fino: true, fluxo: 1, ancora: [-0.118, 0.6, 0], foco: { alvo: [0, 0.98, 0], altura: 1.62, largura: 0.98 } },
  capilares: { cor: [0.89, 0.42, 0.5], fino: true, fluxo: 0.5, ancora: [-0.4, 0.78, 0.045], foco: { alvo: [-0.37, 0.83, 0.03], altura: 0.42, largura: 0.34 } },
  cerebro: { cor: [0.88, 0.6, 0.65], ancora: [0.045, 1.72, 0.05] },
  medula: { cor: [0.8, 0.22, 0.34], fino: true, fluxo: 0.8, ancora: [-0.1, 0.62, -0.018] },
  pulmoes: { cor: [0.9, 0.53, 0.58], ancora: [-0.09, 1.32, 0.04] },
  traqueia: { cor: [0.5, 0.55, 0.66], fino: true, ancora: [0.006, 1.47, 0.02] },
  figado: { cor: [0.55, 0.11, 0.19], ancora: [-0.08, 1.15, 0.06] },
  estomago: { cor: [0.93, 0.6, 0.57], ancora: [0.075, 1.125, 0.03] },
  pancreas: { cor: [0.86, 0.68, 0.55], ancora: [0.03, 1.098, -0.01] },
  intestinos: { cor: [0.88, 0.47, 0.48], ancora: [-0.07, 0.98, 0.045] },
  rins: { cor: [0.63, 0.17, 0.27], ancora: [0.078, 1.08, -0.04] },
  bexiga: { cor: [0.46, 0.52, 0.64], ancora: [-0.015, 0.885, 0.06] },
  tireoide: { cor: VERMELHO, ancora: [0.02, 1.48, 0.038] },
  suprarrenais: { cor: [0.87, 0.52, 0.42], ancora: [-0.062, 1.135, -0.045] },
  baco: { cor: [0.5, 0.13, 0.27], ancora: [0.11, 1.142, -0.02] },
  timo: { cor: [0.89, 0.52, 0.57], ancora: [-0.014, 1.375, 0.056] },
  linfonodos: { cor: [0.42, 0.5, 0.62], fino: true, fluxo: 0.5, ancora: [-0.08, 0.88, 0.05], foco: { alvo: [0, 0.98, 0], altura: 1.62, largura: 0.98 } },
  cranio: { cor: [0.83, 0.82, 0.83], ancora: [0.05, 1.72, 0.05] },
  coluna: { cor: [0.8, 0.8, 0.83], ancora: [-0.1, 1.26, 0.04] },
  ossos: { cor: [0.77, 0.78, 0.82], ancora: [0.099, 0.7, 0.012], foco: { alvo: [0, 0.76, 0], altura: 1.72, largura: 0.98 } },
  articulacoes: { cor: VERMELHO, ancora: [-0.1, 0.49, 0.03], foco: { alvo: [0, 0.76, 0], altura: 1.72, largura: 0.98 } },
  musculosCabeca: { cor: [0.85, 0.36, 0.41], ancora: [0.045, 1.6, 0.03] },
  musculosTronco: { cor: [0.78, 0.2, 0.28], ancora: [-0.075, 1.32, 0.08] },
  musculosBracos: { cor: [0.85, 0.36, 0.41], ancora: [0.27, 1.17, 0.03] },
  musculosPernas: { cor: [0.72, 0.17, 0.26], ancora: [-0.1, 0.68, 0.055] },
  utero: { cor: [0.88, 0.45, 0.52], ancora: [0.02, 0.92, 0.02], alterna: 'prostata', primeiro: true },
  prostata: { cor: [0.5, 0.55, 0.66], ancora: [-0.017, 0.83, 0.05], alterna: 'utero' },
};

const CORPO_TODO = { alvo: [0, 0.84, 0], altura: 2.12, largura: 0.98 };
const focos = {};
/** Câmera que enquadra um órgão, com folga em volta. */
function focoDe(id) {
  if (ORGAOS[id].foco) return ORGAOS[id].foco;
  if (focos[id]) return focos[id];
  const { dados } = malhaDaPeca(id);
  const min = [9, 9, 9], max = [-9, -9, -9];
  for (let i = 0; i < dados.length; i += 7) for (let k = 0; k < 3; k++) {
    min[k] = Math.min(min[k], dados[i + k]);
    max[k] = Math.max(max[k], dados[i + k]);
  }
  return (focos[id] = { alvo: min.map((v, k) => (v + max[k]) / 2), altura: Math.max(0.4, (max[1] - min[1]) * 1.55), largura: Math.max(0.3, (max[0] - min[0]) * 1.35) });
}

// ── Matrizes da câmera ────────────────────────
function multiplicar(a, b) {
  const r = new Float32Array(16);
  for (let c = 0; c < 4; c++) for (let l = 0; l < 4; l++) for (let k = 0; k < 4; k++) r[c * 4 + l] += a[k * 4 + l] * b[c * 4 + k];
  return r;
}
function perspectiva(fov, aspecto, perto, longe) {
  const f = 1 / Math.tan(fov / 2);
  return new Float32Array([f / aspecto, 0, 0, 0, 0, f, 0, 0, 0, 0, (longe + perto) / (perto - longe), -1, 0, 0, (2 * longe * perto) / (perto - longe), 0]);
}
function olhar(olho, alvo) {
  const z = unit(sub(olho, alvo));
  const x = unit(cruz([0, 1, 0], z));
  const y = cruz(z, x);
  return new Float32Array([x[0], y[0], z[0], 0, x[1], y[1], z[1], 0, x[2], y[2], z[2], 0, -ponto(x, olho), -ponto(y, olho), -ponto(z, olho), 1]);
}

// ── Desenho ───────────────────────────────────
const VERTICE = `#version 300 es
in vec3 aPos; in vec3 aNormal; in float aTrajeto;
uniform mat4 uVP; uniform float uInflar; uniform float uEscala; uniform vec3 uCentro;
out vec3 vNormal; out vec3 vPos; out float vTrajeto;
void main() {
  vec3 p = uCentro + (aPos - uCentro) * uEscala + aNormal * uInflar;
  vPos = p; vNormal = aNormal; vTrajeto = aTrajeto;
  gl_Position = uVP * vec4(p, 1.0);
}`;
const FRAGMENTO = `#version 300 es
precision highp float;
in vec3 vNormal; in vec3 vPos; in float vTrajeto;
uniform vec3 uCor; uniform float uAlfa; uniform vec3 uOlho; uniform float uVidro; uniform float uFluxo; uniform float uTempo; uniform float uPlano;
out vec4 cor;
void main() {
  if (uPlano > 0.5) { cor = vec4(uCor * uAlfa, uAlfa); return; }
  vec3 n = normalize(vNormal); vec3 v = normalize(uOlho - vPos);
  if (dot(n, v) < 0.0) n = -n;
  vec3 luz = normalize(vec3(-0.45, 0.8, 0.65));
  float borda = 1.0 - max(dot(n, v), 0.0);
  float brilho = pow(max(dot(n, normalize(luz + v)), 0.0), 48.0);
  if (uVidro > 0.5) {
    float a = 0.10 + 0.62 * pow(borda, 2.2);
    vec3 c = mix(vec3(0.93, 0.94, 0.96), uCor, smoothstep(0.15, 1.0, borda));
    a = clamp((a + brilho * 0.5) * uAlfa, 0.0, 1.0);
    cor = vec4(mix(c, vec3(1.0), brilho * 0.8) * a, a);
    return;
  }
  float difusa = 0.62 + 0.45 * max(dot(n, luz), 0.0);
  vec3 c = uCor * difusa + vec3(1.0) * (brilho * 0.35 + 0.12 * pow(borda, 3.0));
  if (uFluxo > 0.0) c += (vec3(1.0) - c) * 0.55 * pow(0.5 + 0.5 * sin(vTrajeto * 46.0 - uTempo * 4.2), 10.0) * uFluxo;
  c = min(c, vec3(1.0));
  cor = vec4(c * uAlfa, uAlfa);
}`;

function programa(gl) {
  const p = gl.createProgram();
  [[gl.VERTEX_SHADER, VERTICE], [gl.FRAGMENT_SHADER, FRAGMENTO]].forEach(([tipo, fonte]) => {
    const s = gl.createShader(tipo);
    gl.shaderSource(s, fonte);
    gl.compileShader(s);
    if (!gl.getShaderParameter(s, gl.COMPILE_STATUS)) throw new Error(gl.getShaderInfoLog(s));
    gl.attachShader(p, s);
  });
  ['aPos', 'aNormal', 'aTrajeto'].forEach((a, i) => gl.bindAttribLocation(p, i, a));
  gl.linkProgram(p);
  if (!gl.getProgramParameter(p, gl.LINK_STATUS)) throw new Error(gl.getProgramInfoLog(p));
  return p;
}

const FOV = (26 * Math.PI) / 180;

/** Liga o corpo a um <canvas>. Devolve null se o aparelho não tiver WebGL2. */
export function criarCorpo(canvas, { aoEscolher = () => {}, aoProjetar = () => {}, vista = ['coracao'], fundo = [], selecionado = null } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;
  const prog = programa(gl);
  const u = {};
  for (let i = 0; i < gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i++) {
    const nome = gl.getActiveUniform(prog, i).name;
    u[nome] = gl.getUniformLocation(prog, nome);
  }
  const pecas = {};
  /** Peça pronta para desenhar; a malha só é calculada na primeira vez que aparece. */
  function peca(nome) {
    if (pecas[nome]) return pecas[nome];
    const { dados, ind } = malhaDaPeca(nome);
    const vao = gl.createVertexArray();
    gl.bindVertexArray(vao);
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array(dados), gl.STATIC_DRAW);
    [[3, 0], [3, 12], [1, 24]].forEach(([tam, desl], i) => {
      gl.enableVertexAttribArray(i);
      gl.vertexAttribPointer(i, tam, gl.FLOAT, false, 28, desl);
    });
    gl.bindBuffer(gl.ELEMENT_ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ELEMENT_ARRAY_BUFFER, new Uint32Array(ind), gl.STATIC_DRAW);
    return (pecas[nome] = { vao, total: ind.length });
  }
  const forca = Object.fromEntries(Object.keys(ORGAOS).map((id) => [id, 0])); // quanto cada órgão aparece (0 a 1)

  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cam = { giro: 0.22, inclina: 0.1, alvo: [...CORPO_TODO.alvo], altura: CORPO_TODO.altura, largura: CORPO_TODO.largura };
  let giroAlvo = cam.giro;
  let inclinaAlvo = cam.inclina;
  let sel = selecionado;
  let sobre = null;
  let perto = selecionado === 'coracao' ? 1 : 0; // quanto os detalhes do coração aparecem
  let mexeu = false; // depois do primeiro giro, para de balançar sozinho
  let vivo = true;
  let quadro = 0;
  let antes = 0;
  let vp = null;
  let olho = null;

  function camera(largura, altura) {
    const aspecto = largura / altura;
    const mostrar = Math.max(cam.altura, cam.largura / aspecto);
    const dist = mostrar / 2 / Math.tan(FOV / 2);
    const ci = Math.cos(cam.inclina);
    olho = [cam.alvo[0] + Math.sin(cam.giro) * ci * dist, cam.alvo[1] + Math.sin(cam.inclina) * dist, cam.alvo[2] + Math.cos(cam.giro) * ci * dist];
    vp = multiplicar(perspectiva(FOV, aspecto, 0.05, 20), olhar(olho, cam.alvo));
  }

  function desenharPeca(nome, { cor, alfa = 1, vidro = 0, fluxo = 0, inflar = 0, escala = 1, plano = 0 }) {
    const p = peca(nome);
    gl.uniform3fv(u.uCor, cor);
    gl.uniform1f(u.uAlfa, alfa);
    gl.uniform1f(u.uVidro, vidro);
    gl.uniform1f(u.uFluxo, fluxo);
    gl.uniform1f(u.uInflar, inflar);
    gl.uniform1f(u.uEscala, escala);
    gl.uniform1f(u.uPlano, plano);
    gl.bindVertexArray(p.vao);
    gl.drawElements(gl.TRIANGLES, p.total, gl.UNSIGNED_INT, 0);
  }

  function preparar() {
    gl.viewport(0, 0, canvas.width, canvas.height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT | gl.DEPTH_BUFFER_BIT);
    gl.useProgram(prog);
    gl.uniformMatrix4fv(u.uVP, false, vp);
    gl.uniform3fv(u.uOlho, olho);
    gl.uniform3fv(u.uCentro, CENTRO_CORACAO);
    gl.enable(gl.DEPTH_TEST);
    gl.disable(gl.CULL_FACE);
  }

  function desenhar(agora) {
    if (!vivo) return;
    if (!canvas.isConnected) return parar();
    quadro = requestAnimationFrame(desenhar);
    const dt = Math.min(0.05, (agora - antes) / 1000 || 0.016);
    antes = agora;
    const cw = canvas.clientWidth, ch = canvas.clientHeight;
    if (!cw || !ch) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    if (canvas.width !== Math.round(cw * dpr) || canvas.height !== Math.round(ch * dpr)) {
      canvas.width = Math.round(cw * dpr);
      canvas.height = Math.round(ch * dpr);
    }
    const suave = calmo ? 1 : 1 - Math.exp(-dt * 5);
    const foco = sel ? focoDe(sel) : CORPO_TODO;
    const balanco = calmo || mexeu ? 0 : Math.sin(agora / 2600) * 0.16;
    cam.giro += (giroAlvo + balanco - cam.giro) * suave;
    cam.inclina += (inclinaAlvo - cam.inclina) * suave;
    cam.altura += (foco.altura - cam.altura) * suave;
    cam.largura += (foco.largura - cam.largura) * suave;
    for (let i = 0; i < 3; i++) cam.alvo[i] += (foco.alvo[i] - cam.alvo[i]) * suave;
    for (const id of Object.keys(ORGAOS)) forca[id] += (quantoAparece(id) - forca[id]) * suave;

    perto += ((sel === 'coracao' ? 1 : 0) - perto) * suave;

    camera(cw, ch);
    preparar();
    const t = calmo ? 0 : agora / 1000;
    gl.uniform1f(u.uTempo, t);
    // tum-tá: dois impulsos curtos por batimento (cerca de 65 por minuto)
    const fase = (t % 0.92) / 0.92;
    const batida = calmo ? 1 : 1 + 0.055 * Math.exp(-(((fase - 0.12) / 0.05) ** 2)) + 0.03 * Math.exp(-(((fase - 0.34) / 0.05) ** 2));
    gl.enable(gl.BLEND);
    gl.blendFunc(gl.ONE, gl.ONE_MINUS_SRC_ALPHA);
    desenharPeca('base', { cor: VERMELHO });
    desenharPeca('m', { cor: [1, 1, 1], plano: 1 });
    // um lado só de cada tubo: apagado (translúcido) não mostra o avesso
    gl.enable(gl.CULL_FACE);
    gl.cullFace(gl.BACK);
    // os apagados depois, para não esconderem o escolhido
    const ordem = Object.keys(ORGAOS).filter((id) => forca[id] > 0.012).sort((a, b) => forca[b] - forca[a]);
    for (const id of ordem) {
      const o = ORGAOS[id];
      desenharPeca(id, {
        cor: o.cor, alfa: Math.min(1, forca[id] * 1.02), inflar: sobre === id ? 0.0016 : 0,
        escala: id === 'coracao' ? batida : 1, fluxo: calmo ? 0 : forca[id] * (o.fluxo ?? 0),
      });
      if (id === 'coracao') desenharPeca('coronarias', { cor: [0.98, 0.72, 0.74], escala: batida, alfa: forca[id] });
    }
    if (perto > 0.02) {
      desenharPeca('saidas', { cor: [0.86, 0.16, 0.26], alfa: perto });
      desenharPeca('chegadas', { cor: [0.38, 0.43, 0.56], alfa: perto });
    }
    // corpo de vidro por cima: costas e depois frente
    gl.depthMask(false);
    gl.cullFace(gl.FRONT);
    desenharPeca('corpo', { cor: [0.17, 0.176, 0.2], vidro: 1, alfa: 0.35 });
    gl.cullFace(gl.BACK);
    desenharPeca('corpo', { cor: [0.17, 0.176, 0.2], vidro: 1, alfa: 0.9 });
    gl.depthMask(true);
    aoProjetar(projetar, cw, ch);
  }

  /** Força de cada órgão na vista atual: 1 = cheio, 0,2 = apagado atrás do escolhido, 0 = fora. */
  function quantoAparece(id) {
    if (!vista.includes(id)) return fundo.includes(id) ? 0.14 : 0;
    // útero e próstata ocupam o mesmo lugar: aparece um de cada vez
    const outro = ORGAOS[id].alterna;
    if (outro && vista.includes(outro)) {
      const pedido = [sobre, sel].find((x) => x === id || x === outro) ?? (ORGAOS[id].primeiro ? id : outro);
      return pedido === id ? 1 : 0;
    }
    return !sel || sel === id || sobre === id ? 1 : 0.2;
  }

  function projetar([x, y, z]) {
    const w = vp[3] * x + vp[7] * y + vp[11] * z + vp[15];
    return [((vp[0] * x + vp[4] * y + vp[8] * z + vp[12]) / w * 0.5 + 0.5) * canvas.clientWidth, (0.5 - (vp[1] * x + vp[5] * y + vp[9] * z + vp[13]) / w * 0.5) * canvas.clientHeight];
  }

  // ── Toque: cada estrutura é pintada com uma cor-código numa imagem escondida ──
  const alvoToque = { fbo: gl.createFramebuffer(), cor: gl.createTexture(), prof: gl.createRenderbuffer(), w: 0, h: 0 };
  function oQueHa(px, py) {
    if (!vp) return null;
    const w = canvas.width, h = canvas.height;
    gl.bindFramebuffer(gl.FRAMEBUFFER, alvoToque.fbo);
    if (alvoToque.w !== w || alvoToque.h !== h) {
      gl.bindTexture(gl.TEXTURE_2D, alvoToque.cor);
      gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, w, h, 0, gl.RGBA, gl.UNSIGNED_BYTE, null);
      gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.NEAREST);
      gl.framebufferTexture2D(gl.FRAMEBUFFER, gl.COLOR_ATTACHMENT0, gl.TEXTURE_2D, alvoToque.cor, 0);
      gl.bindRenderbuffer(gl.RENDERBUFFER, alvoToque.prof);
      gl.renderbufferStorage(gl.RENDERBUFFER, gl.DEPTH_COMPONENT16, w, h);
      gl.framebufferRenderbuffer(gl.FRAMEBUFFER, gl.DEPTH_ATTACHMENT, gl.RENDERBUFFER, alvoToque.prof);
      [alvoToque.w, alvoToque.h] = [w, h];
    }
    preparar();
    gl.disable(gl.BLEND);
    // os finos ganham uma folga maior para o dedo acertar
    vista.forEach((id, i) => forca[id] > 0.1 && desenharPeca(id, { cor: [(i + 1) / 255, 0, 0], plano: 1, inflar: ORGAOS[id].fino ? 0.011 : 0.003 }));
    const px4 = new Uint8Array(4);
    gl.readPixels(Math.round((px / canvas.clientWidth) * w), Math.round((1 - py / canvas.clientHeight) * h), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return px4[3] ? vista[px4[0] - 1] ?? null : null;
  }

  let arrasto = null;
  const posicao = (e) => { const r = canvas.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top]; };
  canvas.addEventListener('pointerdown', (e) => {
    arrasto = { x: e.clientX, y: e.clientY, giro: giroAlvo, inclina: inclinaAlvo, moveu: false };
    canvas.setPointerCapture(e.pointerId);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (arrasto) {
      const dx = e.clientX - arrasto.x, dy = e.clientY - arrasto.y;
      if (!arrasto.moveu && Math.hypot(dx, dy) < 6) return;
      arrasto.moveu = mexeu = true;
      giroAlvo = arrasto.giro - dx * 0.009;
      if (e.pointerType === 'mouse') inclinaAlvo = limitar(arrasto.inclina + dy * 0.005, -0.25, 0.55);
      canvas.style.cursor = 'grabbing';
    } else if (e.pointerType === 'mouse') {
      sobre = oQueHa(...posicao(e));
      canvas.style.cursor = sobre ? 'pointer' : 'grab';
    }
  });
  canvas.addEventListener('pointerup', (e) => {
    const clique = arrasto && !arrasto.moveu;
    arrasto = null;
    canvas.style.cursor = 'grab';
    if (clique) {
      const achou = oQueHa(...posicao(e));
      if (achou) aoEscolher(achou);
    }
  });
  canvas.addEventListener('pointercancel', () => (arrasto = null));
  canvas.addEventListener('pointerleave', () => (sobre = null));
  canvas.addEventListener('webglcontextlost', () => { vivo = false; cancelAnimationFrame(quadro); });

  function parar() {
    if (!vivo) return;
    vivo = false;
    cancelAnimationFrame(quadro);
    gl.getExtension('WEBGL_lose_context')?.loseContext();
  }
  quadro = requestAnimationFrame(desenhar);
  return {
    /** Troca os órgãos à mostra (um sistema ou o corpo todo) e o escolhido. */
    mostrar(novaVista, novoFundo, nome) { [vista, fundo, sel, sobre] = [novaVista, novoFundo, nome, null]; },
    destacar(nome) { sobre = nome; },
    girar(rad) { mexeu = true; giroAlvo += rad; },
    centralizar() { mexeu = false; giroAlvo = 0.22; inclinaAlvo = 0.1; },
    parar,
  };
}
