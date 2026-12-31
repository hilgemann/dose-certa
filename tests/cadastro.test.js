import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as cadastro from '../js/core/cadastro.js';

const rejeita = (acao, message) => assert.throws(acao, { name: 'ErroEstoque', message });

describe('criarProdutor', () => {
  const existentes = [{ id: 1, nome: 'Sítio São João' }];

  test('monta o cadastro sem espaços sobrando', () => {
    assert.deepEqual(
      cadastro.criarProdutor({ nome: '  Fazenda Nova ', contato: ' 0000-0000 ' }, existentes),
      { nome: 'Fazenda Nova', contato: '0000-0000' },
    );
  });

  test('omite o contato quando não informado', () => {
    assert.deepEqual(cadastro.criarProdutor({ nome: 'Nova', contato: ' ' }, []), { nome: 'Nova' });
  });

  test('rejeita nome vazio', () => {
    rejeita(() => cadastro.criarProdutor({ nome: '  ' }, []), /nome do produtor/);
  });

  test('rejeita nome repetido, mesmo sem acento ou com outras maiúsculas', () => {
    rejeita(() => cadastro.criarProdutor({ nome: 'SITIO SAO JOAO' }, existentes), /Já existe/);
  });
});

describe('criarTouro', () => {
  const existentes = [{ id: 1, produtor_id: 1, nome_codigo: 'Trovão' }];

  test('monta o cadastro ligado ao produtor', () => {
    assert.deepEqual(cadastro.criarTouro({ produtor_id: 1, nome_codigo: ' Raio ' }, existentes), {
      produtor_id: 1,
      nome_codigo: 'Raio',
    });
  });

  test('rejeita nome vazio', () => {
    rejeita(() => cadastro.criarTouro({ produtor_id: 1, nome_codigo: '' }, []), /nome do touro/);
  });

  test('rejeita touro repetido do mesmo produtor', () => {
    rejeita(
      () => cadastro.criarTouro({ produtor_id: 1, nome_codigo: 'trovao' }, existentes),
      /já tem/,
    );
  });

  test('aceita o mesmo nome em outro produtor', () => {
    assert.equal(
      cadastro.criarTouro({ produtor_id: 2, nome_codigo: 'Trovão' }, existentes).nome_codigo,
      'Trovão',
    );
  });
});

describe('criarBotijao', () => {
  const cores = ['vermelho', 'azul', 'verde', 'amarelo', 'branco', 'laranja'];
  const dados = (campos = {}) => ({
    apelido: ' BOT-03 ',
    litragem: 20,
    capacidade_doses: 1200,
    tipo: 'estoque',
    dono: 'proprio',
    cores,
    ...campos,
  });

  test('monta o botijão e os 6 canecões numerados, com suas cores', () => {
    assert.deepEqual(cadastro.criarBotijao(dados(), []), {
      botijao: {
        apelido: 'BOT-03',
        litragem: 20,
        capacidade_doses: 1200,
        tipo: 'estoque',
        dono: 'proprio',
      },
      canecoes: [
        { numero: 1, cor: 'vermelho' },
        { numero: 2, cor: 'azul' },
        { numero: 3, cor: 'verde' },
        { numero: 4, cor: 'amarelo' },
        { numero: 5, cor: 'branco' },
        { numero: 6, cor: 'laranja' },
      ],
    });
  });

  test('aceita litragem quebrada', () => {
    assert.equal(cadastro.criarBotijao(dados({ litragem: 20.5 }), []).botijao.litragem, 20.5);
  });

  test('rejeita apelido repetido', () => {
    rejeita(() => cadastro.criarBotijao(dados(), [{ id: 1, apelido: 'bot-03' }]), /Já existe/);
  });

  const invalidos = [
    [{ apelido: ' ' }, /apelido/],
    [{ litragem: 0 }, /litragem/],
    [{ litragem: NaN }, /litragem/],
    [{ capacidade_doses: 0 }, /capacidade/],
    [{ capacidade_doses: 100.5 }, /capacidade/],
    [{ tipo: 'outro' }, /tipo/],
    [{ dono: undefined }, /dono/],
    [{ cores: cores.slice(1) }, /6 canecões/],
    [{ cores: [...cores.slice(1), ''] }, /6 canecões/],
  ];
  for (const [campos, mensagem] of invalidos) {
    test(`rejeita ${JSON.stringify(campos)}`, () => {
      rejeita(() => cadastro.criarBotijao(dados(campos), []), mensagem);
    });
  }
});
