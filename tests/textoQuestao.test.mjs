import { test } from 'node:test';
import assert from 'node:assert/strict';
import { separarQuestao } from '../js/regras/textoQuestao.js';

test('separa enunciado e alternativas uma por linha', () => {
  const r = separarQuestao('Qual a enzima limitante da glicólise?\nA) Hexocinase\nB) PFK-1\nC) Piruvato cinase\nD) Aldolase');
  assert.equal(r.enunciado, 'Qual a enzima limitante da glicólise?');
  assert.deepEqual(r.alternativas, ['A) Hexocinase', 'B) PFK-1', 'C) Piruvato cinase', 'D) Aldolase']);
});

test('alternativas na mesma linha e com parênteses', () => {
  const r = separarQuestao('Marque a correta: (a) LDL alta (b) HDL baixa (c) ambas');
  assert.equal(r.enunciado, 'Marque a correta:');
  assert.deepEqual(r.alternativas, ['A) LDL alta', 'B) HDL baixa', 'C) ambas']);
});

test('sem alternativas: tudo é enunciado', () => {
  const r = separarQuestao('Explique a regulação da PA a curto prazo.');
  assert.deepEqual(r.alternativas, []);
  assert.equal(r.enunciado, 'Explique a regulação da PA a curto prazo.');
});
