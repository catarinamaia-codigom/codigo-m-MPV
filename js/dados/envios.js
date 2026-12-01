// Envios ao Drive que ainda não viraram registro na planilha.
// Se o arquivo chegou ao Drive mas a gravação na planilha falhou (sem rede,
// login expirado, aba fechada), o registro fica guardado neste aparelho e
// aparece em Pendências › "Arquivos no Drive sem registro" para associar
// depois, SEM reenviar o arquivo. Some assim que a planilha confirma.

import { adicionar } from './dataSource.js';

const CHAVE = 'codigom.envios';

const ler = (armazenamento = globalThis.localStorage) => {
  try {
    return JSON.parse(armazenamento?.getItem(CHAVE) || '[]');
  } catch {
    return [];
  }
};
const gravar = (lista, armazenamento = globalThis.localStorage) => {
  try {
    armazenamento?.setItem(CHAVE, JSON.stringify(lista));
  } catch {
    /* sem armazenamento */
  }
};

/** Guarda o registro (aba + linha) de um arquivo que já está no Drive. */
export function lembrarEnvio({ driveId, aba, linha, titulo }, armazenamento) {
  if (!driveId) return;
  gravar([...ler(armazenamento).filter((e) => e.driveId !== driveId), { driveId, aba, linha, titulo, quando: new Date().toISOString() }], armazenamento);
}
/** A planilha confirmou: esquece. */
export const esquecerEnvio = (driveId, armazenamento) => gravar(ler(armazenamento).filter((e) => e.driveId !== driveId), armazenamento);
/** Arquivos no Drive ainda sem registro. */
export const enviosPendentes = (armazenamento) => ler(armazenamento);

/** Grava o registro que faltou (o arquivo não é reenviado). */
export async function associarEnvio(e, armazenamento) {
  await adicionar(e.aba, e.linha);
  esquecerEnvio(e.driveId, armazenamento);
}
