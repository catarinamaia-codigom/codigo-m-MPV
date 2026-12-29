// Material compartilhado (regra) ou só da Catarina (compartilhar = nao).
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import vm from 'node:vm';
import { normalizar } from '../js/dados/normalizar.js';
import { ehPrivado, esconderPrivados, alunasDoArquivo } from '../js/regras/compartilhar.js';

const carol = { email: 'carol@exemplo.com', nome: 'Carol', sigla: 'CL' };
const Materiais = [
  { id: 'M1', titulo: 'Slide', drive_id: 'f1', link: 'https://a/1' },
  { id: 'M2', titulo: 'Goodnotes', link: 'https://share.goodnotes.com/s/x', compartilhar: 'nao' },
  { id: 'M3', titulo: '[CL] Resumo', drive_id: 'f3', autor: 'CL', compartilhar: 'nao' },
  { id: 'M4', titulo: 'PDF meu', drive_id: 'f4', compartilhar: 'Não' },
];
const Avaliacoes = [{ id: 'A1', titulo: 'P1', data: '2026-12-09', link: 'https://share.goodnotes.com/s/x' }, { id: 'A2', titulo: 'P2', data: '2026-12-10', link: 'https://b' }];
const modelo = () => normalizar({ Materiais, Avaliacoes, Convites: [{ email: carol.email, papel: 'aluna', sigla: 'CL', status: 'Ativa' }, { email: 'x@y', papel: 'aluna', sigla: 'X', status: 'Revogado' }] }, { hojeReal: '2026-12-29' });

/** O script do portal com um Drive de mentira. */
function script(viewers = {}) {
  const ctx = vm.createContext({
    Utilities: { formatDate: () => '2026-12-29' },
    DriveApp: { getFileById: (id) => ({
      getViewers: () => (viewers[id] ?? []).map((e) => ({ getEmail: () => e })),
      removeViewer: (e) => { viewers[id] = viewers[id].filter((y) => y !== e); },
      addViewer: (e) => { (viewers[id] ??= []).push(e); },
    }) },
  });
  vm.runInContext(fs.readFileSync(new URL('../ferramentas/caixa-de-envio.gs', import.meta.url), 'utf8'), ctx);
  return ctx;
}
function folha(linhas) {
  return { getSheetByName: () => ({ getLastRow: () => linhas.length, getRange: () => ({ setValues: (v) => v.forEach(([drive_id, em, status]) => linhas.push({ drive_id, em, status })) }) }) };
}

test('sem nada marcado, o material é compartilhado', () => {
  assert.equal(ehPrivado(''), false);
  assert.equal(ehPrivado(undefined), false);
  assert.equal(ehPrivado('nao'), true);
  assert.deepEqual(modelo().materiais.filter((x) => x.privado).map((x) => x.id).sort(), ['M2', 'M3', 'M4']);
});

test('site: a dona vê tudo; convidada não vê os privados nem o link deles na avaliação', () => {
  assert.equal(esconderPrivados(modelo(), { papel: 'dona' }).materiais.length, 4);
  const m = esconderPrivados(modelo(), { papel: 'aluna', sigla: 'CL' });
  assert.deepEqual(m.materiais.map((x) => x.id).sort(), ['M1', 'M3'], 'o que ela enviou continua dela');
  assert.deepEqual(m.avaliacoes.map((a) => a.link), ['', 'https://b']);
  assert.deepEqual(esconderPrivados(modelo(), { papel: 'leitura', sigla: 'C' }).materiais.map((x) => x.id), ['M1']);
});

test('acesso no Drive: só alunas ativas, menos quem enviou', () => {
  assert.deepEqual(alunasDoArquivo(modelo(), { autor: '' }).map((c) => c.email), [carol.email]);
  assert.equal(alunasDoArquivo(modelo(), { autor: 'CL' }).length, 0);
});

test('portal: o material privado nem sai do script, e a aluna não mexe nele', () => {
  const gs = script();
  const v = gs.montarVisaoAluna_({ Materiais, Avaliacoes }, {}, carol);
  assert.doesNotMatch(JSON.stringify(v), /goodnotes\.com|PDF meu/);
  assert.deepEqual([...v.Materiais.map((x) => x.id)], ['M1', 'M3']);
  assert.throws(() => gs.decidirMudancaCompartilhada_('Materiais', Materiais[1], { copiado: true }, carol), /Não encontrei/);
  assert.throws(() => gs.decidirMudancaCompartilhada_('Materiais', { id: 'M1' }, { compartilhar: 'nao' }, carol), /Só a Catarina/);
  assert.equal(gs.decidirAdicao_('Materiais', { titulo: 'x', compartilhar: 'nao' }, carol).linha.compartilhar, '');
});

test('portal: retira o acesso ao arquivo privado e devolve quando volta a ser compartilhado', () => {
  const viewers = { f1: [carol.email], f4: [carol.email] };
  const gs = script(viewers);
  const feitos = [{ drive_id: 'f1', status: 'ok' }, { drive_id: 'f4', status: 'ok' }];
  const privados = gs.arquivosPrivados_(Materiais, carol);
  assert.deepEqual([...privados], ['f4']);
  gs.retirarPrivados_(carol, privados, folha(feitos), feitos, 5000);
  assert.deepEqual(viewers, { f1: [carol.email], f4: [] });
  const linhas = feitos.length;
  gs.retirarPrivados_(carol, privados, folha(feitos), feitos, 5000);
  assert.equal(feitos.length, linhas, 'não repete');
  gs.compartilharPendentes_(carol, [{ drive_id: 'f1' }, { drive_id: 'f4' }], folha(feitos), feitos, 5000);
  assert.deepEqual(viewers, { f1: [carol.email], f4: [carol.email] });
});
