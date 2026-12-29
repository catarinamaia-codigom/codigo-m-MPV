// Conexões com o acervo (catálogo do Morfofuncional I 2026.2): saídas
// diferentes para dúvidas da mesma aula, pontes, lâmina genérica x material
// pertinente, previsto x evidência pessoal, ambiguidade e rejeição.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import { indexar, juntarCatalogos, conexoes, ondeEstudei, materiaisDoAlvo, objetivosDoAssunto, conceitosDoAssunto } from '../js/regras/conexoes.js';

const cat = JSON.parse(fs.readFileSync(new URL('../data/curriculo/morfo1-2026-2.json', import.meta.url)));
const cat2 = JSON.parse(fs.readFileSync(new URL('../data/curriculo/morfo2-2m.json', import.meta.url)));
const idx = indexar(juntarCatalogos([cat, cat2])); // como o site carrega: 1M e 2M juntos

const mat = (id, cadeiraId, assunto, titulo, extra = {}) => ({ id, cadeiraId, assunto, titulo, tipo: 'Resumo', criado: '2026-11-01', obs: '', conceitos: [], assuntosExtra: [], ...extra });
const modelo = (extra = {}) => ({
  materiais: [
    mat('M-anat', 'anatomia', 'Coração', 'Resumo — câmaras e valvas', { localizacao: 'caderno 2, p. 10' }),
    mat('M-histo-cv', 'histologia', 'Sistema Cardiovascular', 'Lâminas de vasos (pessoal)', { tipo: 'Foto / lâmina' }),
    mat('M-histo-geral', 'histologia', 'Microscopia', 'Lâminas — coleção geral', { tipo: 'Foto / lâmina' }),
    mat('M-cito-org3', 'citologia', 'Organelas III', 'Resumo Organelas III', { localizacao: 'p. 4' }),
  ],
  duvidas: [], producoes: [], questoes: [], estudos: [],
  todasAulas: [
    { id: 'A-pa', data: '2026-11-30', cadeiraId: 'fisiologia', assunto: 'Regulação da PA', tipo: 'Teórica' },
    { id: 'A-cor', data: '2026-10-14', cadeiraId: 'anatomia', assunto: 'Coração', tipo: 'Teórica' },
    { id: 'A-cv', data: '2026-11-20', cadeiraId: 'histologia', assunto: 'Sistema Cardiovascular', tipo: 'Teórica' },
    { id: 'A-org', data: '2026-08-20', cadeiraId: 'citologia', assunto: 'Organelas III', tipo: 'Teórica' },
    { id: 'A-fos', data: '2026-10-27', cadeiraId: 'bioquimica', assunto: 'Cadeia respiratória e fosforilação oxidativa', tipo: 'Teórica' },
    { id: 'A-ep', data: '2026-09-01', cadeiraId: 'histologia', assunto: 'Epitélio de Revestimento', tipo: 'Teórica' },
  ],
  ...extra,
});

test('catálogo: IDs estáveis, cronograma mapeado e relações com motivo, origem, página e estado', () => {
  assert.deepEqual(objetivosDoAssunto(idx, 'regulacao da pa'), ['o.fisio.pa']);
  assert.ok(cat.relacoes.every((r) => r.motivo && ['programa', 'ponte'].includes(r.origem) && r.paginas.length && r.estado));
  assert.ok(conceitosDoAssunto(idx, 'Regulação da PA').includes('c.parede-vascular'));
});

test('Regulação da PA: dúvida de bombeamento e dúvida de endotélio levam a fontes diferentes', () => {
  const m = modelo();
  const bomba = conexoes(idx, { texto: 'Como o mecanismo de Frank-Starling aumenta o bombeamento?', cadeiraId: 'fisiologia', assunto: 'Regulação da PA' }, m);
  const endo = conexoes(idx, { texto: 'Qual o papel do endotélio no controle da PA?', cadeiraId: 'fisiologia', assunto: 'Regulação da PA' }, m);
  assert.equal(bomba.ambiguo, false);
  assert.equal(endo.ambiguo, false);
  const alvosB = bomba.itens.map((i) => i.alvo);
  const alvosE = endo.itens.map((i) => i.alvo);
  assert.ok(alvosB.includes('c.anatomia-coracao'), JSON.stringify(alvosB));
  assert.ok(alvosE.includes('o.histo.cardiovascular'), JSON.stringify(alvosE));
  assert.ok(!alvosB.includes('o.histo.cardiovascular'));
  assert.ok(!alvosE.includes('c.anatomia-coracao'));
  const anat = bomba.itens.find((i) => i.alvo === 'c.anatomia-coracao');
  assert.equal(anat.materiais[0].material.id, 'M-anat', 'abre o material pessoal de Anatomia sobre câmaras e valvas');
  assert.match(anat.texto, /bombeamento.*câmaras e as valvas.*ponte pedagógica, p\. 8, 30.*Resumo — câmaras e valvas \(caderno 2, p\. 10\)/s);
  const cv = endo.itens.find((i) => i.alvo === 'o.histo.cardiovascular');
  assert.equal(cv.materiais[0].material.id, 'M-histo-cv');
});

test('Organelas III ↔ fosforilação oxidativa, mesmo com títulos diferentes', () => {
  const r = conexoes(idx, { texto: 'Onde fica a ATP sintase na fosforilação oxidativa?', cadeiraId: 'bioquimica', assunto: 'Cadeia respiratória e fosforilação oxidativa' }, modelo());
  const org = r.itens.find((i) => i.alvo === 'c.mitocondria');
  assert.ok(org, JSON.stringify(r.itens.map((i) => i.alvo)));
  assert.equal(org.materiais[0].material.id, 'M-cito-org3');
  assert.match(org.texto, /Organelas III/);
  // e no sentido inverso (dúvida de Organelas III sobre mitocôndria)
  const volta = conexoes(idx, { texto: 'Para que servem as cristas da mitocôndria?', cadeiraId: 'citologia', assunto: 'Organelas III' }, modelo());
  assert.ok(volta.itens.some((i) => i.alvo === 'c.fosforilacao-oxidativa'));
});

test('lâmina genérica não supera um material diretamente pertinente', () => {
  const mats = materiaisDoAlvo(idx, 'o.histo.cardiovascular', modelo().materiais);
  assert.equal(mats[0].material.id, 'M-histo-cv');
  const generica = mats.find((x) => x.material.id === 'M-histo-geral');
  assert.ok(generica.pontos < mats[0].pontos);
  assert.match(generica.porque, /genérico/);
});

test('indicação curricular sem estudo pessoal aparece como prevista', () => {
  const m = modelo({ materiais: [] });
  const r = conexoes(idx, { texto: 'O endotélio libera óxido nítrico?', cadeiraId: 'fisiologia', assunto: 'Regulação da PA' }, m);
  const ep = r.itens.find((i) => i.alvo === 'o.histo.epitelio');
  assert.equal(ep.evidencia, false);
  assert.equal(ep.previsto[0].assunto, 'Epitélio de Revestimento');
  assert.match(ep.texto, /prevista pelo currículo/);
  // Com uma dúvida dela no epitélio de revestimento, passa a ter evidência pessoal
  m.duvidas = [{ id: 'D1', cadeiraId: 'histologia', assunto: 'Epitélio de Revestimento', pergunta: 'x', criada: '2026-09-02' }];
  const r2 = conexoes(idx, { texto: 'O endotélio libera óxido nítrico?', cadeiraId: 'fisiologia', assunto: 'Regulação da PA' }, m);
  assert.equal(r2.itens.find((i) => i.alvo === 'o.histo.epitelio').evidencia, true);
});

test('ambiguidade pede confirmação; rejeição é respeitada; confirmado vence', () => {
  const m = modelo();
  const vaga = conexoes(idx, { texto: 'Não entendi essa aula', cadeiraId: 'fisiologia', assunto: 'Regulação da PA' }, m);
  assert.equal(vaga.ambiguo, true);
  assert.ok(vaga.opcoes.length >= 2);
  const confirmada = conexoes(idx, { texto: 'Não entendi essa aula', cadeiraId: 'fisiologia', assunto: 'Regulação da PA', confirmados: ['c.parede-vascular'] }, m);
  assert.equal(confirmada.ambiguo, false);
  assert.equal(confirmada.itens[0].de, 'c.parede-vascular');
  const rejeitada = conexoes(idx, { texto: 'Qual o papel do endotélio no controle da PA?', cadeiraId: 'fisiologia', assunto: 'Regulação da PA', rejeitados: ['o.histo.epitelio'] }, m);
  assert.ok(!rejeitada.itens.some((i) => i.alvo === 'o.histo.epitelio'));
});

test('pontes da tabela: ECG, contração, ossificação, cartilagem e caso de diabetes', () => {
  const m = modelo();
  const alvos = (texto, cadeiraId, assunto) => conexoes(idx, { texto, cadeiraId, assunto }, m, { limite: 5 }).itens.map((i) => i.alvo);
  assert.ok(alvos('Como as ondas do ECG se relacionam com o potencial de ação?', 'fisiologia', 'Eletrocardiograma').some((a) => ['c.potencial-acao', 'o.biof.eletrodiagnostico', 'o.histo.cardiovascular'].includes(a)));
  assert.ok(alvos('Como o sarcômero encurta na contração?', 'histologia', 'Tecido muscular').some((a) => ['o.bioq.motores', 'o.bioq.tecido-muscular'].includes(a)));
  assert.ok(alvos('O osteoclasto reabsorve a matriz na ossificação?', 'histologia', 'Tecido ósseo').includes('c.calcio-fosfato'));
  assert.ok(alvos('O que forma a matriz da cartilagem hialina?', 'histologia', 'Tecido cartilaginoso').includes('c.matriz-extracelular'));
  const diabetes = alvos('Como interpretar a glicemia de jejum no caso?', 'bioquimica', 'Discussão caso clínico diabetes');
  assert.ok(diabetes.includes('o.bioq.dosagem-glicose'), JSON.stringify(diabetes));
});

test('onde estudei isso: previsto separado da evidência pessoal, do mais novo para o mais antigo', () => {
  const m = modelo({
    duvidas: [{ id: 'D1', cadeiraId: 'histologia', assunto: 'Sistema Cardiovascular', pergunta: 'Camadas da artéria?', criada: '2026-11-21' }],
    estudos: [{ id: 'E1', feito: true, cadeiraId: 'fisiologia', assunto: 'Regulação da PA', atividade: 'Resumo', data: '2026-11-30' }],
  });
  const o = ondeEstudei(idx, 'c.parede-vascular', m);
  assert.equal(o.conceito.nome, 'Parede vascular e endotélio');
  assert.ok(o.previstas.some((p) => p.tipo === 'aula' && p.titulo === 'Regulação da PA'));
  assert.ok(o.previstas.some((p) => p.tipo === 'objetivo' && p.pagina === '19'));
  assert.deepEqual(o.pessoais.map((p) => p.tipo), ['estudo', 'duvida', 'material']);
  assert.ok(o.pessoais.every((p) => p.rota.startsWith('#/')));
});
