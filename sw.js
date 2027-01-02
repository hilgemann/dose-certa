// Service worker: deixa o app inteiro no aparelho, para abrir sem internet.

// SUBIR a cada publicação que mude qualquer arquivo do app (PROJETO.md, seção 10).
const CACHE_VERSION = 'v5';

// O domínio github.io é dividido com outros projetos: só mexer nos caches com este prefixo.
const PREFIXO = 'dose-certa-';
const CACHE = PREFIXO + CACHE_VERSION;

// tests/sw.test.js confere se esta lista tem todos os arquivos do app.
const ARQUIVOS = [
  './index.html',
  './manifest.webmanifest',
  './css/app.css',
  './icons/icone-180.png',
  './icons/icone-512.png',
  './js/app.js',
  './js/backup/compartilhar.js',
  './js/backup/exportar-backup.js',
  './js/backup/exportar-csv.js',
  './js/backup/importar-backup.js',
  './js/backup/lembrete.js',
  './js/core/busca.js',
  './js/core/cadastro.js',
  './js/core/consultas.js',
  './js/core/correcao.js',
  './js/core/datas.js',
  './js/core/estoque.js',
  './js/core/historico.js',
  './js/core/mapa.js',
  './js/core/migracao.js',
  './js/core/textos.js',
  './js/db/alteracoes.js',
  './js/db/banco.js',
  './js/db/cadastros.js',
  './js/db/lancamentos.js',
  './js/db/restaurar.js',
  './js/db/seed.js',
  './js/screens/avisos.js',
  './js/screens/backup.js',
  './js/screens/buscar-produtor.js',
  './js/screens/cadastrar-botijao.js',
  './js/screens/corrigir-lancamento.js',
  './js/screens/editar-produtor.js',
  './js/screens/editar-touro.js',
  './js/screens/elementos.js',
  './js/screens/ficha-produtor.js',
  './js/screens/formulario.js',
  './js/screens/historico.js',
  './js/screens/lancar-entrada.js',
  './js/screens/lancar-uso.js',
  './js/screens/linha-lancamento.js',
  './js/screens/mapa-botijoes.js',
];

self.addEventListener('install', (evento) => {
  // "reload" ignora o cache HTTP, que poderia devolver arquivos da versão antiga.
  // Se um arquivo falhar, a instalação inteira falha e a versão atual continua.
  const pedidos = ARQUIVOS.map((url) => new Request(url, { cache: 'reload' }));
  evento.waitUntil(caches.open(CACHE).then((cache) => cache.addAll(pedidos)));
});

self.addEventListener('activate', (evento) => {
  evento.waitUntil(apagarVersoesAntigas().then(() => self.clients.claim()));
});

async function apagarVersoesAntigas() {
  const nomes = await caches.keys();
  const antigos = nomes.filter((nome) => nome.startsWith(PREFIXO) && nome !== CACHE);
  await Promise.all(antigos.map((nome) => caches.delete(nome)));
}

self.addEventListener('fetch', (evento) => {
  const { request } = evento;
  const mesmoSite = new URL(request.url).origin === self.location.origin;
  if (request.method !== 'GET' || !mesmoSite) return;
  evento.respondWith(responder(request));
});

async function responder(request) {
  const cache = await caches.open(CACHE);
  const guardado = await cache.match(request.mode === 'navigate' ? './index.html' : request);
  return guardado ?? fetch(request);
}

// Só troca de versão quando o usuário toca no aviso de atualização.
self.addEventListener('message', (evento) => {
  if (evento.data === 'aplicar-atualizacao') self.skipWaiting();
});
