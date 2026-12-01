// VISÃO GERAL DO CONCEITO (#/conceito/<id>): o conceito transversal (ID
// estável do catálogo), os objetivos do programa onde aparece, os materiais
// gerais e "Onde estudei isso" — ocorrências no tempo, separando o conteúdo
// previsto pelo currículo da evidência pessoal. Cada ocorrência abre a fonte.

import { esc } from '../util/texto.js';
import { formatoCurto } from '../util/datas.js';
import { icone } from '../ui/icones.js';
import { vazio } from '../ui/componentes.js';
import { nomeCadeira, periodoCadeira } from '../dados/consultas.js';
import { carregarCatalogo, ondeEstudei, materiaisDoAlvo } from '../regras/conexoes.js';
import { abrirMaterial } from './materiais.js';

const filtro = { cadeira: '', periodo: '' };
const ROTULO = { duvida: 'Dúvida', material: 'Material', producao: 'Produção', questao: 'Questão', estudo: 'Estudo', aula: 'Aula', objetivo: 'Objetivo do programa' };

export async function render(el, m, [id = ''] = []) {
  el.innerHTML = '<p class="carregando">Abrindo o conceito…</p>';
  let idx;
  try {
    idx = await carregarCatalogo();
  } catch (e) {
    el.innerHTML = `<div class="erro"><h1>Catálogo indisponível</h1><p>${esc(e.message)}</p></div>`;
    return;
  }
  const conceito = idx.conceitos.get(id);
  if (!conceito) {
    el.innerHTML = `<div class="erro"><h1>Conceito não encontrado</h1><p class="meta">${esc(id)}</p></div>`;
    return;
  }
  const passa = (x) => (!filtro.cadeira || (x.cadeiraId ?? x.cadeira) === filtro.cadeira) && (!filtro.periodo || !x.cadeiraId || periodoCadeira(m, x.cadeiraId) === filtro.periodo);
  const o = ondeEstudei(idx, id, m);
  const previstas = o.previstas.filter(passa);
  const pessoais = o.pessoais.filter(passa);
  const materiais = materiaisDoAlvo(idx, id, m.materiais).filter((x) => passa(x.material) && x.pontos >= 30).slice(0, 8);
  const cadeiras = [...new Set([...o.previstas, ...o.pessoais].map((x) => x.cadeiraId ?? x.cadeira).filter(Boolean))];
  const periodos = [...new Set(cadeiras.map((c) => periodoCadeira(m, c)).filter(Boolean))];
  const item = (x) => `<li class="oe-item oe-${x.tipo}">
    <span class="oe-data">${x.data ? esc(formatoCurto(x.data)) : '—'}</span>
    <div><span class="tag">${esc(ROTULO[x.tipo] ?? x.tipo)}</span> ${x.materialId ? `<button class="link-botao" data-material="${esc(x.materialId)}">${esc(x.titulo)}</button>` : x.rota ? `<a href="${esc(x.rota)}">${esc(x.titulo)}</a>` : esc(x.titulo)}
      <small class="meta">${esc([x.cadeiraId ? nomeCadeira(m, x.cadeiraId) : x.cadeira ? nomeCadeira(m, x.cadeira) : '', x.pagina ? `p. ${x.pagina}` : '', x.detalhe ?? ''].filter(Boolean).join(' · '))}</small></div></li>`;

  el.innerHTML = `
    <header class="cabecalho">
      <p class="sobretitulo">Conceito · ${esc(idx.cat.fonte.documento)}</p>
      <h1>${esc(conceito.nome)}</h1>
      <p class="meta">${conceito.equivalentes.slice(0, 10).map((e) => `<span class="tag">${esc(e)}</span>`).join(' ')}</p>
    </header>
    <div class="filtros">
      <div class="chips" role="group" aria-label="Cadeira">${[['', 'Todas as cadeiras'], ...cadeiras.map((c) => [c, nomeCadeira(m, c)])].map(([v, t]) => `<button class="chip ${filtro.cadeira === v ? 'ativo' : ''}" data-f-cadeira="${esc(v)}">${esc(t)}</button>`).join('')}</div>
      ${periodos.length > 1 ? `<div class="chips" role="group" aria-label="Período">${[['', 'Todos os períodos'], ...periodos.map((p) => [p, p])].map(([v, t]) => `<button class="chip ${filtro.periodo === v ? 'ativo' : ''}" data-f-periodo="${esc(v)}">${esc(t)}</button>`).join('')}</div>` : ''}
    </div>
    <section class="cartao"><header class="cartao-topo"><h2>${icone('materiais')}<span>Materiais gerais</span></h2></header>
      <div class="cartao-corpo">${materiais.length ? `<ul class="lista-simples empilhada">${materiais.map((x) => `<li><span><button class="link-botao t-forte" data-material="${esc(x.material.id)}">${esc(x.material.titulo)}</button><small class="meta">${esc(nomeCadeira(m, x.material.cadeiraId))} · ${esc(x.material.assunto)}${x.material.localizacao ? ` · ${esc(x.material.localizacao)}` : ''} · ${esc(x.porque)}</small></span></li>`).join('')}</ul>` : vazio('Nenhum material seu ligado a este conceito ainda.')}</div></section>
    <section class="cartao"><header class="cartao-topo"><h2>${icone('relogio')}<span>Onde estudei isso</span></h2></header>
      <div class="cartao-corpo oe-colunas">
        <div><p class="sug-grupo">Meu estudo (evidência pessoal)</p>${pessoais.length ? `<ol class="oe-lista">${pessoais.map(item).join('')}</ol>` : vazio('Ainda sem estudo seu neste conceito.')}</div>
        <div><p class="sug-grupo">Previsto no currículo</p>${previstas.length ? `<ol class="oe-lista">${previstas.map(item).join('')}</ol>` : vazio('Nada previsto com esse filtro.')}</div>
      </div></section>`;
  el.querySelectorAll('[data-f-cadeira]').forEach((b) => b.addEventListener('click', () => {
    filtro.cadeira = b.dataset.fCadeira;
    render(el, m, [id]);
  }));
  el.querySelectorAll('[data-f-periodo]').forEach((b) => b.addEventListener('click', () => {
    filtro.periodo = b.dataset.fPeriodo;
    render(el, m, [id]);
  }));
  el.querySelectorAll('[data-material]').forEach((b) => b.addEventListener('click', () => abrirMaterial(m, m.materiais.find((x) => x.id === b.dataset.material))));
}
