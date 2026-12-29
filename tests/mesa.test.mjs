import test from 'node:test';
import assert from 'node:assert/strict';
import { calcularMesa, limitarLargura } from '../js/regras/mesa.js';

const base = { janela: 1725, menu: 64, largura: 1085, comDuvidas: true };

test('dúvidas ao lado: o vídeo mantém o tamanho e a página cede o espaço', () => {
  const r = calcularMesa({ ...base, largura: 700 });
  assert.equal(r.layout, 'lado');
  assert.equal(r.largura - r.duvidas - 12, 700);
});

test('sem espaço para tudo, a página fica com o mínimo e o vídeo cede o resto', () => {
  const r = calcularMesa(base);
  assert.equal(1725 - 64 - 24 - r.largura, 300);
  assert.ok(r.largura - r.duvidas - 12 > 900);
});

test('janela pequena: embaixo; com a página escondida, volta a caber ao lado', () => {
  assert.equal(calcularMesa({ ...base, janela: 1000, largura: 500 }).layout, 'embaixo');
  const cheia = calcularMesa({ ...base, janela: 1000, largura: 500, cheia: true });
  assert.deepEqual([cheia.layout, cheia.largura], ['lado', 912]);
});

test('largura das dúvidas respeita os mínimos dos dois lados', () => {
  assert.equal(calcularMesa({ ...base, duvidas: 50 }).duvidas, 280);
  const r = calcularMesa({ ...base, duvidas: 5000 });
  assert.equal(r.largura - r.duvidas - 12, 320);
});

test('escolha "embaixo" e painel de dúvidas fechado', () => {
  assert.equal(calcularMesa({ ...base, preferencia: 'embaixo' }).layout, 'embaixo');
  assert.equal(calcularMesa({ ...base, comDuvidas: false }).layout, '');
  assert.equal(limitarLargura(5000, 1725), 1425);
});
