// Conexões com o acervo: liga uma dúvida (ou um assunto) ao que ela pede de
// outras cadeiras, usando o catálogo curricular (data/curriculo/*.json) e os
// materiais que a conta pode ver. Tudo local: sem IA, sem rede ao navegar.
//
// Ordem de prioridade:
//  1. conceitos confirmados pela estudante (e nunca os que ela rejeitou);
//  2. o subobjetivo da aula que a dúvida toca (ex.: em "Regulação da PA",
//     bombeamento ≠ endotélio: duas dúvidas da mesma aula levam a fontes
//     diferentes);
//  3. conceitos citados no texto;
//  4. sem nada específico: os objetivos da aula, pedindo confirmação.
// Para cada conceito, segue as relações do catálogo e procura material
// localizável: coincidência específica (assunto da aula correspondente, ou
// conceito ligado) vale mais que uma lâmina genérica da mesma cadeira.
// Indicação curricular sem estudo pessoal aparece como "prevista".

export const n = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
export const contem = (texto, termo) => {
  const t = ` ${n(texto)} `;
  const x = n(termo);
  return x.length >= 2 && t.includes(` ${x}`); // início de palavra ("endotelial" casa com "endotel…" só se o termo for o prefixo)
};

/** Índice do catálogo (feito uma vez). */
export function indexar(cat) {
  const conceitos = new Map(cat.conceitos.map((c) => [c.id, c]));
  const objetivos = new Map();
  for (const o of cat.objetivos) {
    objetivos.set(o.id, o);
    for (const s of o.subobjetivos ?? []) objetivos.set(s.id, { ...s, cadeira: o.cadeira, pagina: o.pagina, pai: o.id });
  }
  const cronograma = new Map(Object.entries(cat.cronograma).map(([titulo, ids]) => [n(titulo), ids]));
  const titulosDoObjetivo = new Map();
  for (const [titulo, ids] of Object.entries(cat.cronograma)) for (const id of ids) (titulosDoObjetivo.get(id) ?? titulosDoObjetivo.set(id, []).get(id)).push(titulo);
  const relacoes = new Map();
  const ligar = (de, r) => (relacoes.get(de) ?? relacoes.set(de, []).get(de)).push(r);
  for (const r of cat.relacoes) {
    ligar(r.de, { ...r, alvo: r.para });
    if (r.direcao === 'mutua') ligar(r.para, { ...r, alvo: r.de });
  }
  return { cat, conceitos, objetivos, cronograma, titulosDoObjetivo, relacoes };
}

/** Objetivos de uma aula pelo título do cronograma. */
export const objetivosDoAssunto = (idx, assunto) => idx.cronograma.get(n(assunto)) ?? [];

/** Objetivos que tratam de um conceito (direto ou por subobjetivo). */
const objetivosDoConceito = (idx, conceitoId) =>
  [...idx.objetivos.values()].filter((o) => (o.conceitos ?? []).includes(conceitoId)).map((o) => o.pai ?? o.id);

/** Títulos de aula (cronograma) de um alvo: objetivo ou conceito. */
function titulosDoAlvo(idx, alvoId) {
  const objs = idx.conceitos.has(alvoId) ? objetivosDoConceito(idx, alvoId) : [idx.objetivos.get(alvoId)?.pai ?? alvoId];
  return [...new Set(objs.flatMap((o) => idx.titulosDoObjetivo.get(o) ?? []))];
}

/** Conceitos do alvo (o próprio conceito, ou os do objetivo). */
const conceitosDoAlvo = (idx, alvoId) => (idx.conceitos.has(alvoId) ? [alvoId] : idx.objetivos.get(alvoId)?.conceitos ?? []);

const nomeDoAlvo = (idx, alvoId) => idx.conceitos.get(alvoId)?.nome ?? idx.objetivos.get(alvoId)?.titulo ?? alvoId;
const cadeiraDoAlvo = (idx, alvoId) => (idx.objetivos.get(alvoId)?.cadeira) ?? '';

/** Pontos de partida: de onde a dúvida sai (com o porquê). */
export function pontosDePartida(idx, { texto = '', assunto = '', confirmados = [], rejeitados = [] }) {
  const pontos = new Map();
  const somar = (id, score, termos, via) => {
    if (rejeitados.includes(id)) return;
    const p = pontos.get(id) ?? { id, score: 0, termos: [], via };
    p.score += score;
    p.termos.push(...termos);
    if (score >= (pontos.get(id)?.score ?? 0)) p.via = via;
    pontos.set(id, p);
  };
  for (const id of confirmados) somar(id, 100, [], 'confirmado');
  const daAula = objetivosDoAssunto(idx, assunto);
  for (const oid of daAula) {
    for (const s of idx.objetivos.get(oid)?.subobjetivos ?? []) {
      const termos = s.palavras.filter((p) => contem(texto, p));
      if (termos.length) for (const c of s.conceitos) somar(c, 20 + 5 * termos.length, termos, `subobjetivo:${s.id}`);
    }
  }
  for (const c of idx.cat.conceitos) {
    const termos = c.equivalentes.filter((e) => contem(texto, e));
    if (termos.length) somar(c.id, 6 + 2 * termos.length, termos, 'texto');
  }
  let ambiguo = false;
  if (!pontos.size) {
    const daqui = [...new Set(daAula.flatMap((o) => idx.objetivos.get(o)?.conceitos ?? []))].filter((c) => !rejeitados.includes(c));
    daqui.forEach((c) => somar(c, 2, [], 'aula'));
    ambiguo = daqui.length > 1;
  }
  const lista = [...pontos.values()].sort((a, b) => b.score - a.score);
  // Empate entre dois subobjetivos diferentes: pedir confirmação
  if (!confirmados.length && lista.length > 1 && lista[0].via.startsWith('subobjetivo') && lista[1].via.startsWith('subobjetivo') && lista[0].score === lista[1].score) ambiguo = true;
  return { pontos: lista, ambiguo };
}

/** Material da conta que sustenta um alvo, com a força da coincidência. */
export function materiaisDoAlvo(idx, alvoId, materiais) {
  const titulos = titulosDoAlvo(idx, alvoId).map(n);
  const conceitos = conceitosDoAlvo(idx, alvoId);
  const termos = conceitos.flatMap((c) => idx.conceitos.get(c)?.equivalentes ?? []);
  const cadeira = cadeiraDoAlvo(idx, alvoId) || cadeiraDoAlvo(idx, objetivosDoConceito(idx, alvoId)[0] ?? '');
  return materiais
    .map((x) => {
      let pontos = 0;
      let porque = '';
      const assuntos = [x.assunto, ...(x.assuntosExtra ?? []).map((r) => r.assunto)].map(n);
      if ((x.conceitos ?? []).some((c) => conceitos.includes(c))) [pontos, porque] = [60, 'ligado por você a este conceito'];
      else if (assuntos.some((a) => titulos.includes(a))) [pontos, porque] = [50, `material da aula ${x.assunto}`];
      else if (termos.some((t) => contem(`${x.titulo} ${x.obs ?? ''}`, t))) [pontos, porque] = [30, 'o título cita o tema'];
      else if (cadeira && x.cadeiraId === cadeira) [pontos, porque] = [10, 'mesma cadeira (genérico)'];
      if (!pontos) return null;
      if (x.localizacao) pontos += 10; // fonte localizável (página, minuto)
      if (x.conferido === 'sim') pontos += 5;
      return { material: x, pontos, porque };
    })
    .filter(Boolean)
    .sort((a, b) => b.pontos - a.pontos || String(b.material.criado).localeCompare(String(a.material.criado)));
}

/** Há estudo pessoal registrado neste alvo? (dúvida, produção, questão, estudo feito ou material específico) */
function evidenciaPessoal(idx, alvoId, m, mats) {
  const titulos = titulosDoAlvo(idx, alvoId).map(n);
  const conceitos = conceitosDoAlvo(idx, alvoId);
  const noAlvo = (x) => titulos.includes(n(x.assunto)) || (x.conceitos ?? []).some((c) => conceitos.includes(c));
  return mats.some((x) => x.pontos >= 30)
    || (m.duvidas ?? []).some((d) => !d.de && noAlvo(d))
    || (m.producoes ?? []).some(noAlvo)
    || (m.questoes ?? []).some(noAlvo)
    || (m.estudos ?? []).some((e) => e.feito && noAlvo(e));
}

/** Aulas do cronograma (previstas) de um alvo. */
function aulasDoAlvo(idx, alvoId, m) {
  const titulos = titulosDoAlvo(idx, alvoId).map(n);
  const aulas = (m.todasAulas ?? m.aulas ?? []).filter((a) => titulos.includes(n(a.assunto))).map((a) => ({ id: a.id, data: a.data, cadeiraId: a.cadeiraId, assunto: a.assunto, tipo: a.tipo }));
  // Assuntos ainda sem aula marcada (ex.: período seguinte): também levam à página do assunto
  const semAula = (m.assuntos ?? [])
    .filter((a) => titulos.includes(n(a.assunto)) && !aulas.some((x) => x.cadeiraId === a.cadeiraId && n(x.assunto) === n(a.assunto)))
    .map((a) => ({ id: a.id, data: '', cadeiraId: a.cadeiraId, assunto: a.assunto, tipo: 'sem data ainda' }));
  return [...aulas, ...semAula];
}

/**
 * Conexões de uma dúvida (ou de um assunto) com o acervo: até `limite`
 * motivos, cada um com a relação (programa ou ponte, páginas, estado), o
 * material localizável e se há estudo pessoal ou só a previsão curricular.
 */
export function conexoes(idx, contexto, m, { limite = 3 } = {}) {
  const { pontos, ambiguo } = pontosDePartida(idx, contexto);
  const mesmoAssunto = (titulo) => n(titulo) === n(contexto.assunto);
  const itens = [];
  for (const p of pontos.slice(0, 3)) {
    for (const r of idx.relacoes.get(p.id) ?? []) {
      if ((contexto.rejeitados ?? []).includes(r.alvo)) continue;
      const titulos = titulosDoAlvo(idx, r.alvo);
      if (titulos.length && titulos.every(mesmoAssunto)) continue; // aponta para a própria aula
      const mats = materiaisDoAlvo(idx, r.alvo, (m.materiais ?? []).filter((x) => !mesmoAssunto(x.assunto)))
        .filter((x) => x.pontos >= 30); // material só da mesma cadeira não sustenta a ligação: melhor abrir a aula
      const evidencia = evidenciaPessoal(idx, r.alvo, m, mats);
      const melhor = mats[0];
      itens.push({
        de: p.id, deNome: nomeDoAlvo(idx, p.id), via: p.via, termos: [...new Set(p.termos)],
        alvo: r.alvo, alvoNome: nomeDoAlvo(idx, r.alvo), cadeira: cadeiraDoAlvo(idx, r.alvo) || cadeiraDoAlvo(idx, objetivosDoConceito(idx, r.alvo)[0] ?? ''),
        relacao: { motivo: r.motivo, origem: r.origem, paginas: r.paginas, estado: r.estado },
        materiais: mats.slice(0, 2), previsto: aulasDoAlvo(idx, r.alvo, m), evidencia,
        pontos: p.score * 10 + (melhor?.pontos ?? 0) + (r.origem === 'programa' ? 3 : 1) + (r.estado === 'revisada' ? 2 : 0),
      });
    }
  }
  const vistos = new Set();
  const unicos = itens.sort((a, b) => b.pontos - a.pontos).filter((i) => !vistos.has(i.alvo) && vistos.add(i.alvo));
  return {
    ambiguo,
    opcoes: ambiguo ? pontos.filter((p) => p.via !== 'confirmado').slice(0, 4).map((p) => ({ id: p.id, nome: nomeDoAlvo(idx, p.id) })) : [],
    itens: unicos.slice(0, limite).map((i) => ({ ...i, texto: textoDoMotivo(i, contexto.assunto) })),
  };
}

/** Frase do motivo (montada localmente). */
export function textoDoMotivo(i, assunto = '') {
  const fonte = `${i.relacao.origem === 'programa' ? 'pelo programa' : 'ponte pedagógica'}${i.relacao.paginas.length ? `, p. ${i.relacao.paginas.join(', ')}` : ''}${i.relacao.estado !== 'revisada' ? ' — a revisar' : ''}`;
  const gatilho = i.termos.length && !contem(assunto, i.termos[0]) ? `Sua dúvida fala de "${i.termos[0]}". ` : '';
  const mat = i.materiais[0] ? ` Seu material: ${i.materiais[0].material.titulo}${i.materiais[0].material.localizacao ? ` (${i.materiais[0].material.localizacao})` : ''}.` : '';
  const prev = i.evidencia ? '' : ' Ainda sem estudo seu aqui: indicação prevista pelo currículo.';
  return `${gatilho}${i.relacao.motivo} (${fonte}).${mat}${prev}`;
}

/** Conceitos de um assunto (pela aula do cronograma). */
export function conceitosDoAssunto(idx, assunto) {
  return [...new Set(objetivosDoAssunto(idx, assunto).flatMap((o) => idx.objetivos.get(o)?.conceitos ?? []))];
}

/**
 * "Onde estudei isso": ocorrências de um conceito no tempo, separando o que
 * o currículo prevê (aulas, objetivos) da evidência pessoal (dúvidas,
 * materiais, produções, questões, estudos feitos). Cada uma abre a fonte.
 */
export function ondeEstudei(idx, conceitoId, m) {
  const titulos = titulosDoAlvo(idx, conceitoId).map(n);
  const objs = objetivosDoConceito(idx, conceitoId).map((id) => idx.objetivos.get(id)).filter(Boolean);
  const noConceito = (x) => titulos.includes(n(x.assunto)) || (x.conceitos ?? []).includes(conceitoId);
  const rotaAssunto = (x) => `#/cadeiras/${encodeURIComponent(x.cadeiraId)}/${encodeURIComponent(x.assunto)}`;
  const previstas = [
    ...objs.map((o) => ({ tipo: 'objetivo', data: '', titulo: o.titulo, cadeira: o.cadeira, pagina: o.pagina, rota: '' })),
    ...aulasDoAlvo(idx, conceitoId, m).map((a) => ({ tipo: 'aula', data: a.data, titulo: a.assunto, cadeiraId: a.cadeiraId, detalhe: a.tipo, rota: rotaAssunto(a) })),
  ];
  const pessoais = [
    ...(m.duvidas ?? []).filter((d) => !d.de && noConceito(d)).map((d) => ({ tipo: 'duvida', data: d.criada, titulo: d.pergunta, cadeiraId: d.cadeiraId, rota: rotaAssunto(d) })),
    ...(m.materiais ?? []).filter(noConceito).map((x) => ({ tipo: 'material', data: x.criado, titulo: x.titulo, cadeiraId: x.cadeiraId, materialId: x.id, rota: rotaAssunto(x) })),
    ...(m.producoes ?? []).filter(noConceito).map((p) => ({ tipo: 'producao', data: String(p.atualizada).slice(0, 10), titulo: p.titulo || 'Resumativo', cadeiraId: p.cadeiraId, rota: `#/estudar/${encodeURIComponent(p.cadeiraId)}/${encodeURIComponent(p.assunto)}` })),
    ...(m.questoes ?? []).filter(noConceito).map((q) => ({ tipo: 'questao', data: q.data, titulo: `${q.resultado} · ${q.fonte || 'questão'}`, cadeiraId: q.cadeiraId, rota: rotaAssunto(q) })),
    ...(m.estudos ?? []).filter((e) => e.feito && noConceito(e)).map((e) => ({ tipo: 'estudo', data: e.data, titulo: e.atividade, cadeiraId: e.cadeiraId, rota: rotaAssunto(e) })),
  ].sort((a, b) => String(b.data).localeCompare(String(a.data)));
  return { conceito: idx.conceitos.get(conceitoId), previstas, pessoais };
}

/**
 * Junta os catálogos dos períodos num só (as relações de um citam conceitos do
 * outro: é o que liga o 2M ao 1M). Entre catálogos, IDs e títulos não se repetem.
 */
export function juntarCatalogos(cats) {
  const lista = (k) => cats.flatMap((c) => c[k] ?? []);
  const mapa = (k) => Object.assign({}, ...cats.map((c) => c[k] ?? {}));
  return {
    versao: cats.map((c) => c.versao).join(' · '),
    fonte: { ...cats[0].fonte, documento: cats.map((c) => c.fonte.documento).join(' · ') },
    estados: mapa('estados'), origens: mapa('origens'), cronograma: mapa('cronograma'),
    conceitos: lista('conceitos'), objetivos: lista('objetivos'), relacoes: lista('relacoes'),
  };
}

const CATALOGOS = ['data/curriculo/morfo1-2026-2.json', 'data/curriculo/morfo2-2m.json'];
let carregado = null;
/** Carrega os catálogos do site (uma vez), já juntos. */
export function carregarCatalogo(urls = CATALOGOS) {
  carregado ??= Promise.all(urls.map((url) => fetch(url, { cache: 'no-cache' }).then((r) => {
    if (!r.ok) throw new Error('Catálogo curricular indisponível.');
    return r.json();
  }))).then((cats) => indexar(juntarCatalogos(cats))).catch((e) => {
    carregado = null;
    throw e;
  });
  return carregado;
}
