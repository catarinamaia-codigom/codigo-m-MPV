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
import { nomeCadeira } from '../dados/consultas.js';
import { ligadoAoAssunto, mesmoAssunto } from '../regras/dominio.js';
import { FILAS_DUVIDA } from '../dados/normalizar.js';
import { filaDeDuvidas, minutoAudio, etapasComRoteiro, textoOndeParei, rotaEstudar, tentativasDe } from '../regras/cadencia.js';
import { abrirSessao, marcarSessao, encerrarSessao, agora } from '../dados/sessoes.js';
import { gravacaoDe, tocarNoMinuto } from '../ui/audio.js';
import { barraFormatacao, ligarFormatacao } from '../ui/formulario.js';
import { novoMaterial, novoCartao, guardarQuestao } from './formularios.js';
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
    st = { chave, sessaoId: '', aba: 'producao', painel: 'fontes', producaoId: ponto?.registroId && m.producoes.some((p) => p.id === ponto.registroId) ? ponto.registroId : (m.producoes.find((p) => p.cadeiraId === cadeiraId && mesmoAssunto(p.assunto, assunto) && p.tipo === 'resumativo')?.id ?? ''), salvo: 'ok', filtroFila: 'todas', duvidaAberta: '', fixacao: null };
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
  el.innerHTML = `
    <section class="estudar">
      <header class="estudar-topo">
        <div><p class="sobretitulo">Estudar · ${esc(nomeCadeira(m, cadeiraId))}</p><h1>${esc(assunto)}</h1>
          <p class="meta">${ondeParei ? `Onde parei: ${esc(ondeParei)}` : 'Primeira sessão neste assunto.'}</p></div>
        <label class="estudar-objetivo">Objetivo desta sessão <input data-objetivo class="filtro-texto" value="${esc(sessao?.objetivo ?? '')}" placeholder="Ex.: entender o barorreflexo"></label>
      </header>
      <nav class="estudar-abas" role="tablist" aria-label="Área de estudo">
        ${[['fontes', 'Fontes', 'materiais'], ['producao', 'Produção', 'resumo'], ['duvidas', 'Dúvidas', 'duvidas']].map(([id, nome, ic]) => `<button role="tab" class="estudar-aba ${st.aba === id ? 'ativa' : ''}" data-aba="${id}" aria-selected="${st.aba === id}">${icone(ic, 'ic-mini')} ${nome}</button>`).join('')}
      </nav>
      <div class="estudar-corpo" data-aba-atual="${st.aba}" data-painel="${st.painel}">
        <section class="est-producao" data-area="producao">${painelProducao(m, cadeiraId, assunto)}</section>
        <aside class="est-lado">
          <div class="est-lado-abas" role="tablist">${[['fontes', 'Fontes'], ['duvidas', 'Dúvidas']].map(([id, nome]) => `<button class="chip ${st.painel === id ? 'ativo' : ''}" data-painel-lado="${id}">${nome}</button>`).join('')}</div>
          <section class="est-fontes" data-area="fontes">${painelFontes(m, cadeiraId, assunto)}</section>
          <section class="est-duvidas" data-area="duvidas">${painelDuvidas(m, cadeiraId, assunto)}</section>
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
      <span class="est-fonte-botoes"><button class="btn-mini" data-ver-material="${esc(x.id)}">Ver</button><button class="btn-mini" data-citar="${esc(x.id)}" title="Citar no resumativo">Citar</button></span></li>`).join('')}</ul>`
      : vazio('Nenhuma fonte ligada a este assunto. Acrescente o slide, um vídeo com o minuto ou um PDF com a página.')}`;
}

// ── Dúvidas (fila ajustável) ───────────────────────────────────────────

function painelDuvidas(m, cadeiraId, assunto) {
  const todas = m.duvidas.filter((d) => ligadoAoAssunto(d, cadeiraId, assunto));
  const fila = filaDeDuvidas(todas).filter((d) => st.filtroFila === 'todas' || (st.filtroFila === 'sem' ? !d.fila : d.fila === st.filtroFila));
  const grav = (d) => gravacaoDe(m, { aulaId: d.aulaId, sessaoId: d.sessaoId });
  return `
    <header class="est-cabeca"><h2>${icone('duvidas', 'ic-mini')} Dúvidas <small class="meta">${todas.filter((d) => !d.sanada).length} abertas</small></h2></header>
    <form class="est-nova-duvida" data-nova-duvida><input name="pergunta" class="filtro-texto" placeholder="Nova dúvida (só a pergunta)" aria-label="Nova dúvida"><button class="btn-mini" type="submit">Salvar</button></form>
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
          <label>Fonte (livro, página, minuto)<input name="fonte" value="${esc(d.fonte)}"></label>
          <div class="bq-acoes"><button type="button" class="btn-mini" data-tutor-duvida="${esc(d.id)}">${icone('ia', 'ic-mini')} Tutor</button><button type="button" class="btn-mini" data-cartao-duvida="${esc(d.id)}">${icone('flashcard', 'ic-mini')} Cartão</button><button class="btn btn-principal" type="submit">Salvar</button></div>
          <div class="cx-duvida"><p class="sug-grupo">Conexões desta dúvida</p><div data-conexoes-duvida="${esc(d.id)}"><p class="carregando">Procurando…</p></div></div>
        </form>` : ''}
      </li>`;
    }).join('')}</ol>` : vazio(todas.length ? 'Nenhuma dúvida nesta fila.' : 'Nenhuma dúvida neste assunto.')}`;
}

// ── Ligações ───────────────────────────────────────────────────────────

function ligar(el, m, cadeiraId, assunto) {
  const corpo = el.querySelector('.estudar-corpo');
  // Abas (no iPad em pé): só esconde/mostra — o rascunho e a rolagem ficam
  el.querySelectorAll('[data-aba]').forEach((b) => b.addEventListener('click', () => {
    st.aba = b.dataset.aba;
    if (st.aba !== 'producao') st.painel = st.aba;
    corpo.dataset.abaAtual = st.aba;
    corpo.dataset.painel = st.painel;
    el.querySelectorAll('[data-aba]').forEach((x) => {
      x.classList.toggle('ativa', x === b);
      x.setAttribute('aria-selected', String(x === b));
    });
    el.querySelectorAll('[data-painel-lado]').forEach((x) => x.classList.toggle('ativo', x.dataset.painelLado === st.painel));
  }));
  el.querySelectorAll('[data-painel-lado]').forEach((b) => b.addEventListener('click', () => {
    st.painel = b.dataset.painelLado;
    corpo.dataset.painel = st.painel;
    el.querySelectorAll('[data-painel-lado]').forEach((x) => x.classList.toggle('ativo', x === b));
  }));

  // Objetivo da sessão
  el.querySelector('[data-objetivo]').addEventListener('change', (e) => marcarSessao(m, st.sessaoId, { objetivo: e.target.value.trim() }).catch((f) => aviso(f.message)));

  // Resumativo: rascunho no aparelho na hora, planilha em instantes
  ligarFormatacao(el.querySelector('.est-etapas'));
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
  el.querySelector('[data-novo-resumativo]').addEventListener('click', async () => {
    clearTimeout(st.timer);
    await salvarProducao(m, cadeiraId, assunto);
    st.producaoId = '';
    apagarRascunho('novo');
    render(el, m, [cadeiraId, assunto]);
  });
  el.querySelector('[data-anexar-resumativo]').addEventListener('click', () => novoMaterial(m, { cadeiraId, assunto, tipo: 'Resumativo', proveniencia: 'estudante', sessaoId: st.sessaoId, aoSalvo: () => avisarMudanca() }));
  el.querySelector('[data-concluir-resumativo]').addEventListener('click', async () => {
    clearTimeout(st.timer);
    await salvarProducao(m, cadeiraId, assunto, { concluir: true });
    await marcarSessao(m, st.sessaoId, { proxima_acao: 'fixacao' }).catch(() => {});
    aviso('Resumativo concluído. Que tal fazer a fixação agora?');
    render(el, m, [cadeiraId, assunto]);
  });

  // Fontes
  el.querySelectorAll('[data-fonte-nova]').forEach((b) => b.addEventListener('click', () => novoMaterial(m, { cadeiraId, assunto, tipo: b.dataset.fonteNova, sessaoId: st.sessaoId, aoSalvo: () => avisarMudanca() })));
  el.querySelectorAll('[data-ver-material]').forEach((b) => b.addEventListener('click', () => abrirMaterial(m, m.materiais.find((x) => x.id === b.dataset.verMaterial))));
  el.querySelectorAll('[data-citar]').forEach((b) => b.addEventListener('click', async () => {
    const x = m.materiais.find((y) => y.id === b.dataset.citar);
    const campo = el.querySelector('.est-etapa:focus-within textarea') ?? el.querySelectorAll('[data-etapa]')[1] ?? el.querySelector('[data-etapa]');
    campo.setRangeText(`\n[Fonte: ${x.titulo}${x.localizacao ? `, ${x.localizacao}` : ''}]`, campo.selectionStart, campo.selectionEnd, 'end');
    campo.dispatchEvent(new Event('input', { bubbles: true }));
    const p = m.producoes.find((y) => y.id === st.producaoId);
    if (p && !p.fontes.includes(x.id)) {
      p.fontes.push(x.id);
      await atualizar('Producoes', p.id, { fontes: p.fontes.join('; ') }, { silencioso: true }).catch(() => {});
    }
    if (st.aba !== 'producao') el.querySelector('[data-aba="producao"]').click();
  }));

  ligarDuvidas(el, m, cadeiraId, assunto);

  // Concluir sessão
  el.querySelector('[data-concluir]').addEventListener('click', async () => {
    clearTimeout(st.timer);
    await salvarProducao(m, cadeiraId, assunto);
    await encerrarSessao(m, st.sessaoId, { proximaAcao: 'revisar' }).catch((e) => aviso(e.message));
    aviso('Sessão concluída. O Código M propõe a retomada quando for a hora.');
    st = null;
    avisarMudanca();
    location.hash = '#/inicio';
  });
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
  el.querySelector('[data-nova-duvida]').addEventListener('submit', async (e) => {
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
  el.querySelectorAll('[data-trabalhar-form]').forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const d = m.duvidas.find((x) => x.id === f.dataset.trabalharForm);
    const campos = { tentativa: f.tentativa.value.trim(), resposta: f.resposta.value.trim(), fonte: f.fonte.value.trim() };
    try {
      await atualizar('Duvidas', d.id, { ...campos, ...(d.andamento === 'Aberta' ? { status: 'Em estudo' } : {}) }, { silencioso: true });
      Object.assign(d, campos, d.andamento === 'Aberta' ? { andamento: 'Em estudo' } : {});
      aviso('Dúvida salva.');
    } catch (falha) {
      aviso(falha.message);
    }
  }));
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
  const prompt = `Seja meu tutor de ${nomeCadeira(m, d.cadeiraId)} (1º período de Medicina, UPE)${d.assunto ? `, assunto ${d.assunto}` : ''}.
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
