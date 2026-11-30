// Banco de questões (Mediciner) — conversa com a API pelo script do Google
// da Catarina (ferramentas/caixa-de-envio.gs), onde a chave fica guardada.
// O site nunca vê a chave. Só a conta da Catarina usa (o script confere).
//
// Listar e ver questões não gasta a cota; responder gasta 1.

import { chamarPortal, urlPortal } from './portal.js';
import { PESO_CONSULTA, podeConsultar } from '../regras/bancoQuestoes.js';

const CHAVE_TEMAS = 'codigom.mediciner.temas';
const VALIDADE_TEMAS = 7 * 24 * 60 * 60 * 1000; // os temas quase não mudam

/** Há script ligado (o endereço do portal/caixa)? */
export const temScript = () => Boolean(urlPortal());

export const SCRIPT_ANTIGO = 'O script do Google que está no ar ainda é a versão antiga, sem o banco de questões. '
  + 'No script.google.com: cole o código novo, salve e vá em Implantar › Gerenciar implantações › lápis › Versão: Nova versão › Implantar. '
  + 'Só salvar não basta: sem a "Nova versão", o endereço continua respondendo com o código antigo.';

/** Erro do script antigo vira a instrução de atualizar; os outros passam como vieram. */
export const traduzirErro = (e) => (/Ação desconhecida|não está convidad/i.test(e?.message ?? '') ? new Error(SCRIPT_ANTIGO) : e);

// Consultas feitas nesta aba (para não passar de 30 por minuto e ser bloqueada)
const janela = [];

async function pedir(op, extra = {}) {
  const peso = PESO_CONSULTA[op] ?? 1;
  const freio = podeConsultar(janela, Date.now(), peso);
  if (!freio.ok) throw new Error(`Muitas consultas seguidas: espere ${freio.esperarS} s (a Mediciner aceita 30 por minuto). Nada da sua cota de questões foi gasto.`);
  janela.splice(0, janela.length, ...freio.recentes, ...Array(peso).fill(Date.now()));
  try {
    return await chamarPortal('mediciner', { op, ...extra });
  } catch (e) {
    // Script antigo (antes do banco de questões): não conhece o pedido e trata a
    // dona como se fosse aluna ("não está convidado"), ou diz "Ação desconhecida"
    throw traduzirErro(e);
  }
}

let ultimoEstado = null;
let ultimoEm = 0;
/**
 * {ligado, consumo: {cotas, consumo}} — o uso do mês na Mediciner.
 * Guardado por 1 minuto (cada tela que mostra o contador não gasta consulta);
 * fresco = true busca de novo (ex.: depois de responder).
 */
export async function estado({ fresco = false } = {}) {
  if (!fresco && ultimoEstado && Date.now() - ultimoEm < 60_000) return ultimoEstado;
  ultimoEstado = await pedir('estado');
  ultimoEm = Date.now();
  return ultimoEstado;
}

/** Guarda a chave no script (ele confere na Mediciner antes). */
export async function guardarChave(chave) {
  const r = await pedir('chave', { chave });
  ultimoEstado = r;
  ultimoEm = Date.now();
  return r;
}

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
  ultimoEm = 0; // o contador do mês mudou
  const r = await pedir('responder', { id, alternativa_id: alternativaId, tempo_resposta_ms: Math.round(tempoMs || 0) });
  return r.resolucao;
}
