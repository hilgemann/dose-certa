import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as consultas from '../js/core/consultas.js';

const dados = {
  botijoes: [
    { id: 1, apelido: 'BOT-01' },
    { id: 2, apelido: 'BOT-02' },
  ],
  canecoes: [
    { id: 1, botijao_id: 1, numero: 1, cor: 'vermelho' },
    { id: 2, botijao_id: 1, numero: 2, cor: 'azul' },
    { id: 7, botijao_id: 2, numero: 1, cor: 'vermelho' },
  ],
  produtores: [
    { id: 1, nome: 'Sítio Um', contato: '(00) 00000-0001' },
    { id: 2, nome: 'Água Dois' },
    { id: 3, nome: 'Beta Três' },
  ],
  touros: [
    { id: 10, produtor_id: 1, nome_codigo: 'Touro B' },
    { id: 11, produtor_id: 1, nome_codigo: 'Touro A' },
    { id: 12, produtor_id: 2, nome_codigo: 'Touro C' },
  ],
  alocacoes: [
    { id: 1, canecao_id: 7, touro_id: 10, raque: 1, quantidade: 20 },
    { id: 2, canecao_id: 1, touro_id: 10, raque: 1, quantidade: 5 },
    { id: 3, canecao_id: 2, touro_id: 11, raque: 1, quantidade: 7 },
    { id: 4, canecao_id: 2, touro_id: 12, raque: 1, quantidade: 0 },
  ],
};

describe('resumirProdutores', () => {
  const resumoDe = (id) => consultas.resumirProdutores(dados).find((r) => r.id === id);

  test('traz total, número de touros e cores sem repetir', () => {
    assert.deepEqual(resumoDe(1), {
      id: 1,
      nome: 'Sítio Um',
      total: 32,
      numero_touros: 2,
      cores: ['vermelho', 'azul'],
    });
  });

  test('não mostra a cor de canecão em que o saldo acabou', () => {
    assert.deepEqual(resumoDe(2), {
      id: 2,
      nome: 'Água Dois',
      total: 0,
      numero_touros: 1,
      cores: [],
    });
  });

  test('inclui produtor sem touros', () => {
    assert.equal(resumoDe(3).numero_touros, 0);
  });

  test('ordena por nome, sem jogar os acentuados para o fim', () => {
    assert.deepEqual(
      consultas.resumirProdutores(dados).map((r) => r.nome),
      ['Água Dois', 'Beta Três', 'Sítio Um'],
    );
  });
});

describe('detalharProdutor', () => {
  test('traz os touros em ordem, com saldo e localização', () => {
    assert.deepEqual(consultas.detalharProdutor(1, dados), {
      id: 1,
      nome: 'Sítio Um',
      contato: '(00) 00000-0001',
      total: 32,
      touros: [
        {
          id: 11,
          nome_codigo: 'Touro A',
          saldo: 7,
          locais: [{ canecao_id: 2, botijao: 'BOT-01', numero: 2, cor: 'azul', raque: 1, quantidade: 7 }],
        },
        {
          id: 10,
          nome_codigo: 'Touro B',
          saldo: 25,
          locais: [
            { canecao_id: 1, botijao: 'BOT-01', numero: 1, cor: 'vermelho', raque: 1, quantidade: 5 },
            { canecao_id: 7, botijao: 'BOT-02', numero: 1, cor: 'vermelho', raque: 1, quantidade: 20 },
          ],
        },
      ],
    });
  });

  test('touro com saldo zerado continua na ficha, sem localização', () => {
    assert.deepEqual(consultas.detalharProdutor(2, dados).touros, [
      { id: 12, nome_codigo: 'Touro C', saldo: 0, locais: [] },
    ]);
  });

  test('devolve undefined para produtor que não existe', () => {
    assert.equal(consultas.detalharProdutor(99, dados), undefined);
  });
});
