// Visualizador lateral: assiste a gravações e vídeos do YouTube e lê PDFs e
// documentos do Drive sem sair do Código M. Fica à direita (no celular, na
// parte de baixo) e a página continua usável ao lado — dá para anotar dúvidas
// enquanto assiste. Continua aberto ao trocar de tela; fecha no X.
// Com o painel "Dúvidas da aula" aberto, divide o espaço com ele: ao lado
// (padrão) ou embaixo. Largura, altura do vídeo e divisão são arrastáveis.

import { esc } from '../util/texto.js';
import { icone } from './icones.js';
import { aviso } from './componentes.js';
import { calcularMesa, limitarLargura, VAO } from '../regras/mesa.js';

/**
 * @param {object} o
 * @param {string} o.titulo
 * @param {{tipo: 'youtube'|'drive', url: string}} o.forma  (de drive.formaDeVer)
 * @param {string} [o.link]           abrir em outra aba
 * @param {string} [o.contexto]       ex.: "Anatomia 1M · Coração"
 * @param {{cadeiraId: string, assunto: string}} [o.onde]  cadeira e assunto do material (as dúvidas já nascem ligadas)
 * @param {() => Promise<void>} [o.aoBaixar]
 * @param {() => void} [o.aoNovaDuvida]
 * @param {() => Promise<boolean>} [o.aoExcluir]  true = excluído (fecha o painel)
 * @param {{html: string, ligar: (painel: HTMLElement) => void}} [o.notas]  notas do material, abaixo dos botões
 */
export function abrirVisualizador({ titulo, forma, link = '', contexto = '', onde = null, aoBaixar, aoNovaDuvida, aoModoAula, aoExcluir, notas = null }) {
  fecharVisualizador();
  materialAberto = onde;
  const painel = document.createElement('aside');
  painel.className = `visualizador vis-${forma.tipo}`;
  painel.setAttribute('aria-label', `Visualizando: ${titulo}`);
  painel.innerHTML = `
    <div class="vis-puxador" data-vis-puxador title="Arraste para mudar a largura · dois cliques: tamanho padrão" role="separator" aria-orientation="vertical" aria-label="Largura do painel" tabindex="0"></div>
    <div class="vis-divisa" data-vis-divisa title="Arraste para dividir o espaço entre o vídeo e as dúvidas · dois cliques: divisão padrão" role="separator" aria-orientation="vertical" aria-label="Divisão entre o vídeo e as dúvidas" tabindex="0"></div>
    <header class="vis-topo">
      <div class="vis-titulo"><strong title="${esc(titulo)}">${esc(titulo)}</strong>${contexto ? `<small class="meta">${esc(contexto)}</small>` : ''}</div>
      <button class="btn-icone" data-vis-foco title="Foco: esconde o menu e dá mais espaço" aria-label="Modo foco">${icone('foco', 'ic-mini')}</button>
      <button class="btn-icone" data-vis-largura title="Painel mais largo / mais estreito" aria-label="Mudar largura do painel">${icone('seta', 'ic-mini')}</button>
      <button class="btn-icone" data-vis-fechar title="Fechar" aria-label="Fechar visualizador">${icone('fechar')}</button>
    </header>
    <div class="vis-quadro">
      <iframe src="${esc(forma.url)}" title="${esc(titulo)}" allow="autoplay; encrypted-media; picture-in-picture; fullscreen" allowfullscreen referrerpolicy="strict-origin-when-cross-origin"></iframe>
    </div>
    <div class="vis-altura" data-vis-altura title="Arraste para mudar a altura · dois cliques: altura automática" role="separator" aria-orientation="horizontal" aria-label="Altura do vídeo" tabindex="0"></div>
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
    const antes = larguraAtual();
    definirLargura(window.innerWidth * 0.62);
    if (Math.abs(larguraAtual() - antes) < 10) definirLargura(window.innerWidth * 0.42); // já estava larga
  });
  painel.querySelector('[data-vis-foco]').addEventListener('click', alternarFoco);
  ligarPuxadores(painel);
  observador?.disconnect();
  observador = new ResizeObserver(() => raiz().setProperty('--vis-fim', `${Math.round(painel.getBoundingClientRect().bottom)}px`));
  observador.observe(painel);
  window.addEventListener('resize', arrumarMesa); // repetir não duplica
  arrumarMesa();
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
  observador?.disconnect();
  materialAberto = null;
  arrumarMesa();
}

/** Cadeira e assunto do material aberto (ou null). */
export const ondeEstaOMaterial = () => materialAberto;

// ── Mesa: página, vídeo e dúvidas (tamanhos lembrados neste navegador) ──

const CHAVE = { largura: 'codigom.visLargura', altura: 'codigom.visAltura', duvidas: 'codigom.maLargura', layout: 'codigom.maLayout' };
let materialAberto = null;
let observador = null;
let cheia = false; // página escondida: só vídeo e dúvidas
const raiz = () => document.documentElement.style;

function ler(chave) {
  try {
    return localStorage.getItem(chave) ?? '';
  } catch {
    return ''; // sem armazenamento
  }
}

function guardar(chave, valor) {
  try {
    if (valor) localStorage.setItem(chave, String(valor));
    else localStorage.removeItem(chave);
  } catch {
    /* sem armazenamento */
  }
}

const lerLargura = () => limitarLargura(Number(ler(CHAVE.largura)) || Math.min(560, window.innerWidth * 0.42), window.innerWidth);

/** Vídeo e documento guardam alturas próprias (um PDF costuma pedir mais). */
const chaveAltura = () => `${CHAVE.altura}.${document.querySelector('.visualizador.vis-youtube') ? 'youtube' : 'drive'}`;

/** Aplica os tamanhos escolhidos ao que estiver aberto. Chamar ao abrir, fechar ou recolher um painel. */
export function arrumarMesa() {
  const corpo = document.body;
  const duvidas = document.querySelector('.modo-aula');
  const juntos = Boolean(duvidas && document.querySelector('.visualizador'));
  if (!juntos) cheia = false;
  const mesa = calcularMesa({
    janela: window.innerWidth,
    menu: Math.max(0, document.querySelector('.lateral')?.getBoundingClientRect().right ?? 0),
    largura: lerLargura(),
    duvidas: Number(ler(CHAVE.duvidas)) || 0,
    preferencia: ler(CHAVE.layout) || 'lado',
    cheia,
    comDuvidas: juntos && !duvidas.classList.contains('recolhido'),
  });
  corpo.classList.toggle('mesa-lado', mesa.layout === 'lado');
  corpo.classList.toggle('mesa-embaixo', juntos && mesa.layout !== 'lado');
  corpo.classList.toggle('mesa-cheia', cheia);
  raiz().setProperty('--vis-w', `${mesa.largura}px`);
  if (!cheia) raiz().setProperty('--pag-dir', `${mesa.largura + VAO}px`); // escondida, a página não se rearruma
  raiz().setProperty('--ma-w', `${mesa.duvidas}px`);
  const altura = Number(ler(chaveAltura()));
  document.querySelector('.visualizador')?.classList.toggle('altura-escolhida', altura > 0);
  if (altura > 0) raiz().setProperty('--vis-h', `${altura}px`);
  document.querySelectorAll('.modo-aula [data-mesa]').forEach((b) => {
    const ligado = b.dataset.mesa === 'cheia' ? cheia : b.dataset.mesa === mesa.layout;
    b.classList.toggle('ativo', ligado);
    b.setAttribute('aria-pressed', String(ligado));
  });
}

/** Botões do painel de dúvidas: 'lado', 'embaixo' ou 'cheia' (liga/desliga). */
export function escolherMesa(opcao) {
  if (opcao === 'cheia') cheia = !cheia;
  else guardar(CHAVE.layout, opcao);
  arrumarMesa();
  // Janela pequena: ao lado só cabe escondendo a página
  if (opcao === 'lado' && !document.body.classList.contains('mesa-lado')) {
    cheia = true;
    arrumarMesa();
  }
}

/** Foi para outra tela pelo menu: a página volta a aparecer. */
export function mostrarPagina() {
  if (!cheia) return;
  cheia = false;
  arrumarMesa();
}

const medida = (nome) => parseInt(raiz().getPropertyValue(nome), 10) || 0;
const larguraAtual = () => medida('--vis-w');

/** Largura do conjunto na tela; o que fica guardado é a parte do vídeo. */
function definirLargura(px) {
  const duvidas = document.body.classList.contains('mesa-lado') ? medida('--ma-w') + VAO : 0;
  cheia = false;
  guardar(CHAVE.largura, limitarLargura(px - duvidas, window.innerWidth));
  arrumarMesa();
}

function ligarPuxadores(painel) {
  const quadro = painel.querySelector('.vis-quadro');
  puxador(painel.querySelector('[data-vis-puxador]'), {
    aoPonto: (x) => definirLargura(window.innerWidth - x - VAO),
    aoPasso: (dx) => definirLargura(larguraAtual() - dx),
    aoPadrao: () => definirLargura(window.innerWidth * 0.42),
  });
  const dividir = (px) => {
    const total = larguraAtual();
    guardar(CHAVE.duvidas, Math.round(Math.min(Math.max(px, 280), total - VAO - 320)));
    if (!cheia) guardar(CHAVE.largura, total - VAO - Number(ler(CHAVE.duvidas))); // o que um perde o outro ganha
    arrumarMesa();
  };
  puxador(painel.querySelector('[data-vis-divisa]'), {
    aoPonto: (x) => dividir(window.innerWidth - x - VAO * 1.5),
    aoPasso: (dx) => dividir(medida('--ma-w') - dx),
    aoPadrao: () => { guardar(CHAVE.duvidas, ''); arrumarMesa(); },
  });
  const definirAltura = (px) => {
    guardar(chaveAltura(), Math.round(Math.min(Math.max(px, 160), window.innerHeight)));
    arrumarMesa();
    guardar(chaveAltura(), Math.round(quadro.getBoundingClientRect().height)); // o que coube de fato
  };
  puxador(painel.querySelector('[data-vis-altura]'), {
    aoPonto: (_x, y) => definirAltura(y - quadro.getBoundingClientRect().top - 6),
    aoPasso: (_dx, dy) => definirAltura(quadro.getBoundingClientRect().height + dy),
    aoPadrao: () => { guardar(chaveAltura(), ''); arrumarMesa(); },
  });
}

/** Alça arrastável (mouse, toque ou caneta); também responde às setas do teclado. */
function puxador(alca, { aoPonto, aoPasso, aoPadrao }) {
  const vertical = alca.getAttribute('aria-orientation') === 'horizontal';
  const classes = ['vis-arrastando', ...(vertical ? ['vis-arrastando-altura'] : [])];
  alca.addEventListener('pointerdown', (e) => {
    e.preventDefault();
    alca.setPointerCapture(e.pointerId);
    let mexeu = false;
    const mover = (ev) => {
      if (!mexeu && Math.hypot(ev.clientX - e.clientX, ev.clientY - e.clientY) < 3) return; // clique, não arraste
      mexeu = true;
      document.body.classList.add(...classes);
      aoPonto(ev.clientX, ev.clientY);
    };
    const soltar = () => {
      alca.removeEventListener('pointermove', mover);
      alca.removeEventListener('pointerup', soltar);
      alca.removeEventListener('pointercancel', soltar);
      document.body.classList.remove(...classes);
    };
    alca.addEventListener('pointermove', mover);
    alca.addEventListener('pointerup', soltar);
    alca.addEventListener('pointercancel', soltar);
  });
  alca.addEventListener('dblclick', aoPadrao);
  alca.addEventListener('keydown', (e) => {
    const passo = { ArrowLeft: [-24, 0], ArrowRight: [24, 0], ArrowUp: [0, -24], ArrowDown: [0, 24] }[e.key];
    if (!passo || Boolean(passo[1]) !== vertical) return;
    e.preventDefault();
    aoPasso(...passo);
  });
}

/**
 * Modo foco: esconde o menu lateral, o botão de ideias e os enfeites da página,
 * deixando o estudo e o material aberto com a tela toda. Devolve se ficou ligado.
 */
export function alternarFoco() {
  const ligado = document.body.classList.toggle('modo-foco');
  document.querySelector('.visualizador [data-vis-foco]')?.classList.toggle('ativo', ligado);
  document.querySelector('[data-foco]')?.classList.toggle('ativo', ligado);
  arrumarMesa();
  return ligado;
}
