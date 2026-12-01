// Método: as colunas e abas novas são lidas sem estragar os dados antigos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { normalizar } from '../js/dados/normalizar.js';
import { COLUNAS, montarSemente } from '../js/dados/adaptadores/sheetsAdapter.js';

const json = JSON.parse(fs.readFileSync(new URL('../data/simulacao.json', import.meta.url)));

test('dúvida antiga fica sem classificação; andamento e prioridade são independentes', () => {
  const m = normalizar({ Duvidas: [
    { id: 'D1', pergunta: 'Antiga', status: 'Aberta' },
    { id: 'D2', pergunta: 'Nova', status: 'Em estudo', fila: 'Lacuna', prioridade: 'Alta', aula_id: 'A1', audio_ms: '754000' },
    { id: 'D3', pergunta: 'Feita', status: 'Sanada', fila: 'curiosidade', prioridade: 'baixa' },
  ] }, { hojeReal: '2026-12-01' });
  const [d1, d2, d3] = ['D1', 'D2', 'D3'].map((id) => m.duvidas.find((d) => d.id === id));
  assert.deepEqual([d1.fila, d1.prioridade, d1.andamento, d1.audioMs], ['', '', 'Aberta', null]);
  assert.deepEqual([d2.fila, d2.prioridade, d2.andamento, d2.aulaId, d2.audioMs, d2.sanada], ['lacuna', 'alta', 'Em estudo', 'A1', 754000, false]);
  assert.deepEqual([d3.andamento, d3.sanada, d3.prioridade], ['Sanada', true, 'baixa']);
});

test('questão antiga sem finalidade continua sem classificação', () => {
  const m = normalizar({ Questoes: [{ id: 'Q1', resultado: 'Acertou' }, { id: 'Q2', resultado: 'Errou', finalidade: 'Fixacao', momento: 'Estudar', captura_id: 'CP1' }] }, { hojeReal: '2026-12-01' });
  assert.deepEqual([m.questoes[0].finalidade, m.questoes[0].momento, m.questoes[0].capturaId].join('|'), '||');
  const q2 = m.questoes.find((q) => q.id === 'Q2');
  assert.deepEqual([q2.finalidade, q2.momento, q2.capturaId], ['fixacao', 'estudar', 'CP1']);
});

test('abas novas: sessões, produções (etapas), capturas e atividades', () => {
  const m = normalizar(json, { hojeReal: '2026-12-01' });
  assert.equal(m.sessoes[0].estado, 'aberta');
  assert.equal(m.producoes[0].etapas[0][0], 'Explique de memória');
  assert.equal(m.capturas[0].alternativas.length, 4);
  assert.deepEqual(m.config.roteiroResumativo, ['Explique de memória', 'Confira nas fontes', 'Complete o que faltou']);
  assert.equal(m.config.retomada.chute, 2);
  const g = m.materiais.find((x) => x.id === 'M-ex4');
  assert.deepEqual([g.anotadoDe, g.localizacao, g.proveniencia, g.aulaIds.join()], ['M-ex3', 'Bioquímica, caderno 2, p. 31', 'estudante', 'A0175']);
});

test('colunas novas entram no fim; a planilha real começa sem os exemplos do método', () => {
  assert.deepEqual(COLUNAS.Duvidas.slice(0, 3), ['id', 'criada', 'cadeira_id']);
  assert.equal(COLUNAS.Duvidas.at(-1), 'conceitos');
  assert.equal(COLUNAS.Questoes.indexOf('momento') > COLUNAS.Questoes.indexOf('tema'), true);
  const semente = montarSemente(json);
  for (const aba of ['Sessoes', 'Producoes', 'Capturas', 'Atividades']) assert.equal(semente[aba].length, 1, `${aba}: só o cabeçalho`);
  const roteiro = normalizar({ Config: [{ grupo: 'resumativo', chave: 'Explique para uma colega' }, { grupo: 'resumativo', chave: 'Desenhe o esquema' }] }, { hojeReal: '2026-12-01' });
  assert.deepEqual(roteiro.config.roteiroResumativo, ['Explique para uma colega', 'Desenhe o esquema']);
});
