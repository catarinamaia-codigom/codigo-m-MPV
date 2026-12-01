// Ideias da aba Pendências que já foram feitas no Código M (conferidas no
// código em 01/12/2026). Na próxima entrada da Catarina, as que ainda estão
// abertas passam para "Feita" uma vez só; depois disso nada mais muda.
// Só os códigos das ideias (IDEIA-…) ficam aqui, nunca o texto.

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
];

/** Mudanças para a aba Pendências: as ideias feitas que ainda não estão como Feita. */
export function ideiasParaMarcar(pendencias = []) {
  return pendencias
    .filter((p) => IDEIAS_FEITAS.includes(String(p.id).trim()) && !/^feit/i.test(String(p.status).trim()))
    .map((p) => ({ id: String(p.id).trim(), campos: { status: 'Feita' } }));
}
