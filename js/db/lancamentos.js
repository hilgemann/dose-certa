import { emTransacao, INDICE_CANECAO_TOURO } from './banco.js';

/**
 * Grava uma entrada ou saída: lê o saldo, aplica a regra e grava saldo e
 * histórico, tudo na mesma transação. Se algo falhar, nada é gravado.
 *
 * Uso: await lancar(db, registrarSaida, { canecao_id, touro_id, quantidade, data })
 *
 * @param calcular registrarSaida ou registrarEntrada, de js/core/estoque.js
 * @param novos cadastros a criar junto: { touro } ou { produtor, touro }.
 *   O lançamento passa a ser do touro novo.
 */
export async function lancar(db, calcular, lancamento, novos = {}) {
  const stores = ['alocacoes', 'transacoes'];
  if (novos.touro) stores.push('touros');
  if (novos.produtor) stores.push('produtores');

  let resultado;
  await emTransacao(db, stores, 'readwrite', (tx, proteger) => {
    const adicionar = (store, registro, aoGravar) => {
      const pedido = tx.objectStore(store).add(registro);
      pedido.onsuccess = proteger(() => aoGravar(pedido.result));
    };

    const gravarLancamento = (completo) => {
      const alocacoes = tx.objectStore('alocacoes');
      const chave = [completo.canecao_id, completo.touro_id];

      // Sem canecão ou touro não há chave para buscar; a regra rejeita com mensagem clara.
      if (chave.includes(undefined)) {
        calcular(undefined, completo);
        return;
      }

      const leitura = alocacoes.index(INDICE_CANECAO_TOURO).get(chave);
      leitura.onsuccess = proteger(() => {
        resultado = calcular(leitura.result, completo);
        alocacoes.put(resultado.alocacao);
        tx.objectStore('transacoes').add(resultado.transacao);
      });
    };

    const gravarTouro = (touro) =>
      adicionar('touros', touro, (touro_id) => gravarLancamento({ ...lancamento, touro_id }));

    if (novos.produtor) {
      adicionar('produtores', novos.produtor, (produtor_id) =>
        gravarTouro({ ...novos.touro, produtor_id }));
    } else if (novos.touro) {
      gravarTouro(novos.touro);
    } else {
      gravarLancamento(lancamento);
    }
  });
  return resultado;
}
