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
// As dúvidas seguem a mesma ligação e são contadas por órgão, por sistema e no
// corpo todo (abertas e fechadas).
//
// Novo órgão: acrescente em SISTEMAS (termos, conceitos, pontes) e desenhe em
// ui/corpo3dPecas.js e ui/corpo3d.js com o mesmo id.

import { n, conceitosDoAssunto } from './conexoes.js';
import { assuntosDaCadeira, dominioAssunto, mesmoAssunto } from './dominio.js';
import { diasEntre } from '../util/datas.js';

export const GRUPOS = [
  { id: 'base', nome: 'Base', dica: 'O que explica a estrutura e como ela funciona' },
  { id: 'clinica', nome: 'Clínica', dica: 'Exames, doenças e casos' },
  { id: 'conexoes', nome: 'Conexões', dica: 'Outras cadeiras que ajudam a entender' },
  { id: 'curiosidade', nome: 'Curiosidade', dica: 'Dúvidas que você marcou como curiosidade' },
];

const CLINICA = ['eletrocardiograma', 'ecg', 'eletrodiagnóstico', 'infarto', 'insuficiência', 'arritmia', 'hipertensão', 'aterosclerose', 'trombose', 'trombo', 'embolia', 'varizes', 'edema', 'sopro', 'angina', 'isquemia', 'choque', 'aneurisma', 'caso clínico', 'cateterismo', 'semiologia', 'ausculta'];

// ── Pontes que valem para mais de um órgão ─────
const p = (motivo, ...termos) => ({ motivo, termos });
const PONTES_MUSCULO = [
  p('Em repouso e no exercício leve e longo, o músculo queima ácidos graxos.', 'oxidação de ácidos graxos', 'beta oxidação', 'β-oxidação'),
  p('O músculo guarda glicogênio para uso próprio e o quebra quando precisa se mexer.', 'glicogênio'),
  p('No esforço intenso, a glicólise entrega ATP rápido e forma lactato.', 'glicólise'),
  p('O cálcio que sai do retículo é o que permite a actina e a miosina se ligarem.', 'cálcio e fosfato'),
  p('No esforço mantido, a maior parte do ATP vem daqui.', 'cadeia respiratória', 'fosforilação oxidativa', 'ciclo de krebs'),
  p('A contração começa com um potencial de ação na membrana da fibra.', 'eletrobiologia', 'potencial de ação'),
  p('A eletromiografia registra a atividade elétrica do músculo.', 'eletrodiagnóstico'),
];
const TERMOS_MUSCULO = ['tecido muscular', 'tec. musc', 'sistema muscular', 'contração muscular', 'fibra muscular', 'sarcômero'];
const PONTES_OSSO = [
  p('O osso guarda quase todo o cálcio do corpo e o libera quando o PTH manda.', 'cálcio e fosfato', 'dosagem de cálcio'),
  p('A matriz do osso é colágeno tipo I endurecido por cristais de cálcio e fosfato.', 'matriz extracelular'),
  p('O cálcio do osso absorve mais raios X; por isso ele aparece branco na radiografia.', 'radiobiologia'),
];
const TERMOS_OSSO = ['tecido ósseo', 'ossificação', 'generalidades ósseas', 'osteoclasto', 'osteoblasto', 'osteócito'];
const CONCEITOS_OSSO = ['c.ossificacao', 'c.generalidades-osseas'];

const PANCREAS = {
  id: 'pancreas', nome: 'Pâncreas', artigo: 'o pâncreas',
  resumo: 'Tem duas funções: solta enzimas digestivas no duodeno e controla a glicose do sangue com insulina e glucagon.',
  termos: ['pâncreas', 'pancreá', 'insulina', 'glucagon', 'diabetes', 'glicemia', 'sistema digestório', 'secreções digestivas', 'sistema endócrino'],
  conceitos: ['c.glicose-diabetes', 'c.pancreas'],
  pontes: [
    p('A amilase do pâncreas continua a digestão do amido no intestino.', 'química e digestão'),
    p('A lipase do pâncreas quebra a gordura para ela ser absorvida.', 'absorção de lipídios'),
    p('Os ácinos são glândula exócrina, e as ilhotas, endócrina.', 'epitélio de secreção'),
    p('Insulina manda guardar glicogênio; glucagon manda quebrar o do fígado.', 'glicogênio'),
    p('Insulina estimula a glicólise; glucagon, a gliconeogênese no fígado.', 'glicólise'),
    p('A insulina age por um receptor de membrana que é uma tirosina-quinase.', 'comunicação celular'),
  ],
};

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
          p('Os nervos simpáticos aceleram o coração, e o vago o deixa mais lento.', 'nervoso autônomo'),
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
          p('Os nervos simpáticos contraem as arteríolas e sobem a pressão.', 'nervoso autônomo'),
          p('Os rins ajustam o volume de sangue, e com ele a pressão, a longo prazo.', 'volume extracelular', 'regulação do vec'),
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
        termos: ['veia', 'venoso', 'venosa', 'vênula', 'cava', 'jugular', 'safena', 'retorno venoso', 'vasos sanguíneos', 'cardiovascular', 'circulatório', 'varizes', 'trombose', 'embolia', 'seios durais'],
        conceitos: [],
        pontes: [
          p('Sangue parado na veia coagula com mais facilidade: é a trombose.', 'coagulação'),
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
          p('A albumina do plasma segura a água dentro do capilar.', 'proteínas plasmáticas', 'proteínas totais', 'eletroforese'),
          { termos: ['epitélio de revestimento'], motivo: 'O endotélio é um epitélio simples pavimentoso.' },
          { termos: ['biofísica da membrana'], motivo: 'Difusão e osmose explicam as trocas pela parede.' },
          { termos: ['matriz extracelular'], motivo: 'A lâmina basal sustenta e filtra em volta do capilar.' },
          { termos: ['sistema linfático'], motivo: 'O líquido que sai do capilar e não volta vira linfa.' },
        ],
      },
    ],
  },
  {
    id: 'respiratorio', nome: 'Respiratório',
    estruturas: [
      {
        id: 'pulmoes', nome: 'Pulmões', artigo: 'os pulmões',
        resumo: 'Onde o sangue troca gás carbônico por oxigênio, em milhões de alvéolos de parede finíssima.',
        termos: ['pulmão', 'pulmões', 'pulmonar', 'alvéolo', 'sistema respiratório', 'ventilação', 'pleura', 'surfactante', 'hematose', 'hemoglobina'],
        conceitos: ['c.respiratorio'],
        pontes: [
          p('O pulmão controla o gás carbônico, que é metade do equilíbrio ácido-básico.', 'ácido básico', 'gasometria'),
          p('As hemácias levam o oxigênio que entra pelos pulmões.', 'sangue e hematopoese'),
          p('O diafragma e os intercostais abrem o tórax para o ar entrar.', 'músculos do tórax'),
          p('A caixa torácica protege os pulmões e se expande na inspiração.', 'costelas'),
          p('O alvéolo é forrado por epitélio simples pavimentoso, fino para o gás passar.', 'epitélio de revestimento'),
          p('A hemoglobina, que pega o oxigênio no pulmão, é uma proteína de quatro subunidades.', 'química de proteínas'),
          p('É aqui que o oxigênio captado pelos pulmões é usado.', 'cadeia respiratória', 'fosforilação oxidativa'),
          p('Oxigênio e gás carbônico atravessam a parede por difusão.', 'biofísica da membrana'),
          p('As fibras elásticas fazem o pulmão voltar ao tamanho na expiração.', 'matriz extracelular'),
        ],
      },
      {
        id: 'traqueia', nome: 'Traqueia e brônquios', artigo: 'a traqueia e os brônquios',
        resumo: 'O caminho do ar até os pulmões. Filtra, aquece e umedece o ar, e varre a poeira para fora.',
        termos: ['traqueia', 'brônqui', 'bronquíolo', 'laringe', 'vias aéreas', 'epitélio respiratório', 'mucociliar', 'sistema respiratório'],
        conceitos: [],
        pontes: [
          p('Anéis de cartilagem hialina mantêm a traqueia aberta.', 'tecido cartilaginoso'),
          p('A traqueia é forrada por epitélio pseudoestratificado ciliado.', 'epitélio de revestimento'),
          p('As células caliciformes e as glândulas fazem o muco que prende a poeira.', 'epitélio de secreção'),
          p('Os cílios varrem o muco em direção à garganta.', 'superfície celular'),
          p('A traqueia passa na frente do pescoço, atrás dos músculos infra-hióideos.', 'pescoço'),
        ],
      },
    ],
  },
  {
    id: 'nervoso', nome: 'Nervoso',
    estruturas: [
      {
        id: 'cerebro', nome: 'Encéfalo', artigo: 'o encéfalo',
        resumo: 'Cérebro, cerebelo e tronco encefálico: recebem os sinais do corpo, decidem e respondem.',
        termos: ['encéfalo', 'encefálic', 'cérebro', 'cerebral', 'cerebelo', 'córtex cerebral', 'neurônio', 'sistema nervoso', 'sinapse', 'neurotransmissor', 'avc', 'telencéfalo', 'diencéfalo', 'tronco encefálico', 'meninges', 'nervos cranianos', 'hipotalâmic', 'vias aferentes'],
        conceitos: ['c.telencefalo', 'c.tronco-encefalico', 'c.cerebelo-diencefalo'],
        pontes: [
          p('A luz vira sinal elétrico na retina, e o córtex monta a imagem.', 'olho', 'visão', 'óptica'),
          p('O som, o cheiro e o gosto só viram sensação quando chegam ao encéfalo.', 'orelha', 'audição'),
          p('É a caixa de osso que protege o encéfalo.', 'neurocrânio'),
          p('Os neurônios se comunicam por potenciais de ação.', 'eletrobiologia', 'potencial de ação'),
          p('O eletroencefalograma registra a atividade elétrica do córtex.', 'eletrodiagnóstico'),
          p('A sinapse é comunicação entre células por neurotransmissores.', 'comunicação celular'),
          p('O encéfalo vive de glicose e, no jejum longo, também de corpos cetônicos.', 'integração metabólica', 'glicólise', 'dosagem de glicose'),
          p('Dopamina, serotonina e outros neurotransmissores são feitos de aminoácidos.', 'metabolismo dos aminoácidos'),
          p('A bomba de sódio e potássio mantém o neurônio pronto para disparar.', 'biofísica da membrana'),
        ],
      },
      {
        id: 'medula', nome: 'Medula e nervos', artigo: 'a medula e os nervos',
        resumo: 'A estrada de mão dupla entre o encéfalo e o corpo. A medula também resolve reflexos sozinha.',
        termos: ['medula espinal', 'nervo', 'reflexo', 'mielina', 'gânglio', 'neurônio motor', 'medula espinhal', 'reflexos medulares', 'sinapse', 'vias aferentes', 'vias eferentes'],
        conceitos: ['c.medula-espinhal', 'c.autonomo'],
        pontes: [
          p('Os receptores da pele e dos músculos mandam o sinal pelos nervos até a medula.', 'fisiologia dos receptores'),
          p('O canal formado pelas vértebras protege a medula.', 'coluna vertebral'),
          p('O sinal corre pelo nervo como potencial de ação, mais rápido com mielina.', 'eletrobiologia', 'potencial de ação'),
          p('O neurônio motor libera acetilcolina e manda o músculo contrair.', 'tecido muscular', 'tec. musc'),
          p('O barorreflexo usa nervos simpáticos e parassimpáticos para ajustar a pressão.', 'regulação da pa'),
          p('A eletroneuromiografia mede a condução dos nervos.', 'eletrodiagnóstico'),
        ],
      },
    ],
  },
  {
    id: 'digestorio', nome: 'Digestório',
    estruturas: [
      {
        id: 'estomago', nome: 'Estômago', artigo: 'o estômago',
        resumo: 'Guarda e mistura a comida com ácido, e começa a digerir as proteínas.',
        termos: ['estômago', 'gástric', 'gastrite', 'pepsina', 'ácido clorídrico', 'sistema digestório', 'secreções digestivas', 'esôfago', 'motilidade'],
        conceitos: [],
        pontes: [
          p('As glândulas gástricas soltam ácido e pepsinogênio.', 'epitélio de secreção'),
          p('O forro do estômago é epitélio simples cilíndrico que produz muco.', 'epitélio de revestimento'),
          p('A pepsina só trabalha bem em pH ácido.', 'enzimas e bioenergética'),
          p('A digestão das proteínas da dieta começa aqui.', 'metabolismo dos aminoácidos'),
          p('A vitamina B12 depende do fator intrínseco, feito no estômago.', 'coenzimas e vitaminas'),
        ],
      },
      {
        id: 'figado', nome: 'Fígado', artigo: 'o fígado',
        resumo: 'A central do metabolismo: guarda e fabrica glicose, processa gorduras e proteínas e produz a bile.',
        termos: ['fígado', 'hepátic', 'hepatóc', 'hepatite', 'bile', 'biliar', 'cirrose', 'sistema digestório', 'secreções digestivas', 'bilirrubina'],
        conceitos: ['c.figado'],
        pontes: [
          p('O fígado guarda ferro e controla quanto dele entra no sangue.', 'metabolismo do ferro'),
          p('Quase todas as proteínas da coagulação são feitas no fígado.', 'coagulação', 'trombose'),
          p('A albumina e a maior parte das proteínas do plasma são feitas no fígado.', 'proteínas plasmáticas', 'proteínas totais', 'eletroforese'),
          p('A ureia é feita no fígado e eliminada pelos rins.', 'ureia'),
          p('O fígado oxida ácidos graxos e, no jejum, os transforma em corpos cetônicos.', 'oxidação de ácidos graxos', 'beta oxidação', 'β-oxidação'),
          p('A gliconeogênese, que fabrica glicose no jejum, acontece principalmente no fígado.', 'gliconeogênese'),
          p('O glicogênio do fígado segura a glicemia entre as refeições.', 'glicogênio'),
          p('No jejum e depois de comer, é o fígado que reorganiza os combustíveis.', 'integração metabólica'),
          p('O ciclo da ureia, que elimina a amônia, acontece no fígado.', 'metabolismo dos aminoácidos'),
          p('O fígado fabrica VLDL e recolhe o LDL do sangue.', 'lipoproteínas'),
          p('O fígado é um dos principais lugares onde o colesterol e os triglicerídeos são feitos.', 'síntese de tg'),
          p('A bile feita no fígado emulsiona a gordura da comida.', 'absorção de lipídios'),
          p('A via é muito ativa no fígado: dá o NADPH para fabricar ácidos graxos.', 'via das pentoses'),
        ],
      },
      PANCREAS,
      {
        id: 'intestinos', nome: 'Intestinos', artigo: 'os intestinos',
        resumo: 'O delgado termina a digestão e absorve os nutrientes. O grosso recupera água e forma as fezes.',
        termos: ['intestino', 'intestinal', 'duodeno', 'jejuno', 'enterócito', 'microvilosidade', 'vilosidade', 'quilomícron', 'sistema digestório', 'secreções digestivas', 'motilidade'],
        conceitos: [],
        pontes: [
          p('É no intestino que os nutrientes da dieta entram no corpo.', 'nutrição'),
          p('Enzimas da borda do intestino terminam a digestão dos carboidratos.', 'química e digestão'),
          p('A gordura é absorvida no delgado e sai em quilomícrons.', 'absorção de lipídios'),
          p('O forro é epitélio simples cilíndrico com microvilosidades.', 'epitélio de revestimento'),
          p('As microvilosidades aumentam muito a área de absorção.', 'superfície celular'),
          p('As células caliciformes soltam o muco que protege a parede.', 'epitélio de secreção'),
          p('A glicose entra na célula do intestino de carona com o sódio.', 'biofísica da membrana'),
          p('A vitamina D ativa aumenta a absorção de cálcio no intestino.', 'cálcio e fosfato'),
          p('Os quilomícrons saem do intestino pela linfa, não pelo sangue.', 'sistema linfático'),
          p('A parede do abdome protege as alças e ajuda na evacuação.', 'músculos do abdome'),
        ],
      },
    ],
  },
  {
    id: 'muscular', nome: 'Muscular',
    estruturas: [
      {
        id: 'musculosCabeca', nome: 'Face e pescoço', artigo: 'os músculos da face e do pescoço',
        resumo: 'Os da face movem a pele e fazem a expressão. Os da mastigação movem a mandíbula.',
        termos: [...TERMOS_MUSCULO, 'músculos da face', 'músculos da mastigação', 'pescoço', 'masseter', 'esternocleidomastoideo', 'platisma', 'orbicular'],
        conceitos: ['c.contracao-muscular'],
        pontes: [p('A mandíbula e o arco zigomático são o apoio dos músculos da mastigação.', 'viscerocrânio'), ...PONTES_MUSCULO],
      },
      {
        id: 'musculosTronco', nome: 'Tórax e abdome', artigo: 'os músculos do tórax e do abdome',
        resumo: 'Movem o tronco, abrem o tórax na respiração e protegem as vísceras.',
        termos: [...TERMOS_MUSCULO, 'músculos do tórax', 'músculos do abdome', 'diafragma', 'peitoral', 'intercosta', 'reto do abdome', 'trapézio', 'assoalho pélvico'],
        conceitos: ['c.contracao-muscular'],
        pontes: [p('Costelas, esterno e vértebras são o apoio desses músculos.', 'coluna vertebral'), ...PONTES_MUSCULO],
      },
      {
        id: 'musculosBracos', nome: 'Membros superiores', artigo: 'os músculos dos membros superiores',
        resumo: 'Do ombro à mão: força para levantar e precisão para segurar.',
        termos: [...TERMOS_MUSCULO, 'músculos dos membros superiores', 'bíceps braquial', 'tríceps braquial', 'deltoide', 'manguito rotador'],
        conceitos: ['c.contracao-muscular'],
        pontes: [
          p('São os ossos em que esses músculos nascem e se prendem.', 'ossos dos membros superiores'),
          p('Cada articulação define que movimento o músculo consegue fazer.', 'articulações dos membros superiores'),
          ...PONTES_MUSCULO,
        ],
      },
      {
        id: 'musculosPernas', nome: 'Membros inferiores', artigo: 'os músculos dos membros inferiores',
        resumo: 'Sustentam o corpo e fazem andar. A panturrilha ainda empurra o sangue das veias para cima.',
        termos: [...TERMOS_MUSCULO, 'músculos dos membros inferiores', 'quadríceps', 'glúteo', 'iliopsoas', 'panturrilha', 'gastrocnêmio', 'isquiotibiais'],
        conceitos: ['c.contracao-muscular'],
        pontes: [
          p('São os ossos em que esses músculos nascem e se prendem.', 'ossos dos membros inferiores'),
          p('Cada articulação define que movimento o músculo consegue fazer.', 'articulações dos membros inferiores'),
          ...PONTES_MUSCULO,
        ],
      },
    ],
  },
  {
    id: 'esqueletico', nome: 'Esquelético',
    estruturas: [
      {
        id: 'cranio', nome: 'Crânio', artigo: 'o crânio',
        resumo: 'O neurocrânio protege o encéfalo, e o viscerocrânio forma a face.',
        termos: [...TERMOS_OSSO, 'crânio', 'neurocrânio', 'viscerocrânio', 'mandíbula', 'fontanela'], tambem: ['osso'],
        conceitos: CONCEITOS_OSSO,
        pontes: [
          p('As suturas unem os ossos do crânio, e a mandíbula se move pela articulação temporomandibular.', 'esqueleto axial'),
          p('Os músculos da mastigação se prendem no crânio e movem a mandíbula.', 'músculos da mastigação'),
          ...PONTES_OSSO,
        ],
      },
      {
        id: 'coluna', nome: 'Coluna e costelas', artigo: 'a coluna e as costelas',
        resumo: 'O eixo do corpo: sustenta, protege a medula e forma a caixa do tórax.',
        termos: [...TERMOS_OSSO, 'coluna', 'vértebra', 'costela'], tambem: ['osso'],
        conceitos: CONCEITOS_OSSO,
        pontes: [
          p('Discos e articulações entre as vértebras dão movimento à coluna.', 'esqueleto axial'),
          p('O disco entre as vértebras é de fibrocartilagem.', 'tecido cartilaginoso'),
          p('Os músculos do tórax se prendem nas costelas e as movem na respiração.', 'músculos do tórax'),
          ...PONTES_OSSO,
        ],
      },
      {
        id: 'ossos', nome: 'Ossos dos membros', artigo: 'os ossos dos membros',
        resumo: 'As alavancas do movimento, ligadas ao tronco pelas cinturas escapular e pélvica.',
        termos: [...TERMOS_OSSO, 'cintura escapular', 'cintura pélvica', 'ossos dos membros', 'úmero', 'fêmur', 'tíbia', 'escápula', 'clavícula'], tambem: ['osso'],
        conceitos: CONCEITOS_OSSO,
        pontes: [
          p('A densitometria mede quanto mineral o osso tem.', 'densitometria'),
          p('O sangue é fabricado na medula óssea vermelha.', 'hematopoese'),
          p('Os ossos longos crescem a partir de um molde de cartilagem.', 'tecido cartilaginoso'),
          p('É aqui que os músculos puxam para mover o osso.', 'músculos dos membros'),
          p('Um osso se liga ao outro por aqui.', 'articulações dos membros'),
          ...PONTES_OSSO,
        ],
      },
      {
        id: 'articulacoes', nome: 'Articulações', artigo: 'as articulações',
        resumo: 'Onde os ossos se encontram. O formato de cada uma decide quais movimentos existem.',
        termos: ['articulação', 'articulações', 'articular', 'sinovial', 'ligamento', 'menisco', 'artrose', 'artrite'],
        conceitos: [],
        pontes: [
          p('A cartilagem hialina reveste as pontas dos ossos e diminui o atrito.', 'tecido cartilaginoso'),
          p('Os ligamentos são tecido conjuntivo denso, cheio de colágeno.', 'tecido conjuntivo'),
          p('O ácido hialurônico deixa o líquido da articulação viscoso.', 'matriz extracelular'),
          p('Cristais de urato dentro da articulação causam a gota.', 'ácido úrico', 'nucleotídeos'),
        ],
      },
    ],
  },
  {
    id: 'urinario', nome: 'Urinário',
    estruturas: [
      {
        id: 'rins', nome: 'Rins', artigo: 'os rins',
        resumo: 'Filtram o sangue, devolvem o que serve e eliminam o resto. Também ajudam a controlar a pressão.',
        termos: ['rim', 'rins', 'renal', 'renais', 'néfron', 'glomérulo', 'glomerular', 'creatinina', 'sistema urinário', 'volume extracelular'],
        conceitos: ['c.rim', 'c.creatinina-ureia'],
        pontes: [
          p('Os rins eliminam ácido e devolvem bicarbonato ao sangue.', 'ácido básico', 'gasometria'),
          p('Os rins regulam o volume de sangue e liberam renina.', 'regulação da pa', 'pressão arterial'),
          p('Os rins ativam a vitamina D e, com o PTH, devolvem cálcio ao sangue.', 'cálcio e fosfato'),
          p('Quando a glicemia passa do limite de reabsorção, aparece glicose na urina.', 'diabetes', 'dosagem de glicose'),
          p('No jejum prolongado, os rins também fabricam glicose.', 'gliconeogênese'),
          p('A ureia, feita com o nitrogênio dos aminoácidos, sai pela urina.', 'metabolismo dos aminoácidos'),
          p('A maior parte do ácido úrico é eliminada pelos rins.', 'ácido úrico'),
          p('Difusão, osmose e transporte ativo explicam a reabsorção.', 'biofísica da membrana'),
        ],
      },
      {
        id: 'bexiga', nome: 'Ureteres e bexiga', artigo: 'os ureteres e a bexiga',
        resumo: 'Os ureteres levam a urina até a bexiga, que estica para guardar e contrai para esvaziar.',
        termos: ['bexiga', 'ureter', 'uretra', 'urotélio', 'epitélio de transição', 'micção', 'sistema urinário'],
        conceitos: [],
        pontes: [
          p('O epitélio de transição estica quando a bexiga enche.', 'epitélio de revestimento'),
          p('O detrusor, que esvazia a bexiga, é músculo liso.', 'tecido muscular'),
          p('O assoalho pélvico sustenta a bexiga e ajuda a segurar a urina.', 'músculos do abdome e da pelve'),
        ],
      },
    ],
  },
  {
    id: 'endocrino', nome: 'Endócrino',
    estruturas: [
      {
        id: 'tireoide', nome: 'Tireoide e paratireoides', artigo: 'a tireoide e as paratireoides',
        resumo: 'A tireoide regula o ritmo do metabolismo. As paratireoides, atrás dela, controlam o cálcio do sangue.',
        termos: ['tireoid', 'paratireoid', 'pth', 'paratormônio', 'calcitonina', 'bócio', 'sistema endócrino'],
        conceitos: ['c.calcio-fosfato', 'c.paratireoide'],
        pontes: [
          p('A hipófise comanda a tireoide pelo TSH.', 'hipofisári', 'função hormonal'),
          p('O PTH das paratireoides faz o osso liberar cálcio.', 'tecido ósseo'),
          p('Os folículos da tireoide são um epitélio que secreta hormônio.', 'epitélio de secreção'),
          p('T3 e T4 são feitos a partir da tirosina, um aminoácido.', 'metabolismo dos aminoácidos'),
          p('O T3 age no núcleo e muda quais genes a célula usa.', 'regulação gênica em eucarioto'),
          p('Os hormônios da tireoide aumentam o gasto de energia das células.', 'cadeia respiratória'),
        ],
      },
      {
        id: 'suprarrenais', nome: 'Suprarrenais', artigo: 'as suprarrenais',
        resumo: 'Ficam sobre os rins. O córtex faz cortisol e aldosterona, e a medula, adrenalina.',
        termos: ['suprarrena', 'adrenal', 'cortisol', 'aldosterona', 'catecolamina', 'glicocorticoide', 'sistema endócrino', 'córtex da adrenal'],
        conceitos: [],
        pontes: [
          p('A hipófise manda o córtex da suprarrenal fazer cortisol, pelo ACTH.', 'hipofisári', 'função hormonal'),
          p('A medula da suprarrenal funciona como parte do simpático.', 'nervoso autônomo'),
          p('A aldosterona retém sódio, e a adrenalina acelera o coração: as duas sobem a pressão.', 'regulação da pa'),
          p('Cortisol e aldosterona são feitos a partir do colesterol.', 'tg e colesterol'),
          p('A adrenalina manda quebrar o glicogênio na hora do susto.', 'glicogênio'),
          p('O cortisol ajuda a manter a glicemia no jejum e no estresse.', 'integração metabólica'),
          p('A adrenalina é feita a partir da tirosina, um aminoácido.', 'metabolismo dos aminoácidos'),
          p('A adrenalina age por receptores ligados à proteína G.', 'comunicação celular'),
        ],
      },
      PANCREAS,
    ],
  },
  {
    id: 'linfatico', nome: 'Linfático',
    estruturas: [
      {
        id: 'linfonodos', nome: 'Vasos e linfonodos', artigo: 'os vasos linfáticos e os linfonodos',
        resumo: 'Recolhem o líquido que sobra nos tecidos, filtram nos linfonodos e devolvem ao sangue.',
        termos: ['linfonodo', 'linfa', 'linfátic', 'linfócito'],
        conceitos: [],
        pontes: [
          p('Os linfócitos nascem na medula óssea e vão morar nos linfonodos.', 'sangue e hematopoese'),
          p('O líquido que sai dos capilares e não volta é recolhido pela linfa.', 'cardiovascular', 'circulatório'),
          p('A gordura absorvida no intestino viaja primeiro pela linfa.', 'absorção de lipídios'),
          p('Uma trama de fibras reticulares sustenta o linfonodo.', 'tecido conjuntivo'),
        ],
      },
      {
        id: 'baco', nome: 'Baço', artigo: 'o baço',
        resumo: 'Filtra o sangue: retira hemácias velhas e reage a microrganismos.',
        termos: ['baço', 'esplênic', 'sistema linfático', 'hemocaterese'],
        conceitos: [],
        pontes: [
          p('O baço recicla o ferro das hemácias que retira do sangue.', 'metabolismo do ferro'),
          p('O baço retira do sangue as hemácias que envelheceram.', 'sangue e hematopoese'),
          p('Ao retirar hemácias velhas, o baço começa a reciclar a hemoglobina.', 'química de proteínas'),
          p('Uma trama de fibras reticulares sustenta o baço por dentro.', 'tecido conjuntivo'),
        ],
      },
      {
        id: 'timo', nome: 'Timo', artigo: 'o timo',
        resumo: 'Onde os linfócitos T amadurecem. É grande na infância e diminui com a idade.',
        termos: ['timo', 'linfócito t', 'sistema linfático'],
        conceitos: [],
        pontes: [
          p('O linfócito T nasce na medula óssea e amadurece no timo.', 'sangue e hematopoese'),
          p('O linfócito T só fica pronto depois de se diferenciar no timo.', 'diferenciação celular'),
          p('Células T jovens se dividem muito no timo, e a maioria morre por apoptose.', 'ciclo celular'),
        ],
      },
    ],
  },
  {
    id: 'reprodutor', nome: 'Reprodutor',
    estruturas: [
      {
        id: 'utero', nome: 'Útero e ovários', artigo: 'o útero e os ovários',
        resumo: 'Os ovários amadurecem os ovócitos e fazem hormônios. O útero recebe e sustenta a gestação.',
        termos: ['útero', 'uterin', 'ovário', 'ovarian', 'ovócito', 'endométrio', 'placenta', 'gestação', 'gravidez', 'reprodutor feminino'],
        conceitos: [],
        pontes: [
          p('FSH e LH, da hipófise, comandam o ciclo do ovário.', 'hipofisári', 'função hormonal'),
          p('Estrogênio e progesterona são feitos a partir do colesterol.', 'tg e colesterol'),
          p('O miométrio, que contrai no parto, é músculo liso.', 'tecido muscular'),
          p('A pelve óssea protege o útero e forma o canal do parto.', 'cintura pélvica'),
          p('O assoalho pélvico sustenta o útero.', 'músculos do abdome e da pelve'),
          p('O endométrio se refaz a cada ciclo, com muita divisão celular.', 'ciclo celular'),
        ],
      },
      {
        id: 'prostata', nome: 'Testículos e próstata', artigo: 'os testículos e a próstata',
        resumo: 'Os testículos fazem espermatozoides e testosterona. A próstata produz parte do sêmen.',
        termos: ['testículo', 'testicular', 'próstata', 'prostátic', 'espermatozoide', 'testosterona', 'epidídimo', 'reprodutor masculino'],
        conceitos: [],
        pontes: [
          p('LH e FSH, da hipófise, comandam o testículo.', 'hipofisári', 'função hormonal'),
          p('A testosterona é feita a partir do colesterol.', 'tg e colesterol'),
          p('A próstata é uma glândula exócrina.', 'epitélio de secreção'),
          p('A frutose do sêmen serve de combustível para o espermatozoide.', 'glicólise'),
          p('O assoalho pélvico sustenta a próstata e a bexiga.', 'músculos do abdome e da pelve'),
        ],
      },
    ],
  },
];
// cada órgão sabe de que sistema é (o pâncreas aparece em dois)
SISTEMAS.forEach((s) => (s.estruturas = s.estruturas.map((e) => ({ ...e, sistema: s.id }))));

/** Visão do corpo inteiro: os órgãos principais; cada um abre no sistema dele. */
const PRINCIPAIS = [['nervoso', 'cerebro'], ['respiratorio', 'pulmoes'], ['cardiovascular', 'coracao'], ['digestorio', 'figado'], ['digestorio', 'estomago'], ['urinario', 'rins'], ['digestorio', 'intestinos'], ['urinario', 'bexiga']];
export const CORPO_TODO = {
  id: 'corpo', nome: 'Corpo todo',
  estruturas: PRINCIPAIS.map(([sistema, id]) => SISTEMAS.find((s) => s.id === sistema).estruturas.find((e) => e.id === id)),
};

export const sistemaPorId = (id) => SISTEMAS.find((s) => s.id === id) ?? CORPO_TODO;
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

// Mesma regra de "contem" (início de palavra), guardando os textos já simplificados:
// aqui os mesmos textos são comparados com os termos de todos os órgãos.
const simples = new Map();
const simplificar = (x) => {
  const t = String(x ?? '');
  if (!simples.has(t)) {
    if (simples.size > 8000) simples.clear();
    simples.set(t, n(t));
  }
  return simples.get(t);
};
const achados = (texto, termos) => {
  const t = ` ${simplificar(texto)} `;
  return termos.filter((x) => t.includes(` ${simplificar(x)}`));
};
const citados = (texto, estrutura) => achados(texto, [...estrutura.termos, ...(estrutura.tambem ?? [])]);

/** O que liga um assunto a uma estrutura: o título, o catálogo ou uma ponte. */
function ligacao(idx, estrutura, assunto) {
  const noTitulo = achados(assunto, estrutura.termos);
  const conceitos = idx && estrutura.conceitos.length ? conceitosDoAssunto(idx, assunto).filter((x) => estrutura.conceitos.includes(x)) : [];
  const ponte = estrutura.pontes.find((x) => achados(assunto, x.termos).length);
  return { noTitulo, conceitos, ponte, principal: Boolean(noTitulo.length || (conceitos.length && !ponte)) };
}

/**
 * Dúvidas da Catarina ligadas a um órgão, a um sistema ou ao corpo todo, sem
 * repetir. Entra a dúvida de assunto que trata da estrutura ou que a cita.
 */
export function duvidasDe(idx, m, estruturas) {
  const minhas = m.duvidas.filter((d) => !d.de && estruturas.some((e) =>
    (d.assunto && ligacao(idx, e, d.assunto).principal) || citados(`${d.pergunta} ${d.resposta}`, e).length));
  return { abertas: minhas.filter((d) => !d.sanada), fechadas: minhas.filter((d) => d.sanada) };
}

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
      const { noTitulo, conceitos, ponte, principal } = ligacao(idx, estrutura, assunto);
      const citam = daqui.filter((i) => citados(i.texto, estrutura).length);
      let grupo;
      let porque;
      let pontos;
      if (principal) {
        grupo = achados(assunto, CLINICA).length ? 'clinica' : 'base';
        porque = noTitulo.length ? '' : `Trata de ${conceitos.slice(0, 2).map((x) => idx.conceitos.get(x).nome.toLowerCase()).join('; ')}`;
        pontos = 100 + 10 * noTitulo.length + 5 * conceitos.length;
      } else if (ponte) {
        [grupo, porque, pontos] = ['conexoes', ponte.motivo, 50];
      } else if (citam.length) {
        const termo = citados(citam[0].texto, estrutura)[0];
        [grupo, porque, pontos] = ['conexoes', `${citam.length === 1 ? 'Uma anotação sua cita' : `${citam.length} anotações suas citam`} “${termo}”`, 20];
      } else continue;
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
  const conta = (tipo) => ligados.filter((i) => i.tipo === tipo).length;
  return {
    assuntos,
    soltos,
    cadeiras: [...new Set(assuntos.map((a) => a.cadeiraId))],
    totais: { assuntos: assuntos.length, duvidas: duvidasDe(idx, m, [estrutura]).abertas.length, materiais: conta('material'), cartoes: conta('cartao') },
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
