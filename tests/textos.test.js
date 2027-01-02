import { test } from 'node:test';
import assert from 'node:assert/strict';
import { descreverNumeros } from '../js/core/textos.js';

test('números seguidos viram intervalo', () => {
  assert.equal(descreverNumeros([7]), '7');
  assert.equal(descreverNumeros([1, 2]), '1 e 2');
  assert.equal(descreverNumeros([1, 2, 3, 4, 5, 6]), '1 a 6');
  assert.equal(descreverNumeros([1, 3, 4, 5, 9]), '1, 3 a 5 e 9');
});
