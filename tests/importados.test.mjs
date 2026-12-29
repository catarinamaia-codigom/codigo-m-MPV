// Cópias marcadas com [DRIVE Pedro] no Drive da Catarina viram materiais, uma vez só.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { importarMarcados, lerNome } from '../js/dados/importados.js';
import { criarPeriodos } from '../js/dados/periodos.js';
import { SheetsAdapter, montarSemente } from '../js/dados/adaptadores/sheetsAdapter.js';
import { normalizar } from '../js/dados/normalizar.js';
import { PlanilhaFalsa } from './planilhaFalsa.mjs';

const ler = (f) => JSON.parse(fs.readFileSync(new URL(`../${f}`, import.meta.url)));
const longo = (id) => `${id}${'x'.repeat(31)}`; // ids do Drive têm 33 caracteres
const arq = (curto, tipo, cadeira, assunto, titulo, seg = '10', id = longo(curto)) => ({
  id, name: `[2M] [${tipo}] [${cadeira}] [${assunto}] [29-12-2026] [DRIVE Pedro] [${titulo}].pdf`,
  webViewLink: `https://drive.google.com/file/d/${id}/view`, createdTime: `2026-12-29T14:09:${seg}.000Z`,
});
const nova = async () => {
  const falsa = new PlanilhaFalsa();
  const ad = new SheetsAdapter({ planilhaId: 'ID', obterToken: () => 'token-teste', fetch: falsa.fetch });
  await ad.garantirEstrutura(async () => montarSemente(ler('data/simulacao.json')));
  await criarPeriodos(await ad.lerAbas(), ad, { hoje: '2026-12-29', ler: async (u) => ler(u) });
  return ad;
};
const importados = (abas) => abas.Materiais.filter((x) => String(x.titulo).startsWith('[DRIVE Pedro]'));

test('cada cópia entra no assunto do 2M (não no do 1M), com a marca no título', async () => {
  const ad = await nova();
  const arquivos = [
    arq('a1', 'Resumo', 'Anatomia', 'Telencefalo', 'Telencefalo (1)'),
    arq('a2', 'Questoes', 'Bioquimica', 'Bioquimica do Sangue', 'Questoes'),
    arq('a3', 'Livro', 'Fisiologia', 'Bases da homeostase Fisiologia da excitabilidade e sinapses', 'Potencial de acao'),
    { id: 'x', name: 'Aula [DRIVE Pedro].pdf', createdTime: '2026-12-29T15:00:00.000Z' },
  ];
  const abas = await ad.lerAbas();
  await importarMarcados(abas, ad, { procurar: async () => arquivos });
  const gravado = await ad.lerAbas();
  assert.equal(importados(gravado).length, 3);
  assert.equal(importados(abas).length, 3, 'a tela já mostra sem recarregar');
  const m = normalizar(gravado, { hojeReal: '2026-12-29' });
  const [a, b, c] = ['a1', 'a2', 'a3'].map((id) => m.materiais.find((x) => x.driveId === longo(id)));
  assert.ok(importados(gravado).every((x) => x.compartilhar === 'nao' && !x.drive_id), 'só ela vê, mesmo com o script antigo do portal');
  assert.deepEqual([a.cadeiraId, a.assunto, a.titulo, a.tipo, a.origem, a.copiado, a.privado], ['anatomia-2m', 'Telencéfalo', '[DRIVE Pedro] Telencefalo (1)', 'Resumo', 'Turma', true, true]);
  assert.deepEqual([b.cadeiraId, b.assunto, b.tipo], ['bioquimica-2m', 'Bioquímica do Sangue', 'Questões']);
  assert.deepEqual([c.cadeiraId, c.assunto], ['fisiologia-2m', 'Bases da homeostase / Fisiologia da excitabilidade e sinapses']);
});

test('não duplica, não traz de volta o que ela apagou e aceita cópias novas', async () => {
  const ad = await nova();
  const buscas = [];
  let arquivos = [arq('a1', 'Resumo', 'Anatomia', 'Telencefalo', 'Um', '10'), arq('a2', 'Resumo', 'Anatomia', 'Telencefalo', 'Dois', '20')];
  const procurar = async (q) => { buscas.push(q); const d = q.match(/createdTime > '(.+?)'/)?.[1] ?? ''; return arquivos.filter((a) => a.createdTime > d); };
  // A gravação da marca falha: a próxima entrada não duplica
  const falha = { adicionarLinhas: async (aba, l) => { if (aba === 'Config') throw new Error('sem internet'); return ad.adicionarLinhas(aba, l); } };
  await importarMarcados(await ad.lerAbas(), falha, { procurar });
  await importarMarcados(await ad.lerAbas(), ad, { procurar });
  assert.equal(importados(await ad.lerAbas()).length, 2);
  const abas = await ad.lerAbas();
  abas.Materiais = abas.Materiais.filter((x) => x.id !== `M-${longo('a1')}`);
  await importarMarcados(abas, { adicionarLinhas: () => assert.fail('não deveria gravar') }, { procurar });
  arquivos = [...arquivos, arq('a3', 'Slide', 'Histologia', 'Sistema Nervoso', 'Tres', '30')];
  await importarMarcados(await ad.lerAbas(), ad, { procurar });
  const fim = await ad.lerAbas();
  assert.equal(importados(fim).length, 3);
  assert.deepEqual(fim.Config.filter((l) => l.grupo === 'importacao').map((l) => l.valor), ['2026-12-29T14:09:30.000Z']);
  assert.ok(buscas.every((q) => q.includes("'me' in owners")));
});

test('o nome do arquivo é lido com parênteses, vírgulas e pontos', () => {
  assert.equal(lerNome(arq('a', 'Resumo', 'Anatomia', 'X', 'Y (1)').name, 'Outra'), null);
  assert.equal(lerNome(arq('a', 'Resumo', 'Anatomia', 'Sistema Nervoso (generalidades) e Medula Espinhal', 'Medula, 1 - M. 124').name, 'DRIVE Pedro').titulo, 'Medula, 1 - M. 124');
});
