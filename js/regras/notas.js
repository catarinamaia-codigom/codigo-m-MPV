// Calculadora de notas. Funções puras.
//
// Cada avaliação tem "vale" (pontos máximos) e "peso". Peso em branco = vale,
// o que cobre os dois jeitos da UPE: soma de pontos (AV1 4 + AV2 4 + AV3 2)
// e média simples (todas valendo 10). Bônus soma direto na média.
// Abaixo da média de aprovação vai para a final: média final =
// (média + final) / 2, que precisa chegar à média da final (regra configurável).

const arred = (n) => Math.round(n * 100) / 100;

/**
 * @param {Array<{vale:number, peso:number, nota:number|null, bonus:boolean}>} itens
 * @param {{mediaAprovacao:number, mediaFinal:number}} regra
 * @param {Object<string, number>} simuladas  notas hipotéticas por índice (não gravadas)
 */
export function calcularMedia(itens, regra = { mediaAprovacao: 7, mediaFinal: 5 }, simuladas = {}) {
  const normais = itens.map((it, i) => ({ ...it, i })).filter((it) => !it.bonus);
  const bonus = itens.filter((it) => it.bonus && it.nota !== null).reduce((s, it) => s + it.nota, 0);
  const pesoTotal = normais.reduce((s, it) => s + it.peso, 0);
  if (!pesoTotal) return { vazio: true, bonus: arred(bonus) };

  const valor = (it) => (simuladas[it.i] !== undefined && simuladas[it.i] !== '' ? Number(simuladas[it.i]) : it.nota);
  const lancadas = normais.filter((it) => valor(it) !== null && Number.isFinite(valor(it)));
  const pendentes = normais.filter((it) => !lancadas.includes(it));
  const contrib = (it) => (Math.min(valor(it), it.vale) / it.vale) * it.peso;

  const somaLancadas = lancadas.reduce((s, it) => s + contrib(it), 0);
  const pesoLancadas = lancadas.reduce((s, it) => s + it.peso, 0);
  const pesoPendente = pendentes.reduce((s, it) => s + it.peso, 0);

  const garantida = (somaLancadas / pesoTotal) * 10 + bonus; // pendentes contam zero
  const parcial = pesoLancadas ? (somaLancadas / pesoLancadas) * 10 + bonus : null; // ritmo atual
  const completa = pendentes.length === 0;
  const media = completa ? garantida : null;

  // Quanto precisa, em média (0 a 10), nas que faltam para aprovar direto
  let precisa = null;
  if (!completa) {
    const falta = regra.mediaAprovacao - garantida;
    precisa = falta <= 0 ? 0 : (falta / 10) * (pesoTotal / pesoPendente) * 10;
  }

  let situacao = 'andamento';
  let notaFinalNecessaria = null;
  if (completa) {
    if (media >= regra.mediaAprovacao) situacao = 'aprovada';
    else if (media < (regra.mediaMinimaFinal ?? 0)) situacao = 'reprovada';
    else {
      situacao = 'final';
      notaFinalNecessaria = Math.max(0, 2 * regra.mediaFinal - media);
      if (notaFinalNecessaria > 10) situacao = 'reprovada';
    }
  } else if (precisa !== null && precisa > 10) situacao = 'risco';

  return {
    vazio: false,
    media: media === null ? null : arred(media),
    garantida: arred(garantida),
    parcial: parcial === null ? null : arred(parcial),
    precisa: precisa === null ? null : arred(precisa),
    notaFinalNecessaria: notaFinalNecessaria === null ? null : arred(notaFinalNecessaria),
    bonus: arred(bonus),
    pendentes: pendentes.length,
    lancadas: lancadas.length,
    situacao,
  };
}

/**
 * Nota mínima nas avaliações que faltam, em dois alvos:
 *  - aprovar direto (média de aprovação);
 *  - não reprovar: chegar à final com chance de fechar a média da final
 *    tirando no máximo 10 nela, e acima da média mínima para ir à final
 *    (regra.mediaMinimaFinal, padrão 0 = sem corte).
 * "media" é a média (0 a 10) que precisa tirar em cada pendente; "porItem"
 * traduz isso em pontos de cada avaliação (mesma proporção em todas).
 * possivel = false quando nem 10 em tudo alcança o alvo.
 */
export function notaMinima(itens, regra = { mediaAprovacao: 7, mediaFinal: 5 }, simuladas = {}) {
  const r = calcularMedia(itens, regra, simuladas);
  if (r.vazio) return { vazio: true };
  const mediaMinimaFinal = regra.mediaMinimaFinal ?? 0;
  const alvoNaoReprovar = Math.max(mediaMinimaFinal, 2 * regra.mediaFinal - 10);

  const valor = (it, i) => (simuladas[i] !== undefined && simuladas[i] !== '' ? Number(simuladas[i]) : it.nota);
  const pendentes = itens
    .map((it, i) => ({ ...it, i }))
    .filter((it) => !it.bonus && !(valor(it, it.i) !== null && Number.isFinite(valor(it, it.i))));
  const pesoTotal = itens.filter((it) => !it.bonus).reduce((s, it) => s + it.peso, 0);
  const pesoPendente = pendentes.reduce((s, it) => s + it.peso, 0);
  // garantida sem arredondar (o arredondamento de calcularMedia distorce a conta)
  const bonus = itens.filter((it) => it.bonus && it.nota !== null).reduce((s, it) => s + it.nota, 0);
  const garantida = (itens
    .map((it, i) => ({ ...it, i }))
    .filter((it) => !it.bonus && !pendentes.some((p) => p.i === it.i))
    .reduce((s, it) => s + (Math.min(valor(it, it.i), it.vale) / it.vale) * it.peso, 0) / pesoTotal) * 10 + bonus;

  const alvo = (media) => {
    if (r.media !== null) return { media: null, possivel: r.media >= media, porItem: [] };
    const y = Math.max(0, ((media - garantida) * pesoTotal) / pesoPendente);
    return {
      media: arred(y),
      possivel: y <= 10 + 1e-9,
      porItem: pendentes.map((it) => ({ i: it.i, nome: it.nome, origem: it.origem ?? null, vale: it.vale, pontos: arred(Math.min(y, 10) * it.vale / 10) })),
    };
  };

  const aprovar = alvo(regra.mediaAprovacao);
  const naoReprovar = alvo(alvoNaoReprovar);
  // Se tirar só o mínimo para não reprovar, quanto precisará na final
  const mediaNoMinimo = r.media ?? alvoNaoReprovar;
  naoReprovar.alvo = arred(alvoNaoReprovar);
  naoReprovar.finalPrecisa = mediaNoMinimo >= regra.mediaAprovacao ? null : arred(Math.max(0, 2 * regra.mediaFinal - mediaNoMinimo));
  return { vazio: false, completa: r.media !== null, media: r.media, garantida: r.garantida, aprovar, naoReprovar };
}

/** Valor que representa a cadeira/módulo agora: a média fechada ou, se faltam notas, o ritmo atual. */
export function mediaAtual(r) {
  if (!r || r.vazio) return null;
  if (r.media !== null) return { valor: r.media, fechada: true };
  if (r.parcial !== null) return { valor: r.parcial, fechada: false };
  return null;
}

/**
 * Média geral = média simples dos módulos. Cada módulo vale o próprio
 * resultado (se tiver notas lançadas direto nele) ou a média das suas
 * cadeiras que já têm nota.
 * @param {Array<{id:string, nome:string, proprio:{valor:number,fechada:boolean}|null, cadeiras:Array<{valor:number,fechada:boolean}|null>}>} modulos
 */
export function mediaGeral(modulos) {
  const porModulo = modulos.map((mod) => {
    if (mod.proprio) return { id: mod.id, nome: mod.nome, valor: mod.proprio.valor, fechada: mod.proprio.fechada };
    const cs = mod.cadeiras.filter(Boolean);
    if (!cs.length) return { id: mod.id, nome: mod.nome, valor: null, fechada: false };
    return { id: mod.id, nome: mod.nome, valor: arred(cs.reduce((s, c) => s + c.valor, 0) / cs.length), fechada: cs.every((c) => c.fechada) };
  });
  const com = porModulo.filter((x) => x.valor !== null);
  return {
    valor: com.length ? arred(com.reduce((s, x) => s + x.valor, 0) / com.length) : null,
    fechada: com.length > 0 && com.length === porModulo.length && com.every((x) => x.fechada),
    modulos: porModulo,
  };
}

/**
 * Nota do MÓDULO (regra da UPE no 1M):
 *   módulo = (média das provas do módulo + média das práticas das cadeiras) / 2
 * "Provas do módulo" = itens lançados direto no módulo (PIs, seminário),
 * com vale/peso como numa cadeira. Cada cadeira vale a própria média
 * (soma de pontos ou média simples, como em calcularMedia) e entra com o
 * mesmo peso que as outras. Se só uma das partes tiver itens, ela vale 100%.
 *
 * Devolve uma lista única de itens com pesos já proporcionais, para usar
 * direto em calcularMedia e notaMinima (a regra de aprovação passa a ser
 * a do módulo). Cadeiras sem item na calculadora ficam fora (incluida=false).
 * @param {Array} proprios  itens do módulo
 * @param {Array<{id:string, nome:string, itens:Array}>} cadeiras
 */
export function combinarModulo(proprios, cadeiras) {
  const pesoDe = (lista) => lista.filter((it) => !it.bonus).reduce((s, it) => s + it.peso, 0);
  const comItens = cadeiras.filter((c) => pesoDe(c.itens) > 0);
  const pesoProprio = pesoDe(proprios);
  const partes = (pesoProprio > 0 ? 1 : 0) + (comItens.length ? 1 : 0);
  if (!partes) return { itens: [], cadeiras: cadeiras.map((c) => ({ id: c.id, nome: c.nome, incluida: false })) };
  const fatiaParte = 1 / partes;
  const BASE = 100; // escala só para os pesos não ficarem minúsculos

  const escalar = (lista, fatia, origem) => {
    const total = pesoDe(lista);
    return lista.map((it) => {
      const f = (fatia * BASE) / total;
      // bônus soma direto na média da parte; no módulo entra proporcional à fatia
      return it.bonus
        ? { ...it, origem, nota: it.nota === null ? null : arred(it.nota * fatia * 1e6) / 1e6 }
        : { ...it, origem, peso: it.peso * f };
    });
  };

  const itens = [];
  if (pesoProprio > 0) itens.push(...escalar(proprios, fatiaParte, null));
  comItens.forEach((c) => itens.push(...escalar(c.itens, fatiaParte / comItens.length, c.nome)));
  return {
    itens,
    pesoModulo: pesoProprio > 0 ? arred(fatiaParte * 100) : 0,
    pesoCadeiras: comItens.length ? arred(fatiaParte * 100) : 0,
    cadeiras: cadeiras.map((c) => ({ id: c.id, nome: c.nome, incluida: comItens.includes(c) })),
  };
}
