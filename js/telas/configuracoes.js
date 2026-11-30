// Tela CONFIGURAÇÕES — conexão com a planilha, situação de cada integração
// (o que está ligado e o que ainda depende de credencial ou decisão) e a
// migração do Código M antigo.

import { esc } from '../util/texto.js';
import { formatoLongo } from '../util/datas.js';
import { icone } from '../ui/icones.js';
import { aviso, copiar } from '../ui/componentes.js';
import { emSimulacao, linkPlanilha, adicionarVarias, mensagemCarga, viaPortal, atualizarPor } from '../dados/dataSource.js';
import * as google from '../dados/google.js';
import { converterBackup } from '../regras/importarAntigo.js';
import { testar as testarDrive, compartilhar, removerAcesso } from '../dados/drive.js';
import { urlValida } from '../dados/portal.js';
import { GOOGLE } from '../config.js';
import { adicionar } from '../dados/dataSource.js';
import { papelAtual } from '../dados/arquivos.js';

const INTEGRACOES = (m) => [
  ['Planilha Código M - Dados', emSimulacao() ? (mensagemCarga() ? 'falha' : 'desligada') : 'ligada',
    emSimulacao() ? (mensagemCarga() || 'Entre com Google no menu lateral.') : 'Leitura e gravação pela API do Google Sheets (grátis), com o login feito no navegador.'],
  ['Atalhos de IA', 'manual', 'Copiam um prompt pronto e abrem o chat. Usa a sua assinatura do chat; nenhuma API paga é chamada.'],
  ['Importar do Anki', 'ligada', 'Arquivo de texto exportado do Anki, no Método Catarina.'],
  ['Google Drive (pastas e arquivos)', emSimulacao() ? 'desligada' : google.temDrive() ? 'ligada' : 'falta permissão',
    google.temDrive() ? 'Cria as pastas que faltam e guarda cada arquivo no lugar certo de 20-Medicina. Use “Testar Drive” abaixo.' : 'Ative a API do Drive no Google Cloud e entre de novo marcando o Drive (passo a passo abaixo).'],
  ['Google Agenda (2 sentidos)', 'pendente', 'Próxima etapa: calendário “Medicina - Código M” e botão para abrir o evento de cada aula. Precisa da permissão de Agenda.'],
  ['Transcrição, OCR e IA por API', 'não usar', 'Exigiriam serviço pago. Fica de fora até você decidir.'],
];

const COR = { ligada: 'ok', manual: '', pendente: 'alerta', desligada: 'alerta', falha: 'ruim', 'falta permissão': 'alerta', 'não usar': '' };

const PAPEIS = {
  leitura: 'Só ver e baixar',
  colaboradora: 'Colaboradora: ver, baixar e enviar materiais',
  aluna: 'Aluna (MVP): usa o Código M com os dados dela',
};

/** Link do convite da aluna: leva o endereço do portal (?portal=…). */
const linkAluna = (m) => `${location.origin}${location.pathname}?portal=${encodeURIComponent(m.config.caixaUrl)}`;
const mensagemAluna = (m, nome) =>
  `Oi, ${nome}! Você foi convidada para testar o Código M, meu painel de estudo de Medicina. Abra este link e toque em "Sou aluna convidada · entrar só com o e-mail", com este mesmo e-mail do Google: ${linkAluna(m)}\n\nNa primeira entrada o Google avisa que o app não foi verificado: clique em "Avançado › Acessar". Seus registros ficam guardados no meu Drive; você vê as cadeiras, aulas e materiais compartilhados, com a sua própria agenda, dúvidas e cartões.`;

/** Tela da aluna convidada: só a conta dela e o combinado. */
function renderAluna(el, m) {
  const quem = papelAtual(m);
  el.innerHTML = `
    <header class="cabecalho"><p class="sobretitulo">Aluna convidada · ${esc(m.config.periodo)} · Turma ${esc(m.config.turma)}</p><h1>Sua conta</h1></header>
    <div class="grade-2">
      <section class="cartao"><header class="cartao-topo"><h2>${icone('pessoa')}<span>${esc(quem.nome)}</span><span class="tag tag-sigla">${esc(quem.sigla)}</span></h2></header>
        <div class="cartao-corpo">
          <p>${esc(google.emailAtual())}</p>
          <ul class="lista-simples empilhada">
            <li><b>Seu</b><span class="meta">agenda e estudos, dúvidas, cartões e progresso, questões, notas e pendências</span></li>
            <li><b>Compartilhado pela Catarina</b><span class="meta">cadeiras, aulas, datas de avaliação, materiais e os baralhos dela (com o seu próprio progresso)</span></li>
            <li><b>Não existe</b><span class="meta">excluir: nada some do Código M</span></li>
          </ul>
          <p class="nota">Combinado do MVP${m.quem?.aceite ? ` (aceito em ${esc(String(m.quem.aceite).split('-').reverse().join('/'))})` : ''}: tudo o que você registra fica no Drive da Catarina, dona do Código M, que pode ver e usar esses dados para melhorar o sistema. A caixinha <b>Ideia</b> manda sugestões direto para ela.</p>
        </div></section>
      <section class="cartao"><header class="cartao-topo"><h2>${icone('ia')}<span>Atalhos de IA</span></h2></header>
        <div class="cartao-corpo"><ul class="lista-simples empilhada">${m.config.atalhosIA.map((a) => `<li><b>${esc(a.nome)}</b><span class="meta">${esc(a.prompt.slice(0, 160))}${a.prompt.length > 160 ? '…' : ''}</span></li>`).join('')}</ul></div></section>
    </div>`;
}

export function render(el, m) {
  if (viaPortal()) return renderAluna(el, m);
  el.innerHTML = `
    <header class="cabecalho"><p class="sobretitulo">${esc(m.config.periodo)} · ${esc(m.config.semestre)} · Turma ${esc(m.config.turma)} (vê ${esc(m.config.turmasVisiveis.join(', '))})</p><h1>Configurações</h1></header>
    <div class="grade-2">
      <section class="cartao"><header class="cartao-topo"><h2>${icone('pessoa')}<span>Conta e dados</span></h2></header>
        <div class="cartao-corpo">
          ${emSimulacao()
            ? `<p>Você está no <b>modo simulação</b>: dá para testar tudo, mas nada fica salvo.</p>${google.configurado() ? `<button class="btn btn-google" data-entrar>${icone('pessoa')} Entrar com Google</button>` : ''}`
            : `<p>${icone('checkCirculo', 'ic-mini')} Conectada à planilha. Tudo o que você registra vai para lá.</p><p><a class="btn" href="${esc(linkPlanilha())}" target="_blank" rel="noopener">Abrir planilha ${icone('externo', 'ic-mini')}</a></p>`}
          <p class="nota">O que muda com frequência (atalhos e prompts de IA, motivos, tipos de material, regras de nota e de revisão) fica na aba <b>Config</b> da planilha. Hoje: ${esc(formatoLongo(m.hoje))}. Para testar outra data, acrescente <code>?hoje=AAAA-MM-DD</code> ao endereço.</p>
        </div></section>
      <section class="cartao"><header class="cartao-topo"><h2>${icone('arquivo')}<span>Trazer dados do Código M antigo</span></h2></header>
        <div class="cartao-corpo">
          <p>No Código M antigo, abra <b>Conexões e dados → Exportar backup completo</b> e escolha o arquivo aqui. Dúvidas, tarefas, notas e links vêm para a planilha; nada é apagado. Arquivos que estavam só no navegador precisam ser reenviados.</p>
          <input type="file" id="backup" accept=".json,application/json">
          <div id="backup-previa" class="previa-import"></div>
        </div></section>
    </div>
    <section class="cartao"><header class="cartao-topo"><h2>${icone('configuracoes')}<span>Integrações</span></h2></header>
      <div class="cartao-corpo"><table class="tabela">
        <thead><tr><th>Integração</th><th>Situação</th><th>Detalhe</th></tr></thead>
        <tbody>${INTEGRACOES(m).map(([n, s, d]) => `<tr><td class="t-forte">${esc(n)}</td><td><span class="tag ${COR[s] ? `tag-${COR[s]}` : ''}">${esc(s)}</span></td><td class="meta">${esc(d)}</td></tr>`).join('')}</tbody>
      </table></div></section>
    <section class="cartao"><header class="cartao-topo"><h2>${icone('nuvem')}<span>Drive</span></h2>${!emSimulacao() ? '<button class="btn" data-testar-drive>Testar Drive</button>' : ''}</header>
      <div class="cartao-corpo">
        <p id="drive-resultado" class="meta">${google.temDrive() ? 'Permissão do Drive concedida neste login.' : 'Ainda sem a permissão do Drive neste login.'}</p>
        <p>Onde cada coisa vai (dentro de <b>Meu Drive › Estudio-IA › 20-Medicina</b>):</p>
        <ul class="lista-simples empilhada">
          <li><b>Material de um assunto</b><span class="meta">Conhecimento/[Cadeira]/[Assunto]/ · da turma em [Turma]</span></li>
          <li><b>Print de questão, cartão ou dúvida</b><span class="meta">Conhecimento/[Cadeira]/[Assunto]/[Caderno de erros] · [Cartoes] · [Duvidas]</span></li>
          <li><b>Material sem assunto</b><span class="meta">Conhecimento/[Cadeira]/[_A-classificar]/ — ao escolher o assunto depois, o arquivo é movido</span></li>
          <li><b>Material de avaliação</b><span class="meta">Periodos/[1M] [2026.2]/[Cadeira]/[Avaliacoes]/</span></li>
        </ul>
        <details class="passos"><summary>Como ligar a permissão do Drive (uma vez só)</summary>
          <ol>
            <li>Abra <a href="https://console.cloud.google.com/apis/library/drive.googleapis.com" target="_blank" rel="noopener">Google Cloud › Google Drive API</a> no projeto do Código M e clique em <b>Ativar</b>.</li>
            <li>Em <b>Google Auth Platform › Acesso a dados</b>, clique em <b>Adicionar ou remover escopos</b>, marque <code>…/auth/drive</code> e salve.</li>
            <li>Em <b>Público-alvo</b>, confira que o app está <b>Em teste</b> e que o seu e-mail está nos usuários de teste.</li>
            <li>Aqui no Código M: <b>Sair</b> e <b>Entrar com Google</b> de novo. Marque a caixa do Drive. Se aparecer “o Google não verificou este app”, clique em <b>Avançado › Acessar</b> (o app é seu).</li>
          </ol>
        </details>
      </div></section>
    <section class="cartao"><header class="cartao-topo"><h2>${icone('pessoa')}<span>Convidar pessoas</span></h2></header>
      <div class="cartao-corpo">
        <p class="meta"><b>Só ver</b> e <b>colaboradora</b>: a pessoa recebe um e-mail do Google e passa a ver e baixar a sua planilha e a pasta 20-Medicina (vê os seus dados só para leitura).</p>
        <p class="meta"><b>Aluna (MVP)</b>: <b>não</b> recebe a planilha nem a pasta. Usa o Código M pela caixa de envio (precisa estar ligada), com a agenda, as dúvidas, os cartões e as notas dela numa planilha só dela, no <b>seu</b> Drive. Não vê suas dúvidas, seus estudos nem suas notas, e não exclui nada. O que ela registra aparece para você com a sigla dela.</p>
        <form class="convite" data-convite>
          <input type="email" name="email" required placeholder="email@exemplo.com" aria-label="E-mail da pessoa" class="filtro-texto">
          <input name="nome" required placeholder="Nome (ex.: Carolaine)" aria-label="Nome" class="filtro-texto convite-nome">
          <input name="sigla" placeholder="Sigla (ex.: L)" maxlength="3" aria-label="Sigla nos arquivos" class="filtro-texto convite-sigla">
          <select name="papel" class="filtro-select" aria-label="Acesso">${Object.entries(PAPEIS).map(([v, t]) => `<option value="${v}">${esc(t)}</option>`).join('')}</select>
          <button class="btn btn-principal" type="submit" ${google.temDrive() ? '' : 'disabled title="Precisa da permissão do Drive"'}>Enviar convite</button>
        </form>
        <p class="meta" id="convite-resultado"></p>
        ${m.convites.length ? `<ul class="lista-simples lista-convites">${m.convites.map((c) => `<li><b>${c.sigla ? `<span class="tag tag-sigla">${esc(c.sigla)}</span> ` : ''}${esc(c.nome || c.email)}</b><span class="meta">${esc(c.email)} · ${esc(c.papel)}${c.papel === 'aluna' ? ` · ${c.planilhaId ? (c.aceiteEm ? 'usando' : 'entrou, falta aceitar') : 'ainda não entrou'}` : ''} · ${c.convidadoEm ? esc(c.convidadoEm.split('-').reverse().join('/')) : ''}</span>
          ${c.papel === 'aluna' ? `<button class="btn-mini" data-copiar-convite="${esc(c.email)}">Copiar convite</button>` : `<button class="btn-mini" data-tornar-aluna="${esc(c.email)}" title="Tira o acesso dela à sua planilha e à pasta 20-Medicina e passa a usar o portal">Tornar aluna</button>`}</li>`).join('')}</ul>` : ''}
        <details class="passos"><summary>Etapa manual no Google Cloud (para cada convidado)</summary>
          <ol>
            <li>Abra <a href="https://console.cloud.google.com/auth/audience" target="_blank" rel="noopener">Google Cloud › Google Auth Platform › Público-alvo</a> no projeto do Código M.</li>
            <li>Em <b>Usuários de teste</b>, clique em <b>Adicionar usuários</b>, cole o e-mail convidado e salve. Sem isso, o Google não deixa a pessoa entrar enquanto o app está “Em teste” (limite de 100 pessoas).</li>
            <li>Pronto: o convite enviado aqui já dá a ela acesso de leitura à planilha e à pasta. Na primeira entrada ela verá o aviso “o Google não verificou este app” e clica em <b>Avançado › Acessar</b>.</li>
            <li><b>Aluna:</b> mande a mensagem do convite (botão <b>Copiar convite</b>) por WhatsApp ou e-mail. Conta da UPE: se a UPE bloquear apps não verificados, convide o Gmail dela.</li>
            <li>Para tirar o acesso: no Drive, em <b>Compartilhar</b> da planilha e da pasta 20-Medicina, remova o e-mail; e tire-o dos usuários de teste. Aluna: na aba Convites, escreva <code>Revogado</code> na coluna status.</li>
          </ol>
        </details>
      </div></section>
    ${papelAtual(m).papel === 'dona' ? `<section class="cartao"><header class="cartao-topo"><h2>${icone('nuvem')}<span>Caixa de envio das colaboradoras</span></h2>
      <span class="tag ${m.config.caixaUrl ? 'tag-ok' : 'tag-alerta'}">${m.config.caixaUrl ? 'ligada' : 'desligada'}</span></header>
      <div class="cartao-corpo">
        <p class="meta">Quem é colaboradora envia arquivos pelo Código M; um script na <b>sua</b> conta grava no <b>seu</b> Drive, na pasta do assunto, com a sigla dela no início do nome (ex.: <code>[L] [1M] [Resumo] [Anatomia] …</code>). Ela continua só com leitura. Limite de 35 MB por arquivo.</p>
        <form class="convite" data-caixa><input name="url" type="url" required class="filtro-texto" placeholder="https://script.google.com/macros/s/…/exec" value="${esc(m.config.caixaUrl)}" aria-label="Endereço da caixa de envio"><button class="btn btn-principal" type="submit">Salvar endereço</button></form>
        <details class="passos"><summary>Como ligar a caixa de envio (uma vez só, uns 5 minutos)</summary>
          <ol>
            <li>Abra <a href="https://script.google.com/home/projects/create" target="_blank" rel="noopener">script.google.com › Novo projeto</a> com a <b>sua</b> conta pessoal.</li>
            <li>Apague o que estiver lá, clique em <button class="link-botao" data-copiar-script>copiar o código</button> e cole. Dê o nome “Código M - Caixa de envio” e salve.</li>
            <li>Clique em <b>Implantar › Nova implantação</b>, tipo <b>App da Web</b>. Em “Executar como” escolha <b>Eu</b>; em “Quem pode acessar”, <b>Qualquer pessoa</b> (o site precisa disso para falar com o script; quem entra é conferido pelo login do Google e pela aba Convites). Implantar.</li>
            <li>Autorize o acesso (é a sua conta acessando o seu Drive e a sua planilha). Se aparecer “app não verificado”, clique em <b>Avançado › Acessar</b>.</li>
            <li>Copie o <b>URL do app da Web</b> (termina em <code>/exec</code>), cole acima e salve.</li>
          </ol>
        </details>
        <details class="passos"><summary>Já tinha a caixa ligada? Atualize o script (para as alunas convidadas)</summary>
          <ol>
            <li>Abra o projeto “Código M - Caixa de envio” em <a href="https://script.google.com/home" target="_blank" rel="noopener">script.google.com</a>.</li>
            <li>Apague o código antigo, clique em <button class="link-botao" data-copiar-script>copiar o código</button> e cole. Salve.</li>
            <li><b>Implantar › Gerenciar implantações</b> › lápis › Versão: <b>Nova versão</b> › Implantar. O endereço continua o mesmo. Se pedir, autorize de novo.</li>
            <li>Opcional: no editor, escolha a função <code>compartilharTudoComAlunas</code> e clique em <b>Executar</b> para liberar de uma vez os arquivos de material para as alunas (sem isso, eles vão sendo liberados aos poucos, a cada entrada delas).</li>
          </ol>
        </details>
      </div></section>` : ''}
    ${papelAtual(m).papel === 'dona' && !viaPortal() ? `<section class="cartao" data-cartao-banco><header class="cartao-topo"><h2>${icone('livro')}<span>Banco de questões (Mediciner)</span></h2>
      <span class="tag" data-banco-estado>${emSimulacao() ? 'entre com Google' : 'conferindo…'}</span></header>
      <div class="cartao-corpo">
        <p class="meta">Questões de provas de residência (R1, R3, ENARE/ENAMED e Revalida) para resolver no Código M, sugeridas pelos temas das suas dúvidas. <b>Ver e listar não gastam</b> a cota; <b>responder gasta 1</b>. A chave fica guardada só no seu script do Google, nunca no site (que é público). Serviço contratado com a Mediciner.</p>
        <div data-banco-consumo></div>
        ${alunasDoBanco(m).length ? `<div class="bq-alunas">
          <h3>Alunas convidadas · questões por mês</h3>
          <p class="meta">Quantas questões cada aluna pode <b>responder</b> por mês no banco (0 = não usa). Ver e listar não contam. As respostas delas também saem da sua cota na Mediciner. O limite é conferido pelo script, não só pelo site.</p>
          <ul class="lista-simples">${alunasDoBanco(m).map((c) => `<li>
            <span><b>${c.sigla ? `<span class="tag tag-sigla">${esc(c.sigla)}</span> ` : ''}${esc(c.nome || c.email)}</b><span class="meta" data-uso-aluna="${esc(c.email)}">uso do mês: conferindo…</span></span>
            <form class="bq-limite" data-limite-aluna="${esc(c.email)}"><input name="limite" type="number" inputmode="numeric" min="0" max="1000" step="1" required value="${esc(String(c.limiteQuestoes))}" aria-label="Questões por mês de ${esc(c.nome || c.email)}"><span class="meta">por mês</span><button class="btn-mini" type="submit">Salvar</button></form>
          </li>`).join('')}</ul>
        </div>` : ''}
        <form class="convite" data-banco-chave><input name="chave" type="password" autocomplete="off" required class="filtro-texto" placeholder="mk_live_…" aria-label="Chave da API da Mediciner"><button class="btn btn-principal" type="submit">Guardar chave</button></form>
        <details class="passos"><summary>Antes de guardar a chave: atualize o script (uma vez)</summary>
          <ol>
            <li>Abra o projeto do script em <a href="https://script.google.com/home" target="_blank" rel="noopener">script.google.com</a> (o mesmo da caixa de envio).</li>
            <li>Apague o código antigo, clique em <button class="link-botao" data-copiar-script>copiar o código</button> e cole. Salve.</li>
            <li><b>Implantar › Gerenciar implantações</b> › lápis › Versão: <b>Nova versão</b> › Implantar. O endereço continua o mesmo. Se pedir, autorize de novo (o script passa a falar com a Mediciner).</li>
            <li>Volte aqui, cole a chave acima e toque em <b>Guardar chave</b>. O script confere a chave na Mediciner antes de guardar.</li>
          </ol>
        </details>
      </div></section>` : ''}
    <section class="cartao"><header class="cartao-topo"><h2>${icone('ia')}<span>Atalhos de IA (aba Config)</span></h2></header>
      <div class="cartao-corpo"><ul class="lista-simples empilhada">${m.config.atalhosIA.map((a) => `<li><b>${esc(a.nome)}</b><span class="meta">${esc(a.prompt.slice(0, 160))}${a.prompt.length > 160 ? '…' : ''}</span></li>`).join('')}</ul></div></section>`;

  el.querySelector('[data-entrar]')?.addEventListener('click', () => document.getElementById('entrar')?.click());
  el.querySelector('[data-convite]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const f = e.target.elements;
    const botao = e.target.querySelector('button');
    const email = f.email.value.trim().toLowerCase();
    const papel = f.papel.value;
    const nome = f.nome.value.trim();
    const sigla = (f.sigla.value.trim() || nome.charAt(0)).toUpperCase();
    const r = el.querySelector('#convite-resultado');
    if (m.convites.some((c) => c.email.toLowerCase() === email)) {
      r.textContent = 'Este e-mail já foi convidado.';
      return;
    }
    botao.disabled = true;
    if (papel === 'aluna') {
      if (!urlValida(m.config.caixaUrl)) {
        r.innerHTML = '<b class="alerta-texto">Ligue a caixa de envio primeiro</b> (cartão abaixo): é por ela que a aluna usa o Código M sem receber a sua planilha.';
        botao.disabled = false;
        return;
      }
      try {
        await adicionar('Convites', { email, nome, sigla, convidado_em: m.hoje, papel, status: 'Convidada', obs: 'Aluna (MVP). Falta adicionar nos usuários de teste do Google Cloud' });
        await copiar(mensagemAluna(m, nome.split(' ')[0]), 'Convite copiado: cole no WhatsApp ou no e-mail dela.');
      } catch (falha) {
        r.innerHTML = `<b class="alerta-texto">Não registrou:</b> ${esc(falha.message)}`;
        botao.disabled = false;
      }
      return;
    }
    r.textContent = 'Enviando convite…';
    const site = location.origin + location.pathname;
    const msg = `Catarina convidou você para o Código M (estúdio de Medicina). Acesse ${site} e entre com este e-mail do Google. Você pode ver e baixar os materiais${papel === 'colaboradora' ? ' e enviar novos materiais pelo botão "+ Registrar › Material"' : ''}, sem editar nem excluir.`;
    try {
      await compartilhar(GOOGLE.planilhaId, email, msg);
      await compartilhar(GOOGLE.pastas.medicina, email, msg);
      await adicionar('Convites', { email, nome, sigla, convidado_em: m.hoje, papel, status: 'Convidado', obs: 'Falta adicionar nos usuários de teste do Google Cloud' });
      aviso(`Convite enviado para ${email}. Falta a etapa manual no Google Cloud.`);
    } catch (falha) {
      r.innerHTML = `<b class="alerta-texto">Não enviou:</b> ${esc(falha.message)}`;
      botao.disabled = false;
    }
  });
  el.querySelectorAll('[data-copiar-convite]').forEach((b) =>
    b.addEventListener('click', () => {
      const c = m.convites.find((x) => x.email === b.dataset.copiarConvite);
      if (!urlValida(m.config.caixaUrl)) return aviso('Ligue a caixa de envio primeiro (cartão abaixo).');
      copiar(mensagemAluna(m, (c?.nome || '').split(' ')[0]), 'Convite copiado: cole no WhatsApp ou no e-mail dela.');
    })
  );
  el.querySelectorAll('[data-tornar-aluna]').forEach((b) =>
    b.addEventListener('click', async () => {
      const email = b.dataset.tornarAluna;
      if (!urlValida(m.config.caixaUrl)) return aviso('Ligue a caixa de envio primeiro (cartão abaixo).');
      if (!confirm(`Tornar ${email} aluna?\n\nEla perde o acesso à sua planilha e à pasta 20-Medicina (para não ver suas dúvidas e seus estudos) e passa a usar o Código M pelo portal, com os dados dela.`)) return;
      b.disabled = true;
      try {
        const tirados = (await removerAcesso(GOOGLE.planilhaId, email)) + (await removerAcesso(GOOGLE.pastas.medicina, email));
        await atualizarPor('Convites', 'email', email, { papel: 'aluna', status: 'Convidada', obs: `Virou aluna em ${m.hoje} (${tirados} acesso(s) retirado(s))` });
        aviso(`Pronto: ${email} agora é aluna. Copie o convite e mande para ela.`);
      } catch (falha) {
        b.disabled = false;
        aviso(falha.message);
      }
    })
  );
  el.querySelector('[data-caixa]')?.addEventListener('submit', async (e) => {
    e.preventDefault();
    try {
      await adicionar('Config', { grupo: 'caixa', chave: 'url', valor: e.target.elements.url.value.trim(), obs: 'Caixa de envio das colaboradoras' });
      aviso('Endereço da caixa de envio salvo.');
    } catch (falha) {
      aviso(falha.message);
    }
  });
  ligarBanco(el, m);
  el.querySelectorAll('[data-copiar-script]').forEach((b) => b.addEventListener('click', async () => {
    const codigo = await (await fetch('ferramentas/caixa-de-envio.gs', { cache: 'no-cache' })).text();
    await navigator.clipboard.writeText(codigo);
    aviso('Código copiado. Cole no editor do Apps Script.');
  }));
  el.querySelector('[data-testar-drive]')?.addEventListener('click', async (e) => {
    const r = el.querySelector('#drive-resultado');
    e.target.disabled = true;
    r.textContent = 'Testando…';
    try {
      const nome = await testarDrive();
      r.innerHTML = `<b class="ok-texto">Drive funcionando:</b> acesso de escrita a “${esc(nome)}”.`;
    } catch (falha) {
      r.innerHTML = `<b class="alerta-texto">Não funcionou:</b> ${esc(falha.message)}`;
    }
    e.target.disabled = false;
  });
  el.querySelector('#backup').addEventListener('change', async (e) => {
    const previa = el.querySelector('#backup-previa');
    let json;
    try {
      json = JSON.parse(await e.target.files[0].text());
    } catch {
      previa.innerHTML = '<p class="alerta-texto">Não consegui ler este arquivo como backup (JSON).</p>';
      return;
    }
    const r = converterBackup(json, m);
    previa.innerHTML = `
      <p><b>${r.total}</b> registro(s) novos: ${Object.entries(r.linhas).filter(([, l]) => l.length).map(([a, l]) => `${l.length} em ${a}`).join(', ') || 'nada novo'}.</p>
      ${r.semCorrespondencia.length ? `<p class="alerta-texto">Cadeiras sem correspondência (ficam com o nome antigo para você revisar na planilha): ${esc(r.semCorrespondencia.join(', '))}.</p>` : ''}
      ${r.total ? `<button class="btn btn-principal" data-importar>Importar ${emSimulacao() ? '(simulação)' : 'para a planilha'}</button>` : ''}`;
    previa.querySelector('[data-importar]')?.addEventListener('click', async (ev) => {
      ev.target.disabled = true;
      ev.target.textContent = 'Importando…';
      try {
        for (const [aba, linhas] of Object.entries(r.linhas)) if (linhas.length) await adicionarVarias(aba, linhas);
        aviso(`${r.total} registros importados.`);
      } catch (falha) {
        ev.target.disabled = false;
        ev.target.textContent = 'Tentar de novo';
        aviso(falha.message);
      }
    });
  });
}

/** Alunas convidadas ativas (as que podem usar o banco de questões). */
const alunasDoBanco = (m) => m.convites.filter((c) => c.papel === 'aluna' && !/revogad|removid|cancelad/i.test(c.status));

/** Cartão do banco de questões: situação da chave e consumo do mês (vem do script). */
async function ligarBanco(el, m) {
  const cartao = el.querySelector('[data-cartao-banco]');
  if (!cartao || emSimulacao()) return;
  const tag = cartao.querySelector('[data-banco-estado]');
  const consumo = cartao.querySelector('[data-banco-consumo]');
  const mostrar = (r) => {
    tag.textContent = r.ligado ? 'ligado' : 'falta a chave';
    tag.className = `tag ${r.ligado ? 'tag-ok' : 'tag-alerta'}`;
    consumo.innerHTML = r.consumo ? painelUso(usoDaCota(r.consumo)) : '';
    for (const a of r.alunas ?? []) {
      const alvo = cartao.querySelector(`[data-uso-aluna="${CSS.escape(a.email)}"]`);
      // O limite da planilha (acabou de ser salvo) vale sobre o número guardado há pouco
      const limite = m.convites.find((c) => c.email === a.email)?.limiteQuestoes ?? a.limite;
      if (alvo) alvo.textContent = `usou ${a.usadas} de ${limite} neste mês`;
    }
  };
  const mediciner = await import('../dados/mediciner.js');
  const { painelUso } = await import('./bancoQuestoes.js');
  const { usoDaCota } = await import('../regras/bancoQuestoes.js');
  if (!mediciner.temScript()) {
    tag.textContent = 'falta o script';
    tag.className = 'tag tag-alerta';
  } else {
    mediciner.estado().then(mostrar).catch((e) => {
      tag.textContent = 'atualize o script';
      tag.className = 'tag tag-alerta';
      consumo.textContent = e.message;
    });
  }
  cartao.querySelectorAll('[data-limite-aluna]').forEach((f) => f.addEventListener('submit', async (e) => {
    e.preventDefault();
    const n = Math.floor(Number(f.elements.limite.value));
    if (!(n >= 0)) return aviso('Use um número inteiro (0 = não usa o banco).');
    const botao = f.querySelector('button');
    botao.disabled = true;
    try {
      await atualizarPor('Convites', 'email', f.dataset.limiteAluna, { limite_questoes: String(n) });
      aviso(n ? `Limite salvo: ${n} questões por mês.` : 'Banco de questões desligado para esta aluna.');
    } catch (falha) {
      botao.disabled = false;
      aviso(falha.message);
    }
  }));
  cartao.querySelector('[data-banco-chave]').addEventListener('submit', async (e) => {
    e.preventDefault();
    const botao = e.target.querySelector('button');
    botao.disabled = true;
    try {
      mostrar(await mediciner.guardarChave(e.target.elements.chave.value.trim()));
      e.target.reset();
      aviso('Chave conferida e guardada no seu script. O banco de questões está ligado.');
    } catch (falha) {
      aviso(falha.message);
    }
    botao.disabled = false;
  });
}
