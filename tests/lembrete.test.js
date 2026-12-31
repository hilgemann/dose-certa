import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as lembrete from '../js/backup/lembrete.js';

const AGORA = new Date('2026-03-15T12:00:00Z');

describe('precisaDeBackup', () => {
  const casos = [
    ['nunca houve backup', null, true],
    ['backup de agora', new Date('2026-03-15T12:00:00Z'), false],
    ['exatamente 7 dias ainda não passou', new Date('2026-03-08T12:00:00Z'), false],
    ['passou de 7 dias', new Date('2026-03-08T11:59:59Z'), true],
    ['data ilegível conta como nunca', new Date('xyz'), true],
    ['data muito no futuro (relógio errado) não cala o aviso', new Date('2027-03-15T12:00:00Z'), true],
  ];
  for (const [nome, ultimo, esperado] of casos) {
    test(nome, () => assert.equal(lembrete.precisaDeBackup(ultimo, AGORA), esperado));
  }
});
