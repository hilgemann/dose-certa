// Lê e valida um backup sem tocar no banco. Gravar é com js/db/restaurar.js.

import { ehDataIso } from '../core/datas.js';
import { acrescentarRaque } from '../core/migracao.js';
import { STORES } from '../db/banco.js';
import { SCHEMA_VERSION } from './exportar-backup.js';

/** Arquivo que não pode ser restaurado. A mensagem pode ser mostrada ao usuário. */
export class ErroBackup extends Error {
  name = 'ErroBackup';
}

const ROTULOS = {
  botijoes: 'botijões',
  canecoes: 'canecões',
  produtores: 'produtores',
  touros: 'touros',
  alocacoes: 'saldos',
  transacoes: 'lançamentos',
};

const ehTexto = (valor) => typeof valor === 'string' && valor.trim() !== '';
const ehNumeroPositivo = (valor) => Number.isFinite(valor) && valor > 0;
const ehInteiroPositivo = (valor) => Number.isSafeInteger(valor) && valor > 0;
const umDe = (...opcoes) => (valor) => opcoes.includes(valor);
const opcional = (validar) => (valor) => valor === undefined || validar(valor);
const referencia = (store) => (valor, ids) => ids[store].has(valor);

// Modelo de dados da seção 5. Cada store só referencia stores que vêm antes
// dele em STORES, então os ids já são conhecidos quando a referência é conferida.
const CAMPOS = {
  botijoes: {
    apelido: ehTexto,
    litragem: ehNumeroPositivo,
    capacidade_doses: ehNumeroPositivo,
    tipo: umDe('estoque', 'campo'),
    dono: umDe('proprio', 'cliente'),
  },
  canecoes: {
    botijao_id: referencia('botijoes'),
    numero: umDe(1, 2, 3, 4, 5, 6),
    cor: ehTexto,
  },
  produtores: {
    nome: ehTexto,
    contato: opcional((valor) => typeof valor === 'string'),
  },
  touros: {
    produtor_id: referencia('produtores'),
    nome_codigo: ehTexto,
  },
  alocacoes: {
    canecao_id: referencia('canecoes'),
    touro_id: referencia('touros'),
    raque: ehInteiroPositivo,
    quantidade: (valor) => Number.isSafeInteger(valor) && valor >= 0,
  },
  transacoes: {
    tipo: umDe('entrada', 'saida', 'perda'),
    data: ehDataIso,
    touro_id: referencia('touros'),
    canecao_id: referencia('canecoes'),
    raque: ehInteiroPositivo,
    quantidade: ehInteiroPositivo,
    vacas: opcional(ehInteiroPositivo),
  },
};

/**
 * @param texto conteúdo do arquivo escolhido
 * @returns {{ gerado_em, dados }} pronto para resumirBackup() e restaurarTudo()
 * @throws ErroBackup se qualquer coisa no arquivo não estiver íntegra
 */
export function lerBackup(texto) {
  const backup = converter(interpretar(texto));
  if (backup?.schema_version === undefined) {
    throw new ErroBackup('Este arquivo não é um backup do DoseCerta.');
  }
  if (backup.schema_version !== SCHEMA_VERSION) {
    throw new ErroBackup('Este backup é de outra versão do DoseCerta. Atualize o app e tente de novo.');
  }
  const { gerado_em, dados } = backup;
  if (typeof gerado_em !== 'string' || Number.isNaN(Date.parse(gerado_em))) {
    recusar('data do arquivo');
  }

  for (const store of STORES) {
    if (!Array.isArray(dados?.[store])) recusar(`falta a lista de ${ROTULOS[store]}`);
  }
  validarRegistros(dados);
  validarSaldos(dados);
  return { gerado_em, dados: Object.fromEntries(STORES.map((store) => [store, dados[store]])) };
}

/** O que mostrar ao usuário antes de ele confirmar a restauração. */
export function resumirBackup({ gerado_em, dados }) {
  return {
    gerado_em: new Date(gerado_em),
    numero_produtores: dados.produtores.length,
    doses: dados.alocacoes.reduce((total, a) => total + a.quantidade, 0),
  };
}

/** Backups da versão 1 continuam valendo: ganham a raque que faltava. */
function converter(backup) {
  if (backup?.schema_version !== 1) return backup;
  const dados = { ...backup.dados };
  for (const store of ['alocacoes', 'transacoes']) {
    if (Array.isArray(dados[store])) dados[store] = dados[store].map(acrescentarRaque);
  }
  return { ...backup, schema_version: 2, dados };
}

function interpretar(texto) {
  try {
    return JSON.parse(texto);
  } catch {
    return undefined;
  }
}

function validarRegistros(dados) {
  const ids = {};
  for (const store of STORES) {
    ids[store] = new Set();
    dados[store].forEach((registro, i) => {
      const onde = `${ROTULOS[store]}, registro ${i + 1}`;
      if (registro === null || typeof registro !== 'object') recusar(onde);
      if (!ehInteiroPositivo(registro.id)) recusar(`${onde}, id`);
      if (ids[store].has(registro.id)) recusar(`${onde}, id repetido`);
      ids[store].add(registro.id);
      for (const [campo, validar] of Object.entries(CAMPOS[store])) {
        if (!validar(registro[campo], ids)) recusar(`${onde}, ${campo}`);
      }
    });
  }
}

/** Regra 1 da seção 5: cada saldo é igual às entradas menos as saídas e perdas, raque a raque. */
function validarSaldos({ alocacoes, transacoes, touros }) {
  const chaveDe = ({ canecao_id, touro_id, raque }) =>
    `${canecao_id}/${touro_id}/${raque}`;
  const diferencas = new Map(); // chave → { touro_id, doses }

  alocacoes.forEach((alocacao, i) => {
    const chave = chaveDe(alocacao);
    if (diferencas.has(chave)) {
      recusar(`${ROTULOS.alocacoes}, registro ${i + 1}, canecão, touro e raque repetidos`);
    }
    diferencas.set(chave, { touro_id: alocacao.touro_id, doses: alocacao.quantidade });
  });
  for (const transacao of transacoes) {
    const chave = chaveDe(transacao);
    const { touro_id, doses } = diferencas.get(chave) ?? { touro_id: transacao.touro_id, doses: 0 };
    const sinal = transacao.tipo === 'entrada' ? -1 : 1;
    diferencas.set(chave, { touro_id, doses: doses + sinal * transacao.quantidade });
  }

  for (const { touro_id, doses } of diferencas.values()) {
    if (doses === 0) continue;
    const { nome_codigo } = touros.find((t) => t.id === touro_id);
    recusar(`o saldo de "${nome_codigo}" não bate com o histórico`);
  }
}

function recusar(detalhe) {
  throw new ErroBackup(
    `Este backup está danificado e não pode ser restaurado. Detalhe: ${detalhe}.`,
  );
}
