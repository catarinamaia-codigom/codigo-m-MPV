// Visão da Catarina sobre as alunas convidadas (MVP): dúvidas, cartões e
// agenda de cada aluna aparecem à parte, com a sigla dela, e podem ser
// mostrados, recolhidos (só o título e o número) ou ocultados.
// A escolha fica lembrada neste navegador (é só preferência de tela).

import { esc } from '../util/texto.js';

const MODOS = ['mostrar', 'recolher', 'ocultar'];
const chave = (sigla, area) => `codigom.convidada.${sigla}.${area}`;

/** Modo atual de uma aluna numa área ('duvidas', 'cartoes'). Começa recolhido. */
export function modoConvidada(sigla, area, armazenamento = globalThis.localStorage) {
  try {
    const v = armazenamento?.getItem(chave(sigla, area));
    if (MODOS.includes(v)) return v;
  } catch {
    /* sem armazenamento */
  }
  return 'recolher';
}

export function definirModoConvidada(sigla, area, modo, armazenamento = globalThis.localStorage) {
  if (!MODOS.includes(modo)) return;
  try {
    armazenamento?.setItem(chave(sigla, area), modo);
  } catch {
    /* vale só agora */
  }
}

const primeiro = (nome) => String(nome || '').split(/[\s@]/)[0];

/**
 * Bloco de uma aluna numa tela.
 * @param {object} o
 * @param {{sigla: string, nome: string}} o.aluna
 * @param {string} o.area      'duvidas' | 'cartoes'
 * @param {string} o.titulo    ex.: 'Dúvidas'
 * @param {number|string} o.contagem
 * @param {string} o.corpo     HTML da lista (só leitura)
 */
export function blocoConvidada({ aluna, area, titulo, contagem, corpo }) {
  const modo = modoConvidada(aluna.sigla, area);
  const nome = `${esc(titulo)} da ${esc(primeiro(aluna.nome))}`;
  const sigla = `<span class="tag tag-convidada" title="Aluna convidada: ${esc(aluna.nome)}">${esc(aluna.sigla)}</span>`;
  const botao = (m, rotulo) =>
    `<button type="button" data-modo-convidada="${m}" data-sigla="${esc(aluna.sigla)}" data-area="${esc(area)}" aria-pressed="${modo === m}">${rotulo}</button>`;
  if (modo === 'ocultar') {
    return `<p class="convidada-oculta">${sigla} ${nome} (${esc(String(contagem))}) · fora da tela · ${botao('recolher', 'mostrar de novo')}</p>`;
  }
  return `
    <section class="cartao convidada ${modo === 'recolher' ? 'convidada-recolhida' : ''}" data-convidada="${esc(aluna.sigla)}">
      <header class="cartao-topo">
        <h2>${sigla}<span>${nome}</span><b class="contador-convidada">${esc(String(contagem))}</b></h2>
        <div class="alternador alternador-convidada" role="group" aria-label="${nome}: mostrar, recolher ou ocultar">
          ${botao('mostrar', 'Mostrar')}${botao('recolher', 'Recolher')}${botao('ocultar', 'Ocultar')}
        </div>
      </header>
      ${modo === 'mostrar' ? `<div class="cartao-corpo">${corpo}<p class="meta convidada-nota">Só leitura: os registros são dela e ficam na planilha dela, no seu Drive.</p></div>` : ''}
    </section>`;
}

/** Liga os botões Mostrar / Recolher / Ocultar. */
export function ligarConvidadas(el, redesenhar) {
  el.querySelectorAll('[data-modo-convidada]').forEach((b) =>
    b.addEventListener('click', () => {
      definirModoConvidada(b.dataset.sigla, b.dataset.area, b.dataset.modoConvidada);
      redesenhar();
    })
  );
}
