/** Data no formato AAAA-MM-DD, no fuso do aparelho (toISOString usaria UTC). */
export function dataLocalIso(data) {
  const doisDigitos = (numero) => String(numero).padStart(2, '0');
  return [data.getFullYear(), doisDigitos(data.getMonth() + 1), doisDigitos(data.getDate())].join('-');
}
