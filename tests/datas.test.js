import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as datas from '../js/core/datas.js';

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
