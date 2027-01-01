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
