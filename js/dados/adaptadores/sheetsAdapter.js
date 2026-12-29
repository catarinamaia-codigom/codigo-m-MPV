// Adaptador da PLANILHA GOOGLE: lê e grava direto na planilha da Catarina
// pela API do Google Sheets (gratuita), com o token do login Google feito
// no próprio navegador. Nenhum servidor intermediário.
//
// Entrega as abas no mesmo formato do JsonAdapter:
// { NomeDaAba: [ {coluna: valor}, ... ] } — por isso as telas não mudam.

/** Abas da planilha e suas colunas (a 1ª linha de cada aba é este cabeçalho). */
export const COLUNAS = {
  Config: ['grupo', 'chave', 'valor', 'obs'],
  Modulos: ['id', 'periodo', 'nome', 'ordem', 'tipo'],
  Cadeiras: ['id', 'modulo_id', 'nome', 'ordem'],
  Aulas: ['id', 'data', 'inicio', 'fim', 'cadeira_id', 'assunto', 'tipo', 'turma', 'local', 'professor', 'aconteceu', 'presente'],
  Avaliacoes: ['id', 'data', 'hora', 'fim', 'cadeira_id', 'titulo', 'tipo', 'conteudo', 'turma', 'local', 'obs', 'link', 'vale', 'nota', 'entrega'],
  Estudos: ['id', 'data', 'inicio', 'fim', 'cadeira_id', 'assunto', 'atividade', 'feito', 'tipo', 'obs', 'avaliacao_id'],
  Pendencias: ['id', 'descricao', 'cadeira_id', 'prazo', 'status', 'prioridade'],
  Feriados: ['data', 'nome'],
  // Etapa 3 — estudo ativo
  // questao_id: dúvida criada ao errar uma questão do banco (abre "Rever questão")
  // aula_id…conceitos (método): aula e sessão onde nasceu, minuto do áudio, fila (lacuna/conceito/aprofundamento/curiosidade),
  // prioridade (independente do status = andamento: Aberta / Em estudo / Sanada), cartão ligado e conceitos confirmados
  Duvidas: ['id', 'criada', 'cadeira_id', 'assunto', 'pergunta', 'motivo', 'tentativa', 'resposta', 'fonte', 'link', 'status', 'sanada_em', 'imagem', 'material_id', 'assuntos_extra', 'questao_id',
    'aula_id', 'sessao_id', 'audio_ms', 'fila', 'prioridade', 'cartao_id', 'conceitos'],
  // banco…tema: questões resolvidas no banco de questões (Mediciner)
  // momento…sessao_id (método): cada linha é UMA resolução deliberada (conta 1); captura_id liga as tentativas da mesma questão
  Questoes: ['id', 'data', 'cadeira_id', 'assunto', 'fonte', 'resultado', 'confianca', 'motivos', 'obs', 'imagem', 'banco', 'banco_id', 'origem', 'banca', 'ano', 'caderno', 'marcada', 'gabarito', 'tempo_s', 'tema',
    'momento', 'finalidade', 'formato', 'captura_id', 'resposta', 'correcao', 'sessao_id', 'enunciado', 'alternativas'],
  Notas: ['id', 'cadeira_id', 'avaliacao_id', 'nome', 'vale', 'peso', 'nota', 'bonus', 'obs'],
  // aula_ids…conceitos (método): aulas ligadas (um arquivo, vários vínculos), proveniência (professor/estudante/fornecedor/IA),
  // localização (página, minuto, "caderno 1, p. 18"), conferido, originais citados, slide de que é a versão anotada
  // compartilhar: vazio = as convidadas veem (regra); "nao" = só a Catarina
  Materiais: ['id', 'criado', 'cadeira_id', 'assunto', 'tipo', 'titulo', 'link', 'origem', 'copiado', 'obs', 'drive_id', 'hash', 'nome_original', 'autor', 'avaliacao_id', 'assuntos_extra', 'status',
    'aula_ids', 'proveniencia', 'localizacao', 'conferido', 'originais', 'anotado_de', 'sessao_id', 'conceitos', 'compartilhar'],
  Cartoes: ['id', 'criado', 'cadeira_id', 'assunto', 'frente', 'verso', 'fonte', 'origem', 'vence', 'estabilidade', 'dificuldade', 'revisoes', 'lapsos', 'ultima', 'imagem_frente', 'imagem_verso', 'anki_id', 'duvida_id', 'erro', 'erro_conserto', 'erro_em', 'suspenso'],
  Revisoes: ['data', 'cartao_id', 'nota', 'intervalo'],
  // planilha_id e aceite_em: só para alunas (preenchidos pelo portal)
  // limite_questoes: respostas por mês no banco de questões (vazio = 20); banco_aluno: código dela na Mediciner (o script cria)
  Convites: ['email', 'convidado_em', 'papel', 'status', 'obs', 'nome', 'sigla', 'planilha_id', 'aceite_em', 'limite_questoes', 'banco_aluno'],
  // Assuntos criados à mão e ligação com uma 2ª cadeira (atalho)
  // conceitos: conexões confirmadas ("id") ou rejeitadas ("!id") pela Catarina neste assunto
  Assuntos: ['id', 'cadeira_id', 'assunto', 'cadeira_secundaria', 'criado', 'obs', 'conceitos'],
  // Cópia das questões do banco que ela errou (só depois de resolvidas), para rever sem gastar cota
  BancoErros: ['id', 'questao_id', 'banco_id', 'criado', 'dados'],
  // ── Método Código M (Planejar · Aula · Estudar · Revisar) ──
  // Ponto de continuidade: o que estava fazendo, o registro em edição e a próxima ação
  Sessoes: ['id', 'momento', 'estado', 'cadeira_id', 'assunto', 'aula_id', 'estudo_id', 'objetivo', 'registro_id', 'proxima_acao', 'proxima_data', 'audio_material_id', 'criada', 'atualizada', 'obs'],
  // Produção autoral (resumativo, caso clínico): etapas do roteiro em JSON, fontes (ids de materiais)
  Producoes: ['id', 'criada', 'atualizada', 'cadeira_id', 'assunto', 'tipo', 'titulo', 'etapas', 'material_id', 'fontes', 'sessao_id', 'estado', 'roteiro', 'conceitos', 'obs'],
  // Questões guardadas para resolver (print, prova antiga, PDF, própria, tutor): NÃO contam no total
  // assuntos_extra: a mesma questão ligada a mais de um assunto (ex.: olho e orelha)
  Capturas: ['id', 'criada', 'cadeira_id', 'assunto', 'aula_id', 'origem', 'prova', 'pagina', 'numero', 'enunciado', 'imagem', 'alternativas', 'gabarito', 'comentario', 'material_id', 'banco_id', 'obs', 'status', 'assuntos_extra'],
  // Retomadas e outras atividades do método (tutor, caso, pergunta ativa…): momento, finalidade e formato separados
  Atividades: ['id', 'data', 'momento', 'finalidade', 'formato', 'cadeira_id', 'assunto', 'ref_aba', 'ref_id', 'resultado', 'confianca', 'motivo', 'sessao_id', 'inicio', 'fim', 'obs'],
  // Notas rápidas do assunto/cadeira, de um material (local = página do slide ou minuto do vídeo) ou da aula
  Anotacoes: ['id', 'criada', 'atualizada', 'cadeira_id', 'assunto', 'texto', 'ref_aba', 'ref_id', 'local', 'status'],
  Amigos: ['id', 'nome', 'criado', 'atualizado', 'notas', 'status'],
};
export const ABAS = Object.keys(COLUNAS);
/** Abas grandes, lidas só quando precisa (não pesam na abertura do site). */
export const ABAS_SOB_DEMANDA = ['BancoErros'];
const ABAS_LIDAS = ABAS.filter((a) => !ABAS_SOB_DEMANDA.includes(a));

/** Abas que NÃO recebem os dados de exemplo do JSON (começam vazias na planilha). */
const ABAS_SEM_EXEMPLO = ['Estudos', 'Pendencias', 'Duvidas', 'Questoes', 'Notas', 'Materiais', 'Cartoes', 'Revisoes', 'Convites', 'Assuntos', 'BancoErros', 'Sessoes', 'Producoes', 'Capturas', 'Atividades', 'Anotacoes', 'Amigos'];

const API = 'https://sheets.googleapis.com/v4/spreadsheets';

export class ErroLogin extends Error {}

// Convidados com acesso só de leitura: a planilha já está pronta, segue lendo.
const somenteLeitura = (e) => {
  if (!/só de leitura/.test(e.message)) throw e;
};

/**
 * Converte o retorno da API do Sheets (lista de linhas, a 1ª é o cabeçalho)
 * em lista de objetos. Linhas totalmente vazias são ignoradas.
 * Exemplo: [["id","nome"],["1","Ana"]] -> [{id:"1", nome:"Ana"}]
 */
export function linhasParaObjetos(valores) {
  if (!Array.isArray(valores) || valores.length === 0) return [];
  const [cabecalho, ...linhas] = valores;
  const colunas = cabecalho.map((c) => String(c ?? '').trim());
  return linhas
    .filter((linha) => linha.some((v) => String(v ?? '').trim() !== ''))
    .map((linha) => Object.fromEntries(colunas.map((c, i) => [c, linha[i] ?? ''])));
}

/** Objeto -> linha, na ordem do cabeçalho. Valores ausentes viram "". */
export function objetoParaLinha(cabecalho, objeto) {
  return cabecalho.map((c) => {
    const v = objeto[String(c).trim()];
    if (v === true) return 'TRUE';
    if (v === false) return 'FALSE';
    return v ?? '';
  });
}

/** 0 -> A, 25 -> Z, 26 -> AA */
export function letraColuna(indice) {
  let s = '';
  for (let n = indice + 1; n > 0; n = Math.floor((n - 1) / 26)) s = String.fromCharCode(65 + ((n - 1) % 26)) + s;
  return s;
}

/**
 * Dados iniciais da planilha a partir das abas do JSON:
 * { Aba: [cabecalho, ...linhas] }. Estudos e Pendências começam vazias.
 */
export function montarSemente(abasJson) {
  const semente = {};
  for (const aba of ABAS) {
    const cab = COLUNAS[aba];
    const linhas = ABAS_SEM_EXEMPLO.includes(aba) ? [] : (abasJson[aba] ?? []).map((o) => objetoParaLinha(cab, o));
    semente[aba] = [cab, ...linhas];
  }
  return semente;
}

const aspas = (aba) => `'${aba.replace(/'/g, "''")}'`;

export class SheetsAdapter {
  /**
   * @param {object} opcoes
   * @param {string} opcoes.planilhaId
   * @param {() => string|null} opcoes.obterToken  token OAuth atual (ou null)
   * @param {typeof fetch} [opcoes.fetch]          injetável para testes
   */
  constructor({ planilhaId, obterToken, fetch: f }) {
    this.planilhaId = planilhaId;
    this.obterToken = obterToken;
    this.fetch = f ?? ((...a) => fetch(...a));
    this.modo = 'planilha';
  }

  get url() {
    return `https://docs.google.com/spreadsheets/d/${this.planilhaId}/edit`;
  }

  async req(caminho, { method = 'GET', body } = {}) {
    const token = this.obterToken();
    if (!token) throw new ErroLogin('Entre com Google para acessar a planilha.');
    const resp = await this.fetch(`${API}/${this.planilhaId}${caminho}`, {
      method,
      headers: { Authorization: `Bearer ${token}`, ...(body ? { 'Content-Type': 'application/json' } : {}) },
      body: body ? JSON.stringify(body) : undefined,
    });
    if (resp.status === 401) throw new ErroLogin('O login expirou. Entre com Google de novo.');
    if (resp.status === 403 && method !== 'GET') {
      throw new Error('Sua conta tem acesso só de leitura ao Código M: não dá para gravar.');
    }
    if (resp.status === 403 || resp.status === 404) {
      const e = new ErroLogin('Esta conta Google não tem acesso à planilha do Código M. Entre com a conta dona da planilha.');
      e.semAcesso = true; // quem não é a dona pode entrar como aluna pelo portal
      throw e;
    }
    if (!resp.ok) {
      let msg = '';
      try {
        msg = (await resp.json())?.error?.message ?? '';
      } catch {
        /* sem corpo */
      }
      throw new Error(`Erro na planilha (${resp.status}) ${msg}`.trim());
    }
    return resp.json();
  }

  /**
   * Garante que todas as abas existem. Na primeira vez (aba Config vazia),
   * preenche a planilha com a semente (horário importado do PDF etc.).
   * @param {() => Promise<object>} obterSemente  só é chamada se precisar
   * @returns {Promise<boolean>} true se a planilha foi preenchida agora
   */
  async garantirEstrutura(obterSemente) {
    const meta = await this.req('?fields=sheets.properties(sheetId,title)');
    const existentes = meta.sheets.map((s) => s.properties);
    const titulos = existentes.map((p) => p.title);
    const faltando = ABAS.filter((a) => !titulos.includes(a));
    const pedidos = [];

    // Planilha nova: a aba padrão ("Página1") vira a primeira aba do Código M
    if (faltando.length === ABAS.length && existentes.length === 1) {
      pedidos.push({
        updateSheetProperties: { properties: { sheetId: existentes[0].sheetId, title: faltando[0] }, fields: 'title' },
      });
      pedidos.push({
        updateSpreadsheetProperties: { properties: { locale: 'pt_BR', timeZone: 'America/Recife' }, fields: 'locale,timeZone' },
      });
      faltando.shift();
    }
    for (const aba of faltando) pedidos.push({ addSheet: { properties: { title: aba } } });
    if (pedidos.length) await this.req(':batchUpdate', { method: 'POST', body: { requests: pedidos } }).catch(somenteLeitura);

    // Lê a 1ª linha (cabeçalho) de todas as abas
    const ranges = ABAS.map((a) => `ranges=${encodeURIComponent(`${aspas(a)}!1:1`)}`).join('&');
    const { valueRanges } = await this.req(`/values:batchGet?${ranges}`);
    const cabecalhos = valueRanges.map((vr) => (vr.values?.[0] ?? []).map((c) => String(c ?? '').trim()));
    const vazias = ABAS.filter((_, i) => !cabecalhos[i].some(Boolean));

    // Abas antigas ganham, no fim do cabeçalho, as colunas novas do Código M
    const colunasNovas = ABAS.flatMap((aba, i) => {
      const cab = cabecalhos[i];
      if (!cab.some(Boolean)) return [];
      const faltam = COLUNAS[aba].filter((c) => !cab.includes(c));
      return faltam.length ? [{ range: `${aspas(aba)}!${letraColuna(cab.length)}1`, values: [faltam] }] : [];
    });
    // A grade da aba precisa ter colunas suficientes (abas novas nascem com 26; a API recusa escrever além)
    const precisa = Object.fromEntries(ABAS.map((aba, i) => {
      const cab = cabecalhos[i];
      const extra = cab.some(Boolean) ? COLUNAS[aba].filter((c) => !cab.includes(c)).length : 0;
      return [aba, Math.max(cab.length + extra, cab.some(Boolean) ? 0 : COLUNAS[aba].length)];
    }));
    const grades = (await this.req('?fields=sheets.properties(sheetId,title,gridProperties.columnCount)')).sheets.map((s) => s.properties);
    const alargar = grades
      .filter((p) => (precisa[p.title] ?? 0) > (p.gridProperties?.columnCount ?? 0))
      .map((p) => ({ appendDimension: { sheetId: p.sheetId, dimension: 'COLUMNS', length: precisa[p.title] - (p.gridProperties?.columnCount ?? 0) } }));
    if (alargar.length) await this.req(':batchUpdate', { method: 'POST', body: { requests: alargar } }).catch(somenteLeitura);

    if (colunasNovas.length) {
      await this.req('/values:batchUpdate', { method: 'POST', body: { valueInputOption: 'RAW', data: colunasNovas } }).catch(somenteLeitura);
    }
    if (!vazias.length) return false;

    const primeiraVez = vazias.includes('Config');
    const semente = primeiraVez ? await obterSemente() : null;
    const data = vazias.map((aba) => ({
      range: `${aspas(aba)}!A1`,
      values: primeiraVez ? semente[aba] : [COLUNAS[aba]],
    }));
    await this.req('/values:batchUpdate', { method: 'POST', body: { valueInputOption: 'RAW', data } });

    // Cabeçalho em negrito e congelado nas abas preenchidas agora
    const props = (await this.req('?fields=sheets.properties(sheetId,title)')).sheets.map((s) => s.properties);
    const formato = props
      .filter((p) => vazias.includes(p.title))
      .flatMap((p) => [
        {
          repeatCell: {
            range: { sheetId: p.sheetId, startRowIndex: 0, endRowIndex: 1 },
            cell: { userEnteredFormat: { textFormat: { bold: true } } },
            fields: 'userEnteredFormat.textFormat.bold',
          },
        },
        { updateSheetProperties: { properties: { sheetId: p.sheetId, gridProperties: { frozenRowCount: 1 } }, fields: 'gridProperties.frozenRowCount' } },
      ]);
    if (formato.length) await this.req(':batchUpdate', { method: 'POST', body: { requests: formato } });
    return primeiraVez;
  }

  /** Lê só algumas abas (ex.: a planilha de uma aluna convidada). Abas que não existem voltam vazias. */
  async lerAbasLista(lista) {
    const meta = await this.req('?fields=sheets.properties(title)');
    const existentes = new Set(meta.sheets.map((x) => x.properties.title));
    const presentes = lista.filter((a) => existentes.has(a));
    const abas = Object.fromEntries(lista.map((a) => [a, []]));
    if (!presentes.length) return abas;
    const ranges = presentes.map((a) => `ranges=${encodeURIComponent(aspas(a))}`).join('&');
    const { valueRanges } = await this.req(`/values:batchGet?${ranges}`);
    valueRanges.forEach((vr, i) => (abas[presentes[i]] = linhasParaObjetos(vr.values)));
    return abas;
  }

  /** Lê todas as abas (menos as lidas sob demanda, como BancoErros). */
  async lerAbas() {
    const ranges = ABAS_LIDAS.map((a) => `ranges=${encodeURIComponent(aspas(a))}`).join('&');
    const { valueRanges } = await this.req(`/values:batchGet?${ranges}`);
    const abas = {};
    valueRanges.forEach((vr, i) => (abas[ABAS_LIDAS[i]] = linhasParaObjetos(vr.values)));
    return abas;
  }

  /** Acrescenta uma linha no fim da aba (colunas pelo cabeçalho da própria aba). */
  async adicionarLinha(aba, objeto) {
    const cab = (await this.req(`/values/${encodeURIComponent(`${aspas(aba)}!1:1`)}`)).values?.[0] ?? COLUNAS[aba];
    const linha = objetoParaLinha(cab, objeto);
    await this.req(
      `/values/${encodeURIComponent(`${aspas(aba)}!A1`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      { method: 'POST', body: { values: [linha] } }
    );
  }

  /** Acrescenta várias linhas de uma vez (importações). */
  async adicionarLinhas(aba, objetos) {
    if (!objetos.length) return;
    const cab = (await this.req(`/values/${encodeURIComponent(`${aspas(aba)}!1:1`)}`)).values?.[0] ?? COLUNAS[aba];
    await this.req(
      `/values/${encodeURIComponent(`${aspas(aba)}!A1`)}:append?valueInputOption=RAW&insertDataOption=INSERT_ROWS`,
      { method: 'POST', body: { values: objetos.map((o) => objetoParaLinha(cab, o)) } }
    );
  }

  /** Altera campos da linha cujo "id" (ou outra coluna-chave, ex.: email) é o informado. */
  async atualizarLinha(aba, id, campos, { chave = 'id' } = {}) {
    const { values = [] } = await this.req(`/values/${encodeURIComponent(aspas(aba))}`);
    const [cab = [], ...linhas] = values;
    const colId = cab.indexOf(chave);
    const idx = linhas.findIndex((l) => String(l[colId] ?? '') === String(id));
    if (colId < 0 || idx < 0) throw new Error(`Não encontrei "${id}" na aba ${aba}. Recarregue a página.`);
    const linhaPlanilha = idx + 2; // +1 do cabeçalho, +1 porque começa em 1
    const data = Object.entries(campos).map(([coluna, valor]) => {
      const c = cab.indexOf(coluna);
      if (c < 0) throw new Error(`A aba ${aba} não tem a coluna "${coluna}".`);
      return { range: `${aspas(aba)}!${letraColuna(c)}${linhaPlanilha}`, values: [objetoParaLinha([coluna], campos)] };
    });
    await this.req('/values:batchUpdate', { method: 'POST', body: { valueInputOption: 'RAW', data } });
  }

  /**
   * Várias linhas de uma aba numa só leitura e numa só gravação
   * (ex.: renomear um assunto em todas as aulas). mudancas: [{id, campos}]
   */
  async atualizarVarias(aba, mudancas) {
    if (!mudancas.length) return;
    const { values = [] } = await this.req(`/values/${encodeURIComponent(aspas(aba))}`);
    const [cab = [], ...linhas] = values;
    const colId = cab.indexOf('id');
    const data = mudancas.flatMap(({ id, campos }) => {
      const idx = linhas.findIndex((l) => String(l[colId] ?? '') === String(id));
      if (colId < 0 || idx < 0) throw new Error(`Não encontrei "${id}" na aba ${aba}. Recarregue a página.`);
      return Object.keys(campos).map((coluna) => {
        const c = cab.indexOf(coluna);
        if (c < 0) throw new Error(`A aba ${aba} não tem a coluna "${coluna}".`);
        return { range: `${aspas(aba)}!${letraColuna(c)}${idx + 2}`, values: [objetoParaLinha([coluna], campos)] };
      });
    });
    await this.req('/values:batchUpdate', { method: 'POST', body: { valueInputOption: 'RAW', data } });
  }
}
