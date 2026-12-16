// Login Google feito no próprio navegador (Google Identity Services).
// O token vale ~1 hora e fica só nesta aba do navegador (sessionStorage);
// os dados em si ficam na planilha, nunca no navegador.

import { GOOGLE } from '../config.js';

const CHAVE = 'codigom.google.token';
let token = null;
let expira = 0;
let comDrive = false;
let email = '';
let aluna = false; // entrou como aluna convidada (só o e-mail)
let soDona = false; // entrou por "Sou a Catarina": nunca cai no portal das alunas
const clientes = {};
let renovando = false;
// Sessão: fica conectada enquanto houver uso; 3 horas sem mexer = sai.
export const LIMITE_INATIVIDADE = 3 * 60 * 60 * 1000;
const CHAVE_ATIVIDADE = 'codigom.atividade';
let ultimaAtividade = Date.now();
try {
  ultimaAtividade = Number(sessionStorage.getItem(CHAVE_ATIVIDADE)) || Date.now();
} catch {
  /* sem armazenamento */
}
let scriptCarregado = null;

try {
  const salvo = JSON.parse(sessionStorage.getItem(CHAVE) || 'null');
  if (salvo && salvo.expira > Date.now()) ({ token, expira, comDrive = false, email = '', aluna = false, soDona = false } = salvo);
} catch {
  /* sem armazenamento: só pede login de novo */
}

export const configurado = () => Boolean(GOOGLE.clientId && GOOGLE.planilhaId);
export const conectado = () => Boolean(token) && Date.now() < expira - 60_000;
export const tokenAtual = () => (conectado() ? token : null);
/** true se o login deu a permissão do Drive (criar pastas e guardar arquivos). */
export const temDrive = () => conectado() && comDrive;
/** E-mail da conta que entrou (minúsculas). */
export const emailAtual = () => (conectado() ? email : '');
/** true se entrou pelo botão de aluna convidada (sem planilha nem Drive). */
export const ehAluna = () => conectado() && aluna;
/** true se entrou por "Sou a Catarina": sem acesso à planilha, não vira aluna. */
export const querDona = () => conectado() && soDona;

// Conta dona lembrada NESTE aparelho (só uma conveniência: o login já sugere
// a conta certa). Não fica no código do site, que é público.
const CHAVE_DONA = 'codigom.dona';
/** E-mail da conta que abriu a planilha neste aparelho ('' se nunca abriu). */
export function donaLembrada(armazenamento = globalThis.localStorage) {
  try {
    return String(armazenamento?.getItem(CHAVE_DONA) || '');
  } catch {
    return '';
  }
}
/** Guarda neste aparelho a conta que abriu a planilha (chamado depois de abrir). */
export function lembrarDona(armazenamento = globalThis.localStorage) {
  if (!email) return;
  try {
    armazenamento?.setItem(CHAVE_DONA, email);
  } catch {
    /* tudo bem */
  }
}

async function buscarEmail() {
  try {
    const r = await fetch('https://www.googleapis.com/oauth2/v3/userinfo', { headers: { Authorization: `Bearer ${token}` } });
    if (r.ok) email = String((await r.json()).email || '').toLowerCase();
  } catch {
    /* sem e-mail: trata como dona */
  }
}

/** Carrega o script do Google (chamado cedo, para o botão abrir o popup na hora). */
export function prepararLogin() {
  if (!configurado()) return Promise.resolve();
  scriptCarregado ??= new Promise((ok, erro) => {
    if (window.google?.accounts?.oauth2) return ok();
    const s = document.createElement('script');
    s.src = 'https://accounts.google.com/gsi/client';
    s.async = true;
    s.onload = () => ok();
    s.onerror = () => erro(new Error('Não foi possível carregar o login do Google. Verifique a internet.'));
    document.head.appendChild(s);
  });
  return scriptCarregado;
}

function guardar() {
  try {
    sessionStorage.setItem(CHAVE, JSON.stringify({ token, expira, comDrive, email, aluna, soDona }));
  } catch {
    /* tudo bem */
  }
}

function criarCliente(comoAluna = aluna) {
  const chave = comoAluna ? 'aluna' : 'dona';
  const dona = comoAluna ? '' : donaLembrada();
  clientes[chave] ??= window.google.accounts.oauth2.initTokenClient({
    client_id: GOOGLE.clientId, scope: comoAluna ? GOOGLE.escoposAluna : GOOGLE.escopos, callback: () => {},
    // Neste aparelho a planilha já abriu com esta conta: o Google já sugere ela
    ...(dona ? { hint: dona } : {}),
  });
  return clientes[chave];
}

/** Registra uso do site (clique ou tecla). */
export function registrarAtividade() {
  ultimaAtividade = Date.now();
  try {
    sessionStorage.setItem(CHAVE_ATIVIDADE, String(ultimaAtividade));
  } catch {
    /* tudo bem */
  }
}

/** true se passou do limite sem uso. */
export const inativo = () => Date.now() - ultimaAtividade > LIMITE_INATIVIDADE;

/**
 * Renova o acesso (o Google dá 1 hora por vez) enquanto a pessoa usa o site.
 * Chamada dentro de um clique/tecla, para o navegador permitir a janelinha
 * do Google, que abre e fecha sozinha porque o consentimento já foi dado.
 */
export function renovarNoGesto({ forcar = false, aoTerminar = () => {} } = {}) {
  if (!token || renovando || inativo() || !window.google?.accounts?.oauth2) return;
  // Renova cedo (faltando 40 min): quem fica lendo um PDF ou vendo vídeo dentro do
  // Código M quase não clica fora do material, e o acesso do Google dura só 1 hora.
  if (!forcar && expira - Date.now() > 40 * 60 * 1000) return;
  renovando = true;
  const c = criarCliente();
  c.callback = (r) => {
    renovando = false;
    if (r.error || !r.access_token) return aoTerminar(false);
    token = r.access_token;
    expira = Date.now() + Number(r.expires_in || 3600) * 1000;
    comDrive = !aluna && window.google.accounts.oauth2.hasGrantedAllScopes(r, GOOGLE.escopoDrive);
    guardar();
    aoTerminar(true);
  };
  c.error_callback = () => {
    renovando = false;
    aoTerminar(false);
  };
  c.requestAccessToken({ prompt: '' });
}

/** Ainda há login, só venceu a hora do Google (sem estar inativa): basta renovar num toque. */
export const precisaRenovar = () => Boolean(token) && !conectado() && !inativo();
/** Há login neste navegador (válido ou só vencido). */
export const temLogin = () => Boolean(token);

/**
 * Quem entrou pelo botão principal mas não é a dona (sem acesso à planilha):
 * passa a usar o portal com o mesmo login (o token já traz o e-mail).
 */
export function virarAluna() {
  if (!token || soDona) return;
  aluna = true;
  comDrive = false;
  guardar();
}

/**
 * Abre o popup de login do Google. Resolve quando houver token.
 * comoAluna = true: aluna convidada; pede só o e-mail (nada de planilha ou Drive).
 * dona = true ("Sou a Catarina"): mostra a escolha de conta e nunca cai no
 *   portal das alunas; sem a permissão de planilhas, avisa o que marcar.
 */
export async function entrar({ comoAluna = false, portalDisponivel = false, dona = false } = {}) {
  await prepararLogin();
  return new Promise((ok, erro) => {
    const cliente = criarCliente(comoAluna);
    cliente.callback = (r) => {
      if (r.error) return erro(new Error(`Login não concluído (${r.error}).`));
      const semPlanilha = !comoAluna && !window.google.accounts.oauth2.hasGrantedAllScopes(r, GOOGLE.escopoPlanilha);
      // Sem a permissão de planilhas: se há portal, é aluna convidada; senão, falta marcar a permissão
      if (semPlanilha && (dona || !portalDisponivel)) {
        return erro(new Error('Faltou marcar a permissão das planilhas. Entre de novo e, na tela do Google, marque todas as caixas (ver e editar planilhas e o Drive).'));
      }
      token = r.access_token;
      expira = Date.now() + Number(r.expires_in || 3600) * 1000;
      aluna = comoAluna || semPlanilha;
      soDona = !aluna && dona;
      comDrive = !aluna && window.google.accounts.oauth2.hasGrantedAllScopes(r, GOOGLE.escopoDrive);
      buscarEmail().finally(() => {
        guardar();
        registrarAtividade();
        ok(token);
      });
    };
    cliente.error_callback = (e) =>
      erro(new Error(e?.type === 'popup_closed' ? 'A janela de login foi fechada.' : 'O navegador bloqueou a janela de login.'));
    // "Sou a Catarina": deixa escolher a conta (o navegador pode estar com outra)
    cliente.requestAccessToken({ prompt: dona ? 'select_account' : '' });
  });
}

/** Sai. revogar=true só no botão Sair (por inatividade, só esquece o acesso). */
export function sair({ revogar = true } = {}) {
  if (revogar && token && window.google?.accounts?.oauth2) window.google.accounts.oauth2.revoke(token, () => {});
  token = null;
  expira = 0;
  comDrive = false;
  email = '';
  aluna = false;
  soDona = false;
  try {
    sessionStorage.removeItem(CHAVE);
  } catch {
    /* tudo bem */
  }
}
