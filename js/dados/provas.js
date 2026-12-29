// Provas antigas (ex.: Prova Integrada) no banco de questões. O texto das
// provas NÃO fica no site, que é público: cada prova é um arquivo .json numa
// pasta do Drive da Catarina. Na próxima entrada dela, as questões do arquivo
// viram linhas da aba Capturas, UMA vez (marca: Config, grupo "prova", chave
// = id do arquivo). Prova nova = mais um arquivo na pasta, sem mexer no site.

import { gravarAtalhos } from './normalizar.js';

const txt = (v) => String(v ?? '').trim();
const jaEntrou = (abas, arquivoId) => (abas.Config ?? []).some((l) => txt(l.grupo).toLowerCase() === 'prova' && txt(l.chave) === arquivoId);

/** Questões do arquivo que ainda não estão na planilha, no assunto certo mesmo que ela o tenha renomeado ou movido. */
export function linhasDaProva(arquivo, abas, { hoje = '' } = {}) {
  const existentes = new Set((abas.Capturas ?? []).map((c) => txt(c.id)));
  const onde = (a) => {
    const atual = (abas.Assuntos ?? []).find((x) => txt(x.id) === a.id);
    return { cadeiraId: txt(atual?.cadeira_id) || a.cadeira_id, assunto: txt(atual?.assunto) || a.assunto };
  };
  return arquivo.questoes.filter((q) => !existentes.has(q.id)).map((q) => {
    const [principal, ...outros] = q.assuntos.map(onde);
    return {
      id: q.id, criada: hoje, cadeira_id: principal.cadeiraId, assunto: principal.assunto, origem: 'Prova antiga', prova: q.prova, numero: q.numero,
      enunciado: q.enunciado, imagem: q.imagem, alternativas: q.alternativas.join('\n'), gabarito: q.gabarito, comentario: q.comentario, obs: q.obs,
      assuntos_extra: gravarAtalhos(outros),
    };
  });
}

/**
 * Importa as provas novas da pasta. Devolve quantas questões entraram.
 * @param {{listar: () => Promise<Array<{id, name}>>, ler: (id: string) => Promise<object>}} fonte
 */
export async function importarProvas(abas, adaptador, { hoje, listar, ler }) {
  let total = 0;
  for (const f of await listar()) {
    if (!/\.json$/i.test(f.name) || jaEntrou(abas, f.id)) continue;
    try {
      const arquivo = await ler(f.id);
      if (arquivo?.formato !== 'codigo-m-prova') continue;
      const linhas = linhasDaProva(arquivo, abas, { hoje });
      const marca = { grupo: 'prova', chave: f.id, valor: arquivo.prova, obs: 'Prova já importada para o banco de questões. Não apague: sem esta linha, as questões excluídas voltam.' };
      // A marca vai por último: uma gravação interrompida continua na próxima entrada
      for (const [aba, novas] of [['Capturas', linhas], ['Config', [marca]]]) {
        if (!novas.length) continue;
        await adaptador.adicionarLinhas(aba, novas);
        (abas[aba] ??= []).push(...novas);
      }
      total += linhas.length;
    } catch (e) {
      console.warn(`Não deu para importar a prova ${f.name}:`, e.message);
    }
  }
  return total;
}
