import { detalharProdutor } from '../core/consultas.js';
import { listarTudo } from '../db/banco.js';
import { criar, formatar, marcaDeCor, quantidadeDeDoses } from './elementos.js';

export async function telaFichaProdutor(db, produtorId) {
  const ficha = detalharProdutor(produtorId, await listarTudo(db));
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
    // As telas de lançamento são da próxima sessão (PROJETO.md, seção 12).
    criar('div', { className: 'acoes' },
      criar('button', { type: 'button', className: 'principal', disabled: true }, 'Lançar uso'),
      criar('button', { type: 'button', disabled: true }, 'Lançar entrada')),
  ];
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

function linhaDoLocal({ botijao, numero, cor, quantidade }) {
  return criar('li', {},
    marcaDeCor(cor),
    criar('span', { className: 'linha-texto' }, `${botijao} · Canecão ${numero}`),
    criar('strong', {}, formatar(quantidade)));
}
