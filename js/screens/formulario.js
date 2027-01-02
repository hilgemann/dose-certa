// Peças dos formulários: campos, stepper, opções e botão de confirmar.

import { ErroEstoque } from '../core/estoque.js';
import { criar, marcaDeCor } from './elementos.js';

export function campo(rotulo, controle) {
  return criar('label', { className: 'campo' }, criar('span', {}, rotulo), controle);
}

/** Campos num bloco só, separados por linhas finas. */
export function bloco(...campos) {
  return criar('div', { className: 'bloco' }, ...campos);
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
export function stepper(aoMudar, {
  inicial = 1, rotulo = 'Quantidade de doses', passos = [-10, -1, 1, 10],
} = {}) {
  const numero = entradaDeNumero({
    className: 'stepper-numero',
    value: String(inicial),
    ariaLabel: rotulo,
  });
  numero.addEventListener('input', aoMudar);
  numero.addEventListener('focus', () => numero.select());

  const botoes = passos.map((passo) => {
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

/** Todos os canecões, em grade, agrupados por botijão. O valor é o id do canecão. */
export function escolhaDeCanecao({ botijoes, canecoes }, selecionado, aoMudar) {
  const ordenados = [...canecoes].sort((a, b) => a.numero - b.numero);
  const opcoes = escolha(
    'canecao',
    ordenados.map((c) => ({ valor: c.id, conteudo: [marcaDeCor(c.cor), String(c.numero)] })),
    selecionado,
    aoMudar,
  );
  const elementos = botijoes.map((botijao) =>
    criar('div', { className: 'cartao' },
      criar('p', { className: 'contato' }, botijao.apelido),
      criar('div', { className: 'grade-canecoes' },
        ...opcoes.rotulos.filter((_, i) => ordenados[i].botijao_id === botijao.id))));
  return { ...opcoes, elementos };
}

/** Botão de apagar que pede confirmação no próprio lugar. */
export function areaDeApagar({ texto, pergunta, aoApagar }) {
  const area = criar('div', { className: 'acoes area-apagar' });
  const abrir = criar('button', { type: 'button', className: 'perigo-discreto' }, texto);
  const aviso = criar('p', { className: 'erro', role: 'alert' });
  const confirmar = criar('button', { type: 'button', className: 'perigo' }, 'Apagar');
  const cancelar = criar('button', { type: 'button' }, 'Cancelar');

  abrir.addEventListener('click', () => {
    aviso.textContent = '';
    area.replaceChildren(criar('p', { className: 'preview preview-erro' }, pergunta), confirmar, cancelar);
    area.scrollIntoView({ block: 'nearest' });
  });
  cancelar.addEventListener('click', () => area.replaceChildren(abrir, aviso));
  confirmar.addEventListener('click', async () => {
    confirmar.disabled = true;
    try {
      await aoApagar();
    } catch (erro) {
      aviso.textContent = mensagemDeErro(erro);
      area.replaceChildren(abrir, aviso);
    } finally {
      confirmar.disabled = false;
    }
  });

  area.append(abrir, aviso);
  return area;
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

  // "Ir" no teclado do iPhone só fecha o teclado: gravar é sempre no botão.
  elemento.addEventListener('keydown', (evento) => {
    if (evento.key !== 'Enter' || evento.target.tagName !== 'INPUT') return;
    evento.preventDefault();
    evento.target.blur();
  });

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
