// Avisos fora das telas: instalação, atualização e confirmação de gravação.

import { criar } from './elementos.js';

const area = document.querySelector('#avisos');
const gravado = document.querySelector('#gravado');
let apagarGravado;

/** Confirma por alguns segundos que algo foi gravado, mesmo trocando de tela. */
export function avisarGravado(texto) {
  gravado.textContent = `✓ ${texto}`;
  clearTimeout(apagarGravado);
  apagarGravado = setTimeout(() => { gravado.textContent = ''; }, 4000);
}

/**
 * Fora do ícone, orienta a instalar. Fica sempre visível: a aba do Safari guarda
 * dados separados dos do app instalado, e o iOS pode apagá-los.
 */
export function avisarInstalacao() {
  const pelaTelaInicial = navigator.standalone === true
    || matchMedia('(display-mode: standalone)').matches;
  if (pelaTelaInicial) return;
  area.append(criar('p', { className: 'aviso-topo' },
    criar('strong', {}, 'Instale antes de usar. '),
    'No Safari, toque em Compartilhar e em "Adicionar à Tela de Início". ',
    'Depois abra sempre pelo ícone: o que for lançado aqui no navegador não aparece no app.'));
}

/** Registra o service worker e avisa quando houver versão nova, sem trocar sozinho. */
export async function acompanharAtualizacoes() {
  if (!('serviceWorker' in navigator)) return;

  let aplicando = false;
  navigator.serviceWorker.addEventListener('controllerchange', () => {
    if (aplicando) location.reload();
  });

  const registro = await navigator.serviceWorker.register('./sw.js', { updateViaCache: 'none' });

  const oferecer = () => {
    // Sem controlador é a primeira instalação, não uma atualização.
    if (!registro.waiting || !navigator.serviceWorker.controller) return;
    if (area.querySelector('.atualizacao')) return;
    const botao = criar('button', { type: 'button', className: 'atualizacao principal' },
      'Atualização disponível, tocar para aplicar');
    botao.addEventListener('click', () => {
      aplicando = true;
      botao.disabled = true;
      registro.waiting?.postMessage('aplicar-atualizacao');
    });
    area.append(botao);
  };

  registro.addEventListener('updatefound', () => {
    registro.installing?.addEventListener('statechange', oferecer);
  });
  oferecer();

  // O iPhone mantém o app aberto por dias: procura versão nova ao voltar para ele.
  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible') registro.update().catch(() => {}); // sem internet
  });
}
