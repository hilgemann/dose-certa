import { criarProdutor, criarTouro } from '../core/cadastro.js';
import { detalharProdutor, resumirProdutores } from '../core/consultas.js';
import { dataLocalIso } from '../core/datas.js';
import { espacoLivreDoCanecao, registrarEntrada } from '../core/estoque.js';
import { listarTudo, obter } from '../db/banco.js';
import { lancar } from '../db/lancamentos.js';
import { contar, criar, marcaDeCor } from './elementos.js';
import {
  campo, entradaDeTexto, escolha, formulario, grupo, lista, mensagemDeErro, stepper,
} from './formulario.js';

const NOVO = 'novo';

/** @param produtorId pré-seleciona o produtor, quando aberta pela ficha */
export async function telaLancarEntrada(db, produtorId) {
  const dados = await listarTudo(db);
  const voltar = produtorId === undefined
    ? criar('a', { className: 'voltar', href: '#/' }, '‹ Produtores')
    : criar('a', { className: 'voltar', href: `#/produtor/${produtorId}` }, '‹ Ficha');
  const topo = criar('header', { className: 'topo ficha-topo' }, criar('h1', {}, 'Lançar entrada'));

  if (dados.canecoes.length === 0) {
    return [
      voltar,
      topo,
      criar('p', { className: 'aviso' }, 'Antes da primeira entrada, cadastre o botijão.'),
      criar('a', { className: 'botao principal', href: '#/botijao/novo' }, 'Cadastrar botijão'),
    ];
  }

  // Produtor
  const produtor = lista([
    { valor: '', texto: 'Escolha o produtor' },
    ...resumirProdutores(dados).map((p) => ({ valor: p.id, texto: p.nome })),
    { valor: NOVO, texto: '+ Novo produtor' },
  ], produtorId ?? (dados.produtores.length === 0 ? NOVO : ''));
  const nomeDoProdutor = entradaDeTexto({ autocapitalize: 'words' });
  const contato = entradaDeTexto({ type: 'tel', placeholder: 'Opcional' });
  const produtorNovo = criar('div', { className: 'campos' },
    campo('Nome do produtor novo', nomeDoProdutor),
    campo('Telefone', contato));

  // Touro: as opções dependem do produtor escolhido
  const areaDoTouro = criar('div', {});
  let touro;
  const nomeDoTouro = entradaDeTexto({ autocapitalize: 'words' });
  const touroNovo = campo('Nome ou código do touro novo', nomeDoTouro);

  const canecao = escolha(
    'canecao',
    dados.canecoes.map((c) => ({ valor: c.id, conteudo: [marcaDeCor(c.cor), String(c.numero)] })),
    undefined,
    () => atualizar(),
  );
  const quantidade = stepper(() => atualizar());
  const data = criar('input', { type: 'date', value: dataLocalIso(new Date()) });
  data.addEventListener('input', () => atualizar());
  const preview = criar('p', { className: 'preview', role: 'status' });

  const idDoTouro = () => (['', NOVO].includes(touro.value) ? undefined : Number(touro.value));
  const alocacoesDoTouro = () => dados.alocacoes.filter((a) => a.touro_id === idDoTouro());

  const { elemento, botao } = formulario(
    { textoDoBotao: 'Confirmar entrada', aoConfirmar: confirmar },
    grupo('Produtor', produtor, produtorNovo),
    grupo('Touro', areaDoTouro, touroNovo),
    grupo('Guardar em qual canecão', ...dados.botijoes.map((botijao) =>
      criar('div', { className: 'botijao-opcoes' },
        criar('p', { className: 'contato' }, botijao.apelido),
        criar('div', { className: 'grade-canecoes' },
          ...dados.canecoes
            .map((c, i) => ({ c, rotulo: canecao.rotulos[i] }))
            .filter(({ c }) => c.botijao_id === botijao.id)
            .sort((a, b) => a.c.numero - b.c.numero)
            .map(({ c, rotulo }) => {
              rotulo.ariaLabel = `${botijao.apelido}, canecão ${c.numero}, ${c.cor}`;
              return rotulo;
            }))))),
    grupo('Doses compradas', quantidade.elemento),
    preview,
    campo('Data', data),
  );

  produtor.addEventListener('change', montarTouros);
  montarTouros();
  return [voltar, topo, elemento];

  function montarTouros() {
    const ficha = detalharProdutor(Number(produtor.value), dados);
    const touros = ficha?.touros ?? [];
    touro = lista([
      ...touros.map((t) => ({ valor: t.id, texto: t.nome_codigo })),
      { valor: NOVO, texto: '+ Novo touro' },
    ]);
    touro.ariaLabel = 'Touro';
    touro.addEventListener('change', trocarTouro);
    areaDoTouro.replaceChildren(touro);
    areaDoTouro.hidden = touros.length === 0;
    produtorNovo.hidden = produtor.value !== NOVO;
    trocarTouro();
  }

  function trocarTouro() {
    touroNovo.hidden = touro.value !== NOVO;
    // Sugere o canecão onde este touro já está.
    const atual = alocacoesDoTouro().find((a) => a.quantidade > 0);
    if (atual) canecao.marcar(atual.canecao_id);
    atualizar();
  }

  function atualizar() {
    const canecaoId = canecao.valor();
    preview.classList.remove('preview-erro');
    botao.disabled = true;
    if (canecaoId === undefined) {
      preview.textContent = 'Escolha o canecão.';
      return;
    }
    const { numero, botijao_id } = dados.canecoes.find((c) => c.id === canecaoId);
    const botijao = dados.botijoes.find((b) => b.id === botijao_id);
    const touro_id = idDoTouro() ?? NOVO;
    try {
      const { alocacao } = registrarEntrada(
        alocacoesDoTouro().find((a) => a.canecao_id === canecaoId),
        { canecao_id: canecaoId, touro_id, quantidade: quantidade.valor(), data: data.value },
      );
      const livre = Math.floor(
        espacoLivreDoCanecao({ id: canecaoId }, botijao, dados.alocacoes) - quantidade.valor(),
      );
      preview.textContent =
        `${botijao.apelido} · Canecão ${numero}: este touro fica com ` +
        `${contar(alocacao.quantidade, 'dose', 'doses')}. ` +
        (livre >= 0
          ? `Espaço livre estimado depois: ${contar(livre, 'dose', 'doses')}.`
          : 'Atenção: pela estimativa, passa da capacidade deste canecão.');
      botao.disabled = false;
    } catch (erro) {
      preview.textContent = mensagemDeErro(erro);
      preview.classList.add('preview-erro');
    }
  }

  async function confirmar() {
    const produtorEhNovo = produtor.value === NOVO;
    // Sem produtor escolhido, a regra do cadastro de produtor dá a mensagem certa.
    const novos = {};
    if (produtorEhNovo || produtor.value === '') {
      novos.produtor = criarProdutor(
        { nome: produtorEhNovo ? nomeDoProdutor.value : '', contato: contato.value },
        dados.produtores,
      );
    }
    if (touro.value === NOVO) {
      const produtor_id = produtorEhNovo ? undefined : Number(produtor.value);
      novos.touro = criarTouro({ produtor_id, nome_codigo: nomeDoTouro.value }, dados.touros);
    }

    const { transacao } = await lancar(db, registrarEntrada, {
      canecao_id: canecao.valor(),
      touro_id: idDoTouro(),
      quantidade: quantidade.valor(),
      data: data.value,
    }, novos);
    const gravado = await obter(db, 'touros', transacao.touro_id);
    elemento.closest('main').replaceChildren(...entradaGravada(gravado, transacao));
    scrollTo(0, 0);
  }
}

/** Depois de uma compra, oferece o backup: é o evento mais custoso de perder. */
function entradaGravada(touro, { quantidade }) {
  return [
    criar('header', { className: 'topo' }, criar('h1', {}, 'Entrada gravada')),
    criar('p', { className: 'aviso', role: 'status' },
      `${contar(quantidade, 'dose', 'doses')} de ${touro.nome_codigo}. ` +
      'Faça um backup agora para não perder esta compra.'),
    criar('div', { className: 'acoes' },
      criar('a', { className: 'botao principal', href: '#/backup' }, 'Fazer backup'),
      criar('a', { className: 'botao', href: `#/produtor/${touro.produtor_id}` }, 'Ver ficha')),
  ];
}
