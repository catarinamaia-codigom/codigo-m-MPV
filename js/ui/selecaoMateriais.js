// Selecionar vários materiais: baixar tudo num PDF só (PDFs e imagens, na
// ordem da seleção) ou num ZIP com os arquivos separados, e copiar os links
// (com cadeira e assunto) para levar a uma IA que lê o seu Drive.

import { esc } from '../util/texto.js';
import { icone } from './icones.js';
import { aviso, abrirModal, fecharModal, copiar } from './componentes.js';
import { lerArquivo, formaDeVer } from '../dados/drive.js';
import { nomeCadeira } from '../dados/consultas.js';
import { emSimulacao } from '../dados/dataSource.js';

let ativa = false;
const escolhidos = new Map(); // id -> material
let modelo = null;

export const selecaoAtiva = () => ativa;
export const estaEscolhido = (id) => escolhidos.has(id);

/** Liga/desliga o modo de seleção (redesenha a tela pela mudança de dados). */
export function alternarSelecao(m) {
  modelo = m;
  ativa = !ativa;
  if (!ativa) escolhidos.clear();
  desenharBarra();
  window.dispatchEvent(new CustomEvent('codigom:dados-mudaram'));
}

/** Caixinha de seleção de um material (só no modo de seleção). */
export function caixaSelecao(x) {
  if (!ativa || x.virtual) return '';
  return `<label class="sel-material" title="Selecionar"><input type="checkbox" data-selecionar="${esc(x.id)}" ${escolhidos.has(x.id) ? 'checked' : ''} aria-label="Selecionar ${esc(x.titulo)}"></label>`;
}

export function ligarSelecao(el, m) {
  modelo = m;
  el.querySelectorAll('[data-selecionar]').forEach((cb) => cb.addEventListener('change', () => {
    const x = m.materiais.find((y) => y.id === cb.dataset.selecionar);
    if (cb.checked && x) escolhidos.set(x.id, x);
    else escolhidos.delete(cb.dataset.selecionar);
    desenharBarra();
  }));
  el.querySelectorAll('[data-modo-selecao]').forEach((b) => b.addEventListener('click', (e) => {
    e.preventDefault();
    e.stopPropagation();
    alternarSelecao(m);
  }));
  desenharBarra();
}

function desenharBarra() {
  let barra = document.querySelector('.barra-selecao');
  if (!ativa) return barra?.remove();
  if (!barra) {
    barra = document.createElement('div');
    barra.className = 'barra-selecao';
    barra.setAttribute('role', 'region');
    barra.setAttribute('aria-label', 'Materiais selecionados');
    document.body.appendChild(barra);
  }
  const n = escolhidos.size;
  barra.innerHTML = `<b>${n} selecionado${n === 1 ? '' : 's'}</b>
    <button class="btn btn-principal" data-sel="baixar" ${n ? '' : 'disabled'}>${icone('baixar', 'ic-mini')} Baixar</button>
    <button class="btn" data-sel="links" ${n ? '' : 'disabled'} title="Copia os links com cadeira e assunto, para colar numa IA que lê o seu Drive">${icone('copiar', 'ic-mini')} Copiar links</button>
    <button class="btn" data-sel="limpar" ${n ? '' : 'disabled'}>Limpar</button>
    <button class="btn" data-sel="sair">${icone('fechar', 'ic-mini')} Sair da seleção</button>`;
  barra.querySelector('[data-sel="baixar"]').addEventListener('click', perguntarFormato);
  barra.querySelector('[data-sel="links"]').addEventListener('click', copiarLinks);
  barra.querySelector('[data-sel="limpar"]').addEventListener('click', () => {
    escolhidos.clear();
    window.dispatchEvent(new CustomEvent('codigom:dados-mudaram'));
  });
  barra.querySelector('[data-sel="sair"]').addEventListener('click', () => alternarSelecao(modelo));
}

/** Texto com os links: "Título (tipo) · Cadeira · Assunto: link". */
export function textoLinks(m, itens) {
  return itens.map((x) => `- ${x.titulo} (${x.tipo}) · ${nomeCadeira(m, x.cadeiraId)}${x.assunto ? ` · ${x.assunto}` : ''}: ${x.link || '(sem link)'}`).join('\n');
}

async function copiarLinks() {
  const itens = [...escolhidos.values()];
  const texto = `Materiais do meu Google Drive (Código M), para você ler e usar como base:\n${textoLinks(modelo, itens)}`;
  await copiar(texto, `${itens.length} link(s) copiados com cadeira e assunto.`);
}

function perguntarFormato() {
  const itens = [...escolhidos.values()];
  const comArquivo = itens.filter((x) => formaDeVer(x).driveId || x.driveId);
  abrirModal('Baixar materiais', `<div class="baixar-varios">
    <p class="meta">${comArquivo.length} de ${itens.length} têm arquivo no Drive${comArquivo.length < itens.length ? ' (os que são só link ficam de fora; use “Copiar links”)' : ''}.</p>
    <button class="caminho" data-formato="pdf">${icone('arquivo')}<span><b>Um PDF só</b><small>junta PDFs, slides do Google e imagens na ordem em que você selecionou</small></span></button>
    <button class="caminho" data-formato="zip">${icone('materiais')}<span><b>ZIP com os arquivos separados</b><small>cada arquivo como está no Drive</small></span></button>
    <p class="baixar-progresso meta" aria-live="polite"></p></div>`);
  document.querySelectorAll('.modal [data-formato]').forEach((b) => b.addEventListener('click', async () => {
    const prog = document.querySelector('.modal .baixar-progresso');
    document.querySelectorAll('.modal [data-formato]').forEach((x) => (x.disabled = true));
    try {
      await baixarVarios(comArquivo, b.dataset.formato, (t) => (prog.textContent = t));
      fecharModal();
    } catch (e) {
      prog.textContent = e.message;
      document.querySelectorAll('.modal [data-formato]').forEach((x) => (x.disabled = false));
    }
  }));
}

const salvarArquivo = (blob, nome) => {
  const url = URL.createObjectURL(blob);
  const a = Object.assign(document.createElement('a'), { href: url, download: nome });
  document.body.appendChild(a);
  a.click();
  a.remove();
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
};
const nomeSeguro = (t) => String(t).replace(/[\\/:*?"<>|]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, 120) || 'arquivo';

async function baixarVarios(itens, formato, progresso) {
  if (!itens.length) throw new Error('Nenhum dos selecionados tem arquivo no Drive.');
  if (emSimulacao()) throw new Error('No modo simulação não há arquivos no Drive para baixar.');
  const arquivos = [];
  const pulados = [];
  for (const [i, x] of itens.entries()) {
    progresso(`Baixando ${i + 1} de ${itens.length}: ${x.titulo}…`);
    try {
      arquivos.push({ x, ...(await lerArquivo(x.driveId || formaDeVer(x).driveId)) });
    } catch (e) {
      pulados.push(`${x.titulo} (${e.message})`);
    }
  }
  const hoje = new Date().toISOString().slice(0, 10);
  if (formato === 'zip') {
    progresso('Montando o ZIP…');
    const { zipSync } = await import('../vendor/fflate.mjs');
    const conteudo = {};
    for (const a of arquivos) {
      let nome = nomeSeguro(a.nome);
      for (let n = 2; conteudo[nome]; n++) nome = nomeSeguro(a.nome).replace(/(\.[^.]+)?$/, ` (${n})$1`);
      conteudo[nome] = [new Uint8Array(await a.blob.arrayBuffer()), { level: 0 }];
    }
    salvarArquivo(new Blob([zipSync(conteudo)], { type: 'application/zip' }), `Codigo M - materiais ${hoje}.zip`);
  } else {
    progresso('Juntando num PDF…');
    const { PDFDocument } = await import('../vendor/pdf-lib.esm.min.js');
    const final = await PDFDocument.create();
    for (const a of arquivos) {
      const bytes = new Uint8Array(await a.blob.arrayBuffer());
      try {
        if (/pdf/i.test(a.tipo) || /\.pdf$/i.test(a.nome)) {
          const doc = await PDFDocument.load(bytes, { ignoreEncryption: true });
          (await final.copyPages(doc, doc.getPageIndices())).forEach((pg) => final.addPage(pg));
        } else if (/image\/(png|jpe?g)/i.test(a.tipo)) {
          const img = /png/i.test(a.tipo) ? await final.embedPng(bytes) : await final.embedJpg(bytes);
          const escala = Math.min(1, 595 / img.width, 842 / img.height);
          const pg = final.addPage([595, 842]); // A4
          const w = img.width * escala;
          const h = img.height * escala;
          pg.drawImage(img, { x: (595 - w) / 2, y: (842 - h) / 2, width: w, height: h });
        } else pulados.push(`${a.x.titulo} (não é PDF nem imagem: vá pelo ZIP)`);
      } catch (e) {
        pulados.push(`${a.x.titulo} (${e.message})`);
      }
    }
    if (!final.getPageCount()) throw new Error(`Nada para juntar. ${pulados.join('; ')}`);
    salvarArquivo(new Blob([await final.save()], { type: 'application/pdf' }), `Codigo M - materiais ${hoje}.pdf`);
  }
  aviso(pulados.length ? `Pronto, mas ficaram de fora: ${pulados.join('; ')}` : 'Pronto: download iniciado.');
}
