// Tela MATERIAIS — links de slides, resumos, gravações, livros… por cadeira
// e assunto, com ícone por tipo. Material da turma fica separado do seu,
// com um check rápido de "já copiei". Gravações, vídeos do YouTube e
// arquivos do Drive abrem no visualizador lateral, sem sair do Código M.
// Excluir não apaga na hora: o material vai para Pendências › A excluir.

import { esc, formatar } from '../util/texto.js';
import { formatoCurto } from '../util/datas.js';
import { icone } from '../ui/icones.js';
import { blocoNotas, ligarNotas } from '../ui/notasRapidas.js';
import { caixaSelecao, ligarSelecao, selecaoAtiva } from '../ui/selecaoMateriais.js';
import { chips, seletorCadeira, ligarFiltros, vazio, aviso, casa, casaPalavras, kpi, obsRecolhida } from '../ui/componentes.js';
import { botaoCompartilhar, ligarCompartilhar } from '../ui/compartilhar.js';
import { papelAtual } from '../dados/arquivos.js';
import { atualizar } from '../dados/dataSource.js';
import { nomeCadeira, periodoCadeira } from '../dados/consultas.js';
import { novoMaterial, editarMaterial, novaDuvida } from './formularios.js';
import { formaDeVer, baixar } from '../dados/drive.js';
import { abrirVisualizador } from '../ui/visualizador.js';
import { abrirModoAula } from '../ui/modoAula.js';
import { sortearPergunta } from '../regras/perguntas.js';

const estado = { cadeira: '', origem: 'todas', busca: '', tipo: '', periodo: '', assunto: '', ordem: 'assunto' };
let perguntaAtual = null;
let respostaVisivel = false;

/** Ícone do tipo de material (pela aba Config). */
export const iconeTipo = (m, tipo) => m.config.tiposMaterial.find((t) => t.nome === tipo)?.icone ?? 'arquivo';

/** Achar um material pelo id (inclui os "virtuais" que vêm do link de uma avaliação). */
const acharMaterial = (m, id) => m.materiais.find((x) => x.id === id) ?? materiaisDeAvaliacoes(m).find((x) => x.id === id);

/**
 * Avaliações antigas guardavam o material só no campo "link": viram itens
 * de material (só leitura) para aparecerem também no material da cadeira.
 */
export function materiaisDeAvaliacoes(m, { cadeiraId = '' } = {}) {
  return m.avaliacoes
    .filter((a) => a.link && (!cadeiraId || a.cadeiraId === cadeiraId) && !m.materiais.some((x) => x.link === a.link))
    .map((a) => ({
      id: `av:${a.id}`, virtual: true, criado: a.data, cadeiraId: a.cadeiraId, assunto: '', tipo: 'Trabalho da disciplina',
      titulo: `Material: ${a.titulo}`, link: a.link, origem: 'Minha', obs: '', driveId: '', avaliacaoId: a.id, assuntosExtra: [],
    }));
}

/** Linha de um material (também usada nas páginas da cadeira, do assunto e da avaliação). */
export function linhaMaterial(m, x, { mostrarCadeira = true, mostrarAssunto = false, atalho = false } = {}) {
  const onde = [mostrarCadeira ? nomeCadeira(m, x.cadeiraId) : '', (mostrarCadeira || mostrarAssunto) ? x.assunto || (x.avaliacaoId ? '' : 'sem assunto') : ''].filter(Boolean).join(' · ');
  const av = x.avaliacaoId && m.avaliacoes.find((a) => a.id === x.avaliacaoId);
  const forma = formaDeVer(x);
  const titulo = esc(x.titulo || x.link);
  return `
    <li class="material ${atalho ? 'material-atalho' : ''}">
      ${caixaSelecao(x)}
      <span class="material-icone">${icone(iconeTipo(m, x.tipo))}</span>
      <div class="material-texto">
        ${forma.tipo ? `<button class="link-botao t-forte" data-ver-material="${esc(x.id)}" title="Abrir aqui ao lado">${titulo}</button>`
          : x.link ? `<a href="${esc(x.link)}" target="_blank" rel="noopener" class="t-forte">${titulo}</a>` : `<span class="t-forte">${titulo}</span>`}
        <p class="meta">${esc(x.tipo)}${onde ? ` · ${esc(onde)}` : ''}${x.criado ? ` · ${formatoCurto(x.criado)}` : ''}
          ${av ? ` · <span class="tag tag-av" title="Material da avaliação">${icone('avaliacoes', 'ic-mini')} ${esc(av.titulo)}</span>` : ''}
          ${atalho ? ` · <span class="tag tag-atalho" title="Ligado também a este assunto">${icone('link', 'ic-mini')} atalho de ${esc(x.assunto || nomeCadeira(m, x.cadeiraId))}</span>` : ''}</p>
        ${obsRecolhida(x.obs)}
      </div>
      ${x.driveId ? `<span class="tag tag-ok" title="Guardado no Drive">${icone('nuvem', 'ic-mini')} Drive</span>` : ''}
      ${x.autor ? `<span class="tag tag-sigla" title="Enviado por colaboradora">${esc(x.autor)}</span>` : `<span class="tag ${x.origem === 'Turma' ? 'tag-turma' : ''}">${esc(x.origem)}</span>`}
      ${x.origem === 'Turma' ? `<label class="copiado" title="Já copiei para a minha pasta"><input type="checkbox" data-copiado="${esc(x.id)}" ${x.copiado ? 'checked' : ''}> copiado</label>` : ''}
      <span class="material-botoes">
        ${forma.tipo ? `<button class="btn-mini" data-ver-material="${esc(x.id)}" title="Assistir / ler aqui" aria-label="Abrir ${titulo} aqui">${icone('play', 'ic-mini')}</button>` : ''}
        ${forma.driveId ? `<button class="btn-mini" data-baixar-material="${esc(x.id)}" title="Baixar sem abrir o Drive" aria-label="Baixar ${titulo}">${icone('baixar', 'ic-mini')}</button>` : ''}
        ${botaoCompartilhar(m, x)}
        <button class="btn-mini" data-editar-material="${esc(x.id)}" title="${x.virtual ? 'Abrir a avaliação' : 'Editar, observar ou mudar de lugar'}" aria-label="Editar ${titulo}">${icone('anotacao', 'ic-mini')}</button>
        ${x.virtual ? '' : `<button class="btn-mini btn-mini-perigo" data-excluir-material="${esc(x.id)}" title="Excluir (vai para Pendências › A excluir)" aria-label="Excluir ${titulo}">${icone('lixeira', 'ic-mini')}</button>`}
      </span>
    </li>`;
}

/** Excluir: o material sai das listas e espera confirmação em Pendências › A excluir. */
export async function pedirExclusao(m, x) {
  if (!confirm(`Excluir “${x.titulo}”?\n\nEle sai das listas e fica em Pendências › A excluir até você confirmar. Nada é apagado agora.`)) return false;
  try {
    await atualizar('Materiais', x.id, { status: 'A excluir' });
    aviso('Foi para Pendências › A excluir.');
    return true;
  } catch (e) {
    aviso(e.message);
    return false;
  }
}

/** Abre o material no visualizador lateral (ou em outra aba, se não der para mostrar aqui). */
export function abrirMaterial(m, x) {
  const forma = formaDeVer(x);
  if (!forma.tipo) {
    if (x.link) window.open(x.link, '_blank', 'noopener');
    return;
  }
  abrirVisualizador({
    titulo: x.titulo || x.tipo,
    forma,
    link: x.link,
    contexto: [nomeCadeira(m, x.cadeiraId), x.assunto].filter(Boolean).join(' · '),
    onde: { cadeiraId: x.cadeiraId, assunto: x.assunto },
    aoBaixar: forma.driveId ? () => baixar(forma.driveId, x.titulo) : null,
    aoNovaDuvida: () => novaDuvida(m, { cadeiraId: x.cadeiraId, assunto: x.assunto, materialId: x.virtual ? '' : x.id }),
    aoModoAula: () => abrirModoAula(m, { cadeiraId: x.cadeiraId, assunto: x.assunto }),
    aoExcluir: x.virtual ? null : () => pedirExclusao(m, x),
    notas: x.virtual ? null : {
      html: blocoNotas(m, { cadeiraId: x.cadeiraId, assunto: x.assunto, refAba: 'Materiais', refId: x.id },
        { local: forma.tipo === 'youtube' || /grava|v[ií]deo/i.test(x.tipo) ? { rotulo: 'Minuto', dica: 'Ex.: 12:30' } : { rotulo: 'Página', dica: 'Página ou slide, ex.: 14' },
          vazioTexto: 'Anote detalhes, resumos ou curiosidades deste material. Ficam aqui e na página do assunto.' }),
      ligar: (painel) => ligarNotas(painel, m),
    },
  });
}

export function ligarMateriais(el, m) {
  el.querySelectorAll('[data-copiado]').forEach((cb) =>
    cb.addEventListener('change', async () => {
      cb.disabled = true;
      try {
        await atualizar('Materiais', cb.dataset.copiado, { copiado: cb.checked });
      } catch (e) {
        cb.checked = !cb.checked;
        cb.disabled = false;
        aviso(e.message);
      }
    })
  );
  if (!m) return;
  ligarSelecao(el, m);
  ligarCompartilhar(el, m);
  el.querySelectorAll('[data-editar-material]').forEach((b) =>
    b.addEventListener('click', async () => {
      const x = acharMaterial(m, b.dataset.editarMaterial);
      if (x?.virtual) {
        const { abrirAvaliacao } = await import('./avaliacao.js');
        abrirAvaliacao(m, m.avaliacoes.find((a) => a.id === x.avaliacaoId));
      } else editarMaterial(m, x);
    })
  );
  el.querySelectorAll('[data-ver-material]').forEach((b) => b.addEventListener('click', () => abrirMaterial(m, acharMaterial(m, b.dataset.verMaterial))));
  el.querySelectorAll('[data-baixar-material]').forEach((b) =>
    b.addEventListener('click', async () => {
      const x = acharMaterial(m, b.dataset.baixarMaterial);
      b.disabled = true;
      try {
        await baixar(formaDeVer(x).driveId, x.titulo);
      } catch (e) {
        aviso(e.message);
      } finally {
        b.disabled = false;
      }
    })
  );
  el.querySelectorAll('[data-excluir-material]').forEach((b) => b.addEventListener('click', () => pedirExclusao(m, acharMaterial(m, b.dataset.excluirMaterial))));
}

/** Cartão "Pergunta de estudo ativo" (sorteio sem IA). */
function cartaoPergunta(m) {
  const p = perguntaAtual;
  return `
    <section class="cartao pergunta-ativa">
      <header class="cartao-topo"><h2>${icone('pergunta')}<span>Pergunta de estudo ativo</span></h2>
        <button class="btn" data-sortear>${icone('ia', 'ic-mini')} ${p ? 'Outra pergunta' : 'Sortear pergunta'}</button></header>
      <div class="cartao-corpo">
        ${p ? `
          <p class="pa-texto">${esc(p.texto)}</p>
          <p class="meta">${esc(p.origem)} · <a href="#/cadeiras/${encodeURIComponent(p.cadeiraId)}${p.assunto ? `/${encodeURIComponent(p.assunto)}` : ''}">${esc(nomeCadeira(m, p.cadeiraId))}${p.assunto ? ` · ${esc(p.assunto)}` : ''}</a></p>
          ${p.resposta ? (respostaVisivel ? `<div class="pa-resposta">${formatar(p.resposta)}</div>` : '<button class="btn-mini" data-ver-resposta>Ver resposta</button>') : '<p class="meta">Responda de memória (em voz alta ou no papel) e depois confira no material do assunto.</p>'}`
        : `<p class="meta">Sorteia uma pergunta dos seus cartões, das dúvidas já sanadas ou de modelos sobre os assuntos que já tiveram aula${estado.cadeira ? ' desta cadeira' : ''}. Responda sem consultar.</p>`}
      </div>
    </section>`;
}

export function render(el, m) {
  const redesenhar = () => render(el, m);
  const todos = [...m.materiais, ...materiaisDeAvaliacoes(m)];
  // Assunto escolhido que não existe mais na cadeira escolhida: volta para "todos"
  if (estado.assunto && !todos.some((x) => x.assunto === estado.assunto && (!estado.cadeira || x.cadeiraId === estado.cadeira))) estado.assunto = '';
  // Texto em que a busca procura: título, assunto, tipo, observação, cadeira, período, nome do arquivo, autor e as notas do material
  const notasPorMaterial = new Map();
  for (const n of m.anotacoes ?? []) if (n.refAba === 'Materiais') notasPorMaterial.set(n.refId, `${notasPorMaterial.get(n.refId) ?? ''} ${n.texto} ${n.local}`);
  const textoDe = (x) => `${x.titulo} ${x.assunto} ${x.tipo} ${x.obs} ${nomeCadeira(m, x.cadeiraId)} ${periodoCadeira(m, x.cadeiraId)} ${x.nomeOriginal ?? ''} ${x.autor ?? ''} ${notasPorMaterial.get(x.id) ?? ''}`;
  const semTipo = todos.filter(
    (x) =>
      (!estado.periodo || periodoCadeira(m, x.cadeiraId) === estado.periodo) &&
      (!estado.cadeira || x.cadeiraId === estado.cadeira) &&
      (!estado.assunto || x.assunto === estado.assunto) &&
      (estado.origem === 'todas' || (estado.origem === 'privados' ? x.privado : estado.origem === 'colab' ? Boolean(x.autor) : estado.origem === 'minhas' ? x.origem !== 'Turma' && !x.autor : x.origem === 'Turma')) &&
      casaPalavras(textoDe(x), estado.busca)
  );
  const lista = semTipo.filter((x) => !estado.tipo || x.tipo === estado.tipo);
  if (estado.ordem === 'recentes') lista.sort((a, b) => (b.criado || '').localeCompare(a.criado || ''));
  // Agrupa por cadeira > assunto (material de avaliação sem assunto: grupo da avaliação); "recentes" = lista única
  const grupos = new Map();
  for (const x of lista) {
    const k = estado.ordem === 'recentes' ? 'recentes' : `${x.cadeiraId}|${x.assunto}`;
    if (!grupos.has(k)) grupos.set(k, []);
    grupos.get(k).push(x);
  }
  const contaTipo = new Map();
  semTipo.forEach((x) => contaTipo.set(x.tipo, (contaTipo.get(x.tipo) || 0) + 1));
  const periodos = [...new Set(m.modulos.map((x) => x.periodo).filter(Boolean))];
  const assuntosFiltro = [...new Set(todos.filter((x) => x.assunto && (!estado.cadeira || x.cadeiraId === estado.cadeira)).map((x) => x.assunto))].sort((a, b) => a.localeCompare(b));
  const turmaPendente = m.materiais.filter((x) => x.origem === 'Turma' && !x.copiado).length;
  const tipos = [...new Set([...m.config.tiposMaterial.map((t) => t.nome)])];

  el.innerHTML = `
    <header class="cabecalho cabecalho-linha">
      <div><p class="sobretitulo">Links organizados por cadeira e assunto</p><h1>Materiais</h1></div>
      <div class="acoes-topo"><button class="btn btn-selecao ${selecaoAtiva() ? 'ativo' : ''}" data-modo-selecao>${icone('check', 'ic-mini')} ${selecaoAtiva() ? 'Sair da seleção' : 'Selecionar vários'}</button><button class="btn btn-principal" data-novo>${icone('materiais', 'ic-mini')} + Material</button></div>
    </header>
    <div class="kpis">
      ${kpi({ rotulo: 'Materiais', valor: m.materiais.length })}
      ${kpi({ rotulo: 'Meus', valor: m.materiais.filter((x) => x.origem !== 'Turma').length })}
      ${kpi({ rotulo: 'Da turma ainda não copiados', valor: turmaPendente, tom: turmaPendente ? 'alerta' : '' })}
      ${kpi({ rotulo: 'A excluir', valor: m.materiaisAExcluir.length, sub: 'esperando confirmação', href: '#/pendencias', tom: m.materiaisAExcluir.length ? 'alerta' : '' })}
    </div>
    ${cartaoPergunta(m)}
    <div class="filtros">
      ${chips('origem', [['todas', 'Todos'], ['minhas', 'Meus'], ['turma', 'Da turma'], ['colab', 'Colaboradoras'], ...(papelAtual(m).papel === 'dona' ? [['privados', 'Só eu vejo']] : [])], estado.origem)}
      ${periodos.length > 1 ? `<select class="filtro-select" data-filtro-select="periodo" aria-label="Período"><option value="">Todos os períodos</option>${periodos.map((p) => `<option ${p === estado.periodo ? 'selected' : ''}>${esc(p)}</option>`).join('')}</select>` : ''}
      ${seletorCadeira(m, estado.cadeira)}
      <select class="filtro-select" data-filtro-select="assunto" aria-label="Assunto"><option value="">Todos os assuntos</option>${assuntosFiltro.map((a) => `<option ${a === estado.assunto ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select>
      <select class="filtro-select" data-filtro-select="tipo" aria-label="Tipo"><option value="">Todos os tipos (${semTipo.length})</option>${tipos.filter((t) => contaTipo.has(t) || t === estado.tipo).map((t) => `<option value="${esc(t)}" ${t === estado.tipo ? 'selected' : ''}>${esc(t)} (${contaTipo.get(t) ?? 0})</option>`).join('')}</select>
      <input class="filtro-texto filtro-busca-materiais" type="search" placeholder="Buscar: palavras do título, observação, notas, arquivo…" data-filtro-texto="busca" value="${esc(estado.busca)}">
      ${chips('ordem', [['assunto', 'Por assunto'], ['recentes', 'Mais recentes']], estado.ordem)}
    </div>
    <p class="meta resultado-busca">${lista.length} material(is)${estado.busca || estado.tipo || estado.cadeira || estado.assunto || estado.periodo ? ' com esses filtros' : ''}</p>
    ${grupos.size ? [...grupos.entries()].map(([k, itens]) => {
      if (k === 'recentes') return `<ul class="lista-materiais">${itens.map((x) => linhaMaterial(m, x, { mostrarCadeira: true, mostrarAssunto: true })).join('')}</ul>`;
      const [cad, ass] = k.split('|');
      return `<section class="grupo-material">
        <h2 class="grupo-titulo"><a href="#/cadeiras/${encodeURIComponent(cad)}${ass ? `/${encodeURIComponent(ass)}` : ''}">${esc(nomeCadeira(m, cad))}${ass ? ` <span>· ${esc(ass)}</span>` : ''}</a></h2>
        <ul class="lista-materiais">${itens.map((x) => linhaMaterial(m, x, { mostrarCadeira: false })).join('')}</ul>
      </section>`;
    }).join('') : vazio('Nenhum material com esses filtros. Use “+ Material” ou o botão dentro de cada assunto.')}`;

  ligarFiltros(el, estado, () => {
    perguntaAtual = null;
    redesenhar();
  });
  ligarMateriais(el, m);
  el.querySelector('[data-novo]').addEventListener('click', () => novoMaterial(m, { cadeiraId: estado.cadeira, tipo: estado.tipo }));
  el.querySelector('[data-sortear]').addEventListener('click', () => {
    perguntaAtual = sortearPergunta(m, { cadeiraId: estado.cadeira });
    respostaVisivel = false;
    if (!perguntaAtual) aviso('Ainda não há cartões, dúvidas sanadas nem aulas dadas para sortear.');
    redesenhar();
  });
  el.querySelector('[data-ver-resposta]')?.addEventListener('click', () => {
    respostaVisivel = true;
    redesenhar();
  });
}

/** Botão que liga/desliga a seleção de vários materiais (baixar em PDF/ZIP, copiar links). */
export const botaoSelecao = (classe = 'btn-mais') => `<button class="${classe} btn-selecao ${selecaoAtiva() ? 'ativo' : ''}" data-modo-selecao title="${selecaoAtiva() ? 'Sair da seleção' : 'Selecionar vários para baixar (PDF único ou ZIP) ou copiar os links'}" aria-label="Selecionar vários materiais">${icone('check', 'ic-mini')}</button>`;
