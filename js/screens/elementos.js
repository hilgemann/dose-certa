// Peças de interface usadas por mais de uma tela.

/** Cria um elemento. Textos entram como texto, nunca como HTML. */
export function criar(tag, propriedades = {}, ...filhos) {
  const elemento = Object.assign(document.createElement(tag), propriedades);
  elemento.append(...filhos);
  return elemento;
}

/** Bolinha com a cor do canecão físico. As cores ficam em css/app.css. */
export function marcaDeCor(cor) {
  const marca = criar('span', { className: 'cor', role: 'img', ariaLabel: `canecão ${cor}` });
  marca.dataset.cor = cor;
  return marca;
}

/**
 * Barra do topo, como a do iOS: voltar à esquerda e, opcional, uma ação à direita.
 * O título do meio repete o h1 quando ele sai da tela (ver js/app.js).
 * @param acao { href, texto }
 */
export function barra(destino, texto, acao) {
  return criar('div', { className: 'barra' },
    criar('a', { className: 'voltar', href: destino }, texto),
    criar('span', { className: 'barra-titulo', ariaHidden: 'true' }),
    ...(acao ? [criar('a', { className: 'barra-acao', href: acao.href }, acao.texto)] : []));
}

// Traços de 24×24, no mesmo estilo dos ícones da barra de abas.
const ICONES = {
  botijao: 'M9 3h6v4H9zM7 7h10a2 2 0 0 1 2 2v10a2 2 0 0 1-2 2H7a2 2 0 0 1-2-2V9a2 2 0 0 1 2-2',
  gota: 'M12 3c3.5 4.5 6 7.6 6 11a6 6 0 0 1-12 0c0-3.4 2.5-6.5 6-11',
  calendario: 'M4 6h16v14H4zM4 10h16M8 3v4M16 3v4',
  certo: 'M5 12.5l4.5 4.5L19 7.5',
};

function icone(nome) {
  const SVG = 'http://www.w3.org/2000/svg';
  const svg = document.createElementNS(SVG, 'svg');
  svg.setAttribute('viewBox', '0 0 24 24');
  svg.setAttribute('aria-hidden', 'true');
  const traco = document.createElementNS(SVG, 'path');
  traco.setAttribute('d', ICONES[nome]);
  svg.append(traco);
  return svg;
}

/** Mensagem no lugar de uma lista vazia, dizendo o que fazer. `acao`: { href, texto } */
export function telaVazia({ desenho, titulo, texto, acao }) {
  return criar('section', { className: 'vazio' },
    criar('span', { className: 'vazio-icone' }, icone(desenho)),
    criar('h2', {}, titulo),
    ...(texto ? [criar('p', {}, texto)] : []),
    ...(acao ? [criar('a', { className: 'botao principal', href: acao.href }, acao.texto)] : []));
}

/** contar(1, 'dose', 'doses') → "1 dose" */
export function contar(numero, singular, plural) {
  return `${formatar(numero)} ${numero === 1 ? singular : plural}`;
}

export function formatar(numero) {
  return numero.toLocaleString('pt-BR');
}

/** Número grande com a unidade embaixo. */
export function quantidadeDeDoses(numero) {
  return criar('span', { className: 'doses' },
    criar('strong', {}, formatar(numero)),
    ' ',
    criar('span', {}, numero === 1 ? 'dose' : 'doses'));
}
