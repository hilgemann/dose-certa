import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as datas from '../js/core/datas.js';

describe('somarDias', () => {
  const casos = [
    ['2026-03-01', -1, '2026-02-28'],
    ['2026-12-31', 1, '2027-01-01'],
    ['2028-02-28', 1, '2028-02-29'],
  ];
  for (const [data, dias, esperado] of casos) {
    test(`${data} ${dias > 0 ? '+' : ''}${dias} é ${esperado}`, () => {
      assert.equal(datas.somarDias(data, dias), esperado);
    });
  }
});

describe('dataLocalIso', () => {
  test('usa zeros à esquerda', () => {
    assert.equal(datas.dataLocalIso(new Date(2026, 2, 5, 12)), '2026-03-05');
  });

  // Com toISOString(), um destes viraria o dia vizinho em qualquer fuso diferente de UTC.
  test('usa o dia do aparelho no começo e no fim do dia', () => {
    assert.equal(datas.dataLocalIso(new Date(2026, 2, 5, 0, 5)), '2026-03-05');
    assert.equal(datas.dataLocalIso(new Date(2026, 2, 5, 23, 55)), '2026-03-05');
  });
});
