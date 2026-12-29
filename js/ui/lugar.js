// O "lugar" em que a estudante estava numa tela: altura da página e o que
// estava aberto. Usado pelo botão Voltar e ao redesenhar depois de salvar.

const chaveDe = (d) => d.dataset.chave || (d.querySelector(':scope > summary')?.textContent ?? '').replace(/\s+/g, ' ').trim();

/** Guarda o que está aberto (os <details>) dentro de "el". */
export const oQueEstaAberto = (el) => [...el.querySelectorAll('details[open]')].map(chaveDe).filter(Boolean);

/** Abre de novo o que estava aberto. */
export function reabrir(el, chaves = []) {
  if (!chaves.length) return;
  const quais = new Set(chaves);
  el.querySelectorAll('details:not([open])').forEach((d) => { if (quais.has(chaveDe(d))) d.open = true; });
}

/**
 * Volta à altura guardada. Telas que carregam aos poucos crescem depois, então
 * tenta por até 1,5 s e desiste se a pessoa rolar ou tocar na tela.
 */
export function voltarParaAltura(el, { y = 0, abertos = [] } = {}) {
  let parar = false;
  const desistir = () => (parar = true);
  const eventos = ['wheel', 'touchstart', 'pointerdown', 'keydown', 'hashchange'];
  eventos.forEach((e) => window.addEventListener(e, desistir, { once: true, passive: true }));
  const inicio = performance.now();
  const tentar = () => {
    if (parar) return;
    reabrir(el, abertos);
    window.scrollTo(0, y);
    if (performance.now() - inicio < 1500 && Math.abs(window.scrollY - y) > 2) setTimeout(tentar, 80);
    else eventos.forEach((e) => window.removeEventListener(e, desistir));
  };
  tentar();
}
