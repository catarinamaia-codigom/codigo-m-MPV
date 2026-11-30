// Banco de questões (Mediciner): a ponte no script do Google.
// Roda o .gs de verdade com serviços do Google falsos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const CODIGO = fs.readFileSync(new URL('../ferramentas/caixa-de-envio.gs', import.meta.url), 'utf8');
const DONA = 'dona@exemplo.com';
const CHAVE = 'mk_live_0123456789abcdef0123';

const CAB_CONVITES = ['email', 'convidado_em', 'papel', 'status', 'obs', 'nome', 'sigla', 'planilha_id', 'aceite_em', 'limite_questoes', 'banco_aluno'];
const CAROL = 'carol@exemplo.com';

/** Aba Convites falsa (linhas com cabeçalho), com o que o script usa. */
function abaConvites(linhas) {
  return {
    linhas,
    getDataRange: () => ({ getDisplayValues: () => linhas.map((l) => CAB_CONVITES.map((_, i) => String(l[i] ?? ''))) }),
    getLastRow: () => linhas.length,
    getLastColumn: () => Math.max(...linhas.map((l) => l.length)),
    getRange: (r, c, nr, nc = 1) => ({
      getValues: () => [linhas[r - 1].slice(c - 1, c - 1 + nc)],
      setValue: (v) => {
        (linhas[r - 1] ??= [])[c - 1] = v;
      },
    }),
  };
}

/** Script com Google falso. respostas: (metodo, url, pedido) => {status, corpo} */
function script({ respostas, props = {}, convites = [] } = {}) {
  const chamadas = [];
  const guardado = new Map(Object.entries(props));
  const aba = abaConvites([CAB_CONVITES, ...convites]);
  const ctx = vm.createContext({
    UrlFetchApp: {
      fetch(url, pedido) {
        chamadas.push({ url, ...pedido });
        const { status = 200, corpo = { success: true, data: {} } } = respostas(pedido.method, url, pedido) ?? {};
        return { getResponseCode: () => status, getContentText: () => JSON.stringify(corpo) };
      },
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => guardado.get(k) ?? null, setProperty: (k, v) => guardado.set(k, v), deleteProperty: (k) => guardado.delete(k) }) },
    CacheService: { getScriptCache: () => ({ get: () => null, put: () => {}, remove: () => {} }) },
    DriveApp: { getFileById: () => ({ getOwner: () => ({ getEmail: () => DONA }) }) },
    SpreadsheetApp: { openById: () => ({ getSheetByName: (n) => (n === 'Convites' ? aba : null) }) },
    LockService: { getScriptLock: () => ({ waitLock() {}, releaseLock() {} }) },
    Utilities: { getUuid: () => 'abcdef12-3456-7890-abcd-ef1234567890', formatDate: () => '2026-12' },
  });
  vm.runInContext(CODIGO, ctx);
  return { ctx, chamadas, guardado, aba };
}

test('quem não é a dona nem aluna convidada não usa o banco', () => {
  const { ctx } = script({ respostas: () => ({}) });
  assert.throws(() => ctx.mediciner_('outra@exemplo.com', { op: 'estado' }), /só da Catarina e das alunas convidadas/);
});

test('sem chave: estado desligado e pede para guardar a chave', () => {
  const { ctx, chamadas } = script({ respostas: () => ({}) });
  assert.equal(ctx.mediciner_(DONA, { op: 'estado' }).ligado, false);
  assert.throws(() => ctx.mediciner_(DONA, { op: 'questoes' }), /guardar a chave/);
  assert.equal(chamadas.length, 0);
});

test('chave: confere na Mediciner antes de guardar; chave recusada não fica', () => {
  const ok = script({ respostas: () => ({ corpo: { success: true, data: { cotas: { cota_mensal_questoes: 100 } } } }) });
  assert.throws(() => ok.ctx.mediciner_(DONA, { op: 'chave', chave: 'abc' }), /mk_live_/);
  const r = ok.ctx.mediciner_(DONA, { op: 'chave', chave: ` ${CHAVE} ` });
  assert.equal(r.consumo.cotas.cota_mensal_questoes, 100);
  assert.equal(ok.guardado.get('MEDICINER_CHAVE'), CHAVE);
  assert.equal(ok.chamadas[0].headers.Authorization, `Bearer ${CHAVE}`);

  const recusada = script({ respostas: () => ({ status: 401, corpo: { success: false, error: { code: 'UNAUTHORIZED' } } }) });
  assert.throws(() => recusada.ctx.mediciner_(DONA, { op: 'chave', chave: CHAVE }), /não aceitou a chave/);
  assert.equal(recusada.guardado.has('MEDICINER_CHAVE'), false);
});

test('questões: registra a aluna uma vez, manda o código (não o e-mail) e só filtros conhecidos', () => {
  const { ctx, chamadas, guardado } = script({
    props: { MEDICINER_CHAVE: CHAVE },
    respostas: (m, url) => (url.endsWith('/alunos') ? { status: 201, corpo: { success: true, data: {} } } : { corpo: { success: true, data: [{ id: 'q1' }], meta: { total: 1 } } }),
  });
  const r = ctx.mediciner_(DONA, { op: 'questoes', filtros: { foco_id: 'abc-123', dominio: 'residencia', limite: 99, outra: 'x' } });
  assert.equal(r.questoes[0].id, 'q1');
  assert.equal(chamadas[0].url, 'https://api-questoes.mediciner.com.br/v1/alunos');
  assert.equal(JSON.parse(chamadas[0].payload).id_aluno, 'codigo-m-catarina');
  assert.equal(chamadas[1].url, 'https://api-questoes.mediciner.com.br/v1/questoes?foco_id=abc-123&dominio=residencia&limite=20');
  assert.equal(chamadas[1].headers['X-Aluno-Id'], 'codigo-m-catarina');
  assert.ok(!JSON.stringify(chamadas).includes(DONA), 'o e-mail nunca vai para a Mediciner');
  ctx.mediciner_(DONA, { op: 'questoes', filtros: {} });
  assert.equal(chamadas.filter((c) => c.url.endsWith('/alunos')).length, 1, 'registra só na primeira vez');
  assert.equal(guardado.get('MEDICINER_ALUNO_OK_codigo-m-catarina'), '1');
  assert.throws(() => ctx.mediciner_(DONA, { op: 'questoes', filtros: { tema_id: '../alunos?x=1&y' } }), /Filtro inválido/);
  assert.throws(() => ctx.mediciner_(DONA, { op: 'questao', id: '../consumo' }), /Questão inválida/);
});

test('responder: manda a alternativa e o tempo; erros viram mensagens claras', () => {
  let resposta = { corpo: { success: true, data: { esta_correta: false, alternativa_correta_id: 2 } } };
  const { ctx, chamadas } = script({ props: { MEDICINER_CHAVE: CHAVE, 'MEDICINER_ALUNO_OK_codigo-m-catarina': '1' }, respostas: () => resposta });
  const r = ctx.mediciner_(DONA, { op: 'responder', id: 'q-1', alternativa_id: 7, tempo_resposta_ms: 4200.6 });
  assert.equal(r.resolucao.alternativa_correta_id, 2);
  assert.equal(chamadas[0].method, 'post');
  assert.equal(chamadas[0].url, 'https://api-questoes.mediciner.com.br/v1/questoes/q-1/respostas');
  assert.deepEqual(JSON.parse(chamadas[0].payload), { alternativa_id: 7, tempo_resposta_ms: 4201 });
  assert.throws(() => ctx.mediciner_(DONA, { op: 'responder', id: 'q-1' }), /Escolha uma alternativa/);
  resposta = { status: 400, corpo: { success: false, error: { code: 'QUESTAO_ANULADA', details: { motivo_anulacao: 'Duas corretas.' } } } };
  assert.throws(() => ctx.mediciner_(DONA, { op: 'responder', id: 'q-1', alternativa_id: 7 }), /anulada.*Duas corretas/);
  resposta = { status: 403, corpo: { success: false, error: { message: 'Cota esgotada' } } };
  assert.throws(() => ctx.mediciner_(DONA, { op: 'responder', id: 'q-1', alternativa_id: 7 }), /cota de questões do mês acabou/);
  resposta = { status: 429, corpo: {} };
  assert.throws(() => ctx.mediciner_(DONA, { op: 'questao', id: 'q-1' }), /Espere um minuto/);
});

test('taxonomia compacta: [id, nome, índice do pai]', () => {
  const dados = {
    especialidades: [{ id: 'E1', nome: 'Clínica Médica' }],
    temas: [{ id: 'T1', nome: 'Endocrinologia', especialidade_id: 'E1' }],
    focos: [{ id: 'F1', nome: 'Diabetes Mellitus', tema_id: 'T1' }],
    subfocos: [{ id: 'S1', nome: 'Insulinoterapia', foco_id: 'F1' }, { id: 'S2', nome: 'Órfão', foco_id: 'X' }],
  };
  const { ctx } = script({ props: { MEDICINER_CHAVE: CHAVE }, respostas: (m, url) => ({ corpo: { success: true, data: dados[url.split('/').pop()] } }) });
  const t = ctx.mediciner_(DONA, { op: 'taxonomia' }).taxonomia;
  assert.equal(JSON.stringify(t.temas), '[["T1","Endocrinologia",0]]');
  assert.equal(JSON.stringify(t.subfocos), '[["S1","Insulinoterapia",0],["S2","Órfão",-1]]');
});

test('site: script antigo no ar vira instrução de atualizar (não "não está convidado")', async () => {
  const api = await import('../js/dados/mediciner.js');
  for (const msg of ['Este e-mail não está convidado como aluna do Código M.', 'Ação desconhecida: mediciner']) {
    assert.match(api.traduzirErro(new Error(msg)).message, /versão antiga.*Nova versão/s);
  }
  const outro = new Error('A Mediciner não aceitou a chave.');
  assert.equal(api.traduzirErro(outro), outro);
});


// ── Aluna convidada: limite de respostas por mês ───────────────────────

const RESOLVIDA = { success: true, data: { esta_correta: true, alternativa_correta_id: 7 } };
const carolConvite = (limite = '', extra = {}) => [CAROL, '2026-11-30', 'aluna', extra.status ?? 'Convidada', '', 'Carol', 'CL', '', '', limite, extra.id ?? ''];

test('aluna: estado mostra o limite (vazio = 20) e o saldo geral, sem dados da Catarina', () => {
  const { ctx } = script({
    props: { MEDICINER_CHAVE: CHAVE },
    convites: [carolConvite()],
    respostas: () => ({ corpo: { success: true, data: { cliente: { nome: 'Catarina' }, consumo: { saldo_questoes_mes: 80 } } } }),
  });
  const r = ctx.mediciner_(CAROL, { op: 'estado' });
  assert.equal(JSON.stringify(r.aluna), '{"limite":20,"usadas":0,"restam":20}');
  assert.equal(r.saldoGeral, 80);
  assert.equal(r.consumo, undefined, 'não entrega o consumo da conta da Catarina');
  assert.throws(() => ctx.mediciner_(CAROL, { op: 'chave', chave: CHAVE }), /Só a Catarina/);
});

test('aluna: código próprio na Mediciner (aleatório, guardado em Convites) e para no limite do mês', () => {
  let respostas = 0;
  const { ctx, chamadas, aba } = script({
    props: { MEDICINER_CHAVE: CHAVE },
    convites: [carolConvite('3')],
    respostas: (m, url) => (url.endsWith('/respostas') ? (respostas++, { corpo: RESOLVIDA }) : { status: 201, corpo: { success: true, data: {} } }),
  });
  for (let i = 1; i <= 3; i++) {
    const r = ctx.mediciner_(CAROL, { op: 'responder', id: `q-${i}`, alternativa_id: 7 });
    assert.equal(JSON.stringify(r.aluna), JSON.stringify({ limite: 3, usadas: i, restam: 3 - i }));
  }
  assert.equal(aba.linhas[1][10], 'codigo-m-a-abcdef1234', 'código guardado na coluna banco_aluno');
  const registro = chamadas.find((c) => c.url.endsWith('/alunos'));
  assert.equal(JSON.parse(registro.payload).id_aluno, 'codigo-m-a-abcdef1234');
  assert.ok(chamadas.filter((c) => c.url.endsWith('/respostas')).every((c) => c.headers['X-Aluno-Id'] === 'codigo-m-a-abcdef1234'));
  assert.ok(!JSON.stringify(chamadas).includes(CAROL), 'o e-mail dela nunca vai para a Mediciner');
  assert.throws(() => ctx.mediciner_(CAROL, { op: 'responder', id: 'q-4', alternativa_id: 7 }), /já respondeu as 3 questões deste mês/);
  assert.equal(respostas, 3, 'a 4ª nem chega na Mediciner (não gasta cota)');
  // Ver e listar continuam
  assert.doesNotThrow(() => ctx.mediciner_(CAROL, { op: 'questoes', filtros: {} }));
  // A Catarina vê o uso dela
  const dona = ctx.mediciner_(DONA, { op: 'estado' });
  assert.equal(JSON.stringify(dona.alunas), JSON.stringify([{ email: CAROL, nome: 'Carol', sigla: 'CL', limite: 3, usadas: 3 }]));
});

test('aluna: resposta recusada pela Mediciner não conta; limite 0 desliga; convite revogado não entra', () => {
  let status = 403;
  const { ctx, guardado } = script({
    props: { MEDICINER_CHAVE: CHAVE, 'MEDICINER_ALUNO_OK_codigo-m-a-x1': '1' },
    convites: [carolConvite('5', { id: 'codigo-m-a-x1' })],
    respostas: () => ({ status, corpo: status === 200 ? RESOLVIDA : { success: false, error: { message: 'Cota esgotada' } } }),
  });
  assert.throws(() => ctx.mediciner_(CAROL, { op: 'responder', id: 'q-1', alternativa_id: 7 }), /cota de questões do mês acabou/);
  assert.equal(guardado.get('MEDICINER_USO_codigo-m-a-x1_2026-12') ?? null, null);
  status = 200;
  ctx.mediciner_(CAROL, { op: 'responder', id: 'q-1', alternativa_id: 7 });
  assert.equal(guardado.get('MEDICINER_USO_codigo-m-a-x1_2026-12'), '1');

  const zero = script({ props: { MEDICINER_CHAVE: CHAVE }, convites: [carolConvite('0')], respostas: () => ({}) });
  assert.throws(() => zero.ctx.mediciner_(CAROL, { op: 'questoes', filtros: {} }), /não liberou/);
  const revogada = script({ props: { MEDICINER_CHAVE: CHAVE }, convites: [carolConvite('', { status: 'Revogado' })], respostas: () => ({}) });
  assert.throws(() => revogada.ctx.mediciner_(CAROL, { op: 'estado' }), /só da Catarina e das alunas convidadas/);
  assert.equal(revogada.ctx.limiteQuestoes_(' 15 '), 15);
  assert.equal(revogada.ctx.limiteQuestoes_('abc'), 20);
});
