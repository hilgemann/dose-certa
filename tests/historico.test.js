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
    { id: 1, tipo: 'entrada', data: '2026-02-03', touro_id: 10, canecao_id: 1, raque: 1, quantidade: 50 },
    { id: 2, tipo: 'saida', data: '2026-02-03', touro_id: 10, canecao_id: 1, raque: 1, quantidade: 8, vacas: 7 },
    { id: 3, tipo: 'saida', data: '2026-02-04', touro_id: 10, canecao_id: 1, raque: 1, quantidade: 1 },
    { id: 4, tipo: 'saida', data: '2026-02-03', touro_id: 11, canecao_id: 1, raque: 1, quantidade: 5 },
  ],
};

describe('listarLancamentosDoDia', () => {
  test('traz usos e entradas do dia, com touro e produtor', () => {
    assert.deepEqual(historico.listarLancamentosDoDia('2026-02-03', dados), [
      { ...dados.transacoes[0], touro: 'Touro A', produtor: 'Sítio Um' },
      { ...dados.transacoes[1], touro: 'Touro A', produtor: 'Sítio Um' },
      { ...dados.transacoes[3], touro: 'Touro B', produtor: 'Fazenda Dois' },
    ]);
  });

  test('dia sem lançamentos devolve lista vazia', () => {
    assert.deepEqual(historico.listarLancamentosDoDia('2026-02-05', dados), []);
  });
});

describe('listarLancamentosDoProdutor', () => {
  test('traz só os do produtor, do mais recente para o mais antigo', () => {
    assert.deepEqual(
      historico.listarLancamentosDoProdutor(1, dados).map((l) => l.id),
      [3, 2, 1],
    );
  });
});
