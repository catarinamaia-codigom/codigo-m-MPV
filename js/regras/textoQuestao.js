// Separa o texto colado de uma questão em enunciado e alternativas.
// Aceita "A) …", "a) …", "(A) …", "A. …", "A - …", uma por linha ou
// todas na mesma linha. Só separa se achar pelo menos A e B em sequência.

const MARCA = /(^|[\s:;?.!])\(?([A-Ea-e])\s?[).\-–]\s+/g;

/** @returns {{enunciado: string, alternativas: string[]}} alternativas vazio = não achou */
export function separarQuestao(texto) {
  const t = String(texto ?? '').replace(/\r\n?/g, '\n').trim();
  const marcas = [];
  for (const m of t.matchAll(MARCA)) {
    marcas.push({ letra: m[2].toLowerCase(), inicio: m.index + m[1].length, fimMarca: m.index + m[0].length });
  }
  // A sequência a, b, c… mais longa, começando no primeiro "a" que tenha um "b" depois
  let melhor = [];
  marcas.forEach((m, i) => {
    if (m.letra !== 'a') return;
    const seq = [m];
    for (const n of marcas.slice(i + 1)) {
      const esperado = String.fromCharCode(seq.at(-1).letra.charCodeAt(0) + 1);
      if (n.letra === esperado) seq.push(n);
    }
    if (seq.length > melhor.length) melhor = seq;
  });
  if (melhor.length < 2) return { enunciado: t, alternativas: [] };
  const alternativas = melhor.map((m, i) => {
    const fim = i + 1 < melhor.length ? melhor[i + 1].inicio : t.length;
    return `${m.letra.toUpperCase()}) ${t.slice(m.fimMarca, fim).replace(/\s+/g, ' ').trim()}`;
  });
  return { enunciado: t.slice(0, melhor[0].inicio).trim(), alternativas };
}
