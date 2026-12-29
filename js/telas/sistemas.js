// Tela SISTEMAS: o corpo em 3D e, ao escolher um órgão, o corpo vai para o lado
// e aparece o que o Código M já tem sobre ele (regras em regras/sistemas.js).
//   #/sistemas                              corpo todo, com os órgãos principais
//   #/sistemas/<sistema>[/<órgão>]          um sistema ou um órgão
//   #/sistemas/<sistema>[/<órgão>]/duvidas  as dúvidas dele, abertas e fechadas

import { esc } from '../util/texto.js';
import { icone } from '../ui/icones.js';
import { vazio, seloDominio } from '../ui/componentes.js';
import { nomeCadeira } from '../dados/consultas.js';
import { carregarCatalogo } from '../regras/conexoes.js';
import { rotaEstudar } from '../regras/cadencia.js';
import { SISTEMAS, CORPO_TODO, GRUPOS, sistemaPorId, estruturaPorId, conteudoDaEstrutura, duvidasDe } from '../regras/sistemas.js';
import { mostrarImagens } from '../dados/drive.js';
import { criarCorpo, ORGAOS } from '../ui/corpo3d.js';
import { abrirMaterial } from './materiais.js';
import { cartaoDuvida, ligarDuvidas } from './duvidas.js';
import { novaDuvida } from './formularios.js';
import { corpoNoLugar, ligarDuvidasNoLugar } from '../ui/duvidaNoLugar.js';
import { oQueEstaAberto, reabrir } from '../ui/lugar.js';

const POR_VEZ = 5;
const ICONE_TIPO = { material: 'materiais', cartao: 'flashcard', producao: 'resumo', questao: 'questoes' };
const NOME_TIPO = { material: 'Material', cartao: 'Flashcard', producao: 'Resumativo', questao: 'Questão' };
const estado = { grupo: 'base', cadeira: '', tudo: false, status: 'abertas' };
const memoria = new Map(); // órgão → aba e filtros em que ele ficou, para o Voltar cair no mesmo lugar
let corpo = null; // o 3D da tela aberta
let duvidasAbertas = ''; // de que órgão ou sistema a aba de dúvidas está aberta
let atual = null; // { m, idx, sistema, estrutura, verDuvidas, conteudos }

const plural = (n, um, varios) => `${n} ${n === 1 ? um : varios}`;
const rota = (sistema, estrutura, duvidas) => ['#/sistemas', estrutura ? estrutura.sistema : sistema === CORPO_TODO && !duvidas ? '' : sistema.id, estrutura?.id, duvidas ? 'duvidas' : ''].filter(Boolean).join('/');
const chaveDe = (x) => `${x.sistema.id}/${x.estrutura?.id ?? ''}`;
/** Todos os órgãos de onde se está: o do sistema ou, no corpo todo, os de todos os sistemas. */
const orgaosDe = (sistema) => (sistema === CORPO_TODO ? SISTEMAS.flatMap((s) => s.estruturas) : sistema.estruturas);
const rotaAssunto = (x) => `#/cadeiras/${encodeURIComponent(x.cadeiraId)}/${encodeURIComponent(x.assunto)}`;

export async function render(el, m, [sistemaId, ...resto] = []) {
  const sistema = sistemaPorId(sistemaId);
  const verDuvidas = resto.at(-1) === 'duvidas';
  const estrutura = estruturaPorId(sistema, resto[0]);
  if (estrutura?.id !== atual?.estrutura?.id || sistema !== atual?.sistema) {
    if (atual) memoria.set(chaveDe(atual), { ...estado });
    Object.assign(estado, { grupo: 'base', cadeira: '', tudo: false }, memoria.get(chaveDe({ sistema, estrutura })));
  }
  const mesmaTela = el.querySelector('[data-sistemas]') && corpo;
  atual = { m, sistema, estrutura, verDuvidas, idx: atual?.idx ?? null, conteudos: new Map() };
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
  el.innerHTML = `
    <div class="sistemas" data-sistemas>
      <header class="cabecalho"><p class="sobretitulo">Estudar pelo corpo</p><h1>Sistemas</h1></header>
      <nav class="sis-lista" aria-label="Sistemas">${[CORPO_TODO, ...SISTEMAS].map((s) => `<a class="sis-sistema" data-sistema="${s.id}" href="${rota(s)}">${esc(s.nome)}</a>`).join('')}</nav>
      <div class="sis-palco">
        <div class="sis-corpo">
          <canvas aria-label="Corpo humano em 3D. Use os botões com o nome de cada órgão para escolher."></canvas>
          <div class="sis-etiquetas"></div>
          <a class="sis-canto" data-canto></a>
          <div class="sis-controles">
            <button class="btn-icone" data-girar="-1" aria-label="Girar para a esquerda">${icone('anterior')}</button>
            <button class="btn" data-centralizar></button>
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
      vista: idsDe(atual.sistema),
      fundo: fundoDe(atual.sistema),
      selecionado: atual.estrutura?.id ?? null,
      aoEscolher: (id) => (location.hash = rota(atual.sistema, estruturaPorId(atual.sistema, id), atual.verDuvidas)),
      aoProjetar: (projetar, largura, altura) => posicionarEtiquetas(el, projetar, largura, altura),
    });
  } catch (erro) {
    console.error(erro);
    corpo = null;
  }
  if (!corpo) {
    // Sem 3D neste aparelho: os nomes viram uma lista e o resto funciona igual
    el.querySelector('.sis-palco').classList.add('sem-3d');
    corpo = { mostrar() {}, destacar() {}, girar() {}, centralizar() {}, parar() {} };
  }
  el.querySelectorAll('[data-girar]').forEach((b) => b.addEventListener('click', () => corpo.girar(Number(b.dataset.girar) * 0.7)));
  el.querySelector('[data-centralizar]').addEventListener('click', () => {
    corpo.centralizar();
    // um passo de cada vez: do órgão para o sistema, do sistema para o corpo todo
    location.hash = rota(atual.estrutura || atual.verDuvidas ? atual.sistema : CORPO_TODO);
  });
}

const idsDe = (sistema) => sistema.estruturas.map((e) => e.id);
const fundoDe = (sistema) => (sistema === CORPO_TODO ? ['arterias', 'veias'] : []);

function desenharEtiquetas(el) {
  const caixa = el.querySelector('.sis-etiquetas');
  const { sistema } = atual;
  if (caixa.dataset.de !== sistema.id) {
    caixa.dataset.de = sistema.id;
    caixa.innerHTML = sistema.estruturas.map((e) => `<a class="sis-etiqueta" data-etiqueta="${e.id}" data-lado="${ORGAOS[e.id].ancora[0] < 0 ? -1 : 1}" href="${rota(sistema, e)}"><i></i><span><b>${esc(e.nome)}</b><small></small></span></a>`).join('');
    caixa.querySelectorAll('[data-etiqueta]').forEach((a) => {
      a.addEventListener('pointerenter', () => corpo.destacar(a.dataset.etiqueta));
      a.addEventListener('pointerleave', () => corpo.destacar(null));
      a.addEventListener('focus', () => corpo.destacar(a.dataset.etiqueta));
      a.addEventListener('blur', () => corpo.destacar(null));
    });
  }
  caixa.querySelectorAll('[data-etiqueta]').forEach((a) => {
    a.dataset.larg = '';
    a.querySelector('small').textContent = plural(conteudo(estruturaPorId(sistema, a.dataset.etiqueta)).totais.assuntos, 'assunto', 'assuntos');
  });
}

/** Põe cada nome ao lado do corpo, ligado ao órgão por uma linha, sem um cobrir o outro. */
function posicionarEtiquetas(el, projetar, largura, altura) {
  const estreita = largura < 560;
  const vao = estreita ? 40 : 48;
  const [meio] = projetar([0, 1, 0]);
  const coluna = Math.abs(projetar([0, 1.5, 0])[1] - projetar([0, 1, 0])[1]) * (estreita ? 0.42 : 0.62);
  const lados = { '-1': [], 1: [] };
  el.querySelectorAll('[data-etiqueta]').forEach((a) => {
    const [x, y] = projetar(ORGAOS[a.dataset.etiqueta].ancora);
    // troca de lado só quando o corpo girou bastante, para o nome não ficar pulando
    if ((x - meio) * Number(a.dataset.lado) < -24) a.dataset.lado = -Number(a.dataset.lado);
    // perto da borda da tela o nome não cabe ao lado: sobe para cima do ponto
    const larg = (a.dataset.larg ||= a.querySelector('span').offsetWidth || '') && Number(a.dataset.larg);
    const folga = Number(a.dataset.lado) < 0 ? x : largura - x;
    lados[a.dataset.lado].push({ a, x, y, larg, alvo: folga < larg + 20 && folga > 0 && Math.abs(x - meio) > coluna ? y - 34 : y });
  });
  for (const [lado, lista] of Object.entries(lados)) {
    lista.sort((p, q) => p.y - q.y);
    lista.forEach((e, i) => { if (i) e.alvo = Math.max(e.alvo, lista[i - 1].alvo + vao); });
    // o que foi empurrado para baixo divide a folga com os de cima
    for (let i = lista.length - 1; i > 0; i--) {
      const sobra = lista[i].alvo - lista[i].y;
      if (sobra > 0 && lista[i].alvo - lista[i - 1].alvo <= vao + 0.5) for (let k = i; k >= 0 && (k === i || lista[k + 1].alvo - lista[k].alvo < vao); k--) lista[k].alvo = k === i ? lista[k].alvo - sobra / 2 : lista[k + 1].alvo - vao;
    }
    for (const { a, x, y, alvo, larg } of lista) {
      const s = Number(lado);
      const dentro = (s < 0 ? x : largura - x) - larg - 2; // até onde dá para afastar sem cortar
      const dx = Math.min(Math.max(estreita ? 18 : 36, s * (meio - x) + coluna), dentro) * s;
      const dy = alvo - y;
      a.style.transform = `translate(${x.toFixed(1)}px, ${y.toFixed(1)}px)`;
      a.style.setProperty('--dx', `${dx.toFixed(1)}px`);
      a.style.setProperty('--dy', `${dy.toFixed(1)}px`);
      a.style.setProperty('--comp', `${Math.hypot(dx, dy).toFixed(1)}px`);
      a.style.setProperty('--ang', `${Math.atan2(dy, dx).toFixed(3)}rad`);
      a.classList.toggle('fora', x < 8 || x > largura - 8 || y < 8 || y > altura - 20);
    }
  }
}

function mostrar(el) {
  const { m, idx, sistema, estrutura, verDuvidas } = atual;
  el.querySelector('.sis-palco').classList.toggle('aberta', Boolean(estrutura || verDuvidas));
  el.querySelectorAll('[data-sistema]').forEach((a) => {
    const aqui = a.dataset.sistema === sistema.id;
    a.classList.toggle('ativo', aqui);
    if (aqui) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
    if (aqui) a.parentElement.scrollTo({ left: a.offsetLeft - a.parentElement.offsetLeft - 60, behavior: 'smooth' });
  });
  desenharEtiquetas(el);
  corpo.mostrar(idsDe(sistema), fundoDe(sistema), estrutura?.id ?? null);
  const { abertas } = duvidasDe(idx, m, estrutura ? [estrutura] : orgaosDe(sistema));
  const canto = el.querySelector('[data-canto]');
  canto.href = rota(sistema, estrutura, true);
  canto.innerHTML = `${icone('duvidas', 'ic-mini')} ${abertas.length ? `<b>${abertas.length}</b> ${abertas.length === 1 ? 'dúvida aberta' : 'dúvidas abertas'}` : 'Dúvidas'}`;
  canto.hidden = verDuvidas;
  const voltar = el.querySelector('[data-centralizar]');
  voltar.textContent = estrutura && sistema !== CORPO_TODO ? `Todo o ${sistema.nome.toLowerCase()}` : 'Corpo todo';
  if (verDuvidas && !estrutura) desenharDuvidasGerais(el);
  else desenharPainel(el);
  // no celular as dúvidas ficam abaixo do corpo: leva até elas ao abrir (e não a cada dúvida sanada)
  const abriu = verDuvidas ? `${sistema.id}/${estrutura?.id ?? ''}` : '';
  if (abriu && abriu !== duvidasAbertas && matchMedia('(max-width: 860px)').matches) setTimeout(() => el.querySelector('.sis-duvidas-topo, .sis-resumo')?.scrollIntoView({ behavior: 'smooth', block: 'center' }), 550);
  duvidasAbertas = abriu;
}

/** Lista de dúvidas com o interruptor abertas/fechadas (usada no órgão, no sistema e no corpo todo). */
function blocoDuvidas({ abertas, fechadas }) {
  const total = abertas.length + fechadas.length;
  const lista = estado.status === 'abertas' ? abertas : fechadas;
  const vazia = !total ? 'Nenhuma dúvida sua ligada a esta parte do corpo ainda.' : estado.status === 'abertas' ? 'Tudo sanado por aqui.' : 'Nenhuma dúvida fechada por aqui ainda.';
  return `
    <div class="sis-duvidas-topo">
      <div class="chips" role="group" aria-label="Situação das dúvidas">${[['abertas', 'Abertas', abertas], ['fechadas', 'Fechadas', fechadas]].map(([id, nome, l]) => `<button class="chip ${id === estado.status ? 'ativo' : ''}" data-status="${id}" aria-pressed="${id === estado.status}">${nome} <small>${l.length}</small></button>`).join('')}</div>
      <button class="btn" data-nova-duvida>${icone('duvidas', 'ic-mini')} + Dúvida</button>
    </div>
    ${total ? `<div class="progresso sis-progresso" role="img" aria-label="${fechadas.length} de ${total} fechadas"><span style="width:${Math.round((fechadas.length / total) * 100)}%"></span></div><p class="meta sis-dica">${fechadas.length} de ${total} ${total === 1 ? 'fechada' : 'fechadas'}</p>` : ''}
    <div class="lista-duvidas">${lista.map((d) => cartaoDuvida(atual.m, d, { noLugar: corpoNoLugar(atual.m, d) })).join('') || vazio(vazia)}</div>`;
}

function ligarBlocoDuvidas(painel, redesenhar) {
  painel.querySelectorAll('[data-status]').forEach((b) => b.addEventListener('click', () => {
    estado.status = b.dataset.status;
    redesenhar();
    painel.querySelector(`[data-status="${estado.status}"]`).focus({ preventScroll: true });
  }));
  painel.querySelector('[data-nova-duvida]').addEventListener('click', () => novaDuvida(atual.m, { cadeiraId: estado.cadeira }));
  ligarDuvidas(painel, atual.m);
}

/** Dúvidas de um sistema (separadas por órgão) ou do corpo todo (separadas por sistema). */
function desenharDuvidasGerais(el) {
  const painel = el.querySelector('.sis-painel');
  const { m, idx, sistema } = atual;
  const abertos = abertosDaqui(painel);
  const todo = sistema === CORPO_TODO;
  const partes = (todo ? SISTEMAS : sistema.estruturas)
    .map((x) => ({ nome: x.nome, href: todo ? rota(x, null, true) : rota(sistema, x, true), n: duvidasDe(idx, m, todo ? x.estruturas : [x]).abertas.length }))
    .sort((a, b) => b.n - a.n);
  painel.innerHTML = `
    <div class="cartao sis-resumo">
      <button class="btn-icone sis-fechar" data-fechar-estrutura aria-label="Fechar as dúvidas">${icone('fechar')}</button>
      <p class="sobretitulo">${esc(sistema.nome)}</p>
      <h2>Dúvidas</h2>
      <p>${todo ? 'Escolha um sistema para ir sanando por partes.' : 'Escolha um órgão, aqui ou no corpo, para ir sanando por partes.'}</p>
      <div class="sis-partes">${partes.map((x) => `<a class="sis-parte ${x.n ? '' : 'zerada'}" href="${x.href}">${esc(x.nome)} <b>${x.n}</b></a>`).join('')}</div>
    </div>
    ${blocoDuvidas(duvidasDe(idx, m, orgaosDe(sistema)))}
    ${todo ? '<p class="meta sis-dica">Aqui entram só as dúvidas ligadas a algum órgão. <a href="#/duvidas">Ver todas as dúvidas</a></p>' : ''}`;
  painel.querySelector('[data-fechar-estrutura]').addEventListener('click', () => (location.hash = rota(sistema)));
  ligarBlocoDuvidas(painel, () => desenharDuvidasGerais(el));
  ligarNoLugar(painel);
  reabrir(painel, abertos);
}

/** O que está aberto no painel, só se ele ainda é do mesmo órgão ou sistema. */
function abertosDaqui(painel) {
  const mesmo = painel.dataset.de === chaveDe(atual);
  painel.dataset.de = chaveDe(atual);
  return mesmo ? oQueEstaAberto(painel) : [];
}

/** Dúvidas que abrem e se editam ali mesmo, com as imagens do Drive. */
function ligarNoLugar(painel) {
  ligarDuvidasNoLugar(painel, atual.m, { aoDesenhar: mostrarImagens });
  mostrarImagens(painel);
}

function linhaItem(i) {
  if (i.tipo === 'duvida') {
    const d = atual.m.duvidas.find((x) => x.id === i.id);
    return `<li>${icone('duvidas', 'ic-mini')}<details class="sis-duvida" data-chave="duvida:${esc(i.id)}"><summary>${esc(i.titulo)}<small class="meta">Dúvida ${i.aberta ? 'em aberto' : 'sanada'} · <span class="sis-ver">ver resposta</span></small></summary>${corpoNoLugar(atual.m, d)}</details></li>`;
  }
  const abre = i.tipo === 'material'
    ? `<button class="link-botao" data-material="${esc(i.id)}">${esc(i.titulo)}</button>`
    : `<a href="${rotaAssunto(i)}">${esc(i.titulo)}</a>`;
  return `<li>${icone(ICONE_TIPO[i.tipo], 'ic-mini')}<span>${abre}<small class="meta">${NOME_TIPO[i.tipo]}</small></span></li>`;
}

function cartaoAssunto(a) {
  const n = (tipo) => a.itens.filter((i) => i.tipo === tipo).length;
  const contas = [
    [n('duvida'), 'dúvida', 'dúvidas'], [n('material'), 'material', 'materiais'], [n('cartao'), 'flashcard', 'flashcards'],
    [n('questao'), 'questão', 'questões'], [n('producao'), 'resumativo', 'resumativos'],
  ].filter(([x]) => x).map((x) => plural(...x)).join(' · ');
  return `
    <details class="sis-assunto" data-chave="assunto:${esc(a.cadeiraId)}/${esc(a.assunto)}">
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
  const { m, idx, sistema, estrutura, verDuvidas } = atual;
  if (!estrutura) {
    painel.innerHTML = '';
    return;
  }
  const abertos = abertosDaqui(painel);
  const c = conteudo(estrutura);
  const daCadeira = (x) => !estado.cadeira || x.cadeiraId === estado.cadeira;
  const doGrupo = (id) => ({ assuntos: c.assuntos.filter((a) => a.grupo === id && daCadeira(a)), soltos: (c.soltos[id] ?? []).filter(daCadeira) });
  const grupos = GRUPOS.map((g) => ({ ...g, ...doGrupo(g.id) }));
  const g = grupos.find((x) => x.id === estado.grupo);
  const todas = duvidasDe(idx, m, [estrutura]);
  const duvidas = { abertas: todas.abertas.filter(daCadeira), fechadas: todas.fechadas.filter(daCadeira) };
  const cadeiras = [...new Set([...c.cadeiras, ...todas.abertas.concat(todas.fechadas).map((d) => d.cadeiraId)])];
  const visiveis = estado.tudo ? g.assuntos : g.assuntos.slice(0, POR_VEZ);
  const t = c.totais;
  const totais = [
    [t.assuntos, 'assunto', 'assuntos'], [c.cadeiras.length, 'cadeira', 'cadeiras'], [t.duvidas, 'dúvida aberta', 'dúvidas abertas'],
    [t.materiais, 'material', 'materiais'], [t.cartoes, 'flashcard', 'flashcards'],
  ].filter(([n]) => n).map(([n, um, varios]) => `<span><b>${n}</b> ${n === 1 ? um : varios}</span>`).join('');
  const vizinhas = sistema.id === 'cardiovascular' ? ['coracao', 'arterias', 'capilares', 'veias'].map((id) => estruturaPorId(sistema, id)) : sistema.estruturas;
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
      <div class="chips" role="group" aria-label="Tipo de conteúdo">${grupos.map((x) => `<button class="chip ${!verDuvidas && x.id === g.id ? 'ativo' : ''}" data-grupo="${x.id}" aria-pressed="${!verDuvidas && x.id === g.id}">${esc(x.nome)} <small>${x.assuntos.length + x.soltos.length}</small></button>`).join('')}<button class="chip ${verDuvidas ? 'ativo' : ''}" data-ver-duvidas aria-pressed="${verDuvidas}">Dúvidas <small>${duvidas.abertas.length}</small></button></div>
      <select class="filtro-select" data-cadeira aria-label="Cadeira"><option value="">Todas as cadeiras</option>${cadeiras.map((id) => `<option value="${esc(id)}" ${id === estado.cadeira ? 'selected' : ''}>${esc(nomeCadeira(m, id))}</option>`).join('')}</select>
    </div>
    ${verDuvidas ? blocoDuvidas(duvidas) : `<p class="meta sis-dica">${esc(g.dica)}</p>
    <div class="sis-assuntos">${visiveis.map(cartaoAssunto).join('')}</div>
    ${g.assuntos.length > visiveis.length ? `<button class="btn sis-mais" data-tudo>Ver mais ${g.assuntos.length - visiveis.length}</button>` : ''}
    ${g.soltos.length ? `<div class="cartao sis-soltos"><h3>${g.id === 'clinica' ? 'Suas anotações com clínica' : 'Suas curiosidades'}</h3><ul class="sis-itens">${g.soltos.slice(0, estado.tudo ? undefined : 6).map(linhaItem).join('')}</ul></div>` : ''}
    ${!g.assuntos.length && !g.soltos.length ? vazio(g.id === 'curiosidade' ? 'Quando você marcar uma dúvida como curiosidade, ela aparece aqui.' : 'Nada por aqui ainda.') : ''}`}
    <nav class="sis-vizinhas" aria-label="Outros órgãos"><span class="meta">${sistema.id === 'cardiovascular' ? 'Seguir o caminho do sangue' : 'No mesmo sistema'}</span>${vizinhas.map((e) => (e.id === estrutura.id ? `<b>${esc(e.nome)}</b>` : `<a href="${rota(sistema, e, verDuvidas)}">${esc(e.nome)}</a>`)).join(sistema.id === 'cardiovascular' ? icone('proximo', 'ic-mini') : '<span aria-hidden="true">·</span>')}</nav>`;

  painel.querySelector('[data-fechar-estrutura]').addEventListener('click', () => (location.hash = rota(sistema)));
  painel.querySelectorAll('[data-grupo]').forEach((b) => b.addEventListener('click', () => {
    Object.assign(estado, { grupo: b.dataset.grupo, tudo: false });
    if (verDuvidas) return (location.hash = rota(sistema, estrutura));
    desenharPainel(el);
    el.querySelector(`[data-grupo="${estado.grupo}"]`).focus({ preventScroll: true });
  }));
  painel.querySelector('[data-ver-duvidas]').addEventListener('click', () => (location.hash = rota(sistema, estrutura, true)));
  if (verDuvidas) ligarBlocoDuvidas(painel, () => desenharPainel(el));
  painel.querySelector('[data-cadeira]').addEventListener('change', (e) => {
    Object.assign(estado, { cadeira: e.target.value, tudo: false });
    desenharPainel(el);
  });
  painel.querySelector('[data-tudo]')?.addEventListener('click', () => {
    estado.tudo = true;
    desenharPainel(el);
  });
  painel.querySelectorAll('[data-material]').forEach((b) => b.addEventListener('click', () => abrirMaterial(m, m.materiais.find((x) => x.id === b.dataset.material))));
  ligarNoLugar(painel);
  reabrir(painel, abertos);
}
