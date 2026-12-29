// Questões de provas antigas guardadas na aba Capturas: quais são de cada
// assunto e cadeira. Funções puras (testáveis); a tela é ui/questoesDeProva.js.

import { ligadoAoAssunto, mesmoAssunto } from './dominio.js';

export const ehDeProva = (c) => c.origem === 'Prova antiga' && Boolean(c.prova) && !c.arquivada;

/** Questões de prova de um assunto (as que tocam dois assuntos aparecem nos dois). */
export const provasDoAssunto = (m, cadeiraId, assunto) =>
  (m.capturas ?? []).filter((c) => ehDeProva(c) && ligadoAoAssunto(c, cadeiraId, assunto))
    .sort((a, b) => b.prova.localeCompare(a.prova) || Number(a.numero) - Number(b.numero));

/** Assuntos da cadeira com questões de prova, do que mais cai para o que menos cai. */
export function provasDaCadeira(m, cadeiraId) {
  const nomes = [];
  for (const c of (m.capturas ?? []).filter(ehDeProva)) {
    for (const r of [c, ...c.assuntosExtra]) if (r.cadeiraId === cadeiraId && !nomes.some((n) => mesmoAssunto(n, r.assunto))) nomes.push(r.assunto);
  }
  const grupos = nomes.map((assunto) => ({ assunto, questoes: provasDoAssunto(m, cadeiraId, assunto) })).sort((a, b) => b.questoes.length - a.questoes.length);
  return { grupos, total: new Set(grupos.flatMap((g) => g.questoes.map((c) => c.id))).size };
}
