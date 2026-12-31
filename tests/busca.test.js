import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as busca from '../js/core/busca.js';

const produtores = [
  { id: 1, nome: 'Sítio São João' },
  { id: 2, nome: 'Fazenda Conceição' },
  { id: 3, nome: 'SITIO BOA VISTA' },
  { id: 4, nome: 'Si\u0301tio Decomposto' }, // "í" como i + acento separado
];
const idsEncontrados = (termo) => busca.buscarProdutores(produtores, termo).map((p) => p.id);

describe('buscarProdutores', () => {
  const casos = [
    ['termo sem acento encontra nome com acento', 'sitio', [1, 3, 4]],
    ['termo com acento encontra nome sem acento', 'sítio', [1, 3, 4]],
    ['ignora maiúsculas no termo', 'FAZENDA', [2]],
    ['ignora til e cedilha', 'conceicao', [2]],
    ['encontra no meio do nome', 'joao', [1]],
    ['ignora espaços nas pontas do termo', '  boa vista ', [3]],
    ['termo vazio devolve todos', '', [1, 2, 3, 4]],
    ['termo só com espaços devolve todos', '   ', [1, 2, 3, 4]],
    ['sem correspondência devolve lista vazia', 'xyz', []],
  ];

  for (const [nome, termo, esperado] of casos) {
    test(nome, () => assert.deepEqual(idsEncontrados(termo), esperado));
  }

  test('devolve o cadastro completo do produtor', () => {
    assert.deepEqual(busca.buscarProdutores(produtores, 'conceicao'), [
      { id: 2, nome: 'Fazenda Conceição' },
    ]);
  });
});
