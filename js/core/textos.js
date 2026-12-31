/** Para comparar sem diferenciar acentos nem maiúsculas. */
export function normalizar(texto) {
  // NFD separa a letra do acento; \p{M} remove os acentos separados.
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

/** Ordem alfabética em português; "BOT-2" vem antes de "BOT-10". */
export function compararTextos(a, b) {
  return a.localeCompare(b, 'pt-BR', { numeric: true });
}
