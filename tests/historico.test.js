import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as historico from '../js/core/historico.js';

const dados = {
  produtores: [{ id: 1, nome: 'Sítio Um' }, { id: 2, nome: 'Fazenda Dois' }],
  touros: [
    { id: 10, produtor_id: 1, nome_codigo: 'Touro A' },
    { id: 11, produtor_id: 2, nome_codigo: 'Touro B' },
  ],
  transacoes: [
    { id: 1, tipo: 'entrada', data: '2026-02-03', touro_id: 10, canecao_id: 1, quantidade: 50 },
    { id: 2, tipo: 'saida', data: '2026-02-03', touro_id: 10, canecao_id: 1, quantidade: 8, vacas: 7 },
    { id: 3, tipo: 'saida', data: '2026-02-04', touro_id: 10, canecao_id: 1, quantidade: 1 },
    { id: 4, tipo: 'saida', data: '2026-02-03', touro_id: 11, canecao_id: 1, quantidade: 5 },
  ],
};

describe('listarSaidasDoDia', () => {
  test('traz só as saídas do dia, com touro, produtor, doses e vacas', () => {
    assert.deepEqual(historico.listarSaidasDoDia('2026-02-03', dados), [
      { id: 2, touro: 'Touro A', produtor: 'Sítio Um', quantidade: 8, vacas: 7 },
      { id: 4, touro: 'Touro B', produtor: 'Fazenda Dois', quantidade: 5, vacas: undefined },
    ]);
  });

  test('dia sem saídas devolve lista vazia', () => {
    assert.deepEqual(historico.listarSaidasDoDia('2026-02-05', dados), []);
  });
});
