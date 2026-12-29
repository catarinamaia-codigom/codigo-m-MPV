// Mesa de estudo: como dividir a tela entre a página, o vídeo (ou arquivo) e o
// painel "Dúvidas da aula". Só contas, sem tela: quem aplica é ui/visualizador.js.

export const VAO = 12; // espaço entre os painéis e a borda
const PAGINA_MIN = 300; // o que sobra para a página ao lado
const VIDEO_MIN = 320;
const DUVIDAS_MIN = 280;
const LADO_MIN = 720; // abaixo disso, vídeo e dúvidas lado a lado ficam espremidos

const entre = (v, min, max) => Math.round(Math.max(min, Math.min(v, max)));

/** Largura do painel (vídeo + dúvidas) dentro do que cabe na janela. */
export const limitarLargura = (px, janela) => entre(px, VIDEO_MIN, janela - PAGINA_MIN);

/**
 * @param {object} o
 * @param {number} o.janela        largura da janela
 * @param {number} [o.menu]        onde termina o menu lateral
 * @param {number} o.largura       largura escolhida para o vídeo (as dúvidas ao lado somam a dela)
 * @param {number} [o.duvidas]     largura escolhida para as dúvidas (0 = automática)
 * @param {'lado'|'embaixo'} [o.preferencia]
 * @param {boolean} [o.cheia]      esconder a página e usar a tela toda
 * @param {boolean} [o.comDuvidas] painel de dúvidas aberto (e não recolhido)
 * @returns {{layout: ''|'lado'|'embaixo', largura: number, duvidas: number}}
 */
export function calcularMesa({ janela, menu = 0, largura, duvidas = 0, preferencia = 'lado', cheia = false, comDuvidas = false }) {
  const maximo = janela - menu - 2 * VAO;
  let total = cheia ? Math.round(maximo) : limitarLargura(largura, janela);
  if (!comDuvidas) return { layout: '', largura: total, duvidas: 0 };
  const cabeAoLado = cheia || maximo - PAGINA_MIN >= LADO_MIN;
  if (preferencia !== 'lado' || !cabeAoLado) return { layout: 'embaixo', largura: total, duvidas: total };
  const querem = duvidas || entre(janela * 0.22, 300, 400);
  // O vídeo mantém o tamanho e a página cede o espaço das dúvidas, até o mínimo dela
  if (!cheia) total = Math.round(Math.min(total + VAO + Math.max(querem, DUVIDAS_MIN), maximo - PAGINA_MIN));
  return { layout: 'lado', largura: total, duvidas: entre(querem, DUVIDAS_MIN, total - VAO - VIDEO_MIN) };
}
