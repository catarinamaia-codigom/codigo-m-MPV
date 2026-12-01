// Sessões do Método Código M: o ponto de continuidade de cada estudante,
// guardado na planilha (aba Sessoes), não só no navegador. Uma sessão diz
// em que momento ela está (aula, estudar, revisar), o registro em edição
// (ex.: o resumativo) e a próxima ação.

import { adicionar, atualizar, atualizarVarias, novoId } from './dataSource.js';
import { mesmoAssunto } from '../regras/dominio.js';

export const agora = () => {
  const d = new Date();
  const p = (n) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${p(d.getMonth() + 1)}-${p(d.getDate())}T${p(d.getHours())}:${p(d.getMinutes())}`;
};

const mesma = (s, { momento, aulaId = '', cadeiraId, assunto }) =>
  s.momento === momento && (aulaId ? s.aulaId === aulaId : s.cadeiraId === cadeiraId && mesmoAssunto(s.assunto, assunto));

/**
 * Abre (ou retoma) a sessão deste momento e contexto. Outras sessões abertas
 * ficam "pausadas" (continuam aparecendo para retomar). Devolve o id.
 */
export async function abrirSessao(m, { momento, cadeiraId = '', assunto = '', aulaId = '', objetivo = '', estudoId = '' }) {
  const existente = (m.sessoes ?? []).find((s) => (s.estado === 'aberta' || s.estado === 'pausada' || s.estado === 'planejada') && mesma(s, { momento, aulaId, cadeiraId, assunto }))
    // Estudo planejado para este assunto vira a sessão de estudo
    ?? (momento === 'estudar' ? (m.sessoes ?? []).find((s) => s.estado === 'planejada' && s.cadeiraId === cadeiraId && mesmoAssunto(s.assunto, assunto)) : null);
  const outras = (m.sessoes ?? []).filter((s) => s.estado === 'aberta' && s.id !== existente?.id);
  // Pausar não muda o horário: a sessão em uso continua sendo a mais recente
  if (outras.length) {
    await atualizarVarias('Sessoes', outras.map((s) => ({ id: s.id, campos: { estado: 'pausada' } })), { silencioso: true });
    outras.forEach((s) => (s.estado = 'pausada'));
  }
  if (existente) {
    const campos = { estado: 'aberta', momento, atualizada: agora(), ...(objetivo ? { objetivo } : {}) };
    await atualizar('Sessoes', existente.id, campos, { silencioso: true });
    Object.assign(existente, { ...campos, proximaAcao: existente.proximaAcao });
    return existente.id;
  }
  const id = novoId('S');
  const linha = { id, momento, estado: 'aberta', cadeira_id: cadeiraId, assunto, aula_id: aulaId, estudo_id: estudoId, objetivo, registro_id: '', proxima_acao: '', proxima_data: '', audio_material_id: '', criada: agora(), atualizada: agora(), obs: '' };
  await adicionar('Sessoes', linha, { silencioso: true });
  (m.sessoes ??= []).unshift({ id, momento, estado: 'aberta', cadeiraId, assunto, aulaId, estudoId, objetivo, registroId: '', proximaAcao: '', proximaData: '', audioMaterialId: '', criada: linha.criada, atualizada: linha.atualizada, obs: '' });
  return id;
}

/** Atualiza a sessão (registro em edição, objetivo, áudio…) e marca o horário. */
export async function marcarSessao(m, id, campos) {
  if (!id) return;
  const linha = { ...campos, atualizada: agora() };
  await atualizar('Sessoes', id, linha, { silencioso: true });
  const s = (m.sessoes ?? []).find((x) => x.id === id);
  if (s) Object.assign(s, paraModelo(linha));
}

/**
 * Encerra o momento: concluída, com a próxima ação. Planejar para depois deixa
 * a sessão "planejada" com a data (ela volta na tela Hoje nesse dia).
 */
export async function encerrarSessao(m, id, { proximaAcao = '', proximaData = '', planejar = false, momento = '' } = {}) {
  await marcarSessao(m, id, {
    estado: planejar ? 'planejada' : 'concluida', proxima_acao: proximaAcao, proxima_data: proximaData,
    ...(momento ? { momento } : {}),
  });
}

const paraModelo = (l) => {
  const mapa = { proxima_acao: 'proximaAcao', proxima_data: 'proximaData', registro_id: 'registroId', audio_material_id: 'audioMaterialId', cadeira_id: 'cadeiraId', aula_id: 'aulaId', estudo_id: 'estudoId' };
  return Object.fromEntries(Object.entries(l).map(([k, v]) => [mapa[k] ?? k, v]));
};
