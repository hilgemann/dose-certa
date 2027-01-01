import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as csv from '../js/backup/exportar-csv.js';

const CABECALHO = '\uFEFFprodutor;touro;botijão;canecão;raque;saldo\r\n';

/** Estoque de uma única alocação, com os textos informados. */
const umaLinha = ({ produtor = 'Sítio Um', touro = 'Touro A', botijao = 'BOT-01' }) => ({
  botijoes: [{ id: 1, apelido: botijao }],
  canecoes: [{ id: 1, botijao_id: 1, numero: 3 }],
  produtores: [{ id: 1, nome: produtor }],
  touros: [{ id: 1, produtor_id: 1, nome_codigo: touro }],
  alocacoes: [{ id: 1, canecao_id: 1, touro_id: 1, raque: 1, quantidade: 1200 }],
});

describe('gerarCsv', () => {
  test('uma linha por alocação, inclusive zerada, ordenada por produtor, touro e local', () => {
    const dados = {
      botijoes: [{ id: 1, apelido: 'BOT-10' }, { id: 2, apelido: 'BOT-2' }],
      canecoes: [
        { id: 1, botijao_id: 1, numero: 1 },
        { id: 2, botijao_id: 2, numero: 4 },
        { id: 3, botijao_id: 2, numero: 2 },
      ],
      produtores: [{ id: 1, nome: 'Sítio Um' }, { id: 2, nome: 'Água Dois' }],
      touros: [
        { id: 1, produtor_id: 1, nome_codigo: 'Touro B' },
        { id: 2, produtor_id: 1, nome_codigo: 'Touro A' },
        { id: 3, produtor_id: 2, nome_codigo: 'Conceição' },
      ],
      alocacoes: [
        { id: 1, canecao_id: 1, touro_id: 1, raque: 1, quantidade: 5 },
        { id: 2, canecao_id: 2, touro_id: 1, raque: 1, quantidade: 6 },
        { id: 3, canecao_id: 3, touro_id: 1, raque: 1, quantidade: 7 },
        { id: 4, canecao_id: 1, touro_id: 2, raque: 1, quantidade: 0 },
        { id: 5, canecao_id: 1, touro_id: 3, raque: 1, quantidade: 9 },
      ],
    };

    assert.equal(csv.gerarCsv(dados), `${CABECALHO}`
      + 'Água Dois;Conceição;BOT-10;1;1;9\r\n'
      + 'Sítio Um;Touro A;BOT-10;1;1;0\r\n'
      + 'Sítio Um;Touro B;BOT-2;2;1;7\r\n'
      + 'Sítio Um;Touro B;BOT-2;4;1;6\r\n'
      + 'Sítio Um;Touro B;BOT-10;1;1;5\r\n');
  });

  test('sem estoque, só o cabeçalho', () => {
    const vazio = { botijoes: [], canecoes: [], produtores: [], touros: [], alocacoes: [] };
    assert.equal(csv.gerarCsv(vazio), CABECALHO);
  });

  const casos = [
    ['aspas são dobradas e o texto fica entre aspas', 'Sítio "Bom"', '"Sítio ""Bom"""'],
    ['separador no texto fica entre aspas', 'Silva; Filhos', '"Silva; Filhos"'],
    ['quebra de linha no texto fica entre aspas', 'Silva\nFilhos', '"Silva\nFilhos"'],
    ['neutraliza =', '=1+1', "'=1+1"],
    ['neutraliza +', '+55', "'+55"],
    ['neutraliza -', '-2', "'-2"],
    ['neutraliza @', '@SOMA(A1)', "'@SOMA(A1)"],
    ['neutraliza fórmula depois de espaço', ' =1+1', "' =1+1"],
    ['neutraliza e protege aspas juntos', '=A1&"x"', '"\'=A1&""x"""'],
    ['sinal no meio do texto não muda', 'BOT-01 + A', 'BOT-01 + A'],
  ];
  for (const [nome, texto, esperado] of casos) {
    test(nome, () => {
      assert.equal(csv.gerarCsv(umaLinha({ produtor: texto })), `${CABECALHO}${esperado};Touro A;BOT-01;3;1;1200\r\n`);
    });
  }

  test('touro e botijão recebem a mesma proteção', () => {
    assert.equal(
      csv.gerarCsv(umaLinha({ touro: '=x', botijao: 'B;1' })),
      `${CABECALHO}Sítio Um;'=x;"B;1";3;1;1200\r\n`,
    );
  });
});

describe('nomeDaPlanilha', () => {
  test('usa a data local', () => {
    assert.equal(csv.nomeDaPlanilha(new Date(2026, 2, 5, 23, 59)), 'dose-certa-estoque-2026-03-05.csv');
  });
});
