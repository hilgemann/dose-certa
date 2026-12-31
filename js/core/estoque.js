// Regras de estoque (PROJETO.md, seção 5). Funções puras: recebem dados,
// devolvem dados novos e nunca alteram o que receberam.

export const CANECOES_POR_BOTIJAO = 6;

/** Erro de regra de negócio. A mensagem pode ser mostrada ao usuário. */
export class ErroEstoque extends Error {
  name = 'ErroEstoque';
}

/**
 * @param alocacao saldo atual do touro no canecão, ou undefined se não houver
 * @param lancamento { canecao_id, touro_id, quantidade, data, vacas? }
 * @returns {{ alocacao, transacao }} os dois registros a gravar juntos
 */
export function registrarSaida(alocacao, lancamento) {
  validarLancamento(alocacao, lancamento);
  const { quantidade, vacas } = lancamento;
  if (vacas !== undefined && !ehInteiroPositivo(vacas)) {
    throw new ErroEstoque('O número de vacas deve ser um número inteiro maior que zero.');
  }

  const saldo = alocacao?.quantidade ?? 0;
  if (quantidade > saldo) {
    const doses = saldo === 1 ? 'dose' : 'doses';
    throw new ErroEstoque(`Saldo insuficiente: há ${saldo} ${doses} e você pediu ${quantidade}.`);
  }

  const transacao = criarTransacao('saida', lancamento);
  if (vacas !== undefined) transacao.vacas = vacas;
  return { alocacao: { ...alocacao, quantidade: saldo - quantidade }, transacao };
}

/** Mesmos parâmetros e retorno de registrarSaida (sem `vacas`). */
export function registrarEntrada(alocacao, lancamento) {
  validarLancamento(alocacao, lancamento);
  const { canecao_id, touro_id, quantidade } = lancamento;
  const atual = alocacao ?? { canecao_id, touro_id, quantidade: 0 };
  return {
    alocacao: { ...atual, quantidade: atual.quantidade + quantidade },
    transacao: criarTransacao('entrada', lancamento),
  };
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

function validarLancamento(alocacao, { canecao_id, touro_id, quantidade, data }) {
  if (canecao_id === undefined || touro_id === undefined) {
    throw new ErroEstoque('Informe o canecão e o touro.');
  }
  if (alocacao && (alocacao.canecao_id !== canecao_id || alocacao.touro_id !== touro_id)) {
    throw new ErroEstoque('O saldo não corresponde ao canecão e touro do lançamento.');
  }
  if (!ehInteiroPositivo(quantidade)) {
    throw new ErroEstoque('A quantidade deve ser um número inteiro maior que zero.');
  }
  if (!ehDataIso(data)) {
    throw new ErroEstoque('Informe uma data válida.');
  }
}

function criarTransacao(tipo, { data, touro_id, canecao_id, quantidade }) {
  return { tipo, data, touro_id, canecao_id, quantidade };
}

function somarDoses(alocacoes) {
  return alocacoes.reduce((total, a) => total + a.quantidade, 0);
}

function ehInteiroPositivo(valor) {
  return Number.isSafeInteger(valor) && valor > 0;
}

function ehDataIso(texto) {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(texto)) return false;
  // Datas como 2026-02-30 "transbordam" para março, por isso a comparação de volta.
  const data = new Date(`${texto}T00:00:00Z`);
  return !Number.isNaN(data.getTime()) && data.toISOString().startsWith(texto);
}
