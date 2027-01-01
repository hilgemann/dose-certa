// Regras de estoque (PROJETO.md, seção 5). Funções puras: recebem dados,
// devolvem dados novos e nunca alteram o que receberam.

import { ehDataIso } from './datas.js';

export const CANECOES_POR_BOTIJAO = 6;

// Por lançamento; evita gravar centenas por erro de digitação.
const MAXIMO_DE_RAQUES = 50;

/** Erro de regra de negócio. A mensagem pode ser mostrada ao usuário. */
export class ErroEstoque extends Error {
  name = 'ErroEstoque';
}

/**
 * @param alocacao saldo atual da raque, ou undefined se não houver
 * @param lancamento { canecao_id, touro_id, raque, quantidade, data, vacas? }
 * @returns {{ alocacao, transacao }} os dois registros a gravar juntos
 */
export function registrarSaida(alocacao, lancamento) {
  const resultado = retirar('saida', alocacao, lancamento);
  const { vacas } = lancamento;
  if (vacas === undefined) return resultado;
  if (!ehInteiroPositivo(vacas)) {
    throw new ErroEstoque('O número de vacas deve ser um número inteiro maior que zero.');
  }
  return { ...resultado, transacao: { ...resultado.transacao, vacas } };
}

/** Palheta quebrada ou perdida: reduz o saldo como a saída, mas não tem vacas. */
export function registrarPerda(alocacao, lancamento) {
  return retirar('perda', alocacao, lancamento);
}

function retirar(tipo, alocacao, lancamento) {
  validarLancamento(alocacao, lancamento);
  const { quantidade } = lancamento;
  const saldo = alocacao?.quantidade ?? 0;
  if (quantidade > saldo) {
    const doses = saldo === 1 ? 'dose' : 'doses';
    throw new ErroEstoque(`Saldo insuficiente: há ${saldo} ${doses} e você pediu ${quantidade}.`);
  }
  return {
    alocacao: { ...alocacao, quantidade: saldo - quantidade },
    transacao: criarTransacao(tipo, lancamento),
  };
}

/** Mesmos parâmetros e retorno de registrarSaida (sem `vacas`). */
export function registrarEntrada(alocacao, lancamento) {
  validarLancamento(alocacao, lancamento);
  const { canecao_id, touro_id, raque, quantidade } = lancamento;
  const atual = alocacao ?? { canecao_id, touro_id, raque, quantidade: 0 };
  return {
    alocacao: { ...atual, quantidade: atual.quantidade + quantidade },
    transacao: criarTransacao('entrada', lancamento),
  };
}

/**
 * Números para raques novas deste touro no canecão: os menores que não estão em uso.
 * @param quantas de 1 a 50
 */
export function raquesLivres(canecaoId, touroId, quantas, alocacoes) {
  if (!ehInteiroPositivo(quantas) || quantas > MAXIMO_DE_RAQUES) {
    throw new ErroEstoque(`Informe quantas raques são, de 1 a ${MAXIMO_DE_RAQUES}.`);
  }
  const ocupadas = new Set(alocacoes
    .filter((a) => a.canecao_id === canecaoId && a.touro_id === touroId && a.quantidade > 0)
    .map((a) => a.raque));
  const livres = [];
  for (let numero = 1; livres.length < quantas; numero += 1) {
    if (!ocupadas.has(numero)) livres.push(numero);
  }
  return livres;
}

export function saldoDoTouro(touroId, alocacoes) {
  return somarDoses(alocacoes.filter((a) => a.touro_id === touroId));
}

export function totalDoProdutor(produtorId, touros, alocacoes) {
  const idsDosTouros = new Set(
    touros.filter((t) => t.produtor_id === produtorId).map((t) => t.id),
  );
  return somarDoses(alocacoes.filter((a) => idsDosTouros.has(a.touro_id)));
}

/**
 * Estimativa: a tela deve dizer isso ao usuário. Pode ser fracionária, ou
 * negativa se o canecão tiver mais doses que um sexto do botijão.
 */
export function espacoLivreDoCanecao(canecao, botijao, alocacoes) {
  const ocupadas = somarDoses(alocacoes.filter((a) => a.canecao_id === canecao.id));
  return botijao.capacidade_doses / CANECOES_POR_BOTIJAO - ocupadas;
}

/** Uma raque é identificada por canecão + touro + número. */
export const ehDaRaque = ({ canecao_id, touro_id, raque }) => (registro) =>
  registro.canecao_id === canecao_id && registro.touro_id === touro_id && registro.raque === raque;

function validarLancamento(alocacao, { canecao_id, touro_id, raque, quantidade, data }) {
  if (canecao_id === undefined || touro_id === undefined) {
    throw new ErroEstoque('Informe o canecão e o touro.');
  }
  if (!ehInteiroPositivo(raque)) {
    throw new ErroEstoque('Informe o número da raque.');
  }
  if (alocacao && !ehDaRaque({ canecao_id, touro_id, raque })(alocacao)) {
    throw new ErroEstoque('O saldo não corresponde à raque do lançamento.');
  }
  if (!ehInteiroPositivo(quantidade)) {
    throw new ErroEstoque('A quantidade deve ser um número inteiro maior que zero.');
  }
  if (!ehDataIso(data)) {
    throw new ErroEstoque('Informe uma data válida.');
  }
}

function criarTransacao(tipo, { data, touro_id, canecao_id, raque, quantidade }) {
  return { tipo, data, touro_id, canecao_id, raque, quantidade };
}

function somarDoses(alocacoes) {
  return alocacoes.reduce((total, a) => total + a.quantidade, 0);
}

function ehInteiroPositivo(valor) {
  return Number.isSafeInteger(valor) && valor > 0;
}
