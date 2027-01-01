// Monta o mapa dos botijões a partir dos stores já lidos. Função pura.

import { espacoLivreDoCanecao } from './estoque.js';
import { compararTextos } from './textos.js';

/** Botijões em ordem de apelido, cada um com seus canecões em ordem de número. */
export function mapearBotijoes(dados) {
  return dados.botijoes
    .map((botijao) => ({
      id: botijao.id,
      apelido: botijao.apelido,
      canecoes: dados.canecoes
        .filter((c) => c.botijao_id === botijao.id)
        .sort((a, b) => a.numero - b.numero)
        .map((canecao) => mapearCanecao(canecao, botijao, dados)),
    }))
    .sort((a, b) => compararTextos(a.apelido, b.apelido));
}

function mapearCanecao(canecao, botijao, { alocacoes, touros, produtores }) {
  const conteudo = alocacoes
    .filter((a) => a.canecao_id === canecao.id && a.quantidade > 0)
    .map(({ touro_id, raque, quantidade }) => {
      const touro = touros.find((t) => t.id === touro_id);
      const produtor = produtores.find((p) => p.id === touro.produtor_id);
      return { touro: touro.nome_codigo, produtor: produtor.nome, raque, quantidade };
    })
    .sort((a, b) =>
      compararTextos(a.touro, b.touro)
      || compararTextos(a.produtor, b.produtor)
      || a.raque - b.raque);
  const espacoLivre = espacoLivreDoCanecao(canecao, botijao, alocacoes);

  return {
    id: canecao.id,
    numero: canecao.numero,
    cor: canecao.cor,
    doses: conteudo.reduce((total, item) => total + item.quantidade, 0),
    // Para exibir: doses inteiras e nunca negativo.
    espaco_livre: Math.max(0, Math.floor(espacoLivre)),
    passou_da_estimativa: espacoLivre < 0,
    conteudo,
  };
}
