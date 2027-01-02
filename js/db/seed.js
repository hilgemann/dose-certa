// Dados FICTÍCIOS, só para desenvolvimento. Nunca colocar dados reais aqui:
// o repositório é público.

import { registrarSaida, somarEntrada } from '../core/estoque.js';
import { emTransacao, STORES } from './banco.js';

const HOSTS_DE_DESENVOLVIMENTO = ['localhost', '127.0.0.1'];

const BOTIJOES = [
  { id: 1, apelido: 'BOT-01', litragem: 20, capacidade_doses: 1200, tipo: 'estoque', dono: 'proprio' },
  { id: 2, apelido: 'BOT-02', litragem: 32, capacidade_doses: 3000, tipo: 'campo', dono: 'cliente' },
];

const CORES = ['vermelho', 'azul', 'verde', 'amarelo', 'branco', 'preto'];

const PRODUTORES = [
  { id: 1, nome: 'Sítio Exemplo São João', contato: '(00) 00000-0001' },
  { id: 2, nome: 'Fazenda Fictícia Conceição', contato: '(00) 00000-0002' },
  { id: 3, nome: 'Chácara Modelo' },
];

const TOUROS = [
  { id: 1, produtor_id: 1, nome_codigo: 'Trovão Teste' },
  { id: 2, produtor_id: 1, nome_codigo: 'Relâmpago Teste' },
  { id: 3, produtor_id: 2, nome_codigo: 'Cometa Teste' },
  { id: 4, produtor_id: 3, nome_codigo: 'Trovoada Teste' },
];

// somarEntrada não confere o limite por hack: aqui há hacks acima dele, como os
// gravados antes de o limite existir.
const LANCAMENTOS = [
  [somarEntrada, { canecao_id: 1, touro_id: 1, raque: 1, quantidade: 50, data: '2026-01-10' }],
  [somarEntrada, { canecao_id: 2, touro_id: 2, raque: 1, quantidade: 30, data: '2026-01-10' }],
  [somarEntrada, { canecao_id: 7, touro_id: 1, raque: 1, quantidade: 20, data: '2026-01-12' }],
  [somarEntrada, { canecao_id: 3, touro_id: 3, raque: 1, quantidade: 120, data: '2026-01-15' }],
  [somarEntrada, { canecao_id: 3, touro_id: 4, raque: 1, quantidade: 10, data: '2026-01-20' }],
  [registrarSaida, { canecao_id: 1, touro_id: 1, raque: 1, quantidade: 8, data: '2026-02-03', vacas: 7 }],
  [registrarSaida, { canecao_id: 3, touro_id: 3, raque: 1, quantidade: 15, data: '2026-02-03' }],
  [registrarSaida, { canecao_id: 3, touro_id: 4, raque: 1, quantidade: 10, data: '2026-02-05', vacas: 10 }],
  [somarEntrada, { canecao_id: 2, touro_id: 2, raque: 1, quantidade: 25, data: '2026-02-20' }],
];

export function emDesenvolvimento() {
  return HOSTS_DE_DESENVOLVIMENTO.includes(location.hostname);
}

/** Monta os dados aplicando as regras reais, para saldo e histórico baterem. */
export function montarSeed() {
  const saldos = new Map();
  const transacoes = [];
  for (const [calcular, lancamento] of LANCAMENTOS) {
    const chave = `${lancamento.canecao_id}/${lancamento.touro_id}/${lancamento.raque}`;
    const { alocacao, transacao } = calcular(saldos.get(chave), lancamento);
    saldos.set(chave, alocacao);
    transacoes.push(transacao);
  }

  return {
    botijoes: BOTIJOES,
    canecoes: BOTIJOES.flatMap((botijao, b) =>
      CORES.map((cor, i) => ({
        id: b * CORES.length + i + 1,
        botijao_id: botijao.id,
        numero: i + 1,
        cor,
      })),
    ),
    produtores: PRODUTORES,
    touros: TOUROS,
    alocacoes: [...saldos.values()],
    transacoes,
  };
}

/**
 * Grava o seed só em desenvolvimento e só se o banco estiver totalmente vazio.
 * A conferência e a gravação ocorrem na mesma transação.
 * @returns true se gravou, false se não mexeu em nada
 */
export async function semear(db) {
  if (!emDesenvolvimento()) return false;

  let gravou = false;
  await emTransacao(db, STORES, 'readwrite', (tx, proteger) => {
    let faltamContar = STORES.length;
    let registros = 0;
    for (const store of STORES) {
      const contagem = tx.objectStore(store).count();
      contagem.onsuccess = proteger(() => {
        registros += contagem.result;
        faltamContar -= 1;
        if (faltamContar > 0 || registros > 0) return;
        gravarTudo(tx, montarSeed());
        gravou = true;
      });
    }
  });
  return gravou;
}

function gravarTudo(tx, dados) {
  for (const store of STORES) {
    for (const registro of dados[store]) tx.objectStore(store).add(registro);
  }
}
