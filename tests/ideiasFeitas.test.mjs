// Ideias já feitas: viram "Feita" uma vez, sem mexer nas outras.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { IDEIAS_FEITAS, ideiasParaMarcar, ideiaFeitaPeloTexto } from '../js/dados/ideiasFeitas.js';

test('marca só as ideias feitas que ainda estão abertas', () => {
  const pend = [
    { id: 'IDEIA-mwxwk989', status: 'Aberta' },
    { id: ' IDEIA-mwxw7bpm ', status: '' },
    { id: 'IDEIA-mwwugzzn', status: 'Feita' },
    { id: 'IDEIA-zzzzzzzz', status: 'Aberta', descricao: 'Ideia: outra coisa ainda não feita' },
    { id: 'P-1', status: 'Aberta' },
  ];
  assert.deepEqual(ideiasParaMarcar(pend), [
    { id: 'IDEIA-mwxwk989', campos: { status: 'Feita' } },
    { id: 'IDEIA-mwxw7bpm', campos: { status: 'Feita' } },
  ]);
  assert.deepEqual(ideiasParaMarcar([]), []);
  assert.deepEqual(ideiasParaMarcar(), []);
  assert.equal(new Set(IDEIAS_FEITAS).size, IDEIAS_FEITAS.length, 'sem repetidas');
  assert.ok(IDEIAS_FEITAS.every((id) => /^IDEIA-[a-z0-9]+$/.test(id)));
});

test('reconhece ideias feitas pelo texto (sem acento, maiúscula ou pontuação)', () => {
  assert.ok(ideiaFeitaPeloTexto('Ideia: Quero o botão entrar na aula em cada assunto. (tela: Cadeiras/Fisiologia 1M/Regulação da PA)'));
  assert.ok(ideiaFeitaPeloTexto('Ideia: Gravação grande dandoerro. Salvar no dispositivoegorantir quesyaupado (tela: Cadeiras/Bioquímica 1M/LDL)'));
  assert.ok(!ideiaFeitaPeloTexto('Quero o botão entrar na aula em cada assunto'), 'só ideias');
  assert.ok(!ideiaFeitaPeloTexto('Ideia: Criar uma aba de chat'));
  const pend = [{ id: 'IDEIA-abcdefgh', status: 'Aberta', descricao: 'Ideia: trocar o nome método Catarina para Flashcards (tela: Método Catarina)' }];
  assert.deepEqual(ideiasParaMarcar(pend), [{ id: 'IDEIA-abcdefgh', campos: { status: 'Feita' } }]);
});
