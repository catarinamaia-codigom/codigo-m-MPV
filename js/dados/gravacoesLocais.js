// Cópia local das gravações de aula (IndexedDB do navegador). Cada pedaço de
// 10 s é guardado assim que chega: se a internet cair, o envio falhar, a aba
// fechar ou o navegador travar, a gravação continua no aparelho e reaparece na
// próxima vez que o Código M abrir, pronta para salvar no Drive. Só sai daqui
// depois que o Drive e a planilha confirmam.

const BANCO = 'codigom-gravacoes';
const VERSAO = 1;
let conexao = null;

function abrir() {
  if (conexao) return conexao;
  conexao = new Promise((ok, erro) => {
    if (!globalThis.indexedDB) return erro(new Error('Sem armazenamento local neste navegador.'));
    const r = indexedDB.open(BANCO, VERSAO);
    r.onupgradeneeded = () => {
      const db = r.result;
      if (!db.objectStoreNames.contains('meta')) db.createObjectStore('meta', { keyPath: 'id' });
      if (!db.objectStoreNames.contains('partes')) db.createObjectStore('partes', { autoIncrement: true }).createIndex('gid', 'gid');
    };
    r.onsuccess = () => ok(r.result);
    r.onerror = () => erro(r.error);
  });
  conexao.catch(() => (conexao = null));
  return conexao;
}

const pronto = (req) => new Promise((ok, erro) => {
  req.onsuccess = () => ok(req.result);
  req.onerror = () => erro(req.error);
});
const fim = (tx) => new Promise((ok, erro) => {
  tx.oncomplete = () => ok();
  tx.onerror = () => erro(tx.error);
  tx.onabort = () => erro(tx.error);
});

/** Cria ou atualiza os dados da gravação (contexto, tempo, estado…). */
export async function guardarMeta(meta) {
  const db = await abrir();
  const tx = db.transaction('meta', 'readwrite');
  tx.objectStore('meta').put({ ...meta, atualizada: Date.now() });
  return fim(tx);
}

/** Guarda mais um pedaço do áudio. */
export async function guardarParte(gid, i, blob) {
  const db = await abrir();
  const tx = db.transaction('partes', 'readwrite');
  tx.objectStore('partes').put({ gid, i, blob });
  return fim(tx);
}

/** Gravações que ficaram no aparelho (mais antigas primeiro). */
export async function gravacoesGuardadas() {
  try {
    const db = await abrir();
    const lista = await pronto(db.transaction('meta').objectStore('meta').getAll());
    return lista.sort((a, b) => (a.criada || 0) - (b.criada || 0));
  } catch {
    return [];
  }
}

/** Junta os pedaços guardados num arquivo só. */
export async function montarAudio(gid, tipo) {
  const db = await abrir();
  const partes = await pronto(db.transaction('partes').objectStore('partes').index('gid').getAll(gid));
  partes.sort((a, b) => a.i - b.i);
  return new Blob(partes.map((p) => p.blob), { type: tipo || partes[0]?.blob.type || 'audio/webm' });
}

/** Apaga a gravação do aparelho (depois de salva no Drive, ou descartada). */
export async function apagarGravacao(gid) {
  try {
    const db = await abrir();
    const tx = db.transaction(['meta', 'partes'], 'readwrite');
    tx.objectStore('meta').delete(gid);
    const idx = tx.objectStore('partes').index('gid');
    const chaves = await pronto(idx.getAllKeys(gid));
    chaves.forEach((k) => tx.objectStore('partes').delete(k));
    await fim(tx);
  } catch {
    /* nada guardado */
  }
}

/** Pede ao navegador para não apagar o armazenamento local sozinho (quando ele deixa). */
export async function pedirArmazenamentoFixo() {
  try {
    if (navigator.storage?.persisted && !(await navigator.storage.persisted())) await navigator.storage.persist?.();
  } catch {
    /* sem suporte */
  }
}
