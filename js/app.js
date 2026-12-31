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
  scrollTo(0, 0);
}

function marcarNavegacao() {
  const [, atual = ''] = location.hash.split('/');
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
