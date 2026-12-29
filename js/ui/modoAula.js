// Modo aula: painel fixo para anotar várias dúvidas seguidas enquanto assiste
// (dúvida e tentativa lado a lado). Ctrl/⌘ + Enter salva e já abre a próxima.
// Convive com o visualizador (dúvidas ao lado do vídeo ou embaixo, à escolha)
// e continua aberto ao trocar de tela.

import { esc } from '../util/texto.js';
import { icone } from './icones.js';
import { aviso } from './componentes.js';
import { arrumarMesa, escolherMesa, ondeEstaOMaterial } from './visualizador.js';
import { adicionar, novoId } from '../dados/dataSource.js';
import { nomeCadeira } from '../dados/consultas.js';
import { assuntosDaCadeira } from '../regras/dominio.js';

let sessao = null; // { m, cadeiraId, assunto, salvas: [{pergunta, tentativa, motivo}], rascunho }

/**
 * Abre o painel (ou traz para a frente, se já aberto).
 * rascunho: {pergunta, tentativa, motivo} que veio do formulário de uma dúvida
 * ("Várias em sequência"): entra nos campos para terminar e salvar daqui.
 */
export function abrirModoAula(m, { cadeiraId = '', assunto = '', rascunho = null } = {}) {
  // Aberto pela tela Dúvidas com um vídeo na tela: usa a cadeira e o assunto dele
  const material = ondeEstaOMaterial();
  if (!cadeiraId && !sessao?.cadeiraId && material) ({ cadeiraId, assunto } = material);
  if (sessao) {
    // Já aberto: só atualiza o assunto (se veio de outra página)
    if (cadeiraId) Object.assign(sessao, { m, cadeiraId, assunto: assunto || sessao.assunto });
  } else {
    sessao = { m, cadeiraId, assunto, salvas: [] };
    document.body.classList.add('com-modo-aula');
  }
  sessao.rascunho = rascunho;
  document.querySelector('.modo-aula')?.classList.remove('recolhido');
  desenhar();
  // Vídeo aberto: as notas do material começam recolhidas, para sobrar altura
  document.querySelector('.visualizador .vis-notas')?.removeAttribute('open');
  focarPergunta();
}

function focarPergunta() {
  const campo = document.querySelector('.modo-aula [name="pergunta"]');
  campo?.focus();
  campo?.setSelectionRange(campo.value.length, campo.value.length);
}

/** Junta o texto que veio do formulário com o que já estava no painel. */
export const juntarRascunho = (noPainel = '', veio = '') => [noPainel.trim(), veio.trim()].filter(Boolean).join('\n');

function fechar() {
  const p = document.querySelector('.modo-aula');
  const pendente = p && (p.querySelector('[name="pergunta"]').value.trim() || p.querySelector('[name="tentativa"]').value.trim());
  if (pendente && !confirm('Há uma dúvida escrita e ainda não salva. Fechar mesmo assim?')) return;
  sessao = null;
  p?.remove();
  document.body.classList.remove('com-modo-aula');
  arrumarMesa();
}

function desenhar() {
  let p = document.querySelector('.modo-aula');
  const novo = !p;
  if (novo) {
    p = document.createElement('section');
    p.className = 'modo-aula';
    p.setAttribute('aria-label', 'Modo aula: várias dúvidas');
    document.body.appendChild(p);
  }
  const { m, cadeiraId, assunto, salvas } = sessao;
  const campo = (nome) => (novo ? '' : p.querySelector(`[name="${nome}"]`)?.value ?? '');
  const veio = sessao.rascunho ?? {};
  sessao.rascunho = null;
  const rascunho = {
    pergunta: juntarRascunho(campo('pergunta'), veio.pergunta),
    tentativa: juntarRascunho(campo('tentativa'), veio.tentativa),
    motivo: veio.motivo || campo('motivo'),
  };
  p.innerHTML = `
    <header class="ma-topo">
      <h2>${icone('duvidas', 'ic-mini')} Dúvidas da aula <small>${salvas.length ? `${salvas.length} salva${salvas.length > 1 ? 's' : ''}` : ''}</small></h2>
      <span class="ma-mesa" role="group" aria-label="Onde ficam as dúvidas">
        <button class="btn-icone" type="button" data-mesa="lado" title="Dúvidas ao lado do vídeo" aria-label="Dúvidas ao lado do vídeo">${icone('aoLado', 'ic-mini')}</button>
        <button class="btn-icone" type="button" data-mesa="embaixo" title="Dúvidas embaixo do vídeo" aria-label="Dúvidas embaixo do vídeo">${icone('embaixo', 'ic-mini')}</button>
        <button class="btn-icone" type="button" data-mesa="cheia" title="Só vídeo e dúvidas: esconde ou mostra a página" aria-label="Só vídeo e dúvidas na tela">${icone('foco', 'ic-mini')}</button>
      </span>
      <button class="btn-icone" data-ma="recolher" title="Recolher / abrir" aria-label="Recolher o painel">${icone('proximo', 'ic-mini')}</button>
      <button class="btn-icone" data-ma="fechar" title="Fechar" aria-label="Fechar o modo aula">${icone('fechar', 'ic-mini')}</button>
    </header>
    <div class="ma-onde">
      <select name="cadeira" aria-label="Cadeira">${[{ id: '', nome: '— cadeira —' }, ...m.cadeiras].map((c) => `<option value="${esc(c.id)}" ${c.id === cadeiraId ? 'selected' : ''}>${esc(c.id ? nomeCadeira(m, c.id) : c.nome)}</option>`).join('')}</select>
      <input name="assunto" list="ma-assuntos" value="${esc(assunto)}" placeholder="Assunto" aria-label="Assunto">
      <datalist id="ma-assuntos">${(cadeiraId ? assuntosDaCadeira(m, cadeiraId) : []).map((a) => `<option value="${esc(a)}"></option>`).join('')}</datalist>
    </div>
    <ol class="ma-lista">${salvas.map((d) => `<li><span class="ma-ok">${icone('check', 'ic-mini')}</span><span><b>${esc(d.pergunta)}</b>${d.tentativa ? `<small>${esc(d.tentativa)}</small>` : ''}</span></li>`).join('')}</ol>
    <form class="ma-nova">
      <textarea name="pergunta" rows="2" placeholder="Dúvida…" aria-label="Dúvida">${esc(rascunho.pergunta ?? '')}</textarea>
      <textarea name="tentativa" rows="2" placeholder="Minha tentativa (opcional)" aria-label="Minha tentativa">${esc(rascunho.tentativa ?? '')}</textarea>
      <div class="ma-acoes">
        <select name="motivo" aria-label="Tipo de dúvida"><option value="">tipo (opcional)</option>${m.config.motivosDuvida.map((x) => `<option ${x === rascunho.motivo ? 'selected' : ''}>${esc(x)}</option>`).join('')}</select>
        <button class="link-botao ma-completo" type="button" data-ma="completo" title="Abrir esta dúvida no formulário completo (imagem, material, atalhos). O painel continua aberto.">formulário completo</button>
        <span class="meta">Ctrl/⌘ + Enter</span>
        <button class="btn btn-principal" type="submit">Adicionar</button>
      </div>
    </form>`;

  p.querySelector('[data-ma="fechar"]').addEventListener('click', fechar);
  p.querySelector('[data-ma="recolher"]').addEventListener('click', () => {
    p.classList.toggle('recolhido');
    arrumarMesa();
  });
  p.querySelectorAll('[data-mesa]').forEach((b) => b.addEventListener('click', () => {
    p.classList.remove('recolhido');
    escolherMesa(b.dataset.mesa);
  }));
  arrumarMesa();
  p.querySelector('[name="cadeira"]').addEventListener('change', (e) => {
    sessao.cadeiraId = e.target.value;
    sessao.assunto = '';
    desenhar();
  });
  p.querySelector('[name="assunto"]').addEventListener('change', (e) => (sessao.assunto = e.target.value.trim()));
  const form = p.querySelector('.ma-nova');
  // Uma dúvida que precisa de imagem: abre no formulário completo, com o que já foi escrito
  p.querySelector('[data-ma="completo"]').addEventListener('click', async () => {
    const { novaDuvida } = await import('../telas/formularios.js');
    sessao.assunto = p.querySelector('[name="assunto"]').value.trim();
    novaDuvida(sessao.m, {
      cadeiraId: sessao.cadeiraId, assunto: sessao.assunto,
      pergunta: form.pergunta.value.trim(), tentativa: form.tentativa.value.trim(), motivo: form.motivo.value,
      aoSalvo: (d) => {
        if (!sessao) return;
        sessao.salvas.unshift({ pergunta: d.pergunta, tentativa: d.tentativa, motivo: d.motivo });
        form.pergunta.value = '';
        form.tentativa.value = '';
        desenhar();
      },
    });
  });
  form.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) {
      e.preventDefault();
      form.requestSubmit();
    }
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const pergunta = form.pergunta.value.trim();
    if (!pergunta) return form.pergunta.focus();
    if (!sessao.cadeiraId) return aviso('Escolha a cadeira no topo do painel.');
    const d = { pergunta, tentativa: form.tentativa.value.trim(), motivo: form.motivo.value };
    const botao = form.querySelector('[type="submit"]');
    botao.disabled = true;
    try {
      await adicionar('Duvidas', { id: novoId('D'), criada: sessao.m.hoje, status: 'Aberta', cadeira_id: sessao.cadeiraId, assunto: sessao.assunto, ...d });
      sessao.salvas.unshift(d); // mais nova em cima
      form.pergunta.value = '';
      form.tentativa.value = '';
      desenhar();
      focarPergunta();
    } catch (falha) {
      aviso(falha.message);
      botao.disabled = false;
    }
  });
}
