// Aluna convidada (MVP): o portal (Apps Script) e o lado do site.
// As regras de privacidade do script são funções puras: carregamos o .gs
// num contexto isolado e testamos sem Google.
import { test } from 'node:test';
import { GOOGLE } from '../js/config.js';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { PortalAdapter, chamarPortal, urlPortal, urlValida, ErroLoginPortal } from '../js/dados/portal.js';
import { normalizar } from '../js/dados/normalizar.js';
import { montarConvidada } from '../js/dados/dataSource.js';
import { modoConvidada, definirModoConvidada, blocoConvidada } from '../js/ui/convidadas.js';

const gs = vm.createContext({});
vm.runInContext(fs.readFileSync(new URL('../ferramentas/caixa-de-envio.gs', import.meta.url), 'utf8'), gs);
const URL_OK = 'https://script.google.com/macros/s/AKfycbx-teste_123/exec';
const carol = { email: 'carolaine.lira@upe.br', nome: 'Carolaine Lira', sigla: 'CL', status: 'Ativa', aceite: '2026-11-30' };

function memoria() {
  const m = new Map();
  return { getItem: (k) => (m.has(k) ? m.get(k) : null), setItem: (k, v) => m.set(k, String(v)) };
}

// ── Script (portal) ────────────────────────────────────────────

const daDona = {
  Config: [{ grupo: 'perfil', chave: 'turma', valor: 'TA' }],
  Modulos: [{ id: 'MF1', nome: 'Morfofuncional I' }],
  Cadeiras: [{ id: 'histo', modulo_id: 'MF1', nome: 'Histologia' }],
  Aulas: [{ id: 'A1', data: '2026-12-01', cadeira_id: 'histo', assunto: 'Cartilagem', aconteceu: 'TRUE', presente: 'TRUE' }],
  Avaliacoes: [{ id: 'AV1', data: '2026-12-09', titulo: 'Prova prática de Histologia', vale: '10', nota: '9,5', entrega: 'Enviado no Classroom', obs: 'minha anotação' }],
  Feriados: [],
  Materiais: [
    { id: 'M1', titulo: 'Slides de cartilagem', drive_id: 'f1', origem: 'Minha', status: '' },
    { id: 'M2', titulo: 'Material a excluir', drive_id: 'f2', status: 'A excluir' },
    { id: 'M3', titulo: '[CL] Resumo da Carol', drive_id: 'f3', autor: 'CL', origem: 'Colaboradora' },
  ],
  Cartoes: [
    { id: 'C1', frente: 'Qual cartilagem tem fibras elásticas?', verso: 'Elástica', origem: 'Anki', vence: '2026-12-02', revisoes: '5', estabilidade: '12' },
    { id: 'C2', frente: 'Por que a gordura fica branca?', verso: 'Xilol', origem: 'Validado', duvida_id: 'D9' },
    { id: 'C3', frente: 'O que é o grupo isógeno?', verso: '…', origem: 'Validado' },
    { id: 'C4', frente: 'Gerado de dúvida sanada', verso: '…', origem: 'Automatico' },
  ],
  Assuntos: [],
  Duvidas: [{ id: 'D1', pergunta: 'O que é o grupo isógeno?', status: 'Aberta' }],
};
const minhas = {
  Estudos: [{ id: 'E1', data: '2026-12-01', atividade: 'Revisar cartilagem', feito: 'FALSE' }],
  Duvidas: [{ id: 'DC1', pergunta: 'Pericôndrio tem vaso?', status: 'Aberta' }],
  Cartoes: [{ id: 'CC1', frente: 'Cartão da Carol', verso: 'x', origem: 'Validado', revisoes: '0' }],
  Avaliacoes: [{ id: 'AVC', data: '2026-12-05', titulo: 'Simulado meu' }],
  Notas: [], Questoes: [], Pendencias: [], Revisoes: [],
  Ajustes: [
    { aba: 'Avaliacoes', id: 'AV1', campos: '{"nota":"8"}' },
    { aba: 'Cartoes', id: 'C1', campos: '{"revisoes":"2","vence":"2026-12-03","titulo":"ignorado"}' },
    { aba: 'Aulas', id: 'A1', campos: '{"presente":"FALSE"}' },
  ],
};

test('portal: a aluna NÃO recebe as dúvidas, estudos, notas e pendências da Catarina', () => {
  const v = gs.montarVisaoAluna_(daDona, minhas, carol);
  assert.deepEqual(v.Duvidas.map((d) => d.id), ['DC1'], 'só as dúvidas dela');
  assert.deepEqual(v.Estudos.map((e) => e.id), ['E1'], 'só a agenda dela');
  assert.equal(v.Notas.length, 0);
  assert.deepEqual([...v.Convites.map((c) => c.email)], ['carolaine.lira@upe.br'], 'só o próprio convite');
  assert.equal(v.Convites[0].papel, 'aluna');
});

test('portal: cartões que nasceram de dúvidas da Catarina ficam de fora; o progresso é dela', () => {
  const v = gs.montarVisaoAluna_(daDona, minhas, carol);
  const ids = v.Cartoes.map((c) => c.id);
  assert.deepEqual(ids, ['C1', 'CC1'], 'C2 (duvida_id), C3 (frente = pergunta de dúvida) e C4 (automático) não aparecem');
  const c1 = v.Cartoes.find((c) => c.id === 'C1');
  assert.equal(c1.revisoes, '2', 'progresso vem do ajuste dela');
  assert.equal(c1.estabilidade, '', 'o FSRS da Catarina não vaza');
  assert.equal(c1._de, 'dona');
  assert.equal(c1.titulo, undefined, 'campo não pessoal do ajuste é ignorado');
});

test('portal: avaliações e aulas compartilhadas, com nota e presença só dela', () => {
  const v = gs.montarVisaoAluna_(daDona, minhas, carol);
  const av = v.Avaliacoes.find((a) => a.id === 'AV1');
  assert.equal(av.nota, '8', 'a nota dela, não 9,5 da Catarina');
  assert.equal(av.obs, '', 'observação da Catarina não aparece');
  assert.equal(av.entrega, 'Pendente');
  assert.ok(v.Avaliacoes.some((a) => a.id === 'AVC'), 'a avaliação que ela criou também aparece');
  assert.equal(v.Aulas[0].presente, 'FALSE');
  assert.equal(v.Aulas[0].aconteceu, 'TRUE', 'se a aula aconteceu é fato da turma');
});

test('portal: materiais ativos para as duas; os dela não levam marca de dona', () => {
  const v = gs.montarVisaoAluna_(daDona, minhas, carol);
  assert.deepEqual(v.Materiais.map((x) => x.id), ['M1', 'M3']);
  assert.equal(v.Materiais[0]._de, 'dona');
  assert.equal(v.Materiais[1]._de, undefined);
});

test('portal: gravações vão para a planilha dela; ideias e materiais para a Catarina, com a sigla', () => {
  assert.equal(gs.decidirAdicao_('Duvidas', { id: 'D-x' }, carol).destino, 'dela');
  assert.equal(gs.decidirAdicao_('Avaliacoes', { id: 'AV-x' }, carol).destino, 'dela');
  const ideia = gs.decidirAdicao_('Pendencias', { id: 'IDEIA-1', descricao: 'Ideia: modo escuro' }, carol);
  assert.equal(ideia.destino, 'dona');
  assert.equal(ideia.linha.descricao, '[CL] Ideia: modo escuro');
  const pend = gs.decidirAdicao_('Pendencias', { id: 'P-1', descricao: 'Estudar' }, carol);
  assert.equal(pend.destino, 'dela', 'pendência comum é dela');
  const mat = gs.decidirAdicao_('Materiais', { id: 'M-x', titulo: 'Resumo', autor: 'XX', origem: 'Minha' }, carol);
  assert.equal(mat.destino, 'dona');
  assert.equal(mat.linha.autor, 'CL');
  assert.equal(mat.linha.origem, 'Colaboradora');
  assert.equal(mat.linha.titulo, '[CL] Resumo');
  for (const aba of ['Cadeiras', 'Modulos', 'Aulas', 'Assuntos', 'Config', 'Convites']) {
    assert.throws(() => gs.decidirAdicao_(aba, { id: 'x' }, carol), /Só a Catarina/);
  }
});

test('portal: sem excluir; em linhas da Catarina só campos pessoais (viram ajuste)', () => {
  const av = { id: 'AV1', titulo: 'Prova' };
  assert.deepEqual({ ...gs.decidirMudancaCompartilhada_('Avaliacoes', av, { nota: 7, titulo: 'outra' }, carol) }.destino, 'ajuste');
  assert.equal(JSON.stringify(gs.decidirMudancaCompartilhada_('Avaliacoes', av, { nota: 7, titulo: 'outra' }, carol).campos), '{"nota":7}');
  assert.throws(() => gs.decidirMudancaCompartilhada_('Avaliacoes', av, { titulo: 'outra', data: '2026-12-10' }, carol), /Só a Catarina/);
  assert.throws(() => gs.decidirMudancaCompartilhada_('Aulas', { id: 'A1' }, { data: '2026-12-02' }, carol), /Só a Catarina/);
  assert.equal(gs.decidirMudancaCompartilhada_('Aulas', { id: 'A1' }, { presente: true }, carol).destino, 'ajuste');
  assert.throws(() => gs.decidirMudancaCompartilhada_('Materiais', { id: 'M1' }, { status: 'A excluir' }, carol), /não pode excluir/);
  assert.throws(() => gs.decidirMudancaCompartilhada_('Materiais', { id: 'M3', autor: 'CL' }, { status: 'Excluído' }, carol), /não pode excluir/, 'nem o material que ela mesma enviou');
  assert.equal(gs.decidirMudancaCompartilhada_('Materiais', { id: 'M1' }, { copiado: true }, carol).destino, 'ajuste');
  const proprio = gs.decidirMudancaCompartilhada_('Materiais', { id: 'M3', autor: 'CL' }, { titulo: 'Resumo corrigido', autor: 'ZZ' }, carol);
  assert.equal(proprio.destino, 'dona');
  assert.equal(JSON.stringify(proprio.campos), '{"titulo":"Resumo corrigido"}', 'não troca a autoria');
  assert.throws(() => gs.decidirMudancaCompartilhada_('Duvidas', { id: 'D1' }, { resposta: 'x' }, carol), /Só a Catarina/, 'dúvida da Catarina: nem pensar');
  assert.throws(() => gs.decidirMudancaCompartilhada_('Duvidas', null, { resposta: 'x' }, carol), /Não encontrei/);
});

// ── Site ───────────────────────────────────────────────────────

test('urlPortal: só aceita app da Web do Apps Script e guarda o do convite', () => {
  assert.equal(urlValida(URL_OK), true);
  assert.equal(urlValida('https://exemplo.com/exec'), false);
  const arm = memoria();
  assert.equal(urlPortal({ search: `?portal=${encodeURIComponent(URL_OK)}`, armazenamento: arm }), URL_OK);
  assert.equal(urlPortal({ search: '', armazenamento: arm }), URL_OK, 'lembrado depois');
  assert.equal(urlPortal({ search: '?portal=https://malicioso.com/x', armazenamento: memoria() }), GOOGLE.portalUrl, 'endereço falso é ignorado: vale o do config.js');
  assert.ok(urlValida(GOOGLE.portalUrl), 'o site já sabe o endereço do portal da Catarina');
});

test('PortalAdapter: mesma cara do SheetsAdapter, falando com o portal', async () => {
  const chamadas = [];
  const ad = new PortalAdapter({
    chamar: async (acao, dados) => {
      chamadas.push([acao, dados]);
      return acao === 'ler' ? { ok: true, abas: { Duvidas: [] }, quem: { papel: 'aluna', sigla: 'CL' } } : { ok: true };
    },
  });
  assert.equal(ad.modo, 'portal');
  assert.deepEqual(await ad.lerAbas(), { Duvidas: [] });
  assert.equal(ad.quem.sigla, 'CL');
  await ad.adicionarLinha('Duvidas', { id: 'D1' });
  await ad.atualizarLinha('Cartoes', 'C1', { vence: '2026-12-03' });
  await ad.adicionarLinhas('Cartoes', []);
  assert.deepEqual(chamadas.slice(1), [
    ['adicionar', { aba: 'Duvidas', linhas: [{ id: 'D1' }] }],
    ['atualizar', { aba: 'Cartoes', mudancas: [{ id: 'C1', campos: { vence: '2026-12-03' } }] }],
  ]);
});

test('chamarPortal: manda token e ação; erro de login vira ErroLoginPortal', async () => {
  let corpo;
  const ok = await chamarPortal('ler', {}, { url: URL_OK, token: 'tk', fetch: async (_u, o) => ((corpo = JSON.parse(o.body)), { json: async () => ({ ok: true, abas: {} }) }) });
  assert.equal(ok.ok, true);
  assert.deepEqual(corpo, { acao: 'ler', token: 'tk' });
  await assert.rejects(
    chamarPortal('ler', {}, { url: URL_OK, token: 'tk', fetch: async () => ({ json: async () => ({ ok: false, erro: 'Login expirado.', login: true }) }) }),
    ErroLoginPortal
  );
  await assert.rejects(chamarPortal('ler', {}, { url: '', token: 'tk' }), /link do convite/);
});

test('normalizar guarda a marca de dono; montarConvidada põe a sigla da aluna', () => {
  const m = normalizar({ Avaliacoes: [{ id: 'AV1', data: '2026-12-09', titulo: 'P', _de: 'dona' }], Cartoes: [{ id: 'C1', frente: 'f', _de: 'dona', duvida_id: 'D1' }] }, { hojeReal: '2026-11-30' });
  assert.equal(m.avaliacoes[0].de, 'dona');
  assert.equal(m.cartoes[0].duvidaId, 'D1');
  const a = montarConvidada({}, minhas, { email: 'carolaine.lira@upe.br', nome: 'Carolaine', sigla: 'CL' });
  assert.equal(a.sigla, 'CL');
  assert.deepEqual(a.duvidas.map((d) => [d.id, d.de]), [['DC1', 'CL']]);
  assert.deepEqual(a.estudos.map((e) => e.de), ['CL']);
  assert.equal(a.cartoes[0].de, 'CL');
});

test('convidadas: mostrar / recolher / ocultar, lembrado por área', () => {
  const arm = memoria();
  assert.equal(modoConvidada('CL', 'duvidas', arm), 'recolher', 'começa recolhido');
  definirModoConvidada('CL', 'duvidas', 'ocultar', arm);
  assert.equal(modoConvidada('CL', 'duvidas', arm), 'ocultar');
  assert.equal(modoConvidada('CL', 'cartoes', arm), 'recolher', 'cada área tem o seu');
  definirModoConvidada('CL', 'duvidas', 'apagar', arm);
  assert.equal(modoConvidada('CL', 'duvidas', arm), 'ocultar', 'modo inválido é ignorado');
  const html = blocoConvidada({ aluna: { sigla: 'CL', nome: 'Carolaine Lira' }, area: 'teste-x', titulo: 'Dúvidas', contagem: 3, corpo: '<p>lista</p>' });
  assert.match(html, /Dúvidas da Carolaine/);
  assert.doesNotMatch(html, /<p>lista<\/p>/, 'recolhido não mostra a lista');
});

test('não convidada: a mensagem orienta a Catarina e a aluna', async () => {
  const { avisoNaoConvidada } = await import('../js/dados/dataSource.js');
  const dela = avisoNaoConvidada('dona@exemplo.com', 'dona@exemplo.com');
  assert.match(dela, /é a sua/);
  assert.match(dela, /Sou a Catarina/);
  const outra = avisoNaoConvidada('carol@exemplo.com', 'dona@exemplo.com');
  assert.match(outra, /carol@exemplo\.com/);
  assert.match(outra, /Sou a Catarina/);
  assert.match(outra, /Convidar pessoas/);
  assert.match(avisoNaoConvidada('', ''), /A conta que entrou/);
});

test('conta dona lembrada só neste aparelho (sem login, não guarda nada)', async () => {
  const { donaLembrada, lembrarDona } = await import('../js/dados/google.js');
  const guardado = new Map();
  const armazenamento = { getItem: (k) => guardado.get(k) ?? null, setItem: (k, v) => guardado.set(k, v) };
  assert.equal(donaLembrada(armazenamento), '');
  lembrarDona(armazenamento); // ninguém entrou: não grava
  assert.equal(guardado.size, 0);
  guardado.set('codigom.dona', 'dona@exemplo.com');
  assert.equal(donaLembrada(armazenamento), 'dona@exemplo.com');
  assert.equal(donaLembrada({ getItem() { throw new Error('bloqueado'); } }), '');
});
