// Peças dos formulários: campos, stepper, opções e botão de confirmar.

import { ErroEstoque } from '../core/estoque.js';
import { criar } from './elementos.js';

export function campo(rotulo, controle) {
  return criar('label', { className: 'campo' }, criar('span', {}, rotulo), controle);
}

export function entradaDeTexto(propriedades = {}) {
  return criar('input', { type: 'text', autocomplete: 'off', ...propriedades });
}

export function entradaDeNumero(propriedades = {}) {
  return entradaDeTexto({ inputMode: 'numeric', ...propriedades });
}

/** Campo vazio vira undefined; texto que não é número vira NaN, que as regras rejeitam. */
export function lerNumero(entrada) {
  const texto = entrada.value.trim().replace(',', '.');
  return texto === '' ? undefined : Number(texto);
}

/** Lista suspensa. `opcoes`: [{ valor, texto }]; os valores voltam como texto. */
export function lista(opcoes, selecionado) {
  const elemento = criar('select', {},
    ...opcoes.map(({ valor, texto }) => criar('option', { value: valor }, texto)));
  if (selecionado !== undefined) elemento.value = selecionado;
  return elemento;
}

/** Número grande, editável, com botões grandes de somar e subtrair. */
export function stepper(aoMudar) {
  const numero = entradaDeNumero({
    className: 'stepper-numero',
    value: '1',
    ariaLabel: 'Quantidade de doses',
  });
  numero.addEventListener('input', aoMudar);
  numero.addEventListener('focus', () => numero.select());

  const botoes = [-10, -1, 1, 10].map((passo) => {
    const botao = criar('button', { type: 'button' }, `${passo > 0 ? '+' : '−'}${Math.abs(passo)}`);
    botao.addEventListener('click', () => {
      numero.value = Math.max(1, (lerNumero(numero) || 0) + passo);
      aoMudar();
    });
    return botao;
  });

  return {
    elemento: criar('div', { className: 'stepper' },
      numero,
      criar('div', { className: 'stepper-botoes' }, ...botoes)),
    valor: () => lerNumero(numero),
  };
}

/** Grupo de opções grandes. `opcoes`: [{ valor, conteudo: [nós] }]. */
export function escolha(nome, opcoes, selecionado, aoMudar = () => {}) {
  const radios = opcoes.map(({ valor }) => {
    const radio = criar('input', { type: 'radio', name: nome, checked: valor === selecionado });
    radio.addEventListener('change', aoMudar);
    return radio;
  });
  const rotulos = opcoes.map(({ conteudo }, i) =>
    criar('label', { className: 'opcao' }, radios[i], ...conteudo));

  return {
    rotulos,
    valor: () => opcoes[radios.findIndex((r) => r.checked)]?.valor,
    marcar: (valor) => {
      radios.forEach((radio, i) => { radio.checked = opcoes[i].valor === valor; });
    },
  };
}

export function grupo(titulo, ...conteudo) {
  return criar('fieldset', {}, criar('legend', {}, titulo), ...conteudo);
}

/**
 * Formulário com aviso de erro e botão de confirmar. O botão trava durante a
 * gravação, para dois toques seguidos não lançarem duas vezes.
 */
export function formulario({ textoDoBotao, aoConfirmar }, ...conteudo) {
  const aviso = criar('p', { className: 'erro', role: 'alert' });
  const botao = criar('button', { type: 'submit', className: 'principal' }, textoDoBotao);
  const elemento = criar('form', { noValidate: true }, ...conteudo, aviso, botao);

  // O erro some assim que a pessoa começa a corrigir.
  elemento.addEventListener('input', () => { aviso.textContent = ''; });

  let gravando = false;
  elemento.addEventListener('submit', async (evento) => {
    evento.preventDefault();
    if (gravando) return;
    gravando = true;
    aviso.textContent = '';
    try {
      await aoConfirmar();
    } catch (erro) {
      aviso.textContent = mensagemDeErro(erro);
    } finally {
      gravando = false;
    }
  });

  return { elemento, botao };
}

export function mensagemDeErro(erro) {
  if (erro instanceof ErroEstoque) return erro.message;
  console.error(erro);
  return 'Não foi possível gravar. Nada foi alterado. Tente de novo.';
}
