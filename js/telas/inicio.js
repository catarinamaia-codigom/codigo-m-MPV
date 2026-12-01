// Tela HOJE — começa por UMA ação em destaque (com assunto, cadeira e motivo):
// Entrar na aula, Continuar de onde parei, Estudar ou Revisar. Logo abaixo, os
// caminhos do Método Código M (Planejar · Aula · Estudar · Revisar), os números
// do estudo ativo, a agenda, as sugestões agrupadas por momento, avaliações,
// pendências e atalhos de IA.

import { esc } from '../util/texto.js';
import { formatoLongo, formatoCurto, contagemDias, DIAS_CURTOS, diaDaSemana, inicioDaSemana, somarDias, deISO, diasEntre } from '../util/datas.js';
import { icone } from '../ui/icones.js';
import { cartao, vazio, aviso, copiar, kpi, estaAberto, lembrarAberto } from '../ui/componentes.js';
import { atualizar } from '../dados/dataSource.js';
import { novaAvaliacao, novoEstudo, novaPendencia, editarAvaliacao } from './formularios.js';
import { linhaEstudo, ligarEstudos, linhaAvaliacao, ligarAvaliacoes } from './cadeiras.js';
import { aulasDoDia, estudosDoDia, avaliacoesDoDia, feriadoDoDia, proximasAvaliacoes, pendenciasAbertas, nomeCadeira } from '../dados/consultas.js';
import { gerarSugestoes } from '../regras/sugestoes.js';
import { acaoEmDestaque, agruparPorMomento, retomadas, sessaoAberta, rotaAula, rotaEstudar, MOMENTOS } from '../regras/cadencia.js';
import { abrirModal, fecharModal } from '../ui/componentes.js';
import { adicionar, novoId, avisarMudanca } from '../dados/dataSource.js';
import { assuntosDaCadeira } from '../regras/dominio.js';
import { cartoesVencidos } from './metodo.js';
import { estatisticaQuestoes } from '../regras/dominio.js';

const maiuscula = (t) => t.charAt(0).toUpperCase() + t.slice(1);
let diaSel = null;

function saudacao() {
  const h = new Date().getHours();
  return h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite';
}

const linkCadeira = (m, id, assunto = '') =>
  id ? `<a class="tag" href="#/cadeiras/${encodeURIComponent(id)}${assunto ? `/${encodeURIComponent(assunto)}` : ''}">${esc(nomeCadeira(m, id))}</a>` : '';

function faixaSemana(m) {
  const ini = inicioDaSemana(diaSel);
  return `<div class="semana-mini" role="group" aria-label="Escolher dia">
    <button class="sm-seta" data-semana="-7" aria-label="Semana anterior">${icone('anterior', 'ic-mini')}</button>
    ${Array.from({ length: 7 }, (_, i) => somarDias(ini, i)).map((d) => {
      const nAulas = aulasDoDia(m, d).length;
      const temAv = avaliacoesDoDia(m, d).length;
      const temEst = estudosDoDia(m, d).length;
      return `<button class="sm-dia ${d === diaSel ? 'sel' : ''} ${d === m.hoje ? 'hoje' : ''}" data-dia="${d}" aria-pressed="${d === diaSel}">
        <span>${DIAS_CURTOS[diaDaSemana(d)]}</span><b>${deISO(d).getDate()}</b>
        <i class="sm-pontos">${nAulas ? '<em class="p-aula"></em>' : ''}${temEst ? '<em class="p-estudo"></em>' : ''}${temAv ? '<em class="p-av"></em>' : ''}</i>
      </button>`;
    }).join('')}
    <button class="sm-seta" data-semana="7" aria-label="Próxima semana">${icone('proximo', 'ic-mini')}</button>
  </div>`;
}

function agendaDia(m) {
  const d = diaSel;
  const feriado = feriadoDoDia(m, d);
  const itens = [
    ...avaliacoesDoDia(m, d).map((a) => ({ hora: a.hora, fim: a.fim, html: `<li class="ag-av" data-avaliacao="${esc(a.id)}" role="button" tabindex="0"><span class="hora">${esc(a.hora || '—')}</span><div><strong>${icone('alerta', 'ic-mini')} ${esc(a.titulo)}</strong><p class="meta">${esc(nomeCadeira(m, a.cadeiraId))} · ${esc(a.tipo)} · toque para abrir</p></div></li>` })),
    ...aulasDoDia(m, d).map((a) => ({ hora: a.inicio, html: `<li><span class="hora">${esc(a.inicio)}<small>${esc(a.fim)}</small></span><div><a class="t-forte" href="#/cadeiras/${encodeURIComponent(a.cadeiraId)}/${encodeURIComponent(a.assunto)}">${esc(a.assunto)}</a><p class="meta">${linkCadeira(m, a.cadeiraId)} ${esc(a.tipo)}${a.turma !== 'Todas' ? ` · ${esc(a.turma)}` : ''}${a.local ? ` · ${esc(a.local)}` : ''}</p></div><span class="agenda-botoes">${d === m.hoje && a.cadeiraId ? `<a class="btn-mini btn-entrar-aula" href="${rotaAula(a.id)}" title="Modo Aula: dúvidas, gravação e fontes">${icone('aula', 'ic-mini')} Entrar na aula</a>` : ''}<a class="btn-mini btn-abrir" href="#/cadeiras/${encodeURIComponent(a.cadeiraId)}/${encodeURIComponent(a.assunto)}">Abrir assunto ${icone('seta', 'ic-mini')}</a></span></li>` })),
    ...estudosDoDia(m, d).map((e) => ({ hora: e.inicio || '99', html: linhaEstudo(m, e) })),
  ].sort((a, b) => (a.hora || '00').localeCompare(b.hora || '00'));
  const rotulo = d === m.hoje ? 'Hoje' : maiuscula(formatoLongo(d));
  return `
    <p class="agenda-dia-titulo">${esc(rotulo)}${feriado ? ` · ${icone('feriado', 'ic-mini')} ${esc(feriado.nome)}` : ''}</p>
    ${itens.length ? `<ul class="agenda">${itens.map((i) => i.html).join('')}</ul>` : vazio(feriado ? 'Feriado, sem aulas.' : 'Nada neste dia.')}
    ${semData(m)}`;
}

/** Estudos marcados sem data: escolha na hora de montar o dia. */
function semData(m) {
  const lista = m.estudos.filter((e) => !e.data && !e.feito);
  if (!lista.length) return '';
  return `<details class="sem-data" data-lembrar="inicio-sem-data" ${estaAberto('inicio-sem-data', true) ? 'open' : ''}>
    <summary>Para estudar, sem data <span class="contador">${lista.length}</span></summary>
    <ul class="lista-estudos">${lista.map((e) => linhaEstudo(m, e, { botaoHoje: true })).join('')}</ul>
  </details>`;
}

function blocoAvaliacoes(m) {
  const avs = proximasAvaliacoes(m, 5);
  if (!avs.length) return vazio('Nenhuma avaliação marcada.');
  return `<ul class="linha-avaliacoes clicavel">${avs.map((a) => linhaAvaliacao(m, a)).join('')}</ul>`;
}

function blocoPendencias(m) {
  const ps = pendenciasAbertas(m);
  if (!ps.length) return vazio('Nenhuma pendência aberta.');
  return `<ul class="lista-pendencias compacta">${ps.slice(0, 5).map((p) => `
    <li>
      <span class="prioridade p-${esc(p.prioridade.toLowerCase())}" title="Prioridade ${esc(p.prioridade)}"></span>
      <div><strong>${esc(p.descricao)}</strong><p class="meta">${p.faltam === null ? '' : `<span class="prazo ${p.faltam < 0 ? 'atrasada' : p.faltam <= 1 ? 'proxima' : ''}">${p.faltam < 0 ? `atrasada ${-p.faltam} d` : esc(contagemDias(m.hoje, p.prazo))}</span> `}${p.cadeiraId ? esc(nomeCadeira(m, p.cadeiraId)) : ''}</p></div>
      <button class="btn-concluir" data-pendencia="${esc(p.id)}" title="Marcar como feita" aria-label="Marcar como feita: ${esc(p.descricao)}">${icone('check', 'ic-mini')}</button>
    </li>`).join('')}</ul>${ps.length > 5 ? `<a class="link-discreto" href="#/pendencias">Ver todas (${ps.length}) ${icone('seta', 'ic-mini')}</a>` : ''}`;
}

function blocoSugestoes(m, sugestoes, rets) {
  const g = agruparPorMomento(sugestoes, rets);
  if (!g.planejar.length && !g.estudar.length && !g.revisar.length) return vazio('Tudo em dia. Nenhuma sugestão pelas regras atuais.');
  const item = (s) => {
    const i = sugestoes.indexOf(s);
    return `<li class="sug-${esc(s.regra ?? 'retomada')}">
      <div class="sug-topo"><strong>${esc(s.titulo ?? `${s.assunto || 'Revisar'}`)}</strong>
        ${i >= 0 ? `<button class="btn-mini" data-marcar="${i}" title="Reservar um bloco de estudo">+ bloco</button>` : ''}
        ${s.rota ? `<a class="btn-mini" href="${esc(s.rota)}">Abrir</a>` : s.cadeiraId ? `<a class="btn-mini" href="${rotaEstudar(s.cadeiraId, s.assunto)}">Estudar</a>` : ''}</div>
      <p class="motivo">${s.cadeiraId ? `${esc(nomeCadeira(m, s.cadeiraId))} · ` : ''}${esc(s.motivo)}</p>
    </li>`;
  };
  return ['planejar', 'estudar', 'revisar'].filter((k) => g[k].length).map((k) => `
    <p class="sug-grupo">${esc(MOMENTOS.find((x) => x.id === k).nome)}</p>
    <ol class="sugestoes">${g[k].slice(0, 4).map(item).join('')}</ol>`).join('');
}

/** Ação em destaque + caminhos do método. */
function blocoDestaque(m, acao) {
  const d = acao.destaque;
  const onde = [d.assunto, d.cadeiraId ? nomeCadeira(m, d.cadeiraId) : ''].filter(Boolean).join(' · ');
  const aulaAoLado = acao.aula && acao.aula !== d ? acao.aula : null;
  return `
    <section class="hoje-destaque hoje-${esc(d.tipo)}" aria-label="Ação em destaque">
      <div class="hd-texto">
        <p class="sobretitulo">${esc({ aula: 'Agora', continuar: 'Continuar', estudar: 'Estudar', revisar: 'Revisar', planejar: 'Planejar' }[d.tipo] ?? 'Agora')}</p>
        <h2>${esc(onde || d.acao)}</h2>
        <p class="motivo">${esc(d.motivo)}</p>
      </div>
      <div class="hd-acoes">
        <a class="btn btn-principal" href="${esc(d.rota)}">${esc(d.tipo === 'continuar' ? 'Continuar de onde parei' : d.tipo === 'aula' ? 'Entrar na aula' : d.tipo === 'revisar' ? 'Revisar' : d.tipo === 'estudar' ? 'Estudar agora' : 'Planejar')}</a>
        ${aulaAoLado ? `<a class="btn" href="${esc(aulaAoLado.rota)}">${icone('aula', 'ic-mini')} Entrar na aula</a>` : ''}
        ${acao.outras.filter((o) => o !== aulaAoLado).slice(0, 2).map((o) => `<a class="btn btn-leve" href="${esc(o.rota)}" title="${esc(o.motivo)}">${esc(o.tipo === 'continuar' ? 'Continuar' : o.acao)}${o.assunto ? ` · ${esc(o.assunto)}` : ''}</a>`).join('')}
      </div>
    </section>
    <nav class="hoje-caminhos" aria-label="Caminhos do método">
      <button class="caminho" data-caminho="planejar">${icone('calendario')}<span><b>Planejar</b><small>aula, bloco ou pré-aula</small></span></button>
      <button class="caminho" data-caminho="aula">${icone('aula')}<span><b>Aula</b><small>capturar dúvidas e gravar</small></span></button>
      <button class="caminho" data-caminho="estudar">${icone('estudo')}<span><b>Estudar</b><small>lacunas, resumativo, fixação</small></span></button>
      <a class="caminho" href="#/revisar">${icone('metodo')}<span><b>Revisar</b><small>retomadas com motivo</small></span></a>
    </nav>`;
}

function contextosIA(m, sugestoes) {
  const itens = [
    ...aulasDoDia(m, m.hoje).map((a) => ({ cadeira: nomeCadeira(m, a.cadeiraId), assunto: a.assunto })),
    ...sugestoes.map((s) => ({ cadeira: nomeCadeira(m, s.cadeiraId), assunto: s.assunto })),
  ];
  const vistos = new Set();
  return itens.filter((i) => {
    const k = `${i.cadeira}|${i.assunto}`;
    return vistos.has(k) ? false : vistos.add(k);
  });
}

function blocoAtalhos(m, contextos) {
  if (!m.config.atalhosIA.length) return vazio('Nenhum atalho na aba Config.');
  return `
    <select id="ia-contexto" class="filtro-select largo" aria-label="Assunto do atalho">
      ${contextos.map((c, i) => `<option value="${i}">${esc(c.assunto)} — ${esc(c.cadeira)}</option>`).join('')}
      <option value="livre">Outro assunto (digitar)…</option>
    </select>
    <div class="atalhos">${m.config.atalhosIA.map((a, i) => `<button class="btn-atalho" data-atalho="${i}">${icone('ia', 'ic-mini')}<span>${esc(a.nome)}</span></button>`).join('')}</div>
    <p class="nota">Copia o prompt e abre o chat. Usa sua assinatura; nenhuma IA paga é chamada.</p>`;
}

const horaAgora = () => {
  const d = new Date();
  return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`;
};

export function render(el, m) {
  if (!diaSel || Math.abs(diasEntre(m.hoje, diaSel)) > 60) diaSel = m.hoje;
  const sugestoes = gerarSugestoes(m);
  const rets = retomadas(m, { vencidos: cartoesVencidos(m).length });
  const acao = acaoEmDestaque(m, horaAgora(), { sugestoes, retomadas: rets });
  const contextos = contextosIA(m, sugestoes);
  const venc = cartoesVencidos(m).length;
  const abertas = m.duvidas.filter((d) => !d.sanada).length;
  const q7 = estatisticaQuestoes(m.questoes.filter((q) => diasEntre(q.data || m.hoje, m.hoje) <= 7));
  const prox = proximasAvaliacoes(m, 1)[0];
  const pend = pendenciasAbertas(m);
  const atrasadas = pend.filter((p) => p.faltam !== null && p.faltam < 0).length;
  const estHoje = estudosDoDia(m, m.hoje);
  // Convidada vê o próprio nome, não o da dona (o Config é compartilhado).
  const nome = m.quem?.papel === 'aluna' ? String(m.quem.nome || '').split(' ')[0] : m.config.aluna;

  el.innerHTML = `
    <header class="cabecalho cabecalho-inicio">
      <div><p class="sobretitulo">${esc(maiuscula(formatoLongo(m.hoje)))}</p>
      <h1>${saudacao()}${nome ? `, ${esc(nome)}` : ''}</h1></div>
    </header>
    ${blocoDestaque(m, acao)}
    <div class="kpis kpis-inicio">
      ${kpi({ rotulo: 'Aulas hoje', valor: aulasDoDia(m, m.hoje).length, iconeNome: 'aula', href: '#/calendario' })}
      ${kpi({ rotulo: 'Estudos de hoje', valor: `${estHoje.filter((e) => e.feito).length}/${estHoje.length}`, iconeNome: 'estudo', tom: estHoje.length && estHoje.every((e) => e.feito) ? 'ok' : '' })}
      ${kpi({ rotulo: 'Próxima avaliação', valor: prox ? (prox.faltam === 0 ? 'hoje' : `${prox.faltam} d`) : '—', sub: prox ? nomeCadeira(m, prox.cadeiraId) : '', iconeNome: 'avaliacoes', tom: prox && prox.faltam <= 7 ? 'alerta' : '', href: '#/avaliacoes' })}
      ${kpi({ rotulo: 'Revisões vencidas', valor: venc, iconeNome: 'metodo', tom: venc ? 'alerta' : '', href: '#/metodo' })}
      ${kpi({ rotulo: 'Dúvidas abertas', valor: abertas, iconeNome: 'duvidas', href: '#/duvidas' })}
      ${kpi({ rotulo: 'Questões (7 dias)', valor: q7.total ? `${Math.round(q7.taxa * 100)}%` : '—', sub: q7.total ? `${q7.total} feitas` : 'nenhuma', iconeNome: 'questoes', href: '#/questoes' })}
      ${kpi({ rotulo: 'Pendências', valor: pend.length, sub: atrasadas ? `${atrasadas} atrasada(s)` : '', iconeNome: 'pendencias', tom: atrasadas ? 'alerta' : '', href: '#/pendencias' })}
    </div>

    <div class="grade-inicio">
      ${cartao({ titulo: 'Semana', iconeNome: 'calendario', classe: 'c-agenda', corpo: faixaSemana(m) + agendaDia(m),
        extra: `<span class="cartao-extras"><button class="btn-novo" data-novo="estudo">+ Estudo</button><a class="link-discreto" href="#/calendario">${icone('seta', 'ic-mini')}</a></span>` })}
      <div class="coluna">
        ${cartao({ titulo: 'Próximas avaliações', iconeNome: 'avaliacoes', corpo: blocoAvaliacoes(m), extra: '<button class="btn-novo" data-novo="avaliacao">+</button>' })}
        ${cartao({ titulo: 'Pendências', iconeNome: 'pendencias', corpo: blocoPendencias(m), extra: '<button class="btn-novo" data-novo="pendencia">+</button>' })}
      </div>
      <div class="coluna">
        ${cartao({ titulo: 'Sugestões por momento', iconeNome: 'lampada', corpo: blocoSugestoes(m, sugestoes, rets), classe: 'c-sugestoes' })}
        ${cartao({ titulo: 'Atalhos de IA', iconeNome: 'ia', corpo: blocoAtalhos(m, contextos), classe: 'c-atalhos' })}
      </div>
    </div>`;

  // Semana: escolher dia / trocar semana
  el.querySelectorAll('[data-dia]').forEach((b) => b.addEventListener('click', () => {
    diaSel = b.dataset.dia;
    render(el, m);
  }));
  el.querySelectorAll('[data-semana]').forEach((b) => b.addEventListener('click', () => {
    diaSel = somarDias(diaSel, +b.dataset.semana);
    render(el, m);
  }));

  ligarEstudos(el, m);
  ligarAvaliacoes(el, m);
  lembrarAberto(el);

  el.querySelectorAll('[data-pendencia]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      btn.disabled = true;
      try {
        await atualizar('Pendencias', btn.dataset.pendencia, { status: 'Feita' });
        aviso('Pendência concluída.');
      } catch (erro) {
        btn.disabled = false;
        aviso(erro.message);
      }
    })
  );

  el.querySelectorAll('[data-marcar]').forEach((b) => b.addEventListener('click', () => {
    const s = sugestoes[+b.dataset.marcar];
    novoEstudo(m, { data: m.hoje, cadeiraId: s.cadeiraId, assunto: s.assunto, atividade: s.titulo });
  }));
  el.querySelectorAll('[data-caminho]').forEach((b) => b.addEventListener('click', () => caminhos[b.dataset.caminho](m, sugestoes, acao)));

  const novos = { estudo: () => novoEstudo(m, { data: '' }), avaliacao: () => novaAvaliacao(m), pendencia: () => novaPendencia(m) };
  el.querySelectorAll('[data-novo]').forEach((btn) => btn.addEventListener('click', () => novos[btn.dataset.novo]()));

  el.querySelectorAll('[data-atalho]').forEach((btn) =>
    btn.addEventListener('click', async () => {
      const atalho = m.config.atalhosIA[+btn.dataset.atalho];
      const escolha = el.querySelector('#ia-contexto').value;
      let ctx = contextos[+escolha];
      if (escolha === 'livre' || !ctx) {
        const assunto = prompt('Sobre qual assunto?');
        if (!assunto) return;
        ctx = { assunto, cadeira: '' };
      }
      const texto = atalho.prompt
        .replaceAll('{assunto}', ctx.assunto)
        .replaceAll('{cadeira}', ctx.cadeira || 'Medicina')
        .replaceAll('{periodo}', m.config.periodo)
        .replace(/\s\(\)/g, '');
      if (await copiar(texto, 'Prompt copiado — cole no chat que abriu.')) window.open(m.config.iaUrl, '_blank', 'noopener');
    })
  );
}

// ── Caminhos do método ─────────────────────────────────────────────────

const caminhos = {
  /** Planejar: aulas de hoje e amanhã (pré-aula opcional), reservar bloco, sugestões com motivo. */
  planejar(m, sugestoes) {
    const aulas = [...aulasDoDia(m, m.hoje), ...aulasDoDia(m, somarDias(m.hoje, 1))].filter((a) => a.cadeiraId);
    const planejar = agruparPorMomento(sugestoes, []).planejar;
    abrirModal('Planejar', `
      <div class="planejar">
        <p class="meta">Escolha uma aula, reserve um bloco ou aceite uma sugestão. A pré-aula é opcional: pular é uma escolha normal.</p>
        ${aulas.length ? `<ul class="lista-simples empilhada">${aulas.map((a) => `<li>
          <span><b>${esc(a.data === m.hoje ? 'Hoje' : 'Amanhã')} ${esc(a.inicio)} · ${esc(a.assunto)}</b><small class="meta">${esc(nomeCadeira(m, a.cadeiraId))} · ${esc(a.tipo)}</small></span>
          <span class="planejar-botoes"><button class="btn-mini" data-pre="${esc(a.id)}">Pré-aula</button><button class="btn-mini" data-bloco="${esc(a.id)}">Reservar bloco</button></span></li>`).join('')}</ul>` : '<p class="meta">Sem aulas hoje e amanhã.</p>'}
        ${planejar.length ? `<p class="sug-grupo">Sugestões</p><ul class="lista-simples empilhada">${planejar.map((s, i) => `<li><span><b>${esc(s.titulo)}</b><small class="meta">${esc(s.motivo)}</small></span><button class="btn-mini" data-sug="${i}">Reservar bloco</button></li>`).join('')}</ul>` : ''}
        <button class="btn" data-livre>Reservar outro bloco</button>
      </div>`);
    const caixa = document.querySelector('.modal .planejar');
    const aula = (id) => m.aulas.find((a) => a.id === id);
    caixa.querySelectorAll('[data-bloco]').forEach((b) => b.addEventListener('click', () => {
      const a = aula(b.dataset.bloco);
      novoEstudo(m, { data: a.data, cadeiraId: a.cadeiraId, assunto: a.assunto, atividade: `Estudar ${a.assunto}` });
    }));
    caixa.querySelectorAll('[data-sug]').forEach((b) => b.addEventListener('click', () => {
      const s = planejar[+b.dataset.sug];
      novoEstudo(m, { data: m.hoje, cadeiraId: s.cadeiraId, assunto: s.assunto, atividade: s.titulo });
    }));
    caixa.querySelector('[data-livre]').addEventListener('click', () => novoEstudo(m, { data: m.hoje }));
    caixa.querySelectorAll('[data-pre]').forEach((b) => b.addEventListener('click', () => preAula(m, aula(b.dataset.pre))));
  },
  /** Aula: a de agora (se houver) ou a escolha. */
  aula(m, _s, acao) {
    location.hash = acao.aula ? acao.aula.rota : '#/aula';
  },
  /** Estudar: continuar, estudo planejado, sugestões de estudo ou escolher um assunto. */
  estudar(m, sugestoes) {
    const sessoes = (m.sessoes ?? []).filter((s) => ['aberta', 'pausada', 'planejada'].includes(s.estado) && s.cadeiraId && s.assunto).slice(0, 5);
    const estudar = agruparPorMomento(sugestoes, []).estudar;
    abrirModal('Estudar', `
      <div class="planejar">
        ${sessoes.length ? `<p class="sug-grupo">Onde você parou</p><ul class="lista-simples empilhada">${sessoes.map((s) => `<li><span><b>${esc(s.assunto)}</b><small class="meta">${esc(nomeCadeira(m, s.cadeiraId))} · ${esc(s.estado === 'planejada' ? `planejado${s.proximaData ? ` para ${formatoCurto(s.proximaData)}` : ''}` : s.estado)}</small></span><a class="btn-mini" href="${rotaEstudar(s.cadeiraId, s.assunto)}">Continuar</a></li>`).join('')}</ul>` : ''}
        ${estudar.length ? `<p class="sug-grupo">Sugestões</p><ul class="lista-simples empilhada">${estudar.slice(0, 5).map((s) => `<li><span><b>${esc(s.assunto)}</b><small class="meta">${esc(s.motivo)}</small></span><a class="btn-mini" href="${rotaEstudar(s.cadeiraId, s.assunto)}">Estudar</a></li>`).join('')}</ul>` : ''}
        <p class="sug-grupo">Outro assunto</p>
        <form class="convite" data-estudar-form>
          <select name="cadeira" required aria-label="Cadeira"><option value="">Cadeira…</option>${m.cadeiras.map((c) => `<option value="${esc(c.id)}">${esc(nomeCadeira(m, c.id))}</option>`).join('')}</select>
          <input name="assunto" required list="estudar-assuntos" class="filtro-texto" placeholder="Assunto" aria-label="Assunto"><datalist id="estudar-assuntos"></datalist>
          <button class="btn btn-principal" type="submit">Estudar</button>
        </form>
      </div>`);
    const caixa = document.querySelector('.modal .planejar');
    const form = caixa.querySelector('[data-estudar-form]');
    form.cadeira.addEventListener('change', () => {
      caixa.querySelector('#estudar-assuntos').innerHTML = assuntosDaCadeira(m, form.cadeira.value).map((a) => `<option value="${esc(a)}">`).join('');
    });
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      fecharModal();
      location.hash = rotaEstudar(form.cadeira.value, form.assunto.value.trim());
    });
    caixa.querySelectorAll('a').forEach((a) => a.addEventListener('click', () => fecharModal()));
  },
};

/** Pré-aula (opcional): anotar o que já sei ou formular uma pergunta. Fica pronta para a aula. */
function preAula(m, aula) {
  abrirModal(`Pré-aula · ${aula.assunto}`, `
    <form class="formulario" data-pre-form>
      <p class="formulario-intro">Opcional. A pergunta aparece no Modo Aula desta aula.</p>
      <div class="campo largo"><label for="pre-sei">O que já sei <small>(opcional)</small></label><textarea id="pre-sei" name="sei" rows="3"></textarea></div>
      <div class="campo largo"><label for="pre-pergunta">Uma pergunta para a aula <small>(opcional)</small></label><textarea id="pre-pergunta" name="pergunta" rows="2"></textarea></div>
      <div class="formulario-acoes"><button type="button" class="btn" data-fechar>Pular</button><button class="btn btn-principal" type="submit">Guardar</button></div>
    </form>`);
  const form = document.querySelector('.modal [data-pre-form]');
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const sei = form.sei.value.trim();
    const pergunta = form.pergunta.value.trim();
    try {
      if (pergunta) {
        await adicionar('Duvidas', { id: novoId('D'), criada: m.hoje, cadeira_id: aula.cadeiraId, assunto: aula.assunto, pergunta, motivo: '', tentativa: sei, resposta: '', fonte: '', link: '', status: 'Aberta', aula_id: aula.id, fila: '' }, { silencioso: true });
      } else if (sei) {
        await adicionar('Producoes', { id: novoId('P'), criada: m.hoje, atualizada: m.hoje, cadeira_id: aula.cadeiraId, assunto: aula.assunto, tipo: 'pre-aula', titulo: `Pré-aula: ${aula.assunto}`, etapas: JSON.stringify([['O que já sei', sei]]), estado: 'rascunho' }, { silencioso: true });
      }
      fecharModal();
      aviso('Pré-aula guardada. Ela aparece quando você entrar na aula.');
      avisarMudanca();
    } catch (falha) {
      aviso(falha.message);
    }
  });
}
