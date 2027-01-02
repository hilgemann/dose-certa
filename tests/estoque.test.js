import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as estoque from '../js/core/estoque.js';

const alocacaoCom = (quantidade) => ({ id: 7, canecao_id: 1, touro_id: 10, raque: 1, quantidade });
const lancamento = (campos = {}) => ({
  canecao_id: 1,
  touro_id: 10,
  raque: 1,
  quantidade: 5,
  data: '2026-03-15',
  ...campos,
});

describe('registrarSaida', () => {
  test('reduz o saldo e gera o histórico, juntos', () => {
    const resultado = estoque.registrarSaida(alocacaoCom(20), lancamento());

    assert.deepEqual(resultado, {
      alocacao: { id: 7, canecao_id: 1, touro_id: 10, raque: 1, quantidade: 15 },
      transacao: {
        tipo: 'saida',
        data: '2026-03-15',
        touro_id: 10,
        canecao_id: 1,
        raque: 1,
        quantidade: 5,
      },
    });
  });

  test('permite usar o saldo inteiro, deixando zero', () => {
    const { alocacao } = estoque.registrarSaida(alocacaoCom(5), lancamento());
    assert.equal(alocacao.quantidade, 0);
  });

  test('guarda o número de vacas quando informado', () => {
    const { transacao } = estoque.registrarSaida(alocacaoCom(20), lancamento({ vacas: 4 }));
    assert.equal(transacao.vacas, 4);
  });

  test('rejeita saída acima do saldo, informando o saldo e o pedido', () => {
    assert.throws(
      () => estoque.registrarSaida(alocacaoCom(3), lancamento({ quantidade: 4 })),
      { name: 'ErroEstoque', message: 'Saldo insuficiente: há 3 doses e você pediu 4.' },
    );
  });

  test('usa o singular na mensagem quando resta uma dose', () => {
    assert.throws(
      () => estoque.registrarSaida(alocacaoCom(1), lancamento({ quantidade: 2 })),
      { name: 'ErroEstoque', message: 'Saldo insuficiente: há 1 dose e você pediu 2.' },
    );
  });

  test('rejeita saída quando o touro não tem doses no canecão', () => {
    assert.throws(
      () => estoque.registrarSaida(undefined, lancamento()),
      { name: 'ErroEstoque', message: 'Saldo insuficiente: há 0 doses e você pediu 5.' },
    );
  });

  test('não altera a alocação recebida', () => {
    const original = alocacaoCom(20);
    estoque.registrarSaida(original, lancamento());
    assert.deepEqual(original, alocacaoCom(20));
  });

  for (const vacas of [0, -1, 1.5, '4']) {
    test(`rejeita número de vacas inválido: ${JSON.stringify(vacas)}`, () => {
      assert.throws(
        () => estoque.registrarSaida(alocacaoCom(20), lancamento({ vacas })),
        { name: 'ErroEstoque', message: /número de vacas/i },
      );
    });
  }
});

describe('registrarPerda', () => {
  test('reduz o saldo como uma saída, com tipo próprio e sem vacas', () => {
    assert.deepEqual(estoque.registrarPerda(alocacaoCom(20), lancamento({ vacas: 3 })), {
      alocacao: { id: 7, canecao_id: 1, touro_id: 10, raque: 1, quantidade: 15 },
      transacao: {
        tipo: 'perda', data: '2026-03-15', touro_id: 10, canecao_id: 1, raque: 1, quantidade: 5,
      },
    });
  });

  test('rejeita perda acima do saldo', () => {
    assert.throws(
      () => estoque.registrarPerda(alocacaoCom(3), lancamento()),
      { name: 'ErroEstoque', message: 'Saldo insuficiente: há 3 doses e você pediu 5.' },
    );
  });
});

describe('raquesLivres', () => {
  const alocacoes = [
    { canecao_id: 1, touro_id: 10, raque: 1, quantidade: 5 },
    { canecao_id: 1, touro_id: 10, raque: 2, quantidade: 0 },
    { canecao_id: 1, touro_id: 10, raque: 3, quantidade: 8 },
    { canecao_id: 1, touro_id: 11, raque: 4, quantidade: 8 },
    { canecao_id: 2, touro_id: 10, raque: 5, quantidade: 8 },
  ];

  test('reaproveita o número de raque vazia e pula as ocupadas', () => {
    assert.deepEqual(estoque.raquesLivres(1, 10, 3, alocacoes), [2, 4, 5]);
  });

  for (const quantas of [0, 1.5, 51, undefined]) {
    test(`recusa ${quantas} raques`, () => {
      assert.throws(
        () => estoque.raquesLivres(1, 10, quantas, alocacoes),
        { name: 'ErroEstoque', message: /hacks/ },
      );
    });
  }

  test('começa em 1 para touro novo', () => {
    assert.deepEqual(estoque.raquesLivres(1, undefined, 2, alocacoes), [1, 2]);
  });
});

describe('registrarEntrada', () => {
  test('cria a alocação quando ainda não existe, e gera o histórico', () => {
    const resultado = estoque.registrarEntrada(undefined, lancamento({ quantidade: 20 }));

    assert.deepEqual(resultado, {
      alocacao: { canecao_id: 1, touro_id: 10, raque: 1, quantidade: 20 },
      transacao: {
        tipo: 'entrada',
        data: '2026-03-15',
        touro_id: 10,
        canecao_id: 1,
        raque: 1,
        quantidade: 20,
      },
    });
  });

  test('soma na alocação existente, mantendo o mesmo id', () => {
    const { alocacao } = estoque.registrarEntrada(alocacaoCom(5), lancamento({ quantidade: 15 }));
    assert.deepEqual(alocacao, { id: 7, canecao_id: 1, touro_id: 10, raque: 1, quantidade: 20 });
  });

  test('não altera a alocação recebida', () => {
    const original = alocacaoCom(10);
    estoque.registrarEntrada(original, lancamento());
    assert.deepEqual(original, alocacaoCom(10));
  });

  test('recusa passar de 20 doses no hack, dizendo quanto cabe', () => {
    const recusa = (alocacao, quantidade, message) => assert.throws(
      () => estoque.registrarEntrada(alocacao, lancamento({ quantidade })),
      { name: 'ErroEstoque', message },
    );
    recusa(undefined, 21, 'Cada hack leva até 20 doses: no hack 1 cabem 20.');
    recusa(alocacaoCom(5), 16, 'Cada hack leva até 20 doses: no hack 1 cabem mais 15.');
    recusa(alocacaoCom(19), 2, 'Cada hack leva até 20 doses: no hack 1 cabe mais 1.');
    recusa(alocacaoCom(20), 1, 'Cada hack leva até 20 doses: o hack 1 está cheio.');
    recusa(alocacaoCom(42), 1, 'Cada hack leva até 20 doses: o hack 1 está cheio.');
  });
});

describe('sugerirDivisao', () => {
  const alocacoes = [
    { canecao_id: 1, touro_id: 10, raque: 2, quantidade: 5 },
    { canecao_id: 1, touro_id: 11, raque: 1, quantidade: 20 },
  ];
  const sugerir = (campos) =>
    estoque.sugerirDivisao({ canecao_id: 1, touro_id: 10, ...campos }, alocacoes);

  test('125 doses: 6 hacks com 20 e um com 5', () => {
    assert.deepEqual(
      estoque.sugerirDivisao({ canecao_id: 1, touro_id: undefined, quantidade: 125 }, alocacoes),
      [1, 2, 3, 4, 5, 6, 7].map((raque) => ({ raque, quantidade: raque === 7 ? 5 : 20 })),
    );
  });

  test('múltiplo de 20 não deixa hack vazio no fim', () => {
    assert.deepEqual(sugerir({ quantidade: 40 }),
      [{ raque: 1, quantidade: 20 }, { raque: 3, quantidade: 20 }]);
  });

  test('até 20 doses ficam num hack só', () => {
    assert.deepEqual(sugerir({ quantidade: 20 }), [{ raque: 1, quantidade: 20 }]);
  });

  test('completa primeiro o hack escolhido, e o resto vai para novos', () => {
    assert.deepEqual(sugerir({ quantidade: 40, completar: 2 }), [
      { raque: 2, quantidade: 15 }, { raque: 1, quantidade: 20 }, { raque: 3, quantidade: 5 },
    ]);
    assert.deepEqual(sugerir({ quantidade: 8, completar: 2 }), [{ raque: 2, quantidade: 8 }]);
  });

  test('aceita até 1000 doses de uma vez', () => {
    assert.equal(sugerir({ quantidade: 1000 }).length, 50);
    assert.throws(() => sugerir({ quantidade: 1001 }), { name: 'ErroEstoque', message: /até 1000 doses/ });
  });

  for (const quantidade of [0, -1, 1.5, NaN, undefined]) {
    test(`recusa ${quantidade} doses`, () => {
      assert.throws(() => sugerir({ quantidade }), { name: 'ErroEstoque', message: /quantidade/ });
    });
  }
});

describe('conferirDivisao', () => {
  const divisao = [{ raque: 1, quantidade: 20 }, { raque: 2, quantidade: 3 }];

  test('aceita quando a soma bate com o total', () => {
    estoque.conferirDivisao(23, divisao);
  });

  test('diz quantas doses faltam ou sobram', () => {
    assert.throws(() => estoque.conferirDivisao(25, divisao),
      { name: 'ErroEstoque', message: 'Faltam 2 doses na divisão.' });
    assert.throws(() => estoque.conferirDivisao(24, divisao),
      { name: 'ErroEstoque', message: 'Falta 1 dose na divisão.' });
    assert.throws(() => estoque.conferirDivisao(20, divisao),
      { name: 'ErroEstoque', message: 'A divisão passou 3 doses do total.' });
  });
});

for (const operacao of ['registrarSaida', 'registrarPerda', 'registrarEntrada']) {
  describe(`${operacao}: dados inválidos`, () => {
    for (const quantidade of [0, -1, 1.5, NaN, '5', undefined]) {
      test(`rejeita quantidade ${JSON.stringify(quantidade) ?? 'ausente'} (${typeof quantidade})`, () => {
        assert.throws(
          () => estoque[operacao](alocacaoCom(20), lancamento({ quantidade })),
          { name: 'ErroEstoque', message: /quantidade/i },
        );
      });
    }

    for (const data of [undefined, '15/03/2026', '2026-02-30', '2026-13-01']) {
      test(`rejeita data ${data ?? 'ausente'}`, () => {
        assert.throws(
          () => estoque[operacao](alocacaoCom(20), lancamento({ data })),
          { name: 'ErroEstoque', message: /data/i },
        );
      });
    }

    for (const raque of [undefined, 0, 1.5, '1']) {
      test(`rejeita raque ${JSON.stringify(raque) ?? 'ausente'} (${typeof raque})`, () => {
        assert.throws(
          () => estoque[operacao](undefined, lancamento({ raque })),
          { name: 'ErroEstoque', message: /hack/ },
        );
      });
    }

    test('rejeita alocação de outra raque', () => {
      assert.throws(
        () => estoque[operacao]({ ...alocacaoCom(20), raque: 2 }, lancamento()),
        { name: 'ErroEstoque', message: /não corresponde/ },
      );
    });

    for (const campo of ['canecao_id', 'touro_id']) {
      test(`rejeita lançamento sem ${campo}`, () => {
        assert.throws(
          () => estoque[operacao](undefined, lancamento({ [campo]: undefined })),
          { name: 'ErroEstoque', message: /canecão e o touro/ },
        );
      });

      test(`rejeita alocação de outro ${campo}`, () => {
        assert.throws(
          () => estoque[operacao]({ ...alocacaoCom(20), [campo]: 99 }, lancamento()),
          { name: 'ErroEstoque', message: /não corresponde/ },
        );
      });
    }
  });
}

describe('totais', () => {
  const touros = [
    { id: 10, produtor_id: 1, nome_codigo: 'Touro A' },
    { id: 11, produtor_id: 1, nome_codigo: 'Touro B' },
    { id: 12, produtor_id: 2, nome_codigo: 'Touro C' },
  ];
  const alocacoes = [
    { id: 1, canecao_id: 1, touro_id: 10, raque: 1, quantidade: 20 },
    { id: 2, canecao_id: 2, touro_id: 10, raque: 1, quantidade: 5 },
    { id: 3, canecao_id: 1, touro_id: 11, raque: 1, quantidade: 7 },
    { id: 4, canecao_id: 1, touro_id: 12, raque: 1, quantidade: 100 },
  ];

  test('saldo do touro soma os canecões em que ele está', () => {
    assert.equal(estoque.saldoDoTouro(10, alocacoes), 25);
  });

  test('total do produtor soma só as alocações dos touros dele', () => {
    assert.equal(estoque.totalDoProdutor(1, touros, alocacoes), 32);
  });

  test('total é zero para produtor sem touros', () => {
    assert.equal(estoque.totalDoProdutor(99, touros, alocacoes), 0);
  });
});

describe('espacoLivreDoCanecao', () => {
  const botijao = { id: 1, capacidade_doses: 1200 };
  const canecao = { id: 1, botijao_id: 1, numero: 1 };

  test('é um sexto da capacidade do botijão quando o canecão está vazio', () => {
    assert.equal(estoque.espacoLivreDoCanecao(canecao, botijao, []), 200);
  });

  test('desconta só as doses alocadas naquele canecão', () => {
    const alocacoes = [
      { canecao_id: 1, touro_id: 10, raque: 1, quantidade: 50 },
      { canecao_id: 1, touro_id: 11, raque: 1, quantidade: 30 },
      { canecao_id: 2, touro_id: 10, raque: 1, quantidade: 100 },
    ];
    assert.equal(estoque.espacoLivreDoCanecao(canecao, botijao, alocacoes), 120);
  });
});
