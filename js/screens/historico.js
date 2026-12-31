import { dataLocalIso, ehDataIso, somarDias } from '../core/datas.js';
import { listarSaidasDoDia } from '../core/historico.js';
import { listarTudo } from '../db/banco.js';
import { contar, criar, quantidadeDeDoses } from './elementos.js';

export async function telaHistorico(db) {
  const dados = await listarTudo(db);

  const dia = criar('input', { type: 'date', value: dataLocalIso(new Date()), ariaLabel: 'Dia' });
  const resumo = criar('p', { className: 'aviso', role: 'status' });
  const lista = criar('ul', { className: 'lista' });

  const atualizar = () => {
    const saidas = ehDataIso(dia.value) ? listarSaidasDoDia(dia.value, dados) : [];
    const doses = saidas.reduce((total, s) => total + s.quantidade, 0);
    resumo.textContent = saidas.length > 0
      ? `Total do dia: ${contar(doses, 'dose usada', 'doses usadas')}.`
      : 'Nenhum uso lançado neste dia.';
    lista.replaceChildren(...saidas.map(linhaDaSaida));
  };
  const botaoDeDia = (texto, rotulo, dias) => {
    const botao = criar('button', { type: 'button', ariaLabel: rotulo }, texto);
    botao.addEventListener('click', () => {
      dia.value = somarDias(ehDataIso(dia.value) ? dia.value : dataLocalIso(new Date()), dias);
      atualizar();
    });
    return botao;
  };
  dia.addEventListener('input', atualizar);
  atualizar();

  return [
    criar('header', { className: 'topo' }, criar('h1', {}, 'Histórico de uso')),
    criar('form', { className: 'escolher-dia' },
      botaoDeDia('‹', 'Dia anterior', -1), dia, botaoDeDia('›', 'Dia seguinte', 1)),
    resumo,
    lista,
  ];
}

function linhaDaSaida({ touro, produtor, quantidade, vacas }) {
  return criar('li', { className: 'cartao linha' },
    criar('div', { className: 'linha-texto' },
      criar('span', { className: 'nome' }, touro),
      criar('span', { className: 'detalhe' },
        vacas ? `${produtor} · ${contar(vacas, 'vaca', 'vacas')}` : produtor)),
    quantidadeDeDoses(quantidade));
}
