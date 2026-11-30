// Portal da ALUNA convidada (MVP): ela não recebe a planilha nem o Drive da
// Catarina. O site fala com o script da Catarina (ferramentas/caixa-de-envio.gs),
// que confere o login, entrega só o que é compartilhado mais os dados dela e
// grava na planilha dela. Não há ação de excluir.
//
// O PortalAdapter tem a mesma cara do SheetsAdapter, então as telas não mudam.

import { GOOGLE } from '../config.js';
import * as google from './google.js';

const CHAVE_URL = 'codigom.portal';
const URL_VALIDA = /^https:\/\/script\.google\.com\/macros\/s\/[\w-]+\/exec$/;

export class ErroPortal extends Error {}
export class ErroLoginPortal extends ErroPortal {}

/** Só aceita endereços de app da Web do Google Apps Script. */
export const urlValida = (u) => URL_VALIDA.test(String(u ?? '').trim());

/**
 * Endereço do portal: o que veio no link do convite (?portal=…, guardado
 * neste navegador) ou, sem convite, o do config.js.
 */
export function urlPortal({ search = globalThis.location?.search ?? '', armazenamento = globalThis.localStorage } = {}) {
  const daUrl = new URLSearchParams(search).get('portal');
  if (urlValida(daUrl)) {
    try {
      armazenamento?.setItem(CHAVE_URL, daUrl.trim());
    } catch {
      /* sem armazenamento: vale só nesta visita */
    }
    return daUrl.trim();
  }
  try {
    const salvo = armazenamento?.getItem(CHAVE_URL);
    if (urlValida(salvo)) return salvo;
  } catch {
    /* tudo bem */
  }
  return urlValida(GOOGLE.portalUrl) ? GOOGLE.portalUrl : '';
}

/** Chama uma ação do portal. Lança ErroPortal com a mensagem do script. */
export async function chamarPortal(acao, dados = {}, { url = urlPortal(), token = google.tokenAtual(), fetch: f = (...a) => fetch(...a) } = {}) {
  if (!url) throw new ErroPortal('Falta o endereço do Código M da Catarina. Abra o link do convite que ela mandou.');
  if (!token) throw new ErroLoginPortal('Entre com Google para continuar.');
  let resp;
  try {
    resp = await f(url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' }, // sem pré-voo de CORS
      body: JSON.stringify({ ...dados, acao, token }),
    });
  } catch {
    throw new ErroPortal('Sem conexão com o Código M. Confira a internet.');
  }
  const r = await resp.json().catch(() => null);
  if (!r) throw new ErroPortal('O Código M não respondeu. Tente de novo em instantes.');
  if (!r.ok) throw r.login ? new ErroLoginPortal(r.erro) : new ErroPortal(r.erro || 'Não deu certo.');
  return r;
}

export class PortalAdapter {
  /**
   * @param {object} [opcoes]
   * @param {(acao: string, dados: object) => Promise<object>} [opcoes.chamar]  injetável para testes
   */
  constructor({ chamar = chamarPortal } = {}) {
    this.chamar = chamar;
    this.modo = 'portal';
    this.quem = null;
  }

  /** A estrutura é do script; aqui não há nada a preparar. */
  async garantirEstrutura() {
    return false;
  }

  async lerAbas() {
    const r = await this.chamar('ler', {});
    this.quem = r.quem ?? null;
    return r.abas ?? {};
  }

  /** Abas dela lidas só quando precisa (ex.: BancoErros, para rever uma questão). */
  async lerAbasLista(lista) {
    const r = await this.chamar('lerAbas', { abas: lista });
    return Object.fromEntries(lista.map((a) => [a, r.abas?.[a] ?? []]));
  }

  async adicionarLinha(aba, objeto) {
    await this.chamar('adicionar', { aba, linhas: [objeto] });
  }

  async adicionarLinhas(aba, objetos) {
    if (objetos.length) await this.chamar('adicionar', { aba, linhas: objetos });
  }

  async atualizarLinha(aba, id, campos) {
    await this.chamar('atualizar', { aba, mudancas: [{ id, campos }] });
  }

  async atualizarVarias(aba, mudancas) {
    if (mudancas.length) await this.chamar('atualizar', { aba, mudancas });
  }
}
