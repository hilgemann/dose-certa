import { emTransacao, INDICE_RAQUE } from './banco.js';

/**
 * Grava entradas, saídas ou perdas: lê o saldo, aplica a regra e grava saldo e
 * histórico, tudo na mesma transação. Se algo falhar, nada é gravado.
 *
 * Uso: await lancar(db, registrarSaida, { canecao_id, touro_id, raque, quantidade, data })
 *
 * @param calcular registrarSaida, registrarPerda ou registrarEntrada, de js/core/estoque.js
 * @param lancamentos um lançamento, ou uma lista a gravar junto
 * @param novos cadastros a criar junto: { touro } ou { produtor, touro }.
 *   Os lançamentos passam a ser do touro novo.
 * @returns lista de { alocacao, transacao }, na ordem dos lançamentos
 */
export async function lancar(db, calcular, lancamentos, novos = {}) {
  const stores = ['alocacoes', 'transacoes'];
  if (novos.touro) stores.push('touros');
  if (novos.produtor) stores.push('produtores');

  const resultados = [];
  await emTransacao(db, stores, 'readwrite', (tx, proteger) => {
    const adicionar = (store, registro, aoGravar) => {
      const pedido = tx.objectStore(store).add(registro);
      pedido.onsuccess = proteger(() => aoGravar(pedido.result));
    };

    // Um de cada vez: o seguinte precisa ler o saldo que o anterior gravou.
    const gravarEmOrdem = ([lancamento, ...seguintes]) => {
      if (!lancamento) return;
      const alocacoes = tx.objectStore('alocacoes');
      const chave = [lancamento.canecao_id, lancamento.touro_id, lancamento.raque];

      // Chave incompleta não pode ser buscada; a regra rejeita com mensagem clara.
      if (chave.includes(undefined)) {
        calcular(undefined, lancamento);
        return;
      }

      const leitura = alocacoes.index(INDICE_RAQUE).get(chave);
      leitura.onsuccess = proteger(() => {
        const resultado = calcular(leitura.result, lancamento);
        alocacoes.put(resultado.alocacao);
        tx.objectStore('transacoes').add(resultado.transacao);
        resultados.push(resultado);
        gravarEmOrdem(seguintes);
      });
    };

    const todos = [lancamentos].flat();
    const gravarTouro = (touro) =>
      adicionar('touros', touro, (touro_id) =>
        gravarEmOrdem(todos.map((lancamento) => ({ ...lancamento, touro_id }))));

    if (novos.produtor) {
      adicionar('produtores', novos.produtor, (produtor_id) =>
        gravarTouro({ ...novos.touro, produtor_id }));
    } else if (novos.touro) {
      gravarTouro(novos.touro);
    } else {
      gravarEmOrdem(todos);
    }
  });
  return resultados;
}
