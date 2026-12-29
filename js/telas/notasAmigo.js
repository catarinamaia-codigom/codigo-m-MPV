// NOTAS DE AMIGOS — calculadora separada das suas notas.
// Usa os mesmos módulos, cadeiras e avaliações (nome e quanto vale) da
// Catarina, com as notas em branco para digitar as do amigo. Cada amigo com
// nome fica guardado na planilha (aba Amigos, notas num JSON) e volta depois.
// As suas notas nunca mudam aqui.

import { esc } from '../util/texto.js';
import { icone } from '../ui/icones.js';
import { calcularMedia, mediaAtual, mediaGeral, combinarModulo } from '../regras/notas.js';
import { adicionar, atualizar, novoId, emSimulacao } from '../dados/dataSource.js';
import { agora } from '../dados/sessoes.js';
import { aviso } from '../ui/componentes.js';
import { itensDe, painelMinimo, SITUACAO, n2, modulosDoCurso, modulosDoPeriodo, chipsPeriodo, ligarPeriodo, cadeirasDoModulo } from './notas.js';

let amigo = null; // { id, nome, itens: { [moduloOuCadeiraId]: [{nome, vale, nota}] } }
let estadoSalvo = 'ok'; // ok | salvando | erro | sem-nome
let timer = null;

/** Começa um amigo novo (avaliações das suas, notas em branco) ou abre um salvo. */
function iniciar(m, salvo = null) {
  const itens = {};
  for (const mod of modulosDoCurso(m)) {
    for (const id of [mod.id, ...cadeirasDoModulo(m, mod.id).map((c) => c.id)]) {
      itens[id] = Array.isArray(salvo?.notas?.[id])
        ? salvo.notas[id].map((it) => ({ nome: String(it.nome ?? 'Avaliação'), vale: Number(it.vale) || 0, nota: it.nota === null || it.nota === '' || it.nota === undefined ? null : Number(it.nota) }))
        : itensDe(m, id).itens.filter((it) => !it.bonus).map((it) => ({ nome: it.nome, vale: it.vale, nota: null }));
    }
  }
  amigo = { id: salvo?.id ?? '', nome: salvo?.nome ?? '', itens };
  estadoSalvo = salvo ? 'ok' : 'sem-nome';
}

/** Grava o amigo na planilha (cria na primeira vez que tem nome). */
async function salvar(m) {
  clearTimeout(timer);
  timer = null;
  if (!amigo?.nome) {
    estadoSalvo = 'sem-nome';
    return desenharSalvo();
  }
  const alvo = amigo;
  const linha = { nome: alvo.nome, atualizado: agora(), notas: JSON.stringify(alvo.itens) };
  estadoSalvo = 'salvando';
  desenharSalvo();
  try {
    m.amigos ??= [];
    if (!alvo.id) {
      alvo.id = novoId('AM');
      await adicionar('Amigos', { id: alvo.id, criado: linha.atualizado, status: '', ...linha }, { silencioso: true });
      m.amigos.push({ id: alvo.id, nome: alvo.nome, criado: linha.atualizado, atualizado: linha.atualizado, notas: alvo.itens, status: '' });
      m.amigos.sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));
    } else {
      await atualizar('Amigos', alvo.id, linha, { silencioso: true });
      const a = m.amigos.find((x) => x.id === alvo.id);
      if (a) Object.assign(a, { nome: alvo.nome, atualizado: linha.atualizado, notas: JSON.parse(linha.notas) });
    }
    estadoSalvo = 'ok';
  } catch (e) {
    estadoSalvo = 'erro';
    aviso(`Não salvou as notas de ${alvo.nome}: ${e.message}`);
  }
  desenharSalvo();
}
const agendar = (m) => {
  clearTimeout(timer);
  timer = setTimeout(() => salvar(m), 700);
};

function desenharSalvo() {
  const alvo = document.querySelector('[data-amigo-salvo]');
  if (!alvo) return;
  alvo.className = `meta amigo-salvo ${estadoSalvo}`;
  alvo.textContent = estadoSalvo === 'salvando' ? 'Salvando…' : estadoSalvo === 'erro' ? 'Não salvou (tente de novo)'
    : estadoSalvo === 'sem-nome' ? 'Escreva o nome para guardar' : emSimulacao() ? 'Simulação: nada é salvo' : 'Salvo na planilha';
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
  if (!amigo) {
    // Abre direto no último amigo usado, se houver
    iniciar(m, (m.amigos ?? []).slice().sort((a, b) => String(b.atualizado).localeCompare(String(a.atualizado)))[0] ?? null);
  }
  const modulos = modulosDoPeriodo(m);
  const g = mediaGeral(modulos.map((mod) => ({ id: mod.id, nome: mod.nome, proprio: mediaAtual(calcular(m, mod).r), cadeiras: [] })));
  const aprov = m.config.notas.mediaAprovacao;

  el.innerHTML = `
    <header class="cabecalho cabecalho-linha">
      <div><p class="sobretitulo">Guardadas à parte · suas notas não mudam</p><h1>Notas de amigos</h1></div>
      <div class="acoes-topo">
        ${amigo.id ? '<button class="btn btn-perigo" data-excluir-amigo>Excluir amigo</button>' : ''}
        <button class="btn" data-zerar>Limpar notas</button>
        <button class="btn" data-sair>${icone('anterior', 'ic-mini')} Voltar às minhas notas</button>
      </div>
    </header>
    <nav class="chips amigos-lista" aria-label="Amigos salvos">
      ${(m.amigos ?? []).map((a) => `<button class="chip ${a.id === amigo.id ? 'ativo' : ''}" data-amigo="${esc(a.id)}">${icone('pessoa', 'ic-mini')} ${esc(a.nome)}</button>`).join('')}
      <button class="chip ${amigo.id ? '' : 'ativo'}" data-novo-amigo>+ Novo amigo</button>
    </nav>
    ${chipsPeriodo(m)}
    <section class="cartao media-geral">
      <div class="media-geral-total">
        <label class="meta" for="nome-amigo">Nome do amigo</label>
        <input id="nome-amigo" class="entrada-amigo entrada-nome" value="${esc(amigo.nome)}" placeholder="Ex.: Ana">
        <small data-amigo-salvo></small>
      </div>
      <div class="media-geral-total">
        <span class="meta">Média geral${amigo.nome ? ` de ${esc(amigo.nome)}` : ''}</span>
        <b class="media-geral-valor ${g.valor === null ? '' : g.valor >= aprov ? 'texto-ok' : 'texto-alerta'}">${n2(g.valor)}</b>
        <small class="meta">${g.valor === null ? 'digite as notas abaixo' : g.fechada ? 'média dos módulos' : 'média dos módulos · no ritmo atual'}</small>
      </div>
      <ul class="media-geral-modulos">${g.modulos.map((x) => `<li><span>${esc(x.nome)}</span><b>${n2(x.valor)}</b>${x.valor !== null && !x.fechada ? '<small class="meta">parcial</small>' : ''}</li>`).join('')}</ul>
    </section>
    <p class="nota">Cada amigo fica salvo na sua planilha (aba Amigos): é só escrever o nome e as notas. As avaliações vêm das suas (nome e quanto vale), com as notas em branco. Ajuste, tire ou acrescente o que for diferente para o seu amigo. Deixe a nota em branco se ainda não saiu: o quadro mostra a nota mínima que ele precisa.</p>
    ${modulos.map((mod) => blocoModulo(m, mod)).join('')}`;

  const redesenhar = () => {
    const y = window.scrollY;
    renderAmigo(el, m, { sair });
    window.scrollTo(0, y);
  };
  el.querySelector('[data-sair]').addEventListener('click', sair);
  desenharSalvo();
  ligarPeriodo(el, redesenhar);
  el.querySelector('[data-zerar]').addEventListener('click', () => {
    if (!confirm(`Limpar as notas${amigo.nome ? ` de ${amigo.nome}` : ''}? As avaliações voltam a ser as suas, com as notas em branco.`)) return;
    const { id, nome } = amigo;
    iniciar(m);
    Object.assign(amigo, { id, nome });
    if (nome) agendar(m);
    redesenhar();
  });
  el.querySelectorAll('[data-amigo]').forEach((b) => b.addEventListener('click', async () => {
    if (timer) await salvar(m);
    iniciar(m, (m.amigos ?? []).find((a) => a.id === b.dataset.amigo));
    redesenhar();
  }));
  el.querySelector('[data-novo-amigo]').addEventListener('click', async () => {
    if (timer) await salvar(m);
    iniciar(m);
    redesenhar();
    el.querySelector('#nome-amigo')?.focus();
  });
  el.querySelector('[data-excluir-amigo]')?.addEventListener('click', async () => {
    if (!confirm(`Excluir ${amigo.nome} e as notas dele(a)?`)) return;
    clearTimeout(timer);
    timer = null;
    try {
      await atualizar('Amigos', amigo.id, { status: 'Excluído' }, { silencioso: true });
      m.amigos = (m.amigos ?? []).filter((a) => a.id !== amigo.id);
      iniciar(m);
      redesenhar();
    } catch (e) {
      aviso(e.message);
    }
  });
  el.querySelector('#nome-amigo').addEventListener('change', async (ev) => {
    amigo.nome = ev.target.value.trim();
    await salvar(m);
    redesenhar();
  });
  el.querySelectorAll('.amigo-grupo').forEach((grupo) => {
    const lista = (amigo.itens[grupo.dataset.grupo] ??= []);
    grupo.querySelectorAll('[data-campo]').forEach((inp) => inp.addEventListener('change', () => {
      const it = lista[Number(inp.dataset.i)];
      const v = inp.value.trim().replace(',', '.');
      if (inp.dataset.campo === 'nome') it.nome = inp.value.trim() || 'Avaliação';
      else it[inp.dataset.campo] = v === '' ? (inp.dataset.campo === 'vale' ? 0 : null) : Number(v);
      agendar(m);
      redesenhar();
    }));
    grupo.querySelectorAll('[data-remover]').forEach((b) => b.addEventListener('click', () => {
      lista.splice(Number(b.dataset.remover), 1);
      agendar(m);
      redesenhar();
    }));
    grupo.querySelector('[data-add]').addEventListener('click', () => {
      lista.push({ nome: `Avaliação ${lista.length + 1}`, vale: 10, nota: null });
      agendar(m);
      redesenhar();
    });
  });
}
