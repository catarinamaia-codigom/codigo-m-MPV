// Tela AVALIAÇÕES E NOTAS — calculadora por cadeira com notas reais e modo
// de simulação (valores digitados em "Simular" não são gravados).

import { esc } from '../util/texto.js';
import { formatoCurto, diasEntre } from '../util/datas.js';
import { icone } from '../ui/icones.js';
import { vazio } from '../ui/componentes.js';
import { calcularMedia, notaMinima, mediaAtual, mediaGeral, combinarModulo } from '../regras/notas.js';
import { atualizar } from '../dados/dataSource.js';
import { aviso } from '../ui/componentes.js';
import { cadeiraPorId, moduloPorId } from '../dados/consultas.js';
import { novaNota, novaAvaliacao, editarAvaliacao } from './formularios.js';
import { novaCadeira } from './estrutura.js';
import { renderAmigo } from './notasAmigo.js';

let modoAmigo = false; // tela de notas de amigos (salvas à parte, aba Amigos)
import { linhaAvaliacao, ligarAvaliacoes } from './cadeiras.js';
import { nomeCadeira } from '../dados/consultas.js';

const simuladas = {}; // { cadeiraId: { indice: valor } } — só na tela
const minimoAberto = new Set(); // cadeiras com o painel "Nota mínima" aberto
export const n2 = (x) => (x === null || x === undefined ? '—' : String(Math.round(x * 100) / 100).replace('.', ','));

export const SITUACAO = {
  aprovada: ['ok', 'Aprovada'],
  final: ['alerta', 'Vai para a final'],
  reprovada: ['ruim', 'Reprovação'],
  risco: ['ruim', 'Risco: precisa de mais de 10'],
  andamento: ['', 'Em andamento'],
};

// Avaliações do calendário com "quanto vale" entram na conta; as internas vêm da aba Notas
// A prova final não entra na média do semestre: ela tem conta própria.
const ehFinal = (a) => /final/i.test(a.tipo ?? '') || /^prova final/i.test(a.titulo ?? '');

export function itensDe(m, id) {
  const avs = m.avaliacoes.filter((a) => a.cadeiraId === id && !ehFinal(a));
  const doCalendario = avs.filter((a) => a.vale !== null).map((a) => ({ id: a.id, nome: a.titulo, vale: a.vale, peso: a.vale, nota: a.nota, bonus: false, obs: a.data ? `em ${formatoCurto(a.data)}` : '', avaliacao: true }));
  return { avs, itens: [...doCalendario, ...m.notas.filter((n) => n.cadeiraId === id)] };
}

const temSim = (sim) => Object.values(sim ?? {}).some((v) => v !== '' && v !== undefined);

/** Itens com as notas simuladas no lugar (só para as contas do módulo). */
function comSimulacao(m, id) {
  const sim = simuladas[id] ?? {};
  return itensDe(m, id).itens.map((it, i) => (sim[i] !== undefined && sim[i] !== '' ? { ...it, nota: Number(sim[i]) } : it));
}

export const cadeirasDoModulo = (m, modId) => m.cadeiras.filter((c) => c.moduloId === modId);
// Zonas de interesse não têm nota: ficam fora da calculadora
export const modulosDoCurso = (m) => m.modulos.filter((x) => !x.tipo);
// Cada período tem a sua média: a tela mostra um de cada vez, começando pelo atual
let periodoEscolhido = '';
export const periodoDasNotas = (m) => periodoEscolhido || m.config.periodo;
export const modulosDoPeriodo = (m) => modulosDoCurso(m).filter((x) => (x.periodo || m.config.periodo) === periodoDasNotas(m));
export function chipsPeriodo(m) {
  const periodos = [...new Set(modulosDoCurso(m).map((x) => x.periodo || m.config.periodo))];
  return periodos.length > 1 ? `<div class="chips chips-periodo" role="group" aria-label="Período">${periodos.map((p) => `<button class="chip ${p === periodoDasNotas(m) ? 'ativo' : ''}" data-periodo-notas="${esc(p)}">${esc(p)}</button>`).join('')}</div>` : '';
}
export const ligarPeriodo = (el, redesenhar) => el.querySelectorAll('[data-periodo-notas]').forEach((b) => b.addEventListener('click', () => {
  periodoEscolhido = b.dataset.periodoNotas;
  redesenhar();
}));

/**
 * Nota do módulo: (média das provas do módulo + média das práticas das cadeiras) / 2.
 * É o módulo que precisa fechar a média de aprovação.
 */
function calcModulo(m, mod) {
  const regra = m.config.notas;
  const proprios = comSimulacao(m, mod.id);
  const cads = cadeirasDoModulo(m, mod.id).map((c) => ({ id: c.id, nome: c.nome, itens: comSimulacao(m, c.id) }));
  const comb = combinarModulo(proprios, cads);
  const r = calcularMedia(comb.itens, regra);
  const proprio = calcularMedia(proprios, regra);
  const praticas = cads.map((c) => ({ id: c.id, nome: c.nome, atual: mediaAtual(calcularMedia(c.itens, regra)) }));
  // Ritmo atual do módulo pela própria fórmula: (ritmo das provas do módulo + média das práticas) / 2
  const partes = [];
  const pDireto = mediaAtual(proprio);
  if (pDireto) partes.push(pDireto.valor);
  const comNota = praticas.filter((c) => c.atual);
  if (comNota.length) partes.push(comNota.reduce((s, c) => s + c.atual.valor, 0) / comNota.length);
  if (!r.vazio && r.media === null) r.parcial = partes.length ? Math.round((partes.reduce((s, x) => s + x, 0) / partes.length) * 100) / 100 : null;
  return { comb, r, proprio, praticas };
}

/** Média geral (média dos módulos) para o topo da tela. */
function blocoGeral(m) {
  const g = mediaGeral(modulosDoPeriodo(m).map((mod) => ({ id: mod.id, nome: mod.nome, proprio: mediaAtual(calcModulo(m, mod).r), cadeiras: [] })));
  const aprov = m.config.notas.mediaAprovacao;
  const tom = g.valor === null ? '' : g.valor >= aprov ? 'ok' : 'alerta';
  const simulando = Object.values(simuladas).some(temSim);
  return `
    <section class="cartao media-geral">
      <div class="media-geral-total">
        <span class="meta">Média geral ${esc(periodoDasNotas(m))}${simulando ? ' · com simulação' : ''}</span>
        <b class="media-geral-valor ${tom ? `texto-${tom}` : ''}">${n2(g.valor)}</b>
        <small class="meta">${g.valor === null ? 'ainda sem notas lançadas' : g.fechada ? 'média dos módulos' : 'média dos módulos · no ritmo atual'}</small>
      </div>
      <ul class="media-geral-modulos">${g.modulos.map((x) => `<li><a class="link-ir" role="button" tabindex="0" data-ir="mod-${esc(x.id)}">${esc(x.nome)}</a><b class="${x.valor === null ? '' : x.valor >= aprov ? 'texto-ok' : 'texto-alerta'}">${n2(x.valor)}</b>${x.valor !== null && !x.fechada ? '<small class="meta">parcial</small>' : ''}</li>`).join('')}</ul>
    </section>`;
}

export function painelMinimo(m, id, itens, sim) {
  const nm = notaMinima(itens, m.config.notas, sim);
  if (nm.vazio) return '';
  const { mediaAprovacao, mediaFinal, mediaMinimaFinal } = m.config.notas;
  const lista = (a) => (a.porItem.length ? `<ul class="minimo-itens">${a.porItem.map((p) => `<li>${p.origem ? `<span class="meta">${esc(p.origem)} ·</span> ` : ''}${esc(p.nome)}: <b>${n2(p.pontos)}</b> de ${n2(p.vale)}</li>`).join('')}</ul>` : '');
  let html;
  if (nm.completa) {
    html = nm.media >= mediaAprovacao
      ? `<p>Todas as notas saíram: média <b>${n2(nm.media)}</b>. Aprovada.</p>`
      : nm.naoReprovar.possivel && nm.naoReprovar.finalPrecisa <= 10
        ? `<p>Todas as notas saíram: média <b>${n2(nm.media)}</b>. Para não reprovar, precisa de no mínimo <b>${n2(nm.naoReprovar.finalPrecisa)}</b> na final.</p>`
        : `<p>Todas as notas saíram: média <b>${n2(nm.media)}</b>. Pela regra atual não dá mais para fechar a final.</p>`;
  } else {
    const nr = nm.naoReprovar;
    const ap = nm.aprovar;
    html = `
      <p><b>Para não reprovar</b> (ir para a final${mediaMinimaFinal ? ` com média ${n2(mediaMinimaFinal)} ou mais` : ''}):
        ${!nr.possivel ? 'nem tirando 10 em tudo dá. Converse com a coordenação.' : nr.media === 0 ? 'você já garantiu; mesmo com zero no que falta ainda tem a final.' : `média mínima de <b>${n2(nr.media)}</b> (de 10) no que falta.`}</p>
      ${nr.possivel && nr.media > 0 ? lista(nr) : ''}
      ${nr.possivel && nr.finalPrecisa !== null ? `<p class="meta">Tirando só esse mínimo, a média fica ${n2(nr.alvo)} e na final vai precisar de ${n2(nr.finalPrecisa)} para fechar ${n2(mediaFinal)}.</p>` : ''}
      <p><b>Para passar direto</b> (média ${n2(mediaAprovacao)}):
        ${!ap.possivel ? `precisaria de ${n2(ap.media)}, mais que 10. O caminho é a final.` : ap.media === 0 ? 'já garantiu!' : `média mínima de <b>${n2(ap.media)}</b> (de 10) no que falta.`}</p>
      ${ap.possivel && ap.media > 0 ? lista(ap) : ''}`;
  }
  return `<div class="nota-calculo nota-minima">${html}
    ${mediaMinimaFinal ? '' : '<p class="meta">Sem média mínima para a final configurada (aba Config › notas › <code>media_minima_final</code>).</p>'}</div>`;
}

function tabelaItens(itens, sim) {
  if (!itens.length) return '';
  return `<table class="tabela tabela-notas">
    <thead><tr><th>Avaliação</th><th>Vale</th><th>Peso</th><th>Nota</th><th>Simular</th><th></th></tr></thead>
    <tbody>${itens.map((it, i) => `<tr>
      <td class="t-forte">${esc(it.nome)}${it.bonus ? ' <span class="tag">bônus</span>' : ''}${it.obs ? `<br><small class="meta">${esc(it.obs)}</small>` : ''}</td>
      <td>${n2(it.vale)}</td><td>${it.bonus ? '—' : n2(it.peso)}</td>
      <td>${it.nota === null ? '<span class="meta">pendente</span>' : `<b>${n2(it.nota)}</b>`}</td>
      <td>${it.nota === null || sim[i] !== undefined ? `<input class="entrada-sim" type="number" step="0.1" min="0" max="${it.vale}" data-sim="${i}" value="${esc(sim[i] ?? '')}" placeholder="?" aria-label="Simular nota de ${esc(it.nome)}">` : ''}</td>
      <td class="acoes-nota">${it.nota !== null ? `<button class="btn-mini" data-apagar="${i}" title="Apagar a nota" aria-label="Apagar a nota de ${esc(it.nome)}">${icone('lixeira', 'ic-mini')}</button>` : ''}<button class="btn-mini" title="Editar" ${it.avaliacao ? `data-editar-avaliacao="${esc(it.id)}"` : `data-editar="${esc(it.id)}"`}>${icone('anotacao', 'ic-mini')}</button></td>
    </tr>`).join('')}</tbody></table>`;
}

function resumoAprovacao(m, r) {
  if (r.vazio) return '';
  return `<div class="nota-calculo">
    ${r.media !== null ? `<p><b>Média: ${n2(r.media)}</b>${r.bonus ? ` (inclui ${n2(r.bonus)} de bônus)` : ''}.</p>` : `
    <p>Garantido até agora: <b>${n2(r.garantida)}</b>${r.parcial !== null ? ` · no ritmo atual: <b>${n2(r.parcial)}</b>` : ''}.</p>
    <p>${r.precisa === 0 ? `Já garantiu a média ${n2(m.config.notas.mediaAprovacao)}.` : `Para fechar ${n2(m.config.notas.mediaAprovacao)} precisa tirar em média <b>${n2(r.precisa)}</b> (de 10) nas ${r.pendentes} que faltam.`}</p>`}
    ${r.notaFinalNecessaria !== null ? `<p class="alerta-texto">Na final precisa tirar <b>${n2(r.notaFinalNecessaria)}</b> para fechar ${n2(m.config.notas.mediaFinal)} (média entre a nota do semestre e a final).</p>` : ''}
  </div>`;
}

function semNotaDe(m, id) {
  const semNota = m.avaliacoes.filter((a) => a.cadeiraId === id && !ehFinal(a) && a.vale === null && !m.notas.some((n) => n.avaliacaoId === a.id));
  return semNota.length ? `<div class="sem-nota"><span class="meta">Diga quanto vale para entrar na conta:</span>
    ${semNota.map((a) => `<button class="btn-mini" data-lancar="${esc(a.id)}">+ ${esc(a.titulo)} <small>${formatoCurto(a.data)}</small></button>`).join('')}</div>` : '';
}

const formulaDe = (m, nome) => m.config.formulasNota[nome] ?? m.config.formulasNota[nome.replace(/\s*\(.*\)/, '')];

const botaoMinimo = (id) => `<button class="btn-mini" data-minimo="${esc(id)}" aria-expanded="${minimoAberto.has(id)}">${minimoAberto.has(id) ? 'Esconder nota mínima' : 'Nota mínima para não reprovar'}</button>`;

/** Bloco do MÓDULO: provas do módulo, cadeiras consideradas e a nota que aprova ou reprova. */
function blocoModulo(m, mod) {
  const id = mod.id;
  const { itens } = itensDe(m, id);
  const sim = (simuladas[id] ??= {});
  const { comb, r, proprio, praticas } = calcModulo(m, mod);
  const [tom, texto] = SITUACAO[r.situacao] ?? SITUACAO.andamento;
  const simulando = temSim(sim) || cadeirasDoModulo(m, id).some((c) => temSim(simuladas[c.id]));
  const pDireto = mediaAtual(proprio);
  const pratVal = praticas.filter((c) => c.atual);
  const mediaPraticas = pratVal.length ? pratVal.reduce((s, c) => s + c.atual.valor, 0) / pratVal.length : null;
  const final = m.avaliacoes.find((a) => a.cadeiraId === id && ehFinal(a));
  const formula = formulaDe(m, mod.nome);

  return `
    <details class="cartao bloco-nota bloco-modulo" open data-cadeira="${esc(id)}" id="mod-${esc(id)}">
      <summary class="cartao-topo">
        <h2>${icone('avaliacoes')}<span>${esc(mod.nome)} <small class="meta">módulo</small></span></h2>
        <span class="nota-resumo">
          ${r.vazio ? '<span class="meta">sem notas na calculadora</span>' : `
            ${r.media !== null ? `<b class="media">${n2(r.media)}</b>` : `<span class="meta">garantido</span> <b class="media">${n2(r.garantida)}</b>`}
            <span class="tag ${tom ? `tag-${tom}` : ''}">${simulando ? 'Simulação · ' : ''}${esc(texto)}</span>`}
        </span>
      </summary>
      <div class="cartao-corpo">
        <p class="formula-modulo">Nota do módulo = (provas do módulo <b>${pDireto ? n2(pDireto.valor) : '—'}</b> + média das práticas <b>${n2(mediaPraticas)}</b>) / 2${comb.pesoModulo === 100 ? ' · ainda só com as provas do módulo' : comb.pesoCadeiras === 100 ? ' · ainda só com as práticas' : ''}</p>
        <h3 class="subtitulo-nota">Provas do módulo</h3>
        ${tabelaItens(itens, sim) || '<p class="meta">Nenhuma prova do módulo com nota ou valor ainda.</p>'}
        ${semNotaDe(m, id)}
        <h3 class="subtitulo-nota">Cadeiras consideradas na média das práticas</h3>
        <p class="meta">Entram as cadeiras com pelo menos uma avaliação na calculadora; cada uma pesa igual.</p><ul class="cadeiras-modulo">${praticas.map((c) => {
          const inc = comb.cadeiras.find((x) => x.id === c.id)?.incluida;
          return `<li class="${inc ? '' : 'fora'}"><a class="link-ir" role="button" tabindex="0" data-ir="cad-${esc(c.id)}">${icone(inc ? 'check' : 'circulo', 'ic-mini')} ${esc(c.nome)}</a>
            <span>${inc ? `<b>${n2(c.atual?.valor)}</b>${c.atual && !c.atual.fechada ? ' <small class="meta">parcial</small>' : ''}${!c.atual ? ' <small class="meta">sem nota ainda</small>' : ''}` : '<small class="meta">fora da conta</small>'}</span></li>`;
        }).join('') || '<li class="meta">Nenhuma cadeira ligada a este módulo.</li>'}</ul>
        <button class="btn-mini btn-add-cadeira" data-nova-cadeira="${esc(id)}">+ Cadeira neste módulo</button>
        ${resumoAprovacao(m, r)}
        ${final?.nota !== null && final?.nota !== undefined && r.media !== null && r.media < m.config.notas.mediaAprovacao ? `<p class="nota-calculo">Final: <b>${n2(final.nota)}</b> → média final <b>${n2((r.media + final.nota) / 2)}</b> ${(r.media + final.nota) / 2 >= m.config.notas.mediaFinal ? '(aprovada)' : '(abaixo de ' + n2(m.config.notas.mediaFinal) + ')'}.</p>` : ''}
        ${minimoAberto.has(id) ? painelMinimo(m, id, comb.itens, {}) : ''}
        ${formula ? `<p class="nota">Fórmula registrada: <code>${esc(formula)}</code></p>` : ''}
        <div class="bloco-acoes">
          <button class="btn-novo" data-nova="${esc(id)}">+ Prova do módulo na calculadora</button>
          ${!r.vazio ? botaoMinimo(id) : ''}
          ${simulando ? `<button class="btn-mini" data-limpar="${esc(id)}">Limpar simulação</button>` : ''}
        </div>
      </div>
    </details>`;
}

/** Bloco da CADEIRA. Dentro de um módulo ela só dá a nota da prática; quem aprova é o módulo. */
function blocoCadeira(m, id) {
  const cad = cadeiraPorId(m, id);
  const nome = cad?.nome ?? id;
  const mod = cad?.moduloId ? moduloPorId(m, cad.moduloId) : null;
  const { itens } = itensDe(m, id);
  const sim = (simuladas[id] ??= {});
  const r = calcularMedia(itens, m.config.notas, sim);
  const formula = formulaDe(m, nome);
  const [tom, texto] = SITUACAO[r.situacao] ?? SITUACAO.andamento;
  const simulando = temSim(sim);
  const sem = semNotaDe(m, id);
  const atual = mediaAtual(r);

  return `
    <details class="cartao bloco-nota" ${itens.length || sem ? 'open' : ''} data-cadeira="${esc(id)}" id="cad-${esc(id)}">
      <summary class="cartao-topo">
        <h2>${icone('cadeiras')}<span>${esc(nomeCadeira(m, id))}</span></h2>
        <span class="nota-resumo">
          ${r.vazio ? '<span class="meta">sem avaliações na calculadora</span>' : mod ? `
            <span class="meta">prática${atual && !atual.fechada ? ' (parcial)' : ''}</span> <b class="media">${n2(atual?.valor ?? null)}</b>${simulando ? '<span class="tag">Simulação</span>' : ''}` : `
            ${r.media !== null ? `<b class="media">${n2(r.media)}</b>` : `<span class="meta">garantido</span> <b class="media">${n2(r.garantida)}</b>`}
            <span class="tag ${tom ? `tag-${tom}` : ''}">${simulando ? 'Simulação · ' : ''}${esc(texto)}</span>`}
        </span>
      </summary>
      <div class="cartao-corpo">
        ${tabelaItens(itens, sim)}
        ${mod ? (!r.vazio ? `<div class="nota-calculo"><p>Média da prática: <b>${n2(atual?.valor ?? null)}</b>${atual && !atual.fechada ? ' (no ritmo atual)' : ''}. Entra na nota de <a class="link-ir" role="button" tabindex="0" data-ir="mod-${esc(mod.id)}">${esc(mod.nome)}</a>.</p></div>` : '') : resumoAprovacao(m, r)}
        ${!mod && minimoAberto.has(id) ? painelMinimo(m, id, itens, sim) : ''}
        ${formula ? `<p class="nota">Fórmula registrada: <code>${esc(formula)}</code></p>` : ''}
        ${sem}
        <div class="bloco-acoes">
          <button class="btn-novo" data-nova="${esc(id)}">+ Avaliação na calculadora</button>
          ${!mod && !r.vazio ? botaoMinimo(id) : ''}
          ${simulando ? `<button class="btn-mini" data-limpar="${esc(id)}">Limpar simulação</button>` : ''}
        </div>
      </div>
    </details>`;
}

export function render(el, m) {
  if (modoAmigo) return renderAmigo(el, m, { sair: () => { modoAmigo = false; render(el, m); window.scrollTo(0, 0); } });
  const proximas = m.avaliacoes.filter((a) => a.data >= m.hoje).slice(0, 8);
  const idsModulos = new Set(m.modulos.map((x) => x.id));
  const soltas = m.cadeiras.filter((c) => !idsModulos.has(c.moduloId));
  const modulos = modulosDoPeriodo(m);

  el.innerHTML = `
    <header class="cabecalho cabecalho-linha">
      <div><p class="sobretitulo">Média ${esc(String(m.config.notas.mediaAprovacao).replace('.', ','))} aprova · abaixo vai para a final (fecha ${esc(String(m.config.notas.mediaFinal).replace('.', ','))})</p><h1>Avaliações e notas</h1></div>
      <div class="acoes-topo"><button class="btn" data-amigo>${icone('pessoa', 'ic-mini')} Notas de amigos</button><button class="btn" data-avaliacao>${icone('calendario', 'ic-mini')} + Avaliação no calendário</button></div>
    </header>
    ${chipsPeriodo(m)}
    ${blocoGeral(m)}
    <section class="cartao">
      <header class="cartao-topo"><h2>${icone('alerta')}<span>Próximas avaliações</span></h2></header>
      <div class="cartao-corpo">${proximas.length ? `<ul class="linha-avaliacoes clicavel">${proximas.map((a) => linhaAvaliacao(m, a)).join('')}</ul>` : vazio('Nenhuma avaliação marcada.')}</div>
    </section>
    ${modulos.map((mod) => `<section class="grupo-modulo">
      ${blocoModulo(m, mod)}
      <div class="grade-notas">${cadeirasDoModulo(m, mod.id).map((c) => blocoCadeira(m, c.id)).join('')}</div>
    </section>`).join('')}
    ${soltas.length ? `<div class="grade-notas">${soltas.map((c) => blocoCadeira(m, c.id)).join('')}</div>` : ''}
    <p class="nota">Clique numa avaliação para dizer quanto vale e quanto tirou. Peso = quanto vale (soma de pontos, como Biofísica: 4 + 4 + 2); para média simples, deixe todas valendo 10. Quem aprova é o <b>módulo</b>: (média das provas do módulo + média das práticas das cadeiras) / 2. As regras (média 7 e final 5) ficam na aba Config, grupo <code>notas</code>.</p>`;

  el.querySelector('[data-amigo]').addEventListener('click', () => { modoAmigo = true; render(el, m); window.scrollTo(0, 0); });
  el.querySelector('[data-avaliacao]').addEventListener('click', () => novaAvaliacao(m));
  el.querySelectorAll('[data-nova-cadeira]').forEach((b) => b.addEventListener('click', () => novaCadeira(m, { moduloId: b.dataset.novaCadeira, naCalculadora: true })));
  el.querySelectorAll('[data-nova]').forEach((b) => b.addEventListener('click', () => novaNota(m, { cadeiraId: b.dataset.nova })));
  el.querySelectorAll('[data-lancar]').forEach((b) => b.addEventListener('click', () => editarAvaliacao(m, m.avaliacoes.find((a) => a.id === b.dataset.lancar))));
  el.querySelectorAll('[data-editar-avaliacao]').forEach((b) => b.addEventListener('click', () => editarAvaliacao(m, m.avaliacoes.find((a) => a.id === b.dataset.editarAvaliacao))));
  ligarAvaliacoes(el, m);
  ligarPeriodo(el, () => render(el, m));
  el.querySelectorAll('[data-editar]').forEach((b) => b.addEventListener('click', () => novaNota(m, { nota: m.notas.find((n) => n.id === b.dataset.editar) })));
  const redesenhar = () => {
    const y = window.scrollY;
    render(el, m);
    window.scrollTo(0, y);
  };
  el.querySelectorAll('[data-minimo]').forEach((b) => b.addEventListener('click', () => {
    const id = b.dataset.minimo;
    if (minimoAberto.has(id)) minimoAberto.delete(id);
    else minimoAberto.add(id);
    redesenhar();
  }));
  el.querySelectorAll('[data-apagar]').forEach((b) => b.addEventListener('click', async () => {
    const cad = b.closest('[data-cadeira]').dataset.cadeira;
    const it = itensDe(m, cad).itens[Number(b.dataset.apagar)];
    if (!it || !confirm(`Apagar a nota ${n2(it.nota)} de “${it.nome}”?\n\nA avaliação continua na calculadora, só volta a ficar pendente.`)) return;
    b.disabled = true;
    try {
      await atualizar(it.avaliacao ? 'Avaliacoes' : 'Notas', it.id, { nota: '' });
      if (simuladas[cad]) delete simuladas[cad][b.dataset.apagar];
      aviso('Nota apagada.');
    } catch (e) {
      b.disabled = false;
      aviso(`Não deu para apagar: ${e.message ?? e}`);
    }
  }));
  el.querySelectorAll('[data-ir]').forEach((a) => a.addEventListener('click', (ev) => {
    ev.preventDefault();
    const alvo = el.querySelector(`#${CSS.escape(a.dataset.ir)}`);
    if (alvo) { alvo.open = true; alvo.scrollIntoView({ behavior: 'smooth', block: 'start' }); }
  }));
  el.querySelectorAll('[data-limpar]').forEach((b) => b.addEventListener('click', () => {
    simuladas[b.dataset.limpar] = {};
    cadeirasDoModulo(m, b.dataset.limpar).forEach((c) => (simuladas[c.id] = {}));
    render(el, m);
  }));
  el.querySelectorAll('[data-sim]').forEach((inp) =>
    inp.addEventListener('change', () => {
      const cad = inp.closest('[data-cadeira]').dataset.cadeira;
      simuladas[cad][inp.dataset.sim] = inp.value === '' ? undefined : inp.value.replace(',', '.');
      const y = window.scrollY;
      render(el, m);
      window.scrollTo(0, y);
    })
  );
}
