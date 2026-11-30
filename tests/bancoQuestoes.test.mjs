// Banco de questões (Mediciner): sugestão de temas e o que vai para a planilha.
// Dados inventados: o acervo da Mediciner não fica no repositório.
import { test } from 'node:test';
import assert from 'node:assert/strict';
import * as R from '../js/regras/bancoQuestoes.js';

const TAX = {
  especialidades: [['E1', 'Clínica Médica'], ['E2', 'Pediatria']],
  temas: [['T1', 'Endocrinologia', 0], ['T2', 'Cardiologia', 0], ['T3', 'Neonatologia', 1], ['T4', 'Nefrologia', 0]],
  focos: [['F1', 'Diabetes Mellitus', 0], ['F2', 'Insuficiência Cardíaca', 1], ['F3', 'Microcefalia e Infecções Congênitas', 2], ['F4', 'Distúrbios Hidroeletrolíticos', 3], ['F5', 'Urgências Pediátricas PECARN', 2]],
  subfocos: [['S1', 'Insulinoterapia: Basal-Bolus', 0], ['S2', 'Cetoacidose Diabética', 0], ['S3', 'Distúrbios do Cálcio e Fósforo', 3], ['S4', 'Calcificações Periventriculares', 2], ['S5', 'Tratamento e Manejo Geral', 0]],
};
// Muitos temas "de enchimento" para o cálculo de palavra rara x comum fazer sentido
for (let i = 0; i < 120; i++) TAX.subfocos.push([`X${i}`, `Tratamento e Manejo ${i}`, 1]);
const nos = R.achatarTaxonomia(TAX);

test('palavras: sem acento, sem palavras vazias; casamento de palavras', () => {
  assert.deepEqual(R.palavrasDe('Qual a função da Insulina no Coração?'), ['insulina', 'coracao']);
  assert.ok(R.casaPalavra('insulina', 'insulinoterapia'));
  assert.ok(R.casaPalavra('calcio', 'calcio'));
  assert.ok(R.casaPalavra('cardiaco', 'cardiaca'));
  assert.ok(!R.casaPalavra('microscopia', 'microcefalia'));
  assert.ok(!R.casaPalavra('calcio', 'calcificacoes'));
  assert.ok(!R.casaPalavra('peca', 'pecarn'));
});

test('temas sugeridos pelas dúvidas do assunto (com caminho do tema)', () => {
  const chaves = R.palavrasChave([{ texto: 'Discussão caso clínico diabetes', peso: 3 }, { texto: 'Como a insulina é degradada?' }]);
  const s = R.sugerirTemas(nos, chaves);
  assert.equal(s[0].nome, 'Diabetes Mellitus');
  assert.equal(s[0].filtro, 'foco_id');
  assert.deepEqual(s[0].caminho, ['Clínica Médica', 'Endocrinologia']);
  assert.ok(s.some((x) => x.nome === 'Insulinoterapia: Basal-Bolus' && x.filtro === 'subfoco_id'));
  assert.ok(R.assuntoTemTema(s, 'Discussão caso clínico diabetes'));
});

test('palavras do dia a dia viram termos clínicos; palavra comum a muitos temas não conta', () => {
  const coracao = R.sugerirTemas(nos, R.palavrasChave([{ texto: 'Coração' }]));
  assert.deepEqual(coracao.map((x) => x.nome), ['Insuficiência Cardíaca', 'Cardiologia'], 'foco antes do tema no empate');
  const calcio = R.sugerirTemas(nos, R.palavrasChave([{ texto: 'Metabolismo do cálcio e tratamento' }]));
  assert.deepEqual(calcio.map((x) => x.nome), ['Distúrbios do Cálcio e Fósforo'], 'nem calcificações nem "tratamento"');
  const micro = R.sugerirTemas(nos, R.palavrasChave([{ texto: 'Microscopia', peso: 3 }]));
  assert.equal(micro.length, 0);
  assert.equal(R.assuntoTemTema(micro, 'Microscopia'), false);
});

test('procurar tema pelo nome', () => {
  assert.deepEqual(R.procurarTemas(nos, 'diabet').map((n) => n.nome), ['Diabetes Mellitus', 'Cetoacidose Diabética']);
  assert.deepEqual(R.procurarTemas(nos, 'x'), []);
});

test('textos do assunto: assunto pesa mais, dúvida sanada pesa menos', () => {
  const m = {
    cadeiras: [{ id: 'bioq', nome: 'Bioquímica' }],
    duvidas: [
      { cadeiraId: 'bioq', assunto: 'Diabetes', pergunta: 'Insulina?', tentativa: '', resposta: '', sanada: false },
      { cadeiraId: 'bioq', assunto: 'diabetes', pergunta: 'Glucagon?', tentativa: '', resposta: '', sanada: true },
      { cadeiraId: 'bioq', assunto: 'Outro', pergunta: 'Não entra', tentativa: '', resposta: '', sanada: false },
    ],
  };
  const t = R.textosDoAssunto(m, 'bioq', 'Diabetes');
  assert.deepEqual(t.map((x) => x.peso), [3, 1, 0.5, 0.5]);
  assert.ok(!t.some((x) => /Não entra/.test(x.texto)));
});

const QUESTAO = {
  id: 'q-1', enunciado: 'Paciente com glicemia de 300 mg/dL. Qual a conduta?', dominio: 'R1', dominio_id: 'residencia',
  instituicao: 'Banca X', ano: 2025, prova: 'BANCA X - R1 - 2025', midias: [{ id: 1, url: 'https://exemplo/img.jpg' }],
  taxonomia: { focos: [{ id: 'F1', nome: 'Diabetes Mellitus' }], subfocos: [{ id: 'S2', nome: 'Cetoacidose Diabética' }] },
  alternativas: [{ id: 11, texto: 'Insulina regular' }, { id: 12, texto: 'Metformina' }, { id: 13, texto: 'Observar' }, { id: 14, texto: 'Glicose' }],
};
const ERROU = {
  esta_correta: false, alternativa_selecionada_id: 12, alternativa_correta_id: 11,
  comentario_ia: { resumo: 'Hiperglicemia grave.', comentario_geral: 'Explicação.', pontos_chave: ['Insulina na CAD'], pegadinhas: ['Metformina'], dica_memorizacao: 'CAD = insulina' },
  alternativas: [
    { id: 11, texto: 'Insulina regular', esta_correta: true, comentario_ia: 'Certa: corrige a CAD.' },
    { id: 12, texto: 'Metformina', esta_correta: false, comentario_ia: 'Errada: não trata a crise.' },
    { id: 13, texto: 'Observar', esta_correta: false, comentario_ia: null },
    { id: 14, texto: 'Glicose', esta_correta: false, comentario_ia: null },
  ],
};

test('juntar repetidas: a mesma questão de cadernos diferentes aparece uma vez', () => {
  const outra = { ...QUESTAO, id: 'q-2', prova: 'BANCA X - R3 - 2025' };
  const r = R.juntarRepetidas([QUESTAO, outra, { ...QUESTAO, id: 'q-3', enunciado: 'Outra pergunta' }]);
  assert.equal(r.length, 2);
  assert.deepEqual(r[0].tambemEm, ['BANCA X - R3 - 2025']);
});

test('questão resolvida vira linha da aba Questões (origem, letras, tempo)', () => {
  const l = R.linhaQuestao({ id: 'Q-1', hoje: '2026-11-30', cadeiraId: 'bioq', assunto: 'Diabetes', questao: QUESTAO, resolucao: ERROU, certeza: 'sei', tempoMs: 42400 });
  assert.equal(l.resultado, 'Errou');
  assert.equal(l.fonte, 'Mediciner · R1 · Banca X · 2025');
  assert.equal(l.marcada, 'B');
  assert.equal(l.gabarito, 'A');
  assert.equal(l.tempo_s, '42');
  assert.equal(l.confianca, '5');
  assert.equal(l.banco_id, 'q-1');
  assert.equal(R.resultadoDe(true, 'chute'), 'Chutou');
  assert.equal(R.resultadoDe(true, 'acho'), 'Acertou');
});

test('errou: vira dúvida (tentativa = o que marcou, resposta = gabarito) e cópia para rever', () => {
  const d = R.linhaDuvidaDoErro({ id: 'D-1', hoje: '2026-11-30', cadeiraId: 'bioq', assunto: 'Diabetes', questao: QUESTAO, resolucao: ERROU, questaoLinhaId: 'Q-1' });
  assert.match(d.pergunta, /^Errei a questão \(R1 · Banca X · 2025\): Hiperglicemia grave\./);
  assert.equal(d.tentativa, 'Marquei B) Metformina');
  assert.match(d.resposta, /^Gabarito: A\) Insulina regular\n\nCerta: corrige a CAD\./);
  assert.match(d.resposta, /Por que a que marquei está errada: Errada: não trata a crise\./);
  assert.equal(d.motivo, 'Errei questão');
  assert.equal(d.questao_id, 'Q-1');

  const copia = R.lerCopia(R.copiaParaRever({ questao: QUESTAO, resolucao: ERROU }));
  assert.equal(copia.alternativas[0].correta, true);
  assert.equal(copia.alternativas[1].comentario, 'Errada: não trata a crise.');
  assert.equal(copia.marcada, 12);
  assert.deepEqual(copia.midias, ['https://exemplo/img.jpg']);
  assert.deepEqual(copia.taxonomia.focos, [['F1', 'Diabetes Mellitus']]);
  assert.equal(R.lerCopia('quebrado'), null);

  const prompt = R.promptTutorQuestao(copia, { cadeira: 'Bioquímica', assunto: 'Diabetes' });
  assert.match(prompt, /Marquei B; o gabarito é A\./);
  assert.match(prompt, /A\) Insulina regular\nB\) Metformina/);
});

test('cópia muito grande cabe numa célula da planilha', () => {
  const enorme = { ...ERROU, alternativas: ERROU.alternativas.map((a) => ({ ...a, comentario_ia: 'x'.repeat(20000) })) };
  const texto = R.copiaParaRever({ questao: QUESTAO, resolucao: enorme });
  assert.ok(texto.length <= 45000, `${texto.length}`);
  assert.ok(R.lerCopia(texto));
});

test('uso da cota: só respostas gastam; avisa quando está acabando', () => {
  const c = (respostas, cota = 100) => ({ cotas: { cota_mensal_questoes: cota, limite_requisicoes_por_minuto: 30 }, consumo: { requisicoes_hoje: 13, requisicoes_no_mes: 40, respostas_no_mes: respostas, saldo_questoes_mes: cota - respostas } });
  const u = R.usoDaCota(c(2));
  assert.deepEqual([u.cota, u.respondidas, u.saldo, u.consultasHoje, u.consultasMes, u.porMinuto, u.situacao], [100, 2, 98, 13, 40, 30, 'ok']);
  assert.equal(R.usoDaCota(c(91)).situacao, 'pouco');
  assert.equal(R.usoDaCota(c(100)).situacao, 'acabou');
  assert.equal(R.usoDaCota(null), null);
});

test('freio de consultas: não passa de 30 por minuto (com folga)', () => {
  const agora = 100_000;
  const janela = Array.from({ length: 27 }, (_, i) => agora - 59_000 + i * 1000); // 27 no último minuto
  assert.equal(R.podeConsultar(janela, agora, 1).ok, true);
  const cheio = R.podeConsultar([...janela, agora], agora, 1);
  assert.equal(cheio.ok, false);
  assert.ok(cheio.esperarS >= 1 && cheio.esperarS <= 60);
  assert.equal(R.podeConsultar(janela, agora, 4).ok, false, 'os temas pesam 4');
  assert.equal(R.podeConsultar(janela, agora + 61_000, 4).ok, true, 'um minuto depois libera');
});

test('uso da aluna: limite dela, e a cota geral da Catarina quando acaba antes', () => {
  const u = R.usoDe({ aluna: { limite: 20, usadas: 5, restam: 15 }, saldoGeral: 80 });
  assert.deepEqual([u.aluna, u.cota, u.respondidas, u.saldo, u.situacao], [true, 20, 5, 15, 'ok']);
  assert.equal(R.usoDe({ aluna: { limite: 20, usadas: 18 }, saldoGeral: 80 }).situacao, 'pouco');
  assert.equal(R.usoDe({ aluna: { limite: 20, usadas: 20 }, saldoGeral: 80 }).situacao, 'acabou');
  const geral = R.usoDe({ aluna: { limite: 20, usadas: 3 }, saldoGeral: 0 });
  assert.deepEqual([geral.saldo, geral.situacao, geral.geralAcabou], [0, 'acabou', true]);
  assert.equal(R.usoDe({ consumo: { cotas: { cota_mensal_questoes: 100 }, consumo: { respostas_no_mes: 1, saldo_questoes_mes: 99 } } }).saldo, 99);
});
