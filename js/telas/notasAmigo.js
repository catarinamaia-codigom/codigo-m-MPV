// SIMULAÇÃO PARA UM AMIGO — calculadora separada, só na memória da tela.
// Usa os mesmos módulos, cadeiras e avaliações (nome e quanto vale) da
// Catarina, mas com as notas em branco para digitar as do amigo. Nada é
// gravado na planilha; some ao recarregar a página ou ao clicar em "Zerar".

import { esc } from '../util/texto.js';
import { icone } from '../ui/icones.js';
import { calcularMedia, mediaAtual, mediaGeral, combinarModulo } from '../regras/notas.js';
import { itensDe, painelMinimo, SITUACAO, n2, modulosDoCurso, cadeirasDoModulo } from './notas.js';

let amigo = null; // { nome, itens: { [moduloOuCadeiraId]: [{nome, vale, nota}] } }

function iniciar(m) {
  const itens = {};
  for (const mod of modulosDoCurso(m)) {
    for (const id of [mod.id, ...cadeirasDoModulo(m, mod.id).map((c) => c.id)]) {
      itens[id] = itensDe(m, id).itens.filter((it) => !it.bonus).map((it) => ({ nome: it.nome, vale: it.vale, nota: null }));
    }
  }
  amigo = { nome: '', itens };
}

const paraCalculo = (lista) => lista.filter((it) => it.vale > 0).map((it) => ({ ...it, peso: it.vale, bonus: false }));

function calcular(m, mod) {
  const proprios = paraCalculo(amigo.itens[mod.id] ?? []);
  const cads = cadeirasDoModulo(m, mod.id).map((c) => ({ id: c.id, nome: c.nome, itens: paraCalculo(amigo.itens[c.id] ?? []) }));
  const comb = combinarModulo(proprios, cads);
  const r = calcularMedia(comb.itens, m.config.notas);
  const pDireto = mediaAtual(calcularMedia(proprios, m.config.notas));
  const praticas = cads.map((c) => ({ ...c, atual: mediaAtual(calcularMedia(c.itens, m.config.notas)) }));
  const comNota = praticas.filter((c) => c.atual);
  const mediaPraticas = comNota.length ? comNota.reduce((s, c) => s + c.atual.valor, 0) / comNota.length : null;
  const partes = [pDireto?.valor, mediaPraticas].filter((x) => x !== null && x !== undefined);
  if (!r.vazio && r.media === null) r.parcial = partes.length ? Math.round((partes.reduce((s, x) => s + x, 0) / partes.length) * 100) / 100 : null;
  return { comb, r, pDireto, mediaPraticas, praticas };
}

function tabela(id, titulo) {
  const lista = amigo.itens[id] ?? [];
  return `
    <div class="amigo-grupo" data-grupo="${esc(id)}">
      <div class="amigo-grupo-topo"><b>${esc(titulo)}</b></div>
      ${lista.length ? `<table class="tabela tabela-notas tabela-amigo">
        <thead><tr><th>Avaliação</th><th>Vale</th><th>Nota do amigo</th><th></th></tr></thead>
        <tbody>${lista.map((it, i) => `<tr>
          <td><input class="entrada-amigo entrada-nome" data-campo="nome" data-i="${i}" value="${esc(it.nome)}" aria-label="Nome da avaliação"></td>
          <td><input class="entrada-amigo entrada-num" type="number" step="0.1" min="0" data-campo="vale" data-i="${i}" value="${esc(it.vale ?? '')}" aria-label="Quanto vale ${esc(it.nome)}"></td>
          <td><input class="entrada-amigo entrada-num entrada-nota" type="number" step="0.1" min="0" data-campo="nota" data-i="${i}" value="${esc(it.nota ?? '')}" placeholder="?" aria-label="Nota do amigo em ${esc(it.nome)}"></td>
          <td><button class="btn-mini" data-remover="${i}" title="Tirar da simulação" aria-label="Tirar ${esc(it.nome)} da simulação">${icone('lixeira', 'ic-mini')}</button></td>
        </tr>`).join('')}</tbody></table>` : '<p class="meta">Nenhuma avaliação. Use “+ Avaliação”.</p>'}
      <button class="btn-mini" data-add="${esc(id)}">+ Avaliação</button>
    </div>`;
}

function blocoModulo(m, mod) {
  const { comb, r, pDireto, mediaPraticas, praticas } = calcular(m, mod);
  const [tom, texto] = SITUACAO[r.situacao] ?? SITUACAO.andamento;
  return `
    <section class="cartao bloco-nota bloco-modulo">
      <header class="cartao-topo">
        <h2>${icone('avaliacoes')}<span>${esc(mod.nome)} <small class="meta">módulo</small></span></h2>
        <span class="nota-resumo">${r.vazio ? '<span class="meta">sem avaliações</span>' : `
          ${r.media !== null ? `<b class="media">${n2(r.media)}</b>` : `<span class="meta">garantido</span> <b class="media">${n2(r.garantida)}</b>`}
          <span class="tag ${tom ? `tag-${tom}` : ''}">${esc(texto)}</span>`}</span>
      </header>
      <div class="cartao-corpo">
        <p class="formula-modulo">Nota do módulo = (provas do módulo <b>${n2(pDireto?.valor ?? null)}</b> + média das práticas <b>${n2(mediaPraticas)}</b>) / 2${r.parcial !== null && r.media === null ? ` · no ritmo atual: <b>${n2(r.parcial)}</b>` : ''}</p>
        <div class="amigo-grade">
          ${tabela(mod.id, 'Provas do módulo')}
          ${praticas.map((c) => tabela(c.id, `${c.nome}${c.atual ? ` · prática ${n2(c.atual.valor)}` : ''}`)).join('')}
        </div>
        ${painelMinimo(m, mod.id, comb.itens, {})}
      </div>
    </section>`;
}

export function renderAmigo(el, m, { sair }) {
  if (!amigo) iniciar(m);
  const modulos = modulosDoCurso(m);
  const g = mediaGeral(modulos.map((mod) => ({ id: mod.id, nome: mod.nome, proprio: mediaAtual(calcular(m, mod).r), cadeiras: [] })));
  const aprov = m.config.notas.mediaAprovacao;

  el.innerHTML = `
    <header class="cabecalho cabecalho-linha">
      <div><p class="sobretitulo">Nada aqui é gravado · suas notas não mudam</p><h1>Simulação para um amigo</h1></div>
      <div class="acoes-topo">
        <button class="btn" data-zerar>Zerar simulação</button>
        <button class="btn" data-sair>${icone('anterior', 'ic-mini')} Voltar às minhas notas</button>
      </div>
    </header>
    <section class="cartao media-geral">
      <div class="media-geral-total">
        <label class="meta" for="nome-amigo">Nome do amigo (opcional)</label>
        <input id="nome-amigo" class="entrada-amigo entrada-nome" value="${esc(amigo.nome)}" placeholder="Ex.: Ana">
      </div>
      <div class="media-geral-total">
        <span class="meta">Média geral${amigo.nome ? ` de ${esc(amigo.nome)}` : ''}</span>
        <b class="media-geral-valor ${g.valor === null ? '' : g.valor >= aprov ? 'texto-ok' : 'texto-alerta'}">${n2(g.valor)}</b>
        <small class="meta">${g.valor === null ? 'digite as notas abaixo' : g.fechada ? 'média dos módulos' : 'média dos módulos · no ritmo atual'}</small>
      </div>
      <ul class="media-geral-modulos">${g.modulos.map((x) => `<li><span>${esc(x.nome)}</span><b>${n2(x.valor)}</b>${x.valor !== null && !x.fechada ? '<small class="meta">parcial</small>' : ''}</li>`).join('')}</ul>
    </section>
    <p class="nota">As avaliações vêm das suas (nome e quanto vale), com as notas em branco. Ajuste, tire ou acrescente o que for diferente para o seu amigo. Deixe a nota em branco se ainda não saiu: o quadro mostra a nota mínima que ele precisa.</p>
    ${modulos.map((mod) => blocoModulo(m, mod)).join('')}`;

  const redesenhar = () => {
    const y = window.scrollY;
    renderAmigo(el, m, { sair });
    window.scrollTo(0, y);
  };
  el.querySelector('[data-sair]').addEventListener('click', sair);
  el.querySelector('[data-zerar]').addEventListener('click', () => {
    if (!confirm('Zerar a simulação do amigo? As notas digitadas aqui somem.')) return;
    amigo = null;
    redesenhar();
  });
  el.querySelector('#nome-amigo').addEventListener('change', (ev) => {
    amigo.nome = ev.target.value.trim();
    redesenhar();
  });
  el.querySelectorAll('.amigo-grupo').forEach((grupo) => {
    const lista = (amigo.itens[grupo.dataset.grupo] ??= []);
    grupo.querySelectorAll('[data-campo]').forEach((inp) => inp.addEventListener('change', () => {
      const it = lista[Number(inp.dataset.i)];
      const v = inp.value.trim().replace(',', '.');
      if (inp.dataset.campo === 'nome') it.nome = inp.value.trim() || 'Avaliação';
      else it[inp.dataset.campo] = v === '' ? (inp.dataset.campo === 'vale' ? 0 : null) : Number(v);
      redesenhar();
    }));
    grupo.querySelectorAll('[data-remover]').forEach((b) => b.addEventListener('click', () => {
      lista.splice(Number(b.dataset.remover), 1);
      redesenhar();
    }));
    grupo.querySelector('[data-add]').addEventListener('click', () => {
      lista.push({ nome: `Avaliação ${lista.length + 1}`, vale: 10, nota: null });
      redesenhar();
    });
  });
}
