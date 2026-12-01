// Tocar a gravação da aula no minuto de uma dúvida. O arquivo vem do Drive
// (só a parte necessária é baixada pelo navegador) e o player pula para o
// ponto. Se o navegador não deixar pular, o minuto fica escrito ao lado.

import { esc } from '../util/texto.js';
import { abrirModal } from './componentes.js';
import { urlArquivo, linkDrive } from '../dados/drive.js';
import { minutoAudio } from '../regras/cadencia.js';

/** Gravação ligada a uma aula/sessão (a mais recente). */
export function gravacaoDe(m, { aulaId = '', sessaoId = '', audioMaterialId = '' } = {}) {
  const grav = (x) => /grava|áudio|audio/i.test(x.tipo);
  return m.materiais.find((x) => x.id === audioMaterialId)
    ?? m.materiais.find((x) => grav(x) && ((sessaoId && x.sessaoId === sessaoId) || (aulaId && x.aulaIds.includes(aulaId))))
    ?? null;
}

/** Abre o player no minuto (ms). */
export async function tocarNoMinuto(material, ms, { titulo = '' } = {}) {
  const minuto = minutoAudio(ms);
  abrirModal(`Gravação · ${minuto}`, `
    <div class="audio-minuto">
      <p class="meta">${esc(titulo || material.titulo)}</p>
      <p class="carregando" data-audio-estado>Abrindo a gravação no Drive…</p>
      <audio controls preload="metadata" data-audio hidden></audio>
      <p class="meta">A dúvida foi escrita em <b>${esc(minuto)}</b>. ${material.driveId ? `<a href="${esc(linkDrive(material.driveId))}" target="_blank" rel="noopener">Abrir no Drive</a>` : ''}</p>
    </div>`);
  const audio = document.querySelector('.modal [data-audio]');
  const estado = document.querySelector('.modal [data-audio-estado]');
  try {
    if (!material.driveId) throw new Error('Esta gravação não está no Drive (modo simulação).');
    audio.src = await urlArquivo(material.driveId);
    audio.addEventListener('loadedmetadata', () => {
      audio.currentTime = Math.max(0, Number(ms) / 1000 - 5); // 5 s antes, para pegar o contexto
      estado.remove();
      audio.hidden = false;
      audio.play().catch(() => {}); // o navegador pode exigir um toque para tocar
    }, { once: true });
  } catch (e) {
    estado.textContent = e.message;
  }
}
