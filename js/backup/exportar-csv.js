// Planilha de estoque (PROJETO.md, seção 7): para ler e imprimir, não para restaurar.

import { dataLocalIso } from '../core/datas.js';

const BOM = '\uFEFF'; // sem ele o Excel erra os acentos
const COLUNAS = ['produtor', 'touro', 'botijão', 'canecão', 'raque', 'saldo'];

/** Uma linha por alocação, por produtor, touro e local. */
export function gerarCsv({ botijoes, canecoes, produtores, touros, alocacoes }) {
  const linhas = alocacoes
    .map(({ canecao_id, touro_id, raque, quantidade }) => {
      const touro = touros.find((t) => t.id === touro_id);
      const produtor = produtores.find((p) => p.id === touro.produtor_id);
      const canecao = canecoes.find((c) => c.id === canecao_id);
      const botijao = botijoes.find((b) => b.id === canecao.botijao_id);
      return [
        produtor.nome, touro.nome_codigo, botijao.apelido, canecao.numero, raque, quantidade,
      ];
    })
    .sort(compararLinhas);
  return BOM + [COLUNAS, ...linhas].map((linha) => `${linha.map(celula).join(';')}\r\n`).join('');
}

export function nomeDaPlanilha(agora) {
  return `dose-certa-estoque-${dataLocalIso(agora)}.csv`;
}

function compararLinhas(a, b) {
  for (let i = 0; i < a.length; i += 1) {
    const ordem = String(a[i]).localeCompare(String(b[i]), 'pt-BR', { numeric: true });
    if (ordem !== 0) return ordem;
  }
  return 0;
}

function celula(valor) {
  if (typeof valor === 'number') return String(valor);
  // Texto começando com = + - @ viraria fórmula na planilha; o apóstrofo impede.
  const texto = /^\s*[=+\-@]/.test(valor) ? `'${valor}` : valor;
  return /[;"\r\n]/.test(texto) ? `"${texto.replaceAll('"', '""')}"` : texto;
}
