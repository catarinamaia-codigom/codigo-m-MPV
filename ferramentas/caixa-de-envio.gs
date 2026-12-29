/**
 * Código M — Caixa de envio das colaboradoras e PORTAL DAS ALUNAS.
 *
 * Roda na conta da Catarina (Implantar › App da Web › Executar como: eu;
 * Quem pode acessar: Qualquer pessoa — o login é conferido aqui dentro).
 *
 * Colaboradora (aba Convites, papel "colaboradora"): só envia arquivos.
 *   O arquivo nasce NO DRIVE DA CATARINA (dona), com a sigla no nome, e
 *   entra na aba Materiais. Ela continua só com acesso de leitura.
 *
 * Aluna (papel "aluna", ex.: Carol no MVP): usa o Código M inteiro, mas
 *   NUNCA recebe a planilha da Catarina. Tudo passa por aqui:
 *   - lê o que é compartilhado (cadeiras, aulas, avaliações sem notas,
 *     materiais e os cartões que não vieram de dúvidas);
 *   - lê e grava os próprios dados numa planilha só dela, que fica no
 *     Drive da Catarina ("Código M - <nome> (aluna)"): estudos, pendências,
 *     dúvidas, questões, notas, cartões, revisões e as avaliações que criar;
 *   - nas linhas compartilhadas, só guarda campos pessoais (nota, entrega,
 *     presença, progresso dos cartões, "copiado") na aba Ajustes dela;
 *   - material que a Catarina marcou como "só eu" (coluna compartilhar =
 *     nao) não é enviado, e o acesso ao arquivo no Drive é retirado;
 *   - não existe ação de excluir: materiais não vão para a lixeira e a
 *     Catarina não perde nada;
 *   - os arquivos que ela envia ficam no Drive da Catarina (a dona);
 *   - as ideias dela vão para Pendências › Ideias da Catarina, com a sigla.
 *
 * Banco de questões (Mediciner), contratado pela Catarina: a chave da API
 *   fica guardada aqui, nas Propriedades do script (nunca no site, que é
 *   público). Listar e ver questões não gasta a cota; responder gasta 1 (é o
 *   que traz o gabarito). A aluna também usa, com LIMITE DE RESPOSTAS POR MÊS
 *   (coluna limite_questoes da aba Convites; vazio = 20), contado AQUI — o site
 *   não consegue passar do limite. Na Mediciner cada uma é um aluno diferente,
 *   com um código aleatório (sem nome nem e-mail).
 *
 * Gratuito do lado do Google: usa só Drive, Planilhas, UrlFetch e Cache.
 */

// ── Ajuste só se mudar de planilha, de pasta ou de login ─────────────
var PLANILHA_ID = '1GvvNTCEW-EBs0ViZJPJxZrvWPVik08xB4xARQN3JgAg'; // Código M - Dados
var PASTAS = {
  medicina: '1pO7v9XIET7K9eKSQQ-1pH3lDfYgJ0aXg', // 20-Medicina
  conhecimento: '1TvtWESRwK3WOz2CjzZYpp22pm5MFKDrF', // 20-Medicina/Conhecimento
  periodos: '1Q2FFI57HqJ6bAxGdg37c2TZvXOC1O5RZ', // 20-Medicina/Periodos
};
var CLIENT_ID = '942435104265-868tju9qfakp1fbhdb4j9ljd61beejvd.apps.googleusercontent.com'; // o mesmo do js/config.js
var LIMITE_MB = 35;

// Abas da planilha de cada aluna (mesmas colunas da planilha da Catarina)
var COLUNAS_DELA = {
  Estudos: ['id', 'data', 'inicio', 'fim', 'cadeira_id', 'assunto', 'atividade', 'feito', 'tipo', 'obs', 'avaliacao_id'],
  Pendencias: ['id', 'descricao', 'cadeira_id', 'prazo', 'status', 'prioridade'],
  Duvidas: ['id', 'criada', 'cadeira_id', 'assunto', 'pergunta', 'motivo', 'tentativa', 'resposta', 'fonte', 'link', 'status', 'sanada_em', 'imagem', 'material_id', 'assuntos_extra', 'questao_id',
    'aula_id', 'sessao_id', 'audio_ms', 'fila', 'prioridade', 'cartao_id', 'conceitos'],
  Questoes: ['id', 'data', 'cadeira_id', 'assunto', 'fonte', 'resultado', 'confianca', 'motivos', 'obs', 'imagem', 'banco', 'banco_id', 'origem', 'banca', 'ano', 'caderno', 'marcada', 'gabarito', 'tempo_s', 'tema',
    'momento', 'finalidade', 'formato', 'captura_id', 'resposta', 'correcao', 'sessao_id', 'enunciado', 'alternativas'],
  Notas: ['id', 'cadeira_id', 'avaliacao_id', 'nome', 'vale', 'peso', 'nota', 'bonus', 'obs'],
  Cartoes: ['id', 'criado', 'cadeira_id', 'assunto', 'frente', 'verso', 'fonte', 'origem', 'vence', 'estabilidade', 'dificuldade', 'revisoes', 'lapsos', 'ultima', 'imagem_frente', 'imagem_verso', 'anki_id', 'duvida_id', 'erro', 'erro_conserto', 'erro_em', 'suspenso'],
  Revisoes: ['data', 'cartao_id', 'nota', 'intervalo'],
  Avaliacoes: ['id', 'data', 'hora', 'fim', 'cadeira_id', 'titulo', 'tipo', 'conteudo', 'turma', 'local', 'obs', 'link', 'vale', 'nota', 'entrega'],
  // Método Código M (as mesmas colunas da planilha da Catarina)
  Sessoes: ['id', 'momento', 'estado', 'cadeira_id', 'assunto', 'aula_id', 'estudo_id', 'objetivo', 'registro_id', 'proxima_acao', 'proxima_data', 'audio_material_id', 'criada', 'atualizada', 'obs'],
  Producoes: ['id', 'criada', 'atualizada', 'cadeira_id', 'assunto', 'tipo', 'titulo', 'etapas', 'material_id', 'fontes', 'sessao_id', 'estado', 'roteiro', 'conceitos', 'obs'],
  Capturas: ['id', 'criada', 'cadeira_id', 'assunto', 'aula_id', 'origem', 'prova', 'pagina', 'numero', 'enunciado', 'imagem', 'alternativas', 'gabarito', 'comentario', 'material_id', 'banco_id', 'obs', 'status'],
  Atividades: ['id', 'data', 'momento', 'finalidade', 'formato', 'cadeira_id', 'assunto', 'ref_aba', 'ref_id', 'resultado', 'confianca', 'motivo', 'sessao_id', 'inicio', 'fim', 'obs'],
  Anotacoes: ['id', 'criada', 'atualizada', 'cadeira_id', 'assunto', 'texto', 'ref_aba', 'ref_id', 'local', 'status'],
  Amigos: ['id', 'nome', 'criado', 'atualizado', 'notas', 'status'],
  Ajustes: ['aba', 'id', 'campos', 'atualizado'],
  Compartilhados: ['drive_id', 'em', 'status'],
};
// Abas dela lidas só quando precisa (não entram na leitura de toda entrada)
var SOB_DEMANDA_DELA = { BancoErros: ['id', 'questao_id', 'banco_id', 'criado', 'dados'] };
// Abas em que a aluna grava linhas novas (na planilha dela)
var DELA = ['Estudos', 'Pendencias', 'Duvidas', 'Questoes', 'Notas', 'Cartoes', 'Revisoes', 'Avaliacoes', 'BancoErros', 'Sessoes', 'Producoes', 'Capturas', 'Atividades', 'Anotacoes', 'Amigos'];
// Abas da Catarina que a aluna lê (sem as pessoais: Estudos, Dúvidas, Notas…)
var COMPARTILHADAS = ['Config', 'Modulos', 'Cadeiras', 'Aulas', 'Avaliacoes', 'Feriados', 'Materiais', 'Cartoes', 'Assuntos'];
// Campos pessoais de linhas compartilhadas: cada uma tem o seu (vão para Ajustes)
var PESSOAIS = {
  Aulas: ['aconteceu', 'presente'],
  Avaliacoes: ['nota', 'entrega', 'obs'],
  Materiais: ['copiado'],
  Cartoes: ['vence', 'estabilidade', 'dificuldade', 'revisoes', 'lapsos', 'ultima'],
};
// O que a aluna vê nesses campos antes de preencher os dela (nada da Catarina)
var EM_BRANCO = {
  Aulas: { presente: '' },
  Avaliacoes: { nota: '', entrega: 'Pendente', obs: '' },
  Materiais: { copiado: '' },
  Cartoes: { vence: '', estabilidade: '', dificuldade: '', revisoes: '0', lapsos: '0', ultima: '' },
};
var SO_A_DONA = 'Só a Catarina pode alterar isso no Código M.';

// ─────────────────────────────────────────────────────────────────────

function doGet() {
  return json_({ ok: true, servico: 'Código M · caixa de envio e portal das alunas' });
}

function doPost(e) {
  try {
    var dados = JSON.parse(e.postData.contents);
    var email = conferirLogin_(dados.token);
    var acao = dados.acao || 'enviar';
    if (acao === 'enviar') return json_(enviar_(email, dados));
    if (acao === 'mediciner') return json_(mediciner_(email, dados));
    var pessoa = aluna_(email);
    if (acao === 'ler') return json_(ler_(pessoa));
    if (acao === 'adicionar') return json_(comTrava_(function () { return adicionar_(pessoa, dados.aba, dados.linhas || []); }));
    if (acao === 'atualizar') return json_(comTrava_(function () { return atualizar_(pessoa, dados.aba, dados.mudancas || []); }));
    if (acao === 'imagem') return json_(imagem_(pessoa, String(dados.id || '')));
    if (acao === 'aceitar') return json_(aceitar_(pessoa));
    if (acao === 'lerAbas') return json_(lerAbasDela_(pessoa, dados.abas || []));
    throw new Error('Ação desconhecida: ' + acao);
  } catch (erro) {
    var msg = String((erro && erro.message) || erro);
    return json_({ ok: false, erro: msg, login: /login|Entre com Google/i.test(msg) });
  }
}

// ── Quem é ───────────────────────────────────────────────────────────

/** Confere o login do Google enviado pelo site e devolve o e-mail. */
function conferirLogin_(token) {
  if (!token) throw new Error('Entre com Google no Código M.');
  var r = UrlFetchApp.fetch('https://www.googleapis.com/oauth2/v3/tokeninfo?access_token=' + encodeURIComponent(token), { muteHttpExceptions: true });
  if (r.getResponseCode() !== 200) throw new Error('Login expirado. Entre de novo no Código M.');
  var info = JSON.parse(r.getContentText());
  if (CLIENT_ID && info.aud !== CLIENT_ID && info.azp !== CLIENT_ID) throw new Error('Login de outro aplicativo.');
  if (!info.email || String(info.email_verified) !== 'true') throw new Error('Não consegui confirmar o e-mail do login.');
  return String(info.email).toLowerCase();
}

/** Linha da pessoa na aba Convites (com os papéis aceitos). */
function convidada_(email, papeis) {
  var aba = SpreadsheetApp.openById(PLANILHA_ID).getSheetByName('Convites');
  if (!aba) throw new Error('Nenhum convite registrado.');
  var valores = aba.getDataRange().getDisplayValues();
  var cab = valores[0].map(function (c) { return String(c).trim(); });
  for (var i = 1; i < valores.length; i++) {
    var l = objeto_(cab, valores[i]);
    var papel = String(l.papel).toLowerCase().trim();
    var revogado = /revogad|removid|cancelad/i.test(l.status);
    if (String(l.email).toLowerCase().trim() === email && papeis.indexOf(papel) >= 0 && !revogado) {
      return {
        email: email, papel: papel, linha: i + 1, cabecalho: cab,
        sigla: String(l.sigla || 'C').trim().toUpperCase(),
        nome: String(l.nome || email).trim(),
        planilhaId: String(l.planilha_id || '').trim(),
        aceite: String(l.aceite_em || '').trim(),
        status: String(l.status || '').trim(),
        limiteQuestoes: limiteQuestoes_(l.limite_questoes),
        bancoAluno: String(l.banco_aluno || '').trim(),
      };
    }
  }
  throw new Error(papeis.length === 1 && papeis[0] === 'aluna'
    ? 'Este e-mail não está convidado como aluna do Código M.'
    : 'Este e-mail não está convidado como colaboradora.');
}

function aluna_(email) {
  return convidada_(email, ['aluna']);
}

/** Garante que a aba tenha pelo menos `total` colunas (a grade não cresce sozinha). */
function alargar_(aba, total) {
  var max = aba.getMaxColumns();
  if (total > max) aba.insertColumnsAfter(max, total - max);
}

/** Grava um valor na linha do convite (cria a coluna se faltar). */
function gravarNoConvite_(pessoa, coluna, valor) {
  var aba = SpreadsheetApp.openById(PLANILHA_ID).getSheetByName('Convites');
  var cab = aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0].map(function (c) { return String(c).trim(); });
  var c = cab.indexOf(coluna);
  if (c < 0) {
    c = cab.length;
    alargar_(aba, c + 1);
    aba.getRange(1, c + 1).setValue(coluna);
  }
  aba.getRange(pessoa.linha, c + 1).setValue(valor);
}

// ── Planilha da aluna ────────────────────────────────────────────────

/** Abre (ou cria, no Drive da Catarina) a planilha só da aluna. */
function planilhaDela_(pessoa) {
  var ss = null;
  if (pessoa.planilhaId) {
    try {
      ss = SpreadsheetApp.openById(pessoa.planilhaId);
    } catch (e) {
      ss = null; // apagada ou sem acesso: cria outra
    }
  }
  if (!ss) {
    ss = SpreadsheetApp.create('Código M - ' + pessoa.nome + ' (aluna)');
    ss.setSpreadsheetLocale('pt_BR');
    ss.setSpreadsheetTimeZone('America/Recife');
    var arquivo = DriveApp.getFileById(ss.getId());
    var pais = DriveApp.getFileById(PLANILHA_ID).getParents();
    if (pais.hasNext()) arquivo.moveTo(pais.next());
    arquivo.setDescription('Código M · dados de ' + pessoa.nome + ' (' + pessoa.email + '). Dona: Catarina. Não compartilhar com a aluna.');
    pessoa.planilhaId = ss.getId();
    gravarNoConvite_(pessoa, 'planilha_id', ss.getId());
    CacheService.getScriptCache().remove(ESTRUTURA_ + ss.getId());
  }
  garantirAbas_(ss);
  return ss;
}

// Muda a cada versão com abas ou colunas novas: a nova implantação confere a
// planilha da aluna na hora, sem esperar as 6 h do cache.
var ESTRUTURA_ = 'estrutura_metodo3_';

/** Cria as abas que faltam e acrescenta colunas novas no fim do cabeçalho. */
function garantirAbas_(ss) {
  var cache = CacheService.getScriptCache();
  var chave = ESTRUTURA_ + ss.getId();
  if (cache.get(chave)) return;
  var nomes = Object.keys(COLUNAS_DELA);
  nomes.forEach(function (nome, i) {
    var aba = ss.getSheetByName(nome);
    if (!aba) {
      var primeira = ss.getSheets().length === 1 && ss.getSheets()[0].getLastRow() === 0 && i === 0;
      aba = primeira ? ss.getSheets()[0].setName(nome) : ss.insertSheet(nome);
    }
    var cols = COLUNAS_DELA[nome];
    if (aba.getLastRow() === 0) {
      alargar_(aba, cols.length);
      aba.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
      aba.setFrozenRows(1);
    } else {
      var cab = aba.getRange(1, 1, 1, aba.getLastColumn()).getValues()[0].map(function (c) { return String(c).trim(); });
      var faltam = cols.filter(function (c) { return cab.indexOf(c) < 0; });
      if (faltam.length) {
        alargar_(aba, cab.length + faltam.length);
        aba.getRange(1, cab.length + 1, 1, faltam.length).setValues([faltam]);
      }
    }
  });
  cache.put(chave, '1', 21600);
}

// ── Ler ──────────────────────────────────────────────────────────────

/** Aba da planilha da aluna (cria com o cabeçalho se for uma aba sob demanda que ainda não existe). */
function abaDela_(ss, nome) {
  var aba = ss.getSheetByName(nome);
  if (aba) return aba;
  var cols = COLUNAS_DELA[nome] || SOB_DEMANDA_DELA[nome];
  if (!cols) return null;
  aba = ss.insertSheet(nome);
  alargar_(aba, cols.length);
  aba.getRange(1, 1, 1, cols.length).setValues([cols]).setFontWeight('bold');
  aba.setFrozenRows(1);
  return aba;
}

/** Abas dela lidas só quando precisa (ex.: BancoErros, para rever uma questão). */
function lerAbasDela_(pessoa, nomes) {
  var dela = planilhaDela_(pessoa);
  var abas = {};
  nomes.forEach(function (n) {
    if (!SOB_DEMANDA_DELA[n]) throw new Error('Aba não disponível: ' + n);
    abas[n] = lerAba_(dela.getSheetByName(n));
  });
  return { ok: true, abas: abas };
}

function ler_(pessoa) {
  var inicio = Date.now();
  var v = visaoDe_(pessoa);
  var abas = v.abas;
  retirarPrivados_(pessoa, v.privados, v.dela, v.minhas.Compartilhados, 8000 - (Date.now() - inicio));
  compartilharPendentes_(pessoa, abas.Materiais, v.dela, v.minhas.Compartilhados, 8000 - (Date.now() - inicio));
  return {
    ok: true,
    abas: abas,
    quem: { papel: 'aluna', sigla: pessoa.sigla, nome: pessoa.nome, email: pessoa.email, aceite: pessoa.aceite, limiteQuestoes: pessoa.limiteQuestoes },
  };
}

/** Lê as duas planilhas e monta o que a aluna pode ver. */
function visaoDe_(pessoa) {
  var principal = SpreadsheetApp.openById(PLANILHA_ID);
  var dela = planilhaDela_(pessoa);
  var daDona = {};
  COMPARTILHADAS.concat(['Duvidas']).forEach(function (n) { daDona[n] = lerAba_(principal.getSheetByName(n)); });
  var minhas = {};
  Object.keys(COLUNAS_DELA).forEach(function (n) { minhas[n] = lerAba_(dela.getSheetByName(n)); });
  return { abas: montarVisaoAluna_(daDona, minhas, pessoa), dela: dela, minhas: minhas, privados: arquivosPrivados_(daDona.Materiais, pessoa) };
}

/**
 * Junta o que é compartilhado (sem nada pessoal da Catarina) com os dados
 * da aluna. Função pura: testada no site (tests/portal.test.mjs).
 * @param daDona  {Aba: [linhas]} da planilha da Catarina (inclui Duvidas,
 *                usada só para esconder cartões que nasceram de dúvidas)
 * @param minhas  {Aba: [linhas]} da planilha da aluna (inclui Ajustes)
 */
function montarVisaoAluna_(daDona, minhas, pessoa) {
  var abas = {};
  COMPARTILHADAS.forEach(function (n) { abas[n] = (daDona[n] || []).slice(); });
  var perguntas = {};
  (daDona.Duvidas || []).forEach(function (d) { if (d.pergunta) perguntas[chaveTexto_(d.pergunta)] = true; });

  var linksPrivados = {};
  abas.Materiais.forEach(function (x) { if (privadoPara_(x, pessoa) && x.link) linksPrivados[String(x.link).trim()] = true; });
  abas.Materiais = abas.Materiais
    .filter(function (x) { return !privadoPara_(x, pessoa); })
    .filter(function (x) { return !/^(a excluir|exclu[ií]do)$/i.test(String(x.status || '').trim()); })
    .map(function (x) { return marcar_(x, String(x.autor || '').toUpperCase() === pessoa.sigla ? '' : 'dona'); });
  abas.Cartoes = abas.Cartoes
    .filter(function (c) { return cartaoCompartilhavel_(c, perguntas); })
    .map(function (c) { return marcar_(limpar_(c, EM_BRANCO.Cartoes), 'dona'); });
  abas.Avaliacoes = abas.Avaliacoes.map(function (a) { return marcar_(limpar_(linksPrivados[String(a.link || '').trim()] ? limpar_(a, { link: '' }) : a, EM_BRANCO.Avaliacoes), 'dona'); });
  abas.Aulas = abas.Aulas.map(function (a) { return limpar_(a, EM_BRANCO.Aulas); });

  ['Estudos', 'Pendencias', 'Duvidas', 'Questoes', 'Notas', 'Revisoes', 'Sessoes', 'Producoes', 'Capturas', 'Atividades', 'Anotacoes', 'Amigos'].forEach(function (n) { abas[n] = (minhas[n] || []).slice(); });
  abas.Cartoes = abas.Cartoes.concat(minhas.Cartoes || []);
  abas.Avaliacoes = abas.Avaliacoes.concat(minhas.Avaliacoes || []);
  abas.Convites = [{ email: pessoa.email, nome: pessoa.nome, sigla: pessoa.sigla, papel: 'aluna', status: pessoa.status, aceite_em: pessoa.aceite }];
  aplicarAjustes_(abas, minhas.Ajustes || []);
  return abas;
}

/** Material que a Catarina deixou só para ela (coluna compartilhar = nao). Quem enviou continua vendo o seu. */
function privadoPara_(x, pessoa) {
  return /^n[aã]o$/i.test(String(x.compartilhar || '').trim()) && String(x.autor || '').trim().toUpperCase() !== pessoa.sigla;
}

/** Arquivos do Drive só da Catarina (menos os que também estão num material compartilhado). */
function arquivosPrivados_(materiais, pessoa) {
  var visiveis = {};
  var ids = {};
  (materiais || []).forEach(function (x) {
    var id = String(x.drive_id || '').trim();
    if (id) (privadoPara_(x, pessoa) ? ids : visiveis)[id] = true;
  });
  return Object.keys(ids).filter(function (id) { return !visiveis[id]; });
}

/** Cartões da Catarina que a aluna pode estudar: os que não nasceram de dúvidas. */
function cartaoCompartilhavel_(c, perguntas) {
  if (String(c.duvida_id || '').trim()) return false;
  if (/^(autom[aá]tico|d[uú]vida)$/i.test(String(c.origem || '').trim())) return false;
  return !perguntas[chaveTexto_(c.frente)];
}

function chaveTexto_(t) {
  return String(t || '').normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, ' ').trim().slice(0, 80);
}

/** Aplica os campos pessoais guardados na aba Ajustes da aluna. */
function aplicarAjustes_(abas, ajustes) {
  ajustes.forEach(function (aj) {
    var lista = abas[aj.aba];
    if (!lista) return;
    var campos;
    try {
      campos = JSON.parse(aj.campos || '{}');
    } catch (e) {
      return;
    }
    var permitidos = PESSOAIS[aj.aba] || [];
    lista.forEach(function (linha) {
      if (String(linha.id) !== String(aj.id)) return;
      Object.keys(campos).forEach(function (k) { if (permitidos.indexOf(k) >= 0) linha[k] = campos[k]; });
    });
  });
}

function limpar_(linha, campos) {
  var o = {};
  Object.keys(linha).forEach(function (k) { o[k] = linha[k]; });
  Object.keys(campos).forEach(function (k) { o[k] = campos[k]; });
  return o;
}

function marcar_(linha, de) {
  if (de) linha._de = de;
  return linha;
}

// ── Gravar (sem excluir) ─────────────────────────────────────────────

/**
 * Decide onde cada gravação vai. Função pura (testada no site):
 * devolve {destino: 'dela'|'dona'|'ajuste', ...} ou lança erro.
 */
function decidirAdicao_(aba, linha, pessoa) {
  if (aba === 'Pendencias' && /^IDEIA/.test(String(linha.id || ''))) {
    var ideia = limpar_(linha, {});
    ideia.descricao = '[' + pessoa.sigla + '] ' + String(linha.descricao || '');
    return { destino: 'dona', aba: 'Pendencias', linha: ideia };
  }
  if (DELA.indexOf(aba) >= 0) return { destino: 'dela', aba: aba, linha: linha };
  if (aba === 'Materiais') {
    var mat = limpar_(linha, { autor: pessoa.sigla, origem: 'Colaboradora', status: '', compartilhar: '' });
    var titulo = String(linha.titulo || '');
    if (titulo.indexOf('[' + pessoa.sigla + ']') !== 0) mat.titulo = '[' + pessoa.sigla + '] ' + titulo;
    return { destino: 'dona', aba: 'Materiais', linha: mat };
  }
  throw new Error(SO_A_DONA);
}

/**
 * Mudança numa linha que NÃO é da aluna: só campos pessoais, que viram
 * ajuste. Materiais que ela mesma enviou podem ser corrigidos, mas nunca
 * excluídos. Função pura (testada no site).
 */
function decidirMudancaCompartilhada_(aba, linhaDona, campos, pessoa) {
  if (!linhaDona || (aba === 'Materiais' && privadoPara_(linhaDona, pessoa))) throw new Error('Não encontrei esse registro. Recarregue a página.');
  if (aba === 'Materiais' && /exclu/i.test(String(campos.status || ''))) throw new Error('No Código M você não pode excluir materiais.');
  var permitidos = PESSOAIS[aba] || [];
  var pessoais = {};
  Object.keys(campos).forEach(function (k) { if (permitidos.indexOf(k) >= 0) pessoais[k] = campos[k]; });
  if (Object.keys(pessoais).length) return { destino: 'ajuste', campos: pessoais };
  if (aba === 'Materiais' && String(linhaDona.autor || '').toUpperCase() === pessoa.sigla) {
    var livres = {};
    Object.keys(campos).forEach(function (k) { if (['autor', 'origem', 'status', 'id', 'drive_id', 'hash', 'compartilhar'].indexOf(k) < 0) livres[k] = campos[k]; });
    return { destino: 'dona', campos: livres };
  }
  throw new Error(SO_A_DONA);
}

function adicionar_(pessoa, aba, linhas) {
  var dela = null;
  linhas.forEach(function (linha) {
    var d = decidirAdicao_(aba, linha, pessoa);
    if (d.destino === 'dela') {
      dela = dela || planilhaDela_(pessoa);
      acrescentar_(abaDela_(dela, d.aba), [d.linha]);
    } else {
      acrescentar_(SpreadsheetApp.openById(PLANILHA_ID).getSheetByName(d.aba), [d.linha]);
    }
  });
  return { ok: true };
}

function atualizar_(pessoa, aba, mudancas) {
  var dela = DELA.indexOf(aba) >= 0 ? planilhaDela_(pessoa) : null;
  mudancas.forEach(function (mud) {
    var id = String(mud.id || '');
    var campos = mud.campos || {};
    delete campos.id;
    if (dela && mudarLinha_(dela.getSheetByName(aba), id, campos)) return; // linha dela
    var abaDona = SpreadsheetApp.openById(PLANILHA_ID).getSheetByName(aba);
    var linhaDona = abaDona ? acharLinha_(abaDona, id) : null;
    var d = decidirMudancaCompartilhada_(aba, linhaDona && linhaDona.objeto, campos, pessoa);
    if (d.destino === 'ajuste') guardarAjuste_(planilhaDela_(pessoa), aba, id, d.campos);
    else mudarLinha_(abaDona, id, d.campos);
  });
  return { ok: true };
}

function guardarAjuste_(dela, aba, id, campos) {
  var folha = dela.getSheetByName('Ajustes');
  var valores = folha.getDataRange().getValues();
  var agora = Utilities.formatDate(new Date(), 'America/Recife', "yyyy-MM-dd'T'HH:mm");
  for (var i = 1; i < valores.length; i++) {
    if (String(valores[i][0]) === aba && String(valores[i][1]) === id) {
      var atual = {};
      try {
        atual = JSON.parse(valores[i][2] || '{}');
      } catch (e) {
        atual = {};
      }
      Object.keys(campos).forEach(function (k) { atual[k] = campos[k]; });
      folha.getRange(i + 1, 3, 1, 2).setValues([[JSON.stringify(atual), agora]]);
      return;
    }
  }
  folha.appendRow([aba, id, JSON.stringify(campos), agora]);
}

// ── Arquivos ─────────────────────────────────────────────────────────

/**
 * Envia um arquivo para o Drive da Catarina (a dona do arquivo).
 * Colaboradora: registra na aba Materiais (como antes).
 * Aluna: o site manda registrar=false e cria a linha depois, pelo portal.
 *   Prints de dúvidas, cartões e questões dela vão para 20-Medicina/Convidadas.
 */
function enviar_(email, dados) {
  var pessoa = convidada_(email, ['colaboradora', 'aluna']);
  if (!dados.arquivo || !dados.nomeArquivo) throw new Error('Arquivo não recebido.');
  var bytes = Utilities.base64Decode(dados.arquivo);
  if (bytes.length > LIMITE_MB * 1024 * 1024) throw new Error('Arquivo maior que ' + LIMITE_MB + ' MB.');
  var registrar = dados.registrar !== false;
  var hash = String(dados.hash || '');

  var abaMat = SpreadsheetApp.openById(PLANILHA_ID).getSheetByName('Materiais');
  var cab = abaMat.getRange(1, 1, 1, abaMat.getLastColumn()).getValues()[0];
  if (registrar) {
    var colHash = cab.indexOf('hash');
    if (hash && colHash >= 0 && abaMat.getLastRow() > 1) {
      var hashes = abaMat.getRange(2, colHash + 1, abaMat.getLastRow() - 1, 1).getValues();
      for (var i = 0; i < hashes.length; i++) if (String(hashes[i][0]) === hash) return { ok: true, jaExistia: true };
    }
  }

  var pasta = pastaDestino_(pessoa, dados);
  var nome = '[' + pessoa.sigla + '] ' + String(dados.nomeArquivo).replace(/[\\/:*?"<>|]/g, ' ');
  var arquivo = pasta.createFile(Utilities.newBlob(bytes, dados.tipoMime || 'application/octet-stream', nome));
  arquivo.setDescription('Código M · enviado por ' + pessoa.nome + ' (' + email + ')');
  if (pessoa.papel === 'aluna') {
    try {
      arquivo.addViewer(email); // ela vê o que enviou; a dona continua a Catarina
    } catch (e) {
      /* segue: dá para ver pelo site */
    }
  }

  if (registrar) {
    var linha = {
      id: 'M-' + new Date().getTime().toString(36),
      criado: Utilities.formatDate(new Date(), 'America/Recife', 'yyyy-MM-dd'),
      cadeira_id: dados.cadeiraId || '', assunto: dados.assunto || '', tipo: dados.tipo || 'Arquivo',
      titulo: '[' + pessoa.sigla + '] ' + (dados.titulo || dados.nomeOriginal || nome),
      link: arquivo.getUrl(), origem: 'Colaboradora', copiado: '', obs: dados.obs || '',
      drive_id: arquivo.getId(), hash: hash, nome_original: dados.nomeOriginal || '', autor: pessoa.sigla,
    };
    abaMat.appendRow(cab.map(function (c) { return linha[c] !== undefined ? linha[c] : ''; }));
  }
  return { ok: true, id: arquivo.getId(), link: arquivo.getUrl(), nome: nome, hash: hash };
}

/** Pasta de destino: a mesma regra do site; prints pessoais da aluna ficam à parte. */
function pastaDestino_(pessoa, dados) {
  var privada = { duvida: '[Duvidas]', cartao: '[Cartoes]', questao: '[Caderno de erros]' }[dados.categoria];
  if (pessoa.papel === 'aluna' && privada) {
    var base = garantirPasta_(DriveApp.getFolderById(PASTAS.medicina), 'Convidadas');
    return garantirPasta_(garantirPasta_(base, '[' + pessoa.sigla + '] ' + bloco_(pessoa.nome)), privada);
  }
  var raiz = dados.raiz === 'periodos' ? PASTAS.periodos : PASTAS.conhecimento;
  var pastas = Array.isArray(dados.pastas) && dados.pastas.length
    ? dados.pastas.map(function (p) { return String(p).replace(/[\\/:*?"<>|]/g, ' ').trim(); }).filter(String)
    : [bloco_(dados.cadeira || 'Sem cadeira'), dados.assunto ? bloco_(dados.assunto) : '[_A-classificar]'];
  var pasta = DriveApp.getFolderById(raiz);
  pastas.forEach(function (p) { pasta = garantirPasta_(pasta, p); });
  return pasta;
}

/** Imagem de dúvida/cartão/questão: só as dela e as dos cartões compartilhados. */
function imagem_(pessoa, id) {
  if (!id) throw new Error('Imagem sem ID.');
  var permitidas = CacheService.getScriptCache().get('imgs_' + pessoa.sigla);
  var lista = permitidas ? JSON.parse(permitidas) : null;
  if (!lista || lista.indexOf(id) < 0) {
    var visao = visaoDe_(pessoa).abas;
    lista = [];
    ['Duvidas', 'Questoes'].forEach(function (n) { visao[n].forEach(function (x) { if (x.imagem) lista.push(String(x.imagem)); }); });
    visao.Cartoes.forEach(function (c) { if (c.imagem_frente) lista.push(String(c.imagem_frente)); if (c.imagem_verso) lista.push(String(c.imagem_verso)); });
    var texto = JSON.stringify(lista);
    if (texto.length < 90000) CacheService.getScriptCache().put('imgs_' + pessoa.sigla, texto, 600);
  }
  if (lista.indexOf(id) < 0) throw new Error('Imagem fora do seu Código M.');
  var blob = DriveApp.getFileById(id).getBlob();
  if (blob.getBytes().length > 8 * 1024 * 1024) throw new Error('Imagem grande demais para mostrar aqui.');
  return { ok: true, tipo: blob.getContentType(), base64: Utilities.base64Encode(blob.getBytes()) };
}

/** Arquivos já liberados para ela: vale a última linha de cada um (o que foi retirado pode voltar). */
function jaLiberados_(feitos) {
  var ja = {};
  (feitos || []).forEach(function (f) { ja[String(f.drive_id)] = String(f.status) !== 'retirado'; });
  return ja;
}

/** Tira o acesso dela aos arquivos que a Catarina deixou só para si. Se falhar, tenta de novo na próxima entrada. */
function retirarPrivados_(pessoa, privados, dela, feitos, prazoMs) {
  var ja = jaLiberados_(feitos);
  var inicio = Date.now();
  var hoje = Utilities.formatDate(new Date(), 'America/Recife', 'yyyy-MM-dd');
  var tirados = [];
  for (var i = 0; i < privados.length; i++) {
    if (Date.now() - inicio > Math.max(0, prazoMs)) break;
    if (!ja[privados[i]]) continue;
    try {
      var arquivo = DriveApp.getFileById(privados[i]);
      var aindaVe = arquivo.getViewers().some(function (u) { return String(u.getEmail()).toLowerCase() === pessoa.email; });
      if (aindaVe) arquivo.removeViewer(pessoa.email);
      tirados.push([privados[i], hoje, 'retirado']);
    } catch (e) {
      /* fica para a próxima entrada */
    }
  }
  if (tirados.length) {
    var folha = dela.getSheetByName('Compartilhados');
    folha.getRange(folha.getLastRow() + 1, 1, tirados.length, 3).setValues(tirados);
  }
}

/** Compartilha (só leitura) os arquivos de material com a aluna, aos poucos. */
function compartilharPendentes_(pessoa, materiais, dela, feitos, prazoMs) {
  var ja = jaLiberados_(feitos);
  var inicio = Date.now();
  var novos = [];
  var hoje = Utilities.formatDate(new Date(), 'America/Recife', 'yyyy-MM-dd');
  for (var i = 0; i < materiais.length; i++) {
    if (Date.now() - inicio > Math.max(0, prazoMs)) break;
    var id = String(materiais[i].drive_id || '').trim();
    if (!id || ja[id]) continue;
    ja[id] = true;
    var status = 'ok';
    try {
      DriveApp.getFileById(id).addViewer(pessoa.email);
    } catch (e) {
      status = 'erro: ' + String(e.message || e).slice(0, 80);
    }
    novos.push([id, hoje, status]);
  }
  if (novos.length) {
    var folha = dela.getSheetByName('Compartilhados');
    folha.getRange(folha.getLastRow() + 1, 1, novos.length, 3).setValues(novos);
  }
}

/**
 * RODE À MÃO (uma vez, no editor): compartilha com todas as alunas, só
 * para leitura, os arquivos de material que ainda faltam. Pode rodar de
 * novo se parar no limite de tempo do Google.
 */
function compartilharTudoComAlunas() {
  var principal = SpreadsheetApp.openById(PLANILHA_ID);
  var materiais = lerAba_(principal.getSheetByName('Materiais')).filter(function (x) { return !/exclu/i.test(String(x.status || '')); });
  lerAba_(principal.getSheetByName('Convites')).forEach(function (c) {
    if (String(c.papel).toLowerCase().trim() !== 'aluna' || /revogad|removid/i.test(c.status)) return;
    var pessoa = aluna_(String(c.email).toLowerCase().trim());
    var dela = planilhaDela_(pessoa);
    var liberados = materiais.filter(function (x) { return !privadoPara_(x, pessoa); });
    compartilharPendentes_(pessoa, liberados, dela, lerAba_(dela.getSheetByName('Compartilhados')), 5 * 60 * 1000);
    Logger.log('Compartilhado com ' + pessoa.nome);
  });
}

// ── Combinado do MVP ─────────────────────────────────────────────────

function aceitar_(pessoa) {
  var hoje = Utilities.formatDate(new Date(), 'America/Recife', 'yyyy-MM-dd');
  gravarNoConvite_(pessoa, 'aceite_em', hoje);
  gravarNoConvite_(pessoa, 'status', 'Ativa');
  return { ok: true, aceite: hoje };
}

// ── Utilitários de planilha ─────────────────────────────────────────

function lerAba_(folha) {
  if (!folha || folha.getLastRow() < 1) return [];
  var valores = folha.getDataRange().getDisplayValues();
  var cab = valores[0].map(function (c) { return String(c).trim(); });
  var linhas = [];
  for (var i = 1; i < valores.length; i++) {
    if (valores[i].some(function (v) { return String(v).trim() !== ''; })) linhas.push(objeto_(cab, valores[i]));
  }
  return linhas;
}

function objeto_(cab, linha) {
  var o = {};
  cab.forEach(function (c, i) { if (c) o[c] = linha[i] === undefined ? '' : linha[i]; });
  return o;
}

function valorCelula_(v) {
  if (v === true) return 'TRUE';
  if (v === false) return 'FALSE';
  return v === undefined || v === null ? '' : v;
}

/** Acrescenta linhas pelo cabeçalho da aba; colunas novas entram no fim. */
function acrescentar_(folha, objetos) {
  if (!folha) throw new Error('Aba não encontrada.');
  var cab = folha.getRange(1, 1, 1, Math.max(1, folha.getLastColumn())).getValues()[0].map(function (c) { return String(c).trim(); });
  objetos.forEach(function (o) {
    Object.keys(o).forEach(function (k) {
      if (k.charAt(0) !== '_' && cab.indexOf(k) < 0) {
        cab.push(k);
        folha.getRange(1, cab.length).setValue(k);
      }
    });
  });
  var linhas = objetos.map(function (o) { return cab.map(function (c) { return valorCelula_(o[c]); }); });
  folha.getRange(folha.getLastRow() + 1, 1, linhas.length, cab.length).setValues(linhas);
}

function acharLinha_(folha, id) {
  var valores = folha.getDataRange().getDisplayValues();
  var cab = valores[0].map(function (c) { return String(c).trim(); });
  var colId = cab.indexOf('id');
  if (colId < 0) return null;
  for (var i = 1; i < valores.length; i++) {
    if (String(valores[i][colId]) === id) return { linha: i + 1, cabecalho: cab, objeto: objeto_(cab, valores[i]) };
  }
  return null;
}

/** Muda campos de uma linha pelo id. Devolve false se o id não estiver na aba. */
function mudarLinha_(folha, id, campos) {
  if (!folha || !id) return false;
  var achada = acharLinha_(folha, id);
  if (!achada) return false;
  Object.keys(campos).forEach(function (k) {
    if (k.charAt(0) === '_') return;
    var c = achada.cabecalho.indexOf(k);
    if (c < 0) {
      achada.cabecalho.push(k);
      c = achada.cabecalho.length - 1;
      folha.getRange(1, c + 1).setValue(k);
    }
    folha.getRange(achada.linha, c + 1).setValue(valorCelula_(campos[k]));
  });
  return true;
}

function comTrava_(fn) {
  var trava = LockService.getScriptLock();
  trava.waitLock(20000);
  try {
    return fn();
  } finally {
    trava.releaseLock();
  }
}

function garantirPasta_(pai, nome) {
  var it = pai.getFoldersByName(nome);
  return it.hasNext() ? it.next() : pai.createFolder(nome);
}

function bloco_(t) {
  var s = String(t).normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/[\\/:*?"<>|\[\]]/g, ' ').replace(/\s+/g, ' ').trim();
  return '[' + s + ']';
}

function json_(o) {
  return ContentService.createTextOutput(JSON.stringify(o)).setMimeType(ContentService.MimeType.JSON);
}

// ── Banco de questões (Mediciner) — só a Catarina ──────────────────────

var MEDICINER_URL = 'https://api-questoes.mediciner.com.br/v1';
// Código da Catarina na Mediciner: a API pede um identificador, nunca e-mail ou nome
var MEDICINER_ALUNO = 'codigo-m-catarina';
var PROP_CHAVE = 'MEDICINER_CHAVE';
var PROP_ALUNO_OK = 'MEDICINER_ALUNO_OK_'; // + código: já registrado na Mediciner
// Respostas por mês de cada aluna convidada quando a coluna limite_questoes está vazia
var LIMITE_ALUNA_PADRAO = 20;
// Filtros aceitos em /questoes (o resto é ignorado)
var FILTROS_QUESTOES = ['especialidade_id', 'tema_id', 'foco_id', 'subfoco_id', 'dominio', 'ano', 'instituicao_id', 'prova_id', 'apenas_comentadas', 'anuladas', 'limite', 'pagina', 'cursor'];

/** true se o e-mail é o da dona da planilha (a conta onde este script roda). */
function ehDona_(email) {
  var cache = CacheService.getScriptCache();
  var dona = cache.get('dona');
  if (!dona) {
    dona = String(DriveApp.getFileById(PLANILHA_ID).getOwner().getEmail() || '').toLowerCase();
    cache.put('dona', dona, 21600);
  }
  return Boolean(email) && email === dona;
}

/**
 * Pedido do site ao banco de questões. dados.op:
 *   estado | chave | taxonomia | questoes | questao | responder
 * A Catarina usa sem limite (só a cota da Mediciner). A aluna convidada usa
 * com o limite de respostas por mês dela, contado aqui.
 */
function mediciner_(email, dados) {
  var op = String(dados.op || '');
  var props = PropertiesService.getScriptProperties();
  if (!ehDona_(email)) {
    var pessoa;
    try {
      pessoa = aluna_(email);
    } catch (e) {
      throw new Error('O banco de questões é só da Catarina e das alunas convidadas.');
    }
    return medicinerAluna_(pessoa, op, dados, props);
  }
  if (op === 'chave') return guardarChaveMediciner_(props, dados.chave);
  var chave = props.getProperty(PROP_CHAVE);
  if (op === 'estado') {
    if (!chave) return { ok: true, ligado: false, alunas: usoDasAlunas_(props) };
    return { ok: true, ligado: true, consumo: chamarMediciner_(chave, 'GET', '/consumo/resumo').data, alunas: usoDasAlunas_(props) };
  }
  if (!chave) throw new Error('Falta guardar a chave da Mediciner (Configurações › Banco de questões).');
  return operarMediciner_(chave, props, MEDICINER_ALUNO, op, dados);
}

/** Aluna: mesmas consultas, mas responder respeita o limite do mês dela. */
function medicinerAluna_(pessoa, op, dados, props) {
  if (op === 'chave') throw new Error(SO_A_DONA);
  var chave = props.getProperty(PROP_CHAVE);
  if (!chave) throw new Error('A Catarina ainda não ligou o banco de questões.');
  var limite = pessoa.limiteQuestoes;
  if (op === 'estado') {
    var usadas = pessoa.bancoAluno ? usoNoMes_(props, pessoa.bancoAluno) : 0;
    var geral = chamarMediciner_(chave, 'GET', '/consumo/resumo').data || {};
    return { ok: true, ligado: true, aluna: { limite: limite, usadas: usadas, restam: Math.max(0, limite - usadas) }, saldoGeral: (geral.consumo || {}).saldo_questoes_mes };
  }
  if (limite <= 0) throw new Error('A Catarina não liberou o banco de questões para você.');
  var alunoId = idDaAluna_(pessoa);
  if (op !== 'responder') return operarMediciner_(chave, props, alunoId, op, dados);
  // Responder: confere e soma dentro da trava (duas abas ao mesmo tempo não passam do limite)
  return comTrava_(function () {
    var usadas = usoNoMes_(props, alunoId);
    if (usadas >= limite) {
      throw new Error('Você já respondeu as ' + limite + ' questões deste mês (o limite combinado com a Catarina). Ver e listar questões continuam liberados.');
    }
    var r = operarMediciner_(chave, props, alunoId, op, dados);
    somarUso_(props, alunoId);
    r.aluna = { limite: limite, usadas: usadas + 1, restam: Math.max(0, limite - usadas - 1) };
    return r;
  });
}

/** As consultas em si (iguais para a Catarina e para a aluna, cada uma com o seu código). */
function operarMediciner_(chave, props, alunoId, op, dados) {
  if (op === 'taxonomia') return { ok: true, taxonomia: taxonomiaMediciner_(chave) };
  garantirAlunoMediciner_(chave, props, alunoId);
  if (op === 'questoes') {
    var r = chamarMediciner_(chave, 'GET', '/questoes' + consultaMediciner_(dados.filtros || {}), { aluno: alunoId });
    return { ok: true, questoes: r.data || [], meta: r.meta || {} };
  }
  if (op === 'questao') return { ok: true, questao: chamarMediciner_(chave, 'GET', '/questoes/' + idMediciner_(dados.id), { aluno: alunoId }).data };
  if (op === 'responder') {
    var corpo = { alternativa_id: Number(dados.alternativa_id) };
    if (!(corpo.alternativa_id > 0)) throw new Error('Escolha uma alternativa.');
    var tempo = Math.round(Number(dados.tempo_resposta_ms) || 0);
    if (tempo > 0) corpo.tempo_resposta_ms = tempo;
    var res = chamarMediciner_(chave, 'POST', '/questoes/' + idMediciner_(dados.id) + '/respostas', { aluno: alunoId, corpo: corpo });
    return { ok: true, resolucao: res.data };
  }
  throw new Error('Pedido desconhecido ao banco de questões: ' + op);
}

/** Limite de respostas por mês da aluna (vazio ou inválido = padrão). */
function limiteQuestoes_(valor) {
  var t = String(valor === undefined || valor === null ? '' : valor).trim();
  if (t === '') return LIMITE_ALUNA_PADRAO;
  var n = Math.floor(Number(t.replace(',', '.')));
  return isFinite(n) && n >= 0 ? n : LIMITE_ALUNA_PADRAO;
}

/** Código da aluna na Mediciner: aleatório, criado uma vez e guardado na aba Convites. */
function idDaAluna_(pessoa) {
  if (pessoa.bancoAluno) return pessoa.bancoAluno;
  return comTrava_(function () {
    var atual = convidada_(pessoa.email, ['aluna']).bancoAluno; // outra aba pode ter criado agora
    if (atual) return (pessoa.bancoAluno = atual);
    var id = 'codigo-m-a-' + Utilities.getUuid().replace(/-/g, '').slice(0, 10);
    gravarNoConvite_(pessoa, 'banco_aluno', id);
    return (pessoa.bancoAluno = id);
  });
}

function mesAtual_() {
  return Utilities.formatDate(new Date(), 'America/Recife', 'yyyy-MM');
}
function chaveUso_(alunoId) {
  return 'MEDICINER_USO_' + alunoId + '_' + mesAtual_();
}
/** Respostas da aluna neste mês (contadas aqui, a cada resposta aceita pela Mediciner). */
function usoNoMes_(props, alunoId) {
  return Number(props.getProperty(chaveUso_(alunoId))) || 0;
}
function somarUso_(props, alunoId) {
  props.setProperty(chaveUso_(alunoId), String(usoNoMes_(props, alunoId) + 1));
}

/** Para a Catarina: limite e uso do mês de cada aluna convidada. */
function usoDasAlunas_(props) {
  var aba = SpreadsheetApp.openById(PLANILHA_ID).getSheetByName('Convites');
  if (!aba) return [];
  return lerAba_(aba)
    .filter(function (l) { return String(l.papel).toLowerCase().trim() === 'aluna' && !/revogad|removid|cancelad/i.test(l.status); })
    .map(function (l) {
      var id = String(l.banco_aluno || '').trim();
      return { email: String(l.email).toLowerCase().trim(), nome: String(l.nome || l.email), sigla: String(l.sigla || '').toUpperCase(), limite: limiteQuestoes_(l.limite_questoes), usadas: id ? usoNoMes_(props, id) : 0 };
    });
}

/** Confere a chave na Mediciner antes de guardar (chave errada não fica guardada). */
function guardarChaveMediciner_(props, chave) {
  chave = String(chave || '').trim();
  if (!/^mk_(live|test)_[A-Za-z0-9]{16,}$/.test(chave)) throw new Error('A chave da Mediciner começa com mk_live_ seguida de letras e números.');
  var consumo = chamarMediciner_(chave, 'GET', '/consumo/resumo').data;
  props.setProperty(PROP_CHAVE, chave);
  return { ok: true, ligado: true, consumo: consumo };
}

/** Registra a aluna (Catarina ou convidada) na Mediciner uma vez (a API aceita repetir sem custo). */
function garantirAlunoMediciner_(chave, props, alunoId) {
  if (props.getProperty(PROP_ALUNO_OK + alunoId)) return;
  chamarMediciner_(chave, 'POST', '/alunos', { corpo: { id_aluno: alunoId } });
  props.setProperty(PROP_ALUNO_OK + alunoId, '1');
}

/**
 * Temas da Mediciner em 4 níveis, compactos: [id, nome, índice do pai].
 * O site guarda no navegador por alguns dias (não muda quase nunca).
 */
function taxonomiaMediciner_(chave) {
  var esp = chamarMediciner_(chave, 'GET', '/filtros/especialidades').data || [];
  var temas = chamarMediciner_(chave, 'GET', '/filtros/temas').data || [];
  var focos = chamarMediciner_(chave, 'GET', '/filtros/focos').data || [];
  var subfocos = chamarMediciner_(chave, 'GET', '/filtros/subfocos').data || [];
  var indice = function (lista) { var m = {}; lista.forEach(function (x, i) { m[x.id] = i; }); return m; };
  var iEsp = indice(esp), iTema = indice(temas), iFoco = indice(focos);
  var pai = function (m, id) { return m[id] === undefined ? -1 : m[id]; };
  return {
    especialidades: esp.map(function (x) { return [x.id, x.nome]; }),
    temas: temas.map(function (x) { return [x.id, x.nome, pai(iEsp, x.especialidade_id)]; }),
    focos: focos.map(function (x) { return [x.id, x.nome, pai(iTema, x.tema_id)]; }),
    subfocos: subfocos.map(function (x) { return [x.id, x.nome, pai(iFoco, x.foco_id)]; }),
  };
}

/** ?a=1&b=2 só com os filtros conhecidos e valores simples (nada de caminho livre). */
function consultaMediciner_(filtros) {
  var partes = [];
  FILTROS_QUESTOES.forEach(function (k) {
    var v = filtros[k];
    if (v === undefined || v === null || v === '') return;
    v = String(v);
    if (k === 'limite') v = String(Math.max(1, Math.min(20, Number(v) || 20)));
    if (!/^[\w.=:-]{1,400}$/.test(v)) throw new Error('Filtro inválido: ' + k);
    partes.push(k + '=' + encodeURIComponent(v));
  });
  return partes.length ? '?' + partes.join('&') : '';
}

function idMediciner_(id) {
  id = String(id || '');
  if (!/^[\w-]{1,64}$/.test(id)) throw new Error('Questão inválida.');
  return id;
}

/** Chama a API da Mediciner com a chave guardada. Devolve o JSON ({success, data, meta}). */
function chamarMediciner_(chave, metodo, caminho, opcoes) {
  opcoes = opcoes || {};
  var cab = { Authorization: 'Bearer ' + chave };
  if (opcoes.aluno) cab['X-Aluno-Id'] = opcoes.aluno === true ? MEDICINER_ALUNO : String(opcoes.aluno);
  var pedido = { method: metodo.toLowerCase(), headers: cab, muteHttpExceptions: true };
  if (opcoes.corpo) {
    pedido.contentType = 'application/json';
    pedido.payload = JSON.stringify(opcoes.corpo);
  }
  var r = UrlFetchApp.fetch(MEDICINER_URL + caminho, pedido);
  var status = r.getResponseCode();
  var corpo = {};
  try {
    corpo = JSON.parse(r.getContentText() || '{}');
  } catch (e) {
    corpo = {};
  }
  if (status >= 200 && status < 300 && corpo.success !== false) return corpo;
  throw new Error(erroMediciner_(status, corpo));
}

function erroMediciner_(status, corpo) {
  var e = (corpo && corpo.error) || {};
  var detalhe = e.message ? ' (' + e.message + ')' : '';
  if (e.code === 'QUESTAO_ANULADA') return 'Esta questão foi anulada pela banca e não tem gabarito.' + (e.details && e.details.motivo_anulacao ? ' ' + e.details.motivo_anulacao : '');
  if (status === 401) return 'A Mediciner não aceitou a chave. Confira em Configurações › Banco de questões.';
  if (status === 403) return 'A Mediciner recusou: a cota de questões do mês acabou ou o acesso foi bloqueado.' + detalhe;
  if (status === 404) return 'A Mediciner não encontrou esta questão.' + detalhe;
  if (status === 429) return 'Muitas consultas seguidas à Mediciner (limite por minuto). Espere um minuto e tente de novo.';
  return 'A Mediciner respondeu com erro ' + status + detalhe + '.';
}
