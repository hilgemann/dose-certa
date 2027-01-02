import { mapearBotijoes } from '../core/mapa.js';
import { listarTudo } from '../db/banco.js';
import { contar, criar, formatar, marcaDeCor, telaVazia } from './elementos.js';

/** Sem botijaoId, mostra o primeiro botijão. */
export async function telaMapaBotijoes(db, botijaoId) {
  const botijoes = mapearBotijoes(await listarTudo(db));
  const botijao = botijaoId === undefined
    ? botijoes[0]
    : botijoes.find((b) => b.id === botijaoId);

  return [
    criar('header', { className: 'topo' },
      criar('h1', {}, 'Botijões'),
      ...(botijoes.length === 1 ? [criar('p', { className: 'contato' }, botijoes[0].apelido)] : [])),
    ...(botijoes.length > 1 || (botijoes.length > 0 && !botijao) ? [seletorDeBotijao(botijoes, botijao)] : []),
    ...(botijao ? mapaDoBotijao(botijao) : [avisoSemBotijao(botijoes)]),
    ...(botijoes.length > 0 ? [criar('div', { className: 'bloco mapa-acoes' },
      ...(botijao
        ? [criar('a', { className: 'mapa-cadastrar', href: `#/botijao/${botijao.id}/editar` }, `Editar ${botijao.apelido}`)]
        : []),
      criar('a', { className: 'mapa-cadastrar', href: '#/botijao/novo' }, 'Cadastrar botijão'))] : []),
  ];
}

function avisoSemBotijao(botijoes) {
  if (botijoes.length > 0) return criar('p', { className: 'aviso' }, 'Botijão não encontrado.');
  return telaVazia({
    desenho: 'botijao',
    titulo: 'Nenhum botijão cadastrado.',
    texto: 'Aqui aparecem os canecões, com as doses de cada um.',
    acao: { href: '#/botijao/novo', texto: 'Cadastrar botijão' },
  });
}

function seletorDeBotijao(botijoes, atual) {
  return criar('nav', { className: 'mapa-seletor', ariaLabel: 'Escolher botijão' },
    ...botijoes.map((botijao) => {
      const link = criar('a', { href: `#/mapa/${botijao.id}` }, botijao.apelido);
      if (botijao === atual) link.setAttribute('aria-current', 'page');
      return link;
    }));
}

function mapaDoBotijao({ canecoes }) {
  const detalhe = criar('section', { className: 'cartao mapa-detalhe', ariaLive: 'polite' },
    criar('p', {}, 'Toque num canecão para ver o que há nele.'));

  const botoes = canecoes.map((canecao) => {
    const botao = botaoDoCanecao(canecao);
    botao.addEventListener('click', () => {
      for (const outro of botoes) outro.ariaPressed = String(outro === botao);
      detalhe.replaceChildren(...conteudoDoCanecao(canecao));
      detalhe.scrollIntoView({ block: 'nearest' });
    });
    return botao;
  });

  return [
    criar('div', { className: 'mapa-grade' }, ...botoes),
    criar('p', { className: 'mapa-nota' },
      'O espaço livre é estimado: capacidade do botijão ÷ 6, menos as doses guardadas.'),
    detalhe,
  ];
}

function botaoDoCanecao({ numero, cor, doses, espaco_livre, passou_da_estimativa }) {
  const livre = passou_da_estimativa
    ? 'acima do estimado'
    : `~${contar(espaco_livre, 'livre', 'livres')}`;
  const tampa = criar('span', { className: 'cor mapa-tampa' },
    criar('span', { className: 'mapa-numero' }, String(numero)));
  tampa.dataset.cor = cor;
  const ocupado = criar('span', {});
  ocupado.style.width = `${passou_da_estimativa ? 100 : (100 * doses) / (doses + espaco_livre || 1)}%`;

  return criar('button', {
    type: 'button',
    className: 'mapa-canecao',
    ariaPressed: 'false',
    ariaLabel: `Canecão ${numero}, ${cor}: ${contar(doses, 'dose', 'doses')}, `
      + (passou_da_estimativa ? livre : `espaço livre estimado: ${formatar(espaco_livre)}`),
  },
  tampa,
  criar('strong', {}, formatar(doses)),
  criar('span', {}, doses === 1 ? 'dose' : 'doses'),
  criar('span', { className: 'mapa-ocupacao' }, ocupado),
  criar('span', { className: 'mapa-livre' }, livre));
}

function conteudoDoCanecao({ numero, cor, doses, espaco_livre, passou_da_estimativa, conteudo }) {
  return [
    criar('h2', { className: 'nome mapa-titulo' }, marcaDeCor(cor), `Canecão ${numero}`),
    conteudo.length > 0
      ? criar('ul', { className: 'locais' }, ...conteudo.map(linhaDoConteudo))
      : criar('p', { className: 'mapa-espaco' }, 'Canecão vazio.'),
    criar('p', { className: 'mapa-espaco' }, passou_da_estimativa
      ? `Tem ${contar(doses, 'dose', 'doses')}: passou da capacidade estimada deste canecão.`
      : `Espaço livre estimado: ${contar(espaco_livre, 'dose', 'doses')}.`),
  ];
}

function linhaDoConteudo({ touro, produtor, raque, quantidade }) {
  return criar('li', {},
    criar('span', { className: 'linha-texto' },
      criar('span', { className: 'nome' }, touro),
      criar('span', { className: 'detalhe' }, `Hack ${raque} · ${produtor}`)),
    criar('strong', {}, contar(quantidade, 'dose', 'doses')));
}
