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
