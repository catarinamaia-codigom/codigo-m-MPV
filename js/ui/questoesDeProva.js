// Questões de provas antigas (aba Capturas) ao lado dos assuntos: cada linha
// abre a questão ali mesmo, para ler como cai e responder. O gabarito só
// aparece depois da resposta.

import { esc, semFormatacao } from '../util/texto.js';
import { resolverCaptura } from './resolverQuestao.js';
import { tentativasDe } from '../regras/cadencia.js';

const situacao = (m, c) => {
  const ultima = tentativasDe(m, c.id).at(-1);
  return ultima ? `<span class="res res-${esc(ultima.resultado.toLowerCase())}">${esc(ultima.resultado)}</span>` : '';
};

export const listaDeProva = (m, questoes) => `<div class="qp-lista">${questoes.map((c) => `
  <details class="qp" data-questao-prova="${esc(c.id)}">
    <summary><span class="qp-texto">${esc(semFormatacao(c.enunciado || 'Questão com imagem'))}</span>
      <span class="qp-pe"><span class="tag">${esc(c.prova)} · q. ${esc(c.numero)}</span>${/^Caiu também/.test(c.obs) ? `<span class="tag tag-alerta" title="${esc(c.obs)}">caiu nas duas</span>` : ''}<span data-situacao>${situacao(m, c)}</span></span></summary>
    <div class="qp-corpo"></div>
  </details>`).join('')}</div>`;

export const gruposDeProva = (m, cadeiraId, grupos) => grupos.map((g) => `
  <details class="qp-grupo">
    <summary><span>${esc(g.assunto)}</span><b>${g.questoes.length}</b></summary>
    ${listaDeProva(m, g.questoes)}
    <p class="meta"><a href="#/cadeiras/${encodeURIComponent(cadeiraId)}/${encodeURIComponent(g.assunto)}">Abrir o assunto</a></p>
  </details>`).join('');

export function ligarProvas(el, m) {
  el.querySelectorAll('[data-questao-prova]').forEach((d) => d.addEventListener('toggle', () => {
    const c = m.capturas.find((x) => x.id === d.dataset.questaoProva);
    const corpo = d.querySelector('.qp-corpo');
    if (d.open && !corpo.childElementCount) resolverCaptura(corpo, m, c);
    if (!d.open) {
      d.querySelector('[data-situacao]').innerHTML = situacao(m, c);
      if (corpo.querySelector('.bq-resultado')) corpo.replaceChildren(); // respondida: ao reabrir, dá para refazer
    }
  }));
}
