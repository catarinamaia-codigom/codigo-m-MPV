// BANCO DE QUESTÕES (Mediciner) — janela grande, aberta pelo assunto, pela
// tela Questões ou pelo "Rever questão" de uma dúvida.
//
// 1. Sugere temas pelas palavras das suas dúvidas do assunto (dá para procurar outro).
// 2. Lista as questões do tema, com a origem (R1, R3, ENARE/ENAMED, Revalida,
//    banca, ano e caderno). Ver não gasta a cota.
// 3. Você resolve aqui; responder gasta 1 da cota e traz o gabarito com os
//    comentários. Toda questão respondida entra na aba Questões.
// 4. Errou: vira dúvida no caderno (com "Rever questão") e a cópia completa
//    vai para a aba BancoErros (regra da Mediciner: só depois de resolvida).

import { esc } from '../util/texto.js';
import { icone } from '../ui/icones.js';
import { abrirModal, fecharModal, aviso, copiar, vazio } from '../ui/componentes.js';
import { adicionar, atualizar, avisarMudanca, novoId, emSimulacao, viaPortal, lerSobDemanda } from '../dados/dataSource.js';
import { nomeCadeira, periodoPorExtenso } from '../dados/consultas.js';
import { assuntosDaCadeira } from '../regras/dominio.js';
import * as api from '../dados/mediciner.js';
import {
  ORIGENS, CERTEZAS, letra, origemQuestao, achatarTaxonomia, sugerirTemas, procurarTemas, palavrasChave, textosDoAssunto,
  assuntoTemTema, juntarRepetidas, linhaQuestao, linhaDuvidaDoErro, copiaParaRever, lerCopia, promptTutorQuestao, resultadoDe, usoDe,
} from '../regras/bancoQuestoes.js';
import { papelAtual } from '../dados/arquivos.js';
import { blocoNotas, ligarNotas } from '../ui/notasRapidas.js';

export const TIPO_APROFUNDAMENTO = 'Aprofundamento e resolução de questão';

let s = null; // estado da janela aberta
const copias = new Map(); // id da linha em Questões -> cópia (rever sem reler a planilha)

const texto = (t) => esc(String(t ?? '')).replace(/\n/g, '<br>');
const corpo = () => document.querySelector('.modal .bq');

/**
 * Pode usar? A Catarina (dona), ou a aluna convidada que tem limite de
 * questões no mês maior que zero (a Catarina muda em Configurações).
 */
export const bancoVisivel = (m) => (viaPortal() ? Number(m?.quem?.limiteQuestoes) > 0 : papelAtual(m).papel === 'dona');

/** Por que não dá para responder (cota acabou), para cada caso. */
const textoAcabou = (u) =>
  !u.aluna ? 'A cota de questões deste mês acabou: dá para ver e listar, mas responder só no mês que vem.'
    : u.geralAcabou ? 'As questões deste mês da conta da Catarina acabaram: responder só no mês que vem. Ver e listar continuam liberados.'
      : `Você chegou ao limite de ${u.cota} questões deste mês (combinado com a Catarina). Ver e listar continuam liberados.`;

/**
 * Contador de uso do mês (vem da Mediciner: GET /consumo/resumo).
 * localMes: quantas o Código M registrou no mês (para conferir).
 */
export function painelUso(u, { localMes } = {}) {
  if (!u) return '';
  const registrou = localMes !== undefined ? ` O Código M registrou <b>${localMes}</b> neste mês.` : '';
  return `<div class="bq-uso bq-uso-${u.situacao}">
    <div class="bq-uso-linha"><b>${u.aluna ? 'Suas questões neste mês' : 'Questões respondidas no mês'}</b><span><b>${u.respondidas}</b> de ${u.cota} · restam <b>${u.saldo}</b></span></div>
    <div class="bq-uso-barra" role="progressbar" aria-valuemin="0" aria-valuemax="${u.cota}" aria-valuenow="${u.respondidas}" aria-label="Questões respondidas no mês"><span style="width:${Math.round(u.fracao * 100)}%"></span></div>
    <p class="meta">${u.aluna
      ? `Limite combinado com a Catarina. Só <b>responder</b> conta; ver, listar e abrir questões não contam.${registrou}`
      : `Só <b>responder</b> gasta questão. Ver, listar e abrir questões contam só como consulta (${u.consultasHoje} hoje · ${u.consultasMes} no mês · limite de ${u.porMinuto} por minuto, sem limite no mês).${registrou}`}</p>
    ${u.situacao === 'pouco' ? `<p class="bq-uso-alerta">${icone('alerta', 'ic-mini')} Restam poucas questões neste mês.</p>` : u.situacao === 'acabou' ? `<p class="bq-uso-alerta">${icone('alerta', 'ic-mini')} ${esc(textoAcabou(u))}</p>` : ''}
  </div>`;
}

/** Abre o banco de questões. cadeiraId/assunto: de onde vêm as palavras-chave. tema: já escolhido (ex.: "mais deste tema"). */
export async function abrirBanco(m, { cadeiraId = '', assunto = '', tema = null, finalidade = '', momento = '' } = {}) {
  s = { m, cadeiraId, assunto, finalidade, momento, nos: [], sugestoes: [], tema, origem: '', lista: [], meta: {}, carregando: false, uso: null, respondidas: new Set(m.questoes.filter((q) => q.bancoId).map((q) => q.bancoId)), vista: 'lista', procura: '' };
  abrirModal('Banco de questões', '<div class="bq"><p class="carregando">Abrindo o banco de questões…</p></div>');
  document.querySelector('.modal')?.classList.add('modal-largo', 'modal-bq');
  if (emSimulacao()) return mensagem('Entre com Google para usar o banco de questões (no modo simulação ele não abre).');
  if (!api.temScript()) return mensagem('Falta ligar o script do Google (Configurações › Banco de questões).');
  try {
    const [est, taxonomia] = await Promise.all([api.estado(), api.temas().catch((e) => ({ erro: e }))]);
    if (!est.ligado) return mensagem(viaPortal() ? 'A Catarina ainda não ligou o banco de questões.' : 'O banco de questões ainda não tem a chave da Mediciner. Guarde a chave em Configurações › Banco de questões.', !viaPortal());
    guardarUso(est);
    if (taxonomia.erro) throw taxonomia.erro;
    s.nos = achatarTaxonomia(taxonomia);
    if (s.tema) s.tema = s.nos.find((n) => n.id === s.tema.id) ?? s.tema; // "mais deste tema": com o caminho
    calcularSugestoes();
    s.tema ??= assuntoTemTema(s.sugestoes, s.assunto) || !s.assunto ? s.sugestoes[0] ?? null : null;
    desenhar();
    if (s.tema) await carregarQuestoes();
  } catch (e) {
    mensagem(e.message);
  }
}

function mensagem(t, comLink = false) {
  const el = corpo();
  if (el) el.innerHTML = `<p class="bq-mensagem">${esc(t)}</p>${comLink ? '<p><a class="btn" href="#/configuracoes" data-fechar>Ir para Configurações</a></p>' : ''}`;
}

function guardarUso(r) {
  s.uso = usoDe(r) ?? s.uso;
}

/** Depois de responder: o contador do mês vem de novo da Mediciner. */
async function atualizarUso() {
  try {
    guardarUso(await api.estado({ fresco: true }));
    desenhar();
  } catch {
    /* fica o número calculado aqui */
  }
}

function calcularSugestoes() {
  s.sugestoes = sugerirTemas(s.nos, palavrasChave(textosDoAssunto(s.m, s.cadeiraId, s.assunto)));
}

async function carregarQuestoes({ mais = false } = {}) {
  if (!s.tema) return;
  s.carregando = true;
  if (!mais) s.lista = [];
  desenhar();
  try {
    const filtros = { [s.tema.filtro]: s.tema.id, ...(s.origem ? { dominio: s.origem } : {}), ...(mais && s.meta.proximo_cursor ? { cursor: s.meta.proximo_cursor } : {}) };
    const { questoes, meta } = await api.questoes(filtros);
    s.lista = juntarRepetidas([...(mais ? s.lista : []), ...questoes]);
    s.meta = meta;
  } catch (e) {
    aviso(e.message);
  }
  s.carregando = false;
  desenhar();
}

// ── Desenho ────────────────────────────────────────────────────────────

function desenhar() {
  const el = corpo();
  if (!el || !s) return;
  if (s.vista === 'questao') el.innerHTML = telaQuestao();
  else el.innerHTML = telaLista();
  ligar(el);
}

const cotaTexto = () => (s.uso ? `<span class="bq-cota" title="Responder gasta 1; ver e listar não gastam">${icone('relogio', 'ic-mini')} restam <b>${s.uso.saldo}</b> de ${s.uso.cota} este mês</span>` : '');
const mesAtual = () => s.m.questoes.filter((q) => q.banco && q.data.startsWith(s.m.hoje.slice(0, 7))).length;

function chipTema(n, ativo) {
  return `<button class="bq-tema ${ativo ? 'ativo' : ''}" data-tema="${esc(n.id)}" data-nivel="${esc(n.nivel)}" title="${esc(n.caminho.join(' › '))}">
    <span>${esc(n.nome)}</span><small>${esc(n.caminho.at(-1) ?? '')}</small></button>`;
}

function telaLista() {
  const { m } = s;
  const achados = s.procura ? procurarTemas(s.nos, s.procura) : [];
  const assuntos = s.cadeiraId ? assuntosDaCadeira(m, s.cadeiraId) : [];
  const semTema = s.assunto && !assuntoTemTema(s.sugestoes, s.assunto);
  return `
    <div class="bq-topo">
      <div class="bq-onde">
        <select data-bq="cadeira" aria-label="Cadeira"><option value="">Todas as cadeiras</option>${m.cadeiras.map((c) => `<option value="${esc(c.id)}" ${c.id === s.cadeiraId ? 'selected' : ''}>${esc(nomeCadeira(m, c.id))}</option>`).join('')}</select>
        <input data-bq="assunto" list="bq-assuntos" value="${esc(s.assunto)}" placeholder="Assunto" aria-label="Assunto">
        <datalist id="bq-assuntos">${assuntos.map((a) => `<option value="${esc(a)}"></option>`).join('')}</datalist>
      </div>
    </div>
    ${painelUso(s.uso, { localMes: mesAtual() })}
    <section class="bq-bloco">
      <h3>Temas parecidos com as suas dúvidas${s.assunto ? ` de <b>${esc(s.assunto)}</b>` : ''}</h3>
      ${semTema ? '<p class="meta bq-nota">O banco é de provas de residência (R1, R3, ENARE/ENAMED e Revalida): não achei um tema com o nome deste assunto. Abaixo, o que mais se parece com as palavras das suas dúvidas — ou procure um tema.</p>' : ''}
      <div class="bq-temas">${s.sugestoes.map((n) => chipTema(n, s.tema?.id === n.id)).join('') || '<span class="meta">Sem sugestões: escreva dúvidas neste assunto ou procure um tema.</span>'}</div>
      <input class="filtro-texto bq-procura" data-bq="procura" type="search" value="${esc(s.procura)}" placeholder="Procurar tema (ex.: insulina, tireoide, choque)" aria-label="Procurar tema">
      ${achados.length ? `<div class="bq-temas">${achados.map((n) => chipTema(n, s.tema?.id === n.id)).join('')}</div>` : s.procura.length >= 2 ? '<p class="meta">Nenhum tema com esse nome.</p>' : ''}
    </section>
    ${s.tema ? `
    <section class="bq-bloco">
      <div class="bq-titulo-lista">
        <h3>${esc(s.tema.nome)} <small class="meta">${esc(s.tema.caminho.join(' › '))}</small></h3>
        <div class="chips" role="group" aria-label="Origem">${[['', 'Todas'], ...ORIGENS.map((o) => [o.id, o.nome])].map(([v, t]) => `<button class="chip ${s.origem === v ? 'ativo' : ''}" data-origem="${esc(v)}" aria-pressed="${s.origem === v}">${esc(t)}</button>`).join('')}</div>
      </div>
      ${s.meta.total !== undefined ? `<p class="meta">${s.meta.total} questões neste tema${s.origem ? ` (${esc(ORIGENS.find((o) => o.id === s.origem)?.nome)})` : ''}.</p>` : ''}
      <div class="bq-lista">${s.lista.map(cartaoQuestao).join('') || (s.carregando ? '' : vazio('Nenhuma questão com esse filtro.'))}</div>
      ${s.carregando ? '<p class="carregando">Buscando questões…</p>' : s.meta.tem_proximo ? '<button class="btn" data-bq="mais">Mais questões</button>' : ''}
    </section>` : ''}`;
}

function cartaoQuestao(q) {
  const feita = s.respondidas.has(q.id);
  return `
    <article class="bq-item ${feita ? 'feita' : ''}">
      <p class="bq-origem"><span class="tag tag-origem">${esc(q.dominio || '')}</span> ${esc([q.instituicao, q.ano].filter(Boolean).join(' · '))}
        ${feita ? '<span class="tag tag-ok">já resolvida</span>' : ''}${q.midias?.length ? ` <span class="meta" title="Tem imagem">${icone('imagem', 'ic-mini')}</span>` : ''}</p>
      <p class="bq-enunciado-curto">${esc(String(q.enunciado).slice(0, 240))}${String(q.enunciado).length > 240 ? '…' : ''}</p>
      <div class="bq-item-pe">
        <span class="meta">${esc(q.prova || '')}${q.tambemEm?.length ? ` · também em ${q.tambemEm.length} caderno${q.tambemEm.length > 1 ? 's' : ''}` : ''}</span>
        <button class="btn ${feita ? '' : 'btn-principal'}" data-resolver="${esc(q.id)}" ${feita ? 'title="Responder de novo gasta mais 1 da cota"' : ''}>${feita ? 'Resolver de novo' : 'Resolver'}</button>
      </div>
    </article>`;
}

/** Enunciado, imagens e alternativas (antes ou depois de responder). */
function blocoQuestao(q, { escolhida = null, res = null } = {}) {
  const coment = new Map((res?.alternativas ?? []).map((a) => [Number(a.id), a]));
  return `
    <p class="bq-origem"><span class="tag tag-origem">${esc(q.dominio || q.origem?.dominio || '')}</span> ${esc([q.instituicao ?? q.origem?.banca, q.ano ?? q.origem?.ano].filter(Boolean).join(' · '))}
      <span class="meta">· ${esc(q.prova ?? q.origem?.caderno ?? '')}</span></p>
    <div class="bq-enunciado">${texto(q.enunciado)}</div>
    ${(q.midias ?? []).map((x) => (typeof x === 'string' ? x : x.url)).filter(Boolean).map((u) => `<a href="${esc(u)}" target="_blank" rel="noopener"><img class="bq-midia" src="${esc(u)}" alt="Imagem da questão" loading="lazy"></a>`).join('')}
    <ol class="bq-alts">${q.alternativas.map((a, i) => {
      const c = coment.get(Number(a.id));
      const certa = res ? Boolean(c?.esta_correta ?? a.correta ?? Number(a.id) === Number(res.alternativa_correta_id)) : false;
      const marcada = Number(a.id) === Number(res ? res.alternativa_selecionada_id : escolhida);
      const classe = res ? (certa ? 'certa' : marcada ? 'errada' : '') : marcada ? 'marcada' : '';
      const comentario = c?.comentario_ia ?? a.comentario ?? '';
      return `<li><button class="bq-alt ${classe}" data-alt="${esc(a.id)}" ${res ? 'disabled' : ''} aria-pressed="${marcada}">
        <b>${letra(i)}</b><span>${esc(a.texto)}${res && marcada ? ' <small>(sua)</small>' : ''}</span>${res && certa ? icone('check', 'ic-mini') : ''}</button>
        ${res && comentario ? `<p class="bq-coment">${texto(comentario)}</p>` : ''}</li>`;
    }).join('')}</ol>`;
}

function blocoIA(ia) {
  if (!ia) return '';
  return `<section class="bq-ia">
    ${ia.resumo ? `<p><b>Resumo:</b> ${texto(ia.resumo)}</p>` : ''}
    ${ia.comentario_geral ? `<p>${texto(ia.comentario_geral)}</p>` : ''}
    ${ia.pontos_chave?.length ? `<p><b>Pontos-chave</b></p><ul>${ia.pontos_chave.map((p) => `<li>${texto(p)}</li>`).join('')}</ul>` : ''}
    ${ia.pegadinhas?.length ? `<p><b>Pegadinhas da banca</b></p><ul>${ia.pegadinhas.map((p) => `<li>${texto(p)}</li>`).join('')}</ul>` : ''}
    ${ia.dica_memorizacao ? `<p class="bq-dica">${icone('lampada', 'ic-mini')} ${texto(ia.dica_memorizacao)}</p>` : ''}
    <p class="meta">Análise da Mediciner (gerada por IA): confira no livro quando for estudar.</p>
  </section>`;
}

function telaQuestao() {
  const q = s.questao;
  const res = s.resolucao;
  if (!res) {
    return `
      <button class="link-botao" data-bq="voltar">${icone('anterior', 'ic-mini')} Voltar à lista</button>
      ${q.anulada ? `<p class="bq-mensagem">Questão anulada pela banca${q.motivo_anulacao ? `: ${esc(q.motivo_anulacao)}` : ''}. Não tem gabarito; escolha outra.</p>` : ''}
      ${blocoQuestao(q, { escolhida: s.escolhida })}
      <div class="bq-responder">
        <div class="chips" role="group" aria-label="Certeza">${CERTEZAS.map((c) => `<button class="chip ${s.certeza === c.id ? 'ativo' : ''}" data-certeza="${c.id}" aria-pressed="${s.certeza === c.id}">${esc(c.nome)}</button>`).join('')}</div>
        ${cotaTexto()}
        <button class="btn btn-principal" data-bq="responder" ${!s.escolhida || q.anulada || s.enviando || s.uso?.situacao === 'acabou' ? 'disabled' : ''}>${s.enviando ? 'Conferindo…' : 'Responder'}</button>
      </div>
      ${s.uso?.situacao === 'acabou' ? `<p class="bq-uso-alerta">${esc(textoAcabou(s.uso))}</p>` : ''}`;
  }
  const resultado = resultadoDe(res.esta_correta, s.certeza);
  const titulo = { Acertou: `${icone('checkCirculo', 'ic-mini')} Acertou!`, Errou: `${icone('fechar', 'ic-mini')} Errou`, Chutou: '? Acertou no chute (conta como erro no seu método)' }[resultado];
  return `
    <button class="link-botao" data-bq="voltar">${icone('anterior', 'ic-mini')} Voltar à lista</button>
    <p class="bq-resultado bq-${resultado.toLowerCase()}">${titulo}</p>
    ${blocoQuestao(q, { res })}
    ${blocoIA(res.comentario_ia)}
    <p class="meta bq-guardado">${s.salvo?.erro ? `<b class="alerta-texto">Não consegui guardar na planilha: ${esc(s.salvo.erro)}</b> <button class="btn-mini" data-bq="guardar">Tentar de novo</button>`
      : s.salvo?.questao ? `${icone('check', 'ic-mini')} Contada em Questões${s.salvo.duvida ? ' · virou dúvida no caderno de dúvidas (com “Rever questão”)' : ''}.` : 'Guardando…'}</p>
    ${resultado === 'Errou' ? '' : s.salvo?.questao && !s.salvo.duvida ? `<button class="btn-mini" data-bq="levar">${icone('duvidas', 'ic-mini')} Levar para o caderno de dúvidas</button>` : ''}
    ${s.salvo?.questao && resultado !== 'Acertou' ? `<div class="bq-motivos"><span class="meta">Por que errei? (opcional)</span>${s.m.config.motivosQuestao.map((mt) => `<button class="chip ${s.motivos.includes(mt) ? 'ativo' : ''}" data-motivo="${esc(mt)}" aria-pressed="${s.motivos.includes(mt)}">${esc(mt)}</button>`).join('')}</div>` : ''}
    <div class="bq-acoes">
      <button class="btn" data-bq="tutor" title="Copia um prompt com a questão e abre o chat da IA">${icone('ia', 'ic-mini')} Estudar com a IA</button>
      <button class="btn" data-bq="cartao">${icone('flashcard', 'ic-mini')} Virar cartão</button>
      <button class="btn btn-principal" data-bq="proxima">Próxima questão ${icone('proximo', 'ic-mini')}</button>
    </div>`;
}

// ── Ações ──────────────────────────────────────────────────────────────

function ligar(el) {
  el.querySelector('[data-bq="cadeira"]')?.addEventListener('change', (e) => {
    s.cadeiraId = e.target.value;
    s.assunto = '';
    calcularSugestoes();
    desenhar();
  });
  el.querySelector('[data-bq="assunto"]')?.addEventListener('change', (e) => {
    s.assunto = e.target.value.trim();
    calcularSugestoes();
    desenhar();
  });
  const procura = el.querySelector('[data-bq="procura"]');
  procura?.addEventListener('input', () => {
    s.procura = procura.value;
    const pos = procura.selectionStart;
    desenhar();
    const novo = corpo()?.querySelector('[data-bq="procura"]');
    novo?.focus();
    novo?.setSelectionRange(pos, pos);
  });
  el.querySelectorAll('[data-tema]').forEach((b) => b.addEventListener('click', () => {
    s.tema = s.nos.find((n) => n.id === b.dataset.tema && n.nivel === b.dataset.nivel) ?? s.tema;
    s.meta = {};
    carregarQuestoes();
  }));
  el.querySelectorAll('[data-origem]').forEach((b) => b.addEventListener('click', () => {
    s.origem = b.dataset.origem;
    s.meta = {};
    carregarQuestoes();
  }));
  el.querySelector('[data-bq="mais"]')?.addEventListener('click', () => carregarQuestoes({ mais: true }));
  el.querySelectorAll('[data-resolver]').forEach((b) => b.addEventListener('click', () => abrirQuestao(b.dataset.resolver)));
  el.querySelector('[data-bq="voltar"]')?.addEventListener('click', () => {
    s.vista = 'lista';
    desenhar();
    corpo()?.closest('.modal')?.scrollTo(0, 0);
  });
  el.querySelectorAll('.bq-alt:not([disabled])').forEach((b) => b.addEventListener('click', () => {
    s.escolhida = Number(b.dataset.alt);
    desenhar();
  }));
  el.querySelectorAll('[data-certeza]').forEach((b) => b.addEventListener('click', () => {
    s.certeza = b.dataset.certeza;
    desenhar();
  }));
  el.querySelector('[data-bq="responder"]')?.addEventListener('click', responderAgora);
  el.querySelector('[data-bq="guardar"]')?.addEventListener('click', guardar);
  el.querySelector('[data-bq="levar"]')?.addEventListener('click', levarParaDuvidas);
  el.querySelectorAll('[data-motivo]').forEach((b) => b.addEventListener('click', () => marcarMotivo(b.dataset.motivo)));
  el.querySelector('[data-bq="tutor"]')?.addEventListener('click', () => estudarComIA(s.m, copiaAtual(), s.cadeiraId, s.assunto));
  el.querySelector('[data-bq="cartao"]')?.addEventListener('click', () => virarCartao(s.m, copiaAtual(), s.cadeiraId, s.assunto));
  el.querySelector('[data-bq="proxima"]')?.addEventListener('click', proxima);
}

function abrirQuestao(id) {
  const q = s.lista.find((x) => x.id === id);
  if (!q) return;
  Object.assign(s, { vista: 'questao', questao: q, resolucao: null, escolhida: null, certeza: 'acho', inicio: Date.now(), salvo: null, motivos: [], enviando: false });
  desenhar();
  corpo()?.closest('.modal')?.scrollTo(0, 0);
}

function proxima() {
  const i = s.lista.findIndex((x) => x.id === s.questao.id);
  const prox = s.lista.slice(i + 1).find((x) => !s.respondidas.has(x.id));
  if (prox) return abrirQuestao(prox.id);
  s.vista = 'lista';
  if (s.meta.tem_proximo) carregarQuestoes({ mais: true });
  else desenhar();
  aviso('Acabaram as questões desta lista. Escolha outro tema ou origem.');
}

async function responderAgora() {
  if (!s.escolhida || s.enviando) return;
  s.enviando = true;
  s.tempoMs = Date.now() - s.inicio;
  desenhar();
  try {
    s.resolucao = await api.responder(s.questao.id, s.escolhida, s.tempoMs);
    s.respondidas.add(s.questao.id);
    if (s.uso) s.uso = { ...s.uso, respondidas: s.uso.respondidas + 1, saldo: Math.max(0, s.uso.saldo - 1) };
  } catch (e) {
    s.enviando = false;
    aviso(e.message);
    desenhar();
    return;
  }
  s.enviando = false;
  desenhar();
  await guardar();
  atualizarUso();
}

const copiaAtual = () => lerCopia(copiaParaRever({ questao: s.questao, resolucao: s.resolucao, certeza: s.certeza }));

/** Grava a questão resolvida (sempre) e, se errou, a cópia e a dúvida. Pode repetir se falhar. */
async function guardar() {
  const { m, questao, resolucao } = s;
  const errou = !resolucao.esta_correta;
  s.salvo = { ...(s.salvo ?? {}), erro: '' };
  try {
    if (!s.salvo.questao) {
      const id = novoId('Q');
      await adicionar('Questoes', {
        ...linhaQuestao({ id, hoje: m.hoje, cadeiraId: s.cadeiraId, assunto: s.assunto, questao, resolucao, certeza: s.certeza, tempoMs: s.tempoMs }),
        // Método: aberto pela Fixação (Estudar) ou pela Retomada (Revisar); fora disso, sem classificação
        momento: s.momento, finalidade: s.finalidade, formato: 'questao',
      }, { silencioso: true });
      s.salvo.questao = id;
    }
    if (errou && !s.salvo.duvida) await guardarErro('Errei');
  } catch (e) {
    s.salvo.erro = e.message;
  }
  desenhar();
  avisarMudanca();
}

/** Cópia em BancoErros + dúvida no caderno. */
async function guardarErro(rotulo) {
  const { m, questao, resolucao } = s;
  const copia = copiaParaRever({ questao, resolucao, certeza: s.certeza });
  if (!s.salvo.copia) {
    await adicionar('BancoErros', { id: novoId('BE'), questao_id: s.salvo.questao, banco_id: questao.id, criado: m.hoje, dados: copia }, { silencioso: true });
    s.salvo.copia = true;
    copias.set(s.salvo.questao, lerCopia(copia));
  }
  const id = novoId('D');
  await adicionar('Duvidas', linhaDuvidaDoErro({ id, hoje: m.hoje, cadeiraId: s.cadeiraId, assunto: s.assunto, questao, resolucao, questaoLinhaId: s.salvo.questao, rotulo }), { silencioso: true });
  s.salvo.duvida = id;
}

async function levarParaDuvidas() {
  try {
    await guardarErro(s.certeza === 'chute' ? 'Chutei' : 'Rever');
    aviso('Questão levada para o caderno de dúvidas.');
  } catch (e) {
    aviso(e.message);
  }
  desenhar();
  avisarMudanca();
}

async function marcarMotivo(motivo) {
  s.motivos = s.motivos.includes(motivo) ? s.motivos.filter((x) => x !== motivo) : [...s.motivos, motivo];
  desenhar();
  try {
    await atualizar('Questoes', s.salvo.questao, { motivos: s.motivos.join('; ') }, { silencioso: true });
  } catch (e) {
    aviso(e.message);
  }
}

// ── Estudar a partir da questão (servem também para "Rever questão") ───

async function estudarComIA(m, copia, cadeiraId, assunto) {
  if (!copia) return;
  const prompt = promptTutorQuestao(copia, { cadeira: cadeiraId ? nomeCadeira(m, cadeiraId) : '', assunto, periodo: periodoPorExtenso(m, cadeiraId) });
  if (await copiar(prompt, 'Prompt com a questão copiado — cole no chat.')) window.open(m.config.iaUrl, '_blank', 'noopener');
}

async function virarCartao(m, copia, cadeiraId, assunto) {
  if (!copia) return;
  const idx = copia.alternativas.findIndex((a) => Number(a.id) === Number(copia.correta));
  const certa = copia.alternativas[idx];
  const { novoCartao } = await import('./formularios.js');
  novoCartao(m, {
    cadeiraId, assunto,
    frente: `${copia.enunciado}\n\n${copia.alternativas.map((a, i) => `${letra(i)}) ${a.texto}`).join('\n')}`,
    verso: [`${letra(idx)}) ${certa?.texto ?? ''}`, certa?.comentario, copia.ia?.dica_memorizacao ? `Dica: ${copia.ia.dica_memorizacao}` : ''].filter(Boolean).join('\n\n'),
    fonte: copia.fonteTexto ?? `Mediciner · ${[copia.origem?.dominio, copia.origem?.banca, copia.origem?.ano].filter(Boolean).join(' · ')}`,
  });
}

// ── Rever uma questão errada (caderno de dúvidas ou tela Questões) ─────

/** Abre a cópia guardada da questão (id da linha em Questões). Não gasta cota. */
export async function reverQuestao(m, questaoLinhaId) {
  abrirModal('Rever questão', '<div class="bq"><p class="carregando">Abrindo a questão…</p></div>');
  document.querySelector('.modal')?.classList.add('modal-largo', 'modal-bq');
  let copia = copias.get(questaoLinhaId);
  if (!copia) {
    try {
      const linha = (await lerSobDemanda('BancoErros')).find((l) => String(l.questao_id) === String(questaoLinhaId));
      copia = linha ? lerCopia(linha.dados) : null;
      if (copia) copias.set(questaoLinhaId, copia);
    } catch (e) {
      corpo().innerHTML = `<p class="bq-mensagem">${esc(e.message)}</p>`;
      return;
    }
  }
  if (!copia) {
    corpo().innerHTML = '<p class="bq-mensagem">Não achei a cópia desta questão na aba BancoErros da planilha.</p>';
    return;
  }
  const q = m.questoes.find((x) => x.id === questaoLinhaId);
  const cadeiraId = q?.cadeiraId ?? '';
  const assunto = q?.assunto ?? '';
  rever(m, { copia, cadeiraId, assunto, questaoLinhaId });
}

/**
 * Rever: primeiro a questão SEM gabarito para responder de novo; depois o
 * gabarito, a comparação com a primeira vez, a análise e um espaço de notas e
 * materiais de aprofundamento (ficam num subtópico à parte nos materiais).
 */
function rever(m, { copia, cadeiraId, assunto, questaoLinhaId, nova = null }) {
  const temAlternativas = copia.alternativas?.length > 1;
  if (temAlternativas && nova === null) {
    corpo().innerHTML = `
      <p class="bq-resultado bq-rever">${icone('questoes', 'ic-mini')} Responda de novo, sem olhar o gabarito.</p>
      ${blocoQuestao({ ...copia, midias: copia.midias })}
      <div class="bq-acoes"><button class="btn" data-rv="pular">Só ver o gabarito</button></div>`;
    corpo().querySelectorAll('[data-alt]').forEach((b) => b.addEventListener('click', () => rever(m, { copia, cadeiraId, assunto, questaoLinhaId, nova: b.dataset.alt })));
    corpo().querySelector('[data-rv="pular"]').addEventListener('click', () => rever(m, { copia, cadeiraId, assunto, questaoLinhaId, nova: '' }));
    return;
  }
  const res = {
    alternativa_selecionada_id: nova || copia.marcada, alternativa_correta_id: copia.correta,
    alternativas: copia.alternativas.map((a) => ({ id: a.id, esta_correta: a.correta, comentario_ia: a.comentario })),
  };
  const foco = copia.taxonomia?.focos?.[0];
  const idx = (id) => copia.alternativas.findIndex((a) => String(a.id) === String(id));
  const L = (i) => (i >= 0 ? letra(i) : '—');
  const marcou = L(idx(copia.marcada));
  const gabarito = L(idx(copia.correta));
  const acertou = String(copia.marcada) === String(copia.correta);
  const agora = nova ? String(nova) === String(copia.correta) : null;
  const resumo = nova
    ? `${agora ? icone('check', 'ic-mini') : icone('fechar', 'ic-mini')} Agora você marcou ${L(idx(nova))} e ${agora ? 'acertou' : 'errou'} (gabarito ${gabarito}). Na primeira vez: ${marcou}${acertou ? ', certa' : ''}.`
    : acertou ? `? Você marcou ${marcou} e acertou${copia.certeza === 'chute' ? ' no chute' : ''}: vale rever o porquê.` : `${icone('fechar', 'ic-mini')} Você marcou ${marcou}; o gabarito é ${gabarito}.`;
  corpo().innerHTML = `
    <p class="bq-resultado ${nova ? (agora ? 'bq-acertou' : 'bq-errou') : acertou ? 'bq-chutou' : 'bq-errou'}">${resumo}</p>
    ${blocoQuestao({ ...copia, midias: copia.midias }, { res })}
    ${blocoIA(copia.ia)}
    <section class="bq-estudo">
      <h3>${icone('anotacao', 'ic-mini')} Nota de estudo desta questão</h3>
      ${blocoNotas(m, { cadeiraId, assunto, refAba: 'Questoes', refId: questaoLinhaId }, { vazioTexto: 'O que faltou saber, a regra que resolve, um link… Enter salva.' })}
      <button class="btn-mini" data-rv="material">${icone('materiais', 'ic-mini')} + Material de aprofundamento (link, vídeo, PDF)</button>
    </section>
    <div class="bq-acoes">
      ${nova !== null && temAlternativas ? '<button class="btn" data-rv="denovo">Responder de novo</button>' : ''}
      <button class="btn" data-rv="tutor">${icone('ia', 'ic-mini')} Estudar com a IA</button>
      <button class="btn" data-rv="cartao">${icone('flashcard', 'ic-mini')} Virar cartão</button>
      ${foco ? `<button class="btn btn-principal" data-rv="mais">Mais questões de ${esc(foco[1])}</button>` : ''}
    </div>`;
  ligarNotas(corpo(), m);
  corpo().querySelector('[data-rv="denovo"]')?.addEventListener('click', () => rever(m, { copia, cadeiraId, assunto, questaoLinhaId }));
  corpo().querySelector('[data-rv="material"]').addEventListener('click', async () => {
    const { novoMaterial } = await import('./formularios.js');
    novoMaterial(m, { cadeiraId, assunto, tipo: TIPO_APROFUNDAMENTO });
  });
  corpo().querySelector('[data-rv="tutor"]').addEventListener('click', () => estudarComIA(m, copia, cadeiraId, assunto));
  corpo().querySelector('[data-rv="cartao"]').addEventListener('click', () => virarCartao(m, copia, cadeiraId, assunto));
  corpo().querySelector('[data-rv="mais"]')?.addEventListener('click', () => {
    fecharModal();
    abrirBanco(m, { cadeiraId, assunto, tema: { id: foco[0], nome: foco[1], nivel: 'foco', filtro: 'foco_id', caminho: [] } });
  });
}

/**
 * Questão registrada à mão (com enunciado e alternativas colados): rever do
 * mesmo jeito, sem gabarito primeiro.
 */
export function reverQuestaoPropria(m, q) {
  abrirModal('Rever questão', '<div class="bq"></div>');
  document.querySelector('.modal')?.classList.add('modal-largo', 'modal-bq');
  const letraDe = (t) => String(t ?? '').trim().charAt(0).toUpperCase();
  const posicao = (t) => q.alternativas.findIndex((a, i) => (letraDe(a) || letra(i)) === letraDe(t)) + 1; // ids 1, 2, 3…
  const correta = posicao(q.gabarito);
  const alternativas = q.alternativas.map((t, i) => ({ id: i + 1, texto: String(t).replace(/^\(?[A-Ea-e]\s?[).\-–]\s*/, ''), correta: i + 1 === correta }));
  const copia = { enunciado: q.enunciado, alternativas, marcada: posicao(q.marcada) || '', correta: correta || '', midias: [], dominio: 'Questão própria', origem: { caderno: q.fonte }, fonteTexto: q.fonte };
  rever(m, { copia, cadeiraId: q.cadeiraId, assunto: q.assunto, questaoLinhaId: q.id, nova: correta ? null : '' });
}
