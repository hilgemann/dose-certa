/** Data no formato AAAA-MM-DD, no fuso do aparelho (toISOString usaria UTC). */
export function dataLocalIso(data) {
  const doisDigitos = (numero) => String(numero).padStart(2, '0');
  return [data.getFullYear(), doisDigitos(data.getMonth() + 1), doisDigitos(data.getDate())].join('-');
}

/** Só aceita AAAA-MM-DD de um dia que existe. */
export function ehDataIso(texto) {
  if (typeof texto !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  // Datas como 2026-02-30 "transbordam" para março, por isso a comparação de volta.
  const data = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().startsWith(texto);
}

/** somarDias('2026-03-01', -1) → '2026-02-28' */
export function somarDias(dataIso, dias) {
  const data = new Date(`${dataIso}T00:00:00Z`);
  data.setUTCDate(data.getUTCDate() + dias);
  return data.toISOString().slice(0, 10);
}
