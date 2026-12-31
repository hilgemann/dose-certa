import { emTransacao } from './banco.js';

/** Grava o botijão e seus canecões na mesma transação. Devolve o id do botijão. */
export async function adicionarBotijao(db, { botijao, canecoes }) {
  let pedido;
  await emTransacao(db, ['botijoes', 'canecoes'], 'readwrite', (tx, proteger) => {
    pedido = tx.objectStore('botijoes').add(botijao);
    pedido.onsuccess = proteger(() => {
      for (const canecao of canecoes) {
        tx.objectStore('canecoes').add({ ...canecao, botijao_id: pedido.result });
      }
    });
  });
  return pedido.result;
}
