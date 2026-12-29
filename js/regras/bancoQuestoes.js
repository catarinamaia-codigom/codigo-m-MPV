// Banco de questões (Mediciner): regras puras, sem tela e sem rede.
//
// • Sugere temas da Mediciner a partir das palavras das suas dúvidas,
//   do assunto e da cadeira (a API não busca por palavra, só por tema).
// • Junta questões repetidas (a mesma questão aparece em vários cadernos).
// • Monta o que vai para a planilha: a questão resolvida (aba Questoes),
//   a dúvida de quem errou (aba Duvidas) e a cópia para rever (BancoErros).
//   Pela regra combinada com a Mediciner, só se copia a questão completa
//   depois de resolvida, para o banco de erros.

export const BANCO = 'Mediciner';
export const ORIGENS = [
  { id: 'residencia', nome: 'R1' },
  { id: 'r3', nome: 'R3' },
  { id: 'enamed', nome: 'ENARE/ENAMED' },
  { id: 'revalida', nome: 'Revalida' },
];

/** minúsculas, sem acento, só letras e números separados por espaço */
export const normalizarTexto = (s) =>
  String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

// Palavras que não dizem o tema (artigos, perguntas, palavras de estudo)
const VAZIAS = new Set(`a o as os um uma uns umas de da do das dos e em no na nos nas ao aos para pra pro por pelo pela pelos pelas
com sem se que qual quais quando como onde porque porqu pq sobre entre ate mais menos muito muita muitos muitas pouco
ser sao esta estao isso isto esse essa esses essas este estes aquele aquela ele ela eles elas eu voce ha tem ter foi era
depois antes ainda tambem nao sim ou mas ja so seu sua seus suas meu minha nome tipo tipos diferenca exemplo exemplos
aula aulas prova provas questao questoes caso casos clinico clinica discussao estudo estudar resumo revisar duvida duvidas
funcao funcoes principal principais geral parte partes forma formas ocorre acontece serve fica ficam vai faz fazem pode podem
dia dias vez vezes outro outra outros outras mesmo mesma cada todo toda todos todas qualquer coisa coisas lado
1m 2m 3m i ii iii iv`.split(/\s+/));

// Palavras do dia a dia do 1º período → começos de palavras usados nos temas clínicos
const SINONIMOS = {
  coracao: ['cardi', 'coraca'], cardiaco: ['cardi'], cardiaca: ['cardi'], rim: ['renal', 'renais', 'nefr'], rins: ['renal', 'renais', 'nefr'],
  figado: ['hepat'], pulmao: ['pulmon', 'pneum'], pulmoes: ['pulmon', 'pneum'], sangue: ['hemat', 'sangu'],
  acucar: ['glicos', 'glicem'], glicose: ['glicos', 'glicem'], glicolise: ['glicos', 'glicem'], gliconeogenese: ['glicos', 'glicem'], glicogenio: ['glicos', 'glicem'],
  insulina: ['insulin', 'diabet'], glucagon: ['glucagon'], osso: ['osse', 'osteo'], ossos: ['osse', 'osteo'],
  pele: ['dermat', 'cutane'], cerebro: ['cerebr', 'neurol'], estomago: ['gastr'], intestino: ['intestin', 'colon'],
  gordura: ['lipid', 'obesid'], colesterol: ['lipid', 'colester', 'dislipid'], tireoide: ['tireo'],
  hormonio: ['hormon', 'endocrin'], hormonios: ['hormon', 'endocrin'], gravidez: ['gesta'], gestante: ['gesta'],
  crianca: ['pediatr'], bebe: ['neonat'], vaso: ['vascul'], vasos: ['vascul'], pressao: ['hipertens'],
  calcio: ['calcio', 'calcem', 'hipercalc', 'hipocalc'], pth: ['paratireo', 'paratorm'], paratormonio: ['paratireo', 'paratorm'],
  calcitonina: ['calcitonin'], fosfato: ['fosfat', 'fosfor'], dm: ['diabet'],
};

/** As palavras que contam num texto (sem acento, sem palavras vazias, 3+ letras ou sigla com sinônimo). */
export function palavrasDe(texto) {
  return normalizarTexto(texto).split(' ').filter((p) => p && !VAZIAS.has(p) && !/^\d+$/.test(p) && (p.length >= 3 || SINONIMOS[p]));
}

/**
 * A palavra dela casa com a palavra do tema? Igual, plural/gênero (cálcio ~
 * cálcios, cardíaco ~ cardíaca) ou mesma família longa (insulina ~
 * insulinoterapia). "Microscopia" não casa com "microcefalia".
 */
export function casaPalavra(dela, doTema) {
  if (dela === doTema) return true;
  const menor = Math.min(dela.length, doTema.length);
  if (menor < 4) return false;
  let p = 0;
  while (p < menor && dela[p] === doTema[p]) p++;
  // Palavra curta: só muda o fim de plural/gênero (cálcio ~ cálcios), nunca outra palavra (peça ≠ PECARN)
  if (menor <= 6) return p >= menor - 1 && /^[aeios]{0,2}$/.test(dela.slice(p)) && /^[aeios]{0,2}$/.test(doTema.slice(p));
  return p >= Math.max(5, Math.ceil(menor * 0.75));
}

/** Palavras-chave de vários textos com peso ({texto, peso}): [{palavra, peso, raizes}] */
export function palavrasChave(textos) {
  const pesos = new Map();
  for (const { texto, peso = 1 } of textos) {
    for (const p of new Set(palavrasDe(texto))) pesos.set(p, (pesos.get(p) ?? 0) + peso); // repetida no mesmo texto conta uma vez
  }
  return [...pesos].map(([palavra, peso]) => ({ palavra, peso, raizes: SINONIMOS[palavra] ?? [] }));
}

/** O tema tem esta palavra-chave (ela mesma ou um sinônimo)? */
const temPalavra = (no, chave) => no.tokens.some((t) => casaPalavra(chave.palavra, t) || chave.raizes.some((r) => t.startsWith(r)));

/**
 * Temas em lista plana a partir da taxonomia compacta do script
 * ({temas, focos, subfocos}: [id, nome, índice do pai]).
 * Cada um: {id, nome, nivel: 'tema'|'foco'|'subfoco', filtro, caminho, tokens}
 */
export function achatarTaxonomia(t) {
  if (!t) return [];
  const temas = t.temas ?? [];
  const focos = t.focos ?? [];
  const especialidades = t.especialidades ?? [];
  const nomeDe = (lista, i) => (i >= 0 && lista[i] ? lista[i][1] : '');
  const no = (nivel, filtro) => ([id, nome, pai]) => {
    const caminho = nivel === 'subfoco'
      ? [nomeDe(temas, focos[pai]?.[2] ?? -1), nomeDe(focos, pai)]
      : nivel === 'foco' ? [nomeDe(especialidades, temas[pai]?.[2] ?? -1), nomeDe(temas, pai)] : [nomeDe(especialidades, pai)];
    return { id, nome, nivel, filtro, caminho: caminho.filter(Boolean), tokens: [...new Set(palavrasDe(nome))] };
  };
  return [
    ...temas.map(no('tema', 'tema_id')),
    ...focos.map(no('foco', 'foco_id')),
    ...(t.subfocos ?? []).map(no('subfoco', 'subfoco_id')),
  ];
}

/**
 * Temas mais parecidos com as palavras-chave, do mais forte para o mais fraco.
 * Palavras que aparecem em muitos temas (ex.: "tratamento") não contam.
 */
export function sugerirTemas(nos, chaves, { limite = 6 } = {}) {
  if (!nos.length || !chaves.length) return [];
  const total = nos.length;
  // Para cada palavra: em quais temas aparece (e quanto vale: rara vale mais)
  const usadas = chaves
    .map((c) => ({ ...c, onde: new Set(nos.filter((n) => temPalavra(n, c)).map((n) => n.id + n.nivel)) }))
    .filter((c) => c.onde.size && c.onde.size <= total * 0.03)
    .map((c) => ({ ...c, valor: Math.log(total / c.onde.size) * c.peso }));
  const pontuados = nos
    .map((n) => {
      const casou = usadas.filter((c) => c.onde.has(n.id + n.nivel));
      const pontos = casou.reduce((s, c) => s + c.valor, 0);
      // foco (mais amplo) traz mais questões: leve vantagem no empate
      return { ...n, pontos: pontos * (n.nivel === 'foco' ? 1.1 : n.nivel === 'tema' ? 0.9 : 1), casou: casou.map((c) => c.palavra) };
    })
    .filter((n) => n.pontos > 0)
    .sort((a, b) => b.pontos - a.pontos || a.nome.length - b.nome.length || a.nome.localeCompare(b.nome)); // empate: o mais geral (nome mais curto)
  // Sem repetir nome (há temas com o mesmo nome em níveis diferentes)
  const vistos = new Set();
  return pontuados.filter((n) => !vistos.has(normalizarTexto(n.nome)) && vistos.add(normalizarTexto(n.nome))).slice(0, limite);
}

/** Procura temas pelo nome (o que ela digitar). */
export function procurarTemas(nos, texto, { limite = 12 } = {}) {
  const termos = normalizarTexto(texto).split(' ').filter((t) => t.length >= 2);
  if (!termos.length) return [];
  return nos
    .filter((n) => {
      const nome = normalizarTexto(n.nome);
      return termos.every((t) => nome.includes(t));
    })
    .sort((a, b) => a.nome.length - b.nome.length)
    .slice(0, limite);
}

/** Textos de onde saem as palavras-chave: assunto (peso 3), dúvidas do assunto, cadeira. */
export function textosDoAssunto(m, cadeiraId, assunto) {
  const daqui = (d) => (!cadeiraId || d.cadeiraId === cadeiraId) && (!assunto || normalizarTexto(d.assunto) === normalizarTexto(assunto));
  const duvidas = (m.duvidas ?? []).filter(daqui);
  const cadeira = (m.cadeiras ?? []).find((c) => c.id === cadeiraId);
  return [
    ...(assunto ? [{ texto: assunto, peso: 3 }] : []),
    ...duvidas.map((d) => ({ texto: `${d.pergunta} ${d.tentativa} ${d.resposta}`, peso: d.sanada ? 0.5 : 1 })),
    ...(cadeira ? [{ texto: cadeira.nome, peso: 0.5 }] : []),
  ];
}

/** Junta a mesma questão vinda de cadernos diferentes. Guarda os outros cadernos em "tambemEm". */
export function juntarRepetidas(questoes) {
  const porTexto = new Map();
  for (const q of questoes) {
    const k = normalizarTexto(`${q.enunciado} ${(q.alternativas ?? []).map((a) => a.texto).join(' ')}`);
    const ja = porTexto.get(k);
    if (ja) ja.tambemEm.push(q.prova || q.instituicao);
    else porTexto.set(k, { ...q, tambemEm: [] });
  }
  return [...porTexto.values()];
}

export const letra = (i) => String.fromCharCode(65 + i);

/** "R1 · HCPA RS · 2026" */
export function origemQuestao(q) {
  return [q.dominio || ORIGENS.find((o) => o.id === q.dominio_id)?.nome, q.instituicao, q.ano].filter(Boolean).join(' · ');
}

/** Certeza antes de responder → confiança 1–5 e resultado no método da Catarina. */
export const CERTEZAS = [
  { id: 'sei', nome: 'Sei', confianca: 5 },
  { id: 'acho', nome: 'Acho que sei', confianca: 3 },
  { id: 'chute', nome: 'Chutei', confianca: 1 },
];
export function resultadoDe(correta, certeza) {
  if (!correta) return 'Errou';
  return certeza === 'chute' ? 'Chutou' : 'Acertou';
}

/** Linha da aba Questoes para uma questão resolvida no banco. */
export function linhaQuestao({ id, hoje, cadeiraId, assunto, questao, resolucao, certeza = 'acho', tempoMs = 0 }) {
  const alts = questao.alternativas ?? [];
  const idx = (altId) => alts.findIndex((a) => Number(a.id) === Number(altId));
  const correta = Boolean(resolucao.esta_correta);
  return {
    id, data: hoje, cadeira_id: cadeiraId, assunto,
    fonte: `${BANCO} · ${origemQuestao(questao)}`,
    resultado: resultadoDe(correta, certeza),
    confianca: String(CERTEZAS.find((c) => c.id === certeza)?.confianca ?? 3),
    motivos: '', obs: '', imagem: '',
    banco: BANCO, banco_id: questao.id,
    origem: questao.dominio || '', banca: questao.instituicao || '', ano: String(questao.ano ?? ''), caderno: questao.prova || '',
    marcada: idx(resolucao.alternativa_selecionada_id) >= 0 ? letra(idx(resolucao.alternativa_selecionada_id)) : '',
    gabarito: idx(resolucao.alternativa_correta_id) >= 0 ? letra(idx(resolucao.alternativa_correta_id)) : '',
    tempo_s: tempoMs ? String(Math.round(tempoMs / 1000)) : '',
    tema: [...(questao.taxonomia?.focos ?? []), ...(questao.taxonomia?.subfocos ?? [])].map((t) => t.nome).slice(0, 4).join('; '),
  };
}

const LIMITE_CELULA = 45000; // a planilha aceita até 50 mil caracteres por célula

/**
 * Cópia da questão resolvida para rever depois sem gastar cota
 * (enunciado, alternativas com gabarito e comentários, análise da IA).
 */
export function copiaParaRever({ questao, resolucao, certeza = 'acho' }) {
  const comentarios = new Map((resolucao.alternativas ?? []).map((a) => [Number(a.id), a]));
  const copia = {
    v: 1,
    id: questao.id,
    enunciado: questao.enunciado,
    midias: (questao.midias ?? []).map((x) => x.url).filter(Boolean),
    origem: { dominio: questao.dominio, dominio_id: questao.dominio_id, banca: questao.instituicao, ano: questao.ano, caderno: questao.prova },
    taxonomia: {
      focos: (questao.taxonomia?.focos ?? []).map((t) => [t.id, t.nome]),
      subfocos: (questao.taxonomia?.subfocos ?? []).map((t) => [t.id, t.nome]),
    },
    alternativas: (questao.alternativas ?? []).map((a) => ({
      id: a.id, texto: a.texto,
      correta: Boolean(comentarios.get(Number(a.id))?.esta_correta ?? Number(a.id) === Number(resolucao.alternativa_correta_id)),
      comentario: comentarios.get(Number(a.id))?.comentario_ia ?? '',
    })),
    marcada: resolucao.alternativa_selecionada_id,
    correta: resolucao.alternativa_correta_id,
    certeza,
    ia: resolucao.comentario_ia ?? null,
  };
  let texto = JSON.stringify(copia);
  // Questão gigante: corta primeiro os comentários das alternativas, depois o da IA
  if (texto.length > LIMITE_CELULA) {
    copia.alternativas.forEach((a) => (a.comentario = String(a.comentario).slice(0, 400)));
    texto = JSON.stringify(copia);
  }
  if (texto.length > LIMITE_CELULA && copia.ia) {
    copia.ia = { ...copia.ia, comentario_geral: String(copia.ia.comentario_geral ?? '').slice(0, 2000) };
    texto = JSON.stringify(copia);
  }
  return texto;
}

/** Lê a cópia guardada (ou null se estiver quebrada). */
export function lerCopia(texto) {
  try {
    const c = JSON.parse(texto);
    return c && Array.isArray(c.alternativas) ? c : null;
  } catch {
    return null;
  }
}

const curto = (s, n) => {
  const t = String(s ?? '').replace(/\s+/g, ' ').trim();
  return t.length > n ? `${t.slice(0, n - 1)}…` : t;
};

/**
 * Dúvida criada quando ela erra (ou quando escolhe levar uma chutada):
 * a tentativa é o que marcou, a resposta é o gabarito.
 */
export function linhaDuvidaDoErro({ id, hoje, cadeiraId, assunto, questao, resolucao, questaoLinhaId, rotulo = 'Errei' }) {
  const alts = questao.alternativas ?? [];
  const comentario = new Map((resolucao.alternativas ?? []).map((a) => [Number(a.id), a.comentario_ia || '']));
  const descr = (altId) => {
    const i = alts.findIndex((a) => Number(a.id) === Number(altId));
    return i >= 0 ? `${letra(i)}) ${alts[i].texto}` : '';
  };
  const ia = resolucao.comentario_ia;
  const resposta = [
    `Gabarito: ${descr(resolucao.alternativa_correta_id)}`,
    comentario.get(Number(resolucao.alternativa_correta_id)),
    comentario.get(Number(resolucao.alternativa_selecionada_id)) ? `Por que a que marquei está errada: ${comentario.get(Number(resolucao.alternativa_selecionada_id))}` : '',
    ia?.pontos_chave?.length ? `Pontos-chave:\n${ia.pontos_chave.map((p) => `- ${p}`).join('\n')}` : '',
    ia?.dica_memorizacao ? `Dica: ${ia.dica_memorizacao}` : '',
  ].filter(Boolean).join('\n\n');
  return {
    id, criada: hoje, cadeira_id: cadeiraId, assunto,
    pergunta: `${rotulo} a questão (${origemQuestao(questao)}): ${curto(ia?.resumo || questao.enunciado, 280)}`,
    motivo: resolucao.esta_correta ? '' : 'Errei questão',
    tentativa: `Marquei ${descr(resolucao.alternativa_selecionada_id)}`,
    resposta,
    fonte: `${BANCO} · ${questao.prova || origemQuestao(questao)}`,
    link: '', status: 'Aberta', sanada_em: '', imagem: '',
    questao_id: questaoLinhaId,
  };
}

/** Prompt para estudar a questão com a IA (copiado e colado no chat dela). */
export function promptTutorQuestao(copia, { cadeira = '', assunto = '', periodo = '1º período' } = {}) {
  const alts = copia.alternativas.map((a, i) => `${letra(i)}) ${a.texto}`).join('\n');
  const idx = (id) => copia.alternativas.findIndex((a) => Number(a.id) === Number(id));
  return `Seja meu tutor${cadeira ? ` de ${cadeira}` : ''} (${periodo} de Medicina, UPE)${assunto ? `, assunto ${assunto}` : ''}.
Errei esta questão (${[copia.origem?.dominio, copia.origem?.banca, copia.origem?.ano].filter(Boolean).join(' · ')}):

${copia.enunciado}

${alts}

Marquei ${letra(idx(copia.marcada))}; o gabarito é ${letra(idx(copia.correta))}.
Explique o raciocínio passo a passo, ligando com o básico (anatomia, fisiologia, bioquímica) que preciso saber para chegar à resposta. Diga por que cada alternativa errada está errada, cite fontes conferíveis (livro, capítulo ou artigo) e termine com uma pergunta para eu checar se entendi.`;
}

/** true se alguma sugestão veio de uma palavra do próprio assunto (senão, avisa que o banco não tem o tema). */
export function assuntoTemTema(sugestoes, assunto) {
  const doAssunto = new Set(palavrasDe(assunto));
  return sugestoes.some((s) => s.casou.some((p) => doAssunto.has(p)));
}

// ── Uso da cota (GET /consumo/resumo) ─────────────────────────────────

/**
 * Resumo do uso a partir do consumo da Mediciner ({cotas, consumo}).
 * Só responder gasta questões; ver, listar e abrir contam como consulta
 * (limite por minuto, sem teto no mês).
 */
export function usoDaCota(c) {
  if (!c?.cotas) return null;
  const cota = Number(c.cotas.cota_mensal_questoes) || 0;
  const respondidas = Number(c.consumo?.respostas_no_mes) || 0;
  const saldo = Number(c.consumo?.saldo_questoes_mes ?? cota - respondidas);
  return {
    cota, respondidas, saldo,
    fracao: cota ? Math.min(1, respondidas / cota) : 0,
    consultasHoje: Number(c.consumo?.requisicoes_hoje) || 0,
    consultasMes: Number(c.consumo?.requisicoes_no_mes) || 0,
    porMinuto: Number(c.cotas.limite_requisicoes_por_minuto) || 30,
    situacao: saldo <= 0 ? 'acabou' : saldo <= Math.max(5, Math.round(cota * 0.1)) ? 'pouco' : 'ok',
  };
}

/** Quanto cada pedido ao script consulta a Mediciner (os temas são 4 listas). */
export const PESO_CONSULTA = { estado: 1, chave: 1, taxonomia: 4, questoes: 1, questao: 1, responder: 1 };

/**
 * Freio para não passar do limite por minuto (a Mediciner bloqueia com 429).
 * janela: horários (ms) das consultas recentes. Deixa 2 de folga.
 */
export function podeConsultar(janela, agora, peso = 1, porMinuto = 30) {
  const recentes = janela.filter((t) => agora - t < 60_000);
  if (recentes.length + peso <= porMinuto - 2) return { ok: true, recentes };
  const libera = recentes[Math.max(0, recentes.length + peso - (porMinuto - 2) - 1)];
  return { ok: false, recentes, esperarS: Math.max(1, Math.ceil((libera + 60_000 - agora) / 1000)) };
}

/**
 * Uso para a aluna convidada: o limite dela no mês (combinado com a Catarina)
 * e, se for menor, o que sobra na cota geral da Catarina na Mediciner.
 */
export function usoDaAluna(a, saldoGeral) {
  if (!a) return null;
  const limite = Number(a.limite) || 0;
  const usadas = Number(a.usadas) || 0;
  const delas = Math.max(0, limite - usadas);
  const geral = saldoGeral === undefined || saldoGeral === null || saldoGeral === '' ? Infinity : Math.max(0, Number(saldoGeral) || 0);
  const saldo = Math.min(delas, geral);
  return {
    aluna: true, cota: limite, respondidas: usadas, saldo,
    fracao: limite ? Math.min(1, usadas / limite) : 1,
    geralAcabou: geral === 0 && delas > 0,
    situacao: saldo <= 0 ? 'acabou' : saldo <= Math.max(2, Math.round(limite * 0.15)) ? 'pouco' : 'ok',
  };
}

/** Uso a partir da resposta do script (Catarina: cota da Mediciner; aluna: o limite dela). */
export const usoDe = (r) => (r?.aluna ? usoDaAluna(r.aluna, r.saldoGeral) : usoDaCota(r?.consumo));
