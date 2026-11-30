// Banco de questões (Mediciner): a ponte no script do Google.
// Roda o .gs de verdade com serviços do Google falsos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';

const CODIGO = fs.readFileSync(new URL('../ferramentas/caixa-de-envio.gs', import.meta.url), 'utf8');
const DONA = 'dona@exemplo.com';
const CHAVE = 'mk_live_0123456789abcdef0123';

/** Script com Google falso. respostas: (metodo, url, pedido) => {status, corpo} */
function script({ respostas, props = {} } = {}) {
  const chamadas = [];
  const guardado = new Map(Object.entries(props));
  const ctx = vm.createContext({
    UrlFetchApp: {
      fetch(url, pedido) {
        chamadas.push({ url, ...pedido });
        const { status = 200, corpo = { success: true, data: {} } } = respostas(pedido.method, url, pedido) ?? {};
        return { getResponseCode: () => status, getContentText: () => JSON.stringify(corpo) };
      },
    },
    PropertiesService: { getScriptProperties: () => ({ getProperty: (k) => guardado.get(k) ?? null, setProperty: (k, v) => guardado.set(k, v), deleteProperty: (k) => guardado.delete(k) }) },
    CacheService: { getScriptCache: () => ({ get: () => null, put: () => {} }) },
    DriveApp: { getFileById: () => ({ getOwner: () => ({ getEmail: () => DONA }) }) },
  });
  vm.runInContext(CODIGO, ctx);
  return { ctx, chamadas, guardado };
}

test('só a dona usa o banco de questões', () => {
  const { ctx } = script({ respostas: () => ({}) });
  assert.throws(() => ctx.mediciner_('carol@exemplo.com', { op: 'estado' }), /só da conta da Catarina/);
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
  assert.equal(guardado.get('MEDICINER_ALUNO_OK'), 'codigo-m-catarina');
  assert.throws(() => ctx.mediciner_(DONA, { op: 'questoes', filtros: { tema_id: '../alunos?x=1&y' } }), /Filtro inválido/);
  assert.throws(() => ctx.mediciner_(DONA, { op: 'questao', id: '../consumo' }), /Questão inválida/);
});

test('responder: manda a alternativa e o tempo; erros viram mensagens claras', () => {
  let resposta = { corpo: { success: true, data: { esta_correta: false, alternativa_correta_id: 2 } } };
  const { ctx, chamadas } = script({ props: { MEDICINER_CHAVE: CHAVE, MEDICINER_ALUNO_OK: 'codigo-m-catarina' }, respostas: () => resposta });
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
