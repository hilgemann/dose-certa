import { emTransacao, STORES } from './banco.js';

/**
 * Substitui TODO o conteúdo do banco, numa única transação: se qualquer
 * gravação falhar, o que existia antes continua intacto.
 * @param dados todos os stores, já validados por lerBackup()
 */
export async function restaurarTudo(db, dados) {
  await emTransacao(db, STORES, 'readwrite', (tx) => {
    for (const nome of STORES) {
      const store = tx.objectStore(nome);
      store.clear();
      for (const registro of dados[nome]) store.add(registro);
    }
  });
}
