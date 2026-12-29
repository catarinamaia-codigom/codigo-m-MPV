// Dúvida aberta no próprio lugar: mostra a resposta, edita ali e leva ao
// assunto e à cadeira só quando eles existem.
import { test } from 'node:test';
import assert from 'node:assert/strict';

// os componentes registram atalhos no documento ao carregar
globalThis.document ??= { addEventListener() {} };
const { corpoNoLugar } = await import('../js/ui/duvidaNoLugar.js');

const m = { cadeiras: [{ id: 'fisiologia', nome: 'Fisiologia' }], modulos: [], duvidas: [] };
const d = { id: 'D1', cadeiraId: 'fisiologia', assunto: 'Ciclo cardíaco', pergunta: 'P?', resposta: 'Porque sim', tentativa: '', fonte: '', link: '', imagem: '', sanada: true };

test('mostra a resposta com editar, assunto e cadeira', () => {
  const h = corpoNoLugar(m, d);
  assert.match(h, /Porque sim/);
  assert.match(h, /data-dl-editar/);
  assert.match(h, /Reabrir/);
  assert.match(h, /href="#\/cadeiras\/fisiologia\/Ciclo%20card%C3%ADaco"/);
  assert.match(h, /href="#\/cadeiras\/fisiologia" /);
});

test('sem assunto ou cadeira não cria botão quebrado; link estranho não vira link', () => {
  assert.doesNotMatch(corpoNoLugar(m, { ...d, assunto: '' }), /Abrir assunto/);
  const geral = corpoNoLugar(m, { ...d, cadeiraId: '', resposta: '', link: 'javascript:alert(1)' });
  assert.doesNotMatch(geral, /Abrir cadeira|javascript:/);
  assert.match(geral, /Responder/);
});
