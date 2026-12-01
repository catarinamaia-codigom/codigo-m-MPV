// Cadência do Método Código M: Planejar · Aula · Estudar (com Fixação) · Revisar.
// Regras puras (sem tela, sem rede, sem IA): o que mostrar em destaque, onde a
// estudante parou, a fila de dúvidas, as tentativas de uma questão e as
// retomadas com o motivo. Tudo calculado com os dados locais.

import { diasEntre, formatoCurto } from '../util/datas.js';
import { nomeCadeira } from '../dados/consultas.js';
import { mesmoAssunto } from './dominio.js';

export const MOMENTOS = [
  { id: 'planejar', nome: 'Planejar' },
  { id: 'aula', nome: 'Aula' },
  { id: 'estudar', nome: 'Estudar' },
  { id: 'revisar', nome: 'Revisar' },
];
export const FINALIDADES = [
  { id: 'fixacao', nome: 'Fixação' },
  { id: 'retomada', nome: 'Retomada' },
];
export const FORMATOS = [
  { id: 'questao', nome: 'Questão' },
  { id: 'flashcard', nome: 'Flashcard' },
  { id: 'tutor', nome: 'Tutor' },
  { id: 'caso', nome: 'Caso clínico' },
  { id: 'pergunta', nome: 'Pergunta ativa' },
];

const minutos = (hhmm) => {
  const [h, m] = String(hhmm || '').split(':').map(Number);
  return Number.isFinite(h) ? h * 60 + (Number.isFinite(m) ? m : 0) : null;
};
const daqui = (x, cadeiraId, assunto) => x.cadeiraId === cadeiraId && mesmoAssunto(x.assunto, assunto);
const rotaAssunto = (cadeiraId, assunto) => `#/cadeiras/${encodeURIComponent(cadeiraId)}/${encodeURIComponent(assunto)}`;
export const rotaEstudar = (cadeiraId, assunto) => `#/estudar/${encodeURIComponent(cadeiraId)}/${encodeURIComponent(assunto)}`;
export const rotaAula = (aulaId) => `#/aula/${encodeURIComponent(aulaId)}`;

/** Aula acontecendo agora (de 15 min antes do início até o fim). agora = "HH:MM". */
export function aulaAgora(m, agora) {
  const t = minutos(agora);
  if (t === null) return null;
  return (
    m.aulas
      .filter((a) => a.data === m.hoje && a.inicio && a.cadeiraId)
      .find((a) => {
        const ini = minutos(a.inicio);
        const fim = minutos(a.fim) ?? ini + 60;
        return t >= ini - 15 && t <= fim;
      }) ?? null
  );
}

/** Sessão aberta ou pausada mais recente: o ponto de continuidade. */
export const sessaoAberta = (m) => (m.sessoes ?? []).find((s) => s.estado === 'aberta') ?? (m.sessoes ?? []).find((s) => s.estado === 'pausada') ?? null;

/** Último ponto de um assunto (sessão mais recente dele, aberta ou não). */
export const pontoDoAssunto = (m, cadeiraId, assunto) => (m.sessoes ?? []).find((s) => daqui(s, cadeiraId, assunto)) ?? null;

/** Estudos planejados para hoje (ou antes) ainda abertos. */
export function estudoPlanejado(m) {
  const sessao = (m.sessoes ?? []).find((s) => s.estado === 'planejada' && s.proximaData && s.proximaData <= m.hoje);
  if (sessao) return { cadeiraId: sessao.cadeiraId, assunto: sessao.assunto, data: sessao.proximaData, sessaoId: sessao.id };
  const e = m.estudos.find((x) => !x.feito && x.data && x.data <= m.hoje && x.cadeiraId && x.assunto && (x.tipo || 'Estudo') === 'Estudo');
  return e ? { cadeiraId: e.cadeiraId, assunto: e.assunto, data: e.data, estudoId: e.id } : null;
}

const NOME_ACAO = { aula: 'Entrar na aula', estudar: 'Estudar', fixacao: 'Fazer fixação', revisar: 'Revisar', planejar: 'Planejar' };

/**
 * A ação em destaque na tela Hoje (e as que ficam visíveis ao lado).
 * Aula em andamento vence tudo; sessão aberta vira "Continuar de onde parei";
 * depois estudo planejado, retomada e sugestão — sempre com o motivo.
 */
export function acaoEmDestaque(m, agora, { sugestoes = [], retomadas: rets = [] } = {}) {
  const lista = [];
  const aula = aulaAgora(m, agora);
  if (aula) {
    lista.push({
      tipo: 'aula', acao: NOME_ACAO.aula, cadeiraId: aula.cadeiraId, assunto: aula.assunto, aulaId: aula.id, rota: rotaAula(aula.id),
      motivo: `Aula de ${nomeCadeira(m, aula.cadeiraId)} ${aula.inicio}${aula.fim ? `–${aula.fim}` : ''}${aula.local ? ` · ${aula.local}` : ''}.`,
    });
  }
  const sessao = sessaoAberta(m);
  if (sessao) {
    const proxima = NOME_ACAO[sessao.proximaAcao] ?? NOME_ACAO[sessao.momento] ?? 'Continuar';
    lista.push({
      tipo: 'continuar', acao: 'Continuar de onde parei', cadeiraId: sessao.cadeiraId, assunto: sessao.assunto, sessaoId: sessao.id,
      rota: sessao.momento === 'aula' && sessao.aulaId ? rotaAula(sessao.aulaId) : rotaEstudar(sessao.cadeiraId, sessao.assunto),
      motivo: `Você parou em ${MOMENTOS.find((x) => x.id === sessao.momento)?.nome ?? 'Estudar'}${sessao.objetivo ? ` (${sessao.objetivo})` : ''}. Próximo passo: ${proxima}.`,
    });
  }
  const plano = estudoPlanejado(m);
  if (plano) {
    lista.push({
      tipo: 'estudar', acao: 'Estudar', cadeiraId: plano.cadeiraId, assunto: plano.assunto, rota: rotaEstudar(plano.cadeiraId, plano.assunto),
      motivo: plano.data < m.hoje ? `Estudo planejado para ${formatoCurto(plano.data)} e ainda não feito.` : 'Estudo planejado para hoje.',
    });
  }
  if (rets[0]) lista.push({ tipo: 'revisar', acao: 'Revisar', cadeiraId: rets[0].cadeiraId, assunto: rets[0].assunto, rota: rets[0].rota, motivo: rets[0].motivo });
  if (sugestoes[0]) {
    const s = sugestoes[0];
    lista.push({ tipo: momentoDaSugestao(s), acao: s.titulo, cadeiraId: s.cadeiraId, assunto: s.assunto, rota: s.cadeiraId ? rotaEstudar(s.cadeiraId, s.assunto) : '#/inicio', motivo: s.motivo });
  }
  if (!lista.length) lista.push({ tipo: 'planejar', acao: 'Planejar', cadeiraId: '', assunto: '', rota: '#/inicio', motivo: 'Nada pendente agora: escolha uma aula ou reserve um bloco de estudo.' });
  // Uma recomendação repetida para o mesmo compromisso aparece uma vez
  const vistas = new Set();
  const unicas = lista.filter((a) => {
    const k = `${a.cadeiraId}|${String(a.assunto).toLowerCase()}`;
    if (a.cadeiraId && vistas.has(k)) return false;
    vistas.add(k);
    return true;
  });
  return { destaque: unicas[0], outras: unicas.slice(1, 4), aula: unicas.find((a) => a.tipo === 'aula') ?? null };
}

/** Em que momento a sugestão por regras se encaixa (para agrupar na tela Hoje). */
export function momentoDaSugestao(s) {
  if (s.regra === 'preleitura' || s.regra === 'avaliacao') return 'planejar';
  if (s.regra === 'retomada') return 'revisar';
  return 'estudar';
}

/** Sugestões e retomadas agrupadas por momento, sem repetir o mesmo assunto. */
export function agruparPorMomento(sugestoes, rets) {
  const grupos = { planejar: [], estudar: [], revisar: [] };
  const vistas = new Set();
  const por = (x) => `${x.cadeiraId}|${String(x.assunto).toLowerCase()}`;
  for (const r of rets) if (!vistas.has(`r|${por(r)}|${r.formato}`)) vistas.add(`r|${por(r)}|${r.formato}`) && grupos.revisar.push(r);
  for (const s of sugestoes) {
    if (vistas.has(por(s))) continue;
    vistas.add(por(s));
    grupos[momentoDaSugestao(s)].push(s);
  }
  return grupos;
}

// ── Dúvidas ────────────────────────────────────────────────────────────

const ORDEM_FILA = ['lacuna', 'conceito', 'aprofundamento', 'curiosidade', ''];
const ORDEM_PRIORIDADE = { alta: 0, media: 1, '': 2, baixa: 3 };

/**
 * Fila de dúvidas da sessão de estudo: abertas primeiro, pela fila escolhida
 * (lacuna, conceito, aprofundamento, curiosidade, sem classificação — que
 * continua visível), depois prioridade e as mais novas.
 */
export function filaDeDuvidas(duvidas, { ordem = ORDEM_FILA } = {}) {
  const pos = (f) => {
    const i = ordem.indexOf(f);
    return i < 0 ? ordem.length : i;
  };
  return [...duvidas].sort((a, b) =>
    Number(a.sanada) - Number(b.sanada)
    || Number(b.andamento === 'Em estudo') - Number(a.andamento === 'Em estudo')
    || pos(a.fila) - pos(b.fila)
    || (ORDEM_PRIORIDADE[a.prioridade] ?? 2) - (ORDEM_PRIORIDADE[b.prioridade] ?? 2)
    || String(b.criada).localeCompare(String(a.criada)));
}

/** "mm:ss" ou "h:mm:ss" (minuto do áudio de uma dúvida). */
export function minutoAudio(ms) {
  if (ms === null || ms === undefined || !Number.isFinite(Number(ms))) return '';
  const s = Math.floor(Number(ms) / 1000);
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(h ? 2 : 1, '0');
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
}

// ── Produção (resumativo) ──────────────────────────────────────────────

/**
 * Etapas da produção seguindo o roteiro atual da Config. Textos de passos
 * que saíram do roteiro continuam no fim (nada se perde ao mudar o roteiro).
 */
export function etapasComRoteiro(etapas, roteiro) {
  const chave = (s) => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().trim();
  const mapa = new Map(etapas.map(([p, t]) => [chave(p), [p, t]]));
  const saida = roteiro.map((p) => [p, mapa.get(chave(p))?.[1] ?? '']);
  for (const [p, t] of etapas) if (!roteiro.some((r) => chave(r) === chave(p)) && String(t).trim()) saida.push([p, t]);
  return saida;
}

// ── Questões: capturas, tentativas e contagem ──────────────────────────

/** Tentativas de uma questão capturada, da mais antiga para a mais nova (evolução). */
export const tentativasDe = (m, capturaId) =>
  m.questoes.filter((q) => q.capturaId === capturaId).sort((a, b) => a.data.localeCompare(b.data) || a.id.localeCompare(b.id));

/** Cada linha de Questões é uma resolução deliberada. Capturar, abrir, gerar dúvida ou cartão não conta. */
export const totalResolvidas = (m) => m.questoes.length;

/**
 * Guarda contra gravar duas vezes a mesma resolução (duplo clique ou nova
 * tentativa de salvar depois de um erro que na verdade gravou). A chave é o
 * id da tentativa, criado quando ela começa.
 */
export function umaVez() {
  const feitos = new Set();
  return async (chave, gravar) => {
    if (feitos.has(chave)) return false;
    feitos.add(chave);
    try {
      await gravar();
      return true;
    } catch (e) {
      feitos.delete(chave); // não gravou: pode tentar de novo
      throw e;
    }
  };
}

/** Resultado no método da Catarina: chute certo conta como "Chutou". */
export const resultadoTentativa = (correta, certeza) => (!correta ? 'Errou' : certeza === 'chute' ? 'Chutou' : 'Acertou');
const CONFIANCA = { sei: 5, acho: 3, chute: 1 };

/** Linha de Questões para uma tentativa de questão capturada (conta 1). */
export function linhaTentativa({ id, hoje, captura, resposta, correta, certeza = 'acho', motivos = [], correcao = '', momento = 'estudar', finalidade = 'fixacao', sessaoId = '' }) {
  return {
    id, data: hoje, cadeira_id: captura.cadeiraId, assunto: captura.assunto,
    fonte: [captura.origem, captura.prova, captura.pagina ? `p. ${captura.pagina}` : '', captura.numero ? `q. ${captura.numero}` : ''].filter(Boolean).join(' · '),
    resultado: resultadoTentativa(correta, certeza), confianca: String(CONFIANCA[certeza] ?? 3), motivos: motivos.join('; '), obs: '', imagem: captura.imagem || '',
    momento, finalidade, formato: 'questao', captura_id: captura.id, resposta, correcao, sessao_id: sessaoId,
  };
}

// ── Retomadas (Revisar) ────────────────────────────────────────────────

/**
 * O que retomar agora, cada item com o motivo:
 * • questão capturada errada ou chutada (ou certa com confiança baixa) há alguns dias e não refeita;
 * • cartões vencidos;
 * • dúvida sanada há tempo, ainda sem retomada (pergunta ativa com tutor);
 * • resumativo concluído há tempo, sem retomada (caso ou pergunta ativa).
 * Os intervalos vêm da Config (grupo "retomada").
 */
export function retomadas(m, { vencidos = 0 } = {}) {
  const cfg = m.config?.retomada ?? { erro: 3, chute: 2, duvida: 7, producao: 7 };
  const itens = [];
  const ultimaRetomada = (refId) => (m.atividades ?? []).find((a) => a.refId === refId && a.finalidade === 'retomada');

  // Questões capturadas: a última tentativa decide
  for (const c of m.capturas ?? []) {
    if (c.arquivada) continue;
    const t = tentativasDe(m, c.id);
    const ultima = t.at(-1);
    if (!ultima) continue;
    const dias = diasEntre(ultima.data, m.hoje);
    const baixa = ultima.confianca <= 2;
    let motivo = '';
    if (ultima.resultado === 'Errou' && dias >= cfg.erro) motivo = `Você errou esta questão ${ultima.finalidade === 'fixacao' ? 'na fixação ' : ''}em ${formatoCurto(ultima.data)}${ultima.motivos.length ? ` (${ultima.motivos.join(', ')})` : ''}. Refaça sem ver a resposta anterior.`;
    else if ((ultima.resultado === 'Chutou' || (ultima.resultado === 'Acertou' && baixa)) && dias >= cfg.chute) {
      motivo = `Você acertou ${ultima.resultado === 'Chutou' ? 'por chute' : 'com pouca certeza'} e marcou baixa confiança${ultima.finalidade === 'fixacao' ? ' na fixação' : ''}. Vale confirmar que aprendeu.`;
    }
    if (!motivo) continue;
    itens.push({ id: `q:${c.id}`, formato: 'questao', cadeiraId: c.cadeiraId, assunto: c.assunto, refAba: 'Capturas', refId: c.id, motivo, peso: ultima.resultado === 'Errou' ? 80 : 70, rota: `#/revisar/questao/${encodeURIComponent(c.id)}` });
  }

  if (vencidos) itens.push({ id: 'cartoes', formato: 'flashcard', cadeiraId: '', assunto: '', motivo: `${vencidos} ${vencidos === 1 ? 'cartão vencido' : 'cartões vencidos'} pela revisão espaçada (FSRS).`, peso: 60 + Math.min(20, vencidos), rota: '#/metodo' });

  for (const d of m.duvidas ?? []) {
    if (!d.sanada || !d.sanadaEm || d.de) continue;
    const dias = diasEntre(d.sanadaEm, m.hoje);
    const ret = ultimaRetomada(d.id);
    if (dias < cfg.duvida || (ret && diasEntre(ret.data, m.hoje) < cfg.duvida)) continue;
    itens.push({ id: `d:${d.id}`, formato: 'pergunta', cadeiraId: d.cadeiraId, assunto: d.assunto, refAba: 'Duvidas', refId: d.id, motivo: `Você sanou esta dúvida em ${formatoCurto(d.sanadaEm)}: explique de novo sem consultar (pergunta ativa com tutor).`, peso: 50, rota: `#/revisar/duvida/${encodeURIComponent(d.id)}`, titulo: d.pergunta });
  }

  for (const p of m.producoes ?? []) {
    if (p.estado !== 'concluida') continue;
    const desde = String(p.atualizada).slice(0, 10);
    const ret = ultimaRetomada(p.id);
    if (diasEntre(desde, m.hoje) < cfg.producao || (ret && diasEntre(ret.data, m.hoje) < cfg.producao)) continue;
    itens.push({ id: `p:${p.id}`, formato: 'caso', cadeiraId: p.cadeiraId, assunto: p.assunto, refAba: 'Producoes', refId: p.id, motivo: `Seu resumativo de ${p.assunto} foi concluído em ${formatoCurto(desde)}: recupere de memória com um caso ou pergunta.`, peso: 45, rota: `#/revisar/producao/${encodeURIComponent(p.id)}` });
  }
  return itens.sort((a, b) => b.peso - a.peso);
}

/** Ponto onde parei num assunto, em texto (para o topo de Estudar). */
export function textoOndeParei(m, cadeiraId, assunto) {
  const s = pontoDoAssunto(m, cadeiraId, assunto);
  if (!s) return '';
  const quando = String(s.atualizada).slice(0, 10);
  const momento = MOMENTOS.find((x) => x.id === s.momento)?.nome ?? 'Estudar';
  return `${momento} em ${formatoCurto(quando)}${s.objetivo ? ` · objetivo: ${s.objetivo}` : ''}${s.proximaAcao ? ` · próximo: ${NOME_ACAO[s.proximaAcao] ?? s.proximaAcao}` : ''}`;
}

export { rotaAssunto };
