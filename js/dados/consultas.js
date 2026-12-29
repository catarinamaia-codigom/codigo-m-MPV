// Consultas prontas sobre o modelo. Recebem o modelo como parâmetro
// (funções puras), para funcionarem com qualquer fonte de dados.

import { diasEntre } from '../util/datas.js';

export const cadeiraPorId = (m, id) => m.cadeiras.find((c) => c.id === id);
export const moduloPorId = (m, id) => m.modulos.find((x) => x.id === id);
/** Período da cadeira (pelo módulo), ex.: "1M". */
export const periodoCadeira = (m, id) => {
  const c = cadeiraPorId(m, id);
  return (c ? moduloPorId(m, c.moduloId)?.periodo : moduloPorId(m, id)?.periodo) || m.config?.periodo || '';
};
/** "2M" -> "2º período" (para os textos copiados para a IA). */
export const periodoPorExtenso = (m, cadeiraId) => {
  const p = periodoCadeira(m, cadeiraId);
  const n = parseInt(p, 10);
  return n ? `${n}º período` : `${parseInt(m.config?.periodo, 10) || 1}º período`;
};
/** Nome com o período, ex.: "Anatomia 1M". Se o id for de um módulo (prova integrada), o nome do módulo. */
export const nomeCadeira = (m, id) => {
  const nome = cadeiraPorId(m, id)?.nome ?? moduloPorId(m, id)?.nome;
  if (nome && ehZona(m, id)) return nome; // zona de interesse: sem período
  return nome ? `${nome} ${periodoCadeira(m, id)}`.trim() : id || 'Geral';
};
/** A cadeira (ou módulo) é de uma zona de interesse própria, fora do curso? */
export const ehZona = (m, id) => Boolean((moduloPorId(m, cadeiraPorId(m, id)?.moduloId) ?? moduloPorId(m, id))?.tipo);
/** Faltas: aulas marcadas como "teve aula" em que não estava presente. */
export const faltasDaCadeira = (m, cadeiraId) => m.aulas.filter((a) => a.cadeiraId === cadeiraId && a.aconteceu && !a.presente).length;

export const aulasDoDia = (m, data) => m.aulas.filter((a) => a.data === data);
export const estudosDoDia = (m, data) => m.estudos.filter((e) => e.data === data);
export const avaliacoesDoDia = (m, data) => m.avaliacoes.filter((a) => a.data === data);
export const feriadoDoDia = (m, data) => m.feriados.find((f) => f.data === data);

export const aulasEntre = (m, de, ate) => m.aulas.filter((a) => a.data >= de && a.data <= ate);

/** Avaliações de hoje em diante, com a contagem de dias. */
export function proximasAvaliacoes(m, limite = 6) {
  return m.avaliacoes
    .filter((a) => a.data >= m.hoje)
    .slice(0, limite)
    .map((a) => ({ ...a, faltam: diasEntre(m.hoje, a.data) }));
}

/** Pendências abertas, atrasadas primeiro, depois por prazo. */
/** Ideias anotadas na caixinha (ficam em Pendências › Ideias). */
export const ehIdeia = (p) => /^Ideia:/i.test(p.descricao);
export const ideiasAbertas = (m) => m.pendencias.filter((p) => !p.feita && ehIdeia(p));

export function pendenciasAbertas(m) {
  return m.pendencias
    .filter((p) => !p.feita && !ehIdeia(p))
    .map((p) => ({ ...p, faltam: p.prazo ? diasEntre(m.hoje, p.prazo) : null }))
    .sort((a, b) => (a.faltam ?? 999) - (b.faltam ?? 999));
}

export const aulasDaCadeira = (m, cadeiraId) => m.aulas.filter((a) => a.cadeiraId === cadeiraId);
export const avaliacoesDaCadeira = (m, cadeiraId) => m.avaliacoes.filter((a) => a.cadeiraId === cadeiraId);

/** Minutos de uma aula pelo horário do cronograma (0 se faltar início ou fim). */
export function minutosDaAula(a) {
  const min = (h) => {
    const [hh, mm] = String(h || '').split(':').map(Number);
    return Number.isFinite(hh) ? hh * 60 + (mm || 0) : NaN;
  };
  const d = min(a.fim) - min(a.inicio);
  return d > 0 ? d : 0;
}

/**
 * Horas de aula: assistidas (marcadas "fui") e dadas até hoje no cronograma.
 * Eventos (aula magna etc.) não contam.
 */
export function horasDeAula(m, aulas) {
  const validas = aulas.filter((a) => a.cadeiraId && !/evento/i.test(a.tipo || ''));
  const soma = (xs) => xs.reduce((t, a) => t + minutosDaAula(a), 0);
  return {
    assistidos: soma(validas.filter((a) => a.presente)),
    dados: soma(validas.filter((a) => a.data <= m.hoje)),
    total: soma(validas),
  };
}

/** 90 -> "1h30", 120 -> "2h", 0 -> "0h" */
export const textoHoras = (min) => `${Math.floor(min / 60)}h${min % 60 ? String(min % 60).padStart(2, '0') : ''}`;
