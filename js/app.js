// Inicialização e roteamento entre telas, pelo trecho da URL depois do "#".

import { abrirBanco } from './db/banco.js';
import { semear } from './db/seed.js';
import { telaBuscarProdutor } from './screens/buscar-produtor.js';
import { telaFichaProdutor } from './screens/ficha-produtor.js';
import { criar } from './screens/elementos.js';

const ROTAS = [
  [/^#\/produtor\/(\d+)$/, (db, id) => telaFichaProdutor(db, Number(id))],
  [/^/, (db) => telaBuscarProdutor(db)], // qualquer outra: tela inicial
];

const raiz = document.querySelector('#tela');
let ultimaNavegacao = 0;

async function mostrarTela(db) {
  const navegacao = ++ultimaNavegacao;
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
  scrollTo(0, 0);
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
  await mostrarTela(db);
} catch (erro) {
  raiz.replaceChildren(...telaDeErro(erro));
}
