// Períodos novos do curso (ex.: 2M): módulos, cadeiras e assuntos que ainda
// não têm aula marcada. Vêm do arquivo do período (data/curriculo/*.json,
// chave "estrutura") e entram na planilha UMA vez, na próxima entrada da
// Catarina. A linha "estrutura | <período>" da aba Config marca que já foi:
// depois disso ela pode renomear ou apagar à vontade, que nada volta.
// As datas não vêm daqui: as aulas entram quando sair o cronograma dela.

export const PERIODOS = [{ periodo: '2M', url: 'data/curriculo/morfo2-2m.json' }];

const ROMANOS = { i: '1', ii: '2', iii: '3', iv: '4' };
const chave = (s) => String(s ?? '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim()
  .split(' ').map((p) => ROMANOS[p] ?? p).join(' ');

/** O período já entrou nesta planilha? */
export const periodoCriado = (abas, periodo) =>
  (abas.Config ?? []).some((l) => String(l.grupo).trim().toLowerCase() === 'estrutura' && String(l.chave).trim() === periodo);

/**
 * Linhas que faltam para o período existir: { Modulos, Cadeiras, Assuntos, Config }.
 * O que ela já criou com o mesmo nome é aproveitado (não duplica), e uma
 * gravação interrompida no meio continua de onde parou.
 */
export function linhasDoPeriodo(estrutura, abas, { versao = '', hoje = '' } = {}) {
  const { periodo } = estrutura;
  if (periodoCriado(abas, periodo)) return null;
  const novas = { Modulos: [], Cadeiras: [], Assuntos: [], Config: [] };
  const idModulo = new Map();
  for (const mod of estrutura.modulos) {
    const ja = (abas.Modulos ?? []).find((x) => String(x.periodo).trim() === periodo && (x.id === mod.id || chave(x.nome) === chave(mod.nome)));
    idModulo.set(mod.id, ja?.id ?? mod.id);
    if (!ja) novas.Modulos.push({ tipo: '', ...mod });
  }
  const idCadeira = new Map();
  for (const c of estrutura.cadeiras) {
    const modulo = idModulo.get(c.modulo_id);
    const ja = (abas.Cadeiras ?? []).find((x) => x.id === c.id || (x.modulo_id === modulo && chave(x.nome) === chave(c.nome)));
    idCadeira.set(c.id, ja?.id ?? c.id);
    if (!ja) novas.Cadeiras.push({ ...c, modulo_id: modulo });
  }
  for (const a of estrutura.assuntos) {
    const cadeira = idCadeira.get(a.cadeira_id);
    const ja = (abas.Assuntos ?? []).some((x) => x.id === a.id || (x.cadeira_id === cadeira && chave(x.assunto) === chave(a.assunto)));
    if (!ja) novas.Assuntos.push({ ...a, cadeira_id: cadeira, cadeira_secundaria: '', criado: hoje, obs: '', conceitos: '' });
  }
  novas.Config.push({ grupo: 'estrutura', chave: periodo, valor: versao, obs: 'Período criado pelo Código M. Não apague: sem esta linha, os módulos e assuntos do período são criados de novo.' });
  return novas;
}

/** Cria na planilha (ou na simulação) os períodos que faltam e completa `abas`. */
export async function criarPeriodos(abas, adaptador, { hoje, ler = lerArquivo } = {}) {
  for (const p of PERIODOS) {
    if (periodoCriado(abas, p.periodo)) continue;
    try {
      const { versao, estrutura } = await ler(p.url);
      const novas = linhasDoPeriodo(estrutura, abas, { versao, hoje });
      // A Config vai por último: só marca como pronto depois de gravar o resto
      for (const aba of ['Modulos', 'Cadeiras', 'Assuntos', 'Config']) {
        if (!novas[aba].length) continue;
        await adaptador.adicionarLinhas(aba, novas[aba]);
        (abas[aba] ??= []).push(...novas[aba]);
      }
    } catch (e) {
      console.warn(`Não deu para criar o período ${p.periodo}:`, e.message);
    }
  }
}

async function lerArquivo(url) {
  const r = await fetch(url, { cache: 'no-cache' });
  if (!r.ok) throw new Error(`arquivo indisponível (${r.status})`);
  return r.json();
}
