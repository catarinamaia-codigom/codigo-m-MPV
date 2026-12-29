// ESTUDAR ASSUNTO (#/estudar/<cadeira>/<assunto>[/fixacao]).
// Topo: onde parei e o objetivo da sessão. Área de trabalho: o resumativo
// (roteiro editável na Config) com Fontes e Dúvidas ao alcance. Em tela
// estreita (iPad em pé), alterna Fontes / Produção / Dúvidas sem perder o
// rascunho nem a posição. "Fazer fixação" abre a prática no mesmo assunto,
// levando o contexto junto.

import { esc, formatar } from '../util/texto.js';
import { formatoCurto } from '../util/datas.js';
import { icone } from '../ui/icones.js';
import { aviso, vazio, copiar, abrirModal, fecharModal } from '../ui/componentes.js';
import { adicionar, atualizar, avisarMudanca, novoId, emSimulacao } from '../dados/dataSource.js';
import { nomeCadeira, periodoPorExtenso } from '../dados/consultas.js';
import { ligadoAoAssunto, mesmoAssunto } from '../regras/dominio.js';
import { FILAS_DUVIDA } from '../dados/normalizar.js';
import { filaDeDuvidas, minutoAudio, etapasComRoteiro, textoOndeParei, rotaEstudar, tentativasDe } from '../regras/cadencia.js';
import { abrirSessao, marcarSessao, encerrarSessao, agora } from '../dados/sessoes.js';
import { gravacaoDe, tocarNoMinuto } from '../ui/audio.js';
import { barraFormatacao, ligarFormatacao } from '../ui/formulario.js';
import { novoMaterial, novoCartao, guardarQuestao, novaQuestao, anexarMaterialDuvida, registrarTotais } from './formularios.js';
import { blocoNotas, ligarNotas } from '../ui/notasRapidas.js';
import { montarFila, estudarAssunto } from './metodo.js';
import { separarQuestao } from '../regras/textoQuestao.js';
import { textoHoras } from '../dados/consultas.js';
import { botaoCompartilhar, ligarCompartilhar } from '../ui/compartilhar.js';
import { alternarFoco } from '../ui/visualizador.js';
import { abrirMaterial } from './materiais.js';
import { resolverCaptura } from '../ui/resolverQuestao.js';
import { desenharConexoes } from '../ui/conexoes.js';

let st = null; // { chave, sessaoId, aba, producaoId, rascunho, salvando, timer, duvidaAberta, fila }
const RASCUNHO = 'codigom.rascunho.'; // cópia do texto no aparelho até salvar na planilha

const lerRascunho = (id) => {
  try {
    return JSON.parse(localStorage.getItem(RASCUNHO + id) || 'null');
  } catch {
    return null;
  }
};
const guardarRascunho = (id, etapas) => {
  try {
    localStorage.setItem(RASCUNHO + id, JSON.stringify(etapas));
  } catch {
    /* sem armazenamento */
  }
};
const apagarRascunho = (id) => {
  try {
    localStorage.removeItem(RASCUNHO + id);
  } catch {
    /* tudo bem */
  }
};

export function render(el, m, [cadeiraId = '', assunto = '', vista = ''] = []) {
  if (!cadeiraId || !assunto) {
    el.innerHTML = `<div class="erro"><h1>Escolha um assunto</h1><p>Abra pela tela Hoje (Estudar) ou pela página do assunto.</p><a class="btn" href="#/inicio">Voltar para Hoje</a></div>`;
    return;
  }
  const chave = `${cadeiraId}|${assunto.toLowerCase()}`;
  if (st?.chave !== chave) {
    const ponto = (m.sessoes ?? []).find((s) => s.cadeiraId === cadeiraId && mesmoAssunto(s.assunto, assunto) && s.momento === 'estudar');
    st = { chave, sessaoId: '', aba: 'producao', painel: 'fontes', producaoId: ponto?.registroId && m.producoes.some((p) => p.id === ponto.registroId) ? ponto.registroId : (m.producoes.find((p) => p.cadeiraId === cadeiraId && mesmoAssunto(p.assunto, assunto) && p.tipo === 'resumativo')?.id ?? ''), salvo: 'ok', filtroFila: 'todas', duvidaAberta: '', fixacao: null, modo: 'resumativo' };
    iniciarRelogio(chave);
    abrirSessao(m, { momento: 'estudar', cadeiraId, assunto })
      .then((id) => {
        st.sessaoId = id;
        if (st.producaoId) marcarSessao(m, id, { registro_id: st.producaoId }).catch(() => {});
      })
      .catch((e) => aviso(`Não consegui registrar a sessão: ${e.message}`));
  }
  if (vista === 'fixacao') return renderFixacao(el, m, cadeiraId, assunto);

  const ondeParei = textoOndeParei(m, cadeiraId, assunto);
  const sessao = (m.sessoes ?? []).find((s) => s.id === st.sessaoId) ?? (m.sessoes ?? []).find((s) => s.cadeiraId === cadeiraId && mesmoAssunto(s.assunto, assunto));
  const layout = lerLayout();
  // Dúvidas no centro (modo Dúvidas) ou no painel ao lado, nunca nos dois
  const lados = [['fontes', 'Fontes'], ['notas', 'Notas'], ...(st.modo === 'duvidas' ? [] : [['duvidas', 'Dúvidas']])];
  if (!lados.some(([id]) => id === st.painel)) st.painel = 'fontes';
  const jaEstudado = minutosEstudados(m, cadeiraId, assunto);
  el.innerHTML = `
    <section class="estudar">
      <header class="estudar-topo">
        <div><p class="sobretitulo">Estudar · ${esc(nomeCadeira(m, cadeiraId))}</p><h1>${esc(assunto)}</h1>
          <p class="meta">${ondeParei ? `Onde parei: ${esc(ondeParei)}` : 'Primeira sessão neste assunto.'}${jaEstudado ? ` · ${textoHoras(jaEstudado)} estudadas aqui` : ''}</p></div>
        <div class="estudar-topo-dir">
          <span class="est-relogio" data-relogio title="Tempo de estudo desta sessão. Depois de 40 min sem mexer na plataforma, o Código M pergunta se continua contando.">${icone('relogio', 'ic-mini')} <b>${textoRelogio()}</b></span>
          <label class="estudar-objetivo">Objetivo desta sessão <input data-objetivo class="filtro-texto" value="${esc(sessao?.objetivo ?? '')}" placeholder="Ex.: entender o barorreflexo"></label>
        </div>
      </header>
      <nav class="estudar-modos" aria-label="Formas de estudar">
        <div class="seg" role="tablist">${MODOS.map(([id, nome, ic]) => `<button role="tab" class="seg-item ${st.modo === id ? 'ativo' : ''}" data-modo="${id}" aria-selected="${st.modo === id}">${icone(ic, 'ic-mini')} ${nome}</button>`).join('')}</div>
        <span class="estudar-layout" role="group" aria-label="Painel de fontes e notas">
          ${[['lado', 'Ao lado'], ['embaixo', 'Embaixo'], ['oculto', 'Esconder']].map(([v, t]) => `<button class="chip ${layout === v ? 'ativo' : ''}" data-layout="${v}" title="Fontes, notas e dúvidas: ${t.toLowerCase()}">${t}</button>`).join('')}
          <button class="chip ${document.body.classList.contains('modo-foco') ? 'ativo' : ''}" data-foco title="Esconde o menu e o que não é estudo">Foco</button>
        </span>
      </nav>
      <div class="estudar-corpo" data-aba-atual="producao" data-layout="${layout}" data-painel="${st.painel}">
        <section class="est-producao est-principal" data-area="principal">${painelPrincipal(m, cadeiraId, assunto)}</section>
        <aside class="est-lado">
          <div class="est-lado-abas" role="tablist">${lados.map(([id, nome]) => `<button class="chip ${st.painel === id ? 'ativo' : ''}" data-painel-lado="${id}">${nome}</button>`).join('')}</div>
          <section class="est-fontes" data-area="fontes">${painelFontes(m, cadeiraId, assunto)}</section>
          <section class="est-notas" data-area="notas"><header class="est-cabeca"><h2>${icone('anotacao', 'ic-mini')} Notas do assunto</h2></header>${blocoNotas(m, { cadeiraId, assunto }, { dosMateriais: true })}</section>
          ${st.modo === 'duvidas' ? '' : `<section class="est-duvidas" data-area="duvidas">${painelDuvidas(m, cadeiraId, assunto)}</section>`}
        </aside>
      </div>
      <footer class="estudar-pe">
        <span class="estudar-salvo" data-salvo aria-live="polite"></span>
        <a class="btn btn-principal" href="${rotaEstudar(cadeiraId, assunto)}/fixacao">${icone('questoes', 'ic-mini')} Fazer fixação</a>
        <button class="btn" data-concluir>Concluir sessão</button>
      </footer>
    </section>`;
  desenharSalvo(el);
  ligar(el, m, cadeiraId, assunto);
  if (st.focarRapida) {
    st.focarRapida = false;
    el.querySelector('[data-duvida-rapida] [name="pergunta"]')?.focus();
  }
}

const MODOS = [
  ['resumativo', 'Resumativo', 'resumo'],
  ['duvidas', 'Dúvidas', 'duvidas'],
  ['flashcards', 'Flashcards', 'flashcard'],
  ['questoes', 'Questões', 'questoes'],
];

const CHAVE_LAYOUT = 'codigom.estudarLayout';
function lerLayout() {
  try {
    return localStorage.getItem(CHAVE_LAYOUT) || 'lado';
  } catch {
    return 'lado';
  }
}

function painelPrincipal(m, cadeiraId, assunto) {
  if (st.modo === 'duvidas') return painelDuvidaRapida() + `<div data-area="duvidas">${painelDuvidas(m, cadeiraId, assunto)}</div>`;
  if (st.modo === 'flashcards') return painelFlashcards(m, cadeiraId, assunto);
  if (st.modo === 'questoes') return painelQuestoes(m, cadeiraId, assunto);
  return painelProducao(m, cadeiraId, assunto);
}

// ── Relógio do estudo ──────────────────────────────────────────────────
// Conta o tempo com a tela de Estudar aberta. Depois de 40 min sem mexer
// na plataforma (vídeo assistido conta como parado), pausa e pergunta.

const INATIVO_MS = 40 * 60 * 1000;
const RELOGIO = 'codigom.relogio.';
let relogio = null; // { chave, ativoMs, ultimaTick, ultimaAtividade, pausadoEm, inicio }

function iniciarRelogio(chave) {
  let salvo = null;
  try {
    salvo = JSON.parse(localStorage.getItem(RELOGIO + chave) || 'null');
  } catch {
    /* sem armazenamento */
  }
  const agoraMs = Date.now();
  relogio = { chave, ativoMs: salvo?.ativoMs ?? 0, inicio: salvo?.inicio ?? agoraMs, ultimaTick: agoraMs, ultimaAtividade: agoraMs, pausadoEm: 0 };
  if (!iniciarRelogio.ligado) {
    iniciarRelogio.ligado = true;
    const mexeu = () => {
      if (relogio && !relogio.pausadoEm) relogio.ultimaAtividade = Date.now();
    };
    ['pointerdown', 'keydown', 'wheel', 'touchstart', 'scroll'].forEach((ev) => document.addEventListener(ev, mexeu, { passive: true, capture: true }));
    setInterval(tique, 10_000);
  }
}

function tique() {
  if (!relogio) return;
  const agoraMs = Date.now();
  const delta = Math.min(agoraMs - relogio.ultimaTick, 60_000);
  relogio.ultimaTick = agoraMs;
  if (!document.querySelector('.estudar') || relogio.pausadoEm) return;
  relogio.ativoMs += delta;
  guardarRelogio();
  if (agoraMs - relogio.ultimaAtividade >= INATIVO_MS) {
    relogio.pausadoEm = agoraMs;
    perguntarSeContinua();
  }
  desenharRelogio();
}

function guardarRelogio() {
  try {
    localStorage.setItem(RELOGIO + relogio.chave, JSON.stringify({ ativoMs: relogio.ativoMs, inicio: relogio.inicio }));
  } catch {
    /* sem armazenamento */
  }
}

const minutosRelogio = () => Math.floor((relogio?.ativoMs ?? 0) / 60000);
function textoRelogio() {
  const min = minutosRelogio();
  return min < 60 ? `${min} min` : textoHoras(min);
}
function desenharRelogio() {
  const alvo = document.querySelector('[data-relogio] b');
  if (alvo) alvo.textContent = textoRelogio();
  document.querySelector('[data-relogio]')?.classList.toggle('pausado', Boolean(relogio?.pausadoEm));
}

function perguntarSeContinua() {
  const ctx = estudoAtual;
  if (!ctx) return;
  abrirModal('Ainda estudando?', `
    <div class="formulario">
      <p class="formulario-intro">Faz 40 minutos que você não mexe no Código M. Se estava lendo ou assistindo a um vídeo, conte esse tempo.</p>
      <div class="formulario-acoes relogio-opcoes">
        <button class="btn" data-relogio-parar>Parar e registrar</button>
        <button class="btn" data-relogio-sem-pausa>Continuar sem contar a pausa</button>
        <button class="btn btn-principal" data-relogio-contar>Continuar e contar tudo</button>
      </div>
    </div>`);
  const modal = document.querySelector('.modal');
  const retomar = (contarPausa) => {
    const agoraMs = Date.now();
    if (contarPausa) relogio.ativoMs += agoraMs - relogio.pausadoEm;
    else relogio.ativoMs = Math.max(0, relogio.ativoMs - INATIVO_MS);
    relogio.pausadoEm = 0;
    relogio.ultimaAtividade = relogio.ultimaTick = agoraMs;
    guardarRelogio();
    desenharRelogio();
    fecharModal();
  };
  modal.querySelector('[data-relogio-contar]').addEventListener('click', () => retomar(true));
  modal.querySelector('[data-relogio-sem-pausa]').addEventListener('click', () => retomar(false));
  modal.querySelector('[data-relogio-parar]').addEventListener('click', async () => {
    relogio.ativoMs = Math.max(0, relogio.ativoMs - INATIVO_MS);
    fecharModal();
    await concluirSessao(ctx.m, ctx.cadeiraId, ctx.assunto);
  });
}

/** Grava o tempo da sessão (aba Atividades) e zera o relógio deste assunto. */
async function registrarTempo(m, cadeiraId, assunto) {
  const min = minutosRelogio();
  const chave = relogio?.chave;
  if (min >= 1) {
    const hhmm = (ms) => new Date(ms).toTimeString().slice(0, 5);
    const linha = { id: novoId('AT'), data: m.hoje, momento: 'estudar', finalidade: '', formato: 'tempo de estudo', cadeira_id: cadeiraId, assunto, ref_aba: 'Sessoes', ref_id: st?.sessaoId ?? '', resultado: `${min} min`, confianca: '', motivo: '', sessao_id: st?.sessaoId ?? '', inicio: hhmm(relogio.inicio), fim: hhmm(Date.now()), obs: '' };
    await adicionar('Atividades', linha, { silencioso: true });
    (m.atividades ??= []).unshift({ id: linha.id, data: m.hoje, momento: 'estudar', finalidade: '', formato: 'tempo de estudo', cadeiraId, assunto, refAba: 'Sessoes', refId: linha.ref_id, resultado: linha.resultado, confianca: null, motivo: '', sessaoId: linha.sessao_id, inicio: linha.inicio, fim: linha.fim, obs: '' });
  }
  try {
    if (chave) localStorage.removeItem(RELOGIO + chave);
  } catch {
    /* tudo bem */
  }
  relogio = null;
  return min;
}

/** Minutos de estudo já registrados neste assunto (sessões anteriores). */
export function minutosEstudados(m, cadeiraId, assunto) {
  return (m.atividades ?? [])
    .filter((a) => a.formato === 'tempo de estudo' && a.cadeiraId === cadeiraId && mesmoAssunto(a.assunto, assunto))
    .reduce((t, a) => t + (parseInt(a.resultado, 10) || 0), 0);
}

let estudoAtual = null; // { m, cadeiraId, assunto } para a pergunta dos 40 min

async function concluirSessao(m, cadeiraId, assunto) {
  clearTimeout(st?.timer);
  await salvarProducao(m, cadeiraId, assunto);
  const min = await registrarTempo(m, cadeiraId, assunto).catch((e) => {
    aviso(`Não consegui registrar o tempo: ${e.message}`);
    return 0;
  });
  await encerrarSessao(m, st.sessaoId, { proximaAcao: 'revisar' }).catch((e) => aviso(e.message));
  aviso(`Sessão concluída${min ? ` · ${min < 60 ? `${min} min` : textoHoras(min)} de estudo` : ''}. O Código M propõe a retomada quando for a hora.`);
  st = null;
  estudoAtual = null;
  document.body.classList.remove('modo-foco');
  avisarMudanca();
  location.hash = '#/inicio';
}

// ── Dúvida rápida: escrever, já responder, link e anexo ────────────────

function painelDuvidaRapida() {
  return `
    <header class="est-cabeca"><h2>${icone('duvidas', 'ic-mini')} Escrever e sanar</h2><small class="meta">Ctrl+Enter salva e já abre a próxima</small></header>
    <form class="est-duvida-rapida" data-duvida-rapida>
      <textarea name="pergunta" rows="2" placeholder="Qual é a dúvida?" aria-label="Dúvida" required></textarea>
      <textarea name="resposta" rows="3" placeholder="Resposta, se já achou (com resposta escrita ou colada, a dúvida entra como sanada)" aria-label="Resposta"></textarea>
      ${zonaColar()}
      <div class="edr-linha">
        <input name="link" type="url" placeholder="Link (vídeo, artigo, IA)" aria-label="Link">
        <input name="fonte" placeholder="Fonte (livro, página, minuto)" aria-label="Fonte">
      </div>
      <div class="edr-pe">
        <button class="btn btn-principal" type="submit">Salvar dúvida</button>
      </div>
    </form>`;
}

function ligarDuvidaRapida(el, m, cadeiraId, assunto) {
  const f = el.querySelector('[data-duvida-rapida]');
  if (!f) return;
  const colar = ligarColar(f);
  f.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      f.requestSubmit();
    }
  });
  f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pergunta = f.pergunta.value.trim();
    if (!pergunta) return;
    const resposta = f.resposta.value.trim() || (colar.arquivo() ? 'Resposta no anexo.' : '');
    const botao = f.querySelector('[type="submit"]');
    botao.disabled = true;
    botao.textContent = 'Salvando…';
    try {
      const materialId = colar.arquivo() ? await anexarMaterialDuvida(m, colar.arquivo(), { cadeiraId, assunto, pergunta }) : '';
      st.focarRapida = true;
      await adicionar('Duvidas', {
        id: novoId('D'), criada: m.hoje, cadeira_id: cadeiraId, assunto, pergunta, resposta, link: f.link.value.trim(), fonte: f.fonte.value.trim(),
        status: resposta ? 'Sanada' : 'Aberta', sanada_em: resposta ? m.hoje : '', sessao_id: st.sessaoId, fila: '', material_id: materialId,
      });
      aviso(resposta ? 'Dúvida salva como sanada.' : 'Dúvida salva.');
    } catch (falha) {
      st.focarRapida = false;
      botao.disabled = false;
      botao.textContent = 'Salvar dúvida';
      aviso(falha.message);
    }
  });
}

/** Área para colar (Ctrl+V), arrastar ou escolher a imagem ou o PDF da resposta. */
function zonaColar() {
  return `<div class="edr-colar" data-colar tabindex="0" role="button" aria-label="Colar ou arrastar imagem ou PDF da resposta">
        <span data-colar-vazio>${icone('colar', 'ic-mini')} Cole aqui (Ctrl+V) ou arraste a <b>imagem ou o PDF da resposta</b>, ou <u>escolha o arquivo</u></span>
        <span class="edr-colado" data-colado hidden></span>
        <input type="file" name="anexo" accept="image/*,application/pdf,.pdf,.doc,.docx,.ppt,.pptx" hidden>
      </div>`;
}

/** Liga a área de colar do formulário f. Colar funciona em qualquer campo dele. */
function ligarColar(f) {
  let arquivo = null;
  let previa = '';
  const zona = f.querySelector('[data-colar]');
  const mostrar = () => {
    if (previa) URL.revokeObjectURL(previa);
    previa = arquivo && arquivo.type.startsWith('image/') ? URL.createObjectURL(arquivo) : '';
    zona.querySelector('[data-colar-vazio]').hidden = Boolean(arquivo);
    const alvo = zona.querySelector('[data-colado]');
    alvo.hidden = !arquivo;
    alvo.innerHTML = arquivo ? `${previa ? `<img src="${previa}" alt="">` : icone('arquivo', 'ic-mini')}<span>${esc(arquivo.name)}</span><button type="button" class="btn-mini btn-mini-perigo" data-tirar-colado aria-label="Tirar arquivo">×</button>` : '';
    zona.classList.toggle('com-arquivo', Boolean(arquivo));
  };
  const usar = (file) => {
    if (!file) return false;
    const ext = (file.type.split('/')[1] || 'png').replace('jpeg', 'jpg');
    arquivo = /^image\.(png|jpe?g)$|^image$/i.test(file.name) || !file.name ? new File([file], `resposta-${Date.now().toString(36)}.${ext}`, { type: file.type }) : file;
    mostrar();
    return true;
  };
  const doClipboard = (dt) => [...(dt?.files ?? [])].find((x) => /^image\/|pdf/.test(x.type)) ?? [...(dt?.files ?? [])][0];
  f.addEventListener('paste', (e) => {
    const file = doClipboard(e.clipboardData);
    if (file && usar(file)) e.preventDefault();
  });
  zona.addEventListener('click', (e) => {
    if (e.target.closest('[data-tirar-colado]')) {
      arquivo = null;
      f.anexo.value = '';
      return mostrar();
    }
    if (!arquivo) f.anexo.click();
  });
  zona.addEventListener('keydown', (e) => (e.key === 'Enter' || e.key === ' ') && !arquivo && (e.preventDefault(), f.anexo.click()));
  zona.addEventListener('dragover', (e) => {
    e.preventDefault();
    zona.classList.add('sobre');
  });
  zona.addEventListener('dragleave', () => zona.classList.remove('sobre'));
  zona.addEventListener('drop', (e) => {
    e.preventDefault();
    zona.classList.remove('sobre');
    usar(e.dataTransfer.files[0]);
  });
  f.anexo.addEventListener('change', () => usar(f.anexo.files[0]));
  return { arquivo: () => arquivo };
}

// ── Flashcards do assunto ──────────────────────────────────────────────

function painelFlashcards(m, cadeiraId, assunto) {
  const daqui = (c) => c.cadeiraId === cadeiraId && mesmoAssunto(c.assunto, assunto);
  const todos = m.cartoes.filter(daqui);
  const fila = montarFila(m, daqui);
  const recentes = [...todos].sort((a, b) => String(b.criado).localeCompare(String(a.criado))).slice(0, 8);
  return `
    <header class="est-cabeca"><h2>${icone('flashcard', 'ic-mini')} Flashcards do assunto</h2>
      <span class="est-cabeca-botoes"><button class="btn-mini" data-novo-cartao>+ Flashcard</button></span></header>
    <div class="kpis est-kpis">
      <div class="kpi"><span class="kpi-valor">${todos.length}</span><span class="kpi-rotulo">no assunto</span></div>
      <div class="kpi"><span class="kpi-valor">${fila.length}</span><span class="kpi-rotulo">para hoje</span></div>
      <div class="kpi"><span class="kpi-valor">${todos.reduce((t, c) => t + (Number(c.revisoes) || 0), 0)}</span><span class="kpi-rotulo">respostas</span></div>
    </div>
    <div class="bq-acoes">
      <button class="btn btn-principal" data-revisar-cartoes ${fila.length ? '' : 'disabled'}>Revisar os de hoje${fila.length ? ` (${fila.length})` : ''}</button>
      <button class="btn" data-revisar-todos ${todos.length ? '' : 'disabled'}>Revisar todos do assunto</button>
    </div>
    ${recentes.length ? `<p class="sug-grupo">Mais recentes</p><ul class="lista-simples empilhada">${recentes.map((c) => `<li><span>${esc(String(c.frente).slice(0, 140))}</span></li>`).join('')}</ul>`
      : vazio('Nenhum flashcard neste assunto ainda. Crie um ou transforme uma dúvida em cartão.')}`;
}

// ── Questões: placar, link da lista e as que errei ─────────────────────

function painelQuestoes(m, cadeiraId, assunto) {
  const hoje = m.questoes.filter((q) => q.cadeiraId === cadeiraId && mesmoAssunto(q.assunto, assunto) && q.data === m.hoje);
  const certas = hoje.filter((q) => /acert/i.test(q.resultado)).length;
  const lista = st.listaQuestoes ?? '';
  return `
    <header class="est-cabeca"><h2>${icone('questoes', 'ic-mini')} Questões</h2>
      <span class="meta">${hoje.length ? `Hoje: ${hoje.length} feitas · ${Math.round((certas / hoje.length) * 100)}% certas` : 'Nenhuma registrada hoje neste assunto'}</span></header>
    <form class="est-lista-questoes" data-lista-questoes>
      <input name="lista" value="${esc(lista)}" placeholder="Lista de hoje: link do PDF ou site, ou o nome (ex.: Mediciner, prova 2024.1)" aria-label="Lista de questões">
      ${/^https?:\/\//.test(lista) ? `<a class="btn-mini" href="${esc(lista)}" target="_blank" rel="noopener">${icone('externo', 'ic-mini')} Abrir</a>` : ''}
    </form>
    <form class="est-placar" data-placar>
      <label>Certas<input name="certas" type="number" min="0" inputmode="numeric"></label>
      <label>Erradas<input name="erradas" type="number" min="0" inputmode="numeric"></label>
      <label>Chutes certos<input name="chutes" type="number" min="0" inputmode="numeric"></label>
      <label>Tempo (min)<input name="minutos" type="number" min="0" inputmode="numeric"></label>
      <button class="btn btn-principal" type="submit">Registrar placar</button>
    </form>
    <form class="est-errei" data-errei>
      <label for="errei-texto"><b>Questão que errei</b> <small class="meta">cole o enunciado com as alternativas; vai para o caderno de erros</small></label>
      <textarea id="errei-texto" name="texto" rows="4" placeholder="Cole aqui a questão inteira"></textarea>
      <div class="edr-linha">
        <input name="marcada" placeholder="Minha resposta (ex.: C)" aria-label="Minha resposta" maxlength="2">
        <input name="gabarito" placeholder="Gabarito (ex.: B)" aria-label="Gabarito" maxlength="2">
        <input name="motivo" placeholder="Por que errei?" aria-label="Motivo do erro">
      </div>
      <div class="edr-pe"><span></span><button class="btn" type="submit">Guardar questão errada</button></div>
    </form>
    <div class="bq-acoes">
      <a class="btn" href="${rotaEstudar(cadeiraId, assunto)}/fixacao">Questões guardadas (fixação)</a>
      <button class="btn" data-banco-questoes>${icone('livro', 'ic-mini')} Banco de questões</button>
      <button class="btn" data-questao-completa>Registrar uma questão com detalhes</button>
    </div>
    <p class="meta">Dúvidas que surgirem: use o painel <b>Dúvidas</b> (ao lado ou embaixo).</p>`;
}

function ligarModos(el, m, cadeiraId, assunto) {
  ligarDuvidaRapida(el, m, cadeiraId, assunto);
  el.querySelector('[data-novo-cartao]')?.addEventListener('click', () => novoCartao(m, { cadeiraId, assunto }));
  el.querySelector('[data-revisar-cartoes]')?.addEventListener('click', () => estudarAssunto(m, cadeiraId, assunto));
  el.querySelector('[data-revisar-todos]')?.addEventListener('click', () => estudarAssunto(m, cadeiraId, assunto, { todos: true }));
  el.querySelector('[data-lista-questoes]')?.addEventListener('submit', (e) => e.preventDefault());
  el.querySelector('[data-lista-questoes] input')?.addEventListener('change', (e) => {
    st.listaQuestoes = e.target.value.trim();
    render(el, m, [cadeiraId, assunto]);
  });
  el.querySelector('[data-placar]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      const total = await registrarTotais({ certas: f.certas.value, erradas: f.erradas.value, chutes: f.chutes.value, minutos: f.minutos.value, data: m.hoje, cadeira_id: cadeiraId, assunto, fonte: st.listaQuestoes ?? '' });
      aviso(`${total} questões registradas.`);
    } catch (falha) {
      aviso(falha.message);
    }
  });
  el.querySelector('[data-errei]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    const texto = f.texto.value.trim();
    if (!texto) return aviso('Cole a questão primeiro.');
    const { enunciado, alternativas } = separarQuestao(texto);
    try {
      await adicionar('Questoes', {
        id: novoId('Q'), data: m.hoje, cadeira_id: cadeiraId, assunto, fonte: st.listaQuestoes ?? '', resultado: 'Errou', confianca: '3', motivos: '',
        obs: f.motivo.value.trim(), enunciado, alternativas: alternativas.join('\n'), marcada: f.marcada.value.trim().toUpperCase(), gabarito: f.gabarito.value.trim().toUpperCase(),
      });
      aviso('Questão errada guardada no caderno de erros.');
    } catch (falha) {
      aviso(falha.message);
    }
  });
  el.querySelector('[data-banco-questoes]')?.addEventListener('click', async () => (await import('./bancoQuestoes.js')).abrirBanco(m, { cadeiraId, assunto, finalidade: 'fixacao', momento: 'estudar' }));
  el.querySelector('[data-questao-completa]')?.addEventListener('click', () => novaQuestao(m, { cadeiraId, assunto, fonte: st.listaQuestoes ?? '' }));
}


// ── Produção (resumativo) ──────────────────────────────────────────────

function producoesDoAssunto(m, cadeiraId, assunto) {
  return m.producoes.filter((p) => p.cadeiraId === cadeiraId && mesmoAssunto(p.assunto, assunto) && p.tipo !== 'pre-aula');
}

function painelProducao(m, cadeiraId, assunto) {
  const lista = producoesDoAssunto(m, cadeiraId, assunto);
  const atual = lista.find((p) => p.id === st.producaoId);
  const anexos = m.materiais.filter((x) => x.cadeiraId === cadeiraId && mesmoAssunto(x.assunto, assunto) && /resum/i.test(x.tipo));
  const etapas = etapasComRoteiro(lerRascunho(st.producaoId || 'novo') ?? atual?.etapas ?? [], m.config.roteiroResumativo);
  return `
    <header class="est-cabeca"><h2>${icone('resumo', 'ic-mini')} Resumativo</h2>
      <span class="est-cabeca-botoes">
        ${lista.length > 1 || (lista.length && !atual) ? `<select data-producao aria-label="Escolher resumativo"><option value="">Novo resumativo</option>${lista.map((p) => `<option value="${esc(p.id)}" ${p.id === st.producaoId ? 'selected' : ''}>${esc(p.titulo || 'Resumativo')} · ${esc(formatoCurto(String(p.atualizada).slice(0, 10)))}${p.estado === 'concluida' ? ' ✓' : ''}</option>`).join('')}</select>` : ''}
        <button class="btn-mini" data-novo-resumativo>+ Novo</button>
        <button class="btn-mini" data-anexar-resumativo title="Anexar um resumativo feito fora (PDF, Goodnotes, foto)">Anexar</button>
      </span></header>
    <p class="meta">Roteiro: ${m.config.roteiroResumativo.map(esc).join(' → ')} <span class="meta">(muda na aba Config, grupo "resumativo")</span></p>
    <div class="est-etapas">${etapas.map(([passo, texto], i) => `
      <div class="est-etapa"><label for="etapa-${i}"><b>${i + 1}. ${esc(passo)}</b></label>
        ${barraFormatacao(`etapa-${i}`)}<textarea id="etapa-${i}" data-etapa="${esc(passo)}" rows="${i === 0 ? 6 : 4}">${esc(texto)}</textarea></div>`).join('')}</div>
    <div class="est-producao-pe">
      ${atual?.fontes.length ? `<span class="meta">Fontes citadas: ${atual.fontes.map((id) => esc(m.materiais.find((x) => x.id === id)?.titulo ?? id)).join(' · ')}</span>` : '<span></span>'}
      <button class="btn" data-concluir-resumativo ${atual ? '' : 'disabled'}>${atual?.estado === 'concluida' ? 'Concluído ✓' : 'Marcar como concluído'}</button>
    </div>
    ${anexos.length ? `<p class="meta">Resumativos anexados: ${anexos.map((x) => `<button class="link-botao" data-ver-material="${esc(x.id)}">${esc(x.titulo)}</button>`).join(' · ')}</p>` : ''}`;
}

/** Salva o resumativo (cria na primeira vez). Rascunho fica no aparelho até a planilha confirmar. */
async function salvarProducao(m, cadeiraId, assunto, { concluir = false } = {}) {
  const el = document.querySelector('.estudar');
  if (!el) return;
  const etapas = [...el.querySelectorAll('[data-etapa]')].map((t) => [t.dataset.etapa, t.value]);
  const temTexto = etapas.some(([, t]) => t.trim());
  if (!temTexto && !concluir) return;
  st.salvo = 'salvando';
  desenharSalvo(el);
  const campos = { etapas: JSON.stringify(etapas), atualizada: agora(), ...(concluir ? { estado: 'concluida' } : {}) };
  try {
    if (!st.producaoId) {
      const id = novoId('P');
      await adicionar('Producoes', { id, criada: agora(), cadeira_id: cadeiraId, assunto, tipo: 'resumativo', titulo: `Resumativo — ${assunto}`, estado: 'rascunho', sessao_id: st.sessaoId, roteiro: m.config.roteiroResumativo.join(' → '), fontes: '', ...campos }, { silencioso: true });
      apagarRascunho('novo');
      st.producaoId = id;
      m.producoes.unshift({ id, criada: campos.atualizada, atualizada: campos.atualizada, cadeiraId, assunto, tipo: 'resumativo', titulo: `Resumativo — ${assunto}`, etapas, materialId: '', fontes: [], sessaoId: st.sessaoId, estado: concluir ? 'concluida' : 'rascunho', roteiro: '', conceitos: [], obs: '' });
      if (st.sessaoId) await marcarSessao(m, st.sessaoId, { registro_id: id });
    } else {
      await atualizar('Producoes', st.producaoId, campos, { silencioso: true });
      const p = m.producoes.find((x) => x.id === st.producaoId);
      if (p) Object.assign(p, { etapas, atualizada: campos.atualizada, ...(concluir ? { estado: 'concluida' } : {}) });
      apagarRascunho(st.producaoId);
    }
    st.salvo = 'ok';
  } catch (e) {
    st.salvo = 'erro';
    st.erro = e.message;
  }
  desenharSalvo(el);
}

function desenharSalvo(el) {
  const alvo = el.querySelector('[data-salvo]');
  if (!alvo) return;
  alvo.className = `estudar-salvo ${st.salvo}`;
  alvo.innerHTML = st.salvo === 'salvando' ? 'Salvando…' : st.salvo === 'rascunho' ? 'Rascunho no aparelho (salva em instantes)'
    : st.salvo === 'erro' ? `Não salvou: ${esc(st.erro || '')} <button class="btn-mini" data-tentar-salvar>Tentar de novo</button>` : emSimulacao() ? 'Simulação: nada é salvo' : 'Tudo salvo';
}

// ── Fontes ─────────────────────────────────────────────────────────────

function painelFontes(m, cadeiraId, assunto) {
  const fontes = m.materiais.filter((x) => ligadoAoAssunto(x, cadeiraId, assunto));
  const prov = { professor: 'professor', estudante: 'eu', fornecedor: 'fornecedor', ia: 'IA' };
  return `
    <header class="est-cabeca"><h2>${icone('materiais', 'ic-mini')} Fontes</h2>
      <span class="est-cabeca-botoes"><button class="btn-mini" data-fonte-nova="Vídeo do YouTube">+ Vídeo</button><button class="btn-mini" data-fonte-nova="">+ Fonte</button></span></header>
    ${fontes.length ? `<ul class="est-fontes-lista">${fontes.map((x) => `<li>
      <div><b>${esc(x.titulo)}</b><small class="meta">${esc(x.tipo)}${x.localizacao ? ` · ${esc(x.localizacao)}` : ''}${prov[x.proveniencia] ? ` · ${prov[x.proveniencia]}` : ''}${x.conferido === 'sim' ? ' · conferido' : ''}</small>
        ${x.obs ? `<details class="obs-recolhida"><summary>${icone('anotacao', 'ic-mini')} observação</summary><p>${formatar(x.obs)}</p></details>` : ''}</div>
      <span class="est-fonte-botoes"><button class="btn-mini" data-ver-material="${esc(x.id)}">Ver</button><button class="btn-mini" data-citar="${esc(x.id)}" title="Citar no resumativo">Citar</button>${botaoCompartilhar(m, x)}</span></li>`).join('')}</ul>`
      : vazio('Nenhuma fonte ligada a este assunto. Acrescente o slide, um vídeo com o minuto ou um PDF com a página.')}`;
}

// ── Dúvidas (fila ajustável) ───────────────────────────────────────────

function painelDuvidas(m, cadeiraId, assunto) {
  const todas = m.duvidas.filter((d) => ligadoAoAssunto(d, cadeiraId, assunto));
  const fila = filaDeDuvidas(todas).filter((d) => st.filtroFila === 'todas' || (st.filtroFila === 'sem' ? !d.fila : d.fila === st.filtroFila));
  const grav = (d) => gravacaoDe(m, { aulaId: d.aulaId, sessaoId: d.sessaoId });
  return `
    <header class="est-cabeca"><h2>${icone('duvidas', 'ic-mini')} Dúvidas <small class="meta">${todas.filter((d) => !d.sanada).length} abertas</small></h2></header>
    ${st.modo === 'duvidas' ? '' : `<form class="est-nova-duvida" data-nova-duvida><input name="pergunta" class="filtro-texto" placeholder="Nova dúvida (só a pergunta)" aria-label="Nova dúvida"><button class="btn-mini" type="submit">Salvar</button></form>`}
    <div class="chips est-filas" role="group" aria-label="Fila">${[['todas', 'Todas'], ...FILAS_DUVIDA.map((f) => [f.id, f.nome.split(' ')[0]]), ['sem', 'Sem classificação']].map(([v, t]) => `<button class="chip ${st.filtroFila === v ? 'ativo' : ''}" data-fila-filtro="${v}">${esc(t)}</button>`).join('')}</div>
    ${fila.length ? `<ol class="est-duvidas-lista">${fila.map((d) => {
      const g = grav(d);
      const aberta = st.duvidaAberta === d.id;
      return `<li class="est-duvida ${d.sanada ? 'sanada' : ''}">
        <div class="est-duvida-topo"><button class="link-botao t-forte" data-trabalhar="${esc(d.id)}" aria-expanded="${aberta}">${esc(d.pergunta)}</button>
          ${d.audioMs !== null ? (g ? `<button class="tag tag-minuto" data-ouvir="${esc(d.id)}" title="Ouvir a gravação neste ponto">${icone('play', 'ic-mini')} ${minutoAudio(d.audioMs)}</button>` : `<span class="tag tag-minuto">${icone('microfone', 'ic-mini')} ${minutoAudio(d.audioMs)}</span>`) : ''}</div>
        <div class="est-duvida-campos">
          <select data-campo-duvida="fila" data-id="${esc(d.id)}" aria-label="Fila"><option value="">sem classificação</option>${FILAS_DUVIDA.map((f) => `<option value="${f.id}" ${d.fila === f.id ? 'selected' : ''}>${esc(f.nome)}</option>`).join('')}</select>
          <select data-campo-duvida="prioridade" data-id="${esc(d.id)}" aria-label="Prioridade">${[['', 'prioridade —'], ['alta', 'alta'], ['media', 'média'], ['baixa', 'baixa']].map(([v, t]) => `<option value="${v}" ${d.prioridade === v ? 'selected' : ''}>${t}</option>`).join('')}</select>
          <select data-campo-duvida="status" data-id="${esc(d.id)}" aria-label="Andamento">${['Aberta', 'Em estudo', 'Sanada'].map((v) => `<option ${d.andamento === v ? 'selected' : ''}>${v}</option>`).join('')}</select>
        </div>
        ${aberta ? `<form class="est-trabalhar" data-trabalhar-form="${esc(d.id)}">
          <label>Minha tentativa (explique com suas palavras, sem consultar)<textarea name="tentativa" rows="3">${esc(d.tentativa)}</textarea></label>
          <label>Resposta conferida<textarea name="resposta" rows="3">${esc(d.resposta)}</textarea></label>
          ${zonaColar()}
          <div class="edr-linha"><label>Link (vídeo, artigo, IA)<input name="link" type="url" value="${esc(d.link)}"></label>
            <label>Fonte (livro, página, minuto)<input name="fonte" value="${esc(d.fonte)}"></label></div>
          ${d.materialId ? `<p class="meta">Anexo atual: <button type="button" class="link-botao" data-ver-anexo="${esc(d.materialId)}">${esc(m.materiais.find((x) => x.id === d.materialId)?.titulo ?? 'material')}</button></p>` : ''}
          <div class="bq-acoes"><button type="button" class="btn-mini" data-tutor-duvida="${esc(d.id)}">${icone('ia', 'ic-mini')} Tutor</button><button type="button" class="btn-mini" data-cartao-duvida="${esc(d.id)}">${icone('flashcard', 'ic-mini')} Cartão</button><button class="btn btn-principal" type="submit">Salvar</button></div>
          <div class="cx-duvida"><p class="sug-grupo">Conexões desta dúvida</p><div data-conexoes-duvida="${esc(d.id)}"><p class="carregando">Procurando…</p></div></div>
        </form>` : ''}
      </li>`;
    }).join('')}</ol>` : vazio(todas.length ? 'Nenhuma dúvida nesta fila.' : 'Nenhuma dúvida neste assunto.')}`;
}

// ── Ligações ───────────────────────────────────────────────────────────

function ligar(el, m, cadeiraId, assunto) {
  const corpo = el.querySelector('.estudar-corpo');
  estudoAtual = { m, cadeiraId, assunto };
  desenharRelogio();
  // Formas de estudar: troca o centro (o rascunho do resumativo fica guardado no aparelho)
  el.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', async () => {
    if (st.modo === b.dataset.modo) return;
    if (st.modo === 'resumativo') {
      clearTimeout(st.timer);
      salvarProducao(m, cadeiraId, assunto);
    }
    st.modo = b.dataset.modo;
    render(el, m, [cadeiraId, assunto]);
  }));
  el.querySelectorAll('[data-painel-lado]').forEach((b) => b.addEventListener('click', () => {
    st.painel = b.dataset.painelLado;
    corpo.dataset.painel = st.painel;
    el.querySelectorAll('[data-painel-lado]').forEach((x) => x.classList.toggle('ativo', x === b));
  }));
  el.querySelectorAll('[data-layout]').forEach((b) => b.addEventListener('click', () => {
    corpo.dataset.layout = b.dataset.layout;
    try {
      localStorage.setItem(CHAVE_LAYOUT, b.dataset.layout);
    } catch {
      /* sem armazenamento */
    }
    el.querySelectorAll('[data-layout]').forEach((x) => x.classList.toggle('ativo', x === b));
  }));
  el.querySelector('[data-foco]').addEventListener('click', (e) => e.currentTarget.classList.toggle('ativo', alternarFoco()));
  ligarNotas(el.querySelector('.est-notas'), m);
  ligarModos(el, m, cadeiraId, assunto);

  // Objetivo da sessão
  el.querySelector('[data-objetivo]').addEventListener('change', (e) => marcarSessao(m, st.sessaoId, { objetivo: e.target.value.trim() }).catch((f) => aviso(f.message)));

  // Resumativo: rascunho no aparelho na hora, planilha em instantes
  if (el.querySelector('.est-etapas')) ligarFormatacao(el.querySelector('.est-etapas'));
  el.querySelectorAll('[data-etapa]').forEach((t) => t.addEventListener('input', () => {
    st.salvo = 'rascunho';
    desenharSalvo(el);
    guardarRascunho(st.producaoId || 'novo', [...el.querySelectorAll('[data-etapa]')].map((x) => [x.dataset.etapa, x.value]));
    clearTimeout(st.timer);
    st.timer = setTimeout(() => salvarProducao(m, cadeiraId, assunto), 1500);
  }));
  el.addEventListener('click', (e) => e.target.closest('[data-tentar-salvar]') && salvarProducao(m, cadeiraId, assunto));
  el.querySelector('[data-producao]')?.addEventListener('change', (e) => {
    clearTimeout(st.timer);
    st.producaoId = e.target.value;
    if (st.producaoId) marcarSessao(m, st.sessaoId, { registro_id: st.producaoId }).catch(() => {});
    render(el, m, [cadeiraId, assunto]);
  });
  el.querySelector('[data-novo-resumativo]')?.addEventListener('click', async () => {
    clearTimeout(st.timer);
    await salvarProducao(m, cadeiraId, assunto);
    st.producaoId = '';
    apagarRascunho('novo');
    render(el, m, [cadeiraId, assunto]);
  });
  el.querySelector('[data-anexar-resumativo]')?.addEventListener('click', () => novoMaterial(m, { cadeiraId, assunto, tipo: 'Resumativo', proveniencia: 'estudante', sessaoId: st.sessaoId, aoSalvo: () => avisarMudanca() }));
  el.querySelector('[data-concluir-resumativo]')?.addEventListener('click', async () => {
    clearTimeout(st.timer);
    await salvarProducao(m, cadeiraId, assunto, { concluir: true });
    await marcarSessao(m, st.sessaoId, { proxima_acao: 'fixacao' }).catch(() => {});
    aviso('Resumativo concluído. Que tal fazer a fixação agora?');
    render(el, m, [cadeiraId, assunto]);
  });

  // Fontes
  ligarCompartilhar(el, m);
  el.querySelectorAll('[data-fonte-nova]').forEach((b) => b.addEventListener('click', () => novoMaterial(m, { cadeiraId, assunto, tipo: b.dataset.fonteNova, sessaoId: st.sessaoId, aoSalvo: () => avisarMudanca() })));
  el.querySelectorAll('[data-ver-material]').forEach((b) => b.addEventListener('click', () => abrirMaterial(m, m.materiais.find((x) => x.id === b.dataset.verMaterial))));
  el.querySelectorAll('[data-citar]').forEach((b) => b.addEventListener('click', async () => {
    const x = m.materiais.find((y) => y.id === b.dataset.citar);
    if (st.modo !== 'resumativo') {
      st.modo = 'resumativo';
      render(el, m, [cadeiraId, assunto]);
    }
    const campo = el.querySelector('.est-etapa:focus-within textarea') ?? el.querySelectorAll('[data-etapa]')[1] ?? el.querySelector('[data-etapa]');
    campo.setRangeText(`\n[Fonte: ${x.titulo}${x.localizacao ? `, ${x.localizacao}` : ''}]`, campo.selectionStart, campo.selectionEnd, 'end');
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    const p = m.producoes.find((y) => y.id === st.producaoId);
    if (p && !p.fontes.includes(x.id)) {
      p.fontes.push(x.id);
      await atualizar('Producoes', p.id, { fontes: p.fontes.join('; ') }, { silencioso: true }).catch(() => {});
    }
  }));

  ligarDuvidas(el, m, cadeiraId, assunto);

  // Concluir sessão
  el.querySelector('[data-concluir]').addEventListener('click', () => concluirSessao(m, cadeiraId, assunto));
}

/** Redesenha só o painel de dúvidas (filtro, abrir uma dúvida) sem mexer no resto. */
function redesenharDuvidas(el, m, cadeiraId, assunto) {
  const area = el.querySelector('[data-area="duvidas"]');
  area.innerHTML = painelDuvidas(m, cadeiraId, assunto);
  ligarDuvidas(area, m, cadeiraId, assunto);
}

function ligarDuvidas(el, m, cadeiraId, assunto) {
  const raiz = el.closest?.('.estudar') ?? el;
  el.querySelectorAll('[data-fila-filtro]').forEach((b) => b.addEventListener('click', () => {
    st.filtroFila = b.dataset.filaFiltro;
    redesenharDuvidas(raiz, m, cadeiraId, assunto);
  }));
  el.querySelector('[data-nova-duvida]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pergunta = e.target.pergunta.value.trim();
    if (!pergunta) return;
    try {
      await adicionar('Duvidas', { id: novoId('D'), criada: m.hoje, cadeira_id: cadeiraId, assunto, pergunta, status: 'Aberta', sessao_id: st.sessaoId, fila: '' });
      st.painel = 'duvidas';
    } catch (falha) {
      aviso(falha.message);
    }
  });
  el.querySelectorAll('[data-trabalhar]').forEach((b) => b.addEventListener('click', () => {
    st.duvidaAberta = st.duvidaAberta === b.dataset.trabalhar ? '' : b.dataset.trabalhar;
    redesenharDuvidas(raiz, m, cadeiraId, assunto);
  }));
  el.querySelectorAll('[data-ouvir]').forEach((b) => b.addEventListener('click', () => {
    const d = m.duvidas.find((x) => x.id === b.dataset.ouvir);
    tocarNoMinuto(gravacaoDe(m, { aulaId: d.aulaId, sessaoId: d.sessaoId }), d.audioMs, { titulo: d.pergunta });
  }));
  el.querySelectorAll('[data-campo-duvida]').forEach((s) => s.addEventListener('change', async () => {
    const campo = s.dataset.campoDuvida;
    const d = m.duvidas.find((x) => x.id === s.dataset.id);
    const valor = s.value;
    try {
      await atualizar('Duvidas', d.id, { [campo]: valor, ...(campo === 'status' && valor === 'Sanada' && !d.sanada ? { sanada_em: m.hoje } : {}) }, { silencioso: true });
      if (campo === 'status') Object.assign(d, { andamento: valor, sanada: valor === 'Sanada', sanadaEm: valor === 'Sanada' ? d.sanadaEm || m.hoje : d.sanadaEm });
      else d[campo] = valor;
    } catch (falha) {
      aviso(falha.message);
    }
  }));
  el.querySelectorAll('[data-trabalhar-form]').forEach((f) => {
    const colar = ligarColar(f);
    f.querySelectorAll('[data-ver-anexo]').forEach((b) => b.addEventListener('click', () => abrirMaterial(m, m.materiais.find((x) => x.id === b.dataset.verAnexo))));
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const d = m.duvidas.find((x) => x.id === f.dataset.trabalharForm);
      const botao = f.querySelector('[type="submit"]');
      const campos = { tentativa: f.tentativa.value.trim(), resposta: f.resposta.value.trim(), fonte: f.fonte.value.trim(), link: f.link.value.trim() };
      botao.disabled = true;
      try {
        const arquivo = colar.arquivo();
        if (arquivo) {
          const idMat = await anexarMaterialDuvida(m, arquivo, { cadeiraId: d.cadeiraId || cadeiraId, assunto: d.assunto || assunto, pergunta: d.pergunta });
          campos.material_id = idMat;
          if (!campos.resposta) campos.resposta = 'Resposta no anexo.';
        }
        await atualizar('Duvidas', d.id, { ...campos, ...(d.andamento === 'Aberta' ? { status: 'Em estudo' } : {}) }, { silencioso: !arquivo });
        Object.assign(d, { tentativa: campos.tentativa, resposta: campos.resposta, fonte: campos.fonte, link: campos.link }, campos.material_id ? { materialId: campos.material_id } : {}, d.andamento === 'Aberta' ? { andamento: 'Em estudo' } : {});
        aviso(arquivo ? 'Resposta e anexo salvos.' : 'Dúvida salva.');
      } catch (falha) {
        aviso(falha.message);
      } finally {
        botao.disabled = false;
      }
    });
  });
  el.querySelectorAll('[data-cartao-duvida]').forEach((b) => b.addEventListener('click', () => {
    const d = m.duvidas.find((x) => x.id === b.dataset.cartaoDuvida);
    novoCartao(m, { cadeiraId, assunto, frente: d.pergunta, verso: d.resposta || d.tentativa, fonte: d.fonte, duvidaId: d.id });
  }));
  el.querySelectorAll('[data-tutor-duvida]').forEach((b) => b.addEventListener('click', () => abrirTutor(m, m.duvidas.find((x) => x.id === b.dataset.tutorDuvida), { momento: 'estudar', finalidade: '', sessaoId: st.sessaoId })));
  el.querySelectorAll('[data-conexoes-duvida]').forEach((alvo) => {
    const d = m.duvidas.find((x) => x.id === alvo.dataset.conexoesDuvida);
    desenharConexoes(alvo, m, { texto: `${d.pergunta} ${d.tentativa}`, cadeiraId, assunto, dono: { tipo: 'duvida', id: d.id, cadeiraId, assunto } });
  });
}

/**
 * Tutor: copia o prompt (pede o meu raciocínio antes das pistas) e abre o
 * chat. Abrir o tutor inicia a atividade; salvar o resultado encerra.
 */
export async function abrirTutor(m, d, { momento = 'estudar', finalidade = '', sessaoId = '' } = {}) {
  const inicio = new Date().toISOString().slice(11, 16);
  const prompt = `Seja meu tutor de ${nomeCadeira(m, d.cadeiraId)} (${periodoPorExtenso(m, d.cadeiraId)} de Medicina, UPE)${d.assunto ? `, assunto ${d.assunto}` : ''}.
Minha dúvida: ${d.pergunta}
${d.tentativa ? `Minha tentativa sem consultar: ${d.tentativa}` : ''}
Antes de qualquer pista, peça que eu explique meu raciocínio. Depois dê pistas graduais, só então a explicação. Cite fontes conferíveis (livro, capítulo, página ou artigo) e termine com uma pergunta para eu checar se entendi.`;
  if (await copiar(prompt, 'Prompt do tutor copiado — cole no chat.')) window.open(m.config.iaUrl, '_blank', 'noopener');
  abrirModal('Tutor', `
    <form class="formulario" data-tutor-form>
      <p class="formulario-intro">A conversa está no chat. Quando terminar, cole aqui o trecho que valeu a pena e diga como foi.</p>
      <div class="campo largo"><label for="tutor-trecho">Trecho da conversa (opcional)</label><textarea id="tutor-trecho" name="trecho" rows="5"></textarea></div>
      <div class="campo largo"><span class="campo-rotulo">Resultado</span><div class="opcoes-radios">${['Entendi', 'Entendi em parte', 'Não entendi'].map((r, i) => `<label class="opcao"><input type="radio" name="resultado" value="${r}" ${i === 0 ? 'checked' : ''}><span>${r}</span></label>`).join('')}</div></div>
      <div class="formulario-acoes"><button type="button" class="btn" data-fechar>Depois</button><button class="btn btn-principal" type="submit">Salvar e encerrar</button></div>
    </form>`);
  document.querySelector('.modal [data-tutor-form]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target;
    try {
      await adicionar('Atividades', { id: novoId('AT'), data: m.hoje, momento, finalidade, formato: 'tutor', cadeira_id: d.cadeiraId, assunto: d.assunto, ref_aba: 'Duvidas', ref_id: d.id, resultado: f.resultado.value, sessao_id: sessaoId, inicio, fim: new Date().toISOString().slice(11, 16), obs: f.trecho.value.trim() }, { silencioso: true });
      if (f.trecho.value.trim() && !d.resposta) await atualizar('Duvidas', d.id, { resposta: f.trecho.value.trim(), fonte: d.fonte || 'Tutor (IA) — conferir na fonte' }, { silencioso: true });
      fecharModal();
      aviso('Atividade com o tutor registrada.');
      avisarMudanca();
    } catch (falha) {
      aviso(falha.message);
    }
  });
}

// ── Fixação ────────────────────────────────────────────────────────────

function renderFixacao(el, m, cadeiraId, assunto) {
  const capturas = m.capturas.filter((c) => c.cadeiraId === cadeiraId && mesmoAssunto(c.assunto, assunto) && !c.arquivada);
  const pendentes = capturas.filter((c) => !tentativasDe(m, c.id).length);
  const feitas = capturas.filter((c) => tentativasDe(m, c.id).length);
  el.innerHTML = `
    <section class="estudar fixacao">
      <header class="estudar-topo">
        <div><p class="sobretitulo">Fixação · ${esc(nomeCadeira(m, cadeiraId))}</p><h1>${esc(assunto)}</h1>
          <p class="meta">Questões sobre o que você acabou de estudar. Registre a certeza, o chute e o motivo do erro.</p></div>
        <a class="btn" href="${rotaEstudar(cadeiraId, assunto)}">${icone('anterior', 'ic-mini')} Voltar a Estudar</a>
      </header>
      <div class="fixacao-acoes">
        <button class="btn btn-principal" data-guardar>${icone('questoes', 'ic-mini')} Guardar questão (print, prova…)</button>
        <button class="btn" data-banco>${icone('livro', 'ic-mini')} Banco de questões</button>
      </div>
      <div class="fixacao-area" data-resolver></div>
      <section class="cartao"><header class="cartao-topo"><h2>${icone('questoes')}<span>Para resolver</span></h2><span class="meta">${pendentes.length}</span></header>
        <div class="cartao-corpo">${pendentes.length ? `<ul class="lista-simples empilhada">${pendentes.map((c) => linhaCaptura(c)).join('')}</ul>` : vazio('Nenhuma questão guardada para este assunto. Guarde um print ou use o banco.')}</div></section>
      ${feitas.length ? `<section class="cartao"><header class="cartao-topo"><h2>${icone('relogio')}<span>Já resolvidas (refazer)</span></h2></header>
        <div class="cartao-corpo"><ul class="lista-simples empilhada">${feitas.map((c) => linhaCaptura(c, tentativasDe(m, c.id))).join('')}</ul></div></section>` : ''}
    </section>`;
  const area = el.querySelector('[data-resolver]');
  const abrir = (id) => {
    const c = m.capturas.find((x) => x.id === id);
    resolverCaptura(area, m, c, { momento: 'estudar', finalidade: 'fixacao', sessaoId: st.sessaoId, aoTerminar: () => render(el, m, [cadeiraId, assunto, 'fixacao']) });
    area.scrollIntoView({ behavior: 'smooth', block: 'start' });
    marcarSessao(m, st.sessaoId, { registro_id: id, proxima_acao: 'fixacao' }).catch(() => {});
  };
  el.querySelectorAll('[data-resolver-captura]').forEach((b) => b.addEventListener('click', () => abrir(b.dataset.resolverCaptura)));
  el.querySelector('[data-guardar]').addEventListener('click', () => guardarQuestao(m, { cadeiraId, assunto, aoSalvo: () => avisarMudanca() }));
  el.querySelector('[data-banco]').addEventListener('click', async () => (await import('./bancoQuestoes.js')).abrirBanco(m, { cadeiraId, assunto, finalidade: 'fixacao', momento: 'estudar' }));
  if (st.fixacao) abrir(st.fixacao);
}

function linhaCaptura(c, tentativas = []) {
  const ultima = tentativas.at(-1);
  return `<li><span><b>${esc([c.origem, c.prova, c.numero ? `q. ${c.numero}` : ''].filter(Boolean).join(' · '))}</b><small class="meta">${esc(c.enunciado ? c.enunciado.slice(0, 110) : c.imagem ? 'print' : '')}${ultima ? ` · última: ${esc(ultima.resultado)} em ${esc(formatoCurto(ultima.data))}` : ''}</small></span>
    <button class="btn-mini" data-resolver-captura="${esc(c.id)}">${ultima ? 'Refazer' : 'Resolver'}</button></li>`;
}
