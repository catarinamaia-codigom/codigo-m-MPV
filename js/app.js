// Código M — inicialização, menu lateral, barra do topo e navegação.

import { carregar, emSimulacao, mensagemCarga, precisaDona, acabouDePreencher, linkPlanilha, viaPortal } from './dados/dataSource.js';
import { chamarPortal, urlPortal } from './dados/portal.js';
import * as google from './dados/google.js';
import { aviso, abrirModal, fecharModal } from './ui/componentes.js';
import { adicionar, novoId } from './dados/dataSource.js';
import { icone } from './ui/icones.js';
import { arrumarMesa, mostrarPagina } from './ui/visualizador.js';
import { esc } from './util/texto.js';
import { formatoLongo, paraISO } from './util/datas.js';
import { nomeCadeira, pendenciasAbertas } from './dados/consultas.js';
import { cartoesVencidos } from './telas/metodo.js';
import { REGISTROS } from './telas/formularios.js';
import { oQueEstaAberto, reabrir, voltarParaAltura } from './ui/lugar.js';
import { papelAtual } from './dados/arquivos.js';
import * as inicio from './telas/inicio.js';
import * as calendario from './telas/calendario.js';
import * as cadeiras from './telas/cadeiras.js';
import * as duvidas from './telas/duvidas.js';
import * as questoes from './telas/questoes.js';
import * as metodo from './telas/metodo.js';
import * as materiais from './telas/materiais.js';
import * as notas from './telas/notas.js';
import * as pendencias from './telas/pendencias.js';
import * as configuracoes from './telas/configuracoes.js';
import * as busca from './telas/busca.js';
import * as aula from './telas/aula.js';
import * as estudar from './telas/estudar.js';
import * as revisar from './telas/revisar.js';
import * as conceito from './telas/conceito.js';
import * as sistemas from './telas/sistemas.js';

const MENU = [
  { grupo: 'Hoje' },
  { rota: 'inicio', nome: 'Hoje', icone: 'inicio', tela: inicio },
  { rota: 'calendario', nome: 'Calendário', icone: 'calendario', tela: calendario },
  { rota: 'pendencias', nome: 'Pendências', icone: 'pendencias', tela: pendencias, contador: (m) => pendenciasAbertas(m).length },
  { grupo: 'Estudo' },
  { rota: 'cadeiras', nome: 'Cadeiras', icone: 'cadeiras', tela: cadeiras },
  { rota: 'sistemas', nome: 'Sistemas', icone: 'corpo', tela: sistemas },
  { rota: 'metodo', nome: 'Flashcards', icone: 'metodo', tela: metodo, contador: (m) => cartoesVencidos(m).length },
  { rota: 'duvidas', nome: 'Dúvidas', icone: 'duvidas', tela: duvidas, contador: (m) => m.duvidas.filter((d) => !d.sanada).length },
  { rota: 'questoes', nome: 'Questões', icone: 'questoes', tela: questoes },
  { rota: 'materiais', nome: 'Materiais', icone: 'materiais', tela: materiais },
  { grupo: 'Notas' },
  { rota: 'avaliacoes', nome: 'Avaliações e notas', icone: 'avaliacoes', tela: notas },
  { rota: 'configuracoes', nome: 'Configurações', icone: 'configuracoes', tela: configuracoes, rodape: true },
];
const TELAS = MENU.filter((i) => i.rota);
const OCULTAS = {
  busca: { rota: 'busca', nome: 'Busca', icone: 'inicio', tela: busca },
  // Método Código M: Aula, Estudar e Revisar (abertos pela tela Hoje, pelo assunto e pela agenda)
  aula: { rota: 'aula', nome: 'Aula', icone: 'aula', tela: aula },
  estudar: { rota: 'estudar', nome: 'Estudar', icone: 'estudo', tela: estudar },
  revisar: { rota: 'revisar', nome: 'Revisar', icone: 'metodo', tela: revisar },
  conceito: { rota: 'conceito', nome: 'Conceito', icone: 'lampada', tela: conceito },
};

// ?demo no endereço abre a demonstração (dados de exemplo, nada é salvo)
const DEMO = new URLSearchParams(location.search).has('demo');
const elCapa = document.getElementById('capa');
let comecou = false;
const elTela = document.getElementById('tela');
const elMenu = document.getElementById('menu');
let modelo;
let nomeDaTela = '';
let profundidade = 0; // quantos passos dá para voltar dentro do site
const lugares = new Map(); // passo → onde a tela estava (altura, o que estava aberto e o nome dela)
let contexto = {}; // cadeira/assunto da tela atual, usado no "+ Registrar"

function montarMenu() {
  const item = (i) => {
    const n = i.contador && modelo ? i.contador(modelo) : 0;
    return `<li><a href="#/${i.rota}" data-rota="${i.rota}" title="${esc(i.nome)}">${icone(i.icone)}<span>${esc(i.nome)}</span>${n ? `<b class="contador">${n}</b>` : ''}</a></li>`;
  };
  let html = '';
  let aberto = false;
  for (const i of MENU.filter((x) => !x.rodape)) {
    if (i.grupo) {
      html += `${aberto ? '</ul>' : ''}<p class="menu-secao">${esc(i.grupo)}</p><ul>`;
      aberto = true;
    } else html += item(i);
  }
  html += `</ul><ul class="menu-rodape">${MENU.filter((x) => x.rodape).map(item).join('')}</ul>`;
  elMenu.innerHTML = html;
}

/** Menu lateral recolhido (só ícones): mais espaço de tela. Lembrado neste navegador. */
const CHAVE_MENU = 'codigom.menuRecolhido';
function montarRecolherMenu() {
  if (document.getElementById('recolher-menu')) return;
  const botao = document.createElement('button');
  botao.id = 'recolher-menu';
  botao.className = 'recolher-menu';
  const aplicar = (recolhido) => {
    document.body.classList.toggle('menu-recolhido', recolhido);
    botao.innerHTML = icone(recolhido ? 'proximo' : 'anterior', 'ic-mini');
    botao.title = recolhido ? 'Abrir o menu' : 'Recolher o menu (mais espaço)';
    botao.setAttribute('aria-label', botao.title);
    botao.setAttribute('aria-expanded', String(!recolhido));
  };
  let recolhido = false;
  try {
    recolhido = localStorage.getItem(CHAVE_MENU) === '1';
  } catch {
    /* sem armazenamento */
  }
  aplicar(recolhido);
  botao.addEventListener('click', () => {
    recolhido = !document.body.classList.contains('menu-recolhido');
    aplicar(recolhido);
    arrumarMesa();
    try {
      localStorage.setItem(CHAVE_MENU, recolhido ? '1' : '0');
    } catch {
      /* sem armazenamento */
    }
  });
  document.querySelector('.lateral .marca').after(botao);
}

function montarBarra() {
  montarRecolherMenu();
  document.getElementById('abrir-menu').innerHTML = icone('menu');
  document.getElementById('abrir-menu').addEventListener('click', () => document.body.classList.add('menu-aberto'));
  document.getElementById('fundo-menu').addEventListener('click', () => document.body.classList.remove('menu-aberto'));

  const voltar = document.getElementById('voltar');
  voltar.innerHTML = `${icone('anterior', 'ic-mini')}<span>Voltar</span>`;
  voltar.addEventListener('click', () => {
    if (profundidade > 0) history.back();
    else location.hash = '#/inicio';
  });

  const btn = document.getElementById('registrar');
  const menu = document.getElementById('registrar-menu');
  btn.innerHTML = `<span aria-hidden="true">+</span> Registrar`;
  menu.innerHTML = REGISTROS.map((r) => `<button role="menuitem" data-registro="${r.tipo}">${icone(r.icone, 'ic-mini')}<span>${esc(r.nome)}</span></button>`).join('');
  const fechar = () => {
    menu.hidden = true;
    btn.setAttribute('aria-expanded', 'false');
  };
  btn.addEventListener('click', (e) => {
    e.stopPropagation();
    menu.hidden = !menu.hidden;
    btn.setAttribute('aria-expanded', String(!menu.hidden));
  });
  document.addEventListener('click', fechar);
  menu.addEventListener('click', (e) => {
    const b = e.target.closest('[data-registro]');
    if (!b) return;
    fechar();
    REGISTROS.find((r) => r.tipo === b.dataset.registro).abrir(modelo, { ...contexto, data: modelo.hoje });
  });

  document.getElementById('busca').addEventListener('submit', (e) => {
    e.preventDefault();
    const t = document.getElementById('busca-texto').value.trim();
    if (t) location.hash = `#/busca/${encodeURIComponent(t)}`;
  });
}

/**
 * Convidadas: leitura não registra nada; colaboradora só envia materiais;
 * aluna registra o que é dela (dúvidas, estudos, cartões…), sem mexer na
 * estrutura da Catarina e sem excluir nada.
 */
const REGISTROS_ALUNA = ['duvida', 'questao', 'estudo', 'atividade', 'cartao', 'material', 'modoaula', 'avaliacao', 'pendencia'];
function aplicarPapel() {
  const p = DEMO ? 'dona' : papelAtual(modelo).papel;
  document.body.dataset.papel = p;
  document.querySelectorAll('#registrar-menu [data-registro]').forEach((b) => {
    b.hidden = (p === 'colaboradora' && b.dataset.registro !== 'material') || (p === 'aluna' && !REGISTROS_ALUNA.includes(b.dataset.registro));
  });
}

/**
 * Combinado do MVP: na primeira entrada a aluna confirma que os registros
 * dela ficam no Drive da Catarina (dona), que pode vê-los e usá-los.
 */
function pedirCombinado() {
  if (!viaPortal() || modelo.quem?.aceite) return;
  const quem = modelo.quem ?? {};
  abrirModal('Bem-vinda ao Código M', `
    <div class="combinado">
      <p>Oi, ${esc(String(quem.nome || '').split(' ')[0])}! Você está usando o Código M da <b>Catarina</b> como aluna convidada (versão de teste).</p>
      <ul>
        <li>Tudo o que você registrar (dúvidas, cartões, estudos, questões, notas e ideias) fica guardado no <b>Drive da Catarina</b>, dona do Código M. Ela pode ver e usar esses dados para melhorar o sistema.</li>
        <li>Seus registros não aparecem para outras pessoas. Os materiais que você enviar ficam disponíveis no Código M.</li>
        <li>Você vê as cadeiras, aulas e materiais compartilhados; não dá para excluir nada.</li>
      </ul>
      <div class="combinado-acoes">
        <button class="btn" data-recusar>Agora não</button>
        <button class="btn btn-principal" data-aceitar>Concordo e quero usar</button>
      </div>
    </div>`, { fechavel: false });
  document.querySelector('[data-aceitar]').addEventListener('click', async (e) => {
    e.target.disabled = true;
    try {
      const r = await chamarPortal('aceitar');
      modelo.quem.aceite = r.aceite || 'sim';
      fecharModal();
      aviso('Combinado! Bons estudos.');
    } catch (erro) {
      e.target.disabled = false;
      aviso(erro.message);
    }
  });
  document.querySelector('[data-recusar]').addEventListener('click', () => {
    fecharModal();
    google.sair();
    mostrarCapa('Tudo bem. Quando quiser usar, é só entrar de novo.');
  });
}

function montarAvisos() {
  aplicarPapel();
  if (!document.querySelector('.modal-fundo[data-fixo]')) pedirCombinado();
  const forcado = modelo.hoje !== paraISO(new Date());
  const simulacao = emSimulacao();
  const conta = google.configurado()
    ? simulacao
      ? `<button class="btn btn-google" id="entrar">${icone('pessoa')} Entrar com Google</button>`
      : viaPortal()
        ? `<p class="rodape-conectada">${icone('pessoa', 'ic-mini')} ${esc(modelo.quem?.nome || google.emailAtual())} <span class="tag tag-sigla">${esc(modelo.quem?.sigla || '')}</span></p>
           <p class="rodape-links">Aluna convidada · <button class="link-botao" id="sair">Sair</button></p>`
        : `<p class="rodape-conectada">${icone('checkCirculo', 'ic-mini')} Planilha conectada</p>
         <p class="rodape-links"><a href="${esc(linkPlanilha())}" target="_blank" rel="noopener">Abrir planilha ${icone('externo', 'ic-mini')}</a>
         · <button class="link-botao" id="sair">Sair</button></p>`
    : '';
  document.getElementById('lateral-rodape').innerHTML = `
    ${conta}
    <p class="rodape-periodo">${esc(modelo.config.periodo)} · ${esc(modelo.config.semestre)} · Turma ${esc(modelo.config.turma)}</p>
    <p class="rodape-hoje">${forcado ? 'Data simulada: ' : 'Hoje: '}${esc(formatoLongo(modelo.hoje))}</p>`;

  document.getElementById('entrar')?.addEventListener('click', entrarComGoogle);
  document.getElementById('sair')?.addEventListener('click', async () => {
    google.sair();
    if (DEMO) {
      await recarregar();
      return;
    }
    mostrarCapa('Você saiu.');
  });

  const faixa = document.getElementById('faixa-simulacao');
  const problema = mensagemCarga();
  faixa.hidden = !problema && !(simulacao && DEMO);
  faixa.classList.toggle('faixa-erro', Boolean(problema));
  if (problema) {
    faixa.innerHTML = `<b>Não consegui abrir a planilha:</b> ${esc(problema)} Mostrando o modo simulação.`;
  } else if (simulacao) {
    faixa.innerHTML = google.configurado()
      ? `<b>Modo simulação</b>: dá para testar tudo, mas nada é salvo ao recarregar. <button class="link-botao" data-entrar>Entre com Google</button> para usar sua planilha.`
      : `<b>Modo simulação</b>: dá para testar tudo, mas nada é salvo ao recarregar.`;
    faixa.querySelector('[data-entrar]')?.addEventListener('click', entrarComGoogle);
  }
}

/** Volta para a capa e avisa, no meio da tela, que é preciso entrar de novo. */
function encerrarSessao() {
  const eraAluna = google.ehAluna() || viaPortal();
  google.sair({ revogar: false });
  mostrarCapa();
  abrirModal('Sessão encerrada', `
    <div class="sessao-fim">
      <p>Por inatividade, você precisa entrar novamente.</p>
      <button class="btn btn-principal capa-entrar" data-reentrar>${icone('pessoa')} Entrar com Google</button>
    </div>`);
  document.querySelector('[data-reentrar]').addEventListener('click', () => {
    fecharModal();
    entrarComGoogle({ comoAluna: eraAluna });
  });
}

// Uso do site mantém a sessão e renova o acesso do Google; 3 h parado = sai.
// Vencer a hora do Google NÃO é inatividade: o próximo toque renova sem sair da tela.
['pointerdown', 'keydown'].forEach((ev) =>
  document.addEventListener(ev, () => {
    if (!google.temLogin()) return;
    google.registrarAtividade();
    google.renovarNoGesto({ forcar: !google.conectado(), aoTerminar: (ok) => ok && esconderReconectar() });
  }, true)
);
// Rolar, tocar na tela ou clicar dentro do material aberto (PDF, vídeo) também é uso
['wheel', 'touchstart'].forEach((ev) => document.addEventListener(ev, () => google.temLogin() && google.registrarAtividade(), { capture: true, passive: true }));
window.addEventListener('blur', () => setTimeout(() => {
  if (document.activeElement?.tagName === 'IFRAME' && google.temLogin()) google.registrarAtividade();
}, 0));
setInterval(() => {
  if (DEMO || !comecou || !elCapa.hidden) return;
  if (google.inativo()) encerrarSessao();
  else if (!google.conectado()) mostrarReconectar();
}, 30_000);

/** Faixa no topo: a hora do Google venceu; um toque renova e a tela continua igual. */
function mostrarReconectar() {
  if (document.getElementById('reconectar')) return;
  const faixa = document.createElement('div');
  faixa.id = 'reconectar';
  faixa.className = 'faixa-reconectar';
  faixa.setAttribute('role', 'status');
  faixa.innerHTML = `<span>A conexão com o Google venceu (ela dura 1 hora). Nada foi perdido.</span>
    <button class="btn btn-principal" data-continuar>Continuar</button>`;
  document.body.appendChild(faixa);
  faixa.querySelector('[data-continuar]').addEventListener('click', () => {
    google.renovarNoGesto({
      forcar: true,
      aoTerminar: (ok) => {
        if (ok) {
          esconderReconectar();
          aviso('Conectada de novo.');
        } else aviso('O Google não renovou. Se aparecer uma janela bloqueada, permita pop-ups para este site.');
      },
    });
  });
}
function esconderReconectar() {
  document.getElementById('reconectar')?.remove();
}

/** Caixinha fixa de ideias: vira pendência para decidir depois. */
function montarIdeias() {
  const caixa = document.createElement('aside');
  caixa.className = 'ideias';
  caixa.innerHTML = `
    <button class="ideias-botao" aria-expanded="false" aria-controls="ideias-painel" title="Anotar ideia de melhoria">${icone('lampada')}<span>Ideia</span></button>
    <form class="ideias-painel" id="ideias-painel" hidden>
      <label for="ideias-texto">Ideia ou melhoria para o Código M</label>
      <textarea id="ideias-texto" rows="3" placeholder="Escreva rápido para não perder…" required></textarea>
      <div class="ideias-acoes"><span class="meta">${viaPortal() ? 'Vai direto para a Catarina' : 'Vai para Pendências › Ideias'}</span><button class="btn btn-principal" type="submit">Guardar</button></div>
    </form>`;
  document.body.appendChild(caixa);
  const botao = caixa.querySelector('.ideias-botao');
  const painel = caixa.querySelector('form');
  const texto = caixa.querySelector('textarea');
  botao.addEventListener('click', () => {
    painel.hidden = !painel.hidden;
    botao.setAttribute('aria-expanded', String(!painel.hidden));
    if (!painel.hidden) texto.focus();
  });
  texto.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && (e.metaKey || e.ctrlKey)) painel.requestSubmit();
    if (e.key === 'Escape') botao.click();
  });
  painel.addEventListener('submit', async (e) => {
    e.preventDefault();
    const ideia = texto.value.trim();
    if (!ideia) return;
    const tela = document.getElementById('trilha').textContent.replace(/\s+/g, ' ').trim();
    try {
      await adicionar('Pendencias', { id: novoId('IDEIA'), descricao: `Ideia: ${ideia}${tela ? ` (tela: ${tela})` : ''}`, cadeira_id: '', prazo: '', status: 'Aberta', prioridade: 'Baixa' });
      texto.value = '';
      botao.click();
      aviso(viaPortal() ? 'Ideia enviada para a Catarina. Obrigada!' : 'Ideia guardada em Pendências › Ideias.');
    } catch (erro) {
      aviso(erro.message);
    }
  });
}

/**
 * Capa: primeira tela, pede o login com o Google.
 * dona = true: o último login não abriu a planilha; mostra "Sou a Catarina",
 * que deixa escolher a conta e nunca cai no portal das alunas.
 */
function mostrarCapa(mensagem = '', { dona = false } = {}) {
  const viaConvite = new URLSearchParams(location.search).has('portal');
  document.body.classList.add('na-capa');
  elCapa.hidden = false;
  const h = new Date().getHours();
  const linkDona = '<button class="link-botao" id="capa-dona">Sou a Catarina (dona do Código M) · escolher a conta</button>';
  const linkAluna = '<button class="link-botao" id="capa-aluna">Sou aluna convidada · entrar só com o e-mail</button>';
  elCapa.innerHTML = `
    <div class="capa-cartao">
      <span class="capa-marca">M</span>
      <h1>Código <b>M</b></h1>
      <p class="capa-sub">Seu estúdio de Medicina</p>
      <p class="capa-texto">${h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}. Entre com a sua conta Google para abrir suas aulas, dúvidas, revisões e materiais.</p>
      ${mensagem ? `<p class="capa-aviso">${esc(mensagem)}</p>` : ''}
      <button class="btn btn-principal capa-entrar" id="capa-entrar">${icone('pessoa')} Entrar com Google</button>
      <p class="capa-nota">${viaConvite ? 'Você foi convidada: entre com o mesmo e-mail do Google que a Catarina cadastrou.' : 'Seus dados ficam na sua planilha e no seu Drive. O login vale nesta aba do navegador.'}</p>
      <div class="capa-aluna">
        ${viaConvite ? linkDona : dona ? `${linkDona}${linkAluna}` : linkAluna}
      </div>
    </div>`;
  // Pelo link do convite (?portal=…), o botão principal já entra como aluna (pede só o e-mail)
  document.getElementById('capa-entrar').addEventListener('click', () => entrarComGoogle({ comoAluna: viaConvite }));
  document.getElementById('capa-aluna')?.addEventListener('click', () => entrarComGoogle({ comoAluna: true }));
  document.getElementById('capa-dona')?.addEventListener('click', () => entrarComGoogle({ comoAluna: false, dona: true }));
  google.prepararLogin().catch(() => {});
}

function esconderCapa() {
  document.body.classList.remove('na-capa');
  elCapa.hidden = true;
  elCapa.innerHTML = '';
}

async function entrarComGoogle({ comoAluna = google.ehAluna(), dona = false } = {}) {
  if (comoAluna && !urlPortal()) {
    aviso('Abra o link do convite que a Catarina mandou (ele traz o endereço do Código M dela).');
    return;
  }
  try {
    await google.entrar({ comoAluna, dona, portalDisponivel: Boolean(urlPortal()) });
  } catch (erro) {
    aviso(erro.message);
    return;
  }
  esconderCapa();
  elTela.innerHTML = `<p class="carregando">${comoAluna ? 'Abrindo o Código M…' : 'Abrindo sua planilha…'}</p>`;
  if (!comecou) await comecar();
  else await recarregar();
  if (emSimulacao()) return; // a capa já voltou com o motivo
  if (viaPortal()) aviso(`Olá, ${String(modelo.quem?.nome || '').split(' ')[0] || 'bem-vinda'}!`);
  else if (acabouDePreencher()) aviso('Planilha preparada e preenchida com o horário do 1M.');
  else aviso('Planilha conectada.');
}

/** Lê os dados de novo (da planilha ou do JSON) e redesenha a tela atual. */
async function recarregar({ rolarTopo = true } = {}) {
  try {
    modelo = await carregar();
  } catch (erro) {
    if (erro.expirou) {
      mostrarReconectar();
      return;
    }
    console.error(erro);
    aviso(`Erro ao carregar os dados: ${erro.message}`);
    return;
  }
  if (emSimulacao() && !DEMO) {
    // Login que não abriu os dados: volta para a capa com o motivo (não é inatividade)
    if (mensagemCarga()) {
      google.sair({ revogar: false });
      mostrarCapa(mensagemCarga(), { dona: precisaDona() });
    } else encerrarSessao();
    return;
  }
  montarAvisos();
  const abertos = rolarTopo ? [] : oQueEstaAberto(elTela);
  navegar({ rolarTopo });
  reabrir(elTela, abertos);
}

function montarTrilha(item, params) {
  const partes = [`<a href="#/${item.rota}">${esc(item.nome)}</a>`];
  if (item.rota === 'cadeiras' && params[0]) {
    partes.push(params[1] ? `<a href="#/cadeiras/${encodeURIComponent(params[0])}">${esc(nomeCadeira(modelo, params[0]))}</a>` : `<span>${esc(nomeCadeira(modelo, params[0]))}</span>`);
    if (params[1]) partes.push(`<span>${esc(params[1])}</span>`);
  }
  if (item.rota === 'busca' && params[0]) partes.splice(0, 1, `<span>Busca: “${esc(params[0])}”</span>`);
  document.getElementById('trilha').innerHTML = partes.join(`<span class="sep">/</span>`);
}

/** O botão Voltar diz para onde vai (a tela em que a estudante estava antes). */
function rotularVoltar(item) {
  const nome = lugares.get(profundidade - 1)?.nome;
  const texto = nome && nome !== item.nome ? `Voltar para ${nome}` : 'Voltar';
  const botao = document.getElementById('voltar');
  botao.querySelector('span').textContent = texto;
  botao.setAttribute('aria-label', nome ? `Voltar para ${nome}, no ponto em que você estava` : 'Voltar ao ponto anterior');
}

function navegar({ rolarTopo = true } = {}) {
  const [rota = 'inicio', ...params] = location.hash.replace(/^#\/?/, '').split('/').map(decodeURIComponent);
  const item = TELAS.find((i) => i.rota === rota) ?? OCULTAS[rota] ?? TELAS[0];
  contexto = (item.rota === 'cadeiras' || item.rota === 'estudar') && params[0] ? { cadeiraId: params[0], assunto: params[1] ?? '' }
    : item.rota === 'aula' && params[0] ? (() => {
      const a = params[0] === 'avulsa' ? null : modelo?.todasAulas.find((x) => x.id === params[0]);
      return a ? { cadeiraId: a.cadeiraId, assunto: a.assunto } : { cadeiraId: params[1] ?? '', assunto: params[2] ?? '' };
    })() : {};

  montarMenu();
  elMenu.querySelectorAll('a').forEach((a) => {
    const ativo = a.dataset.rota === item.rota;
    a.classList.toggle('ativo', ativo);
    if (ativo) a.setAttribute('aria-current', 'page');
    else a.removeAttribute('aria-current');
  });
  document.body.classList.remove('menu-aberto');
  document.title = `${item.nome} · Código M`;
  montarTrilha(item, params);
  nomeDaTela = item.nome;
  rotularVoltar(item);
  document.getElementById('voltar').classList.toggle('inativo', profundidade === 0 && item.rota === 'inicio');
  if (item.rota !== 'busca') document.getElementById('busca-texto').value = '';

  try {
    item.tela.render(elTela, modelo, params, item);
  } catch (erro) {
    console.error(erro);
    elTela.innerHTML = `<div class="erro"><h1>Algo deu errado nesta tela</h1><p>${esc(erro.message)}</p></div>`;
  }
  if (rolarTopo) window.scrollTo(0, 0);
}

async function comecar() {
  comecou = true;
  try {
    modelo = await carregar();
  } catch (erro) {
    console.error(erro);
    elTela.innerHTML = `<div class="erro"><h1>Não foi possível carregar os dados</h1><p>${esc(erro.message)}</p></div>`;
    return;
  }
  if (emSimulacao() && !DEMO) {
    google.sair({ revogar: false });
    mostrarCapa(mensagemCarga() || 'Entre com Google para continuar.', { dona: precisaDona() });
    comecou = false;
    return;
  }
  montarAvisos();
  if (!document.querySelector('.ideias')) montarIdeias();
  // Conta os passos para o botão Voltar saber se há para onde voltar
  profundidade = history.state?.passo ?? 0; // recarregar a página não apaga o caminho
  history.replaceState({ passo: profundidade }, '');
  // e guarda onde cada tela estava, para voltar ao ponto exato
  history.scrollRestoration = 'manual';
  window.addEventListener('hashchange', () => {
    mostrarPagina(); // se estava só com vídeo e dúvidas
    lugares.set(profundidade, { y: window.scrollY, abertos: oQueEstaAberto(elTela), nome: nomeDaTela });
    const passo = history.state?.passo;
    const conhecido = passo !== undefined; // voltou ou avançou para uma tela já visitada
    profundidade = conhecido ? passo : profundidade + 1;
    if (!conhecido) {
      history.replaceState({ passo: profundidade }, '');
      for (const p of lugares.keys()) if (p >= profundidade) lugares.delete(p);
    }
    if (!modelo) return;
    navegar();
    if (conhecido) voltarParaAltura(elTela, lugares.get(profundidade));
  });
  // Depois de salvar algo, relê os dados sem pular para o topo
  window.addEventListener('codigom:dados-mudaram', () => recarregar({ rolarTopo: false }));
  navegar();
  google.prepararLogin().catch(() => {});
  // Gravação de aula que ficou no aparelho (página fechada, envio que falhou): reaparece para salvar
  if (!emSimulacao()) import('./ui/gravador.js').then((g) => g.recuperarGravacoes(modelo)).catch(() => {});
}

function iniciar() {
  montarBarra();
  if (!DEMO && !google.conectado()) {
    mostrarCapa();
    return;
  }
  if (google.conectado()) elTela.innerHTML = '<p class="carregando">Abrindo sua planilha…</p>';
  comecar();
}

iniciar();
