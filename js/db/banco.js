// Wrapper pequeno do IndexedDB. Aqui só se persiste: as regras ficam em js/core/.

import { acrescentarRaque } from '../core/migracao.js';

const NOME = 'dose-certa';
/** 2: raque nas alocações e transações. Ver js/core/migracao.js. */
const VERSAO = 2;

const STORES_DE_CADASTRO = ['botijoes', 'canecoes', 'produtores', 'touros'];

export const STORES = [...STORES_DE_CADASTRO, 'alocacoes', 'transacoes'];

/** Índice único: garante no máximo uma alocação por canecão + touro + raque. */
export const INDICE_RAQUE = 'canecao_touro_raque';

export function abrirBanco(nome = NOME) {
  return new Promise((resolve, reject) => {
    const pedido = indexedDB.open(nome, VERSAO);
    // Se algo falhar aqui, o navegador desfaz tudo e o banco continua como era.
    pedido.onupgradeneeded = ({ oldVersion }) => {
      if (oldVersion < 1) criarStores(pedido.result);
      else converterDaVersao1(pedido.transaction);
    };
    pedido.onerror = () => reject(pedido.error);
    pedido.onsuccess = () => {
      const db = pedido.result;
      // Libera o banco se outra janela do app precisar atualizá-lo.
      db.onversionchange = () => db.close();
      resolve(db);
    };
  });
}

function criarStores(db) {
  for (const store of STORES) {
    const criado = db.createObjectStore(store, { keyPath: 'id', autoIncrement: true });
    if (store === 'alocacoes') {
      criarIndiceDeRaque(criado);
    }
  }
}

function criarIndiceDeRaque(alocacoes) {
  alocacoes.createIndex(INDICE_RAQUE, ['canecao_id', 'touro_id', 'raque'], { unique: true });
}

function converterDaVersao1(tx) {
  tx.objectStore('alocacoes').deleteIndex('canecao_touro');
  criarIndiceDeRaque(tx.objectStore('alocacoes'));
  for (const nome of ['alocacoes', 'transacoes']) {
    const leitura = tx.objectStore(nome).openCursor();
    leitura.onsuccess = () => {
      const cursor = leitura.result;
      if (!cursor) return;
      cursor.update(acrescentarRaque(cursor.value));
      cursor.continue();
    };
  }
}

export async function listar(db, store) {
  let pedido;
  await emTransacao(db, [store], 'readonly', (tx) => {
    pedido = tx.objectStore(store).getAll();
  });
  return pedido.result;
}

/** Lê todos os stores numa única transação: { botijoes: [...], canecoes: [...], ... } */
export async function listarTudo(db) {
  const pedidos = {};
  await emTransacao(db, STORES, 'readonly', (tx) => {
    for (const store of STORES) pedidos[store] = tx.objectStore(store).getAll();
  });
  return Object.fromEntries(STORES.map((store) => [store, pedidos[store].result]));
}

/** Devolve o registro, ou undefined se não existir. */
export async function obter(db, store, id) {
  let pedido;
  await emTransacao(db, [store], 'readonly', (tx) => {
    pedido = tx.objectStore(store).get(id);
  });
  return pedido.result;
}

/**
 * Adiciona um cadastro e devolve o id gerado. Alocações e transações não
 * passam por aqui: só `lancar()` e `aplicar()` as gravam, para saldo e histórico não divergirem.
 */
export async function adicionar(db, store, registro) {
  if (!STORES_DE_CADASTRO.includes(store)) {
    throw new Error(`"${store}" não aceita gravação direta; use lancar().`);
  }
  let pedido;
  await emTransacao(db, [store], 'readwrite', (tx) => {
    pedido = tx.objectStore(store).add(registro);
  });
  return pedido.result;
}

/**
 * Executa `operar(tx, proteger)` e só resolve quando a transação foi concluída.
 * Qualquer erro desfaz tudo e rejeita com o erro original. Callbacks de pedidos
 * (onsuccess) devem ser embrulhados em `proteger` para ter a mesma garantia.
 */
export function emTransacao(db, stores, modo, operar) {
  return new Promise((resolve, reject) => {
    const tx = db.transaction(stores, modo);
    let erroOriginal;
    const proteger = (funcao) => (...args) => {
      try {
        funcao(...args);
      } catch (erro) {
        erroOriginal = erro;
        tx.abort();
      }
    };
    tx.oncomplete = () => resolve();
    tx.onabort = () => reject(erroOriginal ?? tx.error);
    proteger(operar)(tx, proteger);
  });
}
