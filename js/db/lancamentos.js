import { emTransacao, INDICE_CANECAO_TOURO } from './banco.js';

/**
 * Grava uma entrada ou saída: lê o saldo, aplica a regra e grava saldo e
 * histórico, tudo na mesma transação. Se algo falhar, nada é gravado.
 *
 * Uso: await lancar(db, registrarSaida, { canecao_id, touro_id, quantidade, data })
 *
 * @param calcular registrarSaida ou registrarEntrada, de js/core/estoque.js
 */
export async function lancar(db, calcular, lancamento) {
  let resultado;
  await emTransacao(db, ['alocacoes', 'transacoes'], 'readwrite', (tx, proteger) => {
    const alocacoes = tx.objectStore('alocacoes');
    const chave = [lancamento.canecao_id, lancamento.touro_id];

    // Sem canecão ou touro não há chave para buscar; a regra rejeita com mensagem clara.
    if (chave.includes(undefined)) {
      calcular(undefined, lancamento);
      return;
    }

    const leitura = alocacoes.index(INDICE_CANECAO_TOURO).get(chave);
    leitura.onsuccess = proteger(() => {
      resultado = calcular(leitura.result, lancamento);
      alocacoes.put(resultado.alocacao);
      tx.objectStore('transacoes').add(resultado.transacao);
    });
  });
  return resultado;
}
