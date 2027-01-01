// Montam o que as telas mostram, a partir dos stores já lidos. Funções puras.

import { saldoDoTouro, totalDoProdutor } from './estoque.js';
import { compararTextos } from './textos.js';

/** Uma linha por produtor, em ordem alfabética, para a tela de busca. */
export function resumirProdutores(dados) {
  const { produtores, touros, alocacoes } = dados;
  return produtores
    .map(({ id, nome }) => {
      const dele = touros.filter((t) => t.produtor_id === id);
      return {
        id,
        nome,
        total: totalDoProdutor(id, touros, alocacoes),
        numero_touros: dele.length,
        cores: [...new Set(localizar(dele, dados).map((local) => local.cor))],
      };
    })
    .sort((a, b) => compararTextos(a.nome, b.nome));
}

/** Dados da ficha, ou undefined se o produtor não existir. */
export function detalharProdutor(produtorId, dados) {
  const { produtores, touros, alocacoes } = dados;
  const produtor = produtores.find((p) => p.id === produtorId);
  if (!produtor) return undefined;

  return {
    ...produtor,
    total: totalDoProdutor(produtorId, touros, alocacoes),
    touros: touros
      .filter((t) => t.produtor_id === produtorId)
      .map((touro) => ({
        id: touro.id,
        nome_codigo: touro.nome_codigo,
        saldo: saldoDoTouro(touro.id, alocacoes),
        locais: localizar([touro], dados),
      }))
      .sort((a, b) => compararTextos(a.nome_codigo, b.nome_codigo)),
  };
}

/** Onde há doses destes touros, na ordem física: botijão, canecão, raque. */
function localizar(touros, { botijoes, canecoes, alocacoes }) {
  const ids = new Set(touros.map((t) => t.id));
  return alocacoes
    .filter((a) => ids.has(a.touro_id) && a.quantidade > 0)
    .map(({ canecao_id, raque, quantidade }) => {
      const canecao = canecoes.find((c) => c.id === canecao_id);
      const botijao = botijoes.find((b) => b.id === canecao.botijao_id);
      return {
        canecao_id,
        botijao: botijao.apelido,
        numero: canecao.numero,
        cor: canecao.cor,
        raque,
        quantidade,
      };
    })
    .sort((a, b) =>
      compararTextos(a.botijao, b.botijao) || a.numero - b.numero || a.raque - b.raque);
}
