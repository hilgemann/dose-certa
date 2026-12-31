import { contar, criar, quantidadeDeDoses } from './elementos.js';

/** Lançamento numa lista. Tocar abre a correção. `detalhe`: produtor ou data. */
export function linhaDoLancamento({ id, tipo, touro, quantidade, vacas }, detalhe) {
  const partes = [tipo === 'entrada' ? 'Entrada' : 'Uso', detalhe];
  if (vacas) partes.push(contar(vacas, 'vaca', 'vacas'));
  return criar('li', {},
    criar('a', { className: 'cartao linha', href: `#/lancamento/${id}` },
      criar('span', { className: 'linha-texto' },
        criar('span', { className: 'nome' }, touro),
        criar('span', { className: 'detalhe' }, partes.join(' · '))),
      quantidadeDeDoses(quantidade)));
}

/** '2026-02-03' → '03/02/2026' */
export function formatarData(dataIso) {
  return dataIso.split('-').reverse().join('/');
}
