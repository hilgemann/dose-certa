/** Para comparar sem diferenciar acentos nem maiúsculas. */
export function normalizar(texto) {
  // NFD separa a letra do acento; \p{M} remove os acentos separados.
  return texto.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

/** Ordem alfabética em português; "BOT-2" vem antes de "BOT-10". */
export function compararTextos(a, b) {
  return a.localeCompare(b, 'pt-BR', { numeric: true });
}

/** [1, 2, 3, 5] → "1 a 3 e 5". Recebe números em ordem crescente. */
export function descreverNumeros(numeros) {
  const faixas = [];
  for (const numero of numeros) {
    const ultima = faixas.at(-1);
    if (ultima && numero === ultima.fim + 1) ultima.fim = numero;
    else faixas.push({ inicio: numero, fim: numero });
  }
  const partes = faixas.flatMap(({ inicio, fim }) => {
    if (fim - inicio > 1) return [`${inicio} a ${fim}`];
    return inicio === fim ? [String(inicio)] : [String(inicio), String(fim)];
  });
  return new Intl.ListFormat('pt-BR').format(partes);
}
