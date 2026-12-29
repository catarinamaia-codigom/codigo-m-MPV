// Dúvida aberta no próprio lugar: a resposta aparece embaixo da pergunta e dá
// para editar ali, sem sair da tela.

import { esc, formatar } from '../util/texto.js';
import { icone } from './icones.js';
import { aviso } from './componentes.js';
import { nomeCadeira } from '../dados/consultas.js';
import { atualizar } from '../dados/dataSource.js';

const CAMPOS = [
  { nome: 'tentativa', rotulo: 'Minha tentativa', linhas: 3 },
  { nome: 'resposta', rotulo: 'Resposta conferida', linhas: 5 },
  { nome: 'fonte', rotulo: 'Fonte' },
  { nome: 'link', rotulo: 'Link', tipo: 'url' },
];
// O que está sendo escrito fica guardado por dúvida: não se perde ao trocar de tela
const rascunhos = new Map();

const linkSeguro = (l) => (/^https?:\/\//i.test(l ?? '') ? l : '');

function leitura(m, d) {
  const cadeira = m.cadeiras.some((c) => c.id === d.cadeiraId) ? `#/cadeiras/${encodeURIComponent(d.cadeiraId)}` : '';
  const link = linkSeguro(d.link);
  const bloco = (rotulo, texto, vazio) => `<div><span class="rotulo-lado">${rotulo}</span><p>${formatar(texto) || `<span class="meta">${vazio}</span>`}</p></div>`;
  return `
    ${d.imagem ? `<img class="duvida-imagem" data-imagem-drive="${esc(d.imagem)}" alt="Imagem da dúvida">` : ''}
    ${bloco('Resposta conferida', d.resposta, 'Você ainda não colocou uma resposta.')}
    ${d.tentativa ? bloco('Minha tentativa', d.tentativa, '') : ''}
    ${d.fonte || link ? `<p class="meta">${d.fonte ? `Fonte: ${formatar(d.fonte)} ` : ''}${link ? `<a href="${esc(link)}" target="_blank" rel="noopener">${icone('externo', 'ic-mini')} link</a>` : ''}</p>` : ''}
    <div class="dl-acoes">
      <button class="btn btn-principal" data-dl-editar>${icone('anotacao', 'ic-mini')} ${d.resposta || d.tentativa ? 'Editar' : 'Responder'}</button>
      <button class="btn" data-dl-sanar>${icone(d.sanada ? 'circulo' : 'checkCirculo', 'ic-mini')} ${d.sanada ? 'Reabrir' : 'Marcar como sanada'}</button>
      ${cadeira && d.assunto ? `<a class="btn" href="${cadeira}/${encodeURIComponent(d.assunto)}">Abrir assunto</a>` : ''}
      ${cadeira ? `<a class="btn" href="${cadeira}" title="${esc(nomeCadeira(m, d.cadeiraId))}">Abrir cadeira</a>` : ''}
    </div>`;
}

function edicao(d) {
  const r = rascunhos.get(d.id);
  return `
    <form class="formulario dl-form" data-dl-form>
      ${CAMPOS.map((c) => `<div class="campo largo"><label for="dl-${c.nome}-${esc(d.id)}">${c.rotulo}</label>${c.linhas
        ? `<textarea id="dl-${c.nome}-${esc(d.id)}" name="${c.nome}" rows="${c.linhas}">${esc(r[c.nome])}</textarea>`
        : `<input id="dl-${c.nome}-${esc(d.id)}" name="${c.nome}" type="${c.tipo ?? 'text'}" value="${esc(r[c.nome])}">`}</div>`).join('')}
      <div class="dl-acoes">
        <button class="btn btn-principal" type="submit">Salvar</button>
        <button class="btn" type="button" data-dl-cancelar>Cancelar</button>
        <button class="link-botao" type="button" data-dl-tudo title="Pergunta, cadeira, assunto, motivo e imagem">Editar os outros campos</button>
      </div>
    </form>`;
}

/** Miolo da dúvida (vai dentro de um <details>). Ligue com ligarDuvidasNoLugar. */
export const corpoNoLugar = (m, d) => `<div class="dl" data-dl="${esc(d.id)}">${rascunhos.has(d.id) ? edicao(d) : leitura(m, d)}</div>`;

export function ligarDuvidasNoLugar(el, m, { aoDesenhar = () => {} } = {}) {
  el.querySelectorAll('[data-dl]').forEach((caixa) => ligar(caixa, m, aoDesenhar));
}

function ligar(caixa, m, aoDesenhar) {
  const d = m.duvidas.find((x) => x.id === caixa.dataset.dl);
  if (!d) return;
  const trocar = (foco) => {
    caixa.innerHTML = rascunhos.has(d.id) ? edicao(d) : leitura(m, d);
    ligar(caixa, m, aoDesenhar);
    aoDesenhar(caixa);
    caixa.querySelector(foco)?.focus({ preventScroll: true });
  };
  caixa.querySelector('[data-dl-editar]')?.addEventListener('click', () => {
    rascunhos.set(d.id, Object.fromEntries(CAMPOS.map((c) => [c.nome, d[c.nome] ?? ''])));
    trocar('[name="resposta"]');
  });
  caixa.querySelector('[data-dl-sanar]')?.addEventListener('click', async (e) => {
    const botao = e.currentTarget;
    const eraSanada = d.sanada;
    botao.disabled = true;
    try {
      await atualizar('Duvidas', d.id, { status: eraSanada ? 'Aberta' : 'Sanada', sanada_em: eraSanada ? '' : m.hoje });
      aviso(eraSanada ? 'Dúvida reaberta.' : 'Dúvida sanada.');
    } catch (erro) {
      botao.disabled = false;
      aviso(erro.message);
    }
  });
  const form = caixa.querySelector('[data-dl-form]');
  if (!form) return;
  form.addEventListener('input', (e) => {
    const r = rascunhos.get(d.id);
    if (r && e.target.name in r) r[e.target.name] = e.target.value;
  });
  form.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) { e.preventDefault(); form.requestSubmit(); }
  });
  form.querySelector('[data-dl-cancelar]').addEventListener('click', () => {
    rascunhos.delete(d.id);
    trocar('[data-dl-editar]');
  });
  form.querySelector('[data-dl-tudo]').addEventListener('click', async () => {
    const r = rascunhos.get(d.id);
    rascunhos.delete(d.id);
    trocar('[data-dl-editar]');
    (await import('../telas/formularios.js')).responderDuvida(m, { ...d, ...r });
  });
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const r = rascunhos.get(d.id);
    const botao = form.querySelector('[type="submit"]');
    botao.disabled = true;
    botao.textContent = 'Salvando…';
    // sai do modo de edição antes de a tela se redesenhar; se falhar, o texto volta
    rascunhos.delete(d.id);
    try {
      await atualizar('Duvidas', d.id, Object.fromEntries(Object.entries(r).map(([k, v]) => [k, v.trim()])));
      aviso('Resposta salva.');
    } catch (erro) {
      rascunhos.set(d.id, r);
      botao.disabled = false;
      botao.textContent = 'Salvar';
      aviso(erro.message);
    }
  });
}
