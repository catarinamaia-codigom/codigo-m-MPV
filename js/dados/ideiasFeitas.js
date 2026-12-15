// Ideias da aba Pendências que já foram feitas no Código M (conferidas no
// código). Na próxima entrada da Catarina, as que ainda estão abertas passam
// para "Feita" uma vez só; depois disso nada mais muda (se ela reabrir, fica
// aberta). Quando o código da ideia é conhecido, ele fica em IDEIAS_FEITAS;
// quando não, um trecho curto e único do texto fica em IDEIAS_FEITAS_TRECHOS.

import { semAcentos } from '../util/texto.js';

export const IDEIAS_FEITAS = [
  'IDEIA-mwdotgl4', // atividades de execução, tipos de material, atividades na cadeira, avaliação como assunto
  'IDEIA-mwdovr7e', // campo de observações (atividade, material, assunto)
  'IDEIA-mwdp2by1', // renomear/mudar assunto e cadeira (abas, pastas e arquivos) e cadeira secundária
  'IDEIA-mwigeogg', // celular: dúvidas e estudos recolhidos
  'IDEIA-mwih3r7r', // perguntas aleatórias de estudo ativo
  'IDEIA-mww3esct', // + assunto, + cadeira, zonas de interesse e atalhos
  'IDEIA-mwwev655', // editar data/cadeira da aula e atalho em outra cadeira
  'IDEIA-mwwuc3un', // dúvidas da cadeira com contagem de respondidas
  'IDEIA-mwwugzzn', // negrito, itálico, riscado e emojis
  'IDEIA-mwwx72ls', // + Dúvida durante a revisão dos cartões
  'IDEIA-mwwy53cs', // card de cartões do assunto (quantos, vezes, última) e revisar
  'IDEIA-mwxw7bpm', // menu lateral recolhível
  'IDEIA-mwxwgy5q', // gravar áudio da aula como material
  'IDEIA-mwxwk989', // várias dúvidas seguidas (modo aula)
  'IDEIA-mx41w6r8', // mudar o material de assunto (move no Drive)
  'IDEIA-mx3h4dcm', // trocar o nome "Método Catarina" para Flashcards (13/12)
];

/** Trechos do texto das ideias feitas em 13/12/2026 (comparados sem acento, maiúscula ou pontuação). */
export const IDEIAS_FEITAS_TRECHOS = [
  'observacoes dos materiais podem ser colapsadas', // observações recolhidas com indicador
  'que as observacoes escritas em um material aparecam', // idem, na página do assunto
  'trocar o nome metodo catarina para flashcards',
  'caso a gravacao falhe na hora de salvar', // gravação guardada no aparelho até subir
  'gravacao grande dando', // envio em partes, retomável
  'quero o botao entrar na aula em cada assunto',
  'nas questoes que eu possa copiar e colar tambem as alternativas',
  'que tenha um botao x para eu deletar alguma imagem colada',
  'para as duvidas ainda em aberto na aba duvidas criar um botao para me copiar', // copiar dúvidas para a IA
  'para questoes colocar', // registro rápido: certas, erradas e tempo total
  'quero comecar a computar as horas de aula',
  'que apareca nas pendencias a data que eu escrevi',
  // Fase 2 (14/12/2026)
  'adicionar um botao para erro no flshcard', // erro no flashcard, fora da fila, PDF
  'ter um local de observacoes ou notas rapidas', // notas rápidas do assunto e da cadeira
  'quando eu clico rever a questao eu veja a questao sem gabarito antes',
  'que eu possa fundir assuntos',
  'que eu possa selecionar varios materiais e clicar para baixar', // PDF único ou ZIP
  'ter na ba de materiais um jeito mais interessante', // busca por palavras e filtros
  'quando eu colocar responder duvida eu possa escolher o assunto principal', // + Geral -> Generalista
  'materiais anexado nas duvidas devem ficar em um subtopico',
  'quando eu estiver no modo aula poder anotar algumas notas associadas as paginas',
  // Fase 3 (15/12/2026): área de Estudar
  'que eu possa puxar e aumentar a proporcao do meu material', // puxador, painel ao lado/embaixo, foco
  'ter um modo de duvidas que eu ja va escrevendo a duvida e sanando', // dúvida rápida + cronômetro de 40 min
  'a area de estudo esta bem ruim', // modos: resumativo, dúvidas, flashcards, questões
  'adicionar mais tipos de estudo',
];

const normal = (t) => semAcentos(String(t ?? '')).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();
const MARCADAS = 'codigom.ideiasMarcadas'; // ideias já marcadas uma vez neste navegador

function jaMarcadas() {
  try {
    return new Set(JSON.parse(globalThis.localStorage?.getItem(MARCADAS) || '[]'));
  } catch {
    return new Set();
  }
}
/** Lembra que estas ideias já foram marcadas (se ela reabrir, não marca de novo). */
export function lembrarMarcadas(ids) {
  try {
    const s = jaMarcadas();
    ids.forEach((id) => s.add(id));
    globalThis.localStorage?.setItem(MARCADAS, JSON.stringify([...s]));
  } catch {
    /* sem armazenamento: tudo bem */
  }
}

/** A ideia (pela descrição) já foi feita? */
export function ideiaFeitaPeloTexto(descricao) {
  const d = normal(descricao);
  return /^ideia\b/.test(d) && IDEIAS_FEITAS_TRECHOS.some((t) => d.includes(t));
}

/** Mudanças para a aba Pendências: as ideias feitas que ainda não estão como Feita. */
export function ideiasParaMarcar(pendencias = []) {
  const antes = jaMarcadas();
  return pendencias
    .filter((p) => {
      const id = String(p.id).trim();
      if (/^feit/i.test(String(p.status).trim()) || antes.has(id)) return false;
      return IDEIAS_FEITAS.includes(id) || ideiaFeitaPeloTexto(p.descricao);
    })
    .map((p) => ({ id: String(p.id).trim(), campos: { status: 'Feita' } }));
}
