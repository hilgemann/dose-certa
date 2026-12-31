import { normalizar } from './textos.js';

/** Busca por parte do nome, sem diferenciar acentos nem maiúsculas. */
export function buscarProdutores(produtores, termo) {
  const procurado = normalizar(termo);
  return produtores.filter((p) => normalizar(p.nome).includes(procurado));
}
