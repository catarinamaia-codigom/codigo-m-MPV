// Guarda um arquivo escolhido no Código M no lugar certo do Drive.
// No modo simulação o arquivo fica só nesta aba (nada vai ao Drive).

import { emSimulacao, viaPortal } from './dataSource.js';
import { chamarPortal, urlPortal } from './portal.js';
import * as google from './google.js';
import { destino, textoDestino, garantirCaminho, garantirPasta, enviar, hashArquivo, mover, acharPasta, renomear, nomeDoArquivo, bloco } from './drive.js';
import { GOOGLE } from '../config.js';
import { cadeiraPorId, moduloPorId, periodoCadeira } from './consultas.js';
import { nomeArquivo } from '../util/texto.js';

const nomeBase = (m, id) => cadeiraPorId(m, id)?.nome ?? moduloPorId(m, id)?.nome ?? '';

/** Destino de um item (para a prévia e para o envio). */
export function destinoDe(m, { cadeiraId, assunto = '', categoria = 'material', origem = 'Minha' }) {
  return destino({ periodo: periodoCadeira(m, cadeiraId), cadeira: nomeBase(m, cadeiraId), assunto, categoria, origem });
}

/** HTML curto da prévia do destino, mostrado nos formulários. */
export function previaDestino(m, opcoes) {
  if (!opcoes.cadeiraId) return '<span class="meta">Escolha a cadeira para ver onde o arquivo vai ficar.</span>';
  const d = destinoDe(m, opcoes);
  if (viaPortal()) {
    const privado = ['duvida', 'cartao', 'questao'].includes(opcoes.categoria);
    return `<span class="previa-destino">Vai para o Drive da Catarina (dona do Código M)${privado ? ', numa pasta só sua' : `: <code>${textoDestino(d)}</code>`}</span>`;
  }
  const aviso = emSimulacao()
    ? ' <em>(simulação: não vai ao Drive)</em>'
    : google.temDrive() ? '' : ' <em class="alerta-texto">(falta a permissão do Drive no login)</em>';
  return `<span class="previa-destino">Vai para <code>${textoDestino(d)}</code>${aviso}</span>`;
}

/**
 * Envia o arquivo e devolve {id, link, nome, hash, destino}. Só retorna
 * depois que o Drive devolve o ID real.
 */
export async function guardarArquivo(m, arquivo, { cadeiraId, assunto = '', categoria = 'material', origem = 'Minha', tipo = 'Arquivo', data, sufixo = '', progresso = () => {}, retomada = null }) {
  if (!arquivo) return null;
  const ext = (arquivo.name.match(/\.([a-z0-9]+)$/i)?.[1] || arquivo.type.split('/')[1] || 'bin').toLowerCase();
  const nome = nomeArquivo({
    periodo: periodoCadeira(m, cadeiraId), tipo, cadeira: nomeBase(m, cadeiraId), assunto: assunto || 'Sem assunto',
    data: data || m.hoje, aluna: viaPortal() ? primeiroNome(m) : m.config.aluna, ext,
  }).replace(/\.[^.]+$/, (e) => (sufixo ? ` [${sufixo}]${e}` : e));
  if (emSimulacao()) return { id: URL.createObjectURL(arquivo), link: '', nome, hash: '', destino: 'simulação', simulado: true };
  if (viaPortal()) return enviarComoAluna(m, arquivo, { nome, cadeiraId, assunto, categoria, origem, tipo, progresso });
  if (!google.temDrive()) {
    throw new Error('Para guardar arquivos no Drive, saia e entre com Google de novo, marcando a permissão do Drive. Enquanto isso, você pode colar um link.');
  }
  progresso('Conferindo…');
  const hash = await hashArquivo(arquivo);
  const d = destinoDe(m, { cadeiraId, assunto, categoria, origem });
  progresso('Criando pastas…');
  const pastaId = await garantirCaminho(d);
  progresso('Enviando ao Drive…');
  const r = await enviar(arquivo, { pastaId, nome, hash, descricao: `Código M · ${arquivo.name}`, retomada, progresso });
  if (!r?.id) throw new Error('O Drive não confirmou o envio. Tente de novo.');
  return { id: r.id, link: r.webViewLink, nome: r.name, hash, destino: textoDestino(d), jaExistia: r.jaExistia };
}

/** Move o arquivo de um material quando a cadeira, o assunto ou a origem mudam. */
export async function reclassificar(m, driveId, opcoes) {
  if (!driveId || emSimulacao() || !google.temDrive()) return null;
  const pastaId = await garantirCaminho(destinoDe(m, opcoes));
  return mover(driveId, pastaId);
}

const primeiroNome = (m) => String(m.quem?.nome || google.emailAtual()).split(/[\s@]/)[0];

/**
 * Aluna convidada: o arquivo vai pelo portal e nasce no Drive da Catarina
 * (dona). Quem registra a linha (material, dúvida…) é a tela, pelo portal.
 */
async function enviarComoAluna(m, arquivo, { nome, cadeiraId, assunto, categoria, origem, tipo, progresso }) {
  if (arquivo.size > 35 * 1024 * 1024) throw new Error('Arquivo maior que 35 MB. Envie um arquivo menor ou cole um link.');
  progresso('Preparando…');
  const hash = await hashArquivo(arquivo);
  const d = destinoDe(m, { cadeiraId, assunto, categoria, origem });
  progresso('Enviando ao Drive da Catarina…');
  const r = await chamarPortal('enviar', {
    registrar: false, arquivo: await paraBase64(arquivo), tipoMime: arquivo.type, nomeArquivo: nome, nomeOriginal: arquivo.name, hash,
    cadeiraId, cadeira: nomeBase(m, cadeiraId), assunto, tipo, categoria, raiz: d.raiz, pastas: d.pastas,
  });
  if (!r.id) throw new Error('O Drive não confirmou o envio. Tente de novo.');
  return { id: r.id, link: r.link, nome: r.nome, hash, destino: 'Drive da Catarina' };
}

/** Papel de quem entrou: 'dona', 'aluna', 'leitura' ou 'colaboradora' (aba Convites). */
export function papelAtual(m) {
  if (m.quem?.papel === 'aluna') return { papel: 'aluna', sigla: m.quem.sigla || 'A', nome: m.quem.nome || google.emailAtual() };
  const email = google.emailAtual();
  const c = email && m.convites.find((x) => x.email === email);
  return c ? { papel: c.papel === 'colaboradora' ? 'colaboradora' : 'leitura', sigla: c.sigla || 'C', nome: c.nome || email } : { papel: 'dona' };
}

const paraBase64 = (arquivo) =>
  new Promise((ok, erro) => {
    const r = new FileReader();
    r.onload = () => ok(String(r.result).split(',')[1]);
    r.onerror = () => erro(new Error('Não consegui ler o arquivo.'));
    r.readAsDataURL(arquivo);
  });

/**
 * Colaboradora: envia pela caixa de envio (script na conta da Catarina).
 * O arquivo nasce no Drive da Catarina, com a sigla no início do nome.
 */
export async function enviarPelaCaixa(m, arquivo, { cadeiraId, assunto = '', tipo = 'Arquivo', titulo = '', obs = '', progresso = () => {} }) {
  const caixa = viaPortal() ? urlPortal() : m.config.caixaUrl;
  if (!caixa) throw new Error('A caixa de envio ainda não foi ligada pela Catarina (Configurações).');
  if (arquivo.size > 35 * 1024 * 1024) throw new Error('Arquivo maior que 35 MB. Envie um arquivo menor.');
  progresso('Preparando…');
  const hash = await hashArquivo(arquivo);
  const ext = (arquivo.name.match(/\.([a-z0-9]+)$/i)?.[1] || 'bin').toLowerCase();
  const p = papelAtual(m);
  const nomeArq = nomeArquivo({ periodo: periodoCadeira(m, cadeiraId), tipo, cadeira: nomeBase(m, cadeiraId), assunto: assunto || 'Sem assunto', data: m.hoje, aluna: p.nome.split(/[\s@]/)[0], ext });
  progresso('Enviando…');
  const resp = await fetch(caixa, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      token: google.tokenAtual(), arquivo: await paraBase64(arquivo), tipoMime: arquivo.type, nomeArquivo: nomeArq, nomeOriginal: arquivo.name,
      hash, cadeiraId, cadeira: nomeBase(m, cadeiraId), assunto, tipo, titulo, obs,
    }),
  });
  const r = await resp.json().catch(() => ({ ok: false, erro: 'A caixa de envio não respondeu.' }));
  if (!r.ok) throw new Error(r.erro || 'Não enviou.');
  return r;
}

/**
 * Acompanha no Drive a troca de nome (ou de cadeira) de um assunto:
 * renomeia/move a pasta Conhecimento/[Cadeira]/[Assunto] e troca os blocos
 * [Cadeira] e [Assunto] no nome dos arquivos. Se a pasta de destino já
 * existir, move os arquivos um a um para lá.
 * @param itens [{id, categoria, origem}] arquivos do assunto (materiais e prints)
 * @returns {Promise<string>} resumo do que foi feito
 */
export async function renomearAssuntoNoDrive(m, { de, para, itens }) {
  if (emSimulacao()) return 'simulação: nada foi mudado no Drive';
  if (!google.temDrive()) return 'sem permissão do Drive: pastas e arquivos ficaram como estavam';
  const raiz = GOOGLE.pastas.conhecimento;
  const [cadAntiga, assAntigo] = destinoDe(m, { cadeiraId: de.cadeiraId, assunto: de.assunto }).pastas;
  const [cadNova, assNovo] = destinoDe(m, { cadeiraId: para.cadeiraId, assunto: para.assunto }).pastas;
  let pastas = 0;
  let movidos = 0;
  let renomeados = 0;

  const idCadAntiga = await acharPasta(cadAntiga, raiz);
  const pastaAntiga = idCadAntiga ? await acharPasta(assAntigo, idCadAntiga) : '';
  if (pastaAntiga) {
    const idCadNova = cadNova === cadAntiga ? idCadAntiga : await garantirPasta(cadNova, raiz);
    const jaExiste = await acharPasta(assNovo, idCadNova);
    if (!jaExiste) {
      await renomear(pastaAntiga, assNovo, { novoPaiId: idCadNova !== idCadAntiga ? idCadNova : '' });
      pastas++;
    } else {
      for (const it of itens) {
        await reclassificar(m, it.id, { cadeiraId: para.cadeiraId, assunto: para.assunto, categoria: it.categoria, origem: it.origem });
        movidos++;
      }
    }
  } else {
    // Sem pasta antiga (arquivos soltos): leva cada um para o lugar novo
    for (const it of itens) {
      await reclassificar(m, it.id, { cadeiraId: para.cadeiraId, assunto: para.assunto, categoria: it.categoria, origem: it.origem });
      movidos++;
    }
  }

  // Nomes dos arquivos: troca os blocos [Cadeira] e [Assunto]
  const trocas = [[bloco(de.assunto), bloco(para.assunto)], [bloco(nomeBase(m, de.cadeiraId)), bloco(nomeBase(m, para.cadeiraId))]].filter(([a, b]) => a !== b);
  for (const it of itens) {
    const nome = await nomeDoArquivo(it.id);
    const novo = trocas.reduce((n, [a, b]) => n.split(a).join(b), nome);
    if (novo !== nome) {
      await renomear(it.id, novo);
      renomeados++;
    }
  }
  return [pastas && 'pasta renomeada', movidos && `${movidos} arquivo(s) movido(s)`, renomeados && `${renomeados} arquivo(s) renomeado(s)`].filter(Boolean).join(', ') || 'nada a mudar no Drive';
}
