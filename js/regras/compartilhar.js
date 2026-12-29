// Compartilhar materiais: por regra, todo material aparece para as pessoas
// convidadas. A Catarina pode deixar um deles só para ela (coluna
// "compartilhar" = "nao" na aba Materiais; vazio = compartilhado).
// O portal das alunas aplica a mesma regra (ferramentas/caixa-de-envio.gs).

/** Valor da planilha -> true se o material é só da Catarina. */
export const ehPrivado = (valor) => /^n[aã]o$/i.test(String(valor ?? '').trim());

/**
 * Modelo como uma convidada pode ver: sem os materiais só da Catarina (nem o
 * mesmo link repetido numa avaliação). O que ela mesma enviou continua dela.
 * Muda o próprio modelo e o devolve.
 */
export function esconderPrivados(m, { papel, sigla = '' }) {
  if (papel === 'dona') return m;
  const some = (x) => x.privado && !(x.autor && x.autor.toUpperCase() === sigla.toUpperCase());
  const links = new Set([...m.materiais, ...m.materiaisAExcluir].filter((x) => some(x) && x.link).map((x) => x.link));
  m.materiais = m.materiais.filter((x) => !some(x));
  m.materiaisAExcluir = m.materiaisAExcluir.filter((x) => !some(x));
  for (const a of m.avaliacoes) if (links.has(a.link)) a.link = '';
  return m;
}

/** Alunas que perdem (ou recuperam) o acesso ao arquivo: as ativas, menos quem o enviou. */
export const alunasDoArquivo = (m, x) =>
  m.convites.filter((c) => c.papel === 'aluna' && c.email && !/revogad|removid|cancelad/i.test(c.status)
    && !(x.autor && x.autor.toUpperCase() === String(c.sigla).toUpperCase()));
