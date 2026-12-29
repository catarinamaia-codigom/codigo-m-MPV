// Corpo humano estilizado em 3D (WebGL2 puro, sem biblioteca nem arquivo de
// modelo para baixar). O corpo, o coração e a base são fórmulas (campos de
// distância) transformadas em malha na hora; os vasos são tubos que seguem
// curvas. Cores do Código M: vidro grafite, vermelho para o que é arterial.
//
// Eixos: y para cima, o corpo olha para +z. O lado ESQUERDO do corpo é +x
// (fica à direita de quem olha), por isso o coração pende para +x.
//
// Uso: const c = criarCorpo(canvas, { aoEscolher, aoProjetar }); c.focar('coracao'); c.parar();
// Novo órgão: acrescente em montarPecas() e, se quiser, em FOCOS.

const VERMELHO = [0.784, 0.063, 0.18];
const VEIA = [0.27, 0.31, 0.42];
const CAPILAR = [0.89, 0.42, 0.5];

/** Para onde a câmera olha e quanto de altura mostra. ancora = ponto da etiqueta. */
export const FOCOS = {
  corpo: { alvo: [0, 0.84, 0], altura: 2.12 },
  coracao: { alvo: [0.008, 1.3, 0], altura: 0.46, ancora: [0.055, 1.27, 0.06] },
  arterias: { alvo: [0, 0.98, 0], altura: 1.62, ancora: [0.098, 0.66, 0.015] },
  veias: { alvo: [0, 0.98, 0], altura: 1.62, ancora: [-0.118, 0.6, 0] },
  capilares: { alvo: [-0.37, 0.83, 0.03], altura: 0.42, ancora: [-0.4, 0.78, 0.045] },
};

// ── Vetores e matrizes ────────────────────────
const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
const ponto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
const limitar = (x, a, b) => Math.max(a, Math.min(b, x));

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

// ── Formas (distância até a superfície; negativo = dentro) ──
const elipsoide = (x, y, z, c, r) => {
  const a = x - c[0], b = y - c[1], d = z - c[2];
  const k0 = Math.hypot(a / r[0], b / r[1], d / r[2]);
  const k1 = Math.hypot(a / (r[0] * r[0]), b / (r[1] * r[1]), d / (r[2] * r[2]));
  return k1 < 1e-9 ? -Math.min(...r) : (k0 * (k0 - 1)) / k1;
};
/** Cápsula que afina de ra para rb. */
const capsula = (x, y, z, a, b, ra, rb = ra) => {
  const bx = b[0] - a[0], by = b[1] - a[1], bz = b[2] - a[2];
  const px = x - a[0], py = y - a[1], pz = z - a[2];
  const h = limitar((px * bx + py * by + pz * bz) / (bx * bx + by * by + bz * bz), 0, 1);
  return Math.hypot(px - bx * h, py - by * h, pz - bz * h) - (ra + (rb - ra) * h);
};
/** União suave: funde duas formas como argila. */
const fundir = (a, b, k) => {
  const h = Math.max(k - Math.abs(a - b), 0) / k;
  return Math.min(a, b) - h * h * k * 0.25;
};

function formaCorpo(xs, y, z) {
  const x = Math.abs(xs); // simétrico
  let d = elipsoide(x, y, z, [0, 1.275, 0], [0.168, 0.2, 0.108]);
  d = fundir(d, elipsoide(x, y, z, [0, 1.07, 0.004], [0.132, 0.19, 0.092]), 0.08);
  d = fundir(d, elipsoide(x, y, z, [0, 0.925, 0], [0.158, 0.115, 0.104]), 0.08);
  d = fundir(d, capsula(x, y, z, [0, 1.405, -0.005], [0.165, 1.385, -0.005], 0.056, 0.054), 0.06);
  d = fundir(d, capsula(x, y, z, [0, 1.4, -0.005], [0, 1.56, 0.004], 0.052, 0.046), 0.05);
  d = fundir(d, elipsoide(x, y, z, [0, 1.665, 0.008], [0.088, 0.122, 0.104]), 0.03);
  let braco = capsula(x, y, z, [0.195, 1.375, -0.005], [0.292, 1.12, -0.005], 0.05, 0.038);
  braco = fundir(braco, capsula(x, y, z, [0.292, 1.12, -0.005], [0.365, 0.885, 0.03], 0.038, 0.024), 0.03);
  braco = fundir(braco, elipsoide(x, y, z, [0.39, 0.8, 0.043], [0.03, 0.078, 0.036]), 0.03);
  d = fundir(d, braco, 0.045);
  let perna = capsula(x, y, z, [0.086, 0.88, 0], [0.1, 0.49, 0.004], 0.084, 0.052);
  perna = fundir(perna, capsula(x, y, z, [0.1, 0.49, -0.004], [0.108, 0.1, -0.012], 0.053, 0.032), 0.04);
  perna = fundir(perna, capsula(x, y, z, [0.108, 0.038, -0.02], [0.12, 0.03, 0.115], 0.036, 0.03), 0.04);
  return fundir(d, perna, 0.035);
}

const CENTRO_CORACAO = [0.018, 1.272, 0.03];
function formaCoracao(x, y, z) {
  // ventrículos (ponta para baixo, para a esquerda do corpo e para a frente) + dois átrios
  let d = capsula(x, y, z, [0.004, 1.282, 0.022], [0.05, 1.226, 0.05], 0.047, 0.024);
  d = fundir(d, capsula(x, y, z, [-0.016, 1.27, 0.036], [0.034, 1.226, 0.056], 0.036, 0.021), 0.02);
  d = fundir(d, elipsoide(x, y, z, [-0.034, 1.3, 0.012], [0.025, 0.034, 0.027]), 0.02);
  return fundir(d, elipsoide(x, y, z, [0.034, 1.315, 0], [0.028, 0.021, 0.026]), 0.018);
}
/** Encosta um ponto na superfície do coração (para desenhar as coronárias). */
function naSuperficie([x, y, z, r]) {
  for (let i = 0; i < 8; i++) {
    const e = 0.001;
    const g = unit([formaCoracao(x + e, y, z) - formaCoracao(x - e, y, z), formaCoracao(x, y + e, z) - formaCoracao(x, y - e, z), formaCoracao(x, y, z + e) - formaCoracao(x, y, z - e)]);
    const d = formaCoracao(x, y, z);
    x -= g[0] * d; y -= g[1] * d; z -= g[2] * d;
  }
  return [x, y, z, r];
}

const TOPO_BASE = -0.008;
function formaBase(x, y, z) {
  const r = 0.034;
  const q = [Math.abs(x) - (0.27 - r), Math.abs(y - (TOPO_BASE - 0.05)) - (0.05 - r), Math.abs(z - 0.02) - (0.19 - r)];
  return Math.hypot(Math.max(q[0], 0), Math.max(q[1], 0), Math.max(q[2], 0)) + Math.min(Math.max(...q), 0) - r;
}

/** Superfície lisa de uma forma (surface nets): um vértice por célula cortada. */
function malhaDaForma(f, min, max, passo) {
  const nx = Math.ceil((max[0] - min[0]) / passo) + 1, ny = Math.ceil((max[1] - min[1]) / passo) + 1, nz = Math.ceil((max[2] - min[2]) / passo) + 1;
  const v = new Float32Array(nx * ny * nz);
  const id = (i, j, k) => i + nx * (j + ny * k);
  for (let k = 0; k < nz; k++) for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) v[id(i, j, k)] = f(min[0] + i * passo, min[1] + j * passo, min[2] + k * passo);
  const vert = new Int32Array(v.length).fill(-1);
  const dados = [];
  const e = passo * 0.4;
  for (let k = 0; k < nz - 1; k++) for (let j = 0; j < ny - 1; j++) for (let i = 0; i < nx - 1; i++) {
    let n = 0, sx = 0, sy = 0, sz = 0;
    for (let a = 0; a < 8; a++) for (let eixo = 0; eixo < 3; eixo++) {
      if (a & (1 << eixo)) continue;
      const b = a | (1 << eixo);
      const va = v[id(i + (a & 1), j + ((a >> 1) & 1), k + (a >> 2))], vb = v[id(i + (b & 1), j + ((b >> 1) & 1), k + (b >> 2))];
      if (va < 0 === vb < 0) continue;
      const t = va / (va - vb);
      sx += (a & 1) + (eixo === 0 ? t : 0); sy += ((a >> 1) & 1) + (eixo === 1 ? t : 0); sz += (a >> 2) + (eixo === 2 ? t : 0);
      n++;
    }
    if (!n) continue;
    const x = min[0] + (i + sx / n) * passo, y = min[1] + (j + sy / n) * passo, z = min[2] + (k + sz / n) * passo;
    const g = unit([f(x + e, y, z) - f(x - e, y, z), f(x, y + e, z) - f(x, y - e, z), f(x, y, z + e) - f(x, y, z - e)]);
    vert[id(i, j, k)] = dados.length / 7;
    dados.push(x, y, z, ...g, 0);
  }
  const ind = [];
  const face = (a, b, c, d, inverter) => (inverter ? ind.push(a, c, b, a, d, c) : ind.push(a, b, c, a, c, d));
  for (let k = 1; k < nz - 1; k++) for (let j = 1; j < ny - 1; j++) for (let i = 1; i < nx - 1; i++) {
    const dentro = v[id(i, j, k)] < 0;
    if (dentro !== v[id(i + 1, j, k)] < 0) face(vert[id(i, j - 1, k - 1)], vert[id(i, j, k - 1)], vert[id(i, j, k)], vert[id(i, j - 1, k)], !dentro);
    if (dentro !== v[id(i, j + 1, k)] < 0) face(vert[id(i - 1, j, k - 1)], vert[id(i - 1, j, k)], vert[id(i, j, k)], vert[id(i, j, k - 1)], !dentro);
    if (dentro !== v[id(i, j, k + 1)] < 0) face(vert[id(i - 1, j - 1, k)], vert[id(i, j - 1, k)], vert[id(i, j, k)], vert[id(i - 1, j, k)], !dentro);
  }
  return { dados, ind };
}

/** Tubo ao longo de pontos [x, y, z, raio], suavizado (Catmull-Rom). */
function tubo(pontos, saida, lados = 9) {
  const curva = [];
  for (let i = 0; i < pontos.length - 1; i++) {
    const p = [pontos[i - 1] ?? pontos[i], pontos[i], pontos[i + 1], pontos[i + 2] ?? pontos[i + 1]];
    for (let s = 0; s < 8; s++) {
      const t = s / 8;
      curva.push([0, 1, 2, 3].map((c) => 0.5 * (2 * p[1][c] + (p[2][c] - p[0][c]) * t + (2 * p[0][c] - 5 * p[1][c] + 4 * p[2][c] - p[3][c]) * t * t + (3 * p[1][c] - p[0][c] - 3 * p[2][c] + p[3][c]) * t ** 3)));
    }
  }
  curva.push(pontos.at(-1));
  let lado = null;
  let trajeto = 0;
  const inicio = saida.dados.length / 7;
  curva.forEach((c, i) => {
    const dir = unit(sub(curva[Math.min(i + 1, curva.length - 1)], curva[Math.max(i - 1, 0)]));
    lado ??= unit(cruz(dir, Math.abs(dir[2]) < 0.9 ? [0, 0, 1] : [0, 1, 0]));
    const proj = ponto(lado, dir);
    lado = unit([lado[0] - dir[0] * proj, lado[1] - dir[1] * proj, lado[2] - dir[2] * proj]);
    const outro = cruz(dir, lado);
    if (i) trajeto += Math.hypot(...sub(c, curva[i - 1]));
    for (let s = 0; s < lados; s++) {
      const a = (s / lados) * Math.PI * 2;
      const nrm = [0, 1, 2].map((k) => lado[k] * Math.cos(a) + outro[k] * Math.sin(a));
      saida.dados.push(c[0] + nrm[0] * c[3], c[1] + nrm[1] * c[3], c[2] + nrm[2] * c[3], ...nrm, trajeto);
      if (i < curva.length - 1) {
        const p = inicio + i * lados + s, q = inicio + i * lados + ((s + 1) % lados);
        saida.ind.push(p, q, p + lados, q, q + lados, p + lados);
      }
    }
  });
}
const espelhar = (pontos) => pontos.map(([x, ...r]) => [-x, ...r]);
/** Tubos: "meio" uma vez, "pares" nos dois lados do corpo. */
function rede(meio, pares, lados) {
  const s = { dados: [], ind: [] };
  meio.forEach((p) => tubo(p, s, lados));
  pares.forEach((p) => { tubo(p, s, lados); tubo(espelhar(p), s, lados); });
  return s;
}

function montarPecas() {
  // Artérias: do coração para fora. O arco da aorta vai para trás e para a esquerda do corpo (+x).
  const arterias = rede([
    [[0.004, 1.3, 0.02, 0.013], [-0.008, 1.352, 0.026, 0.013], [0.004, 1.394, 0.012, 0.0125], [0.026, 1.392, -0.018, 0.012], [0.03, 1.34, -0.045, 0.0115], [0.022, 1.2, -0.05, 0.0105], [0.014, 1.06, -0.042, 0.0095], [0.004, 0.975, -0.03, 0.009]],
  ], [
    [[0.004, 0.978, -0.03, 0.0075], [0.045, 0.92, -0.008, 0.007], [0.082, 0.83, 0.02, 0.0068], [0.096, 0.66, 0.014, 0.006], [0.099, 0.5, -0.016, 0.0055], [0.104, 0.3, -0.012, 0.0045], [0.11, 0.11, -0.002, 0.0038], [0.115, 0.045, 0.05, 0.003]],
    [[0.01, 1.392, 0.004, 0.0062], [0.026, 1.45, 0.012, 0.0055], [0.036, 1.54, 0.018, 0.005], [0.05, 1.63, 0.02, 0.004], [0.046, 1.71, 0.02, 0.003]],
    [[0.012, 1.392, 0.0, 0.0065], [0.09, 1.408, 0.0, 0.006], [0.19, 1.368, 0.0, 0.0056], [0.286, 1.12, 0.002, 0.0048], [0.352, 0.9, 0.034, 0.0036], [0.38, 0.83, 0.046, 0.003]],
    [[0.018, 1.1, -0.045, 0.0055], [0.05, 1.095, -0.042, 0.0045], [0.082, 1.105, -0.036, 0.0035]],
  ]);
  // Veias: de fora para o coração (o fluxo sobe). Cavas à direita do corpo (-x).
  const veias = rede([
    [[-0.026, 0.955, -0.03, 0.0095], [-0.026, 1.06, -0.036, 0.0105], [-0.032, 1.19, -0.022, 0.0115], [-0.032, 1.29, 0.008, 0.0125]],
    [[-0.034, 1.405, 0.004, 0.011], [-0.036, 1.355, 0.01, 0.0118], [-0.032, 1.31, 0.014, 0.0125]],
    [[0.05, 1.42, 0.012, 0.0065], [0.004, 1.418, 0.022, 0.0072], [-0.034, 1.4, 0.008, 0.0085]],
  ], [
    [[0.128, 0.05, 0.045, 0.003], [0.126, 0.12, 0.004, 0.004], [0.122, 0.3, -0.004, 0.0048], [0.12, 0.5, -0.004, 0.0058], [0.114, 0.68, 0.0, 0.0064], [0.098, 0.84, 0.008, 0.0072], [0.05, 0.915, -0.016, 0.0075], [0.0, 0.956, -0.032, 0.0082]],
    [[0.064, 1.71, 0.002, 0.003], [0.064, 1.63, 0.004, 0.0042], [0.05, 1.54, 0.008, 0.0052], [0.046, 1.46, 0.01, 0.006], [0.04, 1.42, 0.01, 0.0065]],
    [[0.394, 0.83, 0.03, 0.003], [0.368, 0.9, 0.018, 0.0038], [0.304, 1.12, -0.012, 0.005], [0.206, 1.36, -0.014, 0.0058], [0.1, 1.425, -0.002, 0.0062], [0.04, 1.422, 0.008, 0.0066]],
  ]);
  // Capilares: leques finos nas mãos, nos pés e na cabeça
  const finos = [];
  for (let i = 0; i < 6; i++) {
    const a = (i / 5 - 0.5) * 2;
    finos.push([[0.38, 0.838, 0.044, 0.0022], [0.387 + a * 0.012, 0.8, 0.045 + a * 0.012, 0.0019], [0.396 + a * 0.02, 0.742 + Math.abs(a) * 0.014, 0.046 + a * 0.018, 0.0014]]);
    finos.push([[0.112, 0.055, 0.04, 0.0021], [0.118 + a * 0.012, 0.036, 0.085, 0.0018], [0.121 + a * 0.022, 0.026, 0.128 - Math.abs(a) * 0.012, 0.0014]]);
    finos.push([[0.046, 1.7, 0.02, 0.0021], [0.045 + a * 0.012, 1.735, 0.012 + a * 0.03, 0.0018], [0.026, 1.768 - Math.abs(a) * 0.014, 0.008 + a * 0.052, 0.0013]]);
  }
  for (const y of [0.822, 0.79, 0.765]) finos.push([[0.368, y, 0.036, 0.0013], [0.39, y - 0.007, 0.055, 0.0015], [0.412, y - 0.002, 0.05, 0.0013]]);
  const capilares = rede([], finos, 6);
  // De perto, o coração ganha os grandes vasos e as coronárias
  const saidas = rede([
    [[0.004, 1.298, 0.022, 0.0145], [-0.008, 1.352, 0.026, 0.0146], [0.004, 1.394, 0.012, 0.014], [0.026, 1.392, -0.018, 0.0135], [0.03, 1.34, -0.045, 0.0128], [0.027, 1.28, -0.048, 0.0122]],
    [[-0.004, 1.392, 0.008, 0.0062], [-0.024, 1.415, 0.008, 0.0062], [-0.036, 1.44, 0.01, 0.006]],
    [[0.008, 1.394, 0.002, 0.0056], [0.014, 1.42, 0.004, 0.0056], [0.024, 1.446, 0.01, 0.0055]],
    [[0.022, 1.394, -0.012, 0.0062], [0.034, 1.412, -0.008, 0.0062], [0.06, 1.424, -0.002, 0.006]],
  ], [], 16);
  const chegadas = rede([
    [[-0.034, 1.4, 0.005, 0.0122], [-0.036, 1.355, 0.01, 0.0128], [-0.033, 1.305, 0.014, 0.0135]],
    [[-0.032, 1.2, -0.018, 0.0125], [-0.033, 1.25, -0.006, 0.013], [-0.032, 1.29, 0.008, 0.0135]],
    [[0.0, 1.29, 0.052, 0.0135], [0.012, 1.334, 0.044, 0.0135], [0.02, 1.358, 0.022, 0.013], [0.03, 1.364, 0.002, 0.0105], [0.062, 1.362, -0.014, 0.0075]],
    [[0.018, 1.356, 0.012, 0.0095], [-0.008, 1.356, -0.002, 0.0092], [-0.058, 1.356, -0.014, 0.0075]],
  ], [], 16);
  const coronarias = rede([
    [[0.012, 1.308, 0.06, 0.0027], [0.024, 1.285, 0.075, 0.0026], [0.036, 1.255, 0.08, 0.0023], [0.05, 1.225, 0.078, 0.0018], [0.058, 1.208, 0.064, 0.0012]],
    [[0.027, 1.275, 0.077, 0.0018], [0.046, 1.262, 0.07, 0.0015], [0.062, 1.24, 0.06, 0.0011]],
    [[0.034, 1.258, 0.08, 0.0015], [0.022, 1.244, 0.08, 0.0013], [0.014, 1.23, 0.075, 0.001]],
    [[-0.012, 1.308, 0.055, 0.0026], [-0.026, 1.288, 0.055, 0.0025], [-0.03, 1.262, 0.056, 0.0022], [-0.012, 1.24, 0.066, 0.0018], [0.012, 1.222, 0.066, 0.0012]],
    [[-0.022, 1.29, 0.06, 0.0016], [-0.006, 1.272, 0.075, 0.0014], [0.006, 1.258, 0.08, 0.001]],
    [[0.014, 1.31, 0.055, 0.0024], [0.044, 1.3, 0.04, 0.0022], [0.058, 1.275, 0.03, 0.0018], [0.066, 1.245, 0.035, 0.0012]],
  ].map((c) => c.map(naSuperficie)), [], 8);
  // "M" branco na frente da base, com as medidas do ícone do site
  const m = { dados: [], ind: [] };
  const quad = (pts) => {
    const i = m.dados.length / 7;
    pts.forEach(([x, y]) => m.dados.push((x - 32) * 0.0021, TOPO_BASE - 0.05 + (32 - y) * 0.0021, 0.2112, 0, 0, 1, 0));
    m.ind.push(i, i + 1, i + 2, i, i + 2, i + 3);
  };
  quad([[16, 18], [16, 46], [22, 46], [22, 18]]);
  quad([[42, 18], [42, 46], [48, 46], [48, 18]]);
  quad([[22, 18], [22, 29], [32, 43], [32, 33]]);
  quad([[42, 18], [32, 33], [32, 43], [42, 29]]);
  return {
    corpo: malhaDaForma(formaCorpo, [-0.46, -0.03, -0.15], [0.46, 1.82, 0.19], 0.0125),
    base: malhaDaForma(formaBase, [-0.31, -0.13, -0.2], [0.31, 0.02, 0.24], 0.012),
    m,
    coracao: malhaDaForma(formaCoracao, [-0.075, 1.185, -0.045], [0.095, 1.355, 0.1], 0.0035),
    arterias, veias, capilares, saidas, chegadas, coronarias,
  };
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

let pecasProntas = null; // as malhas são calculadas uma vez por visita
const ESCOLHIVEIS = ['coracao', 'arterias', 'veias', 'capilares'];
const FOV = (26 * Math.PI) / 180;

/** Liga o corpo a um <canvas>. Devolve null se o aparelho não tiver WebGL2. */
export function criarCorpo(canvas, { aoEscolher = () => {}, aoProjetar = () => {}, selecionado = null } = {}) {
  const gl = canvas.getContext('webgl2', { alpha: true, antialias: true, premultipliedAlpha: true });
  if (!gl) return null;
  const prog = programa(gl);
  const u = {};
  for (let i = 0; i < gl.getProgramParameter(prog, gl.ACTIVE_UNIFORMS); i++) {
    const nome = gl.getActiveUniform(prog, i).name;
    u[nome] = gl.getUniformLocation(prog, nome);
  }
  pecasProntas ??= montarPecas();
  const pecas = {};
  for (const [nome, { dados, ind }] of Object.entries(pecasProntas)) {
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
    pecas[nome] = { vao, total: ind.length, forca: 1 };
  }

  const calmo = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const cam = { giro: 0.22, inclina: 0.1, alvo: [...FOCOS.corpo.alvo], altura: FOCOS.corpo.altura };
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
    const larguraMinima = sel === 'coracao' || sel === 'capilares' ? 0.34 : 0.98;
    const mostrar = Math.max(cam.altura, larguraMinima / aspecto);
    const dist = mostrar / 2 / Math.tan(FOV / 2);
    const ci = Math.cos(cam.inclina);
    olho = [cam.alvo[0] + Math.sin(cam.giro) * ci * dist, cam.alvo[1] + Math.sin(cam.inclina) * dist, cam.alvo[2] + Math.cos(cam.giro) * ci * dist];
    vp = multiplicar(perspectiva(FOV, aspecto, 0.05, 20), olhar(olho, cam.alvo));
  }

  function desenharPeca(nome, { cor, alfa = 1, vidro = 0, fluxo = 0, inflar = 0, escala = 1, plano = 0 }) {
    const p = pecas[nome];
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
    const foco = FOCOS[sel] ?? FOCOS.corpo;
    const balanco = calmo || mexeu ? 0 : Math.sin(agora / 2600) * 0.16;
    cam.giro += (giroAlvo + balanco - cam.giro) * suave;
    cam.inclina += (inclinaAlvo - cam.inclina) * suave;
    cam.altura += (foco.altura - cam.altura) * suave;
    for (let i = 0; i < 3; i++) cam.alvo[i] += (foco.alvo[i] - cam.alvo[i]) * suave;
    for (const nome of ESCOLHIVEIS) {
      const quer = !sel || sel === nome || sobre === nome ? 1 : 0.2;
      pecas[nome].forca += (quer - pecas[nome].forca) * suave;
    }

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
    const ordem = [...ESCOLHIVEIS].sort((a, b) => pecas[b].forca - pecas[a].forca);
    const cores = { coracao: VERMELHO, arterias: VERMELHO, veias: VEIA, capilares: CAPILAR };
    for (const nome of ordem) {
      const f = pecas[nome].forca;
      desenharPeca(nome, {
        cor: cores[nome], alfa: f, inflar: sobre === nome ? 0.0016 : 0,
        escala: nome === 'coracao' ? batida : 1, fluxo: nome === 'coracao' || calmo ? 0 : f * (nome === 'capilares' ? 0.5 : 1),
      });
    }
    if (perto > 0.02) {
      desenharPeca('saidas', { cor: [0.86, 0.16, 0.26], alfa: perto });
      desenharPeca('chegadas', { cor: [0.38, 0.43, 0.56], alfa: perto });
    }
    desenharPeca('coronarias', { cor: [0.98, 0.72, 0.74], escala: batida });
    // corpo de vidro por cima: costas e depois frente
    gl.depthMask(false);
    gl.cullFace(gl.FRONT);
    desenharPeca('corpo', { cor: [0.17, 0.176, 0.2], vidro: 1, alfa: 0.35 });
    gl.cullFace(gl.BACK);
    desenharPeca('corpo', { cor: [0.17, 0.176, 0.2], vidro: 1, alfa: 0.9 });
    gl.depthMask(true);
    aoProjetar(projetar, cw, ch);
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
    ESCOLHIVEIS.forEach((nome, i) => desenharPeca(nome, { cor: [(i + 1) / 10, 0, 0], plano: 1, inflar: nome === 'coracao' ? 0.008 : 0.011 }));
    const px4 = new Uint8Array(4);
    gl.readPixels(Math.round((px / canvas.clientWidth) * w), Math.round((1 - py / canvas.clientHeight) * h), 1, 1, gl.RGBA, gl.UNSIGNED_BYTE, px4);
    gl.bindFramebuffer(gl.FRAMEBUFFER, null);
    return px4[3] ? ESCOLHIVEIS[Math.round(px4[0] / 25.5) - 1] ?? null : null;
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
    focar(nome) { sel = nome; sobre = null; },
    destacar(nome) { sobre = nome; },
    girar(rad) { mexeu = true; giroAlvo += rad; },
    centralizar() { mexeu = false; giroAlvo = 0.22; inclinaAlvo = 0.1; },
    parar,
  };
}
