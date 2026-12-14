// Notas rápidas: anotações curtas sobre um assunto, uma cadeira ou um
// material (com página do slide ou minuto do vídeo). Ficam na aba Anotacoes,
// separadas da "observação" fixa, mais novas em cima, cada uma recolhível.

import { esc, formatar, semFormatacao } from '../util/texto.js';
import { icone } from './icones.js';
import { aviso } from './componentes.js';
import { adicionar, atualizar, novoId, avisarMudanca } from '../dados/dataSource.js';
import { mesmoAssunto } from '../regras/dominio.js';

const agora = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};
const quando = (iso) => {
  const [d, h] = String(iso).split('T');
  return d ? `${d.split('-').reverse().slice(0, 2).join('/')}${h ? ` ${h.slice(0, 5)}` : ''}` : '';
};

/**
 * Notas de um lugar. alvo = {cadeiraId, assunto?, refAba?, refId?}
 * Sem assunto e sem ref: notas da cadeira. Com refId: notas daquele material/aula.
 */
export function notasDe(m, { cadeiraId = '', assunto = '', refAba = '', refId = '' }) {
  return (m.anotacoes ?? []).filter((n) =>
    refId ? n.refAba === refAba && n.refId === refId
      : n.cadeiraId === cadeiraId && !n.refId && (assunto ? mesmoAssunto(n.assunto, assunto) : !n.assunto));
}

/** Uma nota: primeira linha à vista, resto recolhido. origem = de onde veio (ex.: título do material). */
export function linhaNota(n, { mostrarLocal = true, origem = '' } = {}) {
  const plano = semFormatacao(n.texto).replace(/\s+/g, ' ').trim();
  const curta = plano.length <= 90 && !n.texto.includes('\n');
  return `<li class="nota-rapida" data-nota-id="${esc(n.id)}">
    ${curta ? `<p class="nota-texto">${formatar(n.texto)}</p>`
      : `<details><summary class="nota-texto">${esc(plano.slice(0, 90))}…</summary><div class="nota-inteira">${formatar(n.texto)}</div></details>`}
    <span class="nota-pe"><small class="meta">${origem ? `${esc(origem)} · ` : ''}${mostrarLocal && n.local ? `<b>${esc(n.local)}</b> · ` : ''}${esc(quando(n.criada))}</small>
      <button class="btn-mini" data-editar-nota="${esc(n.id)}" title="Editar" aria-label="Editar nota">${icone('anotacao', 'ic-mini')}</button>
      <button class="btn-mini btn-mini-perigo" data-apagar-nota="${esc(n.id)}" title="Apagar" aria-label="Apagar nota">×</button></span>
  </li>`;
}

/**
 * Bloco com campo para escrever e a lista. local = {rotulo, dica}: pede
 * a página ou o minuto (notas de material e da aula).
 */
export function blocoNotas(m, alvo, { local = null, vazioTexto = 'Nenhuma nota ainda. Escreva acima: Enter salva.', dosMateriais = false } = {}) {
  const notas = notasDe(m, alvo);
  // Na página do assunto: também as notas feitas dentro dos materiais dele
  const ids = dosMateriais ? new Map(m.materiais.filter((x) => x.cadeiraId === alvo.cadeiraId && mesmoAssunto(x.assunto, alvo.assunto)).map((x) => [x.id, x.titulo])) : new Map();
  const deMateriais = (m.anotacoes ?? []).filter((n) => n.refAba === 'Materiais' && ids.has(n.refId));
  return `<div class="notas-rapidas" data-notas='${esc(JSON.stringify(alvo))}'>
    <form class="nota-nova" data-nota-nova>
      ${local ? `<input name="local" class="nota-local" placeholder="${esc(local.rotulo)}" title="${esc(local.dica ?? '')}" aria-label="${esc(local.rotulo)}">` : ''}
      <textarea name="texto" rows="1" placeholder="Nota rápida… (Enter salva)" title="Enter salva · Shift+Enter quebra a linha" aria-label="Nova nota"></textarea>
      <button class="btn-mini" type="submit">Salvar</button>
    </form>
    <ul class="lista-notas">${notas.map((n) => linhaNota(n, { mostrarLocal: Boolean(local) })).join('') || `<li class="meta nota-vazia">${esc(vazioTexto)}</li>`}</ul>
    ${deMateriais.length ? `<details class="notas-materiais"><summary class="meta">Notas feitas nos materiais (${deMateriais.length})</summary>
      <ul class="lista-notas">${deMateriais.map((n) => linhaNota(n, { origem: ids.get(n.refId) })).join('')}</ul></details>` : ''}
  </div>`;
}

/** Liga todos os blocos de notas dentro de el. */
export function ligarNotas(el, m) {
  el.querySelectorAll('[data-notas]').forEach((bloco) => {
    const alvo = JSON.parse(bloco.dataset.notas);
    const form = bloco.querySelector('[data-nota-nova]');
    const salvar = async () => {
      const texto = form.texto.value.trim();
      if (!texto) return;
      form.texto.disabled = true;
      try {
        const linha = {
          id: novoId('NT'), criada: agora(), atualizada: agora(), cadeira_id: alvo.cadeiraId ?? '', assunto: alvo.assunto ?? '',
          texto, ref_aba: alvo.refAba ?? '', ref_id: alvo.refId ?? '', local: form.local?.value.trim() ?? '', status: '',
        };
        await adicionar('Anotacoes', linha);
        // Já aparece aqui (inclusive no visualizador, que não é redesenhado)
        const n = { id: linha.id, criada: linha.criada, atualizada: linha.atualizada, cadeiraId: linha.cadeira_id, assunto: linha.assunto, texto, refAba: linha.ref_aba, refId: linha.ref_id, local: linha.local, status: '' };
        (m.anotacoes ??= []).unshift(n);
        const lista = bloco.querySelector('.lista-notas');
        lista.querySelector('.nota-vazia')?.remove();
        if (!lista.querySelector(`[data-nota-id="${CSS.escape(n.id)}"]`)) {
          lista.insertAdjacentHTML('afterbegin', linhaNota(n, { mostrarLocal: Boolean(form.local) }));
          ligarLinha(lista.firstElementChild, m);
        }
        form.texto.value = '';
        form.texto.disabled = false;
        form.texto.style.height = '';
        form.texto.focus();
        aviso('Nota salva.');
      } catch (e) {
        form.texto.disabled = false;
        aviso(e.message);
      }
    };
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      salvar();
    });
    form.texto.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey && !e.isComposing) {
        e.preventDefault();
        salvar();
      }
    });
    form.texto.addEventListener('input', () => {
      form.texto.style.height = 'auto';
      form.texto.style.height = `${Math.min(form.texto.scrollHeight, 220)}px`;
    });
  });
  el.querySelectorAll('.nota-rapida').forEach((li) => ligarLinha(li, m));
}

function ligarLinha(li, m) {
  const achar = (id) => (m.anotacoes ?? []).find((n) => n.id === id);
  li.querySelector('[data-apagar-nota]')?.addEventListener('click', async (e) => {
    if (!confirm('Apagar esta nota?')) return;
    try {
      await atualizar('Anotacoes', e.currentTarget.dataset.apagarNota, { status: 'Excluída', atualizada: agora() }, { silencioso: true });
      m.anotacoes = (m.anotacoes ?? []).filter((n) => n.id !== li.dataset.notaId);
      li.remove();
      avisarMudanca();
    } catch (erro) {
      aviso(erro.message);
    }
  });
  li.querySelector('[data-editar-nota]')?.addEventListener('click', () => {
    const n = achar(li.dataset.notaId);
    const mostrarLocal = Boolean(n.local);
    li.innerHTML = `<form class="nota-nova nota-editando"><textarea name="texto" rows="3" aria-label="Editar nota">${esc(n.texto)}</textarea>
      <span class="nota-pe"><button class="btn-mini" type="button" data-cancelar>Cancelar</button><button class="btn-mini" type="submit">Salvar</button></span></form>`;
    const f = li.querySelector('form');
    f.texto.focus();
    const trocar = () => {
      li.insertAdjacentHTML('afterend', linhaNota(n, { mostrarLocal }));
      const nova = li.nextElementSibling;
      li.remove();
      ligarLinha(nova, m);
    };
    f.querySelector('[data-cancelar]').addEventListener('click', trocar);
    f.addEventListener('submit', async (e) => {
      e.preventDefault();
      const texto = f.texto.value.trim();
      if (!texto) return;
      try {
        await atualizar('Anotacoes', n.id, { texto, atualizada: agora() }, { silencioso: true });
        n.texto = texto;
        trocar();
        avisarMudanca();
      } catch (erro) {
        aviso(erro.message);
      }
    });
  });
}
