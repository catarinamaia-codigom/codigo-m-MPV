// Transforma as abas "cruas" (texto, como vêm da planilha) no modelo
// usado pelas telas: tipos corretos, datas padronizadas, Config organizada.
// Funções puras — fáceis de testar e iguais para JSON ou planilha.

import { ehPrivado } from '../regras/compartilhar.js';
import { normalizarData, normalizarHora, dataDoId } from '../util/datas.js';
import { lista } from '../util/texto.js';
import { GOOGLE } from '../config.js';

/** Respostas por mês no banco de questões para cada aluna, se a Catarina não mudar (o mesmo do script). */
export const LIMITE_ALUNA_PADRAO = 20;

const txt = (v) => String(v ?? '').trim();
const bool = (v) => ['true', 'sim', 'verdadeiro', '1', 'x', 'feito'].includes(txt(v).toLowerCase());
const num = (v, padrao = 0) => {
  const n = parseFloat(txt(v).replace(',', '.'));
  return Number.isFinite(n) ? n : padrao;
};

/** Junta à lista da Config as opções-padrão que ainda não estão nela (sem repetir). */
const comPadroes = (lista, padroes) => {
  const chave = (s) => s.normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase().trim();
  const saida = [...lista];
  for (const p of padroes) if (!saida.some((x) => chave(x) === chave(p))) saida.push(p);
  return saida;
};

/**
 * Ligações extras com outros assuntos ("atalhos"), gravadas como
 * "cadeira_id::assunto; cadeira_id::assunto". Ex.: material de Coração que
 * também aparece em Músculos do tórax.
 */
export function lerAtalhos(texto) {
  return lista(texto)
    .map((item) => {
      const [cadeiraId, ...resto] = item.split('::');
      return { cadeiraId: txt(cadeiraId), assunto: txt(resto.join('::')) };
    })
    .filter((r) => r.cadeiraId && r.assunto);
}
export const gravarAtalhos = (refs) => refs.map((r) => `${r.cadeiraId}::${r.assunto}`).join('; ');

/** Fila da dúvida na sessão de estudo ('' = sem classificação, continua visível). */
export const FILAS_DUVIDA = [
  { id: 'lacuna', nome: 'Lacuna que trava o entendimento' },
  { id: 'conceito', nome: 'Conceito novo ou pouco explicado' },
  { id: 'aprofundamento', nome: 'Aprofundamento' },
  { id: 'curiosidade', nome: 'Curiosidade' },
];
export function filaDuvida(v) {
  const t = txt(v).normalize('NFD').replace(/[\u0300-\u036f]/g, '').toLowerCase();
  return FILAS_DUVIDA.find((f) => t.startsWith(f.id.slice(0, 5)))?.id ?? '';
}
export const prioridadeDuvida = (v) => {
  const t = txt(v).toLowerCase();
  return t.startsWith('a') ? 'alta' : t.startsWith('m') ? 'media' : t.startsWith('b') ? 'baixa' : '';
};

/** Alternativas: uma por linha; nas linhas antigas, separadas por "; " antes da letra (o texto pode ter vírgula e ponto e vírgula). */
export function lerAlternativas(v) {
  const t = txt(v);
  if (!t.includes('\n') && !/^[A-Ea-e]\s*[).:\-–]/.test(t)) return lista(t);
  return t.split(/\n|;\s*(?=[A-Ea-e]\s*[).:\-–])/).map((a) => a.trim()).filter(Boolean);
}

/** Etapas de uma produção (JSON [[passo, texto], …]); texto solto vira uma etapa só. */
export function lerEtapas(v) {
  const t = txt(v);
  if (!t) return [];
  try {
    const j = JSON.parse(t);
    if (Array.isArray(j)) return j.filter((e) => Array.isArray(e)).map(([p, x]) => [txt(p), String(x ?? '')]);
  } catch {
    /* texto antigo */
  }
  return [['Texto', t]];
}

/** Turmas que sempre aparecem (aulas para a turma inteira). */
const TURMAS_GERAIS = ['', 'todas', 'geral', 'todos'];

/**
 * Aba Config (colunas: grupo | chave | valor | obs) -> objeto organizado.
 * Itens de lista (tipos de material, motivos, atalhos) são uma linha cada,
 * para ficar fácil acrescentar ou apagar direto na planilha.
 */
export function lerConfig(linhas = []) {
  const grupos = {};
  for (const l of linhas) {
    const grupo = txt(l.grupo).toLowerCase();
    if (!grupo) continue;
    (grupos[grupo] ??= []).push({ chave: txt(l.chave), valor: txt(l.valor), obs: txt(l.obs) });
  }
  const mapa = (g) => Object.fromEntries((grupos[g] ?? []).map((i) => [i.chave, i.valor]));
  const geral = mapa('geral');
  const sug = mapa('sugestoes');

  return {
    periodo: geral.periodo || '1M',
    semestre: geral.semestre || '',
    aluna: geral.aluna || '',
    turma: geral.turma || '',
    turmasVisiveis: lista(geral.turmas_visiveis).map((t) => t.toUpperCase()),
    dataSimulada: normalizarData(geral.data_simulada),
    iaUrl: geral.ia_url || 'https://claude.ai/new',
    sugestoes: {
      janelaAvaliacaoDias: num(sug.janela_avaliacao_dias, 14),
      revisaoIntervalos: lista(sug.revisao_intervalos_dias).map((n) => num(n)).filter((n) => n > 0),
      preLeitura: sug.pre_leitura === undefined ? true : bool(sug.pre_leitura),
      max: num(sug.max_sugestoes, 4),
    },
    cronograma: mapa('cronograma'),
    tiposMaterial: (() => {
      const tipos = (grupos.tipo_material ?? []).map((i) => ({ nome: i.chave, icone: i.valor || 'arquivo' }));
      if (!tipos.some((t) => t.icone === 'infografico')) tipos.splice(Math.min(2, tipos.length), 0, { nome: 'Infográfico', icone: 'infografico' });
      // Tipos que o Código M sempre oferece (dá para renomear/acrescentar outros na Config)
      const padrao = [
        ['Gravação de aula', 'gravacao'], ['Goodnotes | Pessoal', 'goodnotes'], ['Goodnotes | Colaborativo', 'goodnotes'],
        ['Link de site', 'link'], ['Trabalho da disciplina', 'trabalho'], ['Trabalho extra', 'trabalho'],
        // Método: fontes e produções
        ['Vídeo do YouTube', 'video'], ['Aula de outra plataforma', 'video'], ['Foto / lâmina', 'imagem'], ['Áudio', 'gravacao'],
        ['Conversa com tutor (IA)', 'ia'], ['Prova antiga', 'prova'], ['Resumativo', 'resumo'],
        // Subtópicos à parte (não poluem os materiais do assunto)
        ['Aprofundamento e resolução de questão', 'questoes'], ['Material de dúvida', 'duvidas'],
      ];
      for (const [nome, icone] of padrao) if (!tipos.some((t) => t.nome.toLowerCase() === nome.toLowerCase())) tipos.push({ nome, icone });
      return tipos;
    })(),
    motivosDuvida: comPadroes((grupos.motivo_duvida ?? []).map((i) => i.chave).filter(Boolean), ['Errei questão', 'Não conhecia', 'Curiosidade']),
    tiposAtividade: comPadroes((grupos.tipo_atividade ?? []).map((i) => i.chave).filter(Boolean), [
      'Estudo', 'Solucionar dúvidas', 'Resolver questões', 'Responder flashcards', 'Fazer infográfico', 'Leitura de artigo', 'Procurar artigos',
      'Escrevendo trabalho', 'Atividade extra', 'Atividade estratégica', 'Atividade de foco residência',
    ]),
    perguntasAtivas: (grupos.pergunta_ativa ?? []).map((i) => i.valor || i.chave).filter(Boolean),
    // Roteiro do resumativo (aba Config, grupo "resumativo": uma linha por passo, na ordem). Editável para amadurecer com o uso.
    roteiroResumativo: (grupos.resumativo ?? []).map((i) => txt(i.valor || i.chave)).filter(Boolean).length
      ? grupos.resumativo.map((i) => txt(i.valor || i.chave)).filter(Boolean)
      : ['Explique de memória', 'Confira nas fontes', 'Complete o que faltou'],
    // Retomadas (grupo "retomada"): dias depois de errar, chutar, sanar uma dúvida ou concluir um resumativo
    retomada: {
      erro: num(mapa('retomada').erro, 3),
      chute: num(mapa('retomada').chute, 2),
      duvida: num(mapa('retomada').duvida, 7),
      producao: num(mapa('retomada').producao, 7),
    },
    tiposAvaliacao: (grupos.tipo_avaliacao ?? []).map((i) => i.chave).filter(Boolean).length
      ? grupos.tipo_avaliacao.map((i) => i.chave).filter(Boolean)
      : ['Prova teórica', 'Prova prática', 'Trabalho oral', 'Seminário', 'Prova integrada', 'Trabalho', 'Outro'],
    atalhosIA: (grupos.atalho_ia ?? []).map((i) => ({ nome: i.chave, prompt: i.valor })),
    formulasNota: mapa('formula_nota'),
    motivosQuestao: (grupos.motivo_questao ?? []).map((i) => i.chave).filter(Boolean).length
      ? grupos.motivo_questao.map((i) => i.chave).filter(Boolean)
      : ['Não sabia o conteúdo', 'Confundi conceitos', 'Li errado / desatenção', 'Esqueci', 'Interpretação do enunciado', 'Necessita aprofundamento'],
    origensMaterial: ['Minha', 'Turma', 'Professor', 'Livro', 'IA'],
    caixaUrl: txt(mapa('caixa').url) || GOOGLE.portalUrl || '',
    notas: {
      mediaAprovacao: num(mapa('notas').media_aprovacao, 7),
      mediaFinal: num(mapa('notas').media_final, 5),
      mediaMinimaFinal: num(mapa('notas').media_minima_final, 0),
    },
    retencaoDesejada: Math.min(0.97, Math.max(0.7, num(mapa('metodo').retencao_desejada, 0.9))),
    cartoesNovosPorDia: num(mapa('metodo').novos_por_dia, 20),
    grupos, // acesso genérico a qualquer grupo novo criado na planilha
  };
}

/** Aceita turma única ("TA1") ou várias ("TA1/TA2"): visível se alguma estiver na lista. */
export function turmaVisivel(turma, turmasVisiveis) {
  const t = txt(turma).toUpperCase();
  if (TURMAS_GERAIS.includes(t.toLowerCase())) return true;
  return t.split(/[\/,;]/).map((x) => x.trim()).some((x) => turmasVisiveis.includes(x));
}

/** Horário embutido nos ids criados pelo site ("D-lq3k9x" -> número); 0 se não tiver. */
const ordemId = (id) => {
  const n = parseInt(String(id).split('-').pop(), 36);
  return Number.isFinite(n) ? n : 0;
};

const porDataHora = (a, b) =>
  (a.data + (a.inicio || a.hora || '')).localeCompare(b.data + (b.inicio || b.hora || ''));

/** Abas cruas -> modelo completo usado pelas telas. */
export function normalizar(abas, { modo = 'simulacao', hojeReal } = {}) {
  const config = lerConfig(abas.Config);

  const modulos = (abas.Modulos ?? [])
    .map((m) => ({ id: txt(m.id), periodo: txt(m.periodo), nome: txt(m.nome), ordem: num(m.ordem, 99), tipo: txt(m.tipo) }))
    .filter((m) => m.id)
    .sort((a, b) => a.ordem - b.ordem);

  const cadeiras = (abas.Cadeiras ?? [])
    .map((c) => ({ id: txt(c.id), moduloId: txt(c.modulo_id), nome: txt(c.nome), ordem: num(c.ordem, 99) }))
    .filter((c) => c.id)
    .sort((a, b) => a.ordem - b.ordem);

  const todasAulas = (abas.Aulas ?? [])
    .map((a) => ({
      id: txt(a.id),
      data: normalizarData(a.data),
      inicio: normalizarHora(a.inicio),
      fim: normalizarHora(a.fim),
      cadeiraId: txt(a.cadeira_id),
      assunto: txt(a.assunto),
      tipo: txt(a.tipo),
      turma: txt(a.turma) || 'Todas',
      local: txt(a.local),
      professor: txt(a.professor),
      aconteceu: bool(a.aconteceu),
      presente: bool(a.presente),
    }))
    .filter((a) => a.data)
    .sort(porDataHora);

  const avaliacoesTodas = (abas.Avaliacoes ?? [])
    .map((a) => ({
      id: txt(a.id),
      data: normalizarData(a.data),
      hora: normalizarHora(a.hora),
      fim: normalizarHora(a.fim),
      cadeiraId: txt(a.cadeira_id),
      titulo: txt(a.titulo),
      tipo: txt(a.tipo),
      conteudo: txt(a.conteudo),
      turma: txt(a.turma) || 'Todas',
      local: txt(a.local),
      obs: txt(a.obs),
      link: txt(a.link),
      vale: txt(a.vale) === '' ? null : num(a.vale, 10),
      nota: txt(a.nota) === '' ? null : num(a.nota, 0),
      entrega: txt(a.entrega),
      de: txt(a._de), // 'dona' = avaliação compartilhada pela Catarina (visão da aluna)
    }))
    .filter((a) => a.data)
    .sort(porDataHora);

  const estudos = (abas.Estudos ?? [])
    .map((e) => ({
      id: txt(e.id),
      data: normalizarData(e.data),
      inicio: normalizarHora(e.inicio),
      fim: normalizarHora(e.fim),
      cadeiraId: txt(e.cadeira_id),
      assunto: txt(e.assunto),
      atividade: txt(e.atividade),
      feito: bool(e.feito),
      tipo: txt(e.tipo) || 'Estudo',
      obs: txt(e.obs),
      avaliacaoId: txt(e.avaliacao_id),
      de: txt(e._de), // sigla da aluna convidada (visão da Catarina)
    }))
    .filter((e) => e.id && e.atividade)
    .sort((a, b) => (a.data ? 0 : 1) - (b.data ? 0 : 1) || porDataHora(a, b));

  const pendencias = (abas.Pendencias ?? [])
    .map((p) => ({
      id: txt(p.id),
      descricao: txt(p.descricao),
      cadeiraId: txt(p.cadeira_id),
      prazo: normalizarData(p.prazo),
      feita: ['feita', 'concluida', 'concluída', 'ok'].includes(txt(p.status).toLowerCase()),
      prioridade: txt(p.prioridade) || 'Média',
      criada: dataDoId(p.id), // dia em que foi escrita (lido do id)
    }))
    .filter((p) => p.descricao);

  const feriados = (abas.Feriados ?? [])
    .map((f) => ({ data: normalizarData(f.data), nome: txt(f.nome) }))
    .filter((f) => f.data);

  const duvidas = (abas.Duvidas ?? [])
    .map((d) => ({
      id: txt(d.id),
      criada: normalizarData(d.criada),
      cadeiraId: txt(d.cadeira_id),
      assunto: txt(d.assunto),
      pergunta: txt(d.pergunta),
      motivo: txt(d.motivo),
      tentativa: txt(d.tentativa),
      resposta: txt(d.resposta),
      fonte: txt(d.fonte),
      link: txt(d.link),
      sanada: ['sanada', 'resolvida', 'ok', 'feita'].includes(txt(d.status).toLowerCase()),
      // Andamento (Aberta / Em estudo / Sanada) e prioridade são independentes; fila vazia = sem classificação
      andamento: ['sanada', 'resolvida', 'ok', 'feita'].includes(txt(d.status).toLowerCase()) ? 'Sanada' : /estud|andamento/i.test(txt(d.status)) ? 'Em estudo' : 'Aberta',
      sanadaEm: normalizarData(d.sanada_em),
      imagem: txt(d.imagem),
      materialId: txt(d.material_id),
      assuntosExtra: lerAtalhos(d.assuntos_extra),
      questaoId: txt(d.questao_id), // nasceu de uma questão errada no banco: "Rever questão"
      aulaId: txt(d.aula_id),
      sessaoId: txt(d.sessao_id),
      audioMs: txt(d.audio_ms) === '' ? null : Math.max(0, Math.round(num(d.audio_ms))),
      fila: filaDuvida(d.fila),
      prioridade: prioridadeDuvida(d.prioridade),
      cartaoId: txt(d.cartao_id),
      conceitos: lista(d.conceitos),
      de: txt(d._de), // sigla da aluna convidada (visão da Catarina)
    }))
    .filter((d) => d.id && d.pergunta)
    // Mais novas em cima: pela data e, no mesmo dia, pela ordem em que foram escritas (o id carrega o horário)
    .sort((a, b) => b.criada.localeCompare(a.criada) || ordemId(b.id) - ordemId(a.id));

  const questoes = (abas.Questoes ?? [])
    .map((q) => ({
      id: txt(q.id),
      data: normalizarData(q.data),
      cadeiraId: txt(q.cadeira_id),
      assunto: txt(q.assunto),
      fonte: txt(q.fonte),
      resultado: (() => {
        const r = txt(q.resultado).toLowerCase();
        return r.startsWith('ac') ? 'Acertou' : r.startsWith('ch') ? 'Chutou' : r.startsWith('er') ? 'Errou' : '';
      })(),
      confianca: Math.min(5, Math.max(1, Math.round(num(q.confianca, 3)))),
      motivos: lista(q.motivos),
      obs: txt(q.obs),
      imagem: txt(q.imagem),
      // Banco de questões (Mediciner): de onde veio e o que marcou
      banco: txt(q.banco),
      bancoId: txt(q.banco_id),
      origem: txt(q.origem),
      banca: txt(q.banca),
      ano: txt(q.ano),
      caderno: txt(q.caderno),
      marcada: txt(q.marcada),
      gabarito: txt(q.gabarito),
      // Método: momento (estudar/revisar), finalidade (fixação/retomada), formato e a captura de que é tentativa.
      // Questões antigas ficam sem classificação até haver evidência.
      momento: txt(q.momento).toLowerCase(),
      finalidade: txt(q.finalidade).toLowerCase(),
      formato: txt(q.formato).toLowerCase(),
      capturaId: txt(q.captura_id),
      resposta: txt(q.resposta),
      correcao: txt(q.correcao),
      enunciado: txt(q.enunciado),
      alternativas: txt(q.alternativas).split('\n').map((l) => l.trim()).filter(Boolean),
      sessaoId: txt(q.sessao_id),
      tema: txt(q.tema),
    }))
    .filter((q) => q.id && q.resultado)
    .sort((a, b) => b.data.localeCompare(a.data));

  const notas = (abas.Notas ?? [])
    .map((n) => {
      const vale = num(n.vale, 10) || 10;
      return {
        id: txt(n.id),
        cadeiraId: txt(n.cadeira_id),
        avaliacaoId: txt(n.avaliacao_id),
        nome: txt(n.nome),
        vale,
        peso: txt(n.peso) === '' ? vale : num(n.peso, vale),
        nota: txt(n.nota) === '' ? null : num(n.nota, 0),
        bonus: txt(n.bonus).toLowerCase() === 'sim' || txt(n.bonus).toLowerCase() === 'true',
        obs: txt(n.obs),
      };
    })
    .filter((n) => n.id && n.nome);

  // Também lê linhas gravadas pelo script do Classroom (nomes de coluna alternativos)
  const materiais = (abas.Materiais ?? [])
    .map((x) => {
      // Cópias de outro drive (dados/importados.js) têm o arquivo no próprio id: M-<id do Drive>
      const driveId = txt(x.drive_id || x.arquivo_id || x.id_drive) || (txt(x.id).match(/^M-([\w-]{25,})$/)?.[1] ?? '');
      return {
        id: txt(x.id || x.material_id || driveId),
        criado: normalizarData(x.criado || x.data || x.importado_em),
        cadeiraId: txt(x.cadeira_id),
        assunto: txt(x.assunto),
        tipo: txt(x.tipo) || 'Arquivo',
        titulo: txt(x.titulo || x.nome || x.titulo_original || x.nome_original),
        link: txt(x.link || x.url || x.link_drive) || (driveId ? `https://drive.google.com/file/d/${driveId}/view` : ''),
        origem: txt(x.origem || x.fonte) || 'Minha',
        copiado: bool(x.copiado),
        obs: txt(x.obs),
        driveId,
        hash: txt(x.hash),
        nomeOriginal: txt(x.nome_original),
        autor: txt(x.autor),
        avaliacaoId: txt(x.avaliacao_id),
        assuntosExtra: lerAtalhos(x.assuntos_extra),
        status: txt(x.status), // '' | 'A excluir' | 'Excluído'
        // Método: aulas ligadas (um arquivo, vários vínculos), proveniência, localização, conferência e originais
        aulaIds: lista(x.aula_ids),
        proveniencia: txt(x.proveniencia).toLowerCase(),
        localizacao: txt(x.localizacao),
        conferido: txt(x.conferido).toLowerCase(),
        originais: lista(x.originais),
        anotadoDe: txt(x.anotado_de),
        sessaoId: txt(x.sessao_id),
        conceitos: lista(x.conceitos),
        privado: ehPrivado(x.compartilhar), // true = só a Catarina vê
        de: txt(x._de), // 'dona' = material da Catarina (visão da aluna)
      };
    })
    .filter((x) => x.id && (x.titulo || x.link))
    .sort((a, b) => b.criado.localeCompare(a.criado));

  const cartoes = (abas.Cartoes ?? [])
    .map((c) => ({
      id: txt(c.id),
      criado: normalizarData(c.criado),
      cadeiraId: txt(c.cadeira_id),
      assunto: txt(c.assunto),
      frente: txt(c.frente),
      verso: txt(c.verso),
      fonte: txt(c.fonte),
      validado: !['automatico', 'automático', 'ia', 'anki'].includes(txt(c.origem).toLowerCase()),
      origem: txt(c.origem) || 'Validado',
      vence: normalizarData(c.vence),
      estabilidade: num(c.estabilidade, 0),
      dificuldade: num(c.dificuldade, 0),
      revisoes: num(c.revisoes, 0),
      lapsos: num(c.lapsos, 0),
      ultima: normalizarData(c.ultima),
      imagemFrente: txt(c.imagem_frente),
      imagemVerso: txt(c.imagem_verso),
      ankiId: txt(c.anki_id),
      duvidaId: txt(c.duvida_id),
      erro: txt(c.erro), // erro anotado durante a revisão
      erroConserto: txt(c.erro_conserto),
      erroEm: normalizarData(c.erro_em),
      suspenso: bool(c.suspenso), // fora da fila até corrigir
      de: txt(c._de), // 'dona' (visão da aluna) ou sigla da aluna (visão da Catarina)
    }))
    .filter((c) => c.id && c.frente);

  const revisoes = (abas.Revisoes ?? [])
    .map((r) => ({ data: normalizarData(r.data), cartaoId: txt(r.cartao_id), nota: num(r.nota, 0), intervalo: num(r.intervalo, 0) }))
    .filter((r) => r.data && r.cartaoId && r.nota >= 1);

  const convites = (abas.Convites ?? [])
    .map((c) => ({
      email: txt(c.email).toLowerCase(), nome: txt(c.nome), sigla: txt(c.sigla).toUpperCase(), convidadoEm: normalizarData(c.convidado_em),
      papel: txt(c.papel).toLowerCase() || 'leitura', status: txt(c.status), obs: txt(c.obs), planilhaId: txt(c.planilha_id), aceiteEm: normalizarData(c.aceite_em),
      // Banco de questões: respostas por mês (vazio = 20, o padrão do script)
      limiteQuestoes: txt(c.limite_questoes) === '' ? LIMITE_ALUNA_PADRAO : Math.max(0, Math.floor(num(c.limite_questoes, LIMITE_ALUNA_PADRAO))),
    }))
    .filter((c) => c.email);

  const assuntos = (abas.Assuntos ?? [])
    .map((a) => ({ id: txt(a.id), cadeiraId: txt(a.cadeira_id), assunto: txt(a.assunto), secundaria: txt(a.cadeira_secundaria), criado: normalizarData(a.criado), obs: txt(a.obs), conceitos: lista(a.conceitos) }))
    .filter((a) => a.id && a.cadeiraId && a.assunto);

  const visivel = (x) => turmaVisivel(x.turma, config.turmasVisiveis);

  // ── Método Código M ──
  const estados = ['aberta', 'pausada', 'planejada', 'concluida'];
  const sessoes = (abas.Sessoes ?? [])
    .map((x) => ({
      id: txt(x.id), momento: txt(x.momento).toLowerCase(),
      estado: estados.includes(txt(x.estado).toLowerCase().replace('í', 'i')) ? txt(x.estado).toLowerCase().replace('í', 'i') : 'aberta',
      cadeiraId: txt(x.cadeira_id), assunto: txt(x.assunto), aulaId: txt(x.aula_id), estudoId: txt(x.estudo_id),
      objetivo: txt(x.objetivo), registroId: txt(x.registro_id), proximaAcao: txt(x.proxima_acao).toLowerCase(), proximaData: normalizarData(x.proxima_data),
      audioMaterialId: txt(x.audio_material_id), criada: txt(x.criada), atualizada: txt(x.atualizada) || txt(x.criada), obs: txt(x.obs),
    }))
    .filter((x) => x.id)
    .sort((a, b) => b.atualizada.localeCompare(a.atualizada));

  const producoes = (abas.Producoes ?? [])
    .map((x) => ({
      id: txt(x.id), criada: txt(x.criada), atualizada: txt(x.atualizada) || txt(x.criada), cadeiraId: txt(x.cadeira_id), assunto: txt(x.assunto),
      tipo: txt(x.tipo).toLowerCase() || 'resumativo', titulo: txt(x.titulo), etapas: lerEtapas(x.etapas), materialId: txt(x.material_id),
      fontes: lista(x.fontes), sessaoId: txt(x.sessao_id), estado: /conclu/i.test(txt(x.estado)) ? 'concluida' : 'rascunho',
      roteiro: txt(x.roteiro), conceitos: lista(x.conceitos), obs: txt(x.obs),
    }))
    .filter((x) => x.id)
    .sort((a, b) => b.atualizada.localeCompare(a.atualizada));

  const capturas = (abas.Capturas ?? [])
    .map((x) => ({
      id: txt(x.id), criada: normalizarData(x.criada), cadeiraId: txt(x.cadeira_id), assunto: txt(x.assunto), aulaId: txt(x.aula_id),
      origem: txt(x.origem) || 'Própria', prova: txt(x.prova), pagina: txt(x.pagina), numero: txt(x.numero), enunciado: txt(x.enunciado),
      imagem: txt(x.imagem), alternativas: lerAlternativas(x.alternativas), gabarito: txt(x.gabarito), comentario: txt(x.comentario),
      materialId: txt(x.material_id), bancoId: txt(x.banco_id), obs: txt(x.obs), arquivada: /arquiv/i.test(txt(x.status)),
      assuntosExtra: lerAtalhos(x.assuntos_extra),
    }))
    .filter((x) => x.id)
    .sort((a, b) => b.criada.localeCompare(a.criada) || ordemId(b.id) - ordemId(a.id));

  const atividades = (abas.Atividades ?? [])
    .map((x) => ({
      id: txt(x.id), data: normalizarData(x.data), momento: txt(x.momento).toLowerCase(), finalidade: txt(x.finalidade).toLowerCase(),
      formato: txt(x.formato).toLowerCase(), cadeiraId: txt(x.cadeira_id), assunto: txt(x.assunto), refAba: txt(x.ref_aba), refId: txt(x.ref_id),
      resultado: txt(x.resultado), confianca: txt(x.confianca) === '' ? null : Math.min(5, Math.max(1, Math.round(num(x.confianca, 3)))),
      motivo: txt(x.motivo), sessaoId: txt(x.sessao_id), inicio: txt(x.inicio), fim: txt(x.fim), obs: txt(x.obs),
    }))
    .filter((x) => x.id)
    .sort((a, b) => b.data.localeCompare(a.data) || ordemId(b.id) - ordemId(a.id));

  const anotacoes = (abas.Anotacoes ?? [])
    .map((x) => ({
      id: txt(x.id), criada: txt(x.criada), atualizada: txt(x.atualizada) || txt(x.criada), cadeiraId: txt(x.cadeira_id), assunto: txt(x.assunto),
      texto: txt(x.texto), refAba: txt(x.ref_aba), refId: txt(x.ref_id), local: txt(x.local), status: txt(x.status),
    }))
    .filter((x) => x.id && x.texto && !/exclu/i.test(x.status))
    .sort((a, b) => b.criada.localeCompare(a.criada) || ordemId(b.id) - ordemId(a.id));

  // Amigos (simulação de notas): as notas ficam num JSON por amigo
  const amigos = (abas.Amigos ?? [])
    .map((x) => {
      let notas = {};
      try {
        notas = JSON.parse(txt(x.notas) || '{}') || {};
      } catch {
        notas = {};
      }
      return { id: txt(x.id), nome: txt(x.nome), criado: txt(x.criado), atualizado: txt(x.atualizado), notas, status: txt(x.status) };
    })
    .filter((x) => x.id && x.nome && !/exclu/i.test(x.status))
    .sort((a, b) => a.nome.localeCompare(b.nome, 'pt-BR'));

  return {
    modo,
    amigos,
    anotacoes,
    hoje: config.dataSimulada || hojeReal,
    config,
    modulos,
    cadeiras,
    aulas: todasAulas.filter(visivel), // só Todas + turmas visíveis (TA, TA1, TA2)
    todasAulas,
    avaliacoes: avaliacoesTodas.filter(visivel),
    estudos,
    pendencias,
    feriados,
    duvidas,
    questoes,
    notas,
    materiais: materiais.filter((x) => !/^(a excluir|exclu[ií]do)$/i.test(x.status)), // ativos
    materiaisAExcluir: materiais.filter((x) => /^a excluir$/i.test(x.status)), // esperando confirmação em Pendências
    cartoes,
    revisoes,
    convites,
    assuntos,
    sessoes,
    producoes,
    capturas,
    atividades,
  };
}
