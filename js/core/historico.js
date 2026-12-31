/** Saídas de um dia (AAAA-MM-DD), na ordem em que foram lançadas. */
export function listarSaidasDoDia(data, { produtores, touros, transacoes }) {
  return transacoes
    .filter((t) => t.tipo === 'saida' && t.data === data)
    .map(({ id, touro_id, quantidade, vacas }) => {
      const touro = touros.find((t) => t.id === touro_id);
      const produtor = produtores.find((p) => p.id === touro.produtor_id);
      return { id, touro: touro.nome_codigo, produtor: produtor.nome, quantidade, vacas };
    });
}
