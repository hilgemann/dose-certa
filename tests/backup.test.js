import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import * as exportar from '../js/backup/exportar-backup.js';
import * as importar from '../js/backup/importar-backup.js';

const criarDados = () => ({
  botijoes: [
    { id: 1, apelido: 'BOT-01', litragem: 20, capacidade_doses: 1200, tipo: 'estoque', dono: 'proprio' },
  ],
  canecoes: [
    { id: 1, botijao_id: 1, numero: 1, cor: 'vermelho' },
    { id: 2, botijao_id: 1, numero: 2, cor: 'azul' },
  ],
  produtores: [
    { id: 1, nome: 'Sítio "Exemplo" São João', contato: '(00) 00000-0001' },
    { id: 5, nome: 'Chácara Modelo' },
  ],
  touros: [
    { id: 1, produtor_id: 1, nome_codigo: 'Trovão Teste' },
    { id: 2, produtor_id: 5, nome_codigo: 'Cometa Teste' },
  ],
  alocacoes: [
    { id: 1, canecao_id: 1, touro_id: 1, raque: 1, quantidade: 42 },
    { id: 2, canecao_id: 2, touro_id: 2, raque: 1, quantidade: 0 },
  ],
  transacoes: [
    { id: 1, tipo: 'entrada', data: '2026-01-10', touro_id: 1, canecao_id: 1, raque: 1, quantidade: 50 },
    { id: 2, tipo: 'saida', data: '2026-02-03', touro_id: 1, canecao_id: 1, raque: 1, quantidade: 8, vacas: 7 },
    { id: 3, tipo: 'entrada', data: '2026-01-10', touro_id: 2, canecao_id: 2, raque: 1, quantidade: 10 },
    { id: 4, tipo: 'saida', data: '2026-02-05', touro_id: 2, canecao_id: 2, raque: 1, quantidade: 10 },
  ],
});

const VAZIO = {
  botijoes: [], canecoes: [], produtores: [], touros: [], alocacoes: [], transacoes: [],
};
const AGORA = new Date('2026-03-15T12:30:00.000Z');

/** Texto de um backup válido, depois de `alterar` mexer no conteúdo. */
const backupCom = (alterar) => {
  const backup = { schema_version: 2, gerado_em: '2026-03-15T12:30:00.000Z', dados: criarDados() };
  alterar(backup);
  return JSON.stringify(backup);
};

const DANIFICADO = 'Este backup está danificado e não pode ser restaurado. Detalhe: ';

describe('gerarBackup', () => {
  test('traz versão, data/hora e todos os stores', () => {
    assert.deepEqual(JSON.parse(exportar.gerarBackup(criarDados(), AGORA)), {
      schema_version: 2,
      gerado_em: '2026-03-15T12:30:00.000Z',
      dados: criarDados(),
    });
  });
});

describe('nomeDoBackup', () => {
  test('usa a data local, com zeros à esquerda', () => {
    assert.equal(exportar.nomeDoBackup(new Date(2026, 2, 5, 0, 1)), 'dose-certa-backup-2026-03-05.json');
  });

  test('perto da meia-noite continua no dia do aparelho', () => {
    assert.equal(exportar.nomeDoBackup(new Date(2026, 11, 31, 23, 59)), 'dose-certa-backup-2026-12-31.json');
  });
});

describe('lerBackup', () => {
  test('ida e volta devolve exatamente os mesmos dados', () => {
    assert.deepEqual(importar.lerBackup(exportar.gerarBackup(criarDados(), AGORA)), {
      gerado_em: '2026-03-15T12:30:00.000Z',
      dados: criarDados(),
    });
  });

  test('ida e volta de um app ainda vazio', () => {
    assert.deepEqual(importar.lerBackup(exportar.gerarBackup(VAZIO, AGORA)).dados, VAZIO);
  });

  test('converte o backup da versão 1, pondo tudo na raque 1', () => {
    const texto = backupCom((b) => {
      b.schema_version = 1;
      for (const r of [...b.dados.alocacoes, ...b.dados.transacoes]) delete r.raque;
    });
    assert.deepEqual(importar.lerBackup(texto).dados, criarDados());
  });

  test('aceita perda, que conta como doses retiradas', () => {
    const texto = backupCom((b) => {
      b.dados.transacoes.push({
        id: 5, tipo: 'perda', data: '2026-02-06', touro_id: 1, canecao_id: 1, raque: 1, quantidade: 2,
      });
      b.dados.alocacoes[0].quantidade = 40;
    });
    assert.equal(importar.lerBackup(texto).dados.transacoes.length, 5);
  });

  test('confere o saldo de cada raque separadamente', () => {
    const texto = backupCom((b) => {
      b.dados.alocacoes[0].quantidade = 40;
      b.dados.alocacoes.push({ id: 3, canecao_id: 1, touro_id: 1, raque: 2, quantidade: 2 });
    });
    assert.throws(() => importar.lerBackup(texto), { name: 'ErroBackup', message: /não bate/ });
  });

  const outroArquivo = 'Este arquivo não é um backup do DoseCerta.';
  const outraVersao = 'Este backup é de outra versão do DoseCerta. Atualize o app e tente de novo.';
  const casos = [
    ['texto que não é JSON', 'produtor;touro', outroArquivo],
    ['arquivo vazio', '', outroArquivo],
    ['JSON que não é objeto', 'null', outroArquivo],
    ['versão ausente', backupCom((b) => delete b.schema_version), outroArquivo],
    ['versão desconhecida', backupCom((b) => { b.schema_version = 3; }), outraVersao],
    ['versão com tipo errado', backupCom((b) => { b.schema_version = '1'; }), outraVersao],
    ['data do arquivo ausente', backupCom((b) => delete b.gerado_em), `${DANIFICADO}data do arquivo.`],
    ['data do arquivo inválida', backupCom((b) => { b.gerado_em = 'ontem'; }), `${DANIFICADO}data do arquivo.`],
    ['dados ausentes', backupCom((b) => delete b.dados), `${DANIFICADO}falta a lista de botijões.`],
    ['store faltando', backupCom((b) => delete b.dados.touros), `${DANIFICADO}falta a lista de touros.`],
    ['store que não é lista', backupCom((b) => { b.dados.transacoes = {}; }), `${DANIFICADO}falta a lista de lançamentos.`],
    ['registro que não é objeto', backupCom((b) => { b.dados.produtores[1] = null; }), `${DANIFICADO}produtores, registro 2.`],
    ['id repetido', backupCom((b) => { b.dados.produtores[1].id = 1; }), `${DANIFICADO}produtores, registro 2, id repetido.`],
    ['saldo repetido para o mesmo canecão, touro e raque',
      backupCom((b) => { b.dados.alocacoes.push({ id: 3, canecao_id: 1, touro_id: 1, raque: 1, quantidade: 0 }); }),
      `${DANIFICADO}saldos, registro 3, canecão, touro e raque repetidos.`],
    ['saldo diferente do histórico', backupCom((b) => { b.dados.alocacoes[0].quantidade = 43; }),
      `${DANIFICADO}o saldo de "Trovão Teste" não bate com o histórico.`],
    ['histórico com doses mas sem saldo', backupCom((b) => { b.dados.alocacoes.shift(); }),
      `${DANIFICADO}o saldo de "Trovão Teste" não bate com o histórico.`],
    ['saldo sem histórico', backupCom((b) => { b.dados.transacoes.splice(0, 2); }),
      `${DANIFICADO}o saldo de "Trovão Teste" não bate com o histórico.`],
  ];
  for (const [nome, texto, message] of casos) {
    test(`rejeita ${nome}`, () => {
      assert.throws(() => importar.lerBackup(texto), { name: 'ErroBackup', message });
    });
  }

  // [store, nome na mensagem, campo, valores inválidos]; undefined = campo ausente
  const campos = [
    ['botijoes', 'botijões', 'id', [undefined, '1', 0, 1.5]],
    ['botijoes', 'botijões', 'apelido', [undefined, 7, '  ']],
    ['botijoes', 'botijões', 'litragem', [undefined, '20', -1]],
    ['botijoes', 'botijões', 'capacidade_doses', [undefined, '1200', -1]],
    ['botijoes', 'botijões', 'tipo', [undefined, 'outro']],
    ['botijoes', 'botijões', 'dono', [undefined, 'outro']],
    ['canecoes', 'canecões', 'botijao_id', [undefined, '1', 99]],
    ['canecoes', 'canecões', 'numero', [undefined, 0, 7, 1.5]],
    ['canecoes', 'canecões', 'cor', [undefined, 3, '']],
    ['produtores', 'produtores', 'nome', [undefined, null, '']],
    ['produtores', 'produtores', 'contato', [null, 123]],
    ['touros', 'touros', 'produtor_id', [undefined, 99]],
    ['touros', 'touros', 'nome_codigo', [undefined, 5, '']],
    ['alocacoes', 'saldos', 'canecao_id', [undefined, 99]],
    ['alocacoes', 'saldos', 'touro_id', [undefined, 99]],
    ['alocacoes', 'saldos', 'raque', [undefined, 0, 1.5, '1']],
    ['transacoes', 'lançamentos', 'raque', [undefined, 0, 1.5, '1']],
    ['alocacoes', 'saldos', 'quantidade', [undefined, -1, 1.5, '42']],
    ['transacoes', 'lançamentos', 'tipo', [undefined, 'ajuste']],
    ['transacoes', 'lançamentos', 'data', [undefined, '10/01/2026', '2026-02-30', 20260110]],
    ['transacoes', 'lançamentos', 'touro_id', [undefined, 99]],
    ['transacoes', 'lançamentos', 'canecao_id', [undefined, 99]],
    ['transacoes', 'lançamentos', 'quantidade', [undefined, 0, -8, 1.5]],
    ['transacoes', 'lançamentos', 'vacas', [null, 0, 1.5, '7']],
  ];
  for (const [store, rotulo, campo, invalidos] of campos) {
    for (const valor of invalidos) {
      test(`rejeita ${store}.${campo} = ${JSON.stringify(valor)}`, () => {
        const texto = backupCom((b) => { b.dados[store][0][campo] = valor; });
        assert.throws(() => importar.lerBackup(texto), {
          name: 'ErroBackup',
          message: `${DANIFICADO}${rotulo}, registro 1, ${campo}.`,
        });
      });
    }
  }
});

describe('resumirBackup', () => {
  test('conta produtores e doses', () => {
    const backup = { gerado_em: '2026-03-15T12:30:00.000Z', dados: criarDados() };
    assert.deepEqual(importar.resumirBackup(backup), {
      gerado_em: new Date('2026-03-15T12:30:00.000Z'),
      numero_produtores: 2,
      doses: 42,
    });
  });
});
