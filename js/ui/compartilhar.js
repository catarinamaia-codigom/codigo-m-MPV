// Botão discreto "compartilhado / só eu" de cada material (só a Catarina vê).
// Um toque muda na hora, sem recarregar a tela; a planilha grava em seguida.

import { esc } from '../util/texto.js';
import { icone } from './icones.js';
import { aviso } from './componentes.js';
import { atualizar, emSimulacao } from '../dados/dataSource.js';
import { papelAtual } from '../dados/arquivos.js';
import { darAcesso, removerAcesso } from '../dados/drive.js';
import { alunasDoArquivo } from '../regras/compartilhar.js';

const miolo = (privado) => icone(privado ? 'cadeado' : 'pessoas', 'ic-mini');
const dica = (privado) => (privado ? 'Só você vê. Toque para compartilhar' : 'Compartilhado. Toque para deixar só para você');

export function botaoCompartilhar(m, x) {
  if (x.virtual || papelAtual(m).papel !== 'dona') return '';
  return `<button type="button" class="btn-mini btn-compartilhar" data-compartilhar="${esc(x.id)}" aria-pressed="${x.privado}" title="${dica(x.privado)}" aria-label="Só eu vejo ${esc(x.titulo || x.tipo)}">${miolo(x.privado)}</button>`;
}

/**
 * Arquivo do Drive: tira (ou devolve) na hora o acesso das alunas a ele.
 * Links de fora (Goodnotes, sites) não têm o que mudar aqui.
 */
export async function acertarAcessoDrive(m, x) {
  if (!x.driveId || emSimulacao()) return;
  for (const c of alunasDoArquivo(m, x)) await (x.privado ? removerAcesso : darAcesso)(x.driveId, c.email);
}

export function ligarCompartilhar(el, m) {
  el.querySelectorAll('[data-compartilhar]').forEach((b) => b.addEventListener('click', async () => {
    const x = m.materiais.find((y) => y.id === b.dataset.compartilhar);
    if (!x || x.mudandoAcesso) return;
    // O mesmo material pode estar em dois lugares da tela (atalho do Goodnotes e lista)
    const pintar = () => document.querySelectorAll(`[data-compartilhar="${CSS.escape(x.id)}"]`).forEach((y) => {
      y.innerHTML = miolo(x.privado);
      y.title = dica(x.privado);
      y.setAttribute('aria-pressed', String(x.privado));
    });
    x.mudandoAcesso = true;
    x.privado = !x.privado;
    pintar();
    try {
      await atualizar('Materiais', x.id, { compartilhar: x.privado ? 'nao' : '' }, { silencioso: true });
    } catch (e) {
      x.privado = !x.privado;
      pintar();
      x.mudandoAcesso = false;
      return aviso(e.message);
    }
    try {
      await acertarAcessoDrive(m, x);
      aviso(x.privado ? 'Agora só você vê este material.' : 'Material compartilhado de novo.');
    } catch (e) {
      aviso(`Salvo no Código M, mas o acesso ao arquivo no Drive não mudou: ${e.message}`);
    } finally {
      x.mudandoAcesso = false;
    }
  }));
}
