import { criarProdutor, criarTouro } from '../core/cadastro.js';
import { detalharProdutor, resumirProdutores } from '../core/consultas.js';
import { dataLocalIso } from '../core/datas.js';
import {
  conferirDivisao, DOSES_POR_RAQUE, ehDaRaque, espacoLivreDoCanecao, raquesLivres,
  registrarEntrada, sugerirDivisao,
} from '../core/estoque.js';
import { descreverNumeros } from '../core/textos.js';
import { listarTudo, obter } from '../db/banco.js';
import { lancar } from '../db/lancamentos.js';
import { barra, contar, criar, formatar, telaVazia } from './elementos.js';
import {
  bloco, campo, entradaDeNumero, entradaDeTexto, escolha, escolhaDeCanecao, formulario, grupo, lerNumero, lista,
  mensagemDeErro, stepper,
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

  const quantidade = stepper(() => sugerir());

  // Divisão da compra em raques: a sugestão pode ser aceita como está ou editada.
  let divisao = [];
  let editando = false;
  const areaDaDivisao = criar('div', { className: 'divisao' });
  const grupoDaDivisao = grupo('Sugestão de divisão', areaDaDivisao);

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
    grupo('Total de doses', quantidade.elemento),
    grupoDaDivisao,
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
      .filter((a) => a.canecao_id === canecao.valor()
        && a.quantidade > 0 && a.quantidade < DOSES_POR_RAQUE)
      .sort((a, b) => a.raque - b.raque);
    raque = escolha('raque', [
      { valor: NOVO, conteudo: ['Só hacks novos'] },
      ...existentes.map((a) => ({
        valor: a.raque,
        conteudo: [`Completar o hack ${a.raque}, que tem ${contar(a.quantidade, 'dose', 'doses')}`],
      })),
    ], NOVO, () => sugerir());
    areaDaRaque.replaceChildren(...raque.rotulos);
    grupoDaRaque.hidden = existentes.length === 0;
    sugerir();
  }

  /** Refaz a sugestão. Mudar o total, o touro ou o canecão descarta o que foi editado. */
  function sugerir() {
    try {
      divisao = canecao.valor() === undefined ? [] : sugerirDivisao({
        canecao_id: canecao.valor(),
        touro_id: idDoTouro(),
        quantidade: quantidade.valor(),
        completar: raque.valor() === NOVO ? undefined : raque.valor(),
      }, dados.alocacoes);
    } catch {
      divisao = []; // atualizar() mostra o motivo
    }
    montarDivisao();
    atualizar();
  }

  function montarDivisao() {
    grupoDaDivisao.hidden = divisao.length === 0;
    const botaoDeTexto = (texto, aoTocar) => {
      const botaoNovo = criar('button', { type: 'button' }, texto);
      botaoNovo.addEventListener('click', aoTocar);
      return botaoNovo;
    };
    if (!editando) {
      areaDaDivisao.replaceChildren(
        ...resumirDivisao(divisao),
        botaoDeTexto('Editar divisão', () => { editando = true; montarDivisao(); }),
      );
      return;
    }
    areaDaDivisao.replaceChildren(
      ...divisao.map(linhaEditavel),
      botaoDeTexto('Adicionar hack', adicionarRaque),
      botaoDeTexto('Voltar à sugestão', () => { editando = false; sugerir(); }),
    );
  }

  function linhaEditavel(parte) {
    const nome = `hack ${parte.raque}`;
    const saldo = alocacoesDoTouro().find(
      (a) => a.canecao_id === canecao.valor() && a.raque === parte.raque,
    )?.quantidade;
    const doses = entradaDeNumero({ value: parte.quantidade, ariaLabel: `Doses no ${nome}` });
    doses.addEventListener('focus', () => doses.select());
    doses.addEventListener('input', () => {
      parte.quantidade = lerNumero(doses) ?? 0;
      atualizar();
    });
    const botaoDePasso = (texto, rotulo, passo) => {
      const passar = criar('button', { type: 'button', ariaLabel: `${rotulo} ${nome}` }, texto);
      passar.addEventListener('click', () => {
        parte.quantidade = Math.max(0, (parte.quantidade || 0) + passo);
        doses.value = parte.quantidade;
        atualizar();
      });
      return passar;
    };
    return criar('div', { className: 'divisao-linha' },
      criar('span', { className: 'linha-texto' },
        `Hack ${parte.raque}`,
        ...(saldo ? [criar('span', { className: 'detalhe' }, `já tem ${saldo}`)] : [])),
      botaoDePasso('−', 'Tirar uma dose do', -1),
      doses,
      botaoDePasso('+', 'Pôr uma dose no', 1));
  }

  /** O hack novo já vem com as doses que faltam distribuir. */
  function adicionarRaque() {
    const usadas = divisao.map((p) => p.raque);
    try {
      const proxima = raquesLivres(
        canecao.valor(), idDoTouro(), usadas.length + 1, dados.alocacoes,
      ).find((numero) => !usadas.includes(numero));
      const faltam = quantidade.valor() - divisao.reduce((soma, p) => soma + p.quantidade, 0);
      divisao.push({
        raque: proxima,
        quantidade: Math.min(DOSES_POR_RAQUE, Math.max(0, faltam || 0)),
      });
      montarDivisao();
      atualizar();
    } catch (erro) {
      mostrarErro(erro);
    }
  }

  function mostrarErro(erro) {
    preview.textContent = mensagemDeErro(erro);
    preview.classList.add('preview-erro');
    botao.disabled = true;
  }

  /** Um lançamento por raque da divisão. As zeradas na edição ficam de fora. */
  function montarLancamentos(touro_id) {
    return divisao.filter((parte) => parte.quantidade !== 0).map((parte) => ({
      canecao_id: canecao.valor(), touro_id, ...parte, data: data.value,
    }));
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
    try {
      const total = quantidade.valor();
      // Recusa o total inválido, que não chega a ter divisão.
      sugerirDivisao({ canecao_id: canecaoId, quantidade: total }, dados.alocacoes);
      const lancamentos = montarLancamentos(idDoTouro() ?? NOVO);
      for (const lancamento of lancamentos) {
        registrarEntrada(dados.alocacoes.find(ehDaRaque(lancamento)), lancamento);
      }
      conferirDivisao(total, lancamentos);
      const livre = Math.floor(
        espacoLivreDoCanecao({ id: canecaoId }, botijao, dados.alocacoes) - total,
      );
      preview.textContent =
        `${botijao.apelido} · Canecão ${numero}: ` +
        `${contar(total, 'dose', 'doses')} em ${contar(lancamentos.length, 'hack', 'hacks')}. ` +
        (livre >= 0
          ? `Espaço livre estimado depois: ${contar(livre, 'dose', 'doses')}.`
          : 'Atenção: pela estimativa, passa da capacidade deste canecão.');
      botao.disabled = false;
    } catch (erro) {
      mostrarErro(erro);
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

/** Uma linha por quantidade: "Hacks 1 a 6 … 20 doses cada", "Hack 7 … 5 doses". */
function resumirDivisao(divisao) {
  const porQuantidade = new Map();
  for (const { raque, quantidade } of divisao) {
    porQuantidade.set(quantidade, [...(porQuantidade.get(quantidade) ?? []), raque]);
  }
  return [...porQuantidade].map(([quantidade, raques]) =>
    criar('div', { className: 'divisao-linha' },
      criar('span', { className: 'linha-texto' },
        `${raques.length === 1 ? 'Hack' : 'Hacks'} ${descreverNumeros(raques.sort((a, b) => a - b))}`),
      criar('strong', {}, formatar(quantidade)),
      raques.length === 1 ? (quantidade === 1 ? 'dose' : 'doses') : 'cada'));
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
    criar('div', { className: 'divisao' }, ...resumirDivisao(transacoes)),
    criar('div', { className: 'acoes' },
      criar('a', { className: 'botao principal', href: '#/backup' }, 'Fazer backup'),
      criar('a', { className: 'botao', href: `#/produtor/${touro.produtor_id}/entrada` },
        'Lançar outra entrada'),
      criar('a', { className: 'botao', href: `#/produtor/${touro.produtor_id}` }, 'Ver ficha')),
  ];
}
