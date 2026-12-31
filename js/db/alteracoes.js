import { emTransacao, STORES } from './banco.js';

/**
 * Lê todos os stores, calcula o plano e o aplica, tudo na mesma transação: ou
 * tudo é gravado, ou nada.
 *
 * Uso: await aplicar(db, (dados) => apagarLancamento(id, dados))
 *
 * @param planejar função que devolve { gravar?, apagar? }, como as de js/core/correcao.js
 */
export async function aplicar(db, planejar) {
  await emTransacao(db, STORES, 'readwrite', (tx, proteger) => {
    const dados = {};
    let faltamLer = STORES.length;
    for (const store of STORES) {
      const leitura = tx.objectStore(store).getAll();
      leitura.onsuccess = proteger(() => {
        dados[store] = leitura.result;
        faltamLer -= 1;
        if (faltamLer === 0) executar(tx, planejar(dados));
      });
    }
  });
}

function executar(tx, { gravar = {}, apagar = {} }) {
  for (const [store, registros] of Object.entries(gravar)) {
    for (const registro of registros) tx.objectStore(store).put(registro);
  }
  for (const [store, ids] of Object.entries(apagar)) {
    for (const id of ids) tx.objectStore(store).delete(id);
  }
}
