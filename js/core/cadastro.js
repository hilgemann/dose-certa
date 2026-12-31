// Validam e montam os cadastros, sem gravar. Funções puras.

import { CANECOES_POR_BOTIJAO, ErroEstoque } from './estoque.js';
import { normalizar } from './textos.js';

/** Cores oferecidas na tela. As mesmas têm regra em css/app.css. */
export const CORES = ['vermelho', 'azul', 'verde', 'amarelo', 'branco', 'laranja'];

export function criarProdutor({ nome, contato }, produtores) {
  const nomeLimpo = exigirTexto(nome, 'Informe o nome do produtor.');
  if (jaExiste(produtores, 'nome', nomeLimpo)) {
    throw new ErroEstoque(`Já existe um produtor chamado "${nomeLimpo}".`);
  }
  const contatoLimpo = contato?.trim();
  return { nome: nomeLimpo, ...(contatoLimpo && { contato: contatoLimpo }) };
}

/** @param dados { produtor_id, nome_codigo } */
export function criarTouro({ produtor_id, nome_codigo }, touros) {
  const nomeLimpo = exigirTexto(nome_codigo, 'Informe o nome do touro.');
  const doProdutor = touros.filter((t) => t.produtor_id === produtor_id);
  if (jaExiste(doProdutor, 'nome_codigo', nomeLimpo)) {
    throw new ErroEstoque(`Este produtor já tem um touro chamado "${nomeLimpo}".`);
  }
  return { produtor_id, nome_codigo: nomeLimpo };
}

/**
 * @param dados campos do botijão e `cores`, uma por canecão, na ordem
 * @returns {{ botijao, canecoes }} canecões ainda sem botijao_id
 */
export function criarBotijao({ apelido, litragem, capacidade_doses, tipo, dono, cores }, botijoes) {
  const apelidoLimpo = exigirTexto(apelido, 'Informe o apelido do botijão.');
  if (jaExiste(botijoes, 'apelido', apelidoLimpo)) {
    throw new ErroEstoque(`Já existe um botijão chamado "${apelidoLimpo}".`);
  }
  exigir(Number.isFinite(litragem) && litragem > 0, 'Informe a litragem do botijão.');
  exigir(
    Number.isSafeInteger(capacidade_doses) && capacidade_doses > 0,
    'Informe a capacidade do botijão, em número inteiro de doses.',
  );
  exigir(['estoque', 'campo'].includes(tipo), 'Escolha o tipo do botijão.');
  exigir(['proprio', 'cliente'].includes(dono), 'Escolha o dono do botijão.');
  exigir(
    cores.length === CANECOES_POR_BOTIJAO && cores.every(Boolean),
    `Escolha a cor dos ${CANECOES_POR_BOTIJAO} canecões.`,
  );

  return {
    botijao: { apelido: apelidoLimpo, litragem, capacidade_doses, tipo, dono },
    canecoes: cores.map((cor, i) => ({ numero: i + 1, cor })),
  };
}

function exigir(condicao, mensagem) {
  if (!condicao) throw new ErroEstoque(mensagem);
}

function exigirTexto(texto, mensagem) {
  const limpo = texto?.trim();
  exigir(limpo, mensagem);
  return limpo;
}

function jaExiste(registros, campo, valor) {
  return registros.some((r) => normalizar(r[campo]) === normalizar(valor));
}
