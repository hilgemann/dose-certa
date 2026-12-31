import { apagarCadastro, editarTouro } from '../core/correcao.js';
import { obter } from '../db/banco.js';
import { aplicar } from '../db/alteracoes.js';
import { avisarGravado } from './avisos.js';
import { criar } from './elementos.js';
import { areaDeApagar, campo, entradaDeTexto, formulario } from './formulario.js';

export async function telaEditarTouro(db, id) {
  const touro = await obter(db, 'touros', id);
  if (!touro) {
    return [
      criar('a', { className: 'voltar', href: '#/' }, '‹ Produtores'),
      criar('p', { className: 'aviso' }, 'Touro não encontrado.'),
    ];
  }
  const ficha = `#/produtor/${touro.produtor_id}`;

  const nome = entradaDeTexto({ value: touro.nome_codigo, autocapitalize: 'words' });
  const { elemento } = formulario(
    {
      textoDoBotao: 'Salvar touro',
      aoConfirmar: async () => {
        const campos = { nome_codigo: nome.value };
        await aplicar(db, (dados) => editarTouro(id, campos, dados));
        avisarGravado('Touro gravado.');
        location.replace(ficha);
      },
    },
    campo('Nome ou código', nome),
  );

  return [
    criar('a', { className: 'voltar', href: ficha }, '‹ Ficha'),
    criar('header', { className: 'topo ficha-topo' }, criar('h1', {}, 'Editar touro')),
    elemento,
    areaDeApagar({
      texto: 'Apagar touro',
      pergunta: `Apagar ${touro.nome_codigo}? Não dá para desfazer.`,
      aoApagar: async () => {
        await aplicar(db, (dados) => apagarCadastro('touros', id, dados));
        avisarGravado('Touro apagado.');
        location.replace(ficha);
      },
    }),
  ];
}
