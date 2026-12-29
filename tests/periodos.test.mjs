// 2º período: estrutura criada uma vez na planilha e ligações 2M ↔ 1M.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { criarPeriodos, linhasDoPeriodo } from '../js/dados/periodos.js';
import { SheetsAdapter, montarSemente } from '../js/dados/adaptadores/sheetsAdapter.js';
import { normalizar } from '../js/dados/normalizar.js';
import { indexar, juntarCatalogos, conexoes } from '../js/regras/conexoes.js';
import { assuntosDaCadeira } from '../js/regras/dominio.js';
import { nomeCadeira } from '../js/dados/consultas.js';
import { PlanilhaFalsa } from './planilhaFalsa.mjs';

const ler = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url)));
const [um, dois, exemplo] = ['data/curriculo/morfo1-2026-2.json', 'data/curriculo/morfo2-2m.json', 'data/simulacao.json'].map(ler);
const opcoes = { hoje: '2026-12-29', ler: async (url) => ler(url) };
const nova = async () => {
  const falsa = new PlanilhaFalsa();
  const ad = new SheetsAdapter({ planilhaId: 'ID', obterToken: () => 'token-teste', fetch: falsa.fetch });
  await ad.garantirEstrutura(async () => montarSemente(exemplo));
  return ad;
};
const total = (abas) => ['Modulos', 'Cadeiras', 'Assuntos', 'Config', 'Aulas', 'Avaliacoes'].map((a) => abas[a].length);

test('o 2M entra uma vez só, sem aulas nem provas com as datas da turma passada', async () => {
  const ad = await nova();
  const antes = total(await ad.lerAbas());
  const abas = await ad.lerAbas();
  await criarPeriodos(abas, ad, opcoes);
  const gravado = await ad.lerAbas();
  assert.deepEqual(total(gravado).map((x, i) => x - antes[i]), [4, 6, dois.estrutura.assuntos.length, 1, 0, 0]);
  assert.deepEqual(total(abas), total(gravado), 'a tela já mostra sem recarregar');
  const m = normalizar(gravado, { hojeReal: '2026-12-29' });
  assert.equal(nomeCadeira(m, 'anatomia-2m'), 'Anatomia 2M');
  assert.equal(nomeCadeira(m, 'anatomia'), 'Anatomia 1M');
  assert.equal(assuntosDaCadeira(m, 'anatomia-2m')[0], 'Sistema Nervoso (generalidades) e Medula Espinhal');
  // Ela apaga um assunto: na próxima entrada ele não volta
  gravado.Assuntos.pop();
  await criarPeriodos(gravado, { adicionarLinhas: () => assert.fail('não deveria gravar de novo') }, opcoes);
});

test('gravação interrompida continua de onde parou, sem duplicar', async () => {
  const ad = await nova();
  const falha = { adicionarLinhas: async (aba, l) => { if (aba === 'Assuntos') throw new Error('sem internet'); return ad.adicionarLinhas(aba, l); } };
  await criarPeriodos(await ad.lerAbas(), falha, opcoes);
  await criarPeriodos(await ad.lerAbas(), ad, opcoes);
  const abas = await ad.lerAbas();
  for (const aba of ['Modulos', 'Cadeiras', 'Assuntos']) assert.equal(new Set(abas[aba].map((x) => x.id)).size, abas[aba].length, aba);
  assert.equal(abas.Assuntos.length, dois.estrutura.assuntos.length);
});

test('o que ela já criou à mão com o mesmo nome é aproveitado', () => {
  const n = linhasDoPeriodo(dois.estrutura, { Config: [], Modulos: [{ id: 'meu', periodo: '2M', nome: 'Morfofuncional 2' }], Cadeiras: [{ id: 'anat', modulo_id: 'meu', nome: 'anatomia' }], Assuntos: [{ id: 'x', cadeira_id: 'anat', assunto: 'telencefalo' }] });
  assert.equal(n.Modulos.length, 3);
  assert.equal(n.Cadeiras.length, 5);
  assert.ok(n.Cadeiras.every((c) => c.modulo_id === 'meu'));
  assert.ok(n.Assuntos.some((a) => a.cadeira_id === 'anat') && !n.Assuntos.some((a) => a.cadeira_id === 'anat' && a.assunto === 'Telencéfalo'));
});

test('catálogos juntos: IDs únicos e nenhuma ligação solta', () => {
  const cat = juntarCatalogos([um, dois]);
  const ids = [...cat.conceitos, ...cat.objetivos].map((x) => x.id);
  assert.equal(new Set(ids).size, ids.length);
  assert.ok(cat.relacoes.every((r) => ids.includes(r.de) && ids.includes(r.para)));
  assert.ok(cat.objetivos.every((o) => o.conceitos.every((c) => ids.includes(c))));
  assert.ok(Object.values(cat.cronograma).flat().every((o) => ids.includes(o)));
  const aulas1M = new Set(exemplo.Aulas.map((a) => a.assunto));
  assert.ok(Object.entries(dois.cronograma).filter(([, o]) => o[0].startsWith('o.1m.')).every(([t]) => aulas1M.has(t)), 'os títulos do 1M existem no cronograma dela');
});

test('todo assunto do 2M com tema definido leva a pelo menos uma aula do 1M, e o 1M leva ao 2M', async () => {
  const ad = await nova();
  const abas = await ad.lerAbas();
  await criarPeriodos(abas, ad, opcoes);
  const m = normalizar(abas, { hojeReal: '2026-12-29' });
  const idx = indexar(juntarCatalogos([um, dois]));
  const doPeriodo = (cad, a, p) => conexoes(idx, { texto: a, cadeiraId: cad, assunto: a }, m, { limite: 6 }).itens
    .filter((i) => i.previsto.some((x) => nomeCadeira(m, x.cadeiraId).endsWith(p)));
  const sem = dois.estrutura.assuntos.filter((a) => !doPeriodo(a.cadeira_id, a.assunto, '1M').length).map((a) => a.assunto);
  assert.deepEqual(sem, ['Aula prática - Caso Clínico', 'Caso Clínico', 'ABP I', 'ABP II'], 'só os que o cronograma não diz o tema');
  assert.ok(doPeriodo('bioquimica', 'Metabolismo do cálcio e fosfato', '2M').some((i) => i.alvo === 'c.paratireoide'));
  assert.ok(doPeriodo('anatomia', 'Neurocrânio', '2M').length);
});
