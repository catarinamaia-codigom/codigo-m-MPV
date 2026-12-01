// REVISAR (#/revisar): recuperar o conteúdo depois de um intervalo, por
// questão, flashcard, pergunta ativa com tutor ou caso clínico. Cada item
// mostra o assunto, o motivo e a ação sugerida. A resposta anterior só aparece
// depois da nova tentativa. Um erro pode reabrir o estudo ou gerar uma dúvida.
//
// #/revisar/questao/<captura>, #/revisar/duvida/<id>, #/revisar/producao/<id>,
// #/revisar/erros (caderno de erros).

import { esc, formatar } from '../util/texto.js';
import { formatoCurto } from '../util/datas.js';
import { icone } from '../ui/icones.js';
import { aviso, vazio } from '../ui/componentes.js';
import { adicionar, atualizar, avisarMudanca, novoId } from '../dados/dataSource.js';
import { nomeCadeira } from '../dados/consultas.js';
import { retomadas, tentativasDe, FORMATOS, rotaEstudar } from '../regras/cadencia.js';
import { abrirSessao, encerrarSessao } from '../dados/sessoes.js';
import { cartoesVencidos } from './metodo.js';
import { resolverCaptura } from '../ui/resolverQuestao.js';
import { mostrarImagens } from '../dados/drive.js';
import { abrirTutor } from './estudar.js';

const voltar = `<a class="btn" href="#/revisar">${icone('anterior', 'ic-mini')} Revisar</a>`;
const nomeFormato = (f) => FORMATOS.find((x) => x.id === f)?.nome ?? f;

export function render(el, m, [tipo = '', id = ''] = []) {
  if (tipo === 'questao') return questao(el, m, id);
  if (tipo === 'duvida') return perguntaAtiva(el, m, id);
  if (tipo === 'producao') return retomarProducao(el, m, id);
  if (tipo === 'erros') return cadernoDeErros(el, m);
  lista(el, m);
}

function lista(el, m) {
  const vencidos = cartoesVencidos(m).length;
  const itens = retomadas(m, { vencidos });
  el.innerHTML = `
    <header class="cabecalho cabecalho-linha">
      <div><p class="sobretitulo">Método Código M</p><h1>Revisar</h1></div>
      <div class="acoes-topo"><a class="btn" href="#/revisar/erros">${icone('questoes', 'ic-mini')} Caderno de erros</a><a class="btn" href="#/metodo">${icone('flashcard', 'ic-mini')} Cartões${vencidos ? ` (${vencidos})` : ''}</a></div>
    </header>
    ${itens.length ? `<ol class="revisar-lista">${itens.map((r) => `
      <li class="revisar-item">
        <div><p class="sobretitulo">${esc(nomeFormato(r.formato))}${r.cadeiraId ? ` · ${esc(nomeCadeira(m, r.cadeiraId))}` : ''}</p>
          <b>${esc(r.titulo ?? (r.assunto || 'Cartões vencidos'))}</b>
          <p class="motivo">${esc(r.motivo)}</p></div>
        <a class="btn btn-principal" href="${esc(r.rota)}">Abrir</a>
      </li>`).join('')}</ol>` : vazio('Nada para retomar agora. As retomadas aparecem alguns dias depois de errar, chutar, sanar uma dúvida ou concluir um resumativo.')}`;
}

/** Refazer uma questão guardada (retomada). */
function questao(el, m, id) {
  const c = m.capturas.find((x) => x.id === id);
  if (!c) {
    el.innerHTML = `<div class="erro"><h1>Questão não encontrada</h1>${voltar}</div>`;
    return;
  }
  el.innerHTML = `
    <header class="cabecalho cabecalho-linha">
      <div><p class="sobretitulo">Retomada · ${esc(nomeCadeira(m, c.cadeiraId))}</p><h1>${esc(c.assunto)}</h1>
        <p class="meta">Responda de novo antes de ver o que você respondeu da outra vez.</p></div>
      <div class="acoes-topo">${voltar}</div>
    </header>
    <div class="fixacao-area" data-resolver></div>`;
  abrirSessao(m, { momento: 'revisar', cadeiraId: c.cadeiraId, assunto: c.assunto })
    .then((sessaoId) => resolverCaptura(el.querySelector('[data-resolver]'), m, c, {
      momento: 'revisar', finalidade: 'retomada', sessaoId,
      aoTerminar: async () => {
        await encerrarSessao(m, sessaoId, { proximaAcao: 'revisar' }).catch(() => {});
        location.hash = '#/revisar';
      },
    }))
    .catch((e) => aviso(e.message));
}

/** Pergunta ativa a partir de uma dúvida sanada (com tutor, se quiser). */
function perguntaAtiva(el, m, id) {
  const d = m.duvidas.find((x) => x.id === id);
  if (!d) {
    el.innerHTML = `<div class="erro"><h1>Dúvida não encontrada</h1>${voltar}</div>`;
    return;
  }
  const st = { etapa: 'tentar', texto: '' };
  const desenhar = () => {
    el.innerHTML = `
      <header class="cabecalho cabecalho-linha">
        <div><p class="sobretitulo">Pergunta ativa · ${esc(nomeCadeira(m, d.cadeiraId))}${d.assunto ? ` · ${esc(d.assunto)}` : ''}</p><h1>${esc(d.pergunta)}</h1></div>
        <div class="acoes-topo">${voltar}</div>
      </header>
      <section class="cartao"><div class="cartao-corpo revisar-ativa">
        <label>Explique sem consultar<textarea data-texto rows="6" ${st.etapa !== 'tentar' ? 'disabled' : ''}>${esc(st.texto)}</textarea></label>
        ${st.etapa === 'tentar' ? `<div class="bq-acoes"><button class="btn" data-tutor>${icone('ia', 'ic-mini')} Fazer com o tutor</button><button class="btn btn-principal" data-ver>Conferir</button></div>`
          : `<div class="revisar-anterior"><p class="sobretitulo">Sua resposta conferida antes</p>${d.resposta ? `<p>${formatar(d.resposta)}</p>` : '<p class="meta">Sem resposta conferida guardada.</p>'}${d.fonte ? `<p class="meta">Fonte: ${formatar(d.fonte)}</p>` : ''}</div>
          <p><b>Como foi?</b></p>
          <div class="bq-acoes">${['Lembrei bem', 'Lembrei em parte', 'Não lembrei'].map((r) => `<button class="btn ${r === 'Lembrei bem' ? 'btn-principal' : ''}" data-resultado="${r}">${r}</button>`).join('')}</div>`}
      </div></section>`;
    el.querySelector('[data-texto]')?.addEventListener('input', (e) => (st.texto = e.target.value));
    el.querySelector('[data-ver]')?.addEventListener('click', () => {
      st.etapa = 'conferir';
      desenhar();
    });
    el.querySelector('[data-tutor]')?.addEventListener('click', () => abrirTutor(m, { ...d, tentativa: st.texto || d.tentativa }, { momento: 'revisar', finalidade: 'retomada' }));
    el.querySelectorAll('[data-resultado]').forEach((b) => b.addEventListener('click', () => salvar(b.dataset.resultado)));
  };
  const salvar = async (resultado) => {
    try {
      await adicionar('Atividades', { id: novoId('AT'), data: m.hoje, momento: 'revisar', finalidade: 'retomada', formato: 'pergunta', cadeira_id: d.cadeiraId, assunto: d.assunto, ref_aba: 'Duvidas', ref_id: d.id, resultado, obs: st.texto }, { silencioso: true });
      if (resultado === 'Não lembrei') await atualizar('Duvidas', d.id, { status: 'Em estudo' }, { silencioso: true });
      aviso(resultado === 'Não lembrei' ? 'Registrado. A dúvida voltou para "Em estudo" no assunto.' : 'Retomada registrada.');
      avisarMudanca();
      location.hash = resultado === 'Não lembrei' && d.cadeiraId && d.assunto ? rotaEstudar(d.cadeiraId, d.assunto) : '#/revisar';
    } catch (e) {
      aviso(e.message);
    }
  };
  desenhar();
}

/** Retomar um resumativo concluído: pergunta ou caso clínico. */
function retomarProducao(el, m, id) {
  const p = m.producoes.find((x) => x.id === id);
  if (!p) {
    el.innerHTML = `<div class="erro"><h1>Resumativo não encontrado</h1>${voltar}</div>`;
    return;
  }
  const st = { modo: 'pergunta', etapa: 'tentar' };
  const desenhar = () => {
    el.innerHTML = `
      <header class="cabecalho cabecalho-linha">
        <div><p class="sobretitulo">Retomada · ${esc(nomeCadeira(m, p.cadeiraId))}</p><h1>${esc(p.assunto)}</h1>
          <p class="meta">Recupere de memória; o seu resumativo aparece depois.</p></div>
        <div class="acoes-topo">${voltar}</div>
      </header>
      <div class="chips" role="group">${[['pergunta', 'Pergunta ativa'], ['caso', 'Caso clínico']].map(([v, t]) => `<button class="chip ${st.modo === v ? 'ativo' : ''}" data-modo="${v}">${t}</button>`).join('')}</div>
      <section class="cartao"><form class="cartao-corpo revisar-ativa" data-form>
        ${st.modo === 'caso' ? `
          <label>Fonte do caso (livro, prova, aula)<input name="fonte" required></label>
          <label>Assunto principal<input name="principal" value="${esc(p.assunto)}" required></label>
          <label>Temas relacionados<input name="temas" placeholder="Separe por ;"></label>
          <label>Minha hipótese<textarea name="hipotese" rows="3" required></textarea></label>
          <label>Explicação conferida<textarea name="explicacao" rows="4"></textarea></label>`
          : '<label>Explique de memória o essencial deste assunto<textarea name="texto" rows="7" required></textarea></label>'}
        ${st.etapa === 'conferir' ? `<div class="revisar-anterior"><p class="sobretitulo">Seu resumativo</p>${p.etapas.map(([passo, t]) => (t.trim() ? `<p><b>${esc(passo)}</b></p><p>${formatar(t)}</p>` : '')).join('')}</div>
          <div class="bq-acoes">${['Lembrei bem', 'Lembrei em parte', 'Não lembrei'].map((r) => `<button class="btn ${r === 'Lembrei bem' ? 'btn-principal' : ''}" type="button" data-resultado="${r}">${r}</button>`).join('')}</div>`
          : '<div class="bq-acoes"><button class="btn btn-principal" type="submit">Conferir</button></div>'}
      </form></section>`;
    el.querySelectorAll('[data-modo]').forEach((b) => b.addEventListener('click', () => {
      st.modo = b.dataset.modo;
      st.etapa = 'tentar';
      desenhar();
    }));
    const form = el.querySelector('[data-form]');
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      st.valores = Object.fromEntries(new FormData(form));
      st.etapa = 'conferir';
      desenhar();
      Object.entries(st.valores).forEach(([k, v]) => form.elements[k] && (form.elements[k].value = v));
    });
    el.querySelectorAll('[data-resultado]').forEach((b) => b.addEventListener('click', () => salvar(b.dataset.resultado)));
  };
  const salvar = async (resultado) => {
    const v = st.valores ?? {};
    try {
      let refAba = 'Producoes';
      let refId = p.id;
      if (st.modo === 'caso') {
        refId = novoId('P');
        refAba = 'Producoes';
        await adicionar('Producoes', {
          id: refId, criada: m.hoje, atualizada: m.hoje, cadeira_id: p.cadeiraId, assunto: v.principal || p.assunto, tipo: 'caso', titulo: `Caso: ${v.principal || p.assunto}`,
          etapas: JSON.stringify([['Fonte', v.fonte], ['Temas relacionados', v.temas], ['Minha hipótese', v.hipotese], ['Explicação conferida', v.explicacao]]),
          fontes: '', estado: 'concluida', obs: `Retomada de ${p.id}`,
        }, { silencioso: true });
      }
      await adicionar('Atividades', { id: novoId('AT'), data: m.hoje, momento: 'revisar', finalidade: 'retomada', formato: st.modo, cadeira_id: p.cadeiraId, assunto: p.assunto, ref_aba: refAba, ref_id: st.modo === 'caso' ? p.id : refId, resultado, obs: st.modo === 'caso' ? `Caso ${refId}` : v.texto ?? '' }, { silencioso: true });
      if (resultado === 'Não lembrei') {
        await abrirSessao(m, { momento: 'estudar', cadeiraId: p.cadeiraId, assunto: p.assunto, objetivo: 'retomar o que não lembrei' });
      }
      aviso(resultado === 'Não lembrei' ? 'Registrado. O estudo deste assunto foi reaberto.' : 'Retomada registrada.');
      avisarMudanca();
      location.hash = resultado === 'Não lembrei' ? rotaEstudar(p.cadeiraId, p.assunto) : '#/revisar';
    } catch (e) {
      aviso(e.message);
    }
  };
  desenhar();
}

/** Caderno de erros: print, tentativas (evolução), correção e prova original. */
function cadernoDeErros(el, m) {
  const comErro = m.capturas
    .map((c) => ({ c, t: tentativasDe(m, c.id) }))
    .filter(({ t }) => t.some((x) => x.resultado !== 'Acertou' || x.confianca <= 2));
  const doBanco = m.questoes.filter((q) => q.banco && q.resultado !== 'Acertou');
  el.innerHTML = `
    <header class="cabecalho cabecalho-linha">
      <div><p class="sobretitulo">Revisar</p><h1>Caderno de erros</h1><p class="meta">Questões erradas, chutadas ou com pouca certeza. Refazer conta como nova tentativa.</p></div>
      <div class="acoes-topo">${voltar}</div>
    </header>
    ${comErro.length ? `<ul class="erros-lista">${comErro.map(({ c, t }) => {
      const prova = m.materiais.find((x) => x.id === c.materialId);
      return `<li class="erro-item">
        ${c.imagem ? `<img class="erro-print" data-imagem-drive="${esc(c.imagem)}" alt="Print">` : ''}
        <div><p class="sobretitulo">${esc(nomeCadeira(m, c.cadeiraId))} · ${esc(c.assunto)}</p>
          <b>${esc([c.origem, c.prova, c.pagina ? `p. ${c.pagina}` : '', c.numero ? `q. ${c.numero}` : ''].filter(Boolean).join(' · '))}</b>
          ${c.enunciado ? `<p>${esc(c.enunciado.slice(0, 220))}${c.enunciado.length > 220 ? '…' : ''}</p>` : ''}
          <p class="meta">Tentativas: ${t.map((x) => `<span class="res res-${x.resultado.toLowerCase()}">${esc(x.resultado)}</span> ${esc(formatoCurto(x.data))}${x.resposta ? ` (${esc(x.resposta)})` : ''}`).join(' → ')}</p>
          ${c.comentario || t.at(-1)?.correcao ? `<details class="obs-recolhida"><summary>Correção</summary><p>${formatar(t.at(-1)?.correcao || c.comentario)}</p></details>` : ''}
          ${prova ? `<p class="meta">Prova original: <button class="link-botao" data-ver-material="${esc(prova.id)}">${esc(prova.titulo)}</button></p>` : ''}</div>
        <a class="btn-mini" href="#/revisar/questao/${encodeURIComponent(c.id)}">Refazer</a>
      </li>`;
    }).join('')}</ul>` : ''}
    ${doBanco.length ? `<section class="cartao"><header class="cartao-topo"><h2>${icone('livro')}<span>Do banco de questões</span></h2></header><div class="cartao-corpo"><ul class="lista-simples empilhada">${doBanco.map((q) => `<li><span><b>${esc(q.fonte)}</b><small class="meta">${esc(q.assunto)} · ${esc(formatoCurto(q.data))} · marcou ${esc(q.marcada)}, gabarito ${esc(q.gabarito)}</small></span><button class="btn-mini" data-rever="${esc(q.id)}">Rever</button></li>`).join('')}</ul></div></section>` : ''}
    ${!comErro.length && !doBanco.length ? vazio('Nenhum erro registrado ainda.') : ''}`;
  mostrarImagens(el);
  el.querySelectorAll('[data-rever]').forEach((b) => b.addEventListener('click', async () => (await import('./bancoQuestoes.js')).reverQuestao(m, b.dataset.rever)));
  el.querySelectorAll('[data-ver-material]').forEach((b) => b.addEventListener('click', async () => (await import('./materiais.js')).abrirMaterial(m, m.materiais.find((x) => x.id === b.dataset.verMaterial))));
}
