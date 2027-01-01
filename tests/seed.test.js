import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as seed from '../js/db/seed.js';

describe('montarSeed', () => {
  test('cada saldo é igual às entradas menos as saídas do histórico', () => {
    const { alocacoes, transacoes } = seed.montarSeed();
    const saldos = {};
    for (const t of transacoes) {
      const chave = `${t.canecao_id}/${t.touro_id}/${t.raque}`;
      saldos[chave] = (saldos[chave] ?? 0) + (t.tipo === 'entrada' ? t.quantidade : -t.quantidade);
    }

    assert.ok(alocacoes.length > 0);
    assert.deepEqual(
      Object.fromEntries(alocacoes.map((a) => [`${a.canecao_id}/${a.touro_id}/${a.raque}`, a.quantidade])),
      saldos,
    );
  });

  test('todas as referências apontam para registros que existem', () => {
    const dados = seed.montarSeed();
    const conferir = (store, campo, destino) => {
      const ids = new Set(dados[destino].map((r) => r.id));
      for (const registro of dados[store]) {
        assert.ok(ids.has(registro[campo]), `${store}.${campo} = ${registro[campo]}`);
      }
    };

    conferir('canecoes', 'botijao_id', 'botijoes');
    conferir('touros', 'produtor_id', 'produtores');
    for (const store of ['alocacoes', 'transacoes']) {
      conferir(store, 'canecao_id', 'canecoes');
      conferir(store, 'touro_id', 'touros');
    }
  });
});
