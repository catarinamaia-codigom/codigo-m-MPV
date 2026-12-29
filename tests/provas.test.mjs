// Provas antigas: entram uma vez na aba Capturas e aparecem ao lado dos assuntos.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { importarProvas } from '../js/dados/provas.js';
import { normalizar, lerAlternativas } from '../js/dados/normalizar.js';
import { SheetsAdapter, montarSemente } from '../js/dados/adaptadores/sheetsAdapter.js';
import { provasDoAssunto, provasDaCadeira } from '../js/regras/provas.js';
import { mudancasRenomear } from '../js/regras/renomear.js';
import { PlanilhaFalsa } from './planilhaFalsa.mjs';

// Questões inventadas: o texto das provas de verdade não entra neste repositório
const q = (n, assuntos) => ({ id: `T-${n}`, prova: 'Prova teste', numero: String(n), assuntos, enunciado: `Enunciado ${n}`, imagem: '', alternativas: ['A) um; dois, três', 'B) quatro'], gabarito: 'A', comentario: '', obs: '' });
const olho = { id: 'AS-olho', cadeira_id: 'histo', assunto: 'Olho' };
const orelha = { id: 'AS-orelha', cadeira_id: 'histo', assunto: 'Orelha' };
const arquivos = { f1: { formato: 'codigo-m-prova', prova: 'Prova teste', questoes: [q(1, [olho, orelha]), q(2, [orelha])] }, f2: { formato: 'outro' } };
const fonte = { hoje: '2026-12-29', listar: async () => [{ id: 'f1', name: 'a.json' }, { id: 'f2', name: 'b.json' }, { id: 'f3', name: 'img.png' }], ler: async (id) => arquivos[id] };

const nova = async () => {
  const ad = new SheetsAdapter({ planilhaId: 'ID', obterToken: () => 'token-teste', fetch: new PlanilhaFalsa().fetch });
  await ad.garantirEstrutura(async () => montarSemente({ Modulos: [], Config: [] }));
  await ad.adicionarLinhas('Assuntos', [{ ...olho, assunto: 'Olho (renomeado)' }]);
  return ad;
};

test('importa uma vez, no nome atual do assunto, e a questão de dois assuntos aparece nos dois', async () => {
  const ad = await nova();
  assert.equal(await importarProvas(await ad.lerAbas(), ad, fonte), 2);
  assert.equal(await importarProvas(await ad.lerAbas(), ad, fonte), 0);
  const m = normalizar(await ad.lerAbas(), {});
  assert.equal(m.capturas.length, 2);
  assert.deepEqual(m.capturas.find((c) => c.id === 'T-1').alternativas, ['A) um; dois, três', 'B) quatro']);
  assert.equal(provasDoAssunto(m, 'histo', 'Olho (renomeado)').length, 1);
  assert.deepEqual(provasDoAssunto(m, 'histo', 'Orelha').map((c) => c.numero), ['1', '2']);
  const { grupos, total } = provasDaCadeira(m, 'histo');
  assert.deepEqual([grupos.map((g) => g.questoes.length), total], [[2, 1], 2]);
});

test('gravação interrompida continua sem duplicar', async () => {
  const ad = await nova();
  const falha = { adicionarLinhas: (aba, l) => (aba === 'Config' ? Promise.reject(new Error('sem internet')) : ad.adicionarLinhas(aba, l)) };
  await importarProvas(await ad.lerAbas(), falha, fonte);
  await importarProvas(await ad.lerAbas(), ad, fonte);
  assert.equal((await ad.lerAbas()).Capturas.length, 2);
});

test('renomear o assunto leva as questões de prova junto', async () => {
  const ad = await nova();
  await importarProvas(await ad.lerAbas(), ad, fonte);
  const r = mudancasRenomear(normalizar(await ad.lerAbas(), {}), { cadeiraId: 'histo', assunto: 'Orelha' }, { cadeiraId: 'histo', assunto: 'Ouvido' });
  assert.deepEqual(r.Capturas, [{ id: 'T-2', campos: { cadeira_id: 'histo', assunto: 'Ouvido' } }, { id: 'T-1', campos: { assuntos_extra: 'histo::Ouvido' } }]);
});

test('alternativas antigas (separadas por ponto e vírgula) continuam lidas', () => {
  assert.deepEqual(lerAlternativas('A) PTH, na paratireoide; B) Calcitonina'), ['A) PTH, na paratireoide', 'B) Calcitonina']);
  assert.deepEqual(lerAlternativas('sim; não'), ['sim', 'não']);
});
