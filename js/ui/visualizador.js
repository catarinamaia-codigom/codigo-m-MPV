// Visualizador lateral: assiste a gravações e vídeos do YouTube e lê PDFs e
// documentos do Drive sem sair do Código M. Fica à direita (no celular, na
// parte de baixo) e a página continua usável ao lado — dá para anotar dúvidas
// enquanto assiste. Continua aberto ao trocar de tela; fecha no X.

import { esc } from '../util/texto.js';
import { icone } from './icones.js';
import { aviso } from './componentes.js';

/**
 * @param {object} o
 * @param {string} o.titulo
 * @param {{tipo: 'youtube'|'drive', url: string}} o.forma  (de drive.formaDeVer)
 * @param {string} [o.link]           abrir em outra aba
 * @param {string} [o.contexto]       ex.: "Anatomia 1M · Coração"
 * @param {() => Promise<void>} [o.aoBaixar]
 * @param {() => void} [o.aoNovaDuvida]
 * @param {() => Promise<boolean>} [o.aoExcluir]  true = excluído (fecha o painel)
 * @param {{html: string, ligar: (painel: HTMLElement) => void}} [o.notas]  notas do material, abaixo dos botões
 */
export function abrirVisualizador({ titulo, forma, link = '', contexto = '', aoBaixar, aoNovaDuvida, aoModoAula, aoExcluir, notas = null }) {
  fecharVisualizador();
  const painel = document.createElement('aside');
  painel.className = `visualizador vis-${forma.tipo}`;
  painel.setAttribute('aria-label', `Visualizando: ${titulo}`);
  painel.innerHTML = `
    <div class="vis-puxador" data-vis-puxador title="Arraste para aumentar ou diminuir" aria-hidden="true"></div>
    <header class="vis-topo">
      <div class="vis-titulo"><strong title="${esc(titulo)}">${esc(titulo)}</strong>${contexto ? `<small class="meta">${esc(contexto)}</small>` : ''}</div>
      <button class="btn-icone" data-vis-foco title="Foco: esconde o menu e dá mais espaço" aria-label="Modo foco">${icone('foco', 'ic-mini')}</button>
      <button class="btn-icone" data-vis-largura title="Painel mais largo / mais estreito" aria-label="Mudar largura do painel">${icone('seta', 'ic-mini')}</button>
      <button class="btn-icone" data-vis-fechar title="Fechar" aria-label="Fechar visualizador">${icone('fechar')}</button>
    </header>
    <div class="vis-quadro">
      <iframe src="${esc(forma.url)}" title="${esc(titulo)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
    </div>
    <div class="vis-acoes">
      ${aoNovaDuvida ? `<button class="btn" data-vis-duvida>${icone('duvidas', 'ic-mini')} + Dúvida</button>` : ''}
      ${aoModoAula ? `<button class="btn" data-vis-modo-aula title="Painel para anotar várias dúvidas seguidas enquanto assiste">${icone('questoes', 'ic-mini')} Várias dúvidas</button>` : ''}
      ${aoBaixar ? `<button class="btn" data-vis-baixar>${icone('baixar', 'ic-mini')} Baixar</button>` : ''}
      ${link ? `<a class="btn" href="${esc(link)}" target="_blank" rel="noopener">${icone('externo', 'ic-mini')} Abrir em outra aba</a>` : ''}
      ${aoExcluir ? `<button class="btn btn-perigo" data-vis-excluir>${icone('lixeira', 'ic-mini')} Excluir</button>` : ''}
    </div>
    ${notas ? `<details class="vis-notas" open><summary>${icone('anotacao', 'ic-mini')} Minhas notas deste material</summary>${notas.html}</details>` : ''}
    ${forma.tipo === 'drive' ? '<p class="vis-nota meta">Se o arquivo não aparecer, confira se o navegador está com a mesma conta Google do Código M.</p>' : ''}`;
  document.body.appendChild(painel);
  document.body.classList.add('com-visualizador');

  notas?.ligar(painel);
  painel.querySelector('[data-vis-fechar]').addEventListener('click', fecharVisualizador);
  painel.querySelector('[data-vis-largura]').addEventListener('click', () => {
    const larga = Math.round(window.innerWidth * 0.62);
    definirLargura(lerLargura() >= larga - 10 ? Math.round(window.innerWidth * 0.42) : larga);
  });
  painel.querySelector('[data-vis-foco]').addEventListener('click', alternarFoco);
  ligarPuxador(painel);
  definirLargura(lerLargura());
  painel.querySelector('[data-vis-duvida]')?.addEventListener('click', aoNovaDuvida);
  painel.querySelector('[data-vis-modo-aula]')?.addEventListener('click', aoModoAula);
  painel.querySelector('[data-vis-baixar]')?.addEventListener('click', async (e) => {
    const b = e.currentTarget;
    b.disabled = true;
    try {
      await aoBaixar();
    } catch (erro) {
      aviso(erro.message);
    } finally {
      b.disabled = false;
    }
  });
  painel.querySelector('[data-vis-excluir]')?.addEventListener('click', async () => {
    if (await aoExcluir()) fecharVisualizador();
  });
}

export function fecharVisualizador() {
  document.querySelector('.visualizador')?.remove();
  document.body.classList.remove('com-visualizador');
}

// ── Largura arrastável (lembrada neste navegador) ──────────────────────

const CHAVE_LARGURA = 'codigom.visLargura';
const limites = (px) => Math.round(Math.min(Math.max(px, 320), window.innerWidth - 300));

function lerLargura() {
  try {
    const px = Number(localStorage.getItem(CHAVE_LARGURA));
    if (px) return limites(px);
  } catch {
    /* sem armazenamento */
  }
  return limites(Math.min(560, window.innerWidth * 0.42));
}

function definirLargura(px, { guardar = true } = {}) {
  const v = limites(px);
  document.documentElement.style.setProperty('--vis-w', `${v}px`);
  if (guardar) {
    try {
      localStorage.setItem(CHAVE_LARGURA, String(v));
    } catch {
      /* sem armazenamento */
    }
  }
}

function ligarPuxador(painel) {
  const puxador = painel.querySelector('[data-vis-puxador]');
  puxador.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    puxador.setPointerCapture(e.pointerId);
    document.body.classList.add('vis-arrastando');
    const mover = (ev) => definirLargura(window.innerWidth - ev.clientX - 12, { guardar: false });
    const soltar = (ev) => {
      puxador.removeEventListener('pointermove', mover);
      puxador.removeEventListener('pointerup', soltar);
      puxador.removeEventListener('pointercancel', soltar);
      document.body.classList.remove('vis-arrastando');
      definirLargura(window.innerWidth - ev.clientX - 12);
    };
    puxador.addEventListener('pointermove', mover);
    puxador.addEventListener('pointerup', soltar);
    puxador.addEventListener('pointercancel', soltar);
  });
  puxador.addEventListener('dblclick', () => definirLargura(window.innerWidth * 0.42));
}

/**
 * Modo foco: esconde o menu lateral, o botão de ideias e os enfeites da página,
 * deixando o estudo e o material aberto com a tela toda. Devolve se ficou ligado.
 */
export function alternarFoco() {
  const ligado = document.body.classList.toggle('modo-foco');
  document.querySelector('.visualizador [data-vis-foco]')?.classList.toggle('ativo', ligado);
  document.querySelector('[data-foco]')?.classList.toggle('ativo', ligado);
  return ligado;
}
