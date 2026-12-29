// Sistemas: cada estrutura do corpo encontra os assuntos certos, em um grupo
// só, com o porquê; curiosidade e clínica saem das anotações.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { indexar } from '../js/regras/conexoes.js';
import { normalizar } from '../js/dados/normalizar.js';
import { SISTEMAS, GRUPOS, sistemaPorId, estruturaPorId, conteudoDaEstrutura } from '../js/regras/sistemas.js';

const ler = (p) => JSON.parse(fs.readFileSync(new URL(p, import.meta.url)));
const idx = indexar(ler('../data/curriculo/morfo1-2026-2.json'));
const m = normalizar(ler('../data/simulacao.json'), { hojeReal: '2026-12-29' });
const cardio = sistemaPorId('cardiovascular');
const de = (id, modelo = m, i = idx) => conteudoDaEstrutura(i, modelo, estruturaPorId(cardio, id));
const grupoDe = (c, assunto) => c.assuntos.find((a) => a.assunto === assunto)?.grupo;

test('coração: base, clínica e conexões de outras cadeiras com o motivo', () => {
  const c = de('coracao');
  assert.equal(grupoDe(c, 'Coração'), 'base');
  assert.equal(grupoDe(c, 'Regulação da PA'), 'base', 'vem pelo conceito do catálogo, não pelo título');
  assert.equal(grupoDe(c, 'Eletrocardiograma'), 'clinica');
  const beta = c.assuntos.find((a) => /oxidação de ácidos graxos/.test(a.assunto));
  assert.equal(beta.grupo, 'conexoes');
  assert.match(beta.porque, /combustível/);
  assert.equal(grupoDe(c, 'Viscerocrânio'), undefined);
  assert.ok(!c.assuntos.some((a) => /chamada/i.test(a.assunto)));
});

test('cada assunto aparece uma vez e em um grupo conhecido', () => {
  for (const e of cardio.estruturas) {
    const chaves = de(e.id).assuntos.map((a) => `${a.cadeiraId}|${a.assunto}`);
    assert.equal(new Set(chaves).size, chaves.length, e.id);
    assert.ok(de(e.id).assuntos.every((a) => GRUPOS.some((g) => g.id === a.grupo)));
  }
});

test('curiosidade sai do motivo da dúvida; dúvida de aluna convidada não entra', () => {
  const c = de('coracao');
  assert.deepEqual(c.soltos.curiosidade.map((i) => i.id), ['D-ex7']);
  const comAluna = { ...m, duvidas: m.duvidas.map((d) => ({ ...d, de: 'CA' })) };
  assert.equal(de('coracao', comAluna).totais.duvidas, 0);
});

test('assunto sem relação no título entra quando a anotação cita a estrutura', () => {
  const duvida = { id: 'D1', criada: '2026-12-01', cadeiraId: 'genetica', assunto: 'Expressão gênica', pergunta: 'Que gene muda no miocárdio?', resposta: '', motivo: '', assuntosExtra: [], sanada: false };
  const a = de('coracao', { ...m, duvidas: [duvida] }).assuntos.find((x) => x.assunto === 'Expressão gênica');
  assert.equal(a.grupo, 'conexoes');
  assert.match(a.porque, /cita “miocárdio”/);
});

test('sem o catálogo os títulos ainda funcionam; sistemas futuros não abrem', () => {
  assert.equal(grupoDe(de('coracao', m, null), 'Coração'), 'base');
  assert.equal(sistemaPorId('nervoso').id, 'cardiovascular');
  assert.ok(SISTEMAS.some((s) => s.breve));
});
