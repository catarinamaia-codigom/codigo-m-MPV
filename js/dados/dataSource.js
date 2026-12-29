// ─────────────────────────────────────────────────────────────
// dataSource — ÚNICO ponto por onde as telas obtêm e gravam dados.
//
// • Sem login: MODO SIMULAÇÃO (data/simulacao.json, nada é gravado).
// • Com login Google: PLANILHA "Código M - Dados" no Drive da Catarina.
//   No primeiro login a planilha é criada/preenchida com o JSON.
// • Aluna convidada (MVP): PORTAL (script na conta da Catarina). Ela não
//   recebe a planilha; vê o compartilhado e grava só na planilha dela.
// • A Catarina também lê a planilha de cada aluna (dúvidas, cartões e
//   estudos), que aparecem com a sigla e podem ser recolhidos ou ocultados.
// As telas só usam as funções daqui e de consultas.js.
// ─────────────────────────────────────────────────────────────

import { JsonAdapter } from './adaptadores/jsonAdapter.js';
import { SheetsAdapter, ErroLogin, montarSemente } from './adaptadores/sheetsAdapter.js';
import { normalizar } from './normalizar.js';
import { paraISO, normalizarData } from '../util/datas.js';
import { GOOGLE } from '../config.js';
import * as google from './google.js';
import { PortalAdapter, ErroLoginPortal, urlPortal } from './portal.js';
import { papelAtual } from './arquivos.js';
import { esconderPrivados } from '../regras/compartilhar.js';
import { criarPeriodos } from './periodos.js';
import { importarMarcados } from './importados.js';
import { importarProvas } from './provas.js';
import { ideiasParaMarcar, lembrarMarcadas } from './ideiasFeitas.js';

const json = new JsonAdapter('data/simulacao.json');
const planilha = new SheetsAdapter({ planilhaId: GOOGLE.planilhaId, obterToken: google.tokenAtual });
const portal = new PortalAdapter();

let adaptador = json;
let modelo = null;
let avisoCarga = ''; // ex.: "o login expirou" — mostrado na faixa do topo
let planilhaPreenchida = false;
let importou = false;
let faltaDona = false; // o login não abriu a planilha: a capa oferece "Sou a Catarina"

/**
 * Carrega (ou recarrega) todos os dados: da planilha se houver login,
 * senão do JSON. A data de "hoje" pode ser forçada com ?hoje=AAAA-MM-DD.
 */
export async function carregar() {
  // Acesso do Google vencido no meio do uso: não cai para a simulação nem sai; pede um toque
  if (google.configurado() && google.precisaRenovar()) {
    const e = new Error('A conexão com o Google venceu. Toque em “Continuar” na faixa do topo.');
    e.expirou = true;
    throw e;
  }
  let abas;
  avisoCarga = '';
  faltaDona = false;
  planilhaPreenchida = false;
  adaptador = json;
  const conta = google.emailAtual();
  if (google.configurado() && google.conectado() && !google.ehAluna()) {
    try {
      planilhaPreenchida = await planilha.garantirEstrutura(async () => montarSemente(await json.lerOriginal()));
      abas = await planilha.lerAbas();
      adaptador = planilha;
      google.lembrarDona(); // da próxima vez, o login já sugere esta conta
      await marcarIdeiasFeitas(abas);
      await criarPeriodos(abas, planilha, { hoje: paraISO(new Date()) });
      if (!importou && google.temDrive()) {
        importou = true; // uma vez por visita
        await importarMarcados(abas, planilha);
      }
    } catch (erro) {
      console.error(erro);
      // Não é a dona (sem acesso à planilha): se há portal, entra como aluna convidada.
      // Quem tocou em "Sou a Catarina" nunca vira aluna: recebe o aviso da conta.
      if (erro.semAcesso && urlPortal() && !google.querDona()) google.virarAluna();
      else {
        if (erro instanceof ErroLogin) google.sair();
        faltaDona = Boolean(erro.semAcesso);
        avisoCarga = erro.semAcesso
          ? `A conta ${conta || 'que entrou'} não abre a planilha do Código M. Toque em “Sou a Catarina” e escolha a conta dona da planilha.`
          : erro.message;
      }
    }
  }
  if (!abas && google.configurado() && google.ehAluna()) {
    try {
      abas = await portal.lerAbas();
      adaptador = portal;
    } catch (erro) {
      console.error(erro);
      const naoConvidada = /convidad/i.test(erro.message);
      if (erro instanceof ErroLoginPortal || naoConvidada) google.sair({ revogar: false });
      faltaDona = naoConvidada;
      avisoCarga = naoConvidada ? avisoNaoConvidada(conta) : erro.message;
    }
  }
  if (!abas) {
    abas = await json.lerAbas();
    await criarPeriodos(abas, json, { hoje: paraISO(new Date()) }); // na demonstração, só na memória
  }

  const hojeUrl = normalizarData(new URLSearchParams(location.search).get('hoje'));
  modelo = normalizar(abas, { modo: adaptador.modo, hojeReal: paraISO(new Date()) });
  if (hojeUrl) modelo.hoje = hojeUrl;
  modelo.quem = adaptador === portal ? portal.quem : null;
  if (adaptador !== json) esconderPrivados(modelo, papelAtual(modelo));
  if (adaptador === planilha) buscarProvas(abas);
  modelo.convidadas = adaptador === planilha ? await lerAlunas(abas, modelo) : [];
  return modelo;
}

/** Provas antigas novas na pasta do Drive: confere uma vez por visita, sem atrasar a abertura. */
let provasConferidas = false;
async function buscarProvas(abas) {
  if (provasConferidas || !google.temDrive()) return;
  provasConferidas = true;
  try {
    const { listarPasta, lerJson } = await import('./drive.js');
    const novas = await importarProvas(abas, planilha, { hoje: paraISO(new Date()), listar: () => listarPasta(GOOGLE.pastas.provas), ler: lerJson });
    if (novas) avisarMudanca();
  } catch (e) {
    console.warn('Não deu para conferir as provas do banco de questões:', e.message);
  }
}

/**
 * Ideias de Pendências que já foram feitas no site viram "Feita" (uma vez).
 * Se não der para gravar (ex.: convidada só de leitura), segue sem marcar.
 */
async function marcarIdeiasFeitas(abas) {
  const mudancas = ideiasParaMarcar(abas.Pendencias);
  if (!mudancas.length) return;
  try {
    await planilha.atualizarVarias('Pendencias', mudancas);
    const feitas = new Set(mudancas.map((x) => x.id));
    lembrarMarcadas([...feitas]);
    abas.Pendencias.forEach((p) => feitas.has(String(p.id).trim()) && (p.status = 'Feita'));
  } catch (e) {
    console.warn('Não deu para marcar as ideias feitas:', e.message);
  }
}

/**
 * Login que não abriu a planilha e não está na aba Convites. Pode ser a
 * Catarina (outra conta do navegador, ou faltou marcar a permissão das
 * planilhas) ou alguém ainda não convidado: a mensagem orienta os dois.
 */
export function avisoNaoConvidada(conta, dona = google.donaLembrada()) {
  const quem = conta || 'que entrou';
  if (conta && conta === dona) {
    return `A conta ${quem} é a sua, mas o login não abriu a planilha. Toque em “Sou a Catarina”, escolha esta conta e marque todas as permissões (planilhas e Drive).`;
  }
  return `A conta ${quem} não abriu a planilha do Código M e não está convidada. Catarina: toque em “Sou a Catarina”, escolha a conta dona da planilha e marque todas as permissões. Aluna: peça para a Catarina colocar este e-mail em Configurações › Convidar pessoas, com o papel Aluna.`;
}

/**
 * Visão da Catarina: lê a planilha de cada aluna convidada (só dúvidas,
 * cartões, revisões e estudos). Uma planilha com problema não impede o resto.
 */
async function lerAlunas(abas, m) {
  const alunas = m.convites.filter((c) => c.papel === 'aluna' && c.planilhaId && !/revogad|removid/i.test(c.status));
  const lidas = await Promise.all(alunas.map(async (c) => {
    try {
      const dela = await new SheetsAdapter({ planilhaId: c.planilhaId, obterToken: google.tokenAtual }).lerAbasLista(['Estudos', 'Duvidas', 'Cartoes', 'Revisoes']);
      return montarConvidada(abas, dela, c);
    } catch (erro) {
      console.warn(`Planilha de ${c.nome} indisponível:`, erro.message);
      return { ...montarConvidada(abas, {}, c), erro: erro.message };
    }
  }));
  return lidas;
}

/** Dados de uma aluna, já normalizados e marcados com a sigla dela. */
export function montarConvidada(abasDona, dela, convite) {
  const sigla = convite.sigla || convite.nome.charAt(0).toUpperCase();
  const marcar = (linhas = []) => linhas.map((l) => ({ ...l, _de: sigla }));
  const n = normalizar({ ...abasDona, Estudos: marcar(dela.Estudos), Duvidas: marcar(dela.Duvidas), Cartoes: marcar(dela.Cartoes), Revisoes: dela.Revisoes ?? [] }, {});
  return { sigla, nome: convite.nome || convite.email, email: convite.email, estudos: n.estudos, duvidas: n.duvidas, cartoes: n.cartoes, revisoes: n.revisoes };
}

/** Modelo já carregado (as telas chamam depois de carregar()). */
export function dados() {
  if (!modelo) throw new Error('Dados ainda não carregados');
  return modelo;
}

export const emSimulacao = () => adaptador.modo === 'simulacao';
/** true quando quem entrou é aluna convidada (dados pelo portal). */
export const viaPortal = () => adaptador.modo === 'portal';
export const mensagemCarga = () => avisoCarga;
/** true quando o último login não abriu a planilha (a capa oferece "Sou a Catarina"). */
export const precisaDona = () => faltaDona;
export const acabouDePreencher = () => planilhaPreenchida;
export const linkPlanilha = () => (GOOGLE.planilhaId ? planilha.url : '');

/** Linhas de uma aba lida só quando precisa (ex.: BancoErros, para rever uma questão). */
export async function lerSobDemanda(aba) {
  if (!adaptador.lerAbasLista) return [];
  return (await adaptador.lerAbasLista([aba]))[aba] ?? [];
}

/** Nova linha numa aba (ex.: adicionar('Avaliacoes', {...})). */
export async function adicionar(aba, objeto, { silencioso = false } = {}) {
  await adaptador.adicionarLinha(aba, objeto);
  if (!silencioso) avisarMudanca();
}

/** Várias linhas novas numa aba, numa só gravação (importações). */
export async function adicionarVarias(aba, objetos, { silencioso = false } = {}) {
  await adaptador.adicionarLinhas(aba, objetos);
  if (!silencioso) avisarMudanca();
}

/** Altera campos de uma linha pelo id (ex.: atualizar('Estudos', 'E003', {feito: true})). */
export async function atualizar(aba, id, campos, { silencioso = false } = {}) {
  await adaptador.atualizarLinha(aba, id, campos);
  if (!silencioso) avisarMudanca();
}

/** Altera a linha achada por outra coluna (ex.: atualizarPor('Convites', 'email', 'x@y', {papel: 'aluna'})). */
export async function atualizarPor(aba, chave, valor, campos, { silencioso = false } = {}) {
  await adaptador.atualizarLinha(aba, valor, campos, { chave });
  if (!silencioso) avisarMudanca();
}

/** Muitas linhas de uma aba de uma vez (ex.: renomear assunto). mudancas: [{id, campos}] */
export async function atualizarVarias(aba, mudancas, { silencioso = false } = {}) {
  await adaptador.atualizarVarias(aba, mudancas);
  if (!silencioso) avisarMudanca();
}

/** Gera um id curto e único para novas linhas (ex.: "AV-lq3k9x"). */
let ultimoId = 0;
export const novoId = (prefixo) => {
  ultimoId = Math.max(Date.now(), ultimoId + 1);
  return `${prefixo}-${ultimoId.toString(36)}`;
};

export function avisarMudanca() {
  window.dispatchEvent(new CustomEvent('codigom:dados-mudaram'));
}
