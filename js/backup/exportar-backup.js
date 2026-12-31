// Backup completo em JSON (PROJETO.md, seção 7). Quem lê é importar-backup.js.

import { dataLocalIso } from '../core/datas.js';
import { STORES } from '../db/banco.js';

/** Aumentar sempre que o formato do arquivo mudar. */
export const SCHEMA_VERSION = 1;

/** @param dados todos os stores, como em listarTudo() */
export function gerarBackup(dados, agora) {
  return JSON.stringify({
    schema_version: SCHEMA_VERSION,
    gerado_em: agora.toISOString(),
    dados: Object.fromEntries(STORES.map((store) => [store, dados[store]])),
  }, null, 2);
}

export function nomeDoBackup(agora) {
  return `dose-certa-backup-${dataLocalIso(agora)}.json`;
}
