// Peças do corpo em 3D: cada órgão é uma fórmula (campo de distância) ou um
// conjunto de tubos, transformados em malha só quando aparecem pela primeira vez.
//
// Eixos: y para cima, o corpo olha para +z. O lado ESQUERDO do corpo é +x.
// Medidas em "metros" de um corpo de 1,79 m.

// ── Vetores e matrizes ────────────────────────
export const sub = (a, b) => [a[0] - b[0], a[1] - b[1], a[2] - b[2]];
export const cruz = (a, b) => [a[1] * b[2] - a[2] * b[1], a[2] * b[0] - a[0] * b[2], a[0] * b[1] - a[1] * b[0]];
export const ponto = (a, b) => a[0] * b[0] + a[1] * b[1] + a[2] * b[2];
export const unit = (a) => { const l = Math.hypot(...a) || 1; return [a[0] / l, a[1] / l, a[2] / l]; };
export const limitar = (x, a, b) => Math.max(a, Math.min(b, x));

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

export const CENTRO_CORACAO = [0.018, 1.272, 0.03];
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


// ── Atalhos para os órgãos ─────────────────────
const juntar = (k, ...ds) => ds.reduce((a, b) => fundir(a, b, k));
/** Malha de um lado (+x) e o espelho dela. */
function dosDoisLados(f, min, max, passo) {
  const { dados, ind } = malhaDaForma(f, min, max, passo);
  const n = dados.length / 7;
  const d = dados.slice();
  for (let i = 0; i < dados.length; i += 7) d.push(-dados[i], dados[i + 1], dados[i + 2], -dados[i + 3], dados[i + 4], dados[i + 5], dados[i + 6]);
  const t = ind.slice();
  for (let i = 0; i < ind.length; i += 3) t.push(ind[i] + n, ind[i + 2] + n, ind[i + 1] + n);
  return { dados: d, ind: t };
}
function somar(...malhas) {
  const s = { dados: [], ind: [] };
  for (const m of malhas) {
    const n = s.dados.length / 7;
    for (const x of m.dados) s.dados.push(x);
    for (const i of m.ind) s.ind.push(i + n);
  }
  return s;
}

const PECAS = {
  corpo: () => malhaDaForma(formaCorpo, [-0.46, -0.03, -0.15], [0.46, 1.82, 0.19], 0.0125),
  base: () => malhaDaForma(formaBase, [-0.31, -0.13, -0.2], [0.31, 0.02, 0.24], 0.012),
  // "M" branco na frente da base, com as medidas do ícone do site
  m() {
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
    return m;
  },

  // ── Cardiovascular ──
  coracao: () => malhaDaForma(formaCoracao, [-0.075, 1.185, -0.045], [0.095, 1.355, 0.1], 0.0035),
  // Do coração para fora; o arco da aorta vai para trás e para a esquerda (+x)
  arterias() {
    return rede([
      [[0.004, 1.3, 0.02, 0.013], [-0.008, 1.352, 0.026, 0.013], [0.004, 1.394, 0.012, 0.0125], [0.026, 1.392, -0.018, 0.012], [0.03, 1.34, -0.045, 0.0115], [0.022, 1.2, -0.05, 0.0105], [0.014, 1.06, -0.042, 0.0095], [0.004, 0.975, -0.03, 0.009]],
    ], [
      [[0.004, 0.978, -0.03, 0.0075], [0.045, 0.92, -0.008, 0.007], [0.082, 0.83, 0.02, 0.0068], [0.096, 0.66, 0.014, 0.006], [0.099, 0.5, -0.016, 0.0055], [0.104, 0.3, -0.012, 0.0045], [0.11, 0.11, -0.002, 0.0038], [0.115, 0.045, 0.05, 0.003]],
      [[0.01, 1.392, 0.004, 0.0062], [0.026, 1.45, 0.012, 0.0055], [0.036, 1.54, 0.018, 0.005], [0.05, 1.63, 0.02, 0.004], [0.046, 1.71, 0.02, 0.003]],
      [[0.012, 1.392, 0.0, 0.0065], [0.09, 1.408, 0.0, 0.006], [0.19, 1.368, 0.0, 0.0056], [0.286, 1.12, 0.002, 0.0048], [0.352, 0.9, 0.034, 0.0036], [0.38, 0.83, 0.046, 0.003]],
      [[0.018, 1.1, -0.045, 0.0055], [0.05, 1.095, -0.042, 0.0045], [0.082, 1.105, -0.036, 0.0035]],
    ]);
  },
  // De fora para o coração (o fluxo sobe); cavas à direita (-x)
  veias() {
    return rede([
      [[-0.026, 0.955, -0.03, 0.0095], [-0.026, 1.06, -0.036, 0.0105], [-0.032, 1.19, -0.022, 0.0115], [-0.032, 1.29, 0.008, 0.0125]],
      [[-0.034, 1.405, 0.004, 0.011], [-0.036, 1.355, 0.01, 0.0118], [-0.032, 1.31, 0.014, 0.0125]],
      [[0.05, 1.42, 0.012, 0.0065], [0.004, 1.418, 0.022, 0.0072], [-0.034, 1.4, 0.008, 0.0085]],
    ], [
      [[0.128, 0.05, 0.045, 0.003], [0.126, 0.12, 0.004, 0.004], [0.122, 0.3, -0.004, 0.0048], [0.12, 0.5, -0.004, 0.0058], [0.114, 0.68, 0.0, 0.0064], [0.098, 0.84, 0.008, 0.0072], [0.05, 0.915, -0.016, 0.0075], [0.0, 0.956, -0.032, 0.0082]],
      [[0.064, 1.71, 0.002, 0.003], [0.064, 1.63, 0.004, 0.0042], [0.05, 1.54, 0.008, 0.0052], [0.046, 1.46, 0.01, 0.006], [0.04, 1.42, 0.01, 0.0065]],
      [[0.394, 0.83, 0.03, 0.003], [0.368, 0.9, 0.018, 0.0038], [0.304, 1.12, -0.012, 0.005], [0.206, 1.36, -0.014, 0.0058], [0.1, 1.425, -0.002, 0.0062], [0.04, 1.422, 0.008, 0.0066]],
    ]);
  },
  // Leques finos nas mãos, nos pés e na cabeça
  capilares() {
    const finos = [];
    for (let i = 0; i < 6; i++) {
      const a = (i / 5 - 0.5) * 2;
      finos.push([[0.38, 0.838, 0.044, 0.0022], [0.387 + a * 0.012, 0.8, 0.045 + a * 0.012, 0.0019], [0.396 + a * 0.02, 0.742 + Math.abs(a) * 0.014, 0.046 + a * 0.018, 0.0014]]);
      finos.push([[0.112, 0.055, 0.04, 0.0021], [0.118 + a * 0.012, 0.036, 0.085, 0.0018], [0.121 + a * 0.022, 0.026, 0.128 - Math.abs(a) * 0.012, 0.0014]]);
      finos.push([[0.046, 1.7, 0.02, 0.0021], [0.045 + a * 0.012, 1.735, 0.012 + a * 0.03, 0.0018], [0.026, 1.768 - Math.abs(a) * 0.014, 0.008 + a * 0.052, 0.0013]]);
    }
    for (const y of [0.822, 0.79, 0.765]) finos.push([[0.368, y, 0.036, 0.0013], [0.39, y - 0.007, 0.055, 0.0015], [0.412, y - 0.002, 0.05, 0.0013]]);
    return rede([], finos, 6);
  },
  // De perto, o coração ganha os grandes vasos e as coronárias
  saidas() {
    return rede([
      [[0.004, 1.298, 0.022, 0.0145], [-0.008, 1.352, 0.026, 0.0146], [0.004, 1.394, 0.012, 0.014], [0.026, 1.392, -0.018, 0.0135], [0.03, 1.34, -0.045, 0.0128], [0.027, 1.28, -0.048, 0.0122]],
      [[-0.004, 1.392, 0.008, 0.0062], [-0.024, 1.415, 0.008, 0.0062], [-0.036, 1.44, 0.01, 0.006]],
      [[0.008, 1.394, 0.002, 0.0056], [0.014, 1.42, 0.004, 0.0056], [0.024, 1.446, 0.01, 0.0055]],
      [[0.022, 1.394, -0.012, 0.0062], [0.034, 1.412, -0.008, 0.0062], [0.06, 1.424, -0.002, 0.006]],
    ], [], 16);
  },
  chegadas() {
    return rede([
      [[-0.034, 1.4, 0.005, 0.0122], [-0.036, 1.355, 0.01, 0.0128], [-0.033, 1.305, 0.014, 0.0135]],
      [[-0.032, 1.2, -0.018, 0.0125], [-0.033, 1.25, -0.006, 0.013], [-0.032, 1.29, 0.008, 0.0135]],
      [[0.0, 1.29, 0.052, 0.0135], [0.012, 1.334, 0.044, 0.0135], [0.02, 1.358, 0.022, 0.013], [0.03, 1.364, 0.002, 0.0105], [0.062, 1.362, -0.014, 0.0075]],
      [[0.018, 1.356, 0.012, 0.0095], [-0.008, 1.356, -0.002, 0.0092], [-0.058, 1.356, -0.014, 0.0075]],
    ], [], 16);
  },
  coronarias() {
    return rede([
      [[0.012, 1.308, 0.06, 0.0027], [0.024, 1.285, 0.075, 0.0026], [0.036, 1.255, 0.08, 0.0023], [0.05, 1.225, 0.078, 0.0018], [0.058, 1.208, 0.064, 0.0012]],
      [[0.027, 1.275, 0.077, 0.0018], [0.046, 1.262, 0.07, 0.0015], [0.062, 1.24, 0.06, 0.0011]],
      [[0.034, 1.258, 0.08, 0.0015], [0.022, 1.244, 0.08, 0.0013], [0.014, 1.23, 0.075, 0.001]],
      [[-0.012, 1.308, 0.055, 0.0026], [-0.026, 1.288, 0.055, 0.0025], [-0.03, 1.262, 0.056, 0.0022], [-0.012, 1.24, 0.066, 0.0018], [0.012, 1.222, 0.066, 0.0012]],
      [[-0.022, 1.29, 0.06, 0.0016], [-0.006, 1.272, 0.075, 0.0014], [0.006, 1.258, 0.08, 0.001]],
      [[0.014, 1.31, 0.055, 0.0024], [0.044, 1.3, 0.04, 0.0022], [0.058, 1.275, 0.03, 0.0018], [0.066, 1.245, 0.035, 0.0012]],
    ].map((c) => c.map(naSuperficie)), [], 8);
  },

  // ── Nervoso ──
  cerebro: () => malhaDaForma((xs, y, z) => {
    const x = Math.abs(xs);
    // giros: sulcos estreitos (|sen| perto de zero) em linhas tortuosas
    const a = 105 * z + 5 * Math.sin(75 * y) + 3 * Math.sin(95 * x + 50 * z);
    const b = 120 * y + 4 * Math.sin(62 * z + 45 * x);
    const dobras = 0.0052 * (1 - Math.min(Math.abs(Math.sin(a * 0.75 + b * 0.35)), Math.abs(Math.cos(b * 0.6 - a * 0.3)) * 1.25)) ** 3;
    const hemisferio = elipsoide(x, y, z, [0.031, 1.703, 0.004], [0.034, 0.047, 0.078]) + dobras;
    const cerebelo = elipsoide(x, y, z, [0.012, 1.657, -0.046], [0.036, 0.021, 0.028]) + 0.0012 * Math.sin(420 * y);
    return Math.min(hemisferio, cerebelo, capsula(x, y, z, [0, 1.66, -0.022], [0, 1.6, -0.028], 0.013, 0.01));
  }, [-0.08, 1.59, -0.095], [0.08, 1.765, 0.095], 0.0029),
  medula: () => rede([
    [[0, 1.61, -0.028, 0.0095], [0, 1.5, -0.03, 0.008], [0, 1.36, -0.055, 0.0078], [0, 1.2, -0.068, 0.0078], [0, 1.06, -0.058, 0.0065], [0, 0.96, -0.052, 0.004]],
  ], [
    [[0, 1.47, -0.034, 0.0042], [0.09, 1.415, -0.016, 0.0038], [0.198, 1.36, -0.006, 0.0034], [0.292, 1.12, -0.004, 0.0028], [0.36, 0.89, 0.03, 0.0022], [0.394, 0.77, 0.045, 0.0014]],
    [[0, 1.06, -0.058, 0.004], [0.05, 0.96, -0.045, 0.0045], [0.09, 0.85, -0.022, 0.0044], [0.1, 0.5, -0.016, 0.0036], [0.108, 0.12, -0.016, 0.0024], [0.118, 0.035, 0.06, 0.0014]],
    ...[1.34, 1.29, 1.24, 1.19, 1.14].map((y) => [[0, y, -0.062, 0.0022], [0.07, y - 0.012, -0.058, 0.0019], [0.122, y - 0.03, -0.004, 0.0014]]),
  ], 8),

  // ── Respiratório ──
  pulmoes: () => malhaDaForma((x, y, z) => {
    const direito = juntar(0.03, elipsoide(x, y, z, [-0.084, 1.268, -0.01], [0.049, 0.085, 0.064]), elipsoide(x, y, z, [-0.07, 1.345, -0.014], [0.036, 0.062, 0.046]));
    const esquerdo = juntar(0.03, elipsoide(x, y, z, [0.09, 1.268, -0.014], [0.044, 0.085, 0.062]), elipsoide(x, y, z, [0.074, 1.345, -0.016], [0.034, 0.062, 0.045]));
    // a base acompanha o diafragma e o lado esquerdo dá lugar ao coração
    const d = Math.max(Math.min(direito, esquerdo), -elipsoide(x, y, z, [0, 1.13, 0], [0.2, 0.082, 0.12]), 0.009 - formaCoracao(x, y, z));
    return d;
  }, [-0.145, 1.17, -0.085], [0.145, 1.415, 0.065], 0.0055),
  traqueia: () => {
    const aneis = [];
    for (let i = 0; i <= 14; i++) aneis.push([0, 1.52 - i * 0.0095, 0.018 - i * 0.0022, i % 2 ? 0.0098 : 0.0122]);
    return rede([aneis], [
      [[0, 1.39, -0.013, 0.0095], [0.024, 1.362, -0.018, 0.0085], [0.052, 1.33, -0.018, 0.0062], [0.082, 1.29, -0.016, 0.0036]],
      [[0.046, 1.337, -0.018, 0.0048], [0.07, 1.35, -0.014, 0.0036], [0.082, 1.375, -0.014, 0.0022]],
      [[0.058, 1.32, -0.018, 0.0042], [0.07, 1.28, -0.004, 0.0032], [0.074, 1.24, 0.004, 0.002]],
      [[0.07, 1.308, -0.017, 0.0036], [0.098, 1.3, -0.024, 0.0028], [0.116, 1.275, -0.024, 0.0018]],
    ], 14);
  },

  // ── Digestório ──
  figado: () => malhaDaForma((x, y, z) => {
    const d = juntar(0.035, elipsoide(x, y, z, [-0.06, 1.142, 0.012], [0.062, 0.05, 0.058]), elipsoide(x, y, z, [-0.004, 1.163, 0.034], [0.058, 0.026, 0.036]));
    return Math.max(d, 0.5 * (-(y - 1.112) - 0.35 * (x + 0.06)) - 0.002);
  }, [-0.135, 1.075, -0.06], [0.07, 1.205, 0.085], 0.005),
  estomago: () => malhaDaForma((x, y, z) => juntar(0.022,
    capsula(x, y, z, [0.054, 1.168, -0.004], [0.066, 1.12, 0.008], 0.028, 0.027),
    capsula(x, y, z, [0.064, 1.112, 0.012], [0.026, 1.083, 0.026], 0.024, 0.016),
    capsula(x, y, z, [0.026, 1.083, 0.026], [-0.012, 1.088, 0.018], 0.015, 0.009),
    capsula(x, y, z, [0.03, 1.178, -0.012], [0.012, 1.23, -0.028], 0.0095, 0.008)), [-0.035, 1.05, -0.05], [0.105, 1.245, 0.055], 0.0045),
  pancreas: () => malhaDaForma((x, y, z) => juntar(0.014,
    elipsoide(x, y, z, [-0.034, 1.076, -0.004], [0.019, 0.02, 0.013]),
    capsula(x, y, z, [-0.026, 1.082, -0.006], [0.082, 1.112, -0.034], 0.012, 0.007)) + 0.0011 * Math.sin(330 * x) * Math.sin(330 * y), [-0.065, 1.045, -0.055], [0.1, 1.135, 0.025], 0.0038),
  intestinos: () => {
    const grosso = [];
    [[-0.072, 0.93, 0.03], [-0.082, 0.965, 0.03], [-0.084, 1.0, 0.028], [-0.08, 1.036, 0.032], [-0.045, 1.047, 0.052], [0, 1.036, 0.062], [0.045, 1.047, 0.052], [0.08, 1.04, 0.03], [0.086, 1.0, 0.024], [0.084, 0.965, 0.024], [0.07, 0.925, 0.026], [0.036, 0.908, 0.02], [0.012, 0.9, 0.004], [0, 0.868, -0.008]]
      .forEach((p, i, l) => { // gominhos (haustros)
        grosso.push([...p, 0.0165]);
        if (l[i + 1]) grosso.push([...p.map((v, k) => (v + l[i + 1][k]) / 2), 0.0125]);
      });
    const fino = [[-0.05, 1.022, 0.034, 0.0098]];
    for (let i = 0; i < 6; i++) {
      const y = 1.016 - i * 0.0185, s = i % 2 ? 1 : -1, w = 0.052 - (i === 5 ? 0.016 : 0);
      fino.push([-s * w * 0.4, y + 0.003, 0.055, 0.0098], [s * w * 0.4, y - 0.003, 0.054, 0.0098], [s * w, y - 0.009, 0.04, 0.0098]);
    }
    return rede([grosso, fino], [], 14);
  },

  // ── Urinário ──
  rins: () => dosDoisLados((x, y, z) => Math.max(elipsoide(x, y, z, [0.064, 1.082, -0.052], [0.024, 0.04, 0.02]), 0.016 - Math.hypot(x - 0.032, y - 1.082, z + 0.046)), [0.03, 1.035, -0.08], [0.095, 1.13, -0.025], 0.004),
  bexiga: () => somar(
    malhaDaForma((x, y, z) => juntar(0.02, elipsoide(x, y, z, [0, 0.888, 0.04], [0.033, 0.026, 0.027]), capsula(x, y, z, [0, 0.868, 0.034], [0, 0.835, 0.03], 0.009, 0.005)), [-0.045, 0.82, 0], [0.045, 0.925, 0.08], 0.0045),
    rede([], [[[0.044, 1.076, -0.048, 0.004], [0.04, 1.03, -0.036, 0.0034], [0.042, 0.95, -0.014, 0.0032], [0.022, 0.89, 0.028, 0.003]]], 8)),

  // ── Endócrino ──
  tireoide: () => dosDoisLados((x, y, z) => juntar(0.01, elipsoide(x, y, z, [0.017, 1.478, 0.028], [0.0105, 0.022, 0.0105]), capsula(x, y, z, [-0.006, 1.468, 0.035], [0.012, 1.468, 0.034], 0.006)), [-0.004, 1.445, 0.01], [0.036, 1.508, 0.05], 0.0026),
  suprarrenais: () => dosDoisLados((x, y, z) => juntar(0.012, elipsoide(x, y, z, [0.062, 1.13, -0.052], [0.018, 0.0075, 0.01]), elipsoide(x, y, z, [0.058, 1.138, -0.052], [0.008, 0.01, 0.008])), [0.036, 1.112, -0.07], [0.09, 1.156, -0.034], 0.0028),

  // ── Linfático ──
  baco: () => malhaDaForma((x, y, z) => elipsoide(x, y, z, [0.103, 1.142, -0.036], [0.017, 0.033, 0.026]), [0.075, 1.1, -0.07], [0.13, 1.185, 0], 0.004),
  timo: () => dosDoisLados((x, y, z) => juntar(0.01, elipsoide(x, y, z, [0.011, 1.375, 0.05], [0.012, 0.03, 0.008]), elipsoide(x, y, z, [0.016, 1.352, 0.052], [0.013, 0.016, 0.009])), [-0.004, 1.325, 0.03], [0.04, 1.415, 0.07], 0.003),
  linfonodos: () => {
    const nos = [[0.045, 1.53, 0.012], [0.047, 1.49, 0.016], [0.052, 1.45, 0.018], [0.148, 1.345, 0.01], [0.158, 1.32, 0.004], [0.14, 1.312, 0.016], [0.072, 0.9, 0.05], [0.086, 0.884, 0.045], [0.078, 0.866, 0.052], [0.018, 1.0, -0.02], [0.018, 1.06, -0.03], [0.1, 0.49, -0.036]];
    return somar(
      dosDoisLados((x, y, z) => Math.min(...nos.map((c) => elipsoide(x, y, z, c, [0.0075, 0.0098, 0.0075]))), [0, 0.47, -0.05], [0.175, 1.55, 0.066], 0.0055),
      rede([[[0.012, 0.98, -0.034, 0.0032], [0.008, 1.2, -0.05, 0.0032], [0.022, 1.36, -0.03, 0.0032], [0.034, 1.41, 0.004, 0.003]]], [
        [[0.115, 0.06, 0.03, 0.0014], [0.112, 0.3, -0.02, 0.0018], [0.1, 0.49, -0.034, 0.0022], [0.092, 0.7, 0.026, 0.0024], [0.078, 0.88, 0.046, 0.0026], [0.018, 1.0, -0.02, 0.0028]],
        [[0.38, 0.84, 0.04, 0.0014], [0.296, 1.12, 0.008, 0.0019], [0.215, 1.3, 0.008, 0.0022], [0.15, 1.33, 0.008, 0.0024], [0.05, 1.42, 0.014, 0.0026], [0.046, 1.53, 0.012, 0.002]],
      ], 8));
  },

  // ── Esquelético ──
  cranio: () => malhaDaForma((xs, y, z) => {
    const x = Math.abs(xs);
    let d = juntar(0.03, elipsoide(x, y, z, [0, 1.7, -0.006], [0.064, 0.07, 0.084]), elipsoide(x, y, z, [0, 1.642, 0.042], [0.042, 0.04, 0.036]));
    d = juntar(0.02, d, capsula(x, y, z, [0.043, 1.632, 0.016], [0.012, 1.594, 0.062], 0.0095, 0.0125));
    d = Math.max(d, 0.0165 - Math.hypot(x - 0.024, (y - 1.668) * 1.05, z - 0.078), 0.009 - Math.hypot(x * 1.4, (y - 1.64) * 0.75, z - 0.082));
    return Math.max(d, 0.0035 - Math.max(Math.abs(y - 1.608), Math.abs(x) - 0.016, 0.05 - z));
  }, [-0.075, 1.565, -0.1], [0.075, 1.78, 0.095], 0.0036),
  coluna: () => {
    const eixo = (t) => [0, 1.585 - t * 0.625, -0.03 - 0.036 * Math.sin(Math.min(1, t * 1.25) * Math.PI) - 0.022 * t];
    const vertebras = [];
    for (let i = 0; i <= 48; i++) vertebras.push([...eixo(i / 48), (i % 2 ? 0.0095 : 0.0135) + 0.004 * (i / 48)]);
    const costelas = [];
    for (let i = 0; i < 10; i++) {
      const y = 1.418 - i * 0.026, larg = 0.146 * Math.sqrt(Math.max(0.1, 1 - ((y - 0.02 - 1.262) / 0.19) ** 2));
      const frente = i < 7 ? [0.014, y - 0.05 - i * 0.004, 0.082] : [0.03 + (i - 6) * 0.018, y - 0.045, 0.08 - (i - 6) * 0.008];
      costelas.push([[0.01, y, eixo((1.585 - y) / 0.625)[2], 0.0052], [larg * 0.72, y + 0.002, -0.066, 0.0052], [larg, y - 0.022, -0.006, 0.005], [larg * 0.7, y - 0.044, 0.062, 0.0048], [...frente, 0.0044]]);
    }
    return somar(rede([vertebras], costelas, 9), malhaDaForma((x, y, z) => capsula(x, y, z * 1.6, [0, 1.385, 0.12], [0, 1.255, 0.138], 0.015, 0.0125), [-0.025, 1.225, 0.055], [0.025, 1.415, 0.105], 0.005));
  },
  ossos: () => {
    const longo = (a, b, r) => [0, 0.06, 0.16, 0.5, 0.84, 0.94, 1].map((t, i) => [...a.map((v, k) => v + (b[k] - v) * t), r * [1.5, 1.75, 1.1, 0.9, 1.1, 1.75, 1.45][i]]);
    const raios = [];
    for (let i = 0; i < 5; i++) {
      const a = (i - 2) / 2;
      raios.push([[0.372 + a * 0.006, 0.858, 0.036 + a * 0.008, 0.0042], [0.386 + a * 0.01, 0.812, 0.044 + a * 0.016, 0.0036], [0.4 + a * 0.012, 0.74 + Math.abs(a) * 0.012, 0.046 + a * 0.02, 0.003]]);
      raios.push([[0.11 + a * 0.008, 0.045, 0.02, 0.006], [0.117 + a * 0.015, 0.034, 0.075, 0.0046], [0.121 + a * 0.02, 0.024, 0.13 - Math.abs(a) * 0.01, 0.0036]]);
    }
    return somar(rede([], [
      [[0.012, 1.402, 0.05, 0.0072], [0.07, 1.418, 0.042, 0.0058], [0.13, 1.414, 0.006, 0.0062], [0.176, 1.4, -0.012, 0.0072]], // clavícula
      longo([0.196, 1.375, -0.006], [0.29, 1.13, -0.006], 0.0088), // úmero
      longo([0.286, 1.112, -0.012], [0.352, 0.888, 0.022], 0.0054), longo([0.302, 1.11, 0.002], [0.37, 0.885, 0.04], 0.0052), // ulna e rádio
      longo([0.094, 0.895, 0], [0.099, 0.505, 0.002], 0.0125), // fêmur
      longo([0.098, 0.475, 0], [0.104, 0.095, -0.012], 0.0105), longo([0.124, 0.46, -0.014], [0.124, 0.09, -0.018], 0.0045), // tíbia e fíbula
      [[0.106, 0.075, -0.012, 0.014], [0.108, 0.034, -0.036, 0.014], [0.108, 0.028, -0.048, 0.01]], // calcâneo
      ...raios,
    ], 10), dosDoisLados((x, y, z) => { // escápula e pelve
      const asa = Math.max(elipsoide(x, y, z, [0.078, 0.958, -0.012], [0.056, 0.056, 0.052]), -elipsoide(x, y, z, [0.05, 0.972, 0.02], [0.056, 0.06, 0.058]));
      const pubis = Math.min(capsula(x, y, z, [0.082, 0.9, 0.008], [0.006, 0.872, 0.052], 0.0125, 0.0095), capsula(x, y, z, [0.08, 0.895, -0.006], [0.048, 0.835, 0.004], 0.0125, 0.01), capsula(x, y, z, [0.048, 0.835, 0.004], [0.008, 0.862, 0.046], 0.008));
      const escapula = elipsoide(x, y - 0.25 * (x - 0.1), z, [0.108, 1.335, -0.07], [0.036, 0.056, 0.0075]);
      return Math.min(juntar(0.014, asa, pubis), escapula, capsula(x, y, z, [0, 0.95, -0.056], [0.036, 0.955, -0.044], 0.017, 0.012));
    }, [-0.006, 0.815, -0.09], [0.155, 1.4, 0.07], 0.0062));
  },
  articulacoes: () => dosDoisLados((x, y, z) => Math.min(...[[0.196, 1.378, -0.006, 0.024], [0.294, 1.12, -0.005, 0.019], [0.364, 0.876, 0.032, 0.0155], [0.092, 0.895, 0.002, 0.026], [0.1, 0.49, 0.002, 0.029], [0.108, 0.082, -0.012, 0.021]].map((c) => Math.hypot(x - c[0], y - c[1], z - c[2]) - c[3])), [0.05, 0.05, -0.045], [0.39, 1.42, 0.055], 0.007),

  // ── Muscular ──
  musculosCabeca: () => dosDoisLados((x, y, z) => Math.min(
    elipsoide(x, y, z, [0.054, 1.62, 0.03], [0.012, 0.03, 0.018]), elipsoide(x, y, z, [0.066, 1.692, 0.012], [0.008, 0.034, 0.036]),
    capsula(x, y, z, [0.05, 1.588, -0.012], [0.014, 1.418, 0.036], 0.0095, 0.0075), capsula(x, y, z, [0.03, 1.565, -0.034], [0.05, 1.44, -0.034], 0.013),
    Math.hypot(Math.hypot((x - 0.026) * 0.95, y - 1.676) - 0.0165, z - 0.09) - 0.0048, Math.hypot(Math.hypot(x * 0.72, (y - 1.606) * 1.2) - 0.0135, z - 0.096) - 0.0045,
    capsula(x, y, z, [0.05, 1.655, 0.066], [0.021, 1.614, 0.094], 0.0045), elipsoide(x, y, z, [0.022, 1.725, 0.082], [0.018, 0.022, 0.008])), [-0.004, 1.4, -0.055], [0.085, 1.76, 0.115], 0.0044),
  musculosTronco: () => dosDoisLados((x, y, z) => {
    let d = elipsoide(x, y, z, [0.074, 1.325, 0.064], [0.066, 0.042, 0.024]);
    for (let i = 0; i < 4; i++) d = Math.min(d, elipsoide(x, y, z, [0.024, 1.205 - i * 0.05, 0.084], [0.021, 0.0235, 0.012]));
    d = Math.min(d, elipsoide(x, y, z, [0.096, 1.11, 0.044], [0.028, 0.085, 0.04]), elipsoide(x, y, z, [0.11, 1.24, -0.042], [0.04, 0.095, 0.038]));
    return Math.min(d, juntar(0.02, elipsoide(x, y, z, [0.066, 1.418, -0.026], [0.07, 0.022, 0.024]), elipsoide(x, y, z, [0.046, 1.34, -0.07], [0.04, 0.08, 0.018])));
  }, [0, 0.99, -0.1], [0.165, 1.46, 0.11], 0.0062),
  musculosBracos: () => dosDoisLados((x, y, z) => Math.min(
    elipsoide(x, y + 0.7 * (x - 0.2), z, [0.205, 1.358, -0.004], [0.036, 0.055, 0.04]),
    capsula(x, y, z, [0.226, 1.3, 0.016], [0.276, 1.165, 0.016], 0.0205, 0.016), capsula(x, y, z, [0.23, 1.3, -0.026], [0.28, 1.16, -0.024], 0.0205, 0.015),
    capsula(x, y, z, [0.29, 1.12, 0.01], [0.344, 0.95, 0.032], 0.021, 0.0095), capsula(x, y, z, [0.302, 1.105, -0.014], [0.35, 0.94, 0.012], 0.0185, 0.009),
    elipsoide(x, y, z, [0.386, 0.815, 0.05], [0.014, 0.03, 0.024])), [0.15, 0.775, -0.06], [0.42, 1.44, 0.08], 0.0062),
  musculosPernas: () => dosDoisLados((x, y, z) => Math.min(
    capsula(x, y, z, [0.09, 0.83, 0.036], [0.1, 0.57, 0.03], 0.028, 0.02), capsula(x, y, z, [0.13, 0.82, 0.008], [0.128, 0.565, 0.014], 0.026, 0.0165), capsula(x, y, z, [0.054, 0.8, 0.008], [0.076, 0.555, 0.016], 0.025, 0.018),
    capsula(x, y, z, [0.105, 0.81, -0.034], [0.115, 0.55, -0.028], 0.027, 0.014), capsula(x, y, z, [0.07, 0.8, -0.034], [0.084, 0.55, -0.026], 0.026, 0.014),
    elipsoide(x, y, z, [0.074, 0.905, -0.056], [0.06, 0.055, 0.044]),
    elipsoide(x, y, z, [0.084, 0.385, -0.026], [0.021, 0.085, 0.026]), elipsoide(x, y, z, [0.121, 0.392, -0.024], [0.02, 0.08, 0.024]), capsula(x, y, z, [0.112, 0.43, 0.022], [0.11, 0.17, 0.008], 0.0145, 0.007),
    capsula(x, y, z, [0.103, 0.3, -0.036], [0.108, 0.07, -0.042], 0.012, 0.006)), [0.004, 0.05, -0.115], [0.17, 0.975, 0.08], 0.0075),

  // ── Reprodutor (um de cada vez) ──
  utero: () => somar(
    malhaDaForma((x, y, z) => juntar(0.014, elipsoide(x, y, z, [0, 0.915, 0.006], [0.025, 0.024, 0.017]), capsula(x, y, z, [0, 0.9, 0.004], [0, 0.862, -0.004], 0.013, 0.0095)), [-0.035, 0.84, -0.025], [0.035, 0.95, 0.035], 0.004),
    rede([], [[[0.018, 0.93, 0.006, 0.0046], [0.045, 0.943, 0.008, 0.0036], [0.064, 0.932, 0.004, 0.0044], [0.064, 0.92, 0.006, 0.006]]], 9),
    dosDoisLados((x, y, z) => elipsoide(x, y, z, [0.053, 0.916, -0.002], [0.0135, 0.0095, 0.009]), [0.034, 0.9, -0.018], [0.072, 0.932, 0.014], 0.003)),
  prostata: () => somar(
    malhaDaForma((x, y, z) => elipsoide(x, y, z, [0, 0.856, 0.022], [0.0175, 0.013, 0.014]), [-0.026, 0.836, 0], [0.026, 0.876, 0.044], 0.0035),
    dosDoisLados((x, y, z) => elipsoide(x, y, z, [0.017, 0.812, 0.042], [0.0115, 0.0165, 0.012]), [0, 0.79, 0.024], [0.034, 0.834, 0.06], 0.0032),
    rede([], [[[0.017, 0.822, 0.036, 0.0026], [0.036, 0.875, 0.05, 0.0024], [0.03, 0.905, 0.01, 0.0024], [0.008, 0.866, 0.01, 0.0024]]], 8)),
};

const prontas = {}; // cada malha é calculada uma vez por visita
export const malhaDaPeca = (nome) => (prontas[nome] ??= PECAS[nome]());
export const NOMES_PECAS = Object.keys(PECAS);
