import { detalharProdutor } from '../core/consultas.js';
import { dataLocalIso } from '../core/datas.js';
import { ehDaRaque, registrarPerda, registrarSaida } from '../core/estoque.js';
import { listarTudo } from '../db/banco.js';
import { lancar } from '../db/lancamentos.js';
import { avisarGravado } from './avisos.js';
import { contar, criar, formatar, marcaDeCor } from './elementos.js';
import {
  campo, entradaDeNumero, escolha, formulario, grupo, lerNumero, mensagemDeErro, stepper,
} from './formulario.js';

export async function telaLancarUso(db, produtorId) {
  const dados = await listarTudo(db);
  const ficha = detalharProdutor(produtorId, dados);
  const voltar = criar('a', { className: 'voltar', href: `#/produtor/${produtorId}` }, '‹ Ficha');
  const origens = (ficha?.touros ?? []).flatMap((touro) =>
    touro.locais.map((local) => ({ touro, local })));
  if (origens.length === 0) {
    return [voltar, criar('p', { className: 'aviso' }, 'Este produtor não tem doses em estoque.')];
  }

  const tipo = escolha('tipo', [
    { valor: registrarSaida, conteudo: ['Uso'] },
    { valor: registrarPerda, conteudo: ['Perda'] },
  ], registrarSaida, () => atualizar());
  const ehPerda = () => tipo.valor() === registrarPerda;
  const preview = criar('p', { className: 'preview', role: 'status' });
  const quantidade = stepper(() => atualizar());
  const data = criar('input', { type: 'date', value: dataLocalIso(new Date()) });
  data.addEventListener('input', () => atualizar());
  const vacas = entradaDeNumero({ placeholder: 'Opcional' });
  const campoDeVacas = campo('Vacas inseminadas', vacas);
  const origem = escolha(
    'origem',
    origens.map((o) => ({ valor: o, conteudo: conteudoDaOrigem(o) })),
    origens[0],
    () => atualizar(),
  );

  const lancamento = () => {
    const { touro, local } = origem.valor();
    return {
      canecao_id: local.canecao_id,
      touro_id: touro.id,
      raque: local.raque,
      quantidade: quantidade.valor(),
      data: data.value,
      vacas: lerNumero(vacas),
    };
  };

  const { elemento, botao } = formulario(
    {
      textoDoBotao: 'Confirmar uso',
      aoConfirmar: async () => {
        const [{ transacao }] = await lancar(db, tipo.valor(), lancamento());
        const { nome_codigo } = dados.touros.find((t) => t.id === transacao.touro_id);
        avisarGravado(
          `${ehPerda() ? 'Perda gravada' : 'Uso gravado'}: ${contar(transacao.quantidade, 'dose', 'doses')} de ${nome_codigo}.`,
        );
        location.replace(`#/produtor/${produtorId}`);
      },
    },
    grupo('O que aconteceu', criar('div', { className: 'duas-colunas' }, ...tipo.rotulos)),
    grupo('De qual raque', ...origem.rotulos),
    grupo('Doses', quantidade.elemento),
    preview,
    campo('Data', data),
    campoDeVacas,
  );

  function atualizar() {
    campoDeVacas.hidden = ehPerda();
    botao.textContent = ehPerda() ? 'Confirmar perda' : 'Confirmar uso';
    const { touro } = origem.valor();
    const pedido = { ...lancamento(), vacas: undefined };
    const atual = dados.alocacoes.find(ehDaRaque(pedido));
    try {
      const { alocacao } = registrarSaida(atual, pedido);
      preview.textContent =
        `${touro.nome_codigo}: ficam ${contar(alocacao.quantidade, 'dose', 'doses')} nesta raque.`;
      preview.classList.remove('preview-erro');
      botao.disabled = false;
    } catch (erro) {
      preview.textContent = mensagemDeErro(erro);
      preview.classList.add('preview-erro');
      botao.disabled = true;
    }
  }
  atualizar();

  return [
    voltar,
    criar('header', { className: 'topo ficha-topo' },
      criar('h1', {}, 'Lançar uso ou perda'),
      criar('p', { className: 'contato' }, ficha.nome)),
    elemento,
  ];
}

function conteudoDaOrigem({ touro, local }) {
  return [
    marcaDeCor(local.cor),
    criar('span', { className: 'linha-texto' },
      criar('span', { className: 'nome' }, touro.nome_codigo),
      criar('span', { className: 'detalhe' }, `${local.botijao} · Canecão\u00a0${local.numero} · Raque\u00a0${local.raque}`)),
    criar('strong', {}, formatar(local.quantidade)),
  ];
}
