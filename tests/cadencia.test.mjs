// Método Código M: ação em destaque, continuidade, fila de dúvidas,
// tentativas (contagem sem duplicar) e retomadas com motivo.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as C from '../js/regras/cadencia.js';
import { normalizar, etapasComRoteiroPadrao } from './apoio/modeloMetodo.mjs';

const base = () => normalizar({
  Config: [{ grupo: 'geral', chave: 'periodo', valor: '1M' }],
  Modulos: [{ id: 'morfo1', periodo: '1M', nome: 'Morfofuncional I' }],
  Cadeiras: [{ id: 'biofisica', modulo_id: 'morfo1', nome: 'Biofísica' }, { id: 'fisio', modulo_id: 'morfo1', nome: 'Fisiologia' }],
  Aulas: [
    { id: 'A1', data: '2026-12-01', inicio: '07:30', fim: '09:30', cadeira_id: 'biofisica', assunto: 'Eletrobiologia', tipo: 'Teórica', turma: 'Todas' },
    { id: 'A2', data: '2026-12-01', inicio: '13:30', fim: '15:30', cadeira_id: 'fisio', assunto: 'Regulação da PA', tipo: 'Teórica', turma: 'Todas' },
  ],
}, '2026-12-01');

test('ação em destaque: aula em andamento vence; sem aula, continuar de onde parei', () => {
  const m = base();
  m.sessoes = [{ id: 'S1', momento: 'estudar', estado: 'aberta', cadeiraId: 'fisio', assunto: 'Regulação da PA', objetivo: 'barorreflexo', proximaAcao: 'fixacao', atualizada: '2026-11-30T20:00' }];
  const naAula = C.acaoEmDestaque(m, '07:40');
  assert.equal(naAula.destaque.tipo, 'aula');
  assert.equal(naAula.destaque.rota, '#/aula/A1');
  assert.equal(naAula.outras[0].tipo, 'continuar', 'o estudo pendente continua visível ao lado');
  const depois = C.acaoEmDestaque(m, '10:30');
  assert.equal(depois.destaque.acao, 'Continuar de onde parei');
  assert.match(depois.destaque.motivo, /barorreflexo.*Fazer fixação/);
  assert.equal(C.acaoEmDestaque(m, '13:20').destaque.aulaId, 'A2', '15 min antes já é hora de entrar');
});

test('a mesma recomendação para o mesmo assunto aparece uma vez', () => {
  const m = base();
  m.sessoes = [{ id: 'S1', momento: 'estudar', estado: 'aberta', cadeiraId: 'fisio', assunto: 'Regulação da PA', atualizada: '2026-11-30' }];
  const sugestoes = [{ regra: 'revisao', titulo: 'Revisar: Regulação da PA', cadeiraId: 'fisio', assunto: 'regulação da pa', motivo: 'x', peso: 70 }];
  const r = C.acaoEmDestaque(m, '18:00', { sugestoes });
  assert.equal([r.destaque, ...r.outras].filter((a) => a.cadeiraId === 'fisio').length, 1);
  const g = C.agruparPorMomento([...sugestoes, { regra: 'preleitura', titulo: 'Pré', cadeiraId: 'biofisica', assunto: 'ECG', motivo: 'y' }], []);
  assert.equal(g.estudar.length, 1);
  assert.equal(g.planejar.length, 1);
});

test('fila de dúvidas: abertas e em estudo primeiro, pela fila; sem classificação continua visível', () => {
  const d = (id, extra) => ({ id, sanada: false, andamento: 'Aberta', fila: '', prioridade: '', criada: '2026-12-01', ...extra });
  const fila = C.filaDeDuvidas([
    d('sem'), d('curi', { fila: 'curiosidade' }), d('lac', { fila: 'lacuna' }), d('lac-alta', { fila: 'lacuna', prioridade: 'alta' }),
    d('sanada', { fila: 'lacuna', sanada: true, andamento: 'Sanada' }), d('estudo', { fila: 'aprofundamento', andamento: 'Em estudo' }),
  ]);
  assert.deepEqual(fila.map((x) => x.id), ['estudo', 'lac-alta', 'lac', 'curi', 'sem', 'sanada']);
});

test('minuto do áudio e roteiro do resumativo (nada se perde ao mudar o roteiro)', () => {
  assert.equal(C.minutoAudio(754000), '12:34');
  assert.equal(C.minutoAudio(3723000), '1:02:03');
  assert.equal(C.minutoAudio(null), '');
  const antes = [['Explique de memória', 'A PA depende do DC e da RVP'], ['Passo antigo', 'texto guardado']];
  assert.deepEqual(C.etapasComRoteiro(antes, ['Explique de memória', 'Confira nas fontes']), [
    ['Explique de memória', 'A PA depende do DC e da RVP'], ['Confira nas fontes', ''], ['Passo antigo', 'texto guardado'],
  ]);
  assert.deepEqual(etapasComRoteiroPadrao(), ['Explique de memória', 'Confira nas fontes', 'Complete o que faltou']);
});

test('tentativas: cada resolução conta uma vez; duplo clique não grava de novo', async () => {
  const gravar = C.umaVez();
  let gravacoes = 0;
  const salvar = () => gravar('Q-1', async () => { gravacoes++; });
  assert.equal(await salvar(), true);
  assert.equal(await salvar(), false);
  assert.equal(gravacoes, 1);
  // Falhou de verdade: pode tentar de novo
  let vez = 0;
  const instavel = () => gravar('Q-2', async () => { if (vez++ === 0) throw new Error('sem rede'); });
  await assert.rejects(instavel());
  assert.equal(await instavel(), true);
  const captura = { id: 'CP-1', cadeiraId: 'fisio', assunto: 'Regulação da PA', origem: 'Prova antiga', prova: 'UPE 2024', pagina: '4', numero: '12', imagem: 'img1' };
  const l = C.linhaTentativa({ id: 'Q-9', hoje: '2026-12-01', captura, resposta: 'B', correta: true, certeza: 'chute', motivos: ['Chutei'] });
  assert.deepEqual([l.resultado, l.confianca, l.captura_id, l.finalidade, l.momento, l.formato, l.fonte], ['Chutou', '1', 'CP-1', 'fixacao', 'estudar', 'questao', 'Prova antiga · UPE 2024 · p. 4 · q. 12']);
});

test('retomadas com motivo: chute na fixação, erro, cartões, dúvida sanada e resumativo', () => {
  const m = base();
  m.capturas = [
    { id: 'CP-chute', cadeiraId: 'fisio', assunto: 'Regulação da PA' },
    { id: 'CP-erro', cadeiraId: 'biofisica', assunto: 'Eletrobiologia' },
    { id: 'CP-ok', cadeiraId: 'biofisica', assunto: 'Eletrobiologia' },
    { id: 'CP-recente', cadeiraId: 'biofisica', assunto: 'Eletrobiologia' },
  ];
  const q = (id, capturaId, data, resultado, confianca, extra = {}) => ({ id, capturaId, data, resultado, confianca, motivos: [], finalidade: 'fixacao', ...extra });
  m.questoes = [
    q('Q1', 'CP-chute', '2026-11-28', 'Chutou', 1),
    q('Q2', 'CP-erro', '2026-11-25', 'Errou', 3, { motivos: ['Confundi conceitos'] }),
    q('Q3', 'CP-ok', '2026-11-20', 'Errou', 3), q('Q4', 'CP-ok', '2026-11-27', 'Acertou', 5),
    q('Q5', 'CP-recente', '2026-11-30', 'Errou', 3),
  ];
  m.duvidas = [{ id: 'D1', sanada: true, sanadaEm: '2026-11-20', cadeiraId: 'fisio', assunto: 'Regulação da PA', pergunta: 'Barorreflexo?' }];
  m.producoes = [{ id: 'P1', estado: 'concluida', atualizada: '2026-11-20T10:00', cadeiraId: 'fisio', assunto: 'Regulação da PA' }];
  m.atividades = [];
  const r = C.retomadas(m, { vencidos: 3 });
  const ids = r.map((x) => x.id);
  assert.ok(ids.includes('q:CP-chute') && ids.includes('q:CP-erro') && ids.includes('cartoes') && ids.includes('d:D1') && ids.includes('p:P1'));
  assert.ok(!ids.includes('q:CP-ok'), 'refeita e acertada com certeza: sai');
  assert.ok(!ids.includes('q:CP-recente'), 'errou ontem: ainda não é hora');
  assert.match(r.find((x) => x.id === 'q:CP-chute').motivo, /acertou por chute e marcou baixa confiança na fixação/);
  assert.match(r.find((x) => x.id === 'q:CP-erro').motivo, /Confundi conceitos/);
  // Retomada feita da dúvida: some até o próximo intervalo
  m.atividades = [{ refId: 'D1', finalidade: 'retomada', data: '2026-11-30' }];
  assert.ok(!C.retomadas(m).some((x) => x.id === 'd:D1'));
});

test('continuar: a sessão aberta vence a pausada, mesmo mais antiga', () => {
  const m = base();
  m.sessoes = [
    { id: 'S-velha', momento: 'estudar', estado: 'pausada', cadeiraId: 'fisio', assunto: 'Regulação da PA', atualizada: '2026-12-01T10:00' },
    { id: 'S-atual', momento: 'estudar', estado: 'aberta', cadeiraId: 'biofisica', assunto: 'Eletrobiologia', atualizada: '2026-12-01T10:00' },
  ];
  assert.equal(C.sessaoAberta(m).id, 'S-atual');
});
