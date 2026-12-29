// Bloco "Conexões com meu acervo" (página do assunto e dúvida no Estudar).
// Até três motivos por dúvida e seis por assunto, calculados localmente com o catálogo curricular. Cada um
// mostra a relação (programa ou ponte pedagógica, páginas, estado), o material
// localizável e se é evidência pessoal ou só previsão do currículo. Confirmar
// ou dizer "não tem a ver" fica guardado na planilha (coluna conceitos da
// dúvida ou do assunto) e é respeitado depois.

import { esc } from '../util/texto.js';
import { icone } from './icones.js';
import { aviso } from './componentes.js';
import { atualizar, adicionar, novoId } from '../dados/dataSource.js';
import { nomeCadeira } from '../dados/consultas.js';
import { registroAssunto } from '../regras/dominio.js';
import { carregarCatalogo, conexoes } from '../regras/conexoes.js';

/** "id" confirmados e "!id" rejeitados numa lista de conceitos. */
export const lerVinculos = (lista = []) => ({
  confirmados: lista.filter((c) => c && !c.startsWith('!')),
  rejeitados: lista.filter((c) => c.startsWith('!')).map((c) => c.slice(1)),
});
const juntar = (lista, id, tirar) => [...lista.filter((c) => c !== id && c !== tirar), id].join('; ');

/**
 * Preenche `alvo` com as conexões. dono = { tipo: 'duvida'|'assunto', id?, cadeiraId, assunto }.
 * texto: a pergunta da dúvida (ou o assunto e as dúvidas abertas).
 */
export async function desenharConexoes(alvo, m, { texto, cadeiraId, assunto, dono }) {
  if (!alvo) return;
  let idx;
  try {
    idx = await carregarCatalogo();
  } catch (e) {
    alvo.innerHTML = `<p class="meta">${esc(e.message)}</p>`;
    return;
  }
  const conceitosAtuais = dono.tipo === 'duvida' ? m.duvidas.find((d) => d.id === dono.id)?.conceitos ?? [] : registroAssunto(m, cadeiraId, assunto)?.conceitos ?? [];
  const { confirmados, rejeitados } = lerVinculos(conceitosAtuais);
  const r = conexoes(idx, { texto, cadeiraId, assunto, confirmados, rejeitados }, m, { limite: dono.tipo === 'assunto' ? 6 : 3 });
  const estado = (i) => `<span class="tag ${i.relacao.origem === 'programa' ? 'tag-ok' : ''}" title="${esc(idx.cat.origens[i.relacao.origem] ?? '')}">${i.relacao.origem === 'programa' ? 'programa' : 'ponte'}${i.relacao.paginas.length ? ` · p. ${esc(i.relacao.paginas.join(', '))}` : ''}</span>${i.relacao.estado !== 'revisada' ? ' <span class="tag tag-alerta">a revisar</span>' : ''}`;
  alvo.innerHTML = `
    ${r.ambiguo && r.opcoes.length ? `<div class="cx-confirmar"><p class="meta">${dono.tipo === 'duvida' ? 'Sua dúvida é sobre' : 'Este assunto toca em'} qual destes? Escolha para eu acertar as conexões.</p>
      <div class="chips">${r.opcoes.map((o) => `<button class="chip" data-cx-confirmar="${esc(o.id)}">${esc(o.nome)}</button>`).join('')}</div></div>` : ''}
    ${r.itens.length ? `<ol class="cx-lista">${r.itens.map((i) => `
      <li class="cx-item ${i.evidencia ? '' : 'cx-prevista'}">
        <div class="cx-topo"><b><a href="#/conceito/${encodeURIComponent(i.alvo.startsWith('c.') ? i.alvo : (idx.objetivos.get(i.alvo)?.conceitos?.[0] ?? i.de))}">${esc(i.alvoNome)}</a></b>
          <span class="meta">${esc(i.cadeira ? nomeCadeira(m, i.cadeira) : '')}${i.evidencia ? '' : ' · prevista'}</span></div>
        <p class="cx-motivo">${esc(i.texto)}</p>
        <div class="cx-pe">${estado(i)}
          ${i.materiais[0] ? `<button class="btn-mini" data-cx-material="${esc(i.materiais[0].material.id)}">${icone('materiais', 'ic-mini')} Abrir material</button>` : ''}
          ${i.previsto[0] && !i.materiais[0] ? `<a class="btn-mini" href="#/cadeiras/${encodeURIComponent(i.previsto[0].cadeiraId)}/${encodeURIComponent(i.previsto[0].assunto)}">${i.previsto[0].data ? 'Ver a aula' : 'Ver o assunto'}</a>` : ''}
          <button class="btn-mini" data-cx-rejeitar="${esc(i.alvo)}" title="Não aparece mais aqui">Não tem a ver</button>
        </div>
      </li>`).join('')}</ol>` : '<p class="meta">Nenhuma conexão no catálogo para este assunto ainda.</p>'}
    <p class="meta cx-nota">Calculado no aparelho com o catálogo do Morfofuncional I e II, sem IA.</p>`;

  const gravar = async (conceitos) => {
    try {
      if (dono.tipo === 'duvida') {
        await atualizar('Duvidas', dono.id, { conceitos }, { silencioso: true });
        const d = m.duvidas.find((x) => x.id === dono.id);
        if (d) d.conceitos = conceitos.split('; ').filter(Boolean);
      } else {
        const reg = registroAssunto(m, cadeiraId, assunto);
        if (reg) await atualizar('Assuntos', reg.id, { conceitos }, { silencioso: true });
        else await adicionar('Assuntos', { id: novoId('AS'), cadeira_id: cadeiraId, assunto, cadeira_secundaria: '', criado: m.hoje, obs: '', conceitos }, { silencioso: true });
        if (reg) reg.conceitos = conceitos.split('; ').filter(Boolean);
        else (m.assuntos ??= []).push({ id: 'novo', cadeiraId, assunto, secundaria: '', criado: m.hoje, obs: '', conceitos: conceitos.split('; ') });
      }
      desenharConexoes(alvo, m, { texto, cadeiraId, assunto, dono });
    } catch (e) {
      aviso(e.message);
    }
  };
  alvo.querySelectorAll('[data-cx-confirmar]').forEach((b) => b.addEventListener('click', () => gravar(juntar(conceitosAtuais, b.dataset.cxConfirmar, `!${b.dataset.cxConfirmar}`))));
  alvo.querySelectorAll('[data-cx-rejeitar]').forEach((b) => b.addEventListener('click', () => gravar(juntar(conceitosAtuais, `!${b.dataset.cxRejeitar}`, b.dataset.cxRejeitar))));
  alvo.querySelectorAll('[data-cx-material]').forEach((b) => b.addEventListener('click', async () => (await import('../telas/materiais.js')).abrirMaterial(m, m.materiais.find((x) => x.id === b.dataset.cxMaterial))));
}
