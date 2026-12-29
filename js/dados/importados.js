// Materiais copiados de outro drive para o Drive da Catarina (ex.: o que os
// veteranos passaram). Cada cópia já está na pasta certa e traz tudo no nome:
//   [2M] [Resumo] [Anatomia] [Telencefalo] [29-12-2026] [DRIVE Pedro] [Título].pdf
// Na entrada dela, as cópias que ainda não estão na aba Materiais viram linhas.
// A Config guarda até onde já foi ("importacao | DRIVE Pedro | data"): o que ela
// apagar ou renomear depois não volta, e cópias novas entram sozinhas.
// Os nomes dos arquivos ficam só no Drive: nada deles está neste repositório.

import { semAcentos } from '../util/texto.js';
import { listar } from './drive.js';

export const MARCAS = ['DRIVE Pedro'];

const chave = (s) => semAcentos(s).toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim();

/** Lê o nome de uma cópia marcada; null se não segue o padrão. */
export function lerNome(nome, marca) {
  const m = String(nome).match(/^\[([^\]]*)\] \[([^\]]*)\] \[([^\]]*)\] \[([^\]]*)\] \[(\d\d)-(\d\d)-(\d{4})\] \[([^\]]*)\] \[([^\]]*)\]\.\w+$/);
  if (!m || m[8] !== marca) return null;
  return { periodo: m[1], tipo: m[2], cadeira: m[3], assunto: m[4], data: `${m[7]}-${m[6]}-${m[5]}`, titulo: m[9] };
}

/** Linhas da aba Materiais para as cópias que ainda não estão lá. Função pura. */
export function linhasDosImportados(arquivos, abas, marca) {
  const ja = new Set((abas.Materiais ?? []).flatMap((x) => [String(x.drive_id ?? '').trim(), String(x.id ?? '').trim()]));
  const tipos = (abas.Config ?? []).filter((l) => String(l.grupo).trim() === 'tipo_material').map((l) => String(l.chave).trim());
  const linhas = [];
  for (const a of arquivos) {
    const n = lerNome(a.name, marca);
    if (!n || ja.has(a.id) || ja.has(`M-${a.id}`)) continue;
    const modulos = new Set((abas.Modulos ?? []).filter((x) => String(x.periodo).trim() === n.periodo).map((x) => x.id));
    const cadeira = (abas.Cadeiras ?? []).find((x) => modulos.has(x.modulo_id) && chave(x.nome) === chave(n.cadeira));
    const assunto = cadeira && (abas.Assuntos ?? []).find((x) => x.cadeira_id === cadeira.id && chave(x.assunto) === chave(n.assunto));
    ja.add(a.id);
    linhas.push({
      id: `M-${a.id}`, criado: n.data, cadeira_id: cadeira?.id ?? '', assunto: assunto?.assunto ?? n.assunto,
      tipo: tipos.find((t) => chave(t) === chave(n.tipo)) ?? n.tipo, titulo: `[${marca}] ${n.titulo}`,
      link: a.webViewLink || `https://drive.google.com/file/d/${a.id}/view`, origem: 'Turma', copiado: 'TRUE',
      // Só ela vê, até compartilhar um a um. O drive_id fica em branco porque o script antigo do
      // portal libera para as alunas todo arquivo que o tem; o site lê o arquivo pelo id "M-<arquivo>".
      drive_id: '', nome_original: a.name, compartilhar: 'nao',
    });
  }
  return linhas;
}

/** Registra na planilha as cópias marcadas que faltam e completa `abas`. */
export async function importarMarcados(abas, adaptador, { procurar = listar } = {}) {
  for (const marca of MARCAS) {
    try {
      const config = (abas.Config ??= []).find((l) => String(l.grupo).trim() === 'importacao' && String(l.chave).trim() === marca);
      const desde = String(config?.valor ?? '').trim();
      // Só arquivos dela: um arquivo de outra pessoa com a marca no nome não entra
      const arquivos = await procurar(`name contains '${marca}' and 'me' in owners and trashed = false${desde ? ` and createdTime > '${desde}'` : ''}`);
      const lidos = arquivos.filter((a) => lerNome(a.name, marca));
      if (!lidos.length) continue;
      const linhas = linhasDosImportados(lidos, abas, marca);
      if (linhas.length) {
        await adaptador.adicionarLinhas('Materiais', linhas);
        (abas.Materiais ??= []).push(...linhas);
      }
      // Por último: se a gravação falhar, a próxima entrada tenta de novo sem duplicar
      const valor = lidos.map((a) => a.createdTime).sort().at(-1);
      if (config) {
        await adaptador.atualizarLinha('Config', marca, { valor }, { chave: 'chave' });
        config.valor = valor;
      } else {
        const linha = { grupo: 'importacao', chave: marca, valor, obs: 'Até onde o Código M já registrou as cópias com esta marca. Não apague: sem esta linha, materiais que você tirou voltam.' };
        await adaptador.adicionarLinhas('Config', [linha]);
        abas.Config.push(linha);
      }
    } catch (e) {
      console.warn(`Não deu para registrar os materiais [${marca}]:`, e.message);
    }
  }
}
