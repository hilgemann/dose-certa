import { CORES, criarBotijao } from '../core/cadastro.js';
import { listar } from '../db/banco.js';
import { adicionarBotijao } from '../db/cadastros.js';
import { criar, marcaDeCor } from './elementos.js';
import {
  campo, entradaDeNumero, entradaDeTexto, escolha, formulario, grupo, lerNumero, lista,
} from './formulario.js';

export async function telaCadastrarBotijao(db) {
  const botijoes = await listar(db, 'botijoes');

  const apelido = entradaDeTexto({ placeholder: 'Ex.: BOT-01', autocapitalize: 'characters' });
  const litragem = entradaDeNumero({ inputMode: 'decimal', placeholder: 'Ex.: 20' });
  const capacidade = entradaDeNumero({ placeholder: 'Ex.: 1200' });
  const tipo = escolha('tipo', [
    { valor: 'estoque', conteudo: ['Estoque'] },
    { valor: 'campo', conteudo: ['Campo'] },
  ], 'estoque');
  const dono = escolha('dono', [
    { valor: 'proprio', conteudo: ['Meu'] },
    { valor: 'cliente', conteudo: ['Do cliente'] },
  ], 'proprio');
  const cores = CORES.map((cor) =>
    lista(CORES.map((opcao) => ({ valor: opcao, texto: opcao })), cor));

  const { elemento } = formulario(
    {
      textoDoBotao: 'Salvar botijão',
      aoConfirmar: async () => {
        const novo = criarBotijao({
          apelido: apelido.value,
          litragem: lerNumero(litragem),
          capacidade_doses: lerNumero(capacidade),
          tipo: tipo.valor(),
          dono: dono.valor(),
          cores: cores.map((c) => c.value),
        }, botijoes);
        location.replace(`#/mapa/${await adicionarBotijao(db, novo)}`);
      },
    },
    campo('Apelido', apelido),
    campo('Litragem (litros)', litragem),
    campo('Capacidade (doses)', capacidade),
    grupo('Tipo', criar('div', { className: 'duas-colunas' }, ...tipo.rotulos)),
    grupo('Dono', criar('div', { className: 'duas-colunas' }, ...dono.rotulos)),
    grupo('Cor de cada canecão', ...cores.map(linhaDeCor)),
  );

  return [
    criar('a', { className: 'voltar', href: '#/mapa' }, '‹ Botijões'),
    criar('header', { className: 'topo ficha-topo' }, criar('h1', {}, 'Cadastrar botijão')),
    elemento,
  ];
}

function linhaDeCor(seletor, i) {
  const marca = marcaDeCor(seletor.value);
  seletor.addEventListener('change', () => {
    marca.dataset.cor = seletor.value;
    marca.ariaLabel = `canecão ${seletor.value}`;
  });
  return criar('label', { className: 'linha-cor' }, marca, `Canecão ${i + 1}`, seletor);
}
