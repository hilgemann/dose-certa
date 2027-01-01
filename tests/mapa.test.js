import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as mapa from '../js/core/mapa.js';

// BOT-10: 1200 ÷ 6 = 200 doses por canecão. BOT-2: 1000 ÷ 6 = 166,66...
const dados = {
  botijoes: [
    { id: 1, apelido: 'BOT-10', capacidade_doses: 1200 },
    { id: 2, apelido: 'BOT-2', capacidade_doses: 1000 },
  ],
  canecoes: [
    { id: 2, botijao_id: 1, numero: 2, cor: 'azul' },
    { id: 1, botijao_id: 1, numero: 1, cor: 'vermelho' },
    { id: 3, botijao_id: 1, numero: 3, cor: 'verde' },
    { id: 7, botijao_id: 2, numero: 1, cor: 'vermelho' },
    { id: 8, botijao_id: 2, numero: 2, cor: 'azul' },
    { id: 9, botijao_id: 2, numero: 3, cor: 'verde' },
  ],
  produtores: [
    { id: 1, nome: 'Sítio Um' },
    { id: 2, nome: 'Água Dois' },
  ],
  touros: [
    { id: 10, produtor_id: 1, nome_codigo: 'Touro B' },
    { id: 11, produtor_id: 2, nome_codigo: 'Touro A' },
  ],
  alocacoes: [
    { id: 1, canecao_id: 1, touro_id: 10, raque: 1, quantidade: 50 },
    { id: 2, canecao_id: 1, touro_id: 11, raque: 1, quantidade: 30 },
    { id: 3, canecao_id: 2, touro_id: 10, raque: 1, quantidade: 0 },
    { id: 4, canecao_id: 3, touro_id: 10, raque: 1, quantidade: 200 },
    { id: 5, canecao_id: 7, touro_id: 10, raque: 1, quantidade: 100 },
    { id: 6, canecao_id: 8, touro_id: 11, raque: 1, quantidade: 167 },
    { id: 7, canecao_id: 9, touro_id: 11, raque: 1, quantidade: 166 },
  ],
  transacoes: [],
};

const canecao = (id) =>
  mapa.mapearBotijoes(dados).flatMap((b) => b.canecoes).find((c) => c.id === id);

describe('mapearBotijoes', () => {
  test('ordena os botijões pelo apelido, com 2 antes de 10', () => {
    assert.deepEqual(
      mapa.mapearBotijoes(dados).map(({ id, apelido }) => [id, apelido]),
      [[2, 'BOT-2'], [1, 'BOT-10']],
    );
  });

  test('cada botijão traz só os seus canecões, em ordem de número', () => {
    assert.deepEqual(
      mapa.mapearBotijoes(dados).map((b) => b.canecoes.map((c) => c.id)),
      [[7, 8, 9], [1, 2, 3]],
    );
  });

  test('canecão traz cor, doses, espaço livre e conteúdo em ordem de touro', () => {
    assert.deepEqual(canecao(1), {
      id: 1,
      numero: 1,
      cor: 'vermelho',
      doses: 80,
      espaco_livre: 120,
      passou_da_estimativa: false,
      conteudo: [
        { touro: 'Touro A', produtor: 'Água Dois', raque: 1, quantidade: 30 },
        { touro: 'Touro B', produtor: 'Sítio Um', raque: 1, quantidade: 50 },
      ],
    });
  });

  test('canecão só com saldo zerado aparece vazio', () => {
    assert.deepEqual(canecao(2), {
      id: 2,
      numero: 2,
      cor: 'azul',
      doses: 0,
      espaco_livre: 200,
      passou_da_estimativa: false,
      conteudo: [],
    });
  });

  test('canecão exatamente cheio não passou da estimativa', () => {
    assert.equal(canecao(3).espaco_livre, 0);
    assert.equal(canecao(3).passou_da_estimativa, false);
  });

  test('arredonda o espaço livre para baixo', () => {
    assert.equal(canecao(7).espaco_livre, 66); // 66,66...
    assert.equal(canecao(9).espaco_livre, 0); // 0,66...
    assert.equal(canecao(9).passou_da_estimativa, false);
  });

  test('acima da estimativa, mostra zero e avisa em vez de ficar negativo', () => {
    assert.equal(canecao(8).espaco_livre, 0); // -0,33...
    assert.equal(canecao(8).passou_da_estimativa, true);
  });

  test('sem botijões, devolve lista vazia', () => {
    assert.deepEqual(
      mapa.mapearBotijoes({ botijoes: [], canecoes: [], produtores: [], touros: [], alocacoes: [] }),
      [],
    );
  });
});
