import { detalharProdutor } from '../core/consultas.js';
import { apagarCadastro, editarProdutor } from '../core/correcao.js';
import { listarTudo } from '../db/banco.js';
import { aplicar } from '../db/alteracoes.js';
import { avisarGravado } from './avisos.js';
import { criar } from './elementos.js';
import { areaDeApagar, campo, entradaDeTexto, formulario, grupo } from './formulario.js';

export async function telaEditarProdutor(db, id) {
  const ficha = detalharProdutor(id, await listarTudo(db));
  if (!ficha) {
    return [
      criar('a', { className: 'voltar', href: '#/' }, '‹ Produtores'),
      criar('p', { className: 'aviso' }, 'Produtor não encontrado.'),
    ];
  }

  const nome = entradaDeTexto({ value: ficha.nome, autocapitalize: 'words' });
  const contato = entradaDeTexto({ type: 'tel', value: ficha.contato ?? '', placeholder: 'Opcional' });
  const { elemento } = formulario(
    {
      textoDoBotao: 'Salvar produtor',
      aoConfirmar: async () => {
        const campos = { nome: nome.value, contato: contato.value };
        await aplicar(db, (dados) => editarProdutor(id, campos, dados));
        avisarGravado('Produtor gravado.');
        location.replace(`#/produtor/${id}`);
      },
    },
    campo('Nome', nome),
    campo('Telefone', contato),
  );

  return [
    criar('a', { className: 'voltar', href: `#/produtor/${id}` }, '‹ Ficha'),
    criar('header', { className: 'topo ficha-topo' }, criar('h1', {}, 'Editar produtor')),
    elemento,
    ...(ficha.touros.length > 0
      ? [criar('section', { className: 'secao' },
        grupo('Editar touros', ...ficha.touros.map((touro) =>
          criar('a', { className: 'botao', href: `#/touro/${touro.id}/editar` }, touro.nome_codigo))))]
      : []),
    areaDeApagar({
      texto: 'Apagar produtor',
      pergunta: `Apagar ${ficha.nome} e os touros cadastrados nele? Não dá para desfazer.`,
      aoApagar: async () => {
        await aplicar(db, (dados) => apagarCadastro('produtores', id, dados));
        avisarGravado('Produtor apagado.');
        location.replace('#/');
      },
    }),
  ];
}
