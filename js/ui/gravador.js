// Gravador de áudio de aula: grava pelo microfone do navegador (sem
// aplicativo, sem custo) e anexa como material "Gravação de aula" no Drive,
// na pasta do assunto. Fica numa pílula flutuante: dá para navegar pelo site
// enquanto grava. Enquanto grava, a tela não apaga e o navegador avisa antes
// de fechar a aba.
//
// Método: a gravação sabe a aula e a sessão; cada dúvida escrita enquanto grava
// guarda o minuto (tempoGravacao). Interrupções detectáveis (microfone mudo,
// Safari em segundo plano ao trocar para o Goodnotes) ficam anotadas.
//
// Segurança: cada pedaço de 10 s vai também para o armazenamento do aparelho
// (gravacoesLocais.js). Se a internet cair, o envio falhar, a aba fechar ou o
// navegador travar, a gravação reaparece na próxima abertura, pronta para
// salvar. Arquivos grandes sobem em partes e continuam de onde pararam. Se o
// envio falhar, uma cópia é baixada no aparelho automaticamente.

import { esc } from '../util/texto.js';
import { formatoCurto } from '../util/datas.js';
import { icone } from './icones.js';
import { aviso } from './componentes.js';
import { abrirFormulario } from './formulario.js';
import { adicionar, novoId } from '../dados/dataSource.js';
import { marcarSessao } from '../dados/sessoes.js';
import { lembrarEnvio, esquecerEnvio } from '../dados/envios.js';
import { guardarArquivo, previaDestino } from '../dados/arquivos.js';
import { nomeCadeira } from '../dados/consultas.js';
import { assuntosDaCadeira } from '../regras/dominio.js';
import { guardarMeta, guardarParte, gravacoesGuardadas, montarAudio, apagarGravacao, pedirArmazenamentoFixo } from '../dados/gravacoesLocais.js';

let rec = null; // gravação atual
const TIPOS = ['audio/webm;codecs=opus', 'audio/mp4', 'audio/ogg;codecs=opus', 'audio/webm'];
const extensao = (tipo) => (/mp4/.test(tipo) ? 'm4a' : /ogg/.test(tipo) ? 'ogg' : 'webm');
const relogio = (ms) => {
  const s = Math.floor(ms / 1000);
  const h = Math.floor(s / 3600);
  const mm = String(Math.floor((s % 3600) / 60)).padStart(2, '0');
  const ss = String(s % 60).padStart(2, '0');
  return h ? `${h}:${mm}:${ss}` : `${mm}:${ss}`;
};
const decorridoDe = (r) => r.acumulado + (r.pausado ? 0 : Date.now() - r.inicioTrecho);
const decorrido = () => decorridoDe(rec);
const avisarMudou = () => window.dispatchEvent(new CustomEvent('codigom:gravacao'));

/** Estado da gravação (para o Modo Aula mostrar no cabeçalho). */
export function estadoGravacao() {
  if (!rec) return { ativa: false };
  return { ativa: !rec.blob, pronta: Boolean(rec.blob), pausado: rec.pausado, ms: rec.blob ? rec.acumulado : decorrido(), contexto: rec.contexto, interrupcoes: rec.interrupcoes.slice() };
}
/** Minuto atual da gravação em ms (null se não está gravando): vai junto com a dúvida. */
export const tempoGravacao = () => (rec && !rec.blob ? decorrido() : null);
/** Pausar/continuar e parar, também pelo Modo Aula. */
export const pausarGravacao = () => rec && !rec.blob && acoes.pausar();
export const pararGravacao = () => rec && !rec.blob && acoes.parar();

/** Anota interrupções que o navegador deixa perceber. */
function vigiarInterrupcoes(stream) {
  const anotar = (tipo) => {
    if (!rec || rec.blob) return;
    rec.interrupcoes.push({ ms: decorrido(), tipo });
    desenhar();
    avisarMudou();
  };
  stream.getAudioTracks().forEach((t) => {
    t.addEventListener('mute', () => anotar('microfone mudo'));
    t.addEventListener('ended', () => anotar('microfone desligado'));
  });
  rec.aoSumir = () => document.hidden && anotar('Safari em segundo plano');
  document.addEventListener('visibilitychange', rec.aoSumir);
}
const avisarSaida = (e) => {
  e.preventDefault();
  e.returnValue = '';
};

/** Começa a gravar. contexto = {cadeiraId, assunto, aulaId, sessaoId} da tela aberta. */
export async function gravarAudio(m, { cadeiraId = '', assunto = '', aulaId = '', sessaoId = '' } = {}) {
  if (rec) return aviso(rec.blob ? 'Há uma gravação esperando: salve ou descarte antes de começar outra.' : 'Já há uma gravação em andamento.');
  if (!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) return aviso('Este navegador não grava áudio. Use o Chrome, o Edge ou o Safari atualizados.');
  let stream;
  try {
    stream = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true } });
  } catch {
    return aviso('Não consegui usar o microfone. Permita o acesso ao microfone para o Código M e tente de novo.');
  }
  const tipo = TIPOS.find((t) => MediaRecorder.isTypeSupported(t)) ?? '';
  const mr = new MediaRecorder(stream, { ...(tipo ? { mimeType: tipo } : {}), audioBitsPerSecond: 48000 });
  rec = { m, contexto: { cadeiraId, assunto, aulaId, sessaoId }, mr, stream, partes: [], acumulado: 0, inicioTrecho: Date.now(), pausado: false, blob: null, inicio: m.hoje, interrupcoes: [], enviado: null,
    gid: novoId('G'), tipo: mr.mimeType || tipo || 'audio/webm', retomada: {}, copiaLocal: true, baixada: false };
  vigiarInterrupcoes(stream);
  pedirArmazenamentoFixo();
  const atual = rec;
  const criada = Date.now();
  const metaAtual = (estado) => ({ id: atual.gid, criada, contexto: atual.contexto, tipo: atual.tipo, inicio: atual.inicio, acumulado: atual.blob ? atual.acumulado : decorridoDe(atual), interrupcoes: atual.interrupcoes, estado });
  guardarMeta(metaAtual('gravando')).catch(() => (atual.copiaLocal = false));
  // Trava enquanto esta aba grava: outra aba não "recupera" uma gravação em andamento
  navigator.locks?.request(`codigom-grav-${atual.gid}`, () => new Promise((solta) => (atual.soltarTrava = solta))).catch(() => {});
  mr.ondataavailable = (e) => {
    if (!e.data.size || rec !== atual) return;
    const i = atual.partes.push(e.data) - 1;
    guardarParte(atual.gid, i, e.data)
      .then(() => guardarMeta(metaAtual(atual.blob ? 'pronta' : 'gravando')))
      .catch(() => (atual.copiaLocal = false));
  };
  mr.onstop = () => {
    if (!rec) return;
    rec.blob = new Blob(rec.partes, { type: rec.tipo });
    rec.soltarTrava?.();
    guardarMeta({ ...metaAtual('pronta'), acumulado: rec.acumulado }).catch(() => {});
    rec.stream.getTracks().forEach((t) => t.stop());
    document.removeEventListener('visibilitychange', rec.aoSumir);
    soltarTela();
    window.removeEventListener('beforeunload', avisarSaida);
    desenhar();
    salvar();
  };
  mr.start(10_000); // entrega um pedaço a cada 10 s
  window.addEventListener('beforeunload', avisarSaida);
  manterTelaAcesa();
  desenhar();
  avisarMudou();
  rec.timer = setInterval(() => {
    const t = document.querySelector('.gravador-tempo');
    if (t && rec && !rec.blob) t.textContent = relogio(decorrido());
  }, 500);
}

async function manterTelaAcesa() {
  try {
    rec.trava = await navigator.wakeLock?.request('screen');
  } catch {
    /* sem suporte: tudo bem */
  }
}
function soltarTela() {
  rec?.trava?.release?.().catch(() => {});
}

function desenhar() {
  let el = document.querySelector('.gravador');
  if (!rec) return el?.remove();
  if (!el) {
    el = document.createElement('div');
    el.className = 'gravador';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Gravação de áudio');
    document.body.appendChild(el);
  }
  const onde = [nomeCadeira(rec.m, rec.contexto.cadeiraId), rec.contexto.assunto].filter(Boolean).join(' · ');
  el.classList.toggle('pausado', rec.pausado);
  el.classList.toggle('pronto', Boolean(rec.blob));
  const ultimaInterrupcao = rec.interrupcoes.at(-1);
  const interrupcao = ultimaInterrupcao ? ` · ${esc(ultimaInterrupcao.tipo)} em ${relogio(ultimaInterrupcao.ms)}` : '';
  el.innerHTML = rec.blob
    ? `<span class="gravador-icone">${icone('gravacao', 'ic-mini')}</span>
       <span class="gravador-info"><b>${rec.recuperada ? 'Gravação recuperada' : 'Gravação pronta'} · ${relogio(rec.acumulado)}</b><small>${esc(onde || 'sem assunto')}${interrupcao}${rec.copiaLocal ? ' · guardada neste aparelho' : ''}</small></span>
       <button class="btn btn-principal" data-grav="salvar">Salvar</button>
       <button class="btn" data-grav="baixar" title="Guardar uma cópia no aparelho (se o envio falhar)">Baixar</button>
       <button class="btn" data-grav="descartar">Descartar</button>`
    : `<span class="gravador-ponto" aria-hidden="true"></span>
       <span class="gravador-info"><b class="gravador-tempo">${relogio(decorrido())}</b><small>${rec.pausado ? 'pausado' : 'gravando'}${onde ? ` · ${esc(onde)}` : ''}${interrupcao}${rec.copiaLocal ? '' : ' · sem cópia no aparelho'}</small></span>
       <button class="btn" data-grav="pausar">${rec.pausado ? 'Continuar' : 'Pausar'}</button>
       <button class="btn btn-principal" data-grav="parar">Parar</button>`;
  el.querySelectorAll('[data-grav]').forEach((b) => b.addEventListener('click', () => acoes[b.dataset.grav]()));
}

const acoes = {
  pausar() {
    if (rec.pausado) {
      rec.mr.resume();
      rec.inicioTrecho = Date.now();
    } else {
      rec.mr.pause();
      rec.acumulado += Date.now() - rec.inicioTrecho;
    }
    rec.pausado = !rec.pausado;
    desenhar();
    avisarMudou();
  },
  parar() {
    if (!rec.pausado) rec.acumulado += Date.now() - rec.inicioTrecho;
    rec.pausado = true;
    clearInterval(rec.timer);
    rec.mr.stop(); // onstop monta o arquivo e abre "Salvar"
  },
  salvar: () => salvar(),
  baixar() {
    rec.baixada = true;
    const url = URL.createObjectURL(rec.blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: `gravacao-${rec.inicio}.${extensao(rec.blob.type)}` });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  },
  descartar() {
    if (!confirm('Descartar esta gravação? Ela não foi salva no Drive e sai também deste aparelho.')) return;
    apagarGravacao(rec.gid);
    rec = null;
    desenhar();
    avisarMudou();
    setTimeout(() => recuperarGravacoes(), 300);
  },
};

/** Formulário para guardar a gravação como material do assunto. */
function salvar() {
  const { m, contexto, blob, interrupcoes } = rec;
  const url = URL.createObjectURL(blob);
  const titulo = `Gravação ${contexto.assunto || nomeCadeira(m, contexto.cadeiraId) || 'de aula'} ${formatoCurto(rec.inicio)}`;
  abrirFormulario({
    titulo: 'Salvar gravação',
    intro: `${relogio(rec.acumulado)} de áudio. Ouça antes, se quiser. Fechar esta janela não apaga: a gravação continua no canto da tela até você salvar ou descartar.`,
    campos: [
      { nome: 'titulo', rotulo: 'Título', valor: titulo, obrigatorio: true, largo: true },
      { nome: 'cadeira_id', rotulo: 'Cadeira', tipo: 'select', obrigatorio: true, valor: contexto.cadeiraId,
        opcoes: [{ valor: '', texto: '— escolha —' }, ...m.cadeiras.map((c) => ({ valor: c.id, texto: nomeCadeira(m, c.id) }))] },
      { nome: 'assunto', rotulo: 'Assunto', valor: contexto.assunto, largo: true, dependeDe: 'cadeira_id', sugestoes: (cad) => (cad ? assuntosDaCadeira(m, cad) : []) },
      { nome: 'obs', rotulo: 'Observação', tipo: 'textarea', largo: true,
        valor: interrupcoes.length ? `Interrupções detectadas: ${interrupcoes.map((i) => `${i.tipo} em ${relogio(i.ms)}`).join('; ')}.` : '' },
    ],
    previa: (v) => (v.cadeira_id ? previaDestino(m, { cadeiraId: v.cadeira_id, assunto: v.assunto }) : ''),
    textoBotao: 'Salvar no Drive',
    aoSalvar: async (v, progresso) => {
      const arquivo = new File([blob], `gravacao.${extensao(blob.type)}`, { type: blob.type });
      // Já enviado numa tentativa anterior (a planilha falhou): não reenvia
      let r;
      try {
        r = rec.enviado ?? (rec.enviado = await guardarArquivo(m, arquivo, { cadeiraId: v.cadeira_id, assunto: v.assunto, tipo: 'Gravacao de aula', progresso, retomada: rec.retomada }));
      } catch (e) {
        // Falhou: a gravação continua no aparelho; baixa uma cópia uma vez, por garantia
        if (!rec.baixada) acoes.baixar();
        throw new Error(`${e.message} A gravação continua guardada${rec.copiaLocal ? ' neste aparelho (reaparece se fechar a página)' : ''} e uma cópia foi baixada. Tente “Salvar no Drive” de novo quando a internet voltar.`);
      }
      const id = rec.materialId ?? (rec.materialId = novoId('M'));
      const linha = {
        id, criado: m.hoje, cadeira_id: v.cadeira_id, assunto: v.assunto, tipo: 'Gravação de aula', titulo: v.titulo,
        link: r.simulado ? r.id : r.link, origem: 'Minha', obs: v.obs, drive_id: r.simulado ? '' : r.id, hash: r.hash ?? '', nome_original: arquivo.name,
        aula_ids: contexto.aulaId || '', sessao_id: contexto.sessaoId || '', proveniencia: 'estudante',
      };
      if (!r.simulado) lembrarEnvio({ driveId: r.id, aba: 'Materiais', linha, titulo: v.titulo });
      await adicionar('Materiais', linha);
      if (!r.simulado) esquecerEnvio(r.id);
      if (contexto.sessaoId) await marcarSessao(m, contexto.sessaoId, { audio_material_id: id }).catch(() => {});
      await apagarGravacao(rec.gid);
      rec = null;
      desenhar();
      avisarMudou();
      setTimeout(() => recuperarGravacoes(), 300);
      aviso(r.simulado ? 'Gravação salva só nesta sessão (simulação).' : `Gravação enviada ao Drive: ${r.destino}`);
    },
  });
  // Player para ouvir antes (inserido uma vez: a prévia do formulário se redesenha a cada tecla)
  const player = Object.assign(document.createElement('audio'), { controls: true, src: url, className: 'gravador-previa' });
  document.querySelector('.modal .formulario')?.prepend(player);
}

/**
 * Gravações que ficaram no aparelho (página fechada, internet caiu, envio
 * falhou): reaparecem na pílula, uma de cada vez, prontas para salvar.
 */
let modeloRecuperacao = null;
export async function recuperarGravacoes(m = modeloRecuperacao) {
  if (m) modeloRecuperacao = m;
  if (rec || !modeloRecuperacao) return;
  // Ignora uma gravação que outra aba está fazendo agora
  const emUso = new Set(((await navigator.locks?.query?.().catch(() => null))?.held ?? []).map((l) => l.name));
  const lista = (await gravacoesGuardadas()).filter((g) => !emUso.has(`codigom-grav-${g.id}`));
  for (const g of lista) {
    const blob = await montarAudio(g.id, g.tipo).catch(() => null);
    if (!blob?.size) {
      await apagarGravacao(g.id);
      continue;
    }
    if (rec) return;
    rec = {
      m: modeloRecuperacao, contexto: g.contexto ?? {}, blob, tipo: g.tipo, acumulado: g.acumulado || 0, pausado: true, inicio: g.inicio || modeloRecuperacao.hoje,
      interrupcoes: [...(g.interrupcoes ?? []), ...(g.estado === 'gravando' ? [{ ms: g.acumulado || 0, tipo: 'página fechada durante a gravação' }] : [])],
      enviado: null, gid: g.id, retomada: {}, copiaLocal: true, baixada: false, recuperada: true, partes: [],
    };
    desenhar();
    avisarMudou();
    aviso(`Encontrei uma gravação de ${relogio(rec.acumulado)} que não chegou ao Drive. Ela está no canto da tela: salve ou baixe.`);
    return;
  }
}
