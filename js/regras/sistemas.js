// SISTEMAS: liga cada estrutura do corpo (coração, artérias…) ao que já existe
// no Código M. Tudo local, sem IA: usa os títulos dos assuntos, os conceitos do
// catálogo curricular (os mesmos das "Conexões com o acervo") e as palavras das
// dúvidas, materiais, cartões, questões e produções.
//
// Para um clique não virar uma lista enorme, cada assunto cai em UM grupo:
//  base        o assunto trata da estrutura (título ou conceito do catálogo)
//  clinica     idem, mas é exame, doença ou caso
//  conexoes    outra cadeira que explica a estrutura (ponte com o porquê) ou
//              assunto em que as anotações citam a estrutura
//  curiosidade dúvidas marcadas como curiosidade
//
// Novo órgão: acrescente em SISTEMAS (termos, conceitos, pontes) e desenhe em
// ui/corpo3d.js com o mesmo id.

import { n, contem, conceitosDoAssunto } from './conexoes.js';
import { assuntosDaCadeira, dominioAssunto, mesmoAssunto } from './dominio.js';
import { diasEntre } from '../util/datas.js';

export const GRUPOS = [
  { id: 'base', nome: 'Base', dica: 'O que explica a estrutura e como ela funciona' },
  { id: 'clinica', nome: 'Clínica', dica: 'Exames, doenças e casos' },
  { id: 'conexoes', nome: 'Conexões', dica: 'Outras cadeiras que ajudam a entender' },
  { id: 'curiosidade', nome: 'Curiosidade', dica: 'Dúvidas que você marcou como curiosidade' },
];

const CLINICA = ['eletrocardiograma', 'ecg', 'eletrodiagnóstico', 'infarto', 'insuficiência', 'arritmia', 'hipertensão', 'aterosclerose', 'trombose', 'trombo', 'embolia', 'varizes', 'edema', 'sopro', 'angina', 'isquemia', 'choque', 'aneurisma', 'caso clínico', 'semiologia', 'ausculta'];

export const SISTEMAS = [
  {
    id: 'cardiovascular',
    nome: 'Cardiovascular',
    estruturas: [
      {
        id: 'coracao', nome: 'Coração', artigo: 'o coração',
        resumo: 'Bomba muscular de quatro câmaras: o lado direito manda o sangue para os pulmões, e o esquerdo, para o corpo.',
        termos: ['coração', 'cardíaco', 'cardíaca', 'cardiovascular', 'miocárdio', 'pericárdio', 'endocárdio', 'cardiomiócito', 'ventrículo', 'átrio', 'valva', 'sístole', 'diástole', 'eletrocardiograma', 'ecg', 'infarto', 'circulatório', 'nó sinusal', 'purkinje'],
        conceitos: ['c.ciclo-cardiaco', 'c.debito-cardiaco', 'c.conducao-cardiaca', 'c.ecg', 'c.anatomia-coracao'],
        pontes: [
          { termos: ['oxidação de ácidos graxos', 'beta oxidação', 'β-oxidação'], motivo: 'Os ácidos graxos são o principal combustível do coração em repouso.' },
          { termos: ['cadeia respiratória', 'fosforilação oxidativa', 'ciclo de krebs'], motivo: 'Quase todo o ATP que o coração gasta para bater vem daqui.' },
          { termos: ['organelas iii', 'mitocôndria'], motivo: 'O cardiomiócito é cheio de mitocôndrias, porque não pode parar.' },
          { termos: ['tecido muscular', 'tec musc', 'motores moleculares', 'contração muscular'], motivo: 'O músculo cardíaco contrai com actina, miosina e cálcio.' },
          { termos: ['eletrobiologia', 'potencial de ação'], motivo: 'Cada batimento começa com um potencial de ação.' },
          { termos: ['comunicação celular'], motivo: 'A adrenalina acelera o coração por receptores na membrana.' },
        ],
      },
      {
        id: 'arterias', nome: 'Artérias', artigo: 'as artérias',
        resumo: 'Levam o sangue do coração para os tecidos. A parede elástica e muscular aguenta e regula a pressão.',
        termos: ['artéria', 'arterial', 'arteríola', 'aorta', 'carótida', 'vasos sanguíneos', 'parede vascular', 'cardiovascular', 'circulatório', 'pressão arterial', 'hipertensão', 'aterosclerose', 'aneurisma', 'vasoconstrição', 'vasodilatação', 'barorreceptor', 'barorreflexo', 'pulso'],
        conceitos: ['c.parede-vascular', 'c.controle-humoral-pa', 'c.barorreflexo'],
        pontes: [
          { termos: ['epitélio de revestimento'], motivo: 'O endotélio, que forra a artéria por dentro, é um epitélio simples pavimentoso.' },
          { termos: ['lipoproteínas', 'colesterol'], motivo: 'O LDL que se acumula na parede da artéria dá início à aterosclerose.' },
          { termos: ['matriz extracelular'], motivo: 'Elastina e colágeno dão elasticidade e resistência à parede.' },
          { termos: ['tecido muscular'], motivo: 'O músculo liso da túnica média abre e fecha o vaso.' },
          { termos: ['comunicação celular'], motivo: 'O óxido nítrico do endotélio é o sinal que relaxa a artéria.' },
        ],
      },
      {
        id: 'veias', nome: 'Veias', artigo: 'as veias',
        resumo: 'Trazem o sangue de volta ao coração, com pressão baixa. Muitas têm válvulas, e os músculos ajudam a empurrar.',
        termos: ['veia', 'venoso', 'venosa', 'vênula', 'cava', 'jugular', 'safena', 'retorno venoso', 'vasos sanguíneos', 'cardiovascular', 'circulatório', 'varizes', 'trombose', 'embolia'],
        conceitos: [],
        pontes: [
          { termos: ['músculos dos membros inferiores'], motivo: 'A panturrilha funciona como bomba e empurra o sangue para cima.' },
          { termos: ['sistema linfático'], motivo: 'A linfa recolhe o líquido que sobrou nos tecidos e o devolve às veias.' },
          { termos: ['matriz extracelular'], motivo: 'A camada externa da veia é rica em colágeno.' },
        ],
      },
      {
        id: 'capilares', nome: 'Capilares', artigo: 'os capilares',
        resumo: 'Vasos de uma única camada de células, onde o sangue troca oxigênio, nutrientes e resíduos com os tecidos.',
        termos: ['capilar', 'capilares', 'endotélio', 'endotelial', 'microcirculação', 'vasos sanguíneos', 'cardiovascular', 'edema'],
        conceitos: ['c.parede-vascular'],
        pontes: [
          { termos: ['epitélio de revestimento'], motivo: 'O endotélio é um epitélio simples pavimentoso.' },
          { termos: ['biofísica da membrana'], motivo: 'Difusão e osmose explicam as trocas pela parede.' },
          { termos: ['matriz extracelular'], motivo: 'A lâmina basal sustenta e filtra em volta do capilar.' },
          { termos: ['sistema linfático'], motivo: 'O líquido que sai do capilar e não volta vira linfa.' },
        ],
      },
    ],
  },
  ...['Respiratório', 'Nervoso', 'Digestório', 'Muscular', 'Esquelético', 'Urinário', 'Endócrino', 'Linfático', 'Reprodutor'].map((nome) => ({ id: n(nome), nome, breve: true, estruturas: [] })),
];

export const sistemaPorId = (id) => SISTEMAS.find((s) => s.id === id && !s.breve) ?? SISTEMAS[0];
export const estruturaPorId = (sistema, id) => sistema.estruturas.find((e) => e.id === id) ?? null;

const chaveDe = (cadeiraId, assunto) => `${cadeiraId}|${n(assunto)}`;
const ehChamada = (assunto) => /^(2|segunda).{0,3}chamada|^encerramento|^aula magna/.test(n(assunto));

/** Tudo o que a estudante registrou, com o texto em que as palavras são procuradas. */
function itensDoModelo(m) {
  const itens = [];
  const por = (lista, tipo, titulo, texto, extra = () => ({})) => (lista ?? []).forEach((x) => {
    if (x.de && tipo === 'duvida') return; // dúvida de aluna convidada não é evidência da Catarina
    itens.push({ tipo, id: x.id, cadeiraId: x.cadeiraId, assunto: x.assunto, titulo: titulo(x), texto: texto(x), ...extra(x) });
  });
  por(m.duvidas, 'duvida', (d) => d.pergunta, (d) => `${d.pergunta} ${d.resposta}`, (d) => ({ aberta: !d.sanada, curiosidade: /curios/i.test(d.motivo ?? '') }));
  por(m.materiais, 'material', (x) => x.titulo || x.tipo, (x) => `${x.titulo} ${x.obs ?? ''}`, (x) => ({ subtipo: x.tipo }));
  por(m.cartoes, 'cartao', (c) => c.frente, (c) => `${c.frente} ${c.verso}`);
  por(m.producoes, 'producao', (p) => p.titulo || 'Resumativo', (p) => p.titulo ?? '', (p) => ({ caso: p.tipo === 'caso' }));
  por(m.questoes, 'questao', (q) => q.enunciado || q.fonte || 'Questão', (q) => `${q.enunciado ?? ''} ${q.obs ?? ''}`);
  return itens;
}

const achados = (texto, termos) => termos.filter((t) => contem(texto, t));

/**
 * O que o Código M tem sobre uma estrutura: assuntos já em grupos e em ordem,
 * itens soltos (clínica e curiosidade), totais e por onde começar.
 */
export function conteudoDaEstrutura(idx, m, estrutura) {
  const itens = itensDoModelo(m);
  const porAssunto = new Map();
  for (const i of itens) (porAssunto.get(chaveDe(i.cadeiraId, i.assunto)) ?? porAssunto.set(chaveDe(i.cadeiraId, i.assunto), []).get(chaveDe(i.cadeiraId, i.assunto))).push(i);

  const assuntos = [];
  for (const c of m.cadeiras) {
    for (const assunto of assuntosDaCadeira(m, c.id)) {
      if (ehChamada(assunto)) continue;
      const daqui = porAssunto.get(chaveDe(c.id, assunto)) ?? [];
      const noTitulo = achados(assunto, estrutura.termos);
      const conceitos = idx ? conceitosDoAssunto(idx, assunto).filter((x) => estrutura.conceitos.includes(x)) : [];
      const ponte = estrutura.pontes.find((p) => achados(assunto, p.termos).length);
      const citam = daqui.filter((i) => achados(i.texto, estrutura.termos).length);
      let grupo;
      let porque;
      let pontos;
      if (noTitulo.length || (conceitos.length && !ponte)) {
        grupo = achados(assunto, CLINICA).length ? 'clinica' : 'base';
        porque = noTitulo.length ? '' : `Trata de ${conceitos.slice(0, 2).map((x) => idx.conceitos.get(x).nome.toLowerCase()).join('; ')}`;
        pontos = 100 + 10 * noTitulo.length + 5 * conceitos.length;
      } else if (ponte) {
        [grupo, porque, pontos] = ['conexoes', ponte.motivo, 50];
      } else if (citam.length) {
        const termo = achados(citam[0].texto, estrutura.termos)[0];
        [grupo, porque, pontos] = ['conexoes', `${citam.length === 1 ? 'Uma anotação sua cita' : `${citam.length} anotações suas citam`} “${termo}”`, 20];
      } else continue;
      const principal = pontos >= 100;
      const mostrados = principal ? daqui : citam;
      const prova = (m.avaliacoes ?? [])
        .filter((a) => a.data >= m.hoje && String(a.conteudo ?? '').split(';').some((t) => mesmoAssunto(t, assunto)))
        .map((a) => ({ titulo: a.titulo, faltam: diasEntre(m.hoje, a.data) }))[0] ?? null;
      assuntos.push({ cadeiraId: c.id, assunto, grupo, porque, principal, itens: mostrados, dominio: dominioAssunto(m, c.id, assunto), prova, pontos: pontos + Math.min(15, 2 * mostrados.length) });
    }
  }
  assuntos.sort((a, b) => b.pontos - a.pontos);

  const ligados = assuntos.flatMap((a) => a.itens.map((i) => ({ ...i, principal: a.principal })));
  const soltos = {
    curiosidade: ligados.filter((i) => i.curiosidade),
    clinica: ligados.filter((i) => !i.curiosidade && (i.caso || achados(i.texto, CLINICA).length)),
  };
  const conta = (tipo, f = () => true) => ligados.filter((i) => i.tipo === tipo && f(i)).length;
  return {
    assuntos,
    soltos,
    cadeiras: [...new Set(assuntos.map((a) => a.cadeiraId))],
    totais: { assuntos: assuntos.length, duvidas: conta('duvida', (i) => i.aberta), materiais: conta('material'), cartoes: conta('cartao') },
    comecar: comecarPor(assuntos),
  };
}

/** Por onde começar: prova mais próxima; depois, o assunto principal já visto com menor domínio. */
function comecarPor(assuntos) {
  const principais = assuntos.filter((a) => a.principal);
  const comProva = principais.filter((a) => a.prova && a.dominio.nivel < 5).sort((a, b) => a.prova.faltam - b.prova.faltam)[0];
  if (comProva) return { ...comProva, motivo: `Cai em ${comProva.prova.titulo}, ${comProva.prova.faltam === 0 ? 'hoje' : comProva.prova.faltam === 1 ? 'amanhã' : `em ${comProva.prova.faltam} dias`}.` };
  const fraco = principais.filter((a) => a.dominio.nivel > 0 && a.dominio.nivel < 4).sort((a, b) => a.dominio.nivel - b.dominio.nivel || b.pontos - a.pontos)[0];
  return fraco ? { ...fraco, motivo: fraco.dominio.motivo } : null;
}
