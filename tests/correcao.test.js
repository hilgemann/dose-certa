import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as correcao from '../js/core/correcao.js';

// Touro 10 no canecão 1: entrou 50, saiu 8 → 42.
const dados = () => ({
  botijoes: [{ id: 1, apelido: 'B1' }, { id: 2, apelido: 'B2' }],
  canecoes: [
    { id: 1, botijao_id: 1, numero: 1, cor: 'vermelho' },
    { id: 2, botijao_id: 1, numero: 2, cor: 'azul' },
    { id: 7, botijao_id: 2, numero: 1, cor: 'verde' },
  ],
  produtores: [{ id: 1, nome: 'Sítio Um', contato: '1' }, { id: 2, nome: 'Fazenda Dois' }],
  touros: [
    { id: 10, produtor_id: 1, nome_codigo: 'Raio' },
    { id: 11, produtor_id: 1, nome_codigo: 'Trovão' },
    { id: 12, produtor_id: 2, nome_codigo: 'Vento' },
  ],
  alocacoes: [
    { id: 5, canecao_id: 1, touro_id: 10, raque: 1, quantidade: 42 },
    { id: 6, canecao_id: 2, touro_id: 12, raque: 1, quantidade: 0 },
  ],
  transacoes: [
    { id: 1, tipo: 'entrada', data: '2026-01-10', touro_id: 10, canecao_id: 1, raque: 1, quantidade: 50 },
    { id: 2, tipo: 'saida', data: '2026-02-03', touro_id: 10, canecao_id: 1, raque: 1, quantidade: 8, vacas: 7 },
  ],
});
const entrada = (campos) => ({ canecao_id: 1, touro_id: 10, raque: 1, quantidade: 50, data: '2026-01-10', ...campos });
const saida = (campos) => ({ canecao_id: 1, touro_id: 10, raque: 1, quantidade: 8, data: '2026-02-03', ...campos });
const rejeita = (acao, message) => assert.throws(acao, { name: 'ErroEstoque', message });

describe('corrigirLancamento', () => {
  test('quantidade menor numa entrada reduz o saldo', () => {
    assert.deepEqual(correcao.corrigirLancamento(1, entrada({ quantidade: 45 }), dados()), {
      gravar: {
        alocacoes: [{ id: 5, canecao_id: 1, touro_id: 10, raque: 1, quantidade: 37 }],
        transacoes: [
          { id: 1, tipo: 'entrada', data: '2026-01-10', touro_id: 10, canecao_id: 1, raque: 1, quantidade: 45 },
        ],
      },
    });
  });

  test('quantidade menor numa saída devolve doses ao saldo', () => {
    const { gravar } = correcao.corrigirLancamento(2, saida({ quantidade: 3 }), dados());
    assert.equal(gravar.alocacoes[0].quantidade, 47);
  });

  test('saída pode crescer até o saldo que havia antes dela', () => {
    const { gravar } = correcao.corrigirLancamento(2, saida({ quantidade: 50 }), dados());
    assert.equal(gravar.alocacoes[0].quantidade, 0);
    rejeita(() => correcao.corrigirLancamento(2, saida({ quantidade: 51 }), dados()), /há 50 doses e você pediu 51/);
  });

  test('trocar o canecão de uma entrada sem usos move as doses, criando a alocação', () => {
    const semUso = dados();
    semUso.transacoes.pop();
    semUso.transacoes[0].quantidade = 20;
    semUso.alocacoes[0].quantidade = 20;
    const { gravar } = correcao.corrigirLancamento(1, entrada({ canecao_id: 2, quantidade: 20 }), semUso);
    assert.deepEqual(gravar.alocacoes, [
      { id: 5, canecao_id: 1, touro_id: 10, raque: 1, quantidade: 0 },
      { canecao_id: 2, touro_id: 10, raque: 1, quantidade: 20 },
    ]);
  });

  test('recusa mover uma entrada cujas doses já foram usadas', () => {
    rejeita(() => correcao.corrigirLancamento(1, entrada({ canecao_id: 2 }), dados()), /negativo/);
  });

  test('recusa passar a saída para um touro sem saldo', () => {
    rejeita(() => correcao.corrigirLancamento(2, saida({ touro_id: 11 }), dados()), /Saldo insuficiente/);
  });

  test('vacas pode mudar ou ser retirada', () => {
    const vacas = (campos) =>
      correcao.corrigirLancamento(2, saida(campos), dados()).gravar.transacoes[0];
    assert.equal(vacas({ vacas: 5 }).vacas, 5);
    assert.equal('vacas' in vacas({ vacas: undefined }), false);
  });

  test('aplica as mesmas validações de um lançamento novo', () => {
    rejeita(() => correcao.corrigirLancamento(1, entrada({ quantidade: 0 }), dados()), /quantidade/);
    rejeita(() => correcao.corrigirLancamento(1, entrada({ data: '' }), dados()), /data/);
    rejeita(() => correcao.corrigirLancamento(2, saida({ vacas: 1.5 }), dados()), /vacas/);
  });

  test('recusa lançamento que não existe', () => {
    rejeita(() => correcao.corrigirLancamento(99, entrada(), dados()), /não existe/);
  });
});

// Os dados deste arquivo têm um hack de 42 doses, gravado antes de existir o limite.
describe('limite de 20 doses por hack', () => {
  test('corrigir uma entrada não pode aumentar um hack acima do limite', () => {
    rejeita(() => correcao.corrigirLancamento(1, entrada({ quantidade: 51 }), dados()), /até 20 doses/);
  });

  test('nem mover para outro hack mais do que cabe', () => {
    const base = dados();
    base.transacoes.pop();
    base.alocacoes[0].quantidade = 50;
    rejeita(() => correcao.corrigirLancamento(1, entrada({ raque: 2 }), base), /até 20 doses/);
  });

  test('hack antigo acima do limite ainda pode ter a data ou a quantidade corrigida', () => {
    const { gravar } = correcao.corrigirLancamento(1, entrada({ data: '2026-01-11' }), dados());
    assert.equal(gravar.alocacoes[0].quantidade, 42);
    assert.equal(gravar.transacoes[0].data, '2026-01-11');
  });

  test('apagar um uso devolve as doses mesmo acima do limite', () => {
    assert.equal(correcao.apagarLancamento(2, dados()).gravar.alocacoes[0].quantidade, 50);
  });
});

describe('raque e perda', () => {
  test('mudar só a raque move as doses entre as duas', () => {
    const base = dados();
    base.transacoes.pop();
    base.transacoes[0].quantidade = 20;
    base.alocacoes[0].quantidade = 20;
    assert.deepEqual(correcao.corrigirLancamento(1, entrada({ raque: 2, quantidade: 20 }), base).gravar.alocacoes, [
      { id: 5, canecao_id: 1, touro_id: 10, raque: 1, quantidade: 0 },
      { canecao_id: 1, touro_id: 10, raque: 2, quantidade: 20 },
    ]);
  });

  test('perda é corrigida como perda, e apagada devolve as doses', () => {
    const base = dados();
    base.transacoes[1] = { ...base.transacoes[1], tipo: 'perda' };
    delete base.transacoes[1].vacas;
    const { gravar } = correcao.corrigirLancamento(2, saida({ quantidade: 2 }), base);
    assert.equal(gravar.transacoes[0].tipo, 'perda');
    assert.equal(gravar.alocacoes[0].quantidade, 48);
    assert.equal(correcao.apagarLancamento(2, base).gravar.alocacoes[0].quantidade, 50);
  });
});

describe('apagarLancamento', () => {
  test('apagar uma saída devolve as doses', () => {
    assert.deepEqual(correcao.apagarLancamento(2, dados()), {
      gravar: { alocacoes: [{ id: 5, canecao_id: 1, touro_id: 10, raque: 1, quantidade: 50 }] },
      apagar: { transacoes: [2] },
    });
  });

  test('recusa apagar entrada cujas doses já foram usadas', () => {
    rejeita(() => correcao.apagarLancamento(1, dados()), /negativo/);
  });
});

describe('editar cadastros', () => {
  test('produtor: troca o nome e retira o telefone vazio', () => {
    assert.deepEqual(correcao.editarProdutor(1, { nome: 'Sítio Novo', contato: '' }, dados()), {
      gravar: { produtores: [{ id: 1, nome: 'Sítio Novo' }] },
    });
  });

  test('produtor: pode manter o próprio nome, mas não usar o de outro', () => {
    assert.equal(
      correcao.editarProdutor(1, { nome: 'sítio um' }, dados()).gravar.produtores[0].nome,
      'sítio um',
    );
    rejeita(() => correcao.editarProdutor(1, { nome: 'fazenda dois' }, dados()), /Já existe/);
  });

  test('touro: troca o nome e continua do mesmo produtor', () => {
    assert.deepEqual(correcao.editarTouro(10, { nome_codigo: 'Raio II' }, dados()), {
      gravar: { touros: [{ id: 10, produtor_id: 1, nome_codigo: 'Raio II' }] },
    });
    rejeita(() => correcao.editarTouro(10, { nome_codigo: 'trovao' }, dados()), /já tem/);
  });

  test('botijão: atualiza os campos e as cores, mantendo os ids dos canecões', () => {
    const base = dados();
    base.canecoes = [6, 5, 4, 3, 2, 1].map((n) => ({ id: n + 20, botijao_id: 1, numero: n, cor: 'azul' }));
    const cores = ['vermelho', 'azul', 'verde', 'amarelo', 'branco', 'laranja'];
    const campos = { apelido: 'B9', litragem: 32, capacidade_doses: 3000, tipo: 'campo', dono: 'cliente' };
    const { gravar } = correcao.editarBotijao(1, { ...campos, cores }, base);
    assert.deepEqual(gravar.botijoes, [{ id: 1, ...campos }]);
    assert.deepEqual(gravar.canecoes, cores.map((cor, i) => (
      { id: i + 21, botijao_id: 1, numero: i + 1, cor }
    )));
  });
});

describe('apagarCadastro', () => {
  test('recusa produtor, touro e botijão com lançamentos', () => {
    rejeita(() => correcao.apagarCadastro('produtores', 1, dados()), /lançamentos/);
    rejeita(() => correcao.apagarCadastro('touros', 10, dados()), /lançamentos/);
    rejeita(() => correcao.apagarCadastro('botijoes', 1, dados()), /lançamentos/);
  });

  test('apaga o produtor com seus touros e saldos zerados', () => {
    assert.deepEqual(correcao.apagarCadastro('produtores', 2, dados()), {
      apagar: { botijoes: [], canecoes: [], produtores: [2], touros: [12], alocacoes: [6] },
    });
  });

  test('apaga só o touro pedido', () => {
    assert.deepEqual(correcao.apagarCadastro('touros', 11, dados()).apagar, {
      botijoes: [], canecoes: [], produtores: [], touros: [11], alocacoes: [],
    });
  });

  test('apaga o botijão com seus canecões', () => {
    assert.deepEqual(correcao.apagarCadastro('botijoes', 2, dados()).apagar, {
      botijoes: [2], canecoes: [7], produtores: [], touros: [], alocacoes: [],
    });
  });
});
