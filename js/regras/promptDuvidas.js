// Texto para levar as dúvidas em aberto a uma IA (ChatGPT, Claude, Gemini…):
// lista organizada por cadeira e assunto + o pedido de como responder, no
// formato que o Código M mostra bem (negrito, itálico, listas com •).

/**
 * @param {Array<{id, pergunta, tentativa?, motivo?, cadeira, assunto}>} duvidas (cadeira já com o nome)
 * @param {{curso?: string, instituicao?: string}} [quem]
 */
export function promptDuvidas(duvidas, { curso = 'Medicina, 1º período', instituicao = 'UPE' } = {}) {
  const grupos = new Map();
  for (const d of duvidas) {
    const chave = `${d.cadeira || 'Geral'}|${d.assunto || 'Sem assunto'}`;
    if (!grupos.has(chave)) grupos.set(chave, []);
    grupos.get(chave).push(d);
  }
  let n = 0;
  const lista = [...grupos.entries()]
    .map(([chave, ds]) => {
      const [cadeira, assunto] = chave.split('|');
      return `### ${cadeira} › ${assunto}\n${ds
        .map((d) => {
          n += 1;
          return `${n}. [${d.id}] ${d.pergunta.trim()}${d.tentativa ? `\n   Minha tentativa (sem consultar): ${d.tentativa.trim()}` : ''}${d.motivo ? `\n   Motivo: ${d.motivo}` : ''}`;
        })
        .join('\n')}`;
    })
    .join('\n\n');

  return `Sou estudante de ${curso} (${instituicao}). Abaixo estão ${duvidas.length} dúvida(s) em aberto, organizadas por cadeira e assunto. Responda cada uma separadamente, na mesma ordem, começando pelo código entre colchetes (ex.: [D-abc123]) para eu colar cada resposta no lugar certo.

Para CADA dúvida, use exatamente este formato:

**[código] Pergunta resumida**
**Resposta objetiva:** 1 a 3 frases que respondem direto.
**Explicando melhor:** a explicação completa, do conceito ao mecanismo e à aplicação clínica, em parágrafos curtos ou lista com •. Se eu mandei uma tentativa, diga o que estava certo e o que corrigir.
**Como cai em prova:** como o tema costuma aparecer nas provas da ${instituicao}, no ENAMED e em provas de Residência (tipo de pergunta, pegadinhas, o que mais cobram). Se não tiver certeza de que caiu, diga "padrão provável" em vez de inventar uma prova.
**Fontes:** 1 a 3 referências conferíveis: artigos do PubMed (título, revista, ano e PMID) e livros-texto de referência (autor, título, edição e capítulo). Se eu tiver livros no Google Drive ligados a você, prefira-os. Nunca invente referência: se não tiver uma, diga.

Regras de diagramação (vou colar no Código M, que mostra só texto simples):
• use **negrito**, *itálico* e listas com • ; nada de tabelas, títulos com #, emojis ou blocos de código;
• no máximo uma página por dúvida (até ~350 palavras);
• frases curtas, termos técnicos em português com o original entre parênteses quando ajudar.

${lista}`;
}
