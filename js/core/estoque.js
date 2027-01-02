// Regras de estoque (PROJETO.md, seção 5). Funções puras: recebem dados,
// devolvem dados novos e nunca alteram o que receberam.

import { ehDataIso } from './datas.js';

export const CANECOES_POR_BOTIJAO = 6;

export const DOSES_POR_RAQUE = 20;

// Por lançamento; evita gravar centenas por erro de digitação.
const MAXIMO_DE_RAQUES = 50;

const QUANTIDADE_INVALIDA = 'A quantidade deve ser um número inteiro maior que zero.';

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
  const resultado = somarEntrada(alocacao, lancamento);
  exigirLimiteDaRaque(alocacao, resultado.alocacao);
  return resultado;
}

/**
 * Impede que uma raque cresça acima do limite. As gravadas antes de ele existir
 * podem estar acima: continuam valendo, só não recebem mais doses.
 */
export function exigirLimiteDaRaque(antes, depois) {
  const saldo = antes?.quantidade ?? 0;
  if (depois.quantidade <= DOSES_POR_RAQUE || depois.quantidade <= saldo) return;
  const cabem = DOSES_POR_RAQUE - saldo;
  const regra = `Cada hack leva até ${DOSES_POR_RAQUE} doses:`;
  if (cabem <= 0) throw new ErroEstoque(`${regra} o hack ${depois.raque} está cheio.`);
  const mais = saldo > 0 ? ' mais' : '';
  throw new ErroEstoque(
    `${regra} no hack ${depois.raque} ${cabem === 1 ? 'cabe' : 'cabem'}${mais} ${cabem}.`,
  );
}

/** Entrada sem conferir o limite da raque. Lançamento novo usa registrarEntrada(). */
export function somarEntrada(alocacao, lancamento) {
  validarLancamento(alocacao, lancamento);
  const { canecao_id, touro_id, raque, quantidade } = lancamento;
  const atual = alocacao ?? { canecao_id, touro_id, raque, quantidade: 0 };
  return {
    alocacao: { ...atual, quantidade: atual.quantidade + quantidade },
    transacao: criarTransacao('entrada', lancamento),
  };
}

/**
 * Divide uma compra em raques cheias, mais uma com o resto. É só a sugestão:
 * quem lança pode mudar antes de gravar.
 * @param completar número de uma raque já em uso, a encher antes de abrir novas
 * @returns [{ raque, quantidade }], com as doses que entram em cada uma
 */
export function sugerirDivisao({ canecao_id, touro_id, quantidade, completar }, alocacoes) {
  if (!ehInteiroPositivo(quantidade)) throw new ErroEstoque(QUANTIDADE_INVALIDA);
  const maximo = MAXIMO_DE_RAQUES * DOSES_POR_RAQUE;
  if (quantidade > maximo) throw new ErroEstoque(`Lance até ${maximo} doses de cada vez.`);

  const divisao = [];
  let faltam = quantidade;
  if (completar !== undefined) {
    const { quantidade: saldo } = alocacoes.find(
      ehDaRaque({ canecao_id, touro_id, raque: completar }),
    );
    const cabem = Math.min(faltam, DOSES_POR_RAQUE - saldo);
    divisao.push({ raque: completar, quantidade: cabem });
    faltam -= cabem;
  }
  if (faltam === 0) return divisao;
  const novas = raquesLivres(canecao_id, touro_id, Math.ceil(faltam / DOSES_POR_RAQUE), alocacoes);
  return [...divisao, ...novas.map((raque, i) => ({
    raque, quantidade: Math.min(DOSES_POR_RAQUE, faltam - i * DOSES_POR_RAQUE),
  }))];
}

/** Recusa uma divisão editada que não soma o total comprado. */
export function conferirDivisao(total, divisao) {
  const diferenca = total - somarDoses(divisao);
  const doses = Math.abs(diferenca) === 1 ? '1 dose' : `${Math.abs(diferenca)} doses`;
  if (diferenca > 0) {
    throw new ErroEstoque(`${diferenca === 1 ? 'Falta' : 'Faltam'} ${doses} na divisão.`);
  }
  if (diferenca < 0) throw new ErroEstoque(`A divisão passou ${doses} do total.`);
}

/**
 * Números para raques novas deste touro no canecão: os menores que não estão em uso.
 * @param quantas de 1 a 50
 */
export function raquesLivres(canecaoId, touroId, quantas, alocacoes) {
  if (!ehInteiroPositivo(quantas) || quantas > MAXIMO_DE_RAQUES) {
    throw new ErroEstoque(`Informe quantos hacks são, de 1 a ${MAXIMO_DE_RAQUES}.`);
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
    throw new ErroEstoque('Informe o número do hack.');
  }
  if (alocacao && !ehDaRaque({ canecao_id, touro_id, raque })(alocacao)) {
    throw new ErroEstoque('O saldo não corresponde ao hack do lançamento.');
  }
  if (!ehInteiroPositivo(quantidade)) {
    throw new ErroEstoque(QUANTIDADE_INVALIDA);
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
