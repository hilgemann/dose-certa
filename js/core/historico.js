/** Lançamentos de um dia (AAAA-MM-DD), na ordem em que foram feitos. */
export function listarLancamentosDoDia(data, dados) {
  return dados.transacoes.filter((t) => t.data === data).map((t) => comNomes(t, dados));
}

/** Todos os lançamentos do produtor, do mais recente para o mais antigo. */
export function listarLancamentosDoProdutor(produtorId, dados) {
  const ids = new Set(dados.touros.filter((t) => t.produtor_id === produtorId).map((t) => t.id));
  return dados.transacoes
    .filter((t) => ids.has(t.touro_id))
    .sort((a, b) => b.data.localeCompare(a.data) || b.id - a.id)
    .map((t) => comNomes(t, dados));
}

function comNomes(transacao, { produtores, touros }) {
  const touro = touros.find((t) => t.id === transacao.touro_id);
  const produtor = produtores.find((p) => p.id === touro.produtor_id);
  return { ...transacao, touro: touro.nome_codigo, produtor: produtor.nome };
}
