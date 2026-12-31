/** Busca por parte do nome, sem diferenciar acentos nem maiúsculas. */
export function buscarProdutores(produtores, termo) {
  const procurado = normalizar(termo);
  return produtores.filter((p) => normalizar(p.nome).includes(procurado));
}

export function normalizar(texto) {
  // NFD separa a letra do acento; \p{M} remove os acentos separados.
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}
