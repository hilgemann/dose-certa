// Inicialização e roteamento entre telas, pelo trecho da URL depois do "#".

import { dataLocalIso } from './core/datas.js';
import { abrirBanco } from './db/banco.js';
import { emDesenvolvimento, semear } from './db/seed.js';
import { telaBuscarProdutor } from './screens/buscar-produtor.js';
import { telaFichaProdutor } from './screens/ficha-produtor.js';
import { telaLancarUso } from './screens/lancar-uso.js';
import { telaLancarEntrada } from './screens/lancar-entrada.js';
import { telaCadastrarBotijao } from './screens/cadastrar-botijao.js';
import { telaMapaBotijoes } from './screens/mapa-botijoes.js';
import { telaBackup } from './screens/backup.js';
import { telaHistorico } from './screens/historico.js';
import { telaCorrigirLancamento } from './screens/corrigir-lancamento.js';
import { telaEditarProdutor } from './screens/editar-produtor.js';
import { telaEditarTouro } from './screens/editar-touro.js';
import { acompanharAtualizacoes, avisarInstalacao } from './screens/avisos.js';
import { criar } from './screens/elementos.js';

const ROTAS = [
  [/^#\/produtor\/(\d+)$/, (db, id) => telaFichaProdutor(db, Number(id))],
  [/^#\/produtor\/(\d+)\/uso$/, (db, id) => telaLancarUso(db, Number(id))],
  [/^#\/produtor\/(\d+)\/entrada$/, (db, id) => telaLancarEntrada(db, Number(id))],
  [/^#\/entrada$/, (db) => telaLancarEntrada(db)],
  [/^#\/mapa$/, (db) => telaMapaBotijoes(db)],
  [/^#\/mapa\/(\d+)$/, (db, id) => telaMapaBotijoes(db, Number(id))],
  [/^#\/botijao\/novo$/, (db) => telaCadastrarBotijao(db)],
  [/^#\/produtor\/(\d+)\/editar$/, (db, id) => telaEditarProdutor(db, Number(id))],
  [/^#\/touro\/(\d+)\/editar$/, (db, id) => telaEditarTouro(db, Number(id))],
  [/^#\/botijao\/(\d+)\/editar$/, (db, id) => telaCadastrarBotijao(db, Number(id))],
  [/^#\/lancamento\/(\d+)$/, (db, id) => telaCorrigirLancamento(db, Number(id))],
  [/^#\/historico\/?$/, (db) => telaHistorico(db)],
  [/^#\/historico\/(\d{4}-\d{2}-\d{2})$/, (db, dia) => telaHistorico(db, dia)],
  [/^#\/backup$/, (db) => telaBackup(db)],
  [/^/, (db) => telaBuscarProdutor(db)], // qualquer outra: tela inicial
];

const raiz = document.querySelector('#tela');
let ultimaNavegacao = 0;
let diaMostrado;
let vigiaDoTitulo;
/** Sentido do último toque num link: 'avancar', 'voltar' ou undefined (abas e gravações). */
let direcao;
/** Rolagem de cada tela, para voltar ao mesmo ponto da lista. */
const posicoes = new Map();

async function mostrarTela(db) {
  const navegacao = ++ultimaNavegacao;
  diaMostrado = dataLocalIso(new Date());
  let tela;
  try {
    const [padrao, montar] = ROTAS.find(([rota]) => rota.test(location.hash));
    tela = await montar(db, ...location.hash.match(padrao).slice(1));
  } catch (erro) {
    tela = telaDeErro(erro);
  }
  // Se o usuário já foi para outra tela enquanto esta carregava, descarta esta.
  if (navegacao !== ultimaNavegacao) return;
  raiz.replaceChildren(...tela);
  marcarNavegacao();
  prepararBarra();
  scrollTo(0, direcao === 'voltar' ? posicoes.get(location.hash) ?? 0 : 0);
  animarEntrada();
}

document.addEventListener('click', ({ target }) => {
  const link = target.closest('a[href^="#"]');
  if (!link) return;
  posicoes.set(location.hash, scrollY);
  if (link.closest('.navegacao')) direcao = undefined;
  else direcao = link.matches('.voltar') ? 'voltar' : 'avancar';
});

/** Desliza a tela nova, como no iOS. Não atrasa o toque: a tela já está ativa. */
function animarEntrada() {
  const sentido = { avancar: 1, voltar: -1 }[direcao];
  direcao = undefined;
  if (!sentido || matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  // O topo verde fica parado: só o conteúdo desliza.
  for (const parte of raiz.querySelectorAll(':scope > :not(.barra, .topo, .busca-fixa)')) {
    parte.animate(
      [{ transform: `translateX(${sentido * 48}px)`, opacity: 0 }, { transform: 'none', opacity: 1 }],
      { duration: 260, easing: 'cubic-bezier(0.2, 0.8, 0.2, 1)' },
    );
  }
}

/** Mostra o título pequeno na barra quando o grande rola para fora da tela. */
function prepararBarra() {
  vigiaDoTitulo?.disconnect();
  const barra = raiz.querySelector('.barra');
  const titulo = raiz.querySelector('h1');
  if (!barra || !titulo) return;
  barra.querySelector('.barra-titulo').textContent = titulo.textContent;
  vigiaDoTitulo = new IntersectionObserver(
    ([{ isIntersecting }]) => barra.classList.toggle('rolou', !isIntersecting),
    { rootMargin: `-${Math.round(barra.getBoundingClientRect().bottom)}px 0px 0px` },
  );
  vigiaDoTitulo.observe(titulo);
}

/** Telas internas mantêm acesa a aba de onde saem, como no iOS. */
const ABA_DA_TELA = {
  produtor: '', touro: '', botijao: 'mapa', lancamento: 'historico', 'entrada-gravada': 'entrada',
};

function marcarNavegacao() {
  const [, tela = ''] = location.hash.split('/');
  const atual = ABA_DA_TELA[tela] ?? tela;
  for (const link of document.querySelectorAll('.navegacao a')) {
    const [, destino] = link.hash.split('/');
    link.ariaCurrent = destino === atual ? 'page' : null;
  }
}

function telaDeErro(erro) {
  console.error(erro);
  return [
    criar('p', { className: 'aviso', role: 'alert' },
      'Não foi possível ler os dados. Feche o app por completo e abra de novo.'),
  ];
}

try {
  const db = await abrirBanco();
  await semear(db); // só age em localhost e com o banco vazio
  addEventListener('hashchange', () => mostrarTela(db));
  // O iPhone mantém o app aberto por dias: ao voltar em outro dia, remonta a tela
  // para a data padrão dos lançamentos e o aviso de backup não ficarem velhos.
  document.addEventListener('visibilitychange', () => {
    const virouODia = diaMostrado !== dataLocalIso(new Date());
    if (document.visibilityState === 'visible' && virouODia) mostrarTela(db);
  });
  await mostrarTela(db);
} catch (erro) {
  raiz.replaceChildren(...telaDeErro(erro));
}

// Em desenvolvimento o cache do service worker esconderia as mudanças do código.
if (!emDesenvolvimento()) {
  avisarInstalacao();
  acompanharAtualizacoes().catch(console.error);
  // Pede ao iOS para não apagar os dados por falta de espaço ou de uso.
  navigator.storage?.persist?.().catch(console.error);
}
