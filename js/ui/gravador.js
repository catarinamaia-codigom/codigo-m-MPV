// Gravador de áudio de aula: grava pelo microfone do navegador (sem
// aplicativo, sem custo) e anexa como material "Gravação de aula" no Drive,
// na pasta do assunto. Fica numa pílula flutuante: dá para navegar pelo site
// enquanto grava. Enquanto grava, a tela não apaga e o navegador avisa antes
// de fechar a aba.
//
// Método: a gravação sabe a aula e a sessão; cada dúvida escrita enquanto grava
// guarda o minuto (tempoGravacao). Interrupções detectáveis (microfone mudo,
// Safari em segundo plano ao trocar para o Goodnotes) ficam anotadas. Se o
// envio falhar, dá para baixar o áudio e tentar de novo sem reenviar.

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
const decorrido = () => rec.acumulado + (rec.pausado ? 0 : Date.now() - rec.inicioTrecho);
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
  rec = { m, contexto: { cadeiraId, assunto, aulaId, sessaoId }, mr, stream, partes: [], acumulado: 0, inicioTrecho: Date.now(), pausado: false, blob: null, inicio: m.hoje, interrupcoes: [], enviado: null };
  vigiarInterrupcoes(stream);
  mr.ondataavailable = (e) => e.data.size && rec?.partes.push(e.data);
  mr.onstop = () => {
    if (!rec) return;
    rec.blob = new Blob(rec.partes, { type: mr.mimeType || tipo || 'audio/webm' });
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
       <span class="gravador-info"><b>Gravação pronta · ${relogio(rec.acumulado)}</b><small>${esc(onde || 'sem assunto')}${interrupcao}</small></span>
       <button class="btn btn-principal" data-grav="salvar">Salvar</button>
       <button class="btn" data-grav="baixar" title="Guardar uma cópia no aparelho (se o envio falhar)">Baixar</button>
       <button class="btn" data-grav="descartar">Descartar</button>`
    : `<span class="gravador-ponto" aria-hidden="true"></span>
       <span class="gravador-info"><b class="gravador-tempo">${relogio(decorrido())}</b><small>${rec.pausado ? 'pausado' : 'gravando'}${onde ? ` · ${esc(onde)}` : ''}${interrupcao}</small></span>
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
    const url = URL.createObjectURL(rec.blob);
    const a = Object.assign(document.createElement('a'), { href: url, download: `gravacao-${rec.inicio}.${extensao(rec.blob.type)}` });
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
  },
  descartar() {
    if (!confirm('Descartar esta gravação? Ela não foi salva.')) return;
    rec = null;
    desenhar();
    avisarMudou();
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
      const r = rec.enviado ?? (rec.enviado = await guardarArquivo(m, arquivo, { cadeiraId: v.cadeira_id, assunto: v.assunto, tipo: 'Gravacao de aula', progresso }));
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
      rec = null;
      desenhar();
      avisarMudou();
      aviso(r.simulado ? 'Gravação salva só nesta sessão (simulação).' : `Gravação enviada ao Drive: ${r.destino}`);
    },
  });
  // Player para ouvir antes (inserido uma vez: a prévia do formulário se redesenha a cada tecla)
  const player = Object.assign(document.createElement('audio'), { controls: true, src: url, className: 'gravador-previa' });
  document.querySelector('.modal .formulario')?.prepend(player);
}
