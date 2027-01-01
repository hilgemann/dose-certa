import { lerUltimoBackup, precisaDeBackup } from '../backup/lembrete.js';
import { buscarProdutores } from '../core/busca.js';
import { resumirProdutores } from '../core/consultas.js';
import { listarTudo } from '../db/banco.js';
import { contar, criar, marcaDeCor, quantidadeDeDoses } from './elementos.js';

// Mantém a busca ao voltar da ficha.
let termo = '';

export async function telaBuscarProdutor(db) {
  const resumos = resumirProdutores(await listarTudo(db));

  const lista = criar('ul', { className: 'lista' });
  const aviso = criar('p', { className: 'aviso', role: 'status' });
  const campo = criar('input', {
    type: 'search',
    className: 'busca',
    placeholder: 'Nome do produtor',
    ariaLabel: 'Buscar produtor',
    autocomplete: 'off',
    autocapitalize: 'none',
    spellcheck: false,
    enterKeyHint: 'search',
    value: termo,
  });
  campo.setAttribute('autocorrect', 'off');

  const atualizar = () => {
    termo = campo.value;
    const encontrados = buscarProdutores(resumos, termo);
    lista.replaceChildren(...encontrados.map(linhaDoProdutor));
    aviso.textContent = mensagem(resumos, encontrados);
  };
  campo.addEventListener('input', atualizar);
  // "Buscar" no teclado do iPhone: fecha o teclado para mostrar a lista.
  campo.addEventListener('keydown', (evento) => {
    if (evento.key === 'Enter') campo.blur();
  });
  atualizar();

  return [
    criar('header', { className: 'topo' }, criar('h1', {}, 'DoseCerta')),
    criar('div', { className: 'busca-fixa' }, campo),
    ...(resumos.length > 0 ? lembreteDeBackup() : []),
    lista,
    aviso,
  ];
}

function lembreteDeBackup() {
  const ultimo = lerUltimoBackup();
  if (!precisaDeBackup(ultimo, new Date())) return [];
  const texto = ultimo ? 'O último backup tem mais de 7 dias.' : 'Nenhum backup feito ainda.';
  return [criar('a', { className: 'lembrete', href: '#/backup' }, `${texto} Toque para fazer.`)];
}

function mensagem(resumos, encontrados) {
  if (resumos.length === 0) return 'Nenhum produtor cadastrado. Toque em Entrada para começar.';
  if (encontrados.length === 0) return 'Nenhum produtor com esse nome.';
  return '';
}

function linhaDoProdutor({ id, nome, total, numero_touros, cores }) {
  return criar('li', {},
    criar('a', { className: 'cartao linha', href: `#/produtor/${id}` },
      criar('span', { className: 'linha-texto' },
        criar('span', { className: 'nome' }, nome),
        criar('span', { className: 'detalhe' },
          contar(numero_touros, 'touro', 'touros'),
          ...cores.map(marcaDeCor))),
      quantidadeDeDoses(total)));
}
