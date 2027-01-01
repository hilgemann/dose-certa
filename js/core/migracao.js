/**
 * Da versão 1 para a 2 dos dados (PROJETO.md, seção 5): alocações e transações
 * ganham raque. Antes só havia o total por canecão, então tudo vai para a raque 1.
 */
export function acrescentarRaque(registro) {
  return { ...registro, raque: 1 };
}
