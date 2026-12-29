// Formulários de cadastro e edição ("+ Registrar" e cliques nos itens).
// Com login gravam na planilha (e os arquivos no Drive); no modo simulação
// ficam só nesta aba (somem ao recarregar).

import { acertarAcessoDrive } from '../ui/compartilhar.js';
import { abrirFormulario } from '../ui/formulario.js';
import { aviso, fecharModal } from '../ui/componentes.js';
import { icone } from '../ui/icones.js';
import { adicionar, adicionarVarias, atualizar, emSimulacao, novoId } from '../dados/dataSource.js';
import { assuntosDaCadeira, mesmoAssunto } from '../regras/dominio.js';
import { gravarAtalhos } from '../dados/normalizar.js';
import { formatoCurto } from '../util/datas.js';
import { guardarArquivo, previaDestino, reclassificar, papelAtual, enviarPelaCaixa } from '../dados/arquivos.js';
import { avisarMudanca } from '../dados/dataSource.js';
import { nomeCadeira } from '../dados/consultas.js';
import { lembrarEnvio, esquecerEnvio } from '../dados/envios.js';


const onde = () => (emSimulacao() ? 'só nesta sessão (simulação)' : 'na planilha');
const salvo = (o) => aviso(`${o} salvo ${onde()}.`);
const ops = (lista) => lista.map((x) => ({ valor: x, texto: x }));
const numero = (v) => String(v ?? '').replace(',', '.');

/** Opções de cadeira agrupadas: módulos (para provas integradas) e cadeiras, com o período. */
export function opcoesCadeira(m, { incluirModulos = false, vazio = false, textoVazio = '— nenhuma —' } = {}) {
  const lista = vazio ? [{ valor: '', texto: textoVazio }] : [];
  for (const mod of m.modulos) {
    if (incluirModulos) lista.push({ valor: mod.id, texto: `${mod.nome} ${mod.periodo} (módulo inteiro)` });
    for (const c of m.cadeiras.filter((x) => x.moduloId === mod.id)) lista.push({ valor: c.id, texto: nomeCadeira(m, c.id) });
  }
  return lista;
}

const campoCadeira = (m, valor, extra = {}) => ({
  nome: 'cadeira_id', rotulo: 'Cadeira', tipo: 'select', opcoes: opcoesCadeira(m, extra), valor, obrigatorio: !extra.vazio,
});
const campoAssunto = (m, valor, obrigatorio = false) => ({
  nome: 'assunto', rotulo: 'Assunto', valor, largo: true, obrigatorio, dependeDe: 'cadeira_id',
  sugestoes: (cad) => (cad ? assuntosDaCadeira(m, cad) : []), dica: 'Comece a digitar: aparecem os assuntos das aulas.',
});
/** Avaliações para ligar um item (da cadeira escolhida; sem cadeira = todas). */
const campoAvaliacao = (m, cadeiraId, valor = '', rotulo = 'Avaliação ligada') => {
  const avs = m.avaliacoes.filter((a) => !cadeiraId || a.cadeiraId === cadeiraId);
  return {
    nome: 'avaliacao_id', rotulo, tipo: 'select', valor, largo: true,
    opcoes: [{ valor: '', texto: '— nenhuma —' }, ...avs.map((a) => ({ valor: a.id, texto: `${formatoCurto(a.data)} · ${a.titulo}${cadeiraId ? '' : ` (${nomeCadeira(m, a.cadeiraId)})`}` }))],
  };
};
/**
 * "Também aparece em": outros assuntos da mesma cadeira onde o item vira atalho.
 * Só entra no formulário quando a cadeira já é conhecida.
 */
const campoAtalhos = (m, cadeiraId, assunto, refs = []) => {
  if (!cadeiraId) return [];
  const opcoes = assuntosDaCadeira(m, cadeiraId).filter((a) => !mesmoAssunto(a, assunto)).map((a) => ({ valor: `${cadeiraId}::${a}`, texto: a }));
  if (!opcoes.length) return [];
  return [{ nome: 'assuntos_extra', rotulo: 'Também aparece em (atalho)', tipo: 'checks', opcoes, largo: true, valor: gravarAtalhos(refs),
    dica: 'Marque outras aulas/assuntos onde este item deve aparecer.' }];
};
/** Material para ligar a uma dúvida (do mesmo assunto primeiro). */
const campoMaterial = (m, cadeiraId, assunto, valor = '') => {
  const daCadeira = m.materiais.filter((x) => !cadeiraId || x.cadeiraId === cadeiraId);
  const ordenados = [...daCadeira.filter((x) => mesmoAssunto(x.assunto, assunto)), ...daCadeira.filter((x) => !mesmoAssunto(x.assunto, assunto))];
  if (!ordenados.length) return [];
  return [{ nome: 'material_id', rotulo: 'Material ligado', tipo: 'select', valor, largo: true,
    opcoes: [{ valor: '', texto: '— nenhum —' }, ...ordenados.slice(0, 80).map((x) => ({ valor: x.id, texto: `${x.titulo} (${x.tipo}${x.assunto && !mesmoAssunto(x.assunto, assunto) ? ` · ${x.assunto}` : ''})` }))] }];
};

const campoImagem = (nome, rotulo, atual = '') => ({ nome, rotulo, tipo: 'arquivo', aceita: 'image/*', imagem: true, largo: true, atual: atual ? 'imagem guardada' : '' });

// ── Estudos ─────────────────────────────────────────────

/** Marca/desmarca um estudo como feito. Feito ganha a data de hoje. */
export async function marcarEstudo(m, id, feito) {
  await atualizar('Estudos', id, feito ? { feito: true, data: m.hoje } : { feito: false });
}

export function novoEstudo(m, { data = '', cadeiraId = '', assunto = '', atividade = '', tipo = 'Estudo', avaliacaoId = '' } = {}) {
  formularioEstudo(m, { data, cadeiraId, assunto, atividade, feito: false, tipo, avaliacaoId });
}

export function editarEstudo(m, e) {
  formularioEstudo(m, e);
}

function formularioEstudo(m, e) {
  const editar = Boolean(e.id);
  abrirFormulario({
    titulo: editar ? (e.tipo && e.tipo !== 'Estudo' ? e.tipo : 'Estudo') : e.tipo && e.tipo !== 'Estudo' ? 'Nova atividade' : 'Marcar estudo',
    campos: [
      { nome: 'tipo', rotulo: 'Tipo de atividade', tipo: 'radios', opcoes: ops(m.config.tiposAtividade), valor: e.tipo || 'Estudo', largo: true },
      { nome: 'atividade', rotulo: 'O que vou fazer', obrigatorio: true, largo: true, valor: e.atividade,
        sugestoes: ['Assistir à aula / ver material', 'Resumo ativo', 'Infográfico', 'Conversar com tutor (IA)', 'Elaborar dúvidas', 'Criar flashcards', 'Resolver questões', 'Estudar como cai na prova', 'Revisão'] },
      campoCadeira(m, e.cadeiraId ?? '', { vazio: true, textoVazio: 'Pessoal / sem cadeira' }),
      campoAssunto(m, e.assunto ?? ''),
      { nome: 'data', rotulo: 'Quando', tipo: 'date', valor: e.data ?? '', dica: 'Pode deixar em branco e escolher o dia depois.' },
      { nome: 'inicio', rotulo: 'Início', tipo: 'time', valor: e.inicio ?? '' },
      { nome: 'fim', rotulo: 'Fim', tipo: 'time', valor: e.fim ?? '' },
      { nome: 'feito', rotulo: 'Situação', tipo: 'check', textoCheck: 'Já fiz', valor: Boolean(e.feito) },
      campoAvaliacao(m, e.cadeiraId, e.avaliacaoId ?? '', 'Ligada a uma avaliação (trabalho, seminário…)'),
      { nome: 'obs', rotulo: 'Observação', tipo: 'textarea', valor: e.obs ?? '', largo: true, dica: 'Links colados aqui ficam clicáveis.' },
    ],
    aoSalvar: async (v) => {
      const linha = { ...v, feito: v.feito };
      if (v.feito && !v.data) linha.data = m.hoje;
      if (editar) await atualizar('Estudos', e.id, linha);
      else await adicionar('Estudos', { id: novoId('E'), ...linha });
      salvo('Estudo');
    },
  });
}

// ── Avaliações ──────────────────────────────────────────

/**
 * Aluna convidada numa avaliação compartilhada pela Catarina: a data e o
 * conteúdo são da turma; nota, entrega e observação são só dela.
 */
function minhaNotaNaAvaliacao(m, a) {
  abrirFormulario({
    titulo: a.titulo,
    intro: `${nomeCadeira(m, a.cadeiraId)} · ${a.tipo} · ${a.data.split('-').reverse().join('/')}${a.conteudo ? `\nConteúdo: ${a.conteudo}` : ''}\nData e conteúdo são da turma. Nota, entrega e observação são só suas.`,
    campos: [
      { nome: 'nota', rotulo: 'Quanto tirei', tipo: 'number', valor: a.nota ?? '', min: 0, dica: `Vale ${a.vale ?? '—'} · em branco = ainda não saiu` },
      { nome: 'entrega', rotulo: 'Entrega no Classroom', tipo: 'radios', opcoes: ops(SITUACOES_ENTREGA), valor: a.entrega || 'Pendente', largo: true },
      { nome: 'obs', rotulo: 'Minha observação', tipo: 'textarea', valor: a.obs, largo: true },
    ],
    aoSalvar: async (v) => {
      await atualizar('Avaliacoes', a.id, { nota: numero(v.nota), entrega: v.entrega, obs: v.obs });
      salvo('Avaliação');
    },
  });
}

export const SITUACOES_ENTREGA = ['Pendente', 'Enviado no Classroom', 'Não precisa'];

export function novaAvaliacao(m, { cadeiraId = '' } = {}) {
  abrirFormulario({
    titulo: 'Nova avaliação',
    campos: [
      { nome: 'titulo', rotulo: 'Título', obrigatorio: true, largo: true, dica: 'Ex.: 1º Trabalho oral de Bioquímica' },
      campoCadeira(m, cadeiraId, { incluirModulos: true }),
      { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoes: ops(m.config.tiposAvaliacao), valor: m.config.tiposAvaliacao[0], obrigatorio: true },
      { nome: 'data', rotulo: 'Data', tipo: 'date', obrigatorio: true },
      { nome: 'hora', rotulo: 'Início', tipo: 'time' },
      { nome: 'fim', rotulo: 'Fim', tipo: 'time' },
      { nome: 'local', rotulo: 'Local' },
      { nome: 'vale', rotulo: 'Vale (pontos)', tipo: 'number', min: 0 },
      { nome: 'conteudo', rotulo: 'Conteúdo', tipo: 'textarea', largo: true, dica: 'Assuntos separados por ponto e vírgula' },
      { nome: 'obs', rotulo: 'Observação', largo: true },
    ],
    aoSalvar: async (v) => {
      await adicionar('Avaliacoes', { id: novoId('AV'), turma: 'Todas', entrega: 'Pendente', ...v, vale: numero(v.vale) });
      salvo('Avaliação');
    },
  });
}

/** Abre uma avaliação para mudar data, link, observação, nota e entrega. */
export function editarAvaliacao(m, a) {
  if (a.de === 'dona') return minhaNotaNaAvaliacao(m, a);
  abrirFormulario({
    titulo: a.titulo,
    intro: `${nomeCadeira(m, a.cadeiraId)} · ${a.tipo}${a.conteudo ? `\nConteúdo: ${a.conteudo}` : ''}`,
    campos: [
      { nome: 'data', rotulo: 'Data', tipo: 'date', valor: a.data, obrigatorio: true },
      { nome: 'hora', rotulo: 'Início', tipo: 'time', valor: a.hora },
      { nome: 'vale', rotulo: 'Quanto vale', tipo: 'number', valor: a.vale ?? '', min: 0, dica: 'Pontos máximos (ex.: 4)' },
      { nome: 'nota', rotulo: 'Quanto tirei', tipo: 'number', valor: a.nota ?? '', min: 0, dica: 'Em branco = ainda não saiu' },
      { nome: 'entrega', rotulo: 'Entrega no Classroom', tipo: 'radios', opcoes: ops(SITUACOES_ENTREGA), valor: a.entrega || 'Pendente', largo: true },
      { nome: 'link', rotulo: 'Anexar material: link', tipo: 'url', largo: true, placeholder: 'https://…', dica: 'Vira um material desta avaliação (aparece também no material da cadeira).' },
      { nome: 'arquivo', rotulo: 'Ou envie o arquivo', tipo: 'arquivo', largo: true },
      { nome: 'assunto_material', rotulo: 'Ligar o material a uma aula/assunto', largo: true, sugestoes: assuntosDaCadeira(m, a.cadeiraId), dica: 'Opcional: aparece também na página desse assunto.' },
      { nome: 'obs', rotulo: 'Observação', tipo: 'textarea', valor: a.obs, largo: true, dica: 'Links colados aqui ficam clicáveis.' },
      { nome: 'local', rotulo: 'Local', valor: a.local },
      { nome: 'titulo', rotulo: 'Título', valor: a.titulo, obrigatorio: true },
    ],
    previa: (v) => (v.arquivo ? previaDestino(m, { cadeiraId: a.cadeiraId, categoria: 'avaliacao' }) : ''),
    aoSalvar: async (v, progresso) => {
      const { arquivo, link, assunto_material: assuntoMaterial, ...campos } = v;
      if (arquivo || link) {
        const r = arquivo && (await guardarArquivo(m, arquivo, {
          cadeiraId: a.cadeiraId, assunto: assuntoMaterial || v.titulo, categoria: assuntoMaterial ? 'material' : 'avaliacao', tipo: 'Avaliacao', data: v.data, progresso,
        }));
        await adicionar('Materiais', {
          id: novoId('M'), criado: m.hoje, cadeira_id: a.cadeiraId, assunto: assuntoMaterial, tipo: 'Trabalho da disciplina', origem: 'Minha',
          titulo: arquivo ? arquivo.name.replace(/\.[^.]+$/, '') : `Material: ${v.titulo}`, link: r?.link || link, avaliacao_id: a.id,
          drive_id: r && !r.simulado ? r.id : '', hash: r?.hash ?? '', nome_original: arquivo?.name ?? '',
        }, { silencioso: true });
      }
      await atualizar('Avaliacoes', a.id, { ...campos, vale: numero(campos.vale), nota: numero(campos.nota) });
      salvo('Avaliação');
    },
  });
}

export function novaPendencia(m, { cadeiraId = '' } = {}) {
  abrirFormulario({
    titulo: 'Nova pendência',
    campos: [
      { nome: 'descricao', rotulo: 'Descrição', obrigatorio: true, largo: true },
      { nome: 'prazo', rotulo: 'Prazo', tipo: 'date' },
      { nome: 'prioridade', rotulo: 'Prioridade', tipo: 'radios', opcoes: ops(['Alta', 'Média', 'Baixa']), valor: 'Média' },
      campoCadeira(m, cadeiraId, { vazio: true }),
    ],
    aoSalvar: async (v) => {
      await adicionar('Pendencias', { id: novoId('P'), status: 'Aberta', ...v });
      salvo('Pendência');
    },
  });
}

// ── Dúvidas ─────────────────────────────────────────────

/**
 * Nova dúvida (uma por vez). "Várias em sequência" troca, a qualquer momento,
 * para o painel do modo aula levando o que já foi escrito.
 * pergunta/tentativa/motivo: rascunho vindo do modo aula ("Formulário completo").
 * aoSalvo(campos): avisa quem abriu (o modo aula conta a dúvida como salva).
 */
/**
 * Arquivo anexado a uma dúvida: vai para o Drive e vira material do assunto
 * (tipo "Material de dúvida", subtópico próprio). Devolve o id do material.
 */
export async function anexarMaterialDuvida(m, anexo, { cadeiraId = '', assunto = '', pergunta = '', progresso = () => {} } = {}) {
  const ra = await guardarArquivo(m, anexo, { cadeiraId, assunto, categoria: 'duvida', tipo: 'Material de duvida', progresso, sufixo: Date.now().toString(36) });
  const idMat = novoId('M');
  const linha = {
    id: idMat, criado: m.hoje, cadeira_id: cadeiraId, assunto, tipo: 'Material de dúvida', titulo: anexo.name.replace(/\.[^.]+$/, ''),
    link: ra.simulado ? ra.id : ra.link, origem: 'Minha', obs: `Anexado à dúvida: ${String(pergunta).slice(0, 120)}`, drive_id: ra.simulado ? '' : ra.id, hash: ra.hash ?? '', nome_original: anexo.name,
  };
  if (!ra.simulado) lembrarEnvio({ driveId: ra.id, aba: 'Materiais', linha, titulo: linha.titulo });
  await adicionar('Materiais', linha, { silencioso: true });
  if (!ra.simulado) esquecerEnvio(ra.id);
  return idMat;
}

export function novaDuvida(m, { cadeiraId = '', assunto = '', materialId = '', pergunta = '', tentativa = '', motivo = '', aoSalvo = null } = {}) {
  abrirFormulario({
    titulo: 'Nova dúvida',
    intro: 'Escreva a pergunta agora. A tentativa de resposta e a resposta conferida podem ficar para depois.',
    campos: [
      { nome: 'pergunta', rotulo: 'Pergunta', tipo: 'textarea', obrigatorio: true, largo: true, valor: pergunta },
      campoCadeira(m, cadeiraId, { vazio: true, textoVazio: '— escolha —' }),
      campoAssunto(m, assunto),
      { nome: 'motivo', rotulo: 'Motivo', tipo: 'radios', opcoes: ops(m.config.motivosDuvida), largo: true, valor: motivo },
      { nome: 'tentativa', rotulo: 'Minha tentativa (sem consultar)', tipo: 'textarea', largo: true, valor: tentativa },
      campoImagem('imagem', 'Imagem (print, slide, esquema)'),
      ...campoMaterial(m, cadeiraId, assunto, materialId),
      ...campoAtalhos(m, cadeiraId, assunto),
    ],
    previa: (v) => (v.imagem ? previaDestino(m, { cadeiraId: v.cadeira_id, assunto: v.assunto, categoria: 'duvida' }) : ''),
    // Vindo do modo aula, o painel já está aberto: não precisa do botão
    acaoExtra: aoSalvo ? null : {
      texto: 'Várias em sequência',
      icone: icone('questoes', 'ic-mini'),
      titulo: 'Trocar para o modo de várias dúvidas seguidas (leva o que você já escreveu)',
      aoClicar: async (v) => {
        if (v.imagem && !confirm('No modo de várias dúvidas não vai imagem. Trocar mesmo assim (o texto vai junto)?')) return;
        fecharModal();
        (await import('../ui/modoAula.js')).abrirModoAula(m, {
          cadeiraId: v.cadeira_id, assunto: v.assunto,
          rascunho: { pergunta: v.pergunta, tentativa: v.tentativa, motivo: v.motivo },
        });
      },
    },
    aoSalvar: async (v, progresso) => {
      const { imagem, anexo, ...campos } = v;
      const r = imagem && (await guardarArquivo(m, imagem, { cadeiraId: v.cadeira_id, assunto: v.assunto, categoria: 'duvida', tipo: 'Duvida', progresso, sufixo: Date.now().toString(36) }));
      if (anexo) {
        const idMat = await anexarMaterialDuvida(m, anexo, { cadeiraId: v.cadeira_id, assunto: v.assunto, pergunta: v.pergunta, progresso });
        if (!campos.material_id) campos.material_id = idMat;
      }
      await adicionar('Duvidas', { id: novoId('D'), criada: m.hoje, status: 'Aberta', ...campos, imagem: r?.id ?? '' });
      aoSalvo?.(campos);
      salvo('Dúvida');
    },
  });
}

export function responderDuvida(m, d, { resposta = d.resposta } = {}) {
  abrirFormulario({
    titulo: 'Dúvida',
    campos: [
      { nome: 'pergunta', rotulo: 'Pergunta', tipo: 'textarea', valor: d.pergunta, largo: true, obrigatorio: true },
      campoCadeira(m, d.cadeiraId, { vazio: true, textoVazio: 'Geral (generalista)', incluirModulos: true }),
      { ...campoAssunto(m, d.assunto), dica: 'Assunto principal: escolha aqui para não precisar classificar depois.' },
      { nome: 'tentativa', rotulo: 'Minha tentativa (sem consultar)', tipo: 'textarea', valor: d.tentativa, largo: true },
      { nome: 'resposta', rotulo: 'Resposta conferida', tipo: 'textarea', valor: resposta, largo: true, linhas: 5 },
      { nome: 'anexo', rotulo: 'Imagem ou PDF da resposta', tipo: 'arquivo', imagem: true, largo: true, dica: 'Cole (⌘V / Ctrl+V), arraste ou escolha. Vira material do assunto, no subtópico “Materiais das dúvidas”, ligado a esta dúvida.' },
      { nome: 'link', rotulo: 'Link (IA, vídeo, artigo)', tipo: 'url', valor: d.link, largo: true },
      { nome: 'fonte', rotulo: 'Fonte (livro, página, artigo)', valor: d.fonte, largo: true },
      campoImagem('imagem', 'Print da dúvida', d.imagem),
      { nome: 'motivo', rotulo: 'Motivo', tipo: 'radios', opcoes: ops(m.config.motivosDuvida), valor: d.motivo, largo: true },
      ...campoMaterial(m, d.cadeiraId, d.assunto, d.materialId),
      ...campoAtalhos(m, d.cadeiraId, d.assunto, d.assuntosExtra),
      { nome: 'status', rotulo: 'Situação', tipo: 'radios', opcoes: ops(['Aberta', 'Sanada']), valor: d.sanada ? 'Sanada' : 'Aberta' },
    ],
    previa: (v) => (v.imagem ? previaDestino(m, { cadeiraId: v.cadeira_id, assunto: v.assunto, categoria: 'duvida' }) : ''),
    aoSalvar: async (v, progresso) => {
      const { imagem, anexo, ...campos } = v;
      const r = imagem && (await guardarArquivo(m, imagem, { cadeiraId: v.cadeira_id, assunto: v.assunto, categoria: 'duvida', tipo: 'Duvida', progresso, sufixo: Date.now().toString(36) }));
      if (anexo) {
        const idMat = await anexarMaterialDuvida(m, anexo, { cadeiraId: v.cadeira_id, assunto: v.assunto, pergunta: d.pergunta, progresso });
        if (!campos.material_id) campos.material_id = idMat;
      }
      // Mudou a cadeira ou o assunto: o print que já estava no Drive acompanha
      if (!r && d.imagem && (v.cadeira_id !== d.cadeiraId || v.assunto !== d.assunto)) {
        await reclassificar(m, d.imagem, { cadeiraId: v.cadeira_id, assunto: v.assunto, categoria: 'duvida' }).catch(() => {});
      }
      await atualizar('Duvidas', d.id, { ...campos, sanada_em: v.status === 'Sanada' ? d.sanadaEm || m.hoje : '', ...(r ? { imagem: r.id } : {}) });
      salvo('Dúvida');
    },
  });
}

// ── Questões ────────────────────────────────────────────

export function novaQuestao(m, { cadeiraId = '', assunto = '', fonte = '' } = {}) {
  abrirFormulario({
    titulo: 'Registrar questão',
    campos: [
      { nome: 'resultado', rotulo: 'Resultado', tipo: 'radios', opcoes: ops(['Acertou', 'Errou', 'Chutou']), obrigatorio: true, largo: true },
      { nome: 'confianca', rotulo: 'Confiança', tipo: 'radios', opcoes: [1, 2, 3, 4, 5].map((n) => ({ valor: String(n), texto: String(n) })), valor: '3', largo: true,
        dica: 'Chute com confiança 1–2 conta como erro; com 4–5 conta acerto, mas pede aprofundamento.' },
      campoCadeira(m, cadeiraId),
      campoAssunto(m, assunto, true),
      campoImagem('imagem', 'Print da questão (caderno de erros)'),
      { nome: 'enunciado', rotulo: 'Enunciado (texto)', tipo: 'textarea', largo: true, separarEm: 'alternativas', dica: 'Além do print, dá para colar o texto. Cole a questão inteira: as alternativas vão sozinhas para o campo de baixo.' },
      { nome: 'alternativas', rotulo: 'Alternativas (uma por linha)', tipo: 'textarea', largo: true, rico: false, placeholder: 'A) …\nB) …' },
      { nome: 'marcada', rotulo: 'Minha resposta', placeholder: 'Ex.: C' },
      { nome: 'gabarito', rotulo: 'Gabarito', placeholder: 'Ex.: B' },
      { nome: 'motivos', rotulo: 'Motivos', tipo: 'checks', opcoes: ops(m.config.motivosQuestao), largo: true },
      { nome: 'fonte', rotulo: 'Fonte', valor: fonte, dica: 'Ex.: Caderno GoodNotes, PI 2025.1 Q12' },
      { nome: 'data', rotulo: 'Data', tipo: 'date', valor: m.hoje, obrigatorio: true },
      { nome: 'obs', rotulo: 'Observação', largo: true },
    ],
    previa: (v) => (v.imagem ? previaDestino(m, { cadeiraId: v.cadeira_id, assunto: v.assunto, categoria: 'questao' }) : ''),
    textoBotao: 'Registrar',
    aoSalvar: async (v, progresso) => {
      const { imagem, ...campos } = v;
      const id = novoId('Q');
      const r = imagem && (await guardarArquivo(m, imagem, { cadeiraId: v.cadeira_id, assunto: v.assunto, categoria: 'questao', tipo: 'Questao', data: v.data, progresso, sufixo: id }));
      campos.alternativas = String(campos.alternativas || '').split('\n').map((l) => l.trim()).filter(Boolean).join('\n');
      campos.marcada = campos.marcada.toUpperCase();
      campos.gabarito = campos.gabarito.toUpperCase();
      await adicionar('Questoes', { id, ...campos, imagem: r?.id ?? '' });
      salvo('Questão');
    },
  });
}

/**
 * Registro só pelos totais: quantas certas, quantas erradas (e chutes) e o
 * tempo total do bloco. Vira uma linha por questão (para entrar no acerto e
 * no domínio), com o tempo dividido igualmente.
 */
export async function registrarTotais(v, { silencioso = false } = {}) {
  const inteiro = (x) => Math.max(0, Math.floor(Number(String(x).replace(',', '.')) || 0));
  const [certas, erradas, chutes] = [inteiro(v.certas), inteiro(v.erradas), inteiro(v.chutes)];
  const total = certas + erradas + chutes;
  if (!total) throw new Error('Informe pelo menos uma questão.');
  if (total > 500) throw new Error('Mais de 500 de uma vez? Divida em blocos menores.');
  const segundos = Math.round((Number(String(v.minutos).replace(',', '.')) || 0) * 60 / total) || '';
  const base = { data: v.data, cadeira_id: v.cadeira_id, assunto: v.assunto, fonte: v.fonte, motivos: '', obs: v.obs || 'Registro pelos totais', tempo_s: segundos, formato: 'totais' };
  const linhas = [
    ...Array.from({ length: certas }, () => ({ resultado: 'Acertou', confianca: '4' })),
    ...Array.from({ length: erradas }, () => ({ resultado: 'Errou', confianca: '3' })),
    ...Array.from({ length: chutes }, () => ({ resultado: 'Chutou', confianca: '2' })),
  ].map((x) => ({ id: novoId('Q'), ...base, ...x }));
  await adicionarVarias('Questoes', linhas, silencioso ? { silencioso: true } : undefined);
  return total;
}

export function questoesPorTotais(m, { cadeiraId = '', assunto = '', fonte = '' } = {}) {
  abrirFormulario({
    titulo: 'Registrar questões pelos totais',
    intro: 'Para quando você fez um bloco de questões e só quer guardar o placar: certas, erradas e o tempo total.',
    campos: [
      campoCadeira(m, cadeiraId),
      campoAssunto(m, assunto, true),
      { nome: 'certas', rotulo: 'Certas', tipo: 'number', obrigatorio: true, valor: '' },
      { nome: 'erradas', rotulo: 'Erradas', tipo: 'number', obrigatorio: true, valor: '' },
      { nome: 'chutes', rotulo: 'Acertei chutando', tipo: 'number', valor: '', dica: 'Conte à parte das certas. Pelo método, chute com pouca certeza conta como erro.' },
      { nome: 'minutos', rotulo: 'Tempo total (min)', tipo: 'number', valor: '' },
      { nome: 'fonte', rotulo: 'Fonte', valor: fonte, dica: 'Ex.: Lista do professor, Mediciner, prova 2025.1' },
      { nome: 'data', rotulo: 'Data', tipo: 'date', valor: m.hoje, obrigatorio: true },
    ],
    previa: (v) => {
      const n = ['certas', 'erradas', 'chutes'].map((k) => Math.max(0, Math.floor(Number(String(v[k]).replace(',', '.')) || 0)));
      const total = n[0] + n[1] + n[2];
      const min = Number(String(v.minutos).replace(',', '.')) || 0;
      return total ? `<p class="meta">${total} questões · ${Math.round(((n[0] + n[2]) / total) * 100)}% de acerto bruto${min ? ` · ${(min / total).toFixed(1).replace('.', ',')} min por questão` : ''}</p>` : '';
    },
    textoBotao: 'Registrar',
    aoSalvar: async (v) => {
      const total = await registrarTotais(v);
      aviso(`${total} questões registradas ${onde()}.`);
    },
  });
}

// ── Materiais ───────────────────────────────────────────

/**
 * Novo material. Do Modo Aula ou do Estudar vem o contexto: aula ligada,
 * slide de que é a versão anotada (Goodnotes), quem fez e a localização.
 */
export function novoMaterial(m, { cadeiraId = '', assunto = '', tipo = '', avaliacaoId = '', aulaId = '', anotadoDe = '', proveniencia = '', localizacao = '', sessaoId = '', aoSalvo = null } = {}) {
  formularioMaterial(m, { cadeiraId, assunto, tipo: tipo || m.config.tiposMaterial[0]?.nome, origem: 'Minha', avaliacaoId, aulaIds: aulaId ? [aulaId] : [], anotadoDe, proveniencia, localizacao, sessaoId, aoSalvo });
}

export function editarMaterial(m, x) {
  formularioMaterial(m, x);
}

/** Aulas do assunto (para ligar um material a uma ou várias aulas). */
const aulasDoAssunto = (m, cadeiraId, assunto) =>
  m.aulas.filter((a) => a.cadeiraId === cadeiraId && mesmoAssunto(a.assunto, assunto)).map((a) => ({ valor: a.id, texto: `${a.data.split('-').reverse().slice(0, 2).join('/')} ${a.tipo}${a.turma && a.turma !== 'Todas' ? ` ${a.turma}` : ''}` }));

/** Slides do assunto (para marcar de qual slide um Goodnotes é a versão anotada). */
const slidesDoAssunto = (m, x) =>
  m.materiais.filter((y) => y.id !== x.id && y.cadeiraId === x.cadeiraId && mesmoAssunto(y.assunto, x.assunto) && /slide/i.test(y.tipo)).map((y) => ({ valor: y.id, texto: y.titulo }));

function formularioMaterial(m, x) {
  const editar = Boolean(x.id);
  let enviado = null; // arquivo já no Drive: se a planilha falhar, salvar de novo não reenvia
  const quem = papelAtual(m);
  if (quem.papel === 'colaboradora') return formularioColaboradora(m, x, quem);
  if (quem.papel === 'aluna') {
    if (!editar) return formularioColaboradora(m, x, quem);
    if (x.de === 'dona') return aviso('Este material é da Catarina: só ela altera.');
  }
  const tipos = m.config.tiposMaterial.map((t) => t.nome);
  abrirFormulario({
    titulo: editar ? 'Material' : 'Adicionar material',
    intro: editar ? '' : 'Envie o arquivo (PDF, imagem, gravação…) ou cole um link. O Código M guarda no lugar certo do Drive.',
    campos: [
      ...(editar ? [] : [{ nome: 'arquivo', rotulo: 'Arquivo', tipo: 'arquivo', largo: true, imagem: true }]),
      { nome: 'link', rotulo: editar ? 'Link' : 'Ou um link', tipo: 'url', largo: true, valor: x.link ?? '', placeholder: 'https://…' },
      { nome: 'titulo', rotulo: 'Título', largo: true, valor: x.titulo ?? '', dica: editar ? '' : 'Em branco = nome do arquivo' },
      { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoes: ops(tipos), valor: x.tipo },
      { nome: 'origem', rotulo: 'Origem', tipo: 'select', opcoes: ops(m.config.origensMaterial), valor: x.origem ?? 'Minha' },
      campoCadeira(m, x.cadeiraId ?? ''),
      campoAssunto(m, x.assunto ?? ''),
      ...campoAtalhos(m, x.cadeiraId, x.assunto, x.assuntosExtra),
      campoAvaliacao(m, x.cadeiraId, x.avaliacaoId ?? ''),
      ...(aulasDoAssunto(m, x.cadeiraId, x.assunto).length ? [{ nome: 'aula_ids', rotulo: 'Aulas ligadas (um arquivo, vários vínculos)', tipo: 'checks', opcoes: aulasDoAssunto(m, x.cadeiraId, x.assunto), valor: (x.aulaIds ?? []).join('; '), largo: true }] : []),
      { nome: 'localizacao', rotulo: 'Localização', valor: x.localizacao ?? '', dica: 'Página, minuto do vídeo (ex.: 12:30) ou "Biofísica, caderno 1, p. 18"' },
      { nome: 'proveniencia', rotulo: 'Quem fez', tipo: 'select', valor: x.proveniencia ?? '', opcoes: [['', '—'], ['professor', 'Professor(a)'], ['estudante', 'Eu / estudante'], ['fornecedor', 'Fornecedor (curso, banco)'], ['ia', 'IA']].map(([valor, texto]) => ({ valor, texto })) },
      ...(slidesDoAssunto(m, x).length ? [{ nome: 'anotado_de', rotulo: 'Versão anotada do slide', tipo: 'select', valor: x.anotadoDe ?? '', opcoes: [{ valor: '', texto: '— não é versão anotada —' }, ...slidesDoAssunto(m, x)], dica: 'Ex.: o Goodnotes anotado aponta para o slide bruto; cada um mantém a própria identidade.' }] : []),
      ...(quem.papel === 'dona' ? [{ nome: 'compartilhar', rotulo: 'Quem vê', tipo: 'radios', valor: x.privado ? 'nao' : '', opcoes: [{ valor: '', texto: 'Compartilhado' }, { valor: 'nao', texto: 'Só eu' }] }] : []),
      { nome: 'obs', rotulo: 'Observação', tipo: 'textarea', largo: true, valor: x.obs ?? '', dica: 'Links colados aqui ficam clicáveis.' },
    ],
    previa: (v) => (v.arquivo || x.driveId ? previaDestino(m, { cadeiraId: v.cadeira_id, assunto: v.assunto, origem: v.origem, categoria: v.avaliacao_id && !v.assunto ? 'avaliacao' : 'material' }) : ''),
    aoSalvar: async (v, progresso) => {
      const { arquivo, ...campos } = v;
      if (editar) {
        const mudou = campos.cadeira_id !== x.cadeiraId || campos.assunto !== x.assunto || campos.origem !== x.origem;
        if (mudou && x.driveId) {
          progresso('Movendo no Drive…');
          await reclassificar(m, x.driveId, { cadeiraId: campos.cadeira_id, assunto: campos.assunto, origem: campos.origem });
        }
        const privado = campos.compartilhar === 'nao';
        const mudouAcesso = quem.papel === 'dona' && privado !== Boolean(x.privado);
        await atualizar('Materiais', x.id, campos);
        if (mudouAcesso) {
          try {
            await acertarAcessoDrive(m, { ...x, privado });
          } catch (e) {
            return aviso(`Salvo no Código M, mas o acesso ao arquivo no Drive não mudou: ${e.message}`);
          }
        }
        salvo('Material');
        return;
      }
      if (!arquivo && !campos.link && !enviado) throw new Error('Escolha um arquivo ou cole um link.');
      // O mesmo arquivo em outro contexto (outra aula, outro caso): uma cópia no Drive e vários vínculos
      const vincular = async (existente) => {
        const aulas = [...new Set([...existente.aulaIds, ...String(campos.aula_ids || '').split(/\s*;\s*/)].filter(Boolean))];
        const extras = [...existente.assuntosExtra];
        const mesmoLugar = existente.cadeiraId === campos.cadeira_id && mesmoAssunto(existente.assunto, campos.assunto);
        if (!mesmoLugar && campos.cadeira_id && campos.assunto && !extras.some((r) => r.cadeiraId === campos.cadeira_id && mesmoAssunto(r.assunto, campos.assunto))) extras.push({ cadeiraId: campos.cadeira_id, assunto: campos.assunto });
        await atualizar('Materiais', existente.id, { aula_ids: aulas.join('; '), assuntos_extra: gravarAtalhos(extras), ...(campos.compartilhar === 'nao' ? { compartilhar: 'nao' } : {}) });
        if (campos.compartilhar === 'nao') await acertarAcessoDrive(m, { ...existente, privado: true });
        enviado = null;
        x.aoSalvo?.(existente.id);
        aviso(`Este arquivo já estava no Código M (“${existente.titulo}”): agora aparece também aqui, com uma cópia só no Drive.`);
      };
      let r = enviado;
      if (arquivo && !r) {
        const igual = m.materiais.find((y) => y.hash && y.nomeOriginal === arquivo.name && y.cadeiraId === campos.cadeira_id);
        if (igual) return vincular(igual);
        r = await guardarArquivo(m, arquivo, {
          cadeiraId: campos.cadeira_id, assunto: campos.assunto, origem: campos.origem, tipo: campos.tipo, progresso,
          categoria: campos.avaliacao_id && !campos.assunto ? 'avaliacao' : 'material',
        });
        const repetido = r.hash && m.materiais.find((y) => y.hash === r.hash);
        if (repetido) return vincular(repetido);
        enviado = r;
      }
      const id = enviado?.materialId ?? novoId('M');
      if (enviado) enviado.materialId = id;
      const linha = {
        id, criado: m.hoje, ...campos,
        titulo: campos.titulo || arquivo?.name.replace(/\.[^.]+$/, '') || campos.link,
        link: r?.link || campos.link,
        copiado: campos.origem === 'Turma' ? 'FALSE' : '',
        drive_id: r && !r.simulado ? r.id : '', hash: r?.hash ?? '', nome_original: arquivo?.name ?? '',
        sessao_id: x.sessaoId ?? '',
      };
      // Já no Drive: se a planilha falhar, o registro fica guardado para associar depois (sem reenviar)
      if (r && !r.simulado) lembrarEnvio({ driveId: r.id, aba: 'Materiais', linha, titulo: linha.titulo });
      await adicionar('Materiais', linha);
      if (r && !r.simulado) esquecerEnvio(r.id);
      enviado = null;
      x.aoSalvo?.(id);
      aviso(r && !r.simulado ? `Enviado ao Drive: ${r.destino}` : `Material salvo ${onde()}.`);
    },
  });
}

/** Colaboradora: só envia arquivos (vão para o Drive da Catarina com a sigla). */
function formularioColaboradora(m, x, quem) {
  abrirFormulario({
    titulo: 'Enviar material',
    intro: `O arquivo vai para o Drive da Catarina, na pasta do assunto, com [${quem.sigla}] no início do nome.`,
    campos: [
      { nome: 'arquivo', rotulo: 'Arquivo', tipo: 'arquivo', largo: true, imagem: true },
      { nome: 'titulo', rotulo: 'Título', largo: true, dica: 'Em branco = nome do arquivo' },
      { nome: 'tipo', rotulo: 'Tipo', tipo: 'select', opcoes: ops(m.config.tiposMaterial.map((t) => t.nome)), valor: x.tipo },
      campoCadeira(m, x.cadeiraId ?? ''),
      campoAssunto(m, x.assunto ?? ''),
      { nome: 'obs', rotulo: 'Observação', largo: true },
    ],
    aoSalvar: async (v, progresso) => {
      if (!v.arquivo) throw new Error('Escolha um arquivo.');
      const r = await enviarPelaCaixa(m, v.arquivo, { cadeiraId: v.cadeira_id, assunto: v.assunto, tipo: v.tipo, titulo: v.titulo || v.arquivo.name.replace(/\.[^.]+$/, ''), obs: v.obs, progresso });
      aviso(r.jaExistia ? 'Este arquivo já estava no Código M.' : 'Enviado ao Drive da Catarina.');
      avisarMudanca();
    },
  });
}

// ── Cartões ─────────────────────────────────────────────

export function novoCartao(m, { cadeiraId = '', assunto = '', frente = '', verso = '', fonte = '', duvidaId = '' } = {}) {
  abrirFormulario({
    titulo: 'Novo flashcard',
    intro: 'Uma pergunta por cartão. Cartões que você escreve contam como validados e entram primeiro. Dá para colar um print na frente e outro no verso.',
    campos: [
      { nome: 'frente', rotulo: 'Frente (pergunta)', tipo: 'textarea', obrigatorio: true, largo: true, valor: frente },
      campoImagem('imagem_frente', 'Imagem da frente'),
      { nome: 'verso', rotulo: 'Verso (resposta)', tipo: 'textarea', obrigatorio: true, largo: true, valor: verso },
      campoImagem('imagem_verso', 'Imagem do verso'),
      campoCadeira(m, cadeiraId),
      campoAssunto(m, assunto),
      { nome: 'fonte', rotulo: 'Fonte', largo: true, valor: fonte },
    ],
    previa: (v) => (v.imagem_frente || v.imagem_verso ? previaDestino(m, { cadeiraId: v.cadeira_id, assunto: v.assunto, categoria: 'cartao' }) : ''),
    aoSalvar: async (v, progresso) => {
      const { imagem_frente: f, imagem_verso: t, ...campos } = v;
      const id = novoId('C');
      const opc = { cadeiraId: v.cadeira_id, assunto: v.assunto, categoria: 'cartao', progresso };
      const rf = f && (await guardarArquivo(m, f, { ...opc, tipo: 'Cartao frente', sufixo: id }));
      const rv = t && (await guardarArquivo(m, t, { ...opc, tipo: 'Cartao verso', sufixo: id }));
      // duvida_id: cartão que nasceu de uma dúvida não é compartilhado com alunas convidadas
      await adicionar('Cartoes', { id, criado: m.hoje, origem: 'Validado', vence: m.hoje, revisoes: 0, lapsos: 0, ...campos, imagem_frente: rf?.id ?? '', imagem_verso: rv?.id ?? '', duvida_id: duvidaId });
      salvo('Cartão');
    },
  });
}

// ── Calculadora de notas ────────────────────────────────

/** Editar um flashcard seu (frente, verso, fonte, cadeira, assunto). Apaga o erro anotado, se marcar. */
export function editarCartao(m, c, { aoSalvo = null } = {}) {
  if (c.de === 'dona') return aviso('Este flashcard é da Catarina: só ela altera. Use “Erro no cartão” para avisar.');
  abrirFormulario({
    titulo: 'Editar flashcard',
    intro: c.erro ? `Erro anotado: ${c.erro}${c.erroConserto ? ` · Conserto sugerido: ${c.erroConserto}` : ''}` : '',
    campos: [
      { nome: 'frente', rotulo: 'Frente (pergunta)', tipo: 'textarea', obrigatorio: true, largo: true, valor: c.frente },
      { nome: 'verso', rotulo: 'Verso (resposta)', tipo: 'textarea', obrigatorio: true, largo: true, valor: c.erroConserto && !c.verso.includes(c.erroConserto) ? `${c.verso}\n\n${c.erroConserto}` : c.verso },
      campoCadeira(m, c.cadeiraId),
      campoAssunto(m, c.assunto),
      { nome: 'fonte', rotulo: 'Fonte', largo: true, valor: c.fonte },
      ...(c.erro || c.suspenso ? [{ nome: 'corrigido', rotulo: 'Corrigido', tipo: 'check', textoCheck: 'Corrigido: tirar o aviso de erro e voltar para a fila', valor: true, largo: true }] : []),
    ],
    aoSalvar: async (v) => {
      const { corrigido, ...campos } = v;
      await atualizar('Cartoes', c.id, { ...campos, ...(corrigido ? { erro: '', erro_conserto: '', erro_em: '', suspenso: '' } : {}) });
      salvo('Flashcard');
      aoSalvo?.();
    },
  });
}

/** Anotar um erro no flashcard (durante a revisão): o que está errado, o conserto e se sai da fila. */
export function erroNoCartao(m, c, { aoSalvo = null } = {}) {
  abrirFormulario({
    titulo: 'Erro no flashcard',
    intro: `“${c.frente.slice(0, 120)}${c.frente.length > 120 ? '…' : ''}”. Fica na lista “Flashcards com erro”, de onde dá para baixar em PDF e corrigir depois.`,
    campos: [
      { nome: 'erro', rotulo: 'O que está errado', tipo: 'textarea', obrigatorio: true, largo: true, valor: c.erro },
      { nome: 'erro_conserto', rotulo: 'Conserto (se já souber)', tipo: 'textarea', largo: true, valor: c.erroConserto },
      { nome: 'suspenso', rotulo: 'Fila', tipo: 'check', textoCheck: 'Tirar da fila de revisão até corrigir', valor: true, largo: true },
    ],
    textoBotao: 'Anotar erro',
    aoSalvar: async (v) => {
      const campos = { erro: v.erro, erro_conserto: v.erro_conserto, erro_em: m.hoje, suspenso: v.suspenso ? 'TRUE' : '' };
      await atualizar('Cartoes', c.id, campos, { silencioso: true });
      Object.assign(c, { erro: v.erro, erroConserto: v.erro_conserto, erroEm: m.hoje, suspenso: Boolean(v.suspenso) });
      aviso(v.suspenso ? 'Erro anotado. O flashcard saiu da fila até você corrigir.' : 'Erro anotado.');
      aoSalvo?.();
    },
  });
}

export function novaNota(m, { cadeiraId = '', nota = null } = {}) {
  const editar = Boolean(nota);
  abrirFormulario({
    titulo: editar ? 'Editar nota' : '+ Avaliação na calculadora',
    intro: 'Para notas que não estão no calendário (ex.: pontos internos). Peso em branco = vale (soma de pontos).',
    campos: [
      { nome: 'nome', rotulo: 'Nome', obrigatorio: true, largo: true, valor: nota?.nome ?? '' },
      campoCadeira(m, nota?.cadeiraId ?? cadeiraId, { incluirModulos: true }),
      { nome: 'vale', rotulo: 'Vale (pontos)', tipo: 'number', valor: nota?.vale ?? 10, obrigatorio: true, min: 0 },
      { nome: 'peso', rotulo: 'Peso', tipo: 'number', valor: nota && nota.peso !== nota.vale ? nota.peso : '', min: 0 },
      { nome: 'nota', rotulo: 'Nota tirada', tipo: 'number', valor: nota?.nota ?? '', min: 0, dica: 'Em branco = ainda não saiu' },
      { nome: 'bonus', rotulo: 'É nota extra / bônus?', tipo: 'radios', opcoes: ops(['Não', 'Sim']), valor: nota?.bonus ? 'Sim' : 'Não' },
      { nome: 'obs', rotulo: 'Observação', largo: true, valor: nota?.obs ?? '' },
    ],
    aoSalvar: async (v) => {
      const linha = { ...v, bonus: v.bonus === 'Sim' ? 'sim' : '', vale: numero(v.vale), peso: numero(v.peso), nota: numero(v.nota) };
      if (editar) await atualizar('Notas', nota.id, linha);
      else await adicionar('Notas', { id: novoId('N'), avaliacao_id: '', ...linha });
      salvo('Nota');
    },
  });
}

/** Menu do botão "+ Registrar" (topo) — o contexto pré-preenche cadeira/assunto. */
export const REGISTROS = [
  { tipo: 'duvida', nome: 'Dúvida', icone: 'duvidas', abrir: novaDuvida },
  { tipo: 'questao', nome: 'Questão', icone: 'questoes', abrir: novaQuestao },
  { tipo: 'estudo', nome: 'Estudo', icone: 'estudo', abrir: (m, x) => novoEstudo(m, { ...x, data: '' }) },
  { tipo: 'atividade', nome: 'Atividade (trabalho, extra…)', icone: 'trabalho', abrir: (m, x) => novoEstudo(m, { ...x, data: '', tipo: 'Escrevendo trabalho' }) },
  { tipo: 'cartao', nome: 'Cartão', icone: 'flashcard', abrir: novoCartao },
  { tipo: 'material', nome: 'Material', icone: 'materiais', abrir: novoMaterial },
  { tipo: 'gravacao', nome: 'Gravar áudio da aula', icone: 'microfone', abrir: async (m, x) => (await import('../ui/gravador.js')).gravarAudio(m, x) },
  { tipo: 'modoaula', nome: 'Várias dúvidas (modo aula)', icone: 'questoes', abrir: async (m, x) => (await import('../ui/modoAula.js')).abrirModoAula(m, x) },
  { tipo: 'avaliacao', nome: 'Avaliação', icone: 'avaliacoes', abrir: novaAvaliacao },
  { tipo: 'pendencia', nome: 'Pendência', icone: 'pendencias', abrir: novaPendencia },
];


// ── Método: guardar questão para resolver (não conta) ──────────────────

export const ORIGENS_QUESTAO = ['Prova antiga', 'Print', 'PDF', 'Própria', 'Tutor', 'Mediciner'];

/**
 * Guarda uma questão para resolver depois (print colado, prova antiga, PDF,
 * própria, tutor). Guardar acrescenta ZERO ao total de questões: só a
 * resolução conta. Uma prova pode ser fonte de várias questões.
 */
export function guardarQuestao(m, { cadeiraId = '', assunto = '', aulaId = '', aoSalvo = null } = {}) {
  const provas = m.materiais.filter((x) => /prova/i.test(x.tipo) && (!cadeiraId || x.cadeiraId === cadeiraId));
  let enviada = null; // print já no Drive: salvar de novo não reenvia
  abrirFormulario({
    titulo: 'Guardar questão para resolver',
    intro: 'Cole o print (⌘V / Ctrl+V) ou escreva o enunciado. Guardar não conta no total: só quando você resolver.',
    campos: [
      campoImagem('imagem', 'Print da questão'),
      { nome: 'origem', rotulo: 'Origem', tipo: 'radios', opcoes: ops(ORIGENS_QUESTAO), valor: 'Prova antiga', largo: true },
      { nome: 'prova', rotulo: 'Prova / fonte', placeholder: 'Ex.: 1ª Avaliação de Biofísica 2025' },
      { nome: 'pagina', rotulo: 'Página' },
      { nome: 'numero', rotulo: 'Número' },
      ...(provas.length ? [{ nome: 'material_id', rotulo: 'Prova original (material)', tipo: 'select', opcoes: [{ valor: '', texto: '—' }, ...provas.map((x) => ({ valor: x.id, texto: x.titulo }))] }] : []),
      campoCadeira(m, cadeiraId),
      campoAssunto(m, assunto),
      { nome: 'enunciado', rotulo: 'Enunciado', tipo: 'textarea', largo: true, separarEm: 'alternativas', dica: 'Opcional se o print já mostra tudo. Cole a questão inteira: as alternativas vão sozinhas para o campo de baixo.' },
      { nome: 'alternativas', rotulo: 'Alternativas (uma por linha)', tipo: 'textarea', largo: true, rico: false, placeholder: 'A) …\nB) …' },
      { nome: 'gabarito', rotulo: 'Gabarito (letra ou resposta)', dica: 'Opcional: sem gabarito, você confere ao resolver.' },
      { nome: 'comentario', rotulo: 'Correção / comentário', tipo: 'textarea', largo: true },
    ],
    previa: (v) => (v.imagem ? previaDestino(m, { cadeiraId: v.cadeira_id, assunto: v.assunto, categoria: 'questao' }) : ''),
    textoBotao: 'Guardar',
    aoSalvar: async (v, progresso) => {
      const { imagem, ...campos } = v;
      if (!imagem && !campos.enunciado && !enviada) throw new Error('Cole o print ou escreva o enunciado.');
      const id = novoId('CP');
      enviada ??= imagem ? await guardarArquivo(m, imagem, { cadeiraId: v.cadeira_id, assunto: v.assunto, categoria: 'questao', tipo: 'Questao', progresso, sufixo: id }) : null;
      const linha = {
        id: enviada?.capturaId ?? id, criada: m.hoje, ...campos, aula_id: aulaId,
        alternativas: String(campos.alternativas || '').split('\n').map((l) => l.trim()).filter(Boolean).join('\n'),
        imagem: enviada?.id ?? '', status: '',
      };
      if (enviada) enviada.capturaId = linha.id;
      if (enviada && !enviada.simulado) lembrarEnvio({ driveId: enviada.id, aba: 'Capturas', linha, titulo: `Questão ${campos.prova || ''} ${campos.numero || ''}`.trim() });
      await adicionar('Capturas', linha);
      if (enviada && !enviada.simulado) esquecerEnvio(enviada.id);
      enviada = null;
      aoSalvo?.(id);
      aviso('Questão guardada. Ela não conta no total até você resolver.');
    },
  });
}
