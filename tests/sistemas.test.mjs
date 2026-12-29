// Sistemas: cada estrutura do corpo encontra os assuntos certos, em um grupo
// só, com o porquê; curiosidade e clínica saem das anotações.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { indexar } from '../js/regras/conexoes.js';
import { normalizar } from '../js/dados/normalizar.js';
import { SISTEMAS, CORPO_TODO, GRUPOS, sistemaPorId, estruturaPorId, conteudoDaEstrutura, duvidasDe } from '../js/regras/sistemas.js';
import { ORGAOS } from '../js/ui/corpo3d.js';
import { malhaDaPeca } from '../js/ui/corpo3dPecas.js';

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

test('sem o catálogo os títulos ainda funcionam; endereço desconhecido mostra o corpo todo', () => {
  assert.equal(grupoDe(de('coracao', m, null), 'Coração'), 'base');
  assert.equal(sistemaPorId('nao-existe'), CORPO_TODO);
  assert.equal(sistemaPorId(undefined), CORPO_TODO);
});

test('todo órgão da lista tem desenho e cor no 3D, e vice-versa', () => {
  const ids = new Set(SISTEMAS.flatMap((s) => s.estruturas.map((e) => e.id)));
  assert.deepEqual([...ids].sort(), Object.keys(ORGAOS).sort());
  for (const id of ids) {
    const { dados, ind } = malhaDaPeca(id);
    assert.ok(ind.length > 300 && dados.every(Number.isFinite), id);
  }
  assert.ok(CORPO_TODO.estruturas.every((e) => e && SISTEMAS.some((s) => s.id === e.sistema)));
});

test('beta-oxidação aparece no fígado e no músculo, cada um com o seu porquê', () => {
  const beta = (sistema, id) => conteudoDaEstrutura(idx, m, estruturaPorId(sistemaPorId(sistema), id)).assuntos.find((a) => /oxidação de ácidos graxos/.test(a.assunto));
  assert.match(beta('digestorio', 'figado').porque, /corpos cetônicos/);
  assert.match(beta('muscular', 'musculosPernas').porque, /músculo/);
});

test('dúvidas por órgão e por sistema: abertas, fechadas e sem repetir', () => {
  const ids = (l) => l.map((d) => d.id).sort();
  const cor = duvidasDe(idx, m, [estruturaPorId(cardio, 'coracao')]);
  assert.deepEqual(ids(cor.abertas), ['D-ex6', 'D-ex7']);
  assert.deepEqual(ids(cor.fechadas), ['D-ex5']);
  assert.equal(de('coracao').totais.duvidas, cor.abertas.length);
  const sistema = duvidasDe(idx, m, cardio.estruturas);
  assert.equal(new Set(ids(sistema.abertas)).size, sistema.abertas.length);
  assert.deepEqual(ids(duvidasDe(idx, m, sistemaPorId('urinario').estruturas).fechadas), ['D-ex1'], 'cita a bexiga');
});
