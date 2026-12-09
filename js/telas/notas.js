// Tela AVALIAÇÕES E NOTAS — calculadora por cadeira com notas reais e modo
// de simulação (valores digitados em "Simular" não são gravados).

import { esc } from '../util/texto.js';
import { formatoCurto, diasEntre } from '../util/datas.js';
import { icone } from '../ui/icones.js';
import { vazio } from '../ui/componentes.js';
import { calcularMedia, notaMinima, mediaAtual, mediaGeral } from '../regras/notas.js';
import { atualizar } from '../dados/dataSource.js';
import { aviso } from '../ui/componentes.js';
import { cadeiraPorId, moduloPorId } from '../dados/consultas.js';
import { novaNota, novaAvaliacao, editarAvaliacao } from './formularios.js';
import { linhaAvaliacao, ligarAvaliacoes } from './cadeiras.js';
import { nomeCadeira } from '../dados/consultas.js';

const simuladas = {}; // { cadeiraId: { indice: valor } } — só na tela
const minimoAberto = new Set(); // cadeiras com o painel "Nota mínima" aberto
const n2 = (x) => (x === null || x === undefined ? '—' : String(Math.round(x * 100) / 100).replace('.', ','));

const SITUACAO = {
  aprovada: ['ok', 'Aprovada'],
  final: ['alerta', 'Vai para a final'],
  reprovada: ['ruim', 'Reprovação'],
  risco: ['ruim', 'Risco: precisa de mais de 10'],
  andamento: ['', 'Em andamento'],
};

// Avaliações do calendário com "quanto vale" entram na conta; as internas vêm da aba Notas
function itensDe(m, id) {
  const avs = m.avaliacoes.filter((a) => a.cadeiraId === id);
  const doCalendario = avs.filter((a) => a.vale !== null).map((a) => ({ id: a.id, nome: a.titulo, vale: a.vale, peso: a.vale, nota: a.nota, bonus: false, obs: a.data ? `em ${formatoCurto(a.data)}` : '', avaliacao: true }));
  return { avs, itens: [...doCalendario, ...m.notas.filter((n) => n.cadeiraId === id)] };
}

const resultadoDe = (m, id) => calcularMedia(itensDe(m, id).itens, m.config.notas, simuladas[id] ?? {});

/** Média geral (média dos módulos) para o topo da tela. */
function blocoGeral(m) {
  const g = mediaGeral(m.modulos.map((mod) => ({
    id: mod.id,
    nome: mod.nome,
    proprio: mediaAtual(resultadoDe(m, mod.id)),
    cadeiras: m.cadeiras.filter((c) => c.moduloId === mod.id).map((c) => mediaAtual(resultadoDe(m, c.id))),
  })));
  const aprov = m.config.notas.mediaAprovacao;
  const tom = g.valor === null ? '' : g.valor >= aprov ? 'ok' : 'alerta';
  const simulando = Object.values(simuladas).some((s) => Object.values(s).some((v) => v !== '' && v !== undefined));
  return `
    <section class="cartao media-geral">
      <div class="media-geral-total">
        <span class="meta">Média geral${simulando ? ' · com simulação' : ''}</span>
        <b class="media-geral-valor ${tom ? `texto-${tom}` : ''}">${n2(g.valor)}</b>
        <small class="meta">${g.valor === null ? 'ainda sem notas lançadas' : g.fechada ? 'média dos módulos' : 'média dos módulos · no ritmo atual'}</small>
      </div>
      <ul class="media-geral-modulos">${g.modulos.map((x) => `<li><span>${esc(x.nome)}</span><b>${n2(x.valor)}</b>${x.valor !== null && !x.fechada ? '<small class="meta">parcial</small>' : ''}</li>`).join('')}</ul>
    </section>`;
}

function painelMinimo(m, id, itens, sim) {
  const nm = notaMinima(itens, m.config.notas, sim);
  if (nm.vazio) return '';
  const { mediaAprovacao, mediaFinal, mediaMinimaFinal } = m.config.notas;
  const lista = (a) => (a.porItem.length ? `<ul class="minimo-itens">${a.porItem.map((p) => `<li>${esc(p.nome)}: <b>${n2(p.pontos)}</b> de ${n2(p.vale)}</li>`).join('')}</ul>` : '');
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

function blocoCadeira(m, id) {
  const nome = cadeiraPorId(m, id)?.nome ?? moduloPorId(m, id)?.nome ?? id;
  const { avs, itens } = itensDe(m, id);
  const semNota = avs.filter((a) => a.vale === null && !m.notas.some((n) => n.avaliacaoId === a.id));
  const sim = (simuladas[id] ??= {});
  const r = calcularMedia(itens, m.config.notas, sim);
  const formula = m.config.formulasNota[nome] ?? m.config.formulasNota[nome.replace(/\s*\(.*\)/, '')];
  const [tom, texto] = SITUACAO[r.situacao] ?? SITUACAO.andamento;
  const simulando = Object.values(sim).some((v) => v !== '' && v !== undefined);

  return `
    <details class="cartao bloco-nota" ${itens.length || semNota.length ? 'open' : ''} data-cadeira="${esc(id)}">
      <summary class="cartao-topo">
        <h2>${icone(moduloPorId(m, id) ? 'avaliacoes' : 'cadeiras')}<span>${esc(nomeCadeira(m, id))}</span></h2>
        <span class="nota-resumo">
          ${r.vazio ? '<span class="meta">sem avaliações na calculadora</span>' : `
            ${r.media !== null ? `<b class="media">${n2(r.media)}</b>` : `<span class="meta">garantido</span> <b class="media">${n2(r.garantida)}</b>`}
            <span class="tag ${tom ? `tag-${tom}` : ''}">${simulando ? 'Simulação · ' : ''}${esc(texto)}</span>`}
        </span>
      </summary>
      <div class="cartao-corpo">
        ${itens.length ? `<table class="tabela tabela-notas">
          <thead><tr><th>Avaliação</th><th>Vale</th><th>Peso</th><th>Nota</th><th>Simular</th><th></th></tr></thead>
          <tbody>${itens.map((it, i) => `<tr>
            <td class="t-forte">${esc(it.nome)}${it.bonus ? ' <span class="tag">bônus</span>' : ''}${it.obs ? `<br><small class="meta">${esc(it.obs)}</small>` : ''}</td>
            <td>${n2(it.vale)}</td><td>${it.bonus ? '—' : n2(it.peso)}</td>
            <td>${it.nota === null ? '<span class="meta">pendente</span>' : `<b>${n2(it.nota)}</b>`}</td>
            <td>${it.nota === null || sim[i] !== undefined ? `<input class="entrada-sim" type="number" step="0.1" min="0" max="${it.vale}" data-sim="${i}" value="${esc(sim[i] ?? '')}" placeholder="?" aria-label="Simular nota de ${esc(it.nome)}">` : ''}</td>
            <td class="acoes-nota">${it.nota !== null ? `<button class="btn-mini" data-apagar="${i}" title="Apagar a nota" aria-label="Apagar a nota de ${esc(it.nome)}">${icone('lixeira', 'ic-mini')}</button>` : ''}<button class="btn-mini" title="Editar" ${it.avaliacao ? `data-editar-avaliacao="${esc(it.id)}"` : `data-editar="${esc(it.id)}"`}>${icone('anotacao', 'ic-mini')}</button></td>
          </tr>`).join('')}</tbody></table>` : ''}
        ${!r.vazio ? `<div class="nota-calculo">
          ${r.media !== null ? `<p><b>Média: ${n2(r.media)}</b>${r.bonus ? ` (inclui ${n2(r.bonus)} de bônus)` : ''}.</p>` : `
          <p>Garantido até agora: <b>${n2(r.garantida)}</b>${r.parcial !== null ? ` · no ritmo atual: <b>${n2(r.parcial)}</b>` : ''}.</p>
          <p>${r.precisa === 0 ? `Já garantiu a média ${n2(m.config.notas.mediaAprovacao)}.` : `Para fechar ${n2(m.config.notas.mediaAprovacao)} precisa tirar em média <b>${n2(r.precisa)}</b> (de 10) nas ${r.pendentes} que faltam.`}</p>`}
          ${r.notaFinalNecessaria !== null ? `<p class="alerta-texto">Na final precisa tirar <b>${n2(r.notaFinalNecessaria)}</b> para fechar ${n2(m.config.notas.mediaFinal)} (média entre a nota do semestre e a final — confirmar a regra da UPE).</p>` : ''}
        </div>` : ''}
        ${minimoAberto.has(id) ? painelMinimo(m, id, itens, sim) : ''}
        ${formula ? `<p class="nota">Fórmula registrada: <code>${esc(formula)}</code></p>` : ''}
        ${semNota.length ? `<div class="sem-nota"><span class="meta">Diga quanto vale para entrar na conta:</span>
          ${semNota.map((a) => `<button class="btn-mini" data-lancar="${esc(a.id)}">+ ${esc(a.titulo)} <small>${formatoCurto(a.data)}</small></button>`).join('')}</div>` : ''}
        <div class="bloco-acoes">
          <button class="btn-novo" data-nova="${esc(id)}">+ Avaliação na calculadora</button>
          ${!r.vazio ? `<button class="btn-mini" data-minimo="${esc(id)}" aria-expanded="${minimoAberto.has(id)}">${minimoAberto.has(id) ? 'Esconder nota mínima' : 'Nota mínima para não reprovar'}</button>` : ''}
          ${simulando ? `<button class="btn-mini" data-limpar="${esc(id)}">Limpar simulação</button>` : ''}
        </div>
      </div>
    </details>`;
}

export function render(el, m) {
  const proximas = m.avaliacoes.filter((a) => a.data >= m.hoje).slice(0, 8);
  const ids = [...m.modulos.filter((mod) => m.notas.some((n) => n.cadeiraId === mod.id) || m.avaliacoes.some((a) => a.cadeiraId === mod.id)).map((x) => x.id), ...m.cadeiras.map((c) => c.id)];

  el.innerHTML = `
    <header class="cabecalho cabecalho-linha">
      <div><p class="sobretitulo">Média ${esc(String(m.config.notas.mediaAprovacao).replace('.', ','))} aprova · abaixo vai para a final (fecha ${esc(String(m.config.notas.mediaFinal).replace('.', ','))})</p><h1>Avaliações e notas</h1></div>
      <div class="acoes-topo"><button class="btn" data-avaliacao>${icone('calendario', 'ic-mini')} + Avaliação no calendário</button></div>
    </header>
    ${blocoGeral(m)}
    <section class="cartao">
      <header class="cartao-topo"><h2>${icone('alerta')}<span>Próximas avaliações</span></h2></header>
      <div class="cartao-corpo">${proximas.length ? `<ul class="linha-avaliacoes clicavel">${proximas.map((a) => linhaAvaliacao(m, a)).join('')}</ul>` : vazio('Nenhuma avaliação marcada.')}</div>
    </section>
    <div class="grade-notas">${ids.map((id) => blocoCadeira(m, id)).join('')}</div>
    <p class="nota">Clique numa avaliação para dizer quanto vale e quanto tirou. Peso = quanto vale (soma de pontos, como Biofísica: 4 + 4 + 2); para média simples, deixe todas valendo 10. As regras (média 7 e final 5) ficam na aba Config, grupo <code>notas</code>.</p>`;

  el.querySelector('[data-avaliacao]').addEventListener('click', () => novaAvaliacao(m));
  el.querySelectorAll('[data-nova]').forEach((b) => b.addEventListener('click', () => novaNota(m, { cadeiraId: b.dataset.nova })));
  el.querySelectorAll('[data-lancar]').forEach((b) => b.addEventListener('click', () => editarAvaliacao(m, m.avaliacoes.find((a) => a.id === b.dataset.lancar))));
  el.querySelectorAll('[data-editar-avaliacao]').forEach((b) => b.addEventListener('click', () => editarAvaliacao(m, m.avaliacoes.find((a) => a.id === b.dataset.editarAvaliacao))));
  ligarAvaliacoes(el, m);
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
  el.querySelectorAll('[data-limpar]').forEach((b) => b.addEventListener('click', () => {
    simuladas[b.dataset.limpar] = {};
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
