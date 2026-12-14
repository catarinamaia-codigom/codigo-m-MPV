// Tela FLASHCARDS (antigo Método Catarina) — revisão espaçada (FSRS) com cartões validados por
// ela (prioridade) e automáticos (Anki, IA). Estatísticas no estilo do Anki.

import { esc, formatar } from '../util/texto.js';
import { somarDias, diasEntre, formatoCurto } from '../util/datas.js';
import { icone } from '../ui/icones.js';
import { kpi, vazio, aviso, seletorCadeira, ligarFiltros, casa } from '../ui/componentes.js';
import { atualizar, adicionar, avisarMudanca, emSimulacao } from '../dados/dataSource.js';
import { nomeCadeira } from '../dados/consultas.js';
import { revisar, previa } from '../regras/fsrs.js';
import { novoCartao, novaDuvida, editarCartao, erroNoCartao } from './formularios.js';
import { mesmoAssunto } from '../regras/dominio.js';
import { mostrarImagens } from '../dados/drive.js';
import { importarAnki } from './importarAnki.js';
import { blocoConvidada, ligarConvidadas } from '../ui/convidadas.js';

const estado = { cadeira: '', assunto: '', busca: '' };
let sessao = null; // { fila: [ids], i, mostrando, feitos, ate?: ms (revisão curta) }

const novo = (c) => !c.revisoes;
/** Cartões já revisados que vencem até hoje (fora os tirados da fila por erro). */
export const cartoesVencidos = (m, filtro = () => true) =>
  m.cartoes.filter((c) => !c.suspenso && !novo(c) && (c.vence || m.hoje) <= m.hoje && filtro(c));

function filtro(c) {
  return (!estado.cadeira || c.cadeiraId === estado.cadeira) && (!estado.assunto || mesmoAssunto(c.assunto, estado.assunto));
}

/** Fila do dia: vencidos (validados primeiro, mais atrasados antes) + novos até o limite. */
export function montarFila(m, f = filtro) {
  const prior = (a, b) => Number(b.validado) - Number(a.validado) || (a.vence || '').localeCompare(b.vence || '');
  const venc = cartoesVencidos(m, f).sort(prior);
  const revisadosHoje = new Set(m.revisoes.filter((r) => r.data === m.hoje).map((r) => r.cartaoId));
  const novosHoje = m.cartoes.filter((c) => revisadosHoje.has(c.id) && c.revisoes === 1).length;
  const novos = m.cartoes.filter((c) => !c.suspenso && novo(c) && f(c)).sort(prior).slice(0, Math.max(0, m.config.cartoesNovosPorDia - novosHoje));
  return [...venc, ...novos].map((c) => c.id);
}

function estatisticas(m) {
  const dias = 14;
  const passadas = Array.from({ length: dias }, (_, i) => somarDias(m.hoje, i - dias + 1));
  const futuras = Array.from({ length: dias }, (_, i) => somarDias(m.hoje, i));
  const revPorDia = passadas.map((d) => m.revisoes.filter((r) => r.data === d).length);
  const vencePorDia = futuras.map((d, i) => m.cartoes.filter((c) => !novo(c) && (i === 0 ? (c.vence || m.hoje) <= d : c.vence === d)).length);
  const ultimos30 = m.revisoes.filter((r) => diasEntre(r.data, m.hoje) <= 30);
  const maduras = ultimos30.filter((r) => r.intervalo > 1 || r.nota > 1);
  const retencao = ultimos30.length ? Math.round((ultimos30.filter((r) => r.nota > 1).length / ultimos30.length) * 100) : null;
  const max = (xs) => Math.max(1, ...xs);
  const colunas = (rotulos, valores, classe) => `
    <div class="grafico-barras ${classe}">
      ${valores.map((v, i) => `<div class="gb-col" title="${esc(rotulos[i])}: ${v}"><span class="gb-valor">${v || ''}</span><span class="gb-barra ${v ? '' : 'zero'}" style="height:${Math.round((v / max(valores)) * 100)}%"></span><span class="gb-rotulo">${esc(rotulos[i])}</span></div>`).join('')}
    </div>`;
  const rot = (ds) => ds.map((d) => formatoCurto(d).slice(0, 2));
  return { retencao, maduras: maduras.length, html: `
    <div class="grade-2">
      <section class="cartao"><header class="cartao-topo"><h2>${icone('relogio')}<span>Revisões nos últimos 14 dias</span></h2></header>
        <div class="cartao-corpo">${colunas(rot(passadas), revPorDia, 'passado')}</div></section>
      <section class="cartao"><header class="cartao-topo"><h2>${icone('calendario')}<span>Previsão: próximos 14 dias</span></h2></header>
        <div class="cartao-corpo">${colunas(rot(futuras), vencePorDia, 'futuro')}</div></section>
    </div>` };
}

function telaRevisao(el, m) {
  const id = sessao.fila[sessao.i];
  const c = m.cartoes.find((x) => x.id === id);
  const acabouTempo = sessao.ate && Date.now() >= sessao.ate && !sessao.mostrando;
  if (!c || acabouTempo) {
    const { feitos, ate, inicio } = sessao;
    const faltaram = sessao.fila.length - sessao.i;
    sessao = null;
    clearInterval(relogioSessao);
    const minutos = Math.max(1, Math.round((Date.now() - inicio) / 60000));
    el.innerHTML = `<div class="revisao-fim">
      <span class="revisao-fim-icone">${icone('checkCirculo')}</span>
      <h1>${acabouTempo ? 'Tempo encerrado' : 'Revisão concluída'}</h1>
      <p>${feitos} cartão(ões) em ${minutos} min. ${acabouTempo && faltaram ? `Ficaram ${faltaram} para depois. ` : ''}${emSimulacao() ? 'No modo simulação nada foi salvo.' : 'Tudo gravado na planilha.'}</p>
      <a class="btn btn-principal" href="#/metodo">Voltar aos Flashcards</a>
    </div>`;
    avisarMudanca();
    return;
  }
  const dias = c.ultima ? diasEntre(c.ultima, m.hoje) : 0;
  const botoes = previa(c, dias, m.config.retencaoDesejada);
  const restantes = sessao.fila.length - sessao.i;
  el.innerHTML = `
    <div class="revisao">
      <div class="revisao-topo">
        <span>${restantes} restante(s)</span>
        ${sessao.ate ? `<span class="tag tag-tempo" data-tempo-sessao>${tempoRestante()}</span>` : ''}
        <span class="tag">${esc(nomeCadeira(m, c.cadeiraId))}${c.assunto ? ` · ${esc(c.assunto)}` : ''}</span>
        ${c.validado ? '<span class="tag tag-ok">validado</span>' : `<span class="tag">${esc(c.origem)}</span>`}
        <button class="btn-mini" data-duvida-extra title="Surgiu uma dúvida? Anote para sanar depois (o cartão continua aqui)">${icone('duvidas', 'ic-mini')} + Dúvida</button>
        ${c.de === 'dona' ? '' : `<button class="btn-mini" data-erro-cartao title="Algo errado neste flashcard? Anote o erro e o conserto; ele pode sair da fila até corrigir">${icone('alerta', 'ic-mini')} Erro no cartão</button>`}
        <button class="btn-mini" data-sair>${icone('fechar', 'ic-mini')} Encerrar</button>
      </div>
      <div class="revisao-cartao">
        <p class="revisao-frente">${formatar(c.frente)}</p>
        ${c.imagemFrente ? `<img class="revisao-imagem" data-imagem-drive="${esc(c.imagemFrente)}" alt="Imagem da frente">` : ''}
        ${sessao.mostrando ? `<hr><p class="revisao-verso">${formatar(c.verso)}</p>${c.imagemVerso ? `<img class="revisao-imagem" data-imagem-drive="${esc(c.imagemVerso)}" alt="Imagem do verso">` : ''}${c.fonte ? `<p class="meta">Fonte: ${esc(c.fonte)}</p>` : ''}` : ''}
      </div>
      <div class="revisao-acoes">
        ${sessao.mostrando
          ? botoes.map((b) => `<button class="btn-nota nota-${b.nota}" data-nota="${b.nota}"><b>${esc(b.nome)}</b><small>${b.dias === 1 ? 'amanhã' : `${b.dias} dias`}</small><kbd>${b.tecla}</kbd></button>`).join('')
          : `<button class="btn btn-principal btn-largo" data-mostrar>Mostrar resposta <kbd>espaço</kbd></button>`}
      </div>
      <p class="nota">Tente responder em voz alta antes de virar. Atalhos: espaço vira; 1 Errei · 2 Difícil · 3 Bom · 4 Fácil.</p>
    </div>`;

  mostrarImagens(el);
  const responder = (nota) => {
    const r = revisar(c, nota, dias, m.config.retencaoDesejada);
    const vence = somarDias(m.hoje, r.intervalo);
    const campos = { estabilidade: r.estabilidade, dificuldade: r.dificuldade, revisoes: r.revisoes, lapsos: r.lapsos, ultima: m.hoje, vence };
    Object.assign(c, campos); // atualiza a tela na hora; a planilha grava em segundo plano
    m.revisoes.push({ data: m.hoje, cartaoId: c.id, nota, intervalo: r.intervalo });
    Promise.all([
      atualizar('Cartoes', c.id, campos, { silencioso: true }),
      adicionar('Revisoes', { data: m.hoje, cartao_id: c.id, nota, intervalo: r.intervalo }, { silencioso: true }),
    ]).catch((e) => aviso(`Não gravou a revisão: ${e.message}`));
    if (nota === 1) sessao.fila.push(c.id); // errou: volta no fim da fila de hoje
    sessao.i += 1;
    sessao.feitos += 1;
    sessao.mostrando = false;
    telaRevisao(el, m);
  };
  el.querySelector('[data-mostrar]')?.addEventListener('click', () => {
    sessao.mostrando = true;
    telaRevisao(el, m);
  });
  el.querySelectorAll('[data-nota]').forEach((b) => b.addEventListener('click', () => responder(+b.dataset.nota)));
  el.querySelector('[data-sair]').addEventListener('click', () => {
    sessao = null;
    clearInterval(relogioSessao);
    avisarMudanca();
  });
  el.querySelector('[data-duvida-extra]').addEventListener('click', () => novaDuvida(m, { cadeiraId: c.cadeiraId, assunto: c.assunto }));
  el.querySelector('[data-erro-cartao]')?.addEventListener('click', () => erroNoCartao(m, c, { aoSalvo: () => {
    if (!c.suspenso) return;
    sessao.fila = sessao.fila.filter((x, i) => i <= sessao.i || x !== c.id); // não volta no fim da fila
    sessao.i += 1; // fora da fila: passa para o próximo
    sessao.mostrando = false;
    telaRevisao(el, m);
  } }));
  clearInterval(relogioSessao);
  if (sessao.ate) relogioSessao = setInterval(() => {
    const t = document.querySelector('[data-tempo-sessao]');
    if (!t || !sessao) return clearInterval(relogioSessao);
    t.textContent = tempoRestante();
  }, 1000);
  teclas = (e) => {
    // Digitando (ou com uma janela aberta, ex.: + Dúvida) as teclas não respondem o cartão
    if (!sessao || e.target.closest('input, textarea, select') || document.querySelector('.modal-fundo')) return;
    if (e.key === ' ' && !sessao.mostrando) {
      e.preventDefault();
      sessao.mostrando = true;
      telaRevisao(el, m);
    } else if (sessao.mostrando && ['1', '2', '3', '4'].includes(e.key)) responder(+e.key);
  };
}
let teclas = () => {};
let relogioSessao = 0;
function tempoRestante() {
  const ms = Math.max(0, (sessao?.ate ?? 0) - Date.now());
  const s = Math.ceil(ms / 1000);
  return ms ? `${Math.floor(s / 60)}:${String(s % 60).padStart(2, '0')} restantes` : 'último cartão';
}
const comecarSessao = (el, m, fila, minutos = 0) => {
  if (!fila.length) return aviso('Nada para revisar aqui agora.');
  sessao = { fila: [...fila], i: 0, mostrando: false, feitos: 0, inicio: Date.now(), ate: minutos ? Date.now() + minutos * 60000 : 0 };
  telaRevisao(el, m);
};
document.addEventListener('keydown', (e) => teclas(e));

export function render(el, m, params) {
  teclas = () => {};
  if (sessao) return telaRevisao(el, m);
  const redesenhar = () => render(el, m, params);
  const fila = montarFila(m);
  const venc = cartoesVencidos(m, filtro).length;
  const novos = fila.length - venc;
  const hoje = m.revisoes.filter((r) => r.data === m.hoje).length;
  const est = estatisticas(m);
  const idsFiltrados = new Set(m.cartoes.filter(filtro).map((c) => c.id));
  const respondidas = m.revisoes.filter((r) => idsFiltrados.has(r.cartaoId));
  const lista = m.cartoes.filter(filtro).filter((c) => casa(`${c.frente} ${c.verso} ${c.assunto}`, estado.busca));
  const assuntos = [...new Set(m.cartoes.filter((c) => !estado.cadeira || c.cadeiraId === estado.cadeira).map((c) => c.assunto).filter(Boolean))];

  el.innerHTML = `
    <header class="cabecalho cabecalho-linha">
      <div><p class="sobretitulo">Revisão espaçada · FSRS</p><h1>Flashcards</h1></div>
      <div class="acoes-topo">
        <button class="btn" data-anki>${icone('arquivo', 'ic-mini')} Importar do Anki</button>
        <button class="btn" data-novo>${icone('flashcard', 'ic-mini')} + Cartão</button>
        <button class="btn btn-principal" data-comecar ${fila.length ? '' : 'disabled'}>${icone('metodo', 'ic-mini')} Revisar agora (${fila.length})</button>
      </div>
    </header>
    <div class="revisao-curta" role="group" aria-label="Revisão curta">
      <span class="meta">Revisão curta</span>
      ${[5, 10, 15].map((n) => `<button class="chip-tempo" data-curta="${n}" ${fila.length ? '' : 'disabled'}>${icone('relogio', 'ic-mini')} ${n} min</button>`).join('')}
      <span class="meta">${fila.length ? 'para quando o tempo apertar: começa pelos mais atrasados' : 'nada para revisar agora'}</span>
    </div>
    <div class="filtros">
      ${seletorCadeira(m, estado.cadeira)}
      <select class="filtro-select" data-filtro-select="assunto" aria-label="Assunto"><option value="">Todos os assuntos</option>${assuntos.map((a) => `<option ${a === estado.assunto ? 'selected' : ''}>${esc(a)}</option>`).join('')}</select>
    </div>
    <div class="kpis">
      ${kpi({ rotulo: 'Para revisar hoje', valor: venc, tom: venc ? 'alerta' : '', iconeNome: 'relogio' })}
      ${kpi({ rotulo: 'Novos na fila', valor: novos, sub: `limite ${m.config.cartoesNovosPorDia}/dia` })}
      ${kpi({ rotulo: 'Revisados hoje', valor: hoje, tom: hoje ? 'ok' : '' })}
      ${kpi({ rotulo: 'Retenção (30 dias)', valor: est.retencao === null ? '—' : `${est.retencao}%`, sub: `meta ${Math.round(m.config.retencaoDesejada * 100)}%` })}
      ${kpi({ rotulo: 'Cartões', valor: m.cartoes.filter(filtro).length, sub: `${m.cartoes.filter((c) => filtro(c) && c.validado).length} validados` })}
      ${kpi({ rotulo: 'Respondidos', valor: respondidas.length, sub: `${new Set(respondidas.map((r) => r.cartaoId)).size} flashcards diferentes` })}
    </div>
    ${painelHoje(m)}
    ${painelErros(m)}
    ${m.cartoes.length ? est.html : ''}
    <section class="cartao">
      <header class="cartao-topo"><h2>${icone('flashcard')}<span>Flashcards</span></h2>
        <input class="filtro-texto" type="search" placeholder="Buscar nos cartões" data-filtro-texto="busca" value="${esc(estado.busca)}"></header>
      <div class="cartao-corpo">
        ${lista.length ? `<table class="tabela">
          <thead><tr><th>Frente</th><th>Cadeira · assunto</th><th>Origem</th><th>Próxima</th><th>Revisões</th><th></th></tr></thead>
          <tbody>${lista.slice(0, 200).map((c) => `<tr>
            <td class="t-forte">${esc(c.frente.slice(0, 140))}${c.erro ? ` <span class="tag tag-alerta" title="${esc(c.erro)}">erro</span>` : ''}</td>
            <td>${esc(nomeCadeira(m, c.cadeiraId))}${c.assunto ? ` · ${esc(c.assunto)}` : ''}</td>
            <td>${c.validado ? '<span class="tag tag-ok">validado</span>' : `<span class="tag">${esc(c.origem)}</span>`}${c.de === 'dona' ? ' <span class="tag tag-convidada" title="Cartão compartilhado pela Catarina; o seu progresso é só seu">da Catarina</span>' : ''}</td>
            <td>${c.suspenso ? '<span class="tag">fora da fila</span>' : novo(c) ? '<span class="tag">novo</span>' : c.vence <= m.hoje ? '<span class="tag tag-alerta">hoje</span>' : esc(formatoCurto(c.vence))}</td>
            <td>${c.revisoes}${c.lapsos ? ` <small class="meta">(${c.lapsos} erro${c.lapsos > 1 ? 's' : ''})</small>` : ''}</td>
            <td>${c.de === 'dona' ? '' : `<button class="btn-mini" data-editar-cartao="${esc(c.id)}" title="Editar este flashcard" aria-label="Editar flashcard">${icone('anotacao', 'ic-mini')}</button>`}</td>
          </tr>`).join('')}</tbody></table>${lista.length > 200 ? `<p class="nota">Mostrando 200 de ${lista.length}. Use a busca.</p>` : ''}`
          : vazio('Nenhum cartão ainda. Crie um com “+ Cartão”, transforme uma dúvida sanada em cartão ou importe do Anki.')}
      </div>
    </section>
    ${cartoesDasAlunas(m)}`;

  ligarFiltros(el, estado, redesenhar);
  ligarConvidadas(el, redesenhar);
  el.querySelector('[data-novo]').addEventListener('click', () => novoCartao(m, { cadeiraId: estado.cadeira, assunto: estado.assunto }));
  el.querySelector('[data-anki]').addEventListener('click', () => importarAnki(m));
  el.querySelector('[data-comecar]').addEventListener('click', () => comecarSessao(el, m, fila));
  el.querySelectorAll('[data-curta]').forEach((b) => b.addEventListener('click', () => comecarSessao(el, m, fila, +b.dataset.curta)));
  el.querySelectorAll('[data-revisar-grupo]').forEach((b) => b.addEventListener('click', () => {
    const [cad, ass] = JSON.parse(b.dataset.revisarGrupo);
    comecarSessao(el, m, montarFila(m, (c) => c.cadeiraId === cad && (!ass || mesmoAssunto(c.assunto, ass))));
  }));
  const achar = (id) => m.cartoes.find((c) => c.id === id);
  el.querySelectorAll('[data-editar-cartao]').forEach((b) => b.addEventListener('click', () => editarCartao(m, achar(b.dataset.editarCartao))));
  el.querySelector('[data-baixar-erros]')?.addEventListener('click', () => baixarErros(m));
}

/** Para hoje: a fila separada por cadeira e assunto, cada grupo com o seu botão de revisar. */
function painelHoje(m) {
  const fila = montarFila(m, () => true).map((id) => m.cartoes.find((c) => c.id === id)).filter(Boolean);
  if (!fila.length) return '';
  const porCadeira = new Map();
  for (const c of fila) {
    if (!porCadeira.has(c.cadeiraId)) porCadeira.set(c.cadeiraId, new Map());
    const ass = porCadeira.get(c.cadeiraId);
    const chave = c.assunto || 'Sem assunto';
    ass.set(chave, (ass.get(chave) || 0) + 1);
  }
  const grupos = [...porCadeira.entries()].sort((a, b) => sum(b[1]) - sum(a[1]));
  return `<section class="cartao painel-hoje"><header class="cartao-topo"><h2>${icone('relogio')}<span>Para hoje</span></h2><span class="meta">${fila.length} flashcards · por cadeira e assunto</span></header>
    <div class="cartao-corpo">${grupos.map(([cad, assuntos]) => `
      <details class="grupo-hoje">
        <summary><span class="t-forte">${esc(nomeCadeira(m, cad))}</span><span class="grupo-contagem">${sum(assuntos)}</span>
          <button class="btn-mini" data-revisar-grupo="${esc(JSON.stringify([cad, '']))}">Revisar</button></summary>
        <ul class="lista-simples">${[...assuntos.entries()].sort((a, b) => b[1] - a[1]).map(([ass, n]) => `<li><span>${esc(ass)}</span><span class="planejar-botoes"><b>${n}</b>
          <button class="btn-mini" data-revisar-grupo="${esc(JSON.stringify([cad, ass === 'Sem assunto' ? '' : ass]))}">Revisar</button></span></li>`).join('')}</ul>
      </details>`).join('')}</div></section>`;
}
const sum = (mapa) => [...mapa.values()].reduce((a, b) => a + b, 0);

/** Flashcards com erro anotado: lista para corrigir e baixar em PDF. */
function painelErros(m) {
  const erros = m.cartoes.filter((c) => c.erro);
  if (!erros.length) return '';
  return `<section class="cartao painel-erros"><header class="cartao-topo"><h2>${icone('alerta')}<span>Flashcards com erro</span></h2>
      <span class="planejar-botoes"><span class="meta">${erros.length} · ${erros.filter((c) => c.suspenso).length} fora da fila</span>
      <button class="btn-mini" data-baixar-erros title="Abre a lista pronta para salvar em PDF (flashcard inteiro, o erro e o conserto)">${icone('baixar', 'ic-mini')} Baixar PDF</button></span></header>
    <div class="cartao-corpo"><ul class="lista-simples empilhada">${erros.map((c) => `<li><span><b>${esc(c.frente.slice(0, 120))}</b>
      <small class="meta">Erro: ${esc(c.erro)}${c.erroConserto ? ` · Conserto: ${esc(c.erroConserto)}` : ''}${c.erroEm ? ` · ${formatoCurto(c.erroEm)}` : ''}${c.suspenso ? ' · fora da fila' : ''}</small></span>
      <span class="planejar-botoes"><button class="btn-mini" data-editar-cartao="${esc(c.id)}">Corrigir</button></span></li>`).join('')}</ul></div></section>`;
}

/** Página para imprimir / salvar em PDF com os flashcards com erro. */
function baixarErros(m) {
  const erros = m.cartoes.filter((c) => c.erro);
  const bloco = (c, i) => `<article><h2>${i + 1}. ${esc(nomeCadeira(m, c.cadeiraId))}${c.assunto ? ` · ${esc(c.assunto)}` : ''}</h2>
    <p class="r">Frente</p><div>${formatar(c.frente)}</div>
    <p class="r">Verso</p><div>${formatar(c.verso)}</div>
    ${c.fonte ? `<p class="r">Fonte</p><div>${esc(c.fonte)}</div>` : ''}
    <p class="r erro">Erro encontrado${c.erroEm ? ` em ${formatoCurto(c.erroEm)}` : ''}</p><div>${formatar(c.erro)}</div>
    <p class="r">Conserto</p><div>${c.erroConserto ? formatar(c.erroConserto) : '<span class="vazio">ainda não sei</span>'}</div>
    <p class="id">${esc(c.id)}</p></article>`;
  const html = `<!doctype html><html lang="pt-BR"><head><meta charset="utf-8"><title>Flashcards com erro · Código M · ${m.hoje}</title>
    <style>body{font:14px/1.5 -apple-system,system-ui,'Segoe UI',sans-serif;color:#1d1b1b;margin:32px;max-width:760px}
    h1{font-size:22px;margin:0 0 4px}.sub{color:#5f5a59;margin:0 0 24px}article{border:1px solid #ebe8e6;border-radius:12px;padding:14px 18px;margin:0 0 14px;break-inside:avoid}
    h2{font-size:15px;margin:0 0 8px}.r{font-size:11px;text-transform:uppercase;letter-spacing:.04em;color:#8f8988;margin:10px 0 2px}.r.erro{color:#b3122e}
    .id{font-size:10px;color:#b0aaa8;margin:10px 0 0}.vazio{color:#8f8988}@media print{body{margin:0}}</style></head>
    <body><h1>Flashcards com erro</h1><p class="sub">${erros.length} flashcard(s) · gerado em ${m.hoje.split('-').reverse().join('/')} · use “Salvar como PDF” na janela de impressão</p>
    ${erros.map(bloco).join('')}<script>addEventListener('load',()=>setTimeout(()=>print(),300))</script></body></html>`;
  const janela = window.open('', '_blank');
  if (!janela) return aviso('O navegador bloqueou a janela. Permita pop-ups para o Código M e tente de novo.');
  janela.document.write(html);
  janela.document.close();
}

/**
 * Visão da Catarina: cartões de cada aluna convidada, à parte e só para
 * leitura (não entram na sua fila de revisão).
 */
function cartoesDasAlunas(m) {
  return (m.convidadas ?? [])
    .filter((a) => a.cartoes.length)
    .map((a) => {
      const lista = a.cartoes.filter(filtro).filter((c) => casa(`${c.frente} ${c.verso} ${c.assunto}`, estado.busca));
      const revisadas = new Set(a.revisoes.map((r) => r.cartaoId));
      return blocoConvidada({
        aluna: a, area: 'cartoes', titulo: 'Cartões', contagem: lista.length,
        corpo: lista.length ? `<table class="tabela">
          <thead><tr><th>Frente</th><th>Verso</th><th>Cadeira · assunto</th><th>Estudado</th></tr></thead>
          <tbody>${lista.slice(0, 200).map((c) => `<tr>
            <td class="t-forte">${esc(c.frente.slice(0, 140))}</td>
            <td>${esc(c.verso.slice(0, 140))}</td>
            <td>${esc(nomeCadeira(m, c.cadeiraId))}${c.assunto ? ` · ${esc(c.assunto)}` : ''}</td>
            <td>${c.revisoes || revisadas.has(c.id) ? `${c.revisoes}×` : '<span class="tag">novo</span>'}</td>
          </tr>`).join('')}</tbody></table>` : vazio('Nenhum cartão com esses filtros.'),
      });
    })
    .join('');
}

/** Começa a revisão já filtrada (ex.: botão "Revisar este assunto"). */
export function revisarAssunto(cadeiraId, assunto) {
  estado.cadeira = cadeiraId;
  estado.assunto = assunto;
  location.hash = '#/metodo';
}

/**
 * Começa a estudar agora os cartões de um assunto.
 * todos = false: os vencidos e os novos (como no dia a dia);
 * todos = true: todos os cartões do assunto (ex.: véspera de prova).
 */
export function estudarAssunto(m, cadeiraId, assunto, { todos = false } = {}) {
  estado.cadeira = cadeiraId;
  estado.assunto = assunto;
  const daqui = (c) => c.cadeiraId === cadeiraId && mesmoAssunto(c.assunto, assunto);
  const fila = todos
    ? m.cartoes.filter(daqui).sort((a, b) => (a.vence || '').localeCompare(b.vence || '')).map((c) => c.id)
    : montarFila(m, daqui);
  if (!fila.length) return aviso('Nenhum cartão para revisar agora neste assunto.');
  sessao = { fila, i: 0, mostrando: false, feitos: 0, inicio: Date.now() };
  if (location.hash === '#/metodo') window.dispatchEvent(new HashChangeEvent('hashchange'));
  else location.hash = '#/metodo';
}


