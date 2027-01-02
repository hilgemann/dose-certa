import { lerUltimoBackup, precisaDeBackup } from '../backup/lembrete.js';
import { buscarProdutores } from '../core/busca.js';
import { resumirProdutores } from '../core/consultas.js';
import { listarTudo } from '../db/banco.js';
import { contar, criar, marcaDeCor, quantidadeDeDoses, telaVazia } from './elementos.js';

// Mantém a busca ao voltar da ficha.
let termo = '';

export async function telaBuscarProdutor(db) {
  const dados = await listarTudo(db);
  const resumos = resumirProdutores(dados);
  if (resumos.length === 0) return [topo(), primeirosPassos(dados.botijoes)];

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
    aviso.textContent = encontrados.length === 0 ? 'Nenhum produtor com esse nome.' : '';
  };
  campo.addEventListener('input', atualizar);
  // "Buscar" no teclado do iPhone: fecha o teclado para mostrar a lista.
  campo.addEventListener('keydown', (evento) => {
    if (evento.key === 'Enter') campo.blur();
  });
  atualizar();

  return [
    topo(resumoDoEstoque(resumos, dados.botijoes)),
    criar('div', { className: 'busca-fixa' }, campo),
    ...lembreteDeBackup(),
    criar('h2', { className: 'titulo-de-lista' }, 'Produtores'),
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

function topo(...conteudo) {
  return criar('header', { className: 'topo' }, criar('h1', {}, 'DoseCerta'), ...conteudo);
}

function resumoDoEstoque(resumos, botijoes) {
  const total = resumos.reduce((soma, { total: doses }) => soma + doses, 0);
  return criar('div', { className: 'resumo' },
    quantidadeDeDoses(total),
    criar('p', { className: 'contato' },
      `em estoque · ${contar(resumos.length, 'produtor', 'produtores')} · `
      + contar(botijoes.length, 'botijão', 'botijões')));
}

/** App recém-instalado: um passo de cada vez. */
function primeirosPassos(botijoes) {
  if (botijoes.length === 0) {
    return telaVazia({
      desenho: 'botijao',
      titulo: 'Comece pelo botijão',
      texto: 'Cadastre o botijão e a cor de cada canecão. Depois, lance as doses.',
      acao: { href: '#/botijao/novo', texto: 'Cadastrar botijão' },
    });
  }
  return telaVazia({
    desenho: 'gota',
    titulo: 'Lance a primeira entrada',
    texto: 'O produtor e o touro são cadastrados junto com as doses.',
    acao: { href: '#/entrada', texto: 'Lançar entrada' },
  });
}

/** 'Fazenda São João' → 'FJ' */
function iniciais(nome) {
  const palavras = nome.trim().split(/\s+/);
  const ultima = palavras.length > 1 ? palavras.at(-1)[0] : '';
  return (palavras[0][0] + ultima).toUpperCase();
}

function linhaDoProdutor({ id, nome, total, numero_touros, cores }) {
  return criar('li', {},
    criar('a', { className: 'cartao linha', href: `#/produtor/${id}` },
      criar('span', { className: 'iniciais', ariaHidden: 'true' }, iniciais(nome)),
      criar('span', { className: 'linha-texto' },
        criar('span', { className: 'nome' }, nome),
        criar('span', { className: 'detalhe' },
          contar(numero_touros, 'touro', 'touros'),
          ...cores.map(marcaDeCor))),
      quantidadeDeDoses(total)));
}
