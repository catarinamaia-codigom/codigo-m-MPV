// Envio que chegou ao Drive mas não virou registro: fica guardado para associar sem reenviar.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { lembrarEnvio, esquecerEnvio, enviosPendentes } from '../js/dados/envios.js';

const memoria = () => {
  const m = new Map();
  return { getItem: (k) => m.get(k) ?? null, setItem: (k, v) => m.set(k, v) };
};

test('lembra, não repete o mesmo arquivo e esquece quando a planilha confirma', () => {
  const a = memoria();
  lembrarEnvio({ driveId: 'D1', aba: 'Materiais', linha: { id: 'M-1', titulo: 'Slide' }, titulo: 'Slide' }, a);
  lembrarEnvio({ driveId: 'D1', aba: 'Materiais', linha: { id: 'M-1', titulo: 'Slide v2' }, titulo: 'Slide v2' }, a);
  lembrarEnvio({ driveId: 'D2', aba: 'Capturas', linha: { id: 'CP-1' }, titulo: 'Questão 12' }, a);
  assert.deepEqual(enviosPendentes(a).map((e) => [e.driveId, e.titulo]), [['D1', 'Slide v2'], ['D2', 'Questão 12']]);
  esquecerEnvio('D1', a);
  assert.deepEqual(enviosPendentes(a).map((e) => e.driveId), ['D2']);
  lembrarEnvio({ driveId: '', aba: 'Materiais', linha: {} }, a);
  assert.equal(enviosPendentes(a).length, 1, 'sem id do Drive não guarda');
  assert.deepEqual(enviosPendentes({ getItem() { throw new Error('bloqueado'); } }), []);
});
