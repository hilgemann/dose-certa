import { criarProdutor, criarTouro } from '../core/cadastro.js';
import { detalharProdutor, resumirProdutores } from '../core/consultas.js';
import { dataLocalIso } from '../core/datas.js';
import { ehDaRaque, espacoLivreDoCanecao, raquesLivres, registrarEntrada } from '../core/estoque.js';
import { listarTudo, obter } from '../db/banco.js';
import { lancar } from '../db/lancamentos.js';
import { barra, contar, criar, telaVazia } from './elementos.js';
import {
  bloco, campo, entradaDeTexto, escolha, escolhaDeCanecao, formulario, grupo, lista, mensagemDeErro,
  stepper,
} from './formulario.js';

const NOVO = 'novo';

/** @param produtorId pré-seleciona o produtor, quando aberta pela ficha */
export async function telaLancarEntrada(db, produtorId) {
  const dados = await listarTudo(db);
  // Aberta pela barra de abas é tela raiz, sem botão de voltar.
  const voltar = produtorId === undefined ? [] : [barra(`#/produtor/${produtorId}`, 'Ficha')];
  const topo = criar('header', { className: 'topo' }, criar('h1', {}, 'Lançar entrada'));

  if (dados.canecoes.length === 0) {
    return [
      ...voltar,
      topo,
      telaVazia({
        desenho: 'botijao',
        titulo: 'Falta o botijão',
        texto: 'Antes da primeira entrada, cadastre o botijão onde as doses ficam.',
        acao: { href: '#/botijao/novo', texto: 'Cadastrar botijão' },
      }),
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
  const produtorNovo = criar('div', {},
    campo('Nome do produtor novo', nomeDoProdutor),
    campo('Telefone', contato));

  // Touro: as opções dependem do produtor escolhido
  const areaDoTouro = criar('div', {});
  let touro;
  const nomeDoTouro = entradaDeTexto({ autocapitalize: 'words' });
  const touroNovo = campo('Nome ou código do touro novo', nomeDoTouro);

  const canecao = escolhaDeCanecao(dados, undefined, () => montarRaques());

  // Raque: as opções dependem do touro e do canecão
  const areaDaRaque = criar('div', { className: 'campos' });
  const grupoDaRaque = grupo('Em qual hack', areaDaRaque);
  let raque;
  const quantasRaques = stepper(() => atualizar(), {
    rotulo: 'Quantidade de hacks', passos: [-1, 1],
  });
  const grupoDeQuantas = grupo('Quantos hacks novos', quantasRaques.elemento);

  const quantidade = stepper(() => atualizar());
  const data = criar('input', { type: 'date', value: dataLocalIso(new Date()) });
  data.addEventListener('input', () => atualizar());
  const preview = criar('p', { className: 'preview', role: 'status' });

  const idDoTouro = () => (['', NOVO].includes(touro.value) ? undefined : Number(touro.value));
  const alocacoesDoTouro = () => dados.alocacoes.filter((a) => a.touro_id === idDoTouro());

  const { elemento, botao } = formulario(
    { textoDoBotao: 'Confirmar entrada', aoConfirmar: confirmar },
    grupo('Produtor e touro',
      bloco(campo('Produtor', produtor), produtorNovo, areaDoTouro, touroNovo)),
    grupo('Guardar em qual canecão', ...canecao.elementos),
    grupoDaRaque,
    grupo('Doses em cada hack', quantidade.elemento),
    grupoDeQuantas,
    preview,
    bloco(campo('Data', data)),
  );

  produtor.addEventListener('change', montarTouros);
  montarTouros();
  return [...voltar, topo, elemento];

  function montarTouros() {
    const ficha = detalharProdutor(Number(produtor.value), dados);
    const touros = ficha?.touros ?? [];
    touro = lista([
      ...touros.map((t) => ({ valor: t.id, texto: t.nome_codigo })),
      { valor: NOVO, texto: '+ Novo touro' },
    ]);
    touro.addEventListener('change', trocarTouro);
    areaDoTouro.replaceChildren(campo('Touro', touro));
    areaDoTouro.hidden = touros.length === 0;
    produtorNovo.hidden = produtor.value !== NOVO;
    trocarTouro();
  }

  function trocarTouro() {
    touroNovo.hidden = touro.value !== NOVO;
    // Sugere o canecão onde este touro já está.
    const atual = alocacoesDoTouro().find((a) => a.quantidade > 0);
    if (atual) canecao.marcar(atual.canecao_id);
    montarRaques();
  }

  function montarRaques() {
    const existentes = alocacoesDoTouro()
      .filter((a) => a.canecao_id === canecao.valor() && a.quantidade > 0)
      .sort((a, b) => a.raque - b.raque);
    raque = escolha('raque', [
      { valor: NOVO, conteudo: ['Hack novo'] },
      ...existentes.map((a) => ({
        valor: a.raque,
        conteudo: [`Hack ${a.raque}: já tem ${contar(a.quantidade, 'dose', 'doses')}`],
      })),
    ], NOVO, () => atualizar());
    areaDaRaque.replaceChildren(...raque.rotulos);
    grupoDaRaque.hidden = existentes.length === 0;
    atualizar();
  }

  /** Um lançamento por raque, todos com a mesma quantidade. */
  function montarLancamentos(touro_id) {
    const canecao_id = canecao.valor();
    const numeros = raque.valor() === NOVO
      ? raquesLivres(canecao_id, idDoTouro(), quantasRaques.valor(), dados.alocacoes)
      : [raque.valor()];
    return numeros.map((numero) => ({
      canecao_id, touro_id, raque: numero, quantidade: quantidade.valor(), data: data.value,
    }));
  }

  function atualizar() {
    const canecaoId = canecao.valor();
    preview.classList.remove('preview-erro');
    botao.disabled = true;
    grupoDeQuantas.hidden = raque.valor() !== NOVO;
    if (canecaoId === undefined) {
      preview.textContent = 'Escolha o canecão.';
      return;
    }
    const { numero, botijao_id } = dados.canecoes.find((c) => c.id === canecaoId);
    const botijao = dados.botijoes.find((b) => b.id === botijao_id);
    try {
      const lancamentos = montarLancamentos(idDoTouro() ?? NOVO);
      // As raques recebem a mesma quantidade: validar a primeira vale para todas.
      const { alocacao } = registrarEntrada(
        dados.alocacoes.find(ehDaRaque(lancamentos[0])),
        lancamentos[0],
      );
      const total = quantidade.valor() * lancamentos.length;
      const livre = Math.floor(
        espacoLivreDoCanecao({ id: canecaoId }, botijao, dados.alocacoes) - total,
      );
      preview.textContent =
        `${botijao.apelido} · Canecão ${numero}: ` +
        `${descreverRaques(lancamentos, alocacao.quantidade)} ` +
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

    const gravados = await lancar(
      db, registrarEntrada, montarLancamentos(idDoTouro()), novos,
    );
    const transacoes = gravados.map((g) => g.transacao);
    const gravado = await obter(db, 'touros', transacoes[0].touro_id);
    // Endereço próprio: tocar em "Entrada" na barra volta a abrir o formulário.
    history.replaceState(null, '', '#/entrada-gravada');
    elemento.closest('main').replaceChildren(...entradaGravada(gravado, transacoes));
    scrollTo(0, 0);
  }
}

function descreverRaques(lancamentos, saldo) {
  const doses = contar(saldo, 'dose', 'doses');
  if (lancamentos.length === 1) return `o hack ${lancamentos[0].raque} fica com ${doses}.`;
  const numeros = new Intl.ListFormat('pt-BR').format(lancamentos.map((l) => String(l.raque)));
  const total = contar(saldo * lancamentos.length, 'dose', 'doses');
  return `hacks ${numeros}, com ${doses} cada. Ao todo, ${total}.`;
}

/** Depois de uma compra, oferece o backup: é o evento mais custoso de perder. */
function entradaGravada(touro, transacoes) {
  const total = transacoes.reduce((soma, t) => soma + t.quantidade, 0);
  return [
    criar('header', { className: 'topo' }, criar('h1', {}, 'Entrada gravada')),
    telaVazia({
      desenho: 'certo',
      titulo: `${contar(total, 'dose', 'doses')} de ${touro.nome_codigo}, `
        + `em ${contar(transacoes.length, 'hack', 'hacks')}.`,
      texto: 'Faça um backup agora para não perder esta compra.',
    }),
    criar('div', { className: 'acoes' },
      criar('a', { className: 'botao principal', href: '#/backup' }, 'Fazer backup'),
      criar('a', { className: 'botao', href: `#/produtor/${touro.produtor_id}/entrada` },
        'Lançar outra entrada'),
      criar('a', { className: 'botao', href: `#/produtor/${touro.produtor_id}` }, 'Ver ficha')),
  ];
}
