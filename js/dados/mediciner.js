// Banco de questões (Mediciner) — conversa com a API pelo script do Google
// da Catarina (ferramentas/caixa-de-envio.gs), onde a chave fica guardada.
// O site nunca vê a chave. Só a conta da Catarina usa (o script confere).
//
// Listar e ver questões não gasta a cota; responder gasta 1.

import { chamarPortal, urlPortal } from './portal.js';

const CHAVE_TEMAS = 'codigom.mediciner.temas';
const VALIDADE_TEMAS = 7 * 24 * 60 * 60 * 1000; // os temas quase não mudam

/** Há script ligado (o endereço do portal/caixa)? */
export const temScript = () => Boolean(urlPortal());

async function pedir(op, extra = {}) {
  try {
    return await chamarPortal('mediciner', { op, ...extra });
  } catch (e) {
    // Script antigo (antes do banco de questões)
    if (/Ação desconhecida/i.test(e.message)) {
      throw new Error('Atualize o script do Google para ligar o banco de questões (Configurações › Banco de questões).');
    }
    throw e;
  }
}

/** {ligado, consumo: {cotas, consumo}} — consumo.consumo.saldo_questoes_mes etc. */
export const estado = () => pedir('estado');

/** Guarda a chave no script (ele confere na Mediciner antes). */
export const guardarChave = (chave) => pedir('chave', { chave });

/** Temas em 4 níveis (compactos), guardados neste navegador por 7 dias. */
export async function temas({ armazenamento = globalThis.localStorage, agora = Date.now() } = {}) {
  try {
    const salvo = JSON.parse(armazenamento?.getItem(CHAVE_TEMAS) || 'null');
    if (salvo?.t && agora - salvo.em < VALIDADE_TEMAS) return salvo.t;
  } catch {
    /* sem cache: busca de novo */
  }
  const { taxonomia } = await pedir('taxonomia');
  try {
    armazenamento?.setItem(CHAVE_TEMAS, JSON.stringify({ em: agora, t: taxonomia }));
  } catch {
    /* navegador sem espaço: tudo bem, busca de novo na próxima */
  }
  return taxonomia;
}

/** Questões de um tema (até 20 por página). filtros: {foco_id|subfoco_id|tema_id, dominio, cursor, ...} */
export async function questoes(filtros) {
  const r = await pedir('questoes', { filtros: { anuladas: 'excluir', limite: 20, ...filtros } });
  return { questoes: r.questoes ?? [], meta: r.meta ?? {} };
}

/** Responde (gasta 1 da cota) e recebe o gabarito com os comentários. */
export async function responder(id, alternativaId, tempoMs) {
  const r = await pedir('responder', { id, alternativa_id: alternativaId, tempo_resposta_ms: Math.round(tempoMs || 0) });
  return r.resolucao;
}
