// Resolver uma questão guardada (print, prova antiga, PDF, própria, tutor),
// na Fixação (Estudar) ou na Retomada (Revisar).
//
// • A resposta anterior só aparece DEPOIS da nova tentativa.
// • Cada resolução conta UMA vez (o id da tentativa nasce quando ela começa;
//   duplo clique ou salvar de novo não grava outra linha).
// • Gerar dúvida, criar cartão ou abrir a questão não contam.

import { esc, formatar } from '../util/texto.js';
import { formatoCurto } from '../util/datas.js';
import { icone } from './icones.js';
import { aviso } from './componentes.js';
import { adicionar, atualizar, novoId, avisarMudanca } from '../dados/dataSource.js';
import { mostrarImagens } from '../dados/drive.js';
import { tentativasDe, linhaTentativa, umaVez, resultadoTentativa } from '../regras/cadencia.js';
import { CERTEZAS } from '../regras/bancoQuestoes.js';

const gravarUmaVez = umaVez();

/** Letra de uma alternativa ("B) Calcitonina" → "B"; senão pela posição). */
export const letraDe = (alt, i) => (String(alt).match(/^\s*([A-Ea-e])\s*[).:\-–]/)?.[1] ?? String.fromCharCode(65 + i)).toUpperCase();
const textoAlt = (alt) => String(alt).replace(/^\s*[A-Ea-e]\s*[).:\-–]\s*/, '');
/** A resposta confere com o gabarito? (letra ou texto, sem acento e caixa) */
export function confere(resposta, gabarito) {
  const n = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
  if (!n(gabarito)) return null; // sem gabarito: ela confere
  return n(resposta) === n(gabarito) || n(resposta).split(' ')[0] === n(gabarito).split(' ')[0] && n(gabarito).length === 1;
}

/**
 * Desenha a resolução dentro de `alvo`.
 * @param {object} o  {momento, finalidade, sessaoId, aoTerminar}
 */
export function resolverCaptura(alvo, m, captura, { momento = 'estudar', finalidade = 'fixacao', sessaoId = '', aoTerminar = null } = {}) {
  const anteriores = tentativasDe(m, captura.id);
  const st = { id: novoId('Q'), resposta: '', certeza: 'acho', etapa: 'responder', correta: null, motivos: [], correcao: captura.comentario || '', salvo: false, inicio: Date.now() };

  const desenhar = () => {
    const alts = captura.alternativas;
    const origem = [captura.origem, captura.prova, captura.pagina ? `p. ${captura.pagina}` : '', captura.numero ? `questão ${captura.numero}` : ''].filter(Boolean).join(' · ');
    alvo.innerHTML = `
      <article class="rq">
        <p class="bq-origem"><span class="tag tag-origem">${esc(captura.origem)}</span> ${esc(origem.replace(`${captura.origem} · `, ''))}
          ${anteriores.length && st.etapa !== 'resultado' ? `<span class="meta">· ${anteriores.length} tentativa(s) antes (aparecem depois de responder)</span>` : ''}</p>
        ${captura.imagem ? `<img class="rq-print" data-imagem-drive="${esc(captura.imagem)}" alt="Print da questão">` : ''}
        ${captura.enunciado ? `<div class="bq-enunciado">${formatar(captura.enunciado)}</div>` : ''}
        ${alts.length ? `<ol class="bq-alts">${alts.map((a, i) => {
          const l = letraDe(a, i);
          const marcada = st.resposta === l;
          const certa = st.etapa === 'resultado' && confere(l, captura.gabarito || st.correcao) === true;
          return `<li><button class="bq-alt ${st.etapa === 'resultado' ? (certa ? 'certa' : marcada ? 'errada' : '') : marcada ? 'marcada' : ''}" data-alt="${l}" ${st.etapa !== 'responder' ? 'disabled' : ''}><b>${l}</b><span>${esc(textoAlt(a))}</span></button></li>`;
        }).join('')}</ol>`
          : `<label class="rq-livre">Minha resposta <textarea data-livre rows="3" ${st.etapa !== 'responder' ? 'disabled' : ''}>${esc(st.resposta)}</textarea></label>`}
        ${corpoEtapa(alts)}
      </article>`;
    mostrarImagens(alvo);
    ligar();
  };

  const corpoEtapa = (alts) => {
    if (st.etapa === 'responder') {
      return `<div class="bq-responder">
        <div class="chips" role="group" aria-label="Certeza">${CERTEZAS.map((c) => `<button class="chip ${st.certeza === c.id ? 'ativo' : ''}" data-certeza="${c.id}" aria-pressed="${st.certeza === c.id}">${esc(c.nome)}</button>`).join('')}</div>
        <button class="btn btn-principal" data-rq="responder" ${st.resposta ? '' : 'disabled'}>Responder</button></div>`;
    }
    if (st.etapa === 'conferir') {
      return `<div class="rq-conferir">
        <p><b>Sem gabarito guardado:</b> confira na fonte e diga como foi.</p>
        <label>Resposta certa / correção <textarea data-correcao rows="2">${esc(st.correcao)}</textarea></label>
        <div class="bq-acoes"><button class="btn" data-conferir="errei">${icone('fechar', 'ic-mini')} Errei</button><button class="btn btn-principal" data-conferir="acertei">${icone('check', 'ic-mini')} Acertei</button></div>
      </div>`;
    }
    // resultado
    const resultado = resultadoTentativa(st.correta, st.certeza);
    const evolucao = [...anteriores, { data: m.hoje, resultado, resposta: st.resposta, finalidade, nova: true }];
    return `
      <p class="bq-resultado bq-${resultado.toLowerCase()}">${resultado === 'Acertou' ? `${icone('checkCirculo', 'ic-mini')} Acertou` : resultado === 'Errou' ? `${icone('fechar', 'ic-mini')} Errou` : '? Acertou no chute (conta como erro no seu método)'}${captura.gabarito ? ` · gabarito ${esc(captura.gabarito)}` : ''}</p>
      ${st.correcao ? `<div class="bq-ia"><p><b>Correção</b></p><p>${formatar(st.correcao)}</p></div>` : ''}
      <p class="meta bq-guardado">${st.salvo ? `${icone('check', 'ic-mini')} Contada uma vez em Questões (${esc(finalidade === 'fixacao' ? 'fixação' : 'retomada')}).` : st.erro ? `<b class="alerta-texto">Não salvou: ${esc(st.erro)}</b> <button class="btn-mini" data-rq="salvar">Tentar de novo</button>` : 'Salvando…'}</p>
      ${resultado !== 'Acertou' ? `<div class="bq-motivos"><span class="meta">Por que errei?</span>${m.config.motivosQuestao.map((mt) => `<button class="chip ${st.motivos.includes(mt) ? 'ativo' : ''}" data-motivo="${esc(mt)}" aria-pressed="${st.motivos.includes(mt)}">${esc(mt)}</button>`).join('')}</div>` : ''}
      ${evolucao.length > 1 ? `<div class="rq-evolucao"><p><b>Evolução</b></p><ol>${evolucao.map((t) => `<li class="${t.nova ? 'nova' : ''}"><span class="res res-${String(t.resultado).toLowerCase()}">${esc(t.resultado)}</span> ${esc(formatoCurto(t.data))}${t.resposta ? ` · respondi ${esc(t.resposta)}` : ''}${t.finalidade ? ` · ${esc(t.finalidade === 'fixacao' ? 'fixação' : t.finalidade)}` : ''}${t.nova ? ' · agora' : ''}</li>`).join('')}</ol></div>` : ''}
      <div class="bq-acoes">
        <button class="btn" data-rq="duvida" title="Não conta no total">${icone('duvidas', 'ic-mini')} Gerar dúvida</button>
        <button class="btn" data-rq="cartao" title="Não conta no total">${icone('flashcard', 'ic-mini')} Criar cartão</button>
        ${aoTerminar ? '<button class="btn btn-principal" data-rq="terminar">Continuar</button>' : ''}
      </div>`;
  };

  const salvar = async () => {
    st.erro = '';
    try {
      await gravarUmaVez(st.id, () => adicionar('Questoes', {
        ...linhaTentativa({ id: st.id, hoje: m.hoje, captura, resposta: st.resposta, correta: st.correta, certeza: st.certeza, motivos: st.motivos, correcao: st.correcao, momento, finalidade, sessaoId }),
        tempo_s: String(Math.round((Date.now() - st.inicio) / 1000)),
      }, { silencioso: true }));
      st.salvo = true;
      m.questoes.push({ id: st.id, data: m.hoje, cadeiraId: captura.cadeiraId, assunto: captura.assunto, resultado: resultadoTentativa(st.correta, st.certeza), confianca: { sei: 5, acho: 3, chute: 1 }[st.certeza], motivos: st.motivos, capturaId: captura.id, finalidade, momento, resposta: st.resposta, correcao: st.correcao, fonte: '', obs: '', imagem: captura.imagem });
    } catch (e) {
      st.erro = e.message;
    }
    desenhar();
  };

  const ligar = () => {
    alvo.querySelectorAll('[data-alt]').forEach((b) => b.addEventListener('click', () => {
      st.resposta = b.dataset.alt;
      desenhar();
    }));
    alvo.querySelector('[data-livre]')?.addEventListener('input', (e) => {
      st.resposta = e.target.value.trim();
      const botao = alvo.querySelector('[data-rq="responder"]');
      if (botao) botao.disabled = !st.resposta;
    });
    alvo.querySelectorAll('[data-certeza]').forEach((b) => b.addEventListener('click', () => {
      st.certeza = b.dataset.certeza;
      desenhar();
    }));
    alvo.querySelector('[data-rq="responder"]')?.addEventListener('click', (e) => {
      e.currentTarget.disabled = true;
      const c = confere(st.resposta, captura.gabarito);
      if (c === null) {
        st.etapa = 'conferir';
        desenhar();
        return;
      }
      st.correta = c;
      st.etapa = 'resultado';
      desenhar();
      salvar();
    });
    alvo.querySelector('[data-correcao]')?.addEventListener('input', (e) => (st.correcao = e.target.value));
    alvo.querySelectorAll('[data-conferir]').forEach((b) => b.addEventListener('click', () => {
      st.correta = b.dataset.conferir === 'acertei';
      st.etapa = 'resultado';
      desenhar();
      salvar();
    }));
    alvo.querySelector('[data-rq="salvar"]')?.addEventListener('click', salvar);
    alvo.querySelectorAll('[data-motivo]').forEach((b) => b.addEventListener('click', async () => {
      const mt = b.dataset.motivo;
      st.motivos = st.motivos.includes(mt) ? st.motivos.filter((x) => x !== mt) : [...st.motivos, mt];
      desenhar();
      if (st.salvo) await atualizar('Questoes', st.id, { motivos: st.motivos.join('; ') }, { silencioso: true }).catch((e) => aviso(e.message));
    }));
    alvo.querySelector('[data-rq="duvida"]')?.addEventListener('click', async (e) => {
      e.currentTarget.disabled = true;
      try {
        await adicionar('Duvidas', {
          id: novoId('D'), criada: m.hoje, cadeira_id: captura.cadeiraId, assunto: captura.assunto,
          pergunta: `Questão ${[captura.prova, captura.numero ? `nº ${captura.numero}` : ''].filter(Boolean).join(' ')}: ${captura.enunciado ? captura.enunciado.slice(0, 220) : 'ver o print'}`,
          motivo: st.correta ? '' : 'Errei questão', tentativa: st.resposta ? `Respondi ${st.resposta}` : '', resposta: st.correcao || (captura.gabarito ? `Gabarito: ${captura.gabarito}` : ''),
          fonte: [captura.origem, captura.prova, captura.pagina ? `p. ${captura.pagina}` : ''].filter(Boolean).join(' · '), status: 'Aberta', imagem: captura.imagem, questao_id: st.id, fila: 'lacuna',
        }, { silencioso: true });
        aviso('Dúvida criada (não conta no total de questões).');
      } catch (falha) {
        e.currentTarget.disabled = false;
        aviso(falha.message);
      }
    });
    alvo.querySelector('[data-rq="cartao"]')?.addEventListener('click', async () => {
      const { novoCartao } = await import('../telas/formularios.js');
      novoCartao(m, { cadeiraId: captura.cadeiraId, assunto: captura.assunto, frente: captura.enunciado || 'Questão (ver o print)', verso: [captura.gabarito ? `Gabarito: ${captura.gabarito}` : '', st.correcao].filter(Boolean).join('\n\n'), fonte: [captura.origem, captura.prova].filter(Boolean).join(' · ') });
    });
    alvo.querySelector('[data-rq="terminar"]')?.addEventListener('click', () => {
      avisarMudanca();
      aoTerminar();
    });
  };

  desenhar();
}
