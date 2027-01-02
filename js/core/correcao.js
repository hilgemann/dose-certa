// Corrigem e apagam o que já foi gravado (PROJETO.md, seção 5, regras 6 e 7).
// Funções puras: recebem todos os stores e devolvem um plano para aplicar() em
// js/db/alteracoes.js: { gravar: { store: [registros] }, apagar: { store: [ids] } }.

import { criarBotijao, criarProdutor, criarTouro } from './cadastro.js';
import {
  ehDaRaque, ErroEstoque, exigirLimiteDaRaque, registrarPerda, registrarSaida, somarEntrada,
} from './estoque.js';

const REGRAS = { entrada: somarEntrada, saida: registrarSaida, perda: registrarPerda };

/**
 * Desfaz o lançamento antigo e aplica o corrigido, pelas mesmas regras de um novo.
 * @param campos { canecao_id, touro_id, raque, quantidade, data, vacas? }; o tipo não muda
 */
export function corrigirLancamento(id, campos, { alocacoes, transacoes }) {
  const antigo = buscar(transacoes, id, 'Este lançamento não existe mais.');
  const desfeita = desfazer(antigo, alocacoes);
  const mesmaRaque = ehDaRaque(antigo)(campos);
  const atual = alocacoes.find(ehDaRaque(campos));
  const base = mesmaRaque ? desfeita : atual;

  const { alocacao, transacao } = REGRAS[antigo.tipo](base, campos);
  const alteradas = mesmaRaque ? [alocacao] : [desfeita, alocacao];
  exigirSaldos(alteradas);
  // Só nas entradas: corrigir um uso devolve doses que já estavam no hack.
  if (antigo.tipo === 'entrada') exigirLimiteDaRaque(atual, alocacao);
  return { gravar: { alocacoes: alteradas, transacoes: [{ ...transacao, id }] } };
}

export function apagarLancamento(id, { alocacoes, transacoes }) {
  const antigo = buscar(transacoes, id, 'Este lançamento não existe mais.');
  const alteradas = [desfazer(antigo, alocacoes)];
  exigirSaldos(alteradas);
  return { gravar: { alocacoes: alteradas }, apagar: { transacoes: [id] } };
}

export function editarProdutor(id, campos, { produtores }) {
  buscar(produtores, id, 'Este produtor não existe mais.');
  return { gravar: { produtores: [{ id, ...criarProdutor(campos, semO(id, produtores)) }] } };
}

export function editarTouro(id, { nome_codigo }, { touros }) {
  const { produtor_id } = buscar(touros, id, 'Este touro não existe mais.');
  const editado = criarTouro({ produtor_id, nome_codigo }, semO(id, touros));
  return { gravar: { touros: [{ id, ...editado }] } };
}

/** @param campos os mesmos de criarBotijao(), com `cores` na ordem dos canecões */
export function editarBotijao(id, campos, { botijoes, canecoes }) {
  buscar(botijoes, id, 'Este botijão não existe mais.');
  const editado = criarBotijao(campos, semO(id, botijoes));
  const corDe = new Map(editado.canecoes.map(({ numero, cor }) => [numero, cor]));
  return {
    gravar: {
      botijoes: [{ id, ...editado.botijao }],
      canecoes: canecoes
        .filter((c) => c.botijao_id === id)
        .sort((a, b) => a.numero - b.numero)
        .map((c) => ({ ...c, cor: corDe.get(c.numero) })),
    },
  };
}

/**
 * Apaga um cadastro sem lançamentos e o que só existe por causa dele: os touros
 * do produtor, os canecões do botijão e os saldos zerados.
 * @param store 'produtores', 'touros' ou 'botijoes'
 */
export function apagarCadastro(store, id, { canecoes, touros, alocacoes, transacoes }) {
  const apagar = { botijoes: [], canecoes: [], produtores: [], touros: [], alocacoes: [] };
  apagar[store] = [id];
  if (store === 'produtores') apagar.touros = idsDe(touros, (t) => t.produtor_id === id);
  if (store === 'botijoes') apagar.canecoes = idsDe(canecoes, (c) => c.botijao_id === id);

  const ligado = (r) =>
    apagar.touros.includes(r.touro_id) || apagar.canecoes.includes(r.canecao_id);
  if (transacoes.some(ligado)) {
    throw new ErroEstoque('Não dá para apagar: há lançamentos ligados a este cadastro.');
  }
  apagar.alocacoes = idsDe(alocacoes, ligado);
  return { apagar };
}

function buscar(registros, id, mensagem) {
  const registro = registros.find((r) => r.id === id);
  if (!registro) throw new ErroEstoque(mensagem);
  return registro;
}

const semO = (id, registros) => registros.filter((r) => r.id !== id);

const idsDe = (registros, condicao) => registros.filter(condicao).map((r) => r.id);

/** A alocação como se o lançamento nunca tivesse existido. Pode ficar negativa. */
function desfazer(transacao, alocacoes) {
  const alocacao = alocacoes.find(ehDaRaque(transacao));
  const sinal = transacao.tipo === 'entrada' ? -1 : 1;
  return { ...alocacao, quantidade: alocacao.quantidade + sinal * transacao.quantidade };
}

function exigirSaldos(alocacoes) {
  if (alocacoes.some((a) => a.quantidade < 0)) {
    throw new ErroEstoque(
      'O saldo ficaria negativo: doses desta entrada já foram usadas. Corrija os usos e perdas primeiro.',
    );
  }
}
