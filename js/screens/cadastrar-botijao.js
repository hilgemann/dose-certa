import { CORES, criarBotijao } from '../core/cadastro.js';
import { apagarCadastro, editarBotijao } from '../core/correcao.js';
import { listarTudo } from '../db/banco.js';
import { aplicar } from '../db/alteracoes.js';
import { adicionarBotijao } from '../db/cadastros.js';
import { avisarGravado } from './avisos.js';
import { criar, marcaDeCor } from './elementos.js';
import {
  areaDeApagar, campo, entradaDeNumero, entradaDeTexto, escolha, formulario, grupo, lerNumero, lista,
} from './formulario.js';

/** @param id botijão a editar; sem ele, cadastra um novo */
export async function telaCadastrarBotijao(db, id) {
  const { botijoes, canecoes } = await listarTudo(db);
  const atual = botijoes.find((b) => b.id === id);
  if (id !== undefined && !atual) {
    return [
      criar('a', { className: 'voltar', href: '#/mapa' }, '‹ Botijões'),
      criar('p', { className: 'aviso' }, 'Botijão não encontrado.'),
    ];
  }
  const coresAtuais = atual
    ? canecoes.filter((c) => c.botijao_id === id).sort((a, b) => a.numero - b.numero).map((c) => c.cor)
    : CORES;

  const apelido = entradaDeTexto({
    placeholder: 'Ex.: BOT-01',
    autocapitalize: 'characters',
    value: atual?.apelido ?? '',
  });
  const litragem = entradaDeNumero({
    inputMode: 'decimal',
    placeholder: 'Ex.: 20',
    value: String(atual?.litragem ?? '').replace('.', ','),
  });
  const capacidade = entradaDeNumero({
    placeholder: 'Ex.: 1200',
    value: atual?.capacidade_doses ?? '',
  });
  const tipo = escolha('tipo', [
    { valor: 'estoque', conteudo: ['Estoque'] },
    { valor: 'campo', conteudo: ['Campo'] },
  ], atual?.tipo ?? 'estoque');
  const dono = escolha('dono', [
    { valor: 'proprio', conteudo: ['Meu'] },
    { valor: 'cliente', conteudo: ['Do cliente'] },
  ], atual?.dono ?? 'proprio');
  const cores = coresAtuais.map((cor) =>
    // Uma cor vinda de backup antigo pode não estar na lista padrão.
    lista([...new Set([...CORES, cor])].map((opcao) => ({ valor: opcao, texto: opcao })), cor));

  const { elemento } = formulario(
    {
      textoDoBotao: 'Salvar botijão',
      aoConfirmar: async () => {
        const campos = {
          apelido: apelido.value,
          litragem: lerNumero(litragem),
          capacidade_doses: lerNumero(capacidade),
          tipo: tipo.valor(),
          dono: dono.valor(),
          cores: cores.map((c) => c.value),
        };
        if (atual) await aplicar(db, (dados) => editarBotijao(id, campos, dados));
        const idGravado = id ?? await adicionarBotijao(db, criarBotijao(campos, botijoes));
        avisarGravado('Botijão gravado.');
        location.replace(`#/mapa/${idGravado}`);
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
    criar('header', { className: 'topo ficha-topo' }, criar('h1', {}, atual ? 'Editar botijão' : 'Cadastrar botijão')),
    elemento,
    ...(atual ? [areaDeApagar({
      texto: 'Apagar botijão',
      pergunta: `Apagar ${atual.apelido} e seus canecões? Não dá para desfazer.`,
      aoApagar: async () => {
        await aplicar(db, (dados) => apagarCadastro('botijoes', id, dados));
        avisarGravado('Botijão apagado.');
        location.replace('#/mapa');
      },
    })] : []),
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
