// Wrapper pequeno do IndexedDB. Aqui só se persiste: as regras ficam em js/core/.

const NOME = 'dose-certa';
const VERSAO = 1;

const STORES_DE_CADASTRO = ['botijoes', 'canecoes', 'produtores', 'touros'];

export const STORES = [...STORES_DE_CADASTRO, 'alocacoes', 'transacoes'];

/** Índice único: garante no máximo uma alocação por canecão + touro. */
export const INDICE_CANECAO_TOURO = 'canecao_touro';

export function abrirBanco(nome = NOME) {
  return new Promise((resolve, reject) => {
    const pedido = indexedDB.open(nome, VERSAO);
    pedido.onupgradeneeded = () => criarStores(pedido.result);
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
      criado.createIndex(INDICE_CANECAO_TOURO, ['canecao_id', 'touro_id'], { unique: true });
    }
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
