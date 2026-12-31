import { describe, test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync } from 'node:fs';
import vm from 'node:vm';

const raiz = new URL('../', import.meta.url);
const ENDERECO = 'https://exemplo.github.io/dose-certa/';

/** Executa o sw.js real com um navegador mínimo de mentira. */
function carregarSw({ cachesExistentes = [] } = {}) {
  const eventos = {};
  const apagados = [];
  let preCache = [];
  const cache = {
    addAll: async (pedidos) => { preCache = pedidos.map((p) => p.url); },
    match: async (url) => `do cache: ${new URL(url.url ?? url, ENDERECO).href}`,
  };
  vm.runInNewContext(readFileSync(new URL('sw.js', raiz), 'utf8'), {
    URL,
    Request: class { constructor(url) { this.url = url; } },
    fetch: async () => 'da rede',
    self: {
      addEventListener: (nome, funcao) => { eventos[nome] = funcao; },
      clients: { claim: async () => {} },
      skipWaiting: () => {},
      location: { href: `${ENDERECO}sw.js`, origin: 'https://exemplo.github.io' },
    },
    caches: {
      open: async () => cache,
      keys: async () => cachesExistentes,
      delete: async (nome) => { apagados.push(nome); },
    },
  });
  const disparar = async (nome, campos = {}) => {
    let espera;
    assert.equal(typeof eventos[nome], 'function', `sw.js não trata "${nome}"`);
    eventos[nome]({ ...campos, waitUntil: (p) => { espera = p; }, respondWith: (p) => { espera = p; } });
    return espera;
  };
  return { disparar, apagados, preCache: () => preCache };
}

const arquivosDe = (pasta) =>
  readdirSync(new URL(pasta, raiz), { withFileTypes: true }).flatMap((item) => {
    if (item.isDirectory()) return arquivosDe(`${pasta}${item.name}/`);
    return item.name.startsWith('.') ? [] : [`./${pasta}${item.name}`];
  });

describe('service worker', () => {
  test('o pré-cache tem exatamente os arquivos do app', async () => {
    const sw = carregarSw();
    await sw.disparar('install');
    assert.deepEqual(
      [...sw.preCache()].sort(),
      ['./index.html', './manifest.webmanifest', ...['css/', 'icons/', 'js/'].flatMap(arquivosDe)].sort(),
    );
  });

  test('a ativação apaga só versões antigas deste app', async () => {
    const sw = carregarSw({ cachesExistentes: ['dose-certa-v0', 'outro-site-v1'] });
    await sw.disparar('activate');
    assert.deepEqual(sw.apagados, ['dose-certa-v0']);
  });

  test('abrir o app responde com a página do cache', async () => {
    const resposta = await carregarSw().disparar('fetch', {
      request: { method: 'GET', mode: 'navigate', url: ENDERECO },
    });
    assert.equal(resposta, `do cache: ${ENDERECO}index.html`);
  });

  test('arquivo do app vem do cache', async () => {
    const resposta = await carregarSw().disparar('fetch', {
      request: { method: 'GET', mode: 'cors', url: `${ENDERECO}js/app.js` },
    });
    assert.equal(resposta, `do cache: ${ENDERECO}js/app.js`);
  });
});
