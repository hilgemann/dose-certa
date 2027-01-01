import { detalharProdutor } from '../core/consultas.js';
import { listarLancamentosDoProdutor } from '../core/historico.js';
import { listarTudo } from '../db/banco.js';
import { criar, formatar, marcaDeCor, quantidadeDeDoses } from './elementos.js';
import { formatarData, linhaDoLancamento } from './linha-lancamento.js';

export async function telaFichaProdutor(db, produtorId) {
  const dados = await listarTudo(db);
  const ficha = detalharProdutor(produtorId, dados);
  const voltar = criar('a', { className: 'voltar', href: '#/' }, '‹ Produtores');
  if (!ficha) {
    return [voltar, criar('p', { className: 'aviso' }, 'Produtor não encontrado.')];
  }

  return [
    voltar,
    criar('header', { className: 'topo ficha-topo' },
      criar('h1', {}, ficha.nome),
      ...(ficha.contato ? [criar('p', { className: 'contato' }, ficha.contato)] : []),
      quantidadeDeDoses(ficha.total)),
    ficha.touros.length > 0
      ? criar('ul', { className: 'lista' }, ...ficha.touros.map(cartaoDoTouro))
      : criar('p', { className: 'aviso' }, 'Nenhum touro cadastrado.'),
    criar('div', { className: 'acoes' },
      ...(ficha.total > 0
        ? [criar('a', { className: 'botao principal', href: `#/produtor/${ficha.id}/uso` }, 'Lançar uso ou perda')]
        : []),
      criar('a', { className: 'botao', href: `#/produtor/${ficha.id}/entrada` }, 'Lançar entrada'),
      criar('a', { className: 'botao', href: `#/produtor/${ficha.id}/editar` }, 'Editar cadastro')),
    ...listaDeLancamentos(listarLancamentosDoProdutor(produtorId, dados)),
  ];
}

/** Fechada por padrão: serve para achar e corrigir um lançamento, qualquer que seja a data. */
function listaDeLancamentos(lancamentos) {
  if (lancamentos.length === 0) return [];
  return [criar('details', { className: 'secao' },
    criar('summary', {}, `Lançamentos (${formatar(lancamentos.length)})`),
    criar('ul', { className: 'lista' },
      ...lancamentos.map((l) => linhaDoLancamento(l, formatarData(l.data)))))];
}

function cartaoDoTouro({ nome_codigo, saldo, locais }) {
  return criar('li', { className: 'cartao' },
    criar('div', { className: 'linha' },
      criar('h2', { className: 'nome linha-texto' }, nome_codigo),
      quantidadeDeDoses(saldo)),
    locais.length > 0
      ? criar('ul', { className: 'locais' }, ...locais.map(linhaDoLocal))
      : criar('p', { className: 'detalhe' }, 'Sem doses em estoque'));
}

function linhaDoLocal({ botijao, numero, cor, raque, quantidade }) {
  return criar('li', {},
    marcaDeCor(cor),
    criar('span', { className: 'linha-texto' }, `${botijao} · Canecão ${numero} · Raque ${raque}`),
    criar('strong', {}, formatar(quantidade)));
}
