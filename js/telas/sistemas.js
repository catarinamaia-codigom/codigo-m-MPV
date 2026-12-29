// Tela SISTEMAS (#/sistemas/<sistema>/<estrutura>): o corpo em 3D e, ao
// escolher uma estrutura, o corpo vai para o lado e aparece o que o Código M
// já tem sobre ela (regras em regras/sistemas.js).

import { esc } from '../util/texto.js';
import { icone } from '../ui/icones.js';
import { vazio, seloDominio } from '../ui/componentes.js';
import { nomeCadeira } from '../dados/consultas.js';
import { carregarCatalogo } from '../regras/conexoes.js';
import { rotaEstudar } from '../regras/cadencia.js';
import { SISTEMAS, GRUPOS, sistemaPorId, estruturaPorId, conteudoDaEstrutura } from '../regras/sistemas.js';
import { criarCorpo, FOCOS } from '../ui/corpo3d.js';
import { abrirMaterial } from './materiais.js';

const POR_VEZ = 5;
const ICONE_TIPO = { duvida: 'duvidas', material: 'materiais', cartao: 'flashcard', producao: 'resumo', questao: 'questoes' };
const NOME_TIPO = { duvida: 'Dúvida', material: 'Material', cartao: 'Flashcard', producao: 'Resumativo', questao: 'Questão' };
const estado = { grupo: 'base', cadeira: '', tudo: false };
let corpo = null; // o 3D da tela aberta
let atual = null; // { m, idx, sistema, estrutura, conteudos }

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const rota = (sistema, estrutura) => `#/sistemas/${sistema.id}${estrutura ? `/${estrutura.id}` : ''}`;
const rotaAssunto = (x) => `#/cadeiras/${encodeURIComponent(x.cadeiraId)}/${encodeURIComponent(x.assunto)}`;

export async function render(el, m, [sistemaId, estruturaId] = []) {
  const sistema = sistemaPorId(sistemaId);
  const estrutura = estruturaPorId(sistema, estruturaId);
  if (estrutura?.id !== atual?.estrutura?.id) Object.assign(estado, { grupo: 'base', cadeira: '', tudo: false });
  const mesmaTela = el.querySelector('[data-sistemas]') && corpo;
  atual = { m, sistema, estrutura, idx: atual?.idx ?? null, conteudos: new Map() };
  if (!mesmaTela) montar(el);
  // Sem o catálogo (rede ruim) as palavras dos títulos ainda funcionam
  if (!atual.idx) {
    const idx = await carregarCatalogo().catch(() => null);
    if (!atual || !el.querySelector('[data-sistemas]')) return; // saiu da tela enquanto carregava
    atual.idx = idx;
    atual.conteudos.clear();
  }
  mostrar(el);
}

const conteudo = (estrutura) => atual.conteudos.get(estrutura.id) ?? atual.conteudos.set(estrutura.id, conteudoDaEstrutura(atual.idx, atual.m, estrutura)).get(estrutura.id);

function montar(el) {
  const { sistema, estrutura } = atual;
  el.innerHTML = `
    <div class="sistemas" data-sistemas>
      <header class="cabecalho"><p class="sobretitulo">Estudar pelo corpo</p><h1>Sistemas</h1></header>
      <div class="sis-lista" role="group" aria-label="Sistemas">${SISTEMAS.map((s) => (s.breve
        ? `<span class="sis-sistema breve" title="Em breve">${esc(s.nome)}</span>`
        : `<a class="sis-sistema ${s.id === sistema.id ? 'ativo' : ''}" href="${rota(s)}">${esc(s.nome)}</a>`)).join('')}<span class="sis-breve">Os apagados chegam depois</span></div>
      <div class="sis-palco">
        <div class="sis-corpo">
          <canvas aria-label="Corpo humano em 3D. Use os botões com o nome de cada estrutura para escolher."></canvas>
          <div class="sis-etiquetas">${sistema.estruturas.map((e) => `<a class="sis-etiqueta lado-${FOCOS[e.id].ancora[0] < 0 ? 'e' : 'd'}" data-etiqueta="${e.id}" href="${rota(sistema, e)}"><i></i><span><b>${esc(e.nome)}</b><small></small></span></a>`).join('')}</div>
          <div class="sis-controles">
            <button class="btn-icone" data-girar="-1" aria-label="Girar para a esquerda">${icone('anterior')}</button>
            <button class="btn" data-centralizar>Corpo inteiro</button>
            <button class="btn-icone" data-girar="1" aria-label="Girar para a direita">${icone('proximo')}</button>
          </div>
        </div>
        <section class="sis-painel" aria-live="polite"></section>
      </div>
    </div>`;
  const canvas = el.querySelector('canvas');
  corpo?.parar();
  try {
    corpo = criarCorpo(canvas, {
      selecionado: estrutura?.id ?? null,
      aoEscolher: (id) => (location.hash = rota(atual.sistema, { id })),
      aoProjetar: (projetar, largura, altura) => posicionarEtiquetas(el, projetar, largura, altura),
    });
  } catch (erro) {
    console.error(erro);
    corpo = null;
  }
  if (!corpo) {
    // Sem 3D neste aparelho: os nomes viram uma lista e o resto funciona igual
    el.querySelector('.sis-palco').classList.add('sem-3d');
    corpo = { focar() {}, destacar() {}, girar() {}, centralizar() {}, parar() {} };
  }
  el.querySelectorAll('[data-girar]').forEach((b) => b.addEventListener('click', () => corpo.girar(Number(b.dataset.girar) * 0.7)));
  el.querySelector('[data-centralizar]').addEventListener('click', () => {
    corpo.centralizar();
    if (atual.estrutura) location.hash = rota(atual.sistema);
  });
  el.querySelectorAll('[data-etiqueta]').forEach((a) => {
    a.addEventListener('pointerenter', () => corpo.destacar(a.dataset.etiqueta));
    a.addEventListener('pointerleave', () => corpo.destacar(null));
  });
}

function posicionarEtiquetas(el, projetar, largura, altura) {
  el.querySelectorAll('[data-etiqueta]').forEach((a) => {
    const [x, y] = projetar(FOCOS[a.dataset.etiqueta].ancora);
    a.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
    a.classList.toggle('fora', x < 8 || x > largura - 8 || y < 8 || y > altura - 60);
  });
}

function mostrar(el) {
  const { sistema, estrutura } = atual;
  el.querySelector('.sis-palco').classList.toggle('aberta', Boolean(estrutura));
  el.querySelectorAll('[data-etiqueta]').forEach((a) => {
    const e = estruturaPorId(sistema, a.dataset.etiqueta);
    a.querySelector('small').textContent = plural(conteudo(e).assuntos.length, 'assunto', 'assuntos');
    a.classList.toggle('ativa', e.id === estrutura?.id);
  });
  corpo.focar(estrutura?.id ?? null);
  desenharPainel(el);
}

function linhaItem(i) {
  const abre = i.tipo === 'material'
    ? `<button class="link-botao" data-material="${esc(i.id)}">${esc(i.titulo)}</button>`
    : `<a href="${i.tipo === 'duvida' ? `#/duvidas/${encodeURIComponent(i.cadeiraId)}/${encodeURIComponent(i.id)}` : rotaAssunto(i)}">${esc(i.titulo)}</a>`;
  return `<li>${icone(ICONE_TIPO[i.tipo], 'ic-mini')}<span>${abre}<small class="meta">${NOME_TIPO[i.tipo]}${i.tipo === 'duvida' ? (i.aberta ? ' em aberto' : ' sanada') : ''}</small></span></li>`;
}

function cartaoAssunto(a) {
  const n = (tipo) => a.itens.filter((i) => i.tipo === tipo).length;
  const contas = [
    [n('duvida'), 'dúvida', 'dúvidas'], [n('material'), 'material', 'materiais'], [n('cartao'), 'flashcard', 'flashcards'],
    [n('questao'), 'questão', 'questões'], [n('producao'), 'resumativo', 'resumativos'],
  ].filter(([x]) => x).map((x) => plural(...x)).join(' · ');
  return `
    <details class="sis-assunto">
      <summary>
        <div class="sis-assunto-topo"><strong>${esc(a.assunto)}</strong>${seloDominio(a.dominio)}</div>
        <p class="meta"><span class="tag">${esc(nomeCadeira(atual.m, a.cadeiraId))}</span> ${contas || 'Sem anotações ainda'}</p>
        ${a.porque ? `<p class="sis-porque">${esc(a.porque)}</p>` : ''}
      </summary>
      <div class="sis-assunto-corpo">
        ${a.itens.length ? `<ul class="sis-itens">${a.itens.slice(0, 6).map(linhaItem).join('')}</ul>${a.itens.length > 6 ? `<p class="meta">E mais ${a.itens.length - 6} na página do assunto.</p>` : ''}` : ''}
        <div class="sis-acoes"><a class="btn" href="${rotaAssunto(a)}">Abrir assunto</a><a class="btn btn-principal" href="${rotaEstudar(a.cadeiraId, a.assunto)}">${icone('estudo', 'ic-mini')} Estudar</a></div>
      </div>
    </details>`;
}

function desenharPainel(el) {
  const painel = el.querySelector('.sis-painel');
  const { m, sistema, estrutura } = atual;
  if (!estrutura) {
    painel.innerHTML = '';
    return;
  }
  const c = conteudo(estrutura);
  const daCadeira = (x) => !estado.cadeira || x.cadeiraId === estado.cadeira;
  const doGrupo = (id) => ({ assuntos: c.assuntos.filter((a) => a.grupo === id && daCadeira(a)), soltos: (c.soltos[id] ?? []).filter(daCadeira) });
  const grupos = GRUPOS.map((g) => ({ ...g, ...doGrupo(g.id) }));
  const g = grupos.find((x) => x.id === estado.grupo);
  const visiveis = estado.tudo ? g.assuntos : g.assuntos.slice(0, POR_VEZ);
  const t = c.totais;
  const totais = [
    [t.assuntos, 'assunto', 'assuntos'], [c.cadeiras.length, 'cadeira', 'cadeiras'], [t.duvidas, 'dúvida aberta', 'dúvidas abertas'],
    [t.materiais, 'material', 'materiais'], [t.cartoes, 'flashcard', 'flashcards'],
  ].filter(([n]) => n).map(([n, um, varios]) => `<span><b>${n}</b> ${n === 1 ? um : varios}</span>`).join('');
  painel.innerHTML = `
    <div class="cartao sis-resumo">
      <button class="btn-icone sis-fechar" data-fechar-estrutura aria-label="Voltar ao corpo inteiro">${icone('fechar')}</button>
      <p class="sobretitulo">${esc(sistema.nome)}</p>
      <h2>${esc(estrutura.nome)}</h2>
      <p>${esc(estrutura.resumo)}</p>
      <p class="sis-totais">${totais}</p>
      ${c.comecar ? `<a class="sis-comecar" href="${rotaEstudar(c.comecar.cadeiraId, c.comecar.assunto)}"><span><small>Comece por</small><b>${esc(c.comecar.assunto)}</b><small>${esc(nomeCadeira(m, c.comecar.cadeiraId))} · ${esc(c.comecar.motivo)}</small></span>${icone('seta')}</a>` : ''}
    </div>
    <div class="sis-filtros">
      <div class="chips" role="group" aria-label="Tipo de conteúdo">${grupos.map((x) => `<button class="chip ${x.id === g.id ? 'ativo' : ''}" data-grupo="${x.id}" aria-pressed="${x.id === g.id}">${esc(x.nome)} <small>${x.assuntos.length + x.soltos.length}</small></button>`).join('')}</div>
      <select class="filtro-select" data-cadeira aria-label="Cadeira"><option value="">Todas as cadeiras</option>${c.cadeiras.map((id) => `<option value="${esc(id)}" ${id === estado.cadeira ? 'selected' : ''}>${esc(nomeCadeira(m, id))}</option>`).join('')}</select>
    </div>
    <p class="meta sis-dica">${esc(g.dica)}</p>
    <div class="sis-assuntos">${visiveis.map(cartaoAssunto).join('')}</div>
    ${g.assuntos.length > visiveis.length ? `<button class="btn sis-mais" data-tudo>Ver mais ${g.assuntos.length - visiveis.length}</button>` : ''}
    ${g.soltos.length ? `<div class="cartao sis-soltos"><h3>${g.id === 'clinica' ? 'Suas anotações com clínica' : 'Suas curiosidades'}</h3><ul class="sis-itens">${g.soltos.slice(0, estado.tudo ? undefined : 6).map(linhaItem).join('')}</ul></div>` : ''}
    ${!g.assuntos.length && !g.soltos.length ? vazio(g.id === 'curiosidade' ? 'Quando você marcar uma dúvida como curiosidade, ela aparece aqui.' : 'Nada por aqui ainda.') : ''}
    <nav class="sis-vizinhas" aria-label="Outras estruturas"><span class="meta">Seguir o caminho do sangue</span>${['coracao', 'arterias', 'capilares', 'veias'].map((id) => estruturaPorId(sistema, id)).filter(Boolean).map((e) => (e.id === estrutura.id ? `<b>${esc(e.nome)}</b>` : `<a href="${rota(sistema, e)}">${esc(e.nome)}</a>`)).join(icone('proximo', 'ic-mini'))}</nav>`;

  painel.querySelector('[data-fechar-estrutura]').addEventListener('click', () => (location.hash = rota(sistema)));
  painel.querySelectorAll('[data-grupo]').forEach((b) => b.addEventListener('click', () => {
    Object.assign(estado, { grupo: b.dataset.grupo, tudo: false });
    desenharPainel(el);
    el.querySelector(`[data-grupo="${estado.grupo}"]`).focus({ preventScroll: true });
  }));
  painel.querySelector('[data-cadeira]').addEventListener('change', (e) => {
    Object.assign(estado, { cadeira: e.target.value, tudo: false });
    desenharPainel(el);
  });
  painel.querySelector('[data-tudo]')?.addEventListener('click', () => {
    estado.tudo = true;
    desenharPainel(el);
  });
  painel.querySelectorAll('[data-material]').forEach((b) => b.addEventListener('click', () => abrirMaterial(m, m.materiais.find((x) => x.id === b.dataset.material))));
}
