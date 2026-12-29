// Google Drive — o Código M é a interface; o Drive é onde os arquivos moram.
// Cria as pastas que faltam (por nome, dentro da pasta-mãe, sem duplicar),
// envia arquivos para o lugar certo, move quando a classificação muda e
// lê imagens para mostrar nos cartões. Tudo com o login feito no navegador.
//
// Destinos (iguais aos do script do Classroom e às Convenções do Estúdio):
//   reaproveitável  -> 20-Medicina/Conhecimento/[Cadeira]/[Assunto]/
//   da turma        -> .../[Assunto]/[Turma]/
//   prints          -> .../[Assunto]/[Caderno de erros] | [Cartoes] | [Duvidas]
//   sem assunto     -> 20-Medicina/Conhecimento/[Cadeira]/[_A-classificar]/
//   datado          -> 20-Medicina/Periodos/[1M] [2026.2]/[Cadeira]/[Avaliacoes] | [Atividades]

import { GOOGLE } from '../config.js';
import * as google from './google.js';
import { chamarPortal } from './portal.js';
import { semAcentos } from '../util/texto.js';

const API = 'https://www.googleapis.com/drive/v3/files';
const UPLOAD = 'https://www.googleapis.com/upload/drive/v3/files';
const PASTA = 'application/vnd.google-apps.folder';
const cachePastas = new Map(); // "paiId|nome" -> id

export class ErroDrive extends Error {}

/** Bloco de nome com a regra dos colchetes, sem acentos nem caracteres proibidos. */
export const bloco = (t) => `[${semAcentos(t).replace(/[\\/:*?"<>|[\]]/g, ' ').replace(/\s+/g, ' ').trim()}]`;

/**
 * Caminho de destino (lista de nomes de pasta) a partir da raiz indicada.
 * Função pura: usada na prévia do destino e no envio.
 * @returns {{raiz: 'conhecimento'|'periodos', pastas: string[]}}
 */
export function destino({ periodo, semestre, cadeira, assunto, categoria = 'material', origem = 'Minha' }) {
  const cad = bloco(cadeira || 'Generalista'); // sem cadeira ("Geral"): pasta Generalista
  semestre ||= semestreDoPeriodo(periodo);
  if (categoria === 'avaliacao' || categoria === 'atividade') {
    return { raiz: 'periodos', pastas: [`${bloco(periodo)} ${bloco(semestre)}`, cad, categoria === 'avaliacao' ? '[Avaliacoes]' : '[Atividades]'] };
  }
  if (!assunto) return { raiz: 'conhecimento', pastas: [cad, '[_A-classificar]'] };
  const sub = { questao: '[Caderno de erros]', cartao: '[Cartoes]', duvida: '[Duvidas]' }[categoria];
  return { raiz: 'conhecimento', pastas: [cad, bloco(assunto), ...(sub ? [sub] : origem === 'Turma' ? ['[Turma]'] : [])] };
}

/** 1M -> 2026.2, 2M -> 2027.1, 3M -> 2027.2 … (DC-26-003) */
export function semestreDoPeriodo(periodo) {
  const n = parseInt(String(periodo), 10);
  if (!n) return '';
  const t = 2026 * 2 + 1 + (n - 1);
  return `${Math.floor(t / 2)}.${(t % 2) + 1}`;
}

/** Texto do caminho para mostrar na tela. */
export const textoDestino = (d) => `20-Medicina/${d.raiz === 'periodos' ? 'Periodos' : 'Conhecimento'}/${d.pastas.join('/')}/`;

async function req(url, { method = 'GET', body, headers = {}, bruto = false } = {}) {
  const token = google.tokenAtual();
  if (!token) throw new ErroDrive('Entre com Google para usar o Drive.');
  if (!google.temDrive()) throw new ErroDrive('Falta a permissão do Drive. Saia e entre com Google de novo, marcando o Drive.');
  const resp = await fetch(url, { method, body, headers: { Authorization: `Bearer ${token}`, ...headers } });
  if (resp.status === 401) throw new ErroDrive('O login expirou. Entre com Google de novo.');
  if (resp.status === 403) {
    let msg = '';
    try {
      msg = (await resp.json())?.error?.message ?? '';
    } catch {
      /* sem corpo */
    }
    throw new ErroDrive(/has not been used|is disabled/i.test(msg)
      ? 'A API do Google Drive ainda não está ativada no projeto do Google Cloud.'
      : `O Drive recusou a operação (sem permissão). ${msg}`.trim());
  }
  if (!resp.ok) throw new ErroDrive(`Erro no Drive (${resp.status}).`);
  return bruto ? resp : resp.status === 204 ? null : resp.json();
}

const aspas = (t) => String(t).replace(/\\/g, '\\\\').replace(/'/g, "\\'");

/** Acha uma pasta pelo nome dentro da pasta-mãe; cria se não existir. */
export async function garantirPasta(nome, paiId) {
  const chave = `${paiId}|${nome}`;
  if (cachePastas.has(chave)) return cachePastas.get(chave);
  const q = `name = '${aspas(nome)}' and '${paiId}' in parents and mimeType = '${PASTA}' and trashed = false`;
  const { files = [] } = await req(`${API}?q=${encodeURIComponent(q)}&fields=files(id,name)&pageSize=5`);
  let id = files[0]?.id;
  if (!id) {
    const criada = await req(`${API}?fields=id`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ name: nome, mimeType: PASTA, parents: [paiId] }),
    });
    id = criada.id;
  }
  cachePastas.set(chave, id);
  return id;
}

/** Lista todos os arquivos de uma busca do Drive (todas as páginas). */
export async function listar(q) {
  const todos = [];
  let pagina = '';
  do {
    const r = await req(`${API}?q=${encodeURIComponent(q)}&fields=nextPageToken,files(id,name,webViewLink,createdTime)&pageSize=1000${pagina ? `&pageToken=${encodeURIComponent(pagina)}` : ''}`);
    todos.push(...(r.files ?? []));
    pagina = r.nextPageToken ?? '';
  } while (pagina);
  return todos;
}

/** Garante o caminho inteiro e devolve o ID da última pasta. */
export async function garantirCaminho(d) {
  let pai = GOOGLE.pastas[d.raiz];
  for (const nome of d.pastas) pai = await garantirPasta(nome, pai);
  return pai;
}

/** SHA-256 dos bytes (reconhece reenvio do mesmo arquivo). */
export async function hashArquivo(arquivo) {
  const buf = await arquivo.arrayBuffer();
  const dig = await crypto.subtle.digest('SHA-256', buf);
  return [...new Uint8Array(dig)].map((b) => b.toString(16).padStart(2, '0')).join('');
}

/**
 * Envia um arquivo para a pasta. Só devolve depois que o Drive responde
 * com o ID real do arquivo.
 * @returns {Promise<{id, name, webViewLink}>}
 */
export async function enviar(arquivo, { pastaId, nome, descricao = '', hash = '', retomada = null, progresso = () => {} }) {
  const campos = 'id,name,webViewLink,mimeType';
  // Reenvio (inclusive depois de uma falha de rede): se o Drive já tem estes bytes, usa o mesmo arquivo
  if (hash) {
    const q = `appProperties has { key='codigom_hash' and value='${hash}' } and trashed = false`;
    const { files = [] } = await req(`${API}?q=${encodeURIComponent(q)}&fields=files(${campos})&pageSize=1`);
    if (files[0]) return { ...files[0], jaExistia: true };
  }
  const meta = { name: nome, parents: [pastaId], description: descricao, mimeType: arquivo.type || undefined, appProperties: hash ? { codigom_hash: hash } : undefined };
  if (arquivo.size <= 5 * 1024 * 1024) {
    const fd = new FormData();
    fd.append('metadata', new Blob([JSON.stringify(meta)], { type: 'application/json' }));
    fd.append('file', arquivo);
    return req(`${UPLOAD}?uploadType=multipart&fields=${campos}`, { method: 'POST', body: fd });
  }
  // Arquivo grande (gravações): envio em partes numa sessão retomável. Se a
  // internet cair, continua de onde parou (inclusive numa nova tentativa,
  // quando "retomada" guarda o endereço da sessão).
  let sessao = retomada?.url && retomada.tamanho === arquivo.size ? retomada.url : '';
  if (sessao) {
    try {
      return await enviarEmPartes(sessao, arquivo, progresso);
    } catch (e) {
      if (!/expirou/.test(e.message)) throw e;
      retomada.url = ''; // sessão antiga venceu: abre outra
    }
  }
  const inicio = await req(`${UPLOAD}?uploadType=resumable&fields=${campos}`, {
    method: 'POST',
    bruto: true,
    headers: { 'Content-Type': 'application/json; charset=UTF-8', 'X-Upload-Content-Type': arquivo.type || 'application/octet-stream', 'X-Upload-Content-Length': String(arquivo.size) },
    body: JSON.stringify(meta),
  });
  sessao = inicio.headers.get('Location');
  if (!sessao) throw new ErroDrive('O Drive não abriu a sessão de envio.');
  if (retomada) Object.assign(retomada, { url: sessao, tamanho: arquivo.size });
  return enviarEmPartes(sessao, arquivo, progresso);
}

const PARTE = 8 * 1024 * 1024; // múltiplo de 256 KB, como o Drive pede
const esperar = (ms) => new Promise((r) => setTimeout(r, ms));

/** Quantos bytes o Drive já recebeu nesta sessão (ou o arquivo pronto, se terminou). */
async function conferirSessao(sessao, total) {
  const r = await fetch(sessao, { method: 'PUT', headers: { 'Content-Range': `bytes */${total}` } });
  if (r.ok) return { pronto: await r.json() };
  if (r.status === 308) {
    const faixa = r.headers.get('Range');
    return { recebidos: faixa ? Number(faixa.split('-')[1]) + 1 : 0 };
  }
  if (r.status === 404 || r.status === 410) throw new ErroDrive('A sessão de envio expirou. Tente de novo: começa do zero, sem duplicar.');
  throw new ErroDrive(`O Drive não respondeu sobre o envio (${r.status}).`);
}

async function enviarEmPartes(sessao, arquivo, progresso) {
  const total = arquivo.size;
  let enviados = 0;
  let falhas = 0;
  try {
    const c = await conferirSessao(sessao, total);
    if (c.pronto) return c.pronto;
    enviados = c.recebidos;
  } catch (e) {
    if (e instanceof ErroDrive && /expirou/.test(e.message)) throw e;
    /* sessão nova: começa do zero */
  }
  while (enviados < total) {
    const fimParte = Math.min(enviados + PARTE, total);
    progresso(`Enviando ao Drive… ${Math.floor((enviados / total) * 100)}%`);
    try {
      const r = await fetch(sessao, { method: 'PUT', headers: { 'Content-Range': `bytes ${enviados}-${fimParte - 1}/${total}` }, body: arquivo.slice(enviados, fimParte) });
      if (r.ok) return r.json();
      if (r.status === 308) {
        const faixa = r.headers.get('Range');
        enviados = faixa ? Number(faixa.split('-')[1]) + 1 : fimParte; // sem o cabeçalho visível: a parte chegou
        falhas = 0;
        continue;
      }
      if (r.status === 404 || r.status === 410) throw new ErroDrive('A sessão de envio expirou. Tente de novo: começa do zero, sem duplicar.');
      if (r.status < 500 && r.status !== 429) throw new ErroDrive(`O envio parou (${r.status}). Tente de novo: o arquivo não será duplicado.`);
      throw new Error(`HTTP ${r.status}`);
    } catch (e) {
      if (e instanceof ErroDrive) throw e;
      falhas += 1;
      if (falhas > 5) throw new ErroDrive(`A internet caiu no meio do envio (${Math.floor((enviados / total) * 100)}% enviado). A gravação continua guardada: tente de novo, continua de onde parou.`);
      progresso(`Conexão instável, tentando de novo (${falhas}/5)…`);
      await esperar(1000 * 2 ** falhas);
      try {
        const c = await conferirSessao(sessao, total);
        if (c.pronto) return c.pronto;
        enviados = c.recebidos;
      } catch (e2) {
        if (e2 instanceof ErroDrive && /expirou/.test(e2.message)) throw e2;
      }
    }
  }
  const c = await conferirSessao(sessao, total);
  if (c.pronto) return c.pronto;
  throw new ErroDrive('O Drive não confirmou o fim do envio. Tente de novo: o arquivo não será duplicado.');
}

/** Move um arquivo para outra pasta (quando a classificação muda). */
export async function mover(arquivoId, novaPastaId) {
  const atual = await req(`${API}/${arquivoId}?fields=parents`);
  const remover = (atual.parents ?? []).join(',');
  return req(`${API}/${arquivoId}?addParents=${novaPastaId}&removeParents=${remover}&fields=id,webViewLink`, { method: 'PATCH' });
}

/** Confere se as pastas do Estúdio estão acessíveis (Configurações). */
export async function testar() {
  const r = await req(`${API}/${GOOGLE.pastas.medicina}?fields=id,name,capabilities(canAddChildren)`);
  if (!r.capabilities?.canAddChildren) throw new ErroDrive('Sem permissão de criar itens em 20-Medicina.');
  return r.name;
}

const imagens = new Map();
/** URL local de uma imagem do Drive (lida com o login), para mostrar na tela. */
export async function urlImagem(id) {
  if (!id) return '';
  if (/^(blob:|data:|https?:)/.test(id)) return id;
  if (!imagens.has(id)) {
    // Aluna convidada não tem o Drive da Catarina: a imagem vem pelo portal
    const lendo = google.ehAluna()
      ? chamarPortal('imagem', { id }).then((r) => `data:${r.tipo};base64,${r.base64}`)
      : req(`${API}/${id}?alt=media`, { bruto: true }).then(async (r) => URL.createObjectURL(await r.blob()));
    imagens.set(id, lendo.catch((e) => {
      imagens.delete(id);
      throw e;
    }));
  }
  return imagens.get(id);
}

/** Endereço local (blob) de qualquer arquivo do Drive, ex.: a gravação da aula para tocar num minuto. */
export const urlArquivo = (id) => urlImagem(id);

/** Link para abrir um arquivo do Drive pelo ID. */
export const linkDrive = (id) => (id ? `https://drive.google.com/file/d/${id}/view` : '');

/** Mostra as imagens marcadas com data-imagem-drive dentro de "el". */
export function mostrarImagens(el) {
  el.querySelectorAll('img[data-imagem-drive]').forEach(async (img) => {
    try {
      img.src = await urlImagem(img.dataset.imagemDrive);
    } catch {
      img.replaceWith(Object.assign(document.createElement('span'), { className: 'meta', textContent: 'Imagem no Drive (entre com Google para ver)' }));
    }
  });
}

/**
 * Compartilha um arquivo ou pasta com um e-mail (convite). Papel "reader":
 * pode ver e baixar, não pode editar nem excluir. O Google envia o e-mail.
 */
export async function compartilhar(id, email, mensagem) {
  const url = `${API}/${id}/permissions?sendNotificationEmail=true&emailMessage=${encodeURIComponent(mensagem)}&fields=id`;
  return req(url, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'user', role: 'reader', emailAddress: email }) });
}

/** Devolve a leitura de um arquivo a um e-mail, sem o Google mandar aviso. */
export async function darAcesso(id, email) {
  return req(`${API}/${id}/permissions?sendNotificationEmail=false&fields=id`, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ type: 'user', role: 'reader', emailAddress: email }) });
}

/**
 * Tira o acesso de um e-mail a um arquivo ou pasta (ex.: convidada que
 * virou aluna e não pode mais abrir a planilha). Devolve quantos tirou.
 */
export async function removerAcesso(id, email) {
  const { permissions = [] } = await req(`${API}/${id}/permissions?fields=permissions(id,emailAddress,role)`);
  const dela = permissions.filter((p) => String(p.emailAddress || '').toLowerCase() === email.toLowerCase() && p.role !== 'owner');
  for (const p of dela) await req(`${API}/${id}/permissions/${p.id}`, { method: 'DELETE', bruto: true });
  return dela.length;
}

// ── Ver, baixar, excluir e renomear (etapa das ideias de 25/11) ─────────

/** ID de um arquivo do Drive a partir do link (file/d/ID, open?id=ID, docs/d/ID). */
export function idDoLink(link) {
  const s = String(link ?? '');
  return s.match(/(?:drive|docs)\.google\.com\/(?:file|document|presentation|spreadsheets|forms)\/d\/([\w-]{10,})/)?.[1]
    ?? s.match(/drive\.google\.com\/(?:open|uc)\?(?:[^#]*&)?id=([\w-]{10,})/)?.[1] ?? '';
}

/** ID de vídeo do YouTube (watch?v=, youtu.be/, shorts/, embed/, live/). */
export function idYoutube(link) {
  return String(link ?? '').match(/(?:youtube\.com\/(?:watch\?(?:[^#]*&)?v=|shorts\/|embed\/|live\/)|youtu\.be\/)([\w-]{11})/)?.[1] ?? '';
}

/**
 * Como mostrar um material dentro do site: vídeo do YouTube, arquivo do
 * Drive (vídeo, PDF, imagem, documento) ou nada (abre em outra aba).
 * @returns {{tipo: 'youtube'|'drive'|'', url: string, driveId: string}}
 */
export function formaDeVer(material) {
  const yt = idYoutube(material.link);
  if (yt) return { tipo: 'youtube', url: `https://www.youtube-nocookie.com/embed/${yt}?rel=0&modestbranding=1`, driveId: '' };
  const id = material.driveId || idDoLink(material.link);
  if (!id) return { tipo: '', url: '', driveId: '' };
  const doc = String(material.link ?? '').match(/docs\.google\.com\/(document|presentation|spreadsheets)\/d\//)?.[1];
  return { tipo: 'drive', url: doc ? `https://docs.google.com/${doc}/d/${id}/preview` : `https://drive.google.com/file/d/${id}/preview`, driveId: id };
}

/**
 * Baixa um arquivo do Drive direto para o computador, sem abrir a pasta.
 * Arquivos grandes (gravações) vão pelo link de download do Google.
 */
export async function baixar(id, nomeSugerido = '') {
  if (google.ehAluna()) {
    // Sem o Drive no login: o próprio Google baixa (ela tem acesso de leitura ao arquivo)
    window.open(`https://drive.google.com/uc?export=download&id=${id}`, '_blank', 'noopener');
    return;
  }
  const meta = await req(`${API}/${id}?fields=name,size,mimeType`);
  if (/^application\/vnd\.google-apps/.test(meta.mimeType) || Number(meta.size) > 150 * 1024 * 1024) {
    window.open(`https://drive.google.com/uc?export=download&id=${id}`, '_blank', 'noopener');
    return;
  }
  const resp = await req(`${API}/${id}?alt=media`, { bruto: true });
  const url = URL.createObjectURL(await resp.blob());
  const a = Object.assign(document.createElement('a'), { href: url, download: meta.name || nomeSugerido || 'arquivo' });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}

/**
 * Lê um arquivo do Drive como Blob (Documentos/Apresentações do Google saem em PDF).
 * @returns {Promise<{nome: string, tipo: string, blob: Blob}>}
 */
export async function lerArquivo(id) {
  const meta = await req(`${API}/${id}?fields=name,size,mimeType`);
  if (/^application\/vnd\.google-apps\.(document|presentation|spreadsheet|drawing)/.test(meta.mimeType)) {
    const resp = await req(`${API}/${id}/export?mimeType=application/pdf`, { bruto: true });
    return { nome: `${meta.name}.pdf`, tipo: 'application/pdf', blob: await resp.blob() };
  }
  if (/^application\/vnd\.google-apps/.test(meta.mimeType)) throw new ErroDrive(`“${meta.name}” é um tipo do Google que não dá para baixar.`);
  const resp = await req(`${API}/${id}?alt=media`, { bruto: true });
  return { nome: meta.name, tipo: meta.mimeType, blob: await resp.blob() };
}

/** Manda para a lixeira do Drive (dá para recuperar por 30 dias no próprio Drive). */
export async function paraLixeira(id) {
  return req(`${API}/${id}?fields=id,trashed`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ trashed: true }) });
}

/** Procura uma pasta pelo nome dentro da pasta-mãe, sem criar. */
export async function acharPasta(nome, paiId) {
  const q = `name = '${aspas(nome)}' and '${paiId}' in parents and mimeType = '${PASTA}' and trashed = false`;
  const { files = [] } = await req(`${API}?q=${encodeURIComponent(q)}&fields=files(id)&pageSize=1`);
  return files[0]?.id ?? '';
}

/** Arquivos de uma pasta: [{id, name}], do mais antigo para o mais novo. */
export async function listarPasta(pastaId) {
  const q = `'${pastaId}' in parents and trashed = false`;
  return (await req(`${API}?q=${encodeURIComponent(q)}&fields=files(id,name)&orderBy=createdTime&pageSize=200`)).files ?? [];
}

/** Lê um arquivo .json do Drive. */
export const lerJson = async (id) => (await req(`${API}/${id}?alt=media`, { bruto: true })).json();

/** Renomeia um arquivo ou pasta (e opcionalmente troca de pasta-mãe). */
export async function renomear(id, novoNome, { novoPaiId = '' } = {}) {
  let mover = '';
  if (novoPaiId) {
    const atual = await req(`${API}/${id}?fields=parents`);
    mover = `&addParents=${novoPaiId}&removeParents=${(atual.parents ?? []).join(',')}`;
  }
  for (const k of [...cachePastas.keys()]) if (cachePastas.get(k) === id) cachePastas.delete(k);
  return req(`${API}/${id}?fields=id,name${mover}`, { method: 'PATCH', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ name: novoNome }) });
}

/** Nome atual de um arquivo. */
export const nomeDoArquivo = async (id) => (await req(`${API}/${id}?fields=name`)).name;
