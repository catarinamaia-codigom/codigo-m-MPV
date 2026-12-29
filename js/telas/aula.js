// MODO AULA (#/aula/<id>): a aula como unidade de captura.
// Cabeçalho compacto (aula, assunto, Abrir Goodnotes, gravador, estado do
// salvamento); fontes à esquerda e dúvidas à direita (no celular/iPad em pé,
// primeiro a captura). Basta escrever a pergunta: ela herda cadeira, assunto,
// aula e, se estiver gravando, o minuto do áudio. Salvar devolve o foco ao
// campo. Ao encerrar: Estudar agora ou Planejar para depois.
//
// Também abre uma aula avulsa (#/aula/avulsa/<cadeira>/<assunto>), por
// exemplo um vídeo fora do cronograma.

import { esc } from '../util/texto.js';
import { formatoCurto, somarDias } from '../util/datas.js';
import { icone } from '../ui/icones.js';
import { abrirModal, fecharModal, aviso, vazio } from '../ui/componentes.js';
import { adicionar, avisarMudanca, novoId, emSimulacao } from '../dados/dataSource.js';
import { nomeCadeira, aulasDoDia } from '../dados/consultas.js';
import { mesmoAssunto, assuntosDaCadeira } from '../regras/dominio.js';
import { minutoAudio, rotaAula, rotaEstudar } from '../regras/cadencia.js';
import { abrirSessao, encerrarSessao } from '../dados/sessoes.js';
import { gravarAudio, estadoGravacao, tempoGravacao, pausarGravacao, pararGravacao } from '../ui/gravador.js';
import { gravacaoDe, tocarNoMinuto } from '../ui/audio.js';
import { botaoCompartilhar, ligarCompartilhar } from '../ui/compartilhar.js';
import { formaDeVer } from '../dados/drive.js';
import { novoMaterial, editarMaterial } from './formularios.js';
import { blocoNotas, ligarNotas } from '../ui/notasRapidas.js';

const PENDENTES = 'codigom.aula.pendentes'; // dúvidas ainda não salvas (sobrevivem a recarregar a página)
let relogioAula = 0;
let atual = null; // { chave, sessaoId, fila: [{id, pergunta, audioMs, estado}] , fonte }

const lerPendentes = () => {
  try {
    return JSON.parse(localStorage.getItem(PENDENTES) || '[]');
  } catch {
    return [];
  }
};
const guardarPendentes = (lista) => {
  try {
    localStorage.setItem(PENDENTES, JSON.stringify(lista));
  } catch {
    /* sem armazenamento: só nesta tela */
  }
};

/** Contexto da rota: aula do cronograma ou avulsa. */
function contextoDe(m, [id = '', cad = '', ass = '']) {
  if (id && id !== 'avulsa') {
    const aula = m.todasAulas.find((a) => a.id === id);
    return aula ? { aula, cadeiraId: aula.cadeiraId, assunto: aula.assunto, chave: `aula:${aula.id}` } : null;
  }
  if (id === 'avulsa' && cad) return { aula: null, cadeiraId: cad, assunto: ass, chave: `avulsa:${cad}:${ass}` };
  return null;
}

/** Fontes da aula: materiais ligados a ela ou ao assunto (slides primeiro). */
function fontesDaAula(m, ctx) {
  const doAssunto = (x) => x.cadeiraId === ctx.cadeiraId && mesmoAssunto(x.assunto, ctx.assunto);
  const lista = m.materiais.filter((x) => (ctx.aula && x.aulaIds.includes(ctx.aula.id)) || doAssunto(x));
  const peso = (x) => (/slide/i.test(x.tipo) ? 0 : /goodnotes/i.test(x.tipo) ? 1 : 2);
  return lista.sort((a, b) => peso(a) - peso(b) || b.criado.localeCompare(a.criado));
}

function goodnotesDe(fontes) {
  return fontes.find((x) => /goodnotes/i.test(x.tipo) && x.link) ?? null;
}

/** Tela para escolher a aula (quando a rota vem sem uma). */
function escolherAula(el, m) {
  const hoje = aulasDoDia(m, m.hoje);
  const amanha = aulasDoDia(m, somarDias(m.hoje, 1));
  const linha = (a) => `<li><a class="t-forte" href="${rotaAula(a.id)}">${esc(a.inicio)} · ${esc(a.assunto)}</a><span class="meta">${esc(nomeCadeira(m, a.cadeiraId))} · ${esc(a.tipo)}${a.local ? ` · ${esc(a.local)}` : ''}</span></li>`;
  el.innerHTML = `
    <header class="cabecalho"><p class="sobretitulo">Modo Aula</p><h1>Qual aula?</h1></header>
    <section class="cartao"><header class="cartao-topo"><h2>${icone('aula')}<span>Hoje</span></h2></header>
      <div class="cartao-corpo">${hoje.length ? `<ul class="lista-simples empilhada">${hoje.map(linha).join('')}</ul>` : vazio('Nenhuma aula hoje no cronograma.')}</div></section>
    ${amanha.length ? `<section class="cartao"><header class="cartao-topo"><h2>${icone('calendario')}<span>Amanhã</span></h2></header><div class="cartao-corpo"><ul class="lista-simples empilhada">${amanha.map(linha).join('')}</ul></div></section>` : ''}
    <section class="cartao"><header class="cartao-topo"><h2>${icone('video')}<span>Aula avulsa (vídeo, outra plataforma)</span></h2></header>
      <div class="cartao-corpo"><form class="convite" data-avulsa>
        <select name="cadeira" required aria-label="Cadeira"><option value="">Cadeira…</option>${m.cadeiras.map((c) => `<option value="${esc(c.id)}">${esc(nomeCadeira(m, c.id))}</option>`).join('')}</select>
        <input name="assunto" required list="avulsa-assuntos" class="filtro-texto" placeholder="Assunto" aria-label="Assunto"><datalist id="avulsa-assuntos"></datalist>
        <button class="btn btn-principal" type="submit">Entrar</button></form></div></section>`;
  const form = el.querySelector('[data-avulsa]');
  form.cadeira.addEventListener('change', () => {
    el.querySelector('#avulsa-assuntos').innerHTML = assuntosDaCadeira(m, form.cadeira.value).map((a) => `<option value="${esc(a)}">`).join('');
  });
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    location.hash = `#/aula/avulsa/${encodeURIComponent(form.cadeira.value)}/${encodeURIComponent(form.assunto.value.trim())}`;
  });
}

export function render(el, m, params = []) {
  const ctx = contextoDe(m, params);
  if (!ctx) return escolherAula(el, m);
  if (atual?.chave !== ctx.chave) {
    atual = { chave: ctx.chave, sessaoId: '', fila: lerPendentes().filter((p) => p.chave === ctx.chave), fonte: '' };
    abrirSessao(m, { momento: 'aula', cadeiraId: ctx.cadeiraId, assunto: ctx.assunto, aulaId: ctx.aula?.id ?? '' })
      .then((id) => {
        atual.sessaoId = id;
        atual.fila.filter((p) => p.estado !== 'salva').forEach((p) => salvarDuvida(m, ctx, p));
      })
      .catch((e) => aviso(`Não consegui registrar a sessão: ${e.message}`));
  }
  const { aula } = ctx;
  const fontes = fontesDaAula(m, ctx);
  const gn = goodnotesDe(fontes);
  const jaSalvas = m.duvidas.filter((d) => (aula ? d.aulaId === aula.id : false) || (atual.sessaoId && d.sessaoId === atual.sessaoId));
  const noTopo = aula ? `${nomeCadeira(m, aula.cadeiraId)} · ${aula.tipo} · ${formatoCurto(aula.data)} ${aula.inicio}${aula.fim ? `–${aula.fim}` : ''}${aula.local ? ` · ${aula.local}` : ''}` : `${nomeCadeira(m, ctx.cadeiraId)} · aula avulsa`;

  el.innerHTML = `
    <section class="aula-modo">
      <header class="aula-topo">
        <div class="aula-titulo"><p class="sobretitulo">${esc(noTopo)}</p><h1>${esc(ctx.assunto)}</h1></div>
        <div class="aula-ferramentas">
          ${gn ? `<a class="btn" href="${esc(gn.link)}" target="_blank" rel="noopener" title="${esc(gn.localizacao || gn.titulo)}">${icone('goodnotes', 'ic-mini')} Abrir Goodnotes</a>`
            : `<button class="btn" data-aula="goodnotes" title="Guardar o link ou a referência do seu caderno">${icone('goodnotes', 'ic-mini')} Vincular Goodnotes</button>`}
          <div class="aula-gravador" data-gravador></div>
          <span class="aula-salvo" data-salvo aria-live="polite"></span>
        </div>
      </header>
      <div class="aula-corpo">
        <section class="aula-duvidas" aria-label="Dúvidas da aula">
          <form class="aula-captura" data-captura>
            <textarea name="pergunta" rows="2" placeholder="Escreva a dúvida… (Enter salva)" aria-label="Dúvida" enterkeyhint="send"></textarea>
            <div class="aula-captura-pe"><span class="meta">Enter salva · Shift+Enter quebra a linha</span><button class="btn btn-principal" type="submit">Salvar</button></div>
          </form>
          <ol class="aula-lista" data-lista></ol>
        </section>
        <section class="aula-fontes" aria-label="Fontes da aula">
          <header class="aula-fontes-topo"><h2>${icone('materiais', 'ic-mini')} Fontes</h2>
            <span><button class="btn-mini" data-aula="slide">+ Slide</button> <button class="btn-mini" data-aula="fonte">+ Fonte</button></span></header>
          ${fontes.length ? `<ul class="aula-fontes-lista">${fontes.map((x) => linhaFonte(m, x, fontes)).join('')}</ul>` : vazio('Nenhuma fonte ainda. Envie o slide bruto ou cole o link da aula.')}
          <div class="aula-leitor" data-leitor></div>
        </section>
      </div>
      <footer class="aula-pe">
        ${aula ? `<a class="link-discreto" href="#/cadeiras/${encodeURIComponent(ctx.cadeiraId)}/${encodeURIComponent(ctx.assunto)}">Página do assunto ${icone('seta', 'ic-mini')}</a>` : '<span></span>'}
        <button class="btn btn-principal" data-aula="encerrar">Encerrar aula</button>
      </footer>
    </section>`;

  desenharLista(el, m, ctx, jaSalvas);
  desenharGravador(el, m, ctx);
  desenharSalvo(el);
  ligar(el, m, ctx, fontes);
  if (atual.fonte) mostrarFonte(el, m, fontes.find((x) => x.id === atual.fonte));
  const campo = el.querySelector('[name="pergunta"]');
  if (matchMedia('(pointer: fine)').matches) campo.focus();
}

function linhaFonte(m, x, fontes) {
  const anotada = fontes.find((y) => y.anotadoDe === x.id);
  const forma = formaDeVer(x);
  return `<li class="aula-fonte ${atual.fonte === x.id ? 'ativa' : ''}">
    <span class="material-icone">${icone(/goodnotes/i.test(x.tipo) ? 'goodnotes' : /slide/i.test(x.tipo) ? 'slide' : /v[ií]deo|aula de outra/i.test(x.tipo) ? 'video' : 'arquivo', 'ic-mini')}</span>
    <div><b>${esc(x.titulo)}</b><small class="meta">${esc(x.tipo)}${x.localizacao ? ` · ${esc(x.localizacao)}` : ''}${x.anotadoDe ? ' · versão anotada' : ''}</small>
      ${anotada ? `<small class="meta">Anotado: <a href="${esc(anotada.link || '#')}" target="_blank" rel="noopener">${esc(anotada.localizacao || anotada.titulo)}</a></small>` : ''}</div>
    <span class="aula-fonte-botoes">
      ${forma.tipo ? `<button class="btn-mini" data-ver-fonte="${esc(x.id)}">Ver</button>` : x.link ? `<a class="btn-mini" href="${esc(x.link)}" target="_blank" rel="noopener" title="Abrir na origem (mantém o seu login lá)">Abrir na origem</a>` : ''}
      ${/slide/i.test(x.tipo) && !anotada ? `<button class="btn-mini" data-anotar="${esc(x.id)}" title="Ligar o Goodnotes anotado deste slide">+ Goodnotes</button>` : ''}
      ${botaoCompartilhar(m, x)}
      <button class="btn-mini" data-editar-fonte="${esc(x.id)}" aria-label="Editar ${esc(x.titulo)}">${icone('anotacao', 'ic-mini')}</button>
    </span>
  </li>`;
}

function mostrarFonte(el, m, x) {
  const leitor = el.querySelector('[data-leitor]');
  if (!leitor || !x) return;
  const forma = formaDeVer(x);
  const local = forma.tipo === 'youtube' || /grava|v[ií]deo|aula de outra/i.test(x.tipo) ? { rotulo: 'Minuto', dica: 'Ex.: 12:30' } : { rotulo: 'Página', dica: 'Página ou slide, ex.: 14' };
  leitor.innerHTML = forma.tipo
    ? `<div class="aula-leitor-topo"><b>${esc(x.titulo)}</b><a class="btn-mini" href="${esc(x.link)}" target="_blank" rel="noopener">Abrir na origem</a></div>
       <iframe src="${esc(forma.url)}" title="${esc(x.titulo)}" allow="autoplay; encrypted-media; picture-in-picture" allowfullscreen loading="lazy"></iframe>
       <details class="vis-notas aula-notas" open><summary>${icone('anotacao', 'ic-mini')} Notas deste material (${local.rotulo.toLowerCase()} + nota)</summary>
         ${blocoNotas(m, { cadeiraId: x.cadeiraId, assunto: x.assunto, refAba: 'Materiais', refId: x.id }, { local, vazioTexto: 'Anote com a página do slide ou o minuto do vídeo. Aparece de novo quando abrir este material.' })}</details>`
    : '';
  ligarNotas(leitor, m);
}

function desenharLista(el, m, ctx, jaSalvas) {
  const lista = el.querySelector('[data-lista]');
  if (!lista) return;
  const grav = gravacaoDe(m, { aulaId: ctx.aula?.id, sessaoId: atual.sessaoId });
  const locais = atual.fila.filter((p) => !jaSalvas.some((d) => d.id === p.id));
  const itens = [
    ...locais.map((p) => ({ id: p.id, pergunta: p.pergunta, audioMs: p.audioMs, estado: p.estado })),
    ...jaSalvas.map((d) => ({ id: d.id, pergunta: d.pergunta, audioMs: d.audioMs, estado: 'salva', pre: ctx.aula && d.criada < ctx.aula.data })),
  ].sort((a, b) => String(b.id).localeCompare(String(a.id)));
  lista.innerHTML = itens.length ? itens.map((d) => `
    <li class="aula-duvida aula-${d.estado}">
      <p>${esc(d.pergunta)}</p>
      <span class="aula-duvida-pe">
        ${d.pre ? '<span class="tag">pré-aula</span>' : ''}
        ${d.audioMs !== null && d.audioMs !== undefined ? (grav ? `<button class="tag tag-minuto" data-minuto="${d.audioMs}" title="Ouvir a gravação neste ponto">${icone('play', 'ic-mini')} ${minutoAudio(d.audioMs)}</button>` : `<span class="tag tag-minuto" title="Minuto da gravação">${icone('microfone', 'ic-mini')} ${minutoAudio(d.audioMs)}</span>`) : ''}
        ${d.estado === 'salvando' ? '<span class="meta">salvando…</span>' : d.estado === 'erro' ? `<button class="btn-mini" data-tentar="${esc(d.id)}">não salvou · tentar de novo</button>` : `<span class="meta ok-texto">${icone('check', 'ic-mini')} salva</span>`}
      </span>
    </li>`).join('') : '<li class="meta aula-vazia">As dúvidas desta aula aparecem aqui. Escreva só a pergunta: o resto fica para depois.</li>';
  lista.querySelectorAll('[data-minuto]').forEach((b) => b.addEventListener('click', () => tocarNoMinuto(grav, Number(b.dataset.minuto), { titulo: ctx.assunto })));
  lista.querySelectorAll('[data-tentar]').forEach((b) => b.addEventListener('click', () => salvarDuvida(m, ctx, atual.fila.find((p) => p.id === b.dataset.tentar))));
}

function desenharSalvo(el) {
  const alvo = el.querySelector('[data-salvo]');
  if (!alvo) return;
  const pend = atual.fila.filter((p) => p.estado === 'salvando').length;
  const erro = atual.fila.filter((p) => p.estado === 'erro').length;
  alvo.className = `aula-salvo ${erro ? 'erro' : pend ? 'pendente' : 'ok'}`;
  alvo.textContent = erro ? `${erro} não ${erro === 1 ? 'salva' : 'salvas'}` : pend ? 'Salvando…' : emSimulacao() ? 'Simulação: nada é salvo' : 'Tudo salvo';
}

function desenharGravador(el, m, ctx) {
  const alvo = el.querySelector('[data-gravador]');
  if (!alvo) return;
  const g = estadoGravacao();
  if (g.ativa) {
    alvo.innerHTML = `<span class="aula-rec ${g.pausado ? 'pausado' : ''}"><span class="gravador-ponto" aria-hidden="true"></span><b data-rec-tempo>${minutoAudio(g.ms)}</b>${g.interrupcoes.length ? `<small title="${esc(g.interrupcoes.map((i) => `${i.tipo} em ${minutoAudio(i.ms)}`).join('; '))}">${icone('alerta', 'ic-mini')}</small>` : ''}</span>
      <button class="btn-mini" data-rec="pausar">${g.pausado ? 'Continuar' : 'Pausar'}</button><button class="btn-mini" data-rec="parar">Parar</button>`;
  } else if (g.pronta) {
    alvo.innerHTML = '<span class="meta">Gravação pronta: salve no canto da tela</span>';
  } else {
    alvo.innerHTML = `<button class="btn" data-rec="gravar">${icone('microfone', 'ic-mini')} Gravar</button>`;
  }
  alvo.querySelector('[data-rec="gravar"]')?.addEventListener('click', () => gravarAudio(m, { cadeiraId: ctx.cadeiraId, assunto: ctx.assunto, aulaId: ctx.aula?.id ?? '', sessaoId: atual.sessaoId }));
  alvo.querySelector('[data-rec="pausar"]')?.addEventListener('click', pausarGravacao);
  alvo.querySelector('[data-rec="parar"]')?.addEventListener('click', pararGravacao);
}

/** Salva uma dúvida da fila (com nova tentativa se falhar). */
async function salvarDuvida(m, ctx, p) {
  if (!p || p.estado === 'salvando') return;
  p.estado = 'salvando';
  atualizarTela(m, ctx);
  try {
    await adicionar('Duvidas', {
      id: p.id, criada: m.hoje, cadeira_id: ctx.cadeiraId, assunto: ctx.assunto, pergunta: p.pergunta, motivo: '', tentativa: '', resposta: '',
      fonte: '', link: '', status: 'Aberta', sanada_em: '', imagem: '', aula_id: ctx.aula?.id ?? '', sessao_id: atual.sessaoId,
      audio_ms: p.audioMs === null ? '' : String(p.audioMs),
    }, { silencioso: true });
    p.estado = 'salva';
    m.duvidas.unshift({ id: p.id, criada: m.hoje, cadeiraId: ctx.cadeiraId, assunto: ctx.assunto, pergunta: p.pergunta, motivo: '', tentativa: '', resposta: '', fonte: '', link: '', sanada: false, andamento: 'Aberta', sanadaEm: '', imagem: '', materialId: '', assuntosExtra: [], questaoId: '', aulaId: ctx.aula?.id ?? '', sessaoId: atual.sessaoId, audioMs: p.audioMs, fila: '', prioridade: '', cartaoId: '', conceitos: [], de: '' });
  } catch {
    p.estado = 'erro';
  }
  guardarPendentes([...lerPendentes().filter((x) => x.id !== p.id), ...(p.estado === 'salva' ? [] : [{ ...p, chave: atual.chave }])]);
  atualizarTela(m, ctx);
}

function atualizarTela(m, ctx) {
  const el = document.querySelector('.aula-modo')?.parentElement;
  if (!el) return;
  const jaSalvas = m.duvidas.filter((d) => (ctx.aula ? d.aulaId === ctx.aula.id : false) || (atual.sessaoId && d.sessaoId === atual.sessaoId));
  desenharLista(el, m, ctx, jaSalvas);
  desenharSalvo(el);
}

function ligar(el, m, ctx, fontes) {
  const form = el.querySelector('[data-captura]');
  const campo = form.pergunta;
  const capturar = () => {
    const pergunta = campo.value.trim();
    if (!pergunta) return campo.focus();
    const p = { id: novoId('D'), pergunta, audioMs: tempoGravacao(), estado: 'salvando', chave: atual.chave };
    atual.fila.push(p);
    guardarPendentes([...lerPendentes(), p]);
    campo.value = '';
    campo.focus(); // a próxima dúvida já pode ser escrita
    p.estado = '';
    salvarDuvida(m, ctx, p);
  };
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    capturar();
  });
  campo.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
      e.preventDefault();
      capturar();
    }
  });
  // O tempo do gravador no cabeçalho
  // (fora de `atual`, que vira null ao encerrar a aula)
  clearInterval(relogioAula);
  relogioAula = setInterval(() => {
    if (!document.querySelector('.aula-modo')) return clearInterval(relogioAula); // saiu da aula
    const t = document.querySelector('[data-rec-tempo]');
    const g = estadoGravacao();
    if (t && g.ativa) t.textContent = minutoAudio(g.ms);
  }, 500);
  window.removeEventListener('codigom:gravacao', atual.aoGravar ?? (() => {}));
  atual.aoGravar = () => desenharGravador(document.querySelector('.aula-modo')?.parentElement ?? el, m, ctx);
  window.addEventListener('codigom:gravacao', atual.aoGravar);

  const primeiroSlide = fontes.find((x) => /slide/i.test(x.tipo));
  const acoes = {
    goodnotes: () => novoMaterial(m, { cadeiraId: ctx.cadeiraId, assunto: ctx.assunto, tipo: 'Goodnotes | Pessoal', aulaId: ctx.aula?.id, anotadoDe: primeiroSlide?.id ?? '', proveniencia: 'estudante', sessaoId: atual.sessaoId, aoSalvo: () => avisarMudanca() }),
    slide: () => novoMaterial(m, { cadeiraId: ctx.cadeiraId, assunto: ctx.assunto, tipo: 'Slide', aulaId: ctx.aula?.id, proveniencia: 'professor', sessaoId: atual.sessaoId, aoSalvo: () => avisarMudanca() }),
    fonte: () => novoMaterial(m, { cadeiraId: ctx.cadeiraId, assunto: ctx.assunto, tipo: 'Vídeo do YouTube', aulaId: ctx.aula?.id, sessaoId: atual.sessaoId, aoSalvo: () => avisarMudanca() }),
    encerrar: () => encerrar(m, ctx),
  };
  el.querySelectorAll('[data-aula]').forEach((b) => b.addEventListener('click', () => acoes[b.dataset.aula]()));
  el.querySelectorAll('[data-anotar]').forEach((b) => b.addEventListener('click', () => novoMaterial(m, { cadeiraId: ctx.cadeiraId, assunto: ctx.assunto, tipo: 'Goodnotes | Pessoal', aulaId: ctx.aula?.id, anotadoDe: b.dataset.anotar, proveniencia: 'estudante', sessaoId: atual.sessaoId, aoSalvo: () => avisarMudanca() })));
  ligarCompartilhar(el, m);
  el.querySelectorAll('[data-editar-fonte]').forEach((b) => b.addEventListener('click', () => editarMaterial(m, m.materiais.find((x) => x.id === b.dataset.editarFonte))));
  el.querySelectorAll('[data-ver-fonte]').forEach((b) => b.addEventListener('click', () => {
    atual.fonte = b.dataset.verFonte;
    el.querySelectorAll('.aula-fonte').forEach((li) => li.classList.toggle('ativa', li.querySelector(`[data-ver-fonte="${CSS.escape(atual.fonte)}"]`) !== null));
    mostrarFonte(el, m, fontes.find((x) => x.id === atual.fonte));
  }));
}

/** Encerrar: estudar agora ou planejar para depois (com data). */
function encerrar(m, ctx) {
  const g = estadoGravacao();
  const pend = atual.fila.filter((p) => p.estado !== 'salva').length;
  const amanha = somarDias(m.hoje, 1);
  abrirModal('Encerrar aula', `
    <div class="encerrar-aula">
      ${g.ativa ? `<p class="bq-uso-alerta">${icone('alerta', 'ic-mini')} A gravação continua: pare e salve antes de sair (ela fica no canto da tela).</p>` : ''}
      ${pend ? `<p class="bq-uso-alerta">${icone('alerta', 'ic-mini')} ${pend} dúvida(s) ainda não salvas: elas continuam guardadas neste aparelho e são enviadas quando você voltar.</p>` : ''}
      <button class="btn btn-principal" data-fim="estudar">${icone('estudo', 'ic-mini')} Estudar agora</button>
      <form class="encerrar-planejar" data-fim-form>
        <p><b>Planejar para depois</b></p>
        <label>Dia <input type="date" name="data" value="${amanha}" min="${m.hoje}" required></label>
        <label>Hora (opcional) <input type="time" name="hora"></label>
        <button class="btn" type="submit">Planejar</button>
      </form>
      ${g.ativa ? '<button class="btn" data-fim="parar">Parar a gravação</button>' : ''}
    </div>`);
  const caixa = document.querySelector('.modal .encerrar-aula');
  caixa.querySelector('[data-fim="parar"]')?.addEventListener('click', () => {
    pararGravacao();
    fecharModal();
  });
  caixa.querySelector('[data-fim="estudar"]').addEventListener('click', async () => {
    try {
      await encerrarSessao(m, atual.sessaoId, { proximaAcao: 'estudar' });
    } catch (e) {
      aviso(e.message);
    }
    fecharModal();
    location.hash = rotaEstudar(ctx.cadeiraId, ctx.assunto);
  });
  caixa.querySelector('[data-fim-form]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const { data, hora } = e.target.elements;
    try {
      const estudoId = novoId('E');
      await adicionar('Estudos', { id: estudoId, data: data.value, inicio: hora.value, fim: '', cadeira_id: ctx.cadeiraId, assunto: ctx.assunto, atividade: `Estudar ${ctx.assunto} (depois da aula)`, feito: false, tipo: 'Estudo', obs: '' }, { silencioso: true });
      await encerrarSessao(m, atual.sessaoId, { planejar: true, proximaAcao: 'estudar', proximaData: data.value, momento: 'estudar' });
      fecharModal();
      aviso(`Estudo planejado para ${formatoCurto(data.value)}${hora.value ? ` às ${hora.value}` : ''}. Ele volta na tela Hoje.`);
      atual = null;
      avisarMudanca();
      location.hash = '#/inicio';
    } catch (falha) {
      aviso(falha.message);
    }
  });
}
