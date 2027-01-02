import { dataLocalIso, ehDataIso, somarDias } from '../core/datas.js';
import { listarLancamentosDoDia } from '../core/historico.js';
import { listarTudo } from '../db/banco.js';
import { contar, criar, telaVazia } from './elementos.js';
import { linhaDoLancamento } from './linha-lancamento.js';

/** @param dataIso dia a mostrar; sem ele, hoje */
export async function telaHistorico(db, dataIso) {
  const dados = await listarTudo(db);
  const hoje = dataLocalIso(new Date());

  const dia = criar('input', {
    type: 'date',
    value: ehDataIso(dataIso) ? dataIso : hoje,
    ariaLabel: 'Dia',
  });
  const resumo = criar('p', { className: 'aviso', role: 'status' });
  const lista = criar('ul', { className: 'lista' });
  const vazio = telaVazia({ desenho: 'calendario', titulo: 'Nenhum lançamento neste dia.' });

  const atualizar = () => {
    const lancamentos = ehDataIso(dia.value) ? listarLancamentosDoDia(dia.value, dados) : [];
    const somar = (tipo) => lancamentos
      .filter((l) => l.tipo === tipo)
      .reduce((total, l) => total + l.quantidade, 0);
    const perdidas = somar('perda');
    resumo.textContent = lancamentos.length > 0
      ? `Total do dia: ${contar(somar('saida'), 'dose usada', 'doses usadas')}`
        + `${perdidas > 0 ? ` e ${contar(perdidas, 'perdida', 'perdidas')}` : ''}. `
        + 'Toque num lançamento para corrigir.'
      : '';
    vazio.hidden = lancamentos.length > 0;
    lista.replaceChildren(...lancamentos.map((l) => linhaDoLancamento(l, l.produtor)));
  };
  const mudarDia = () => {
    atualizar();
    // Guarda o dia no endereço, para voltar a ele depois de abrir um lançamento.
    if (ehDataIso(dia.value)) history.replaceState(null, '', `#/historico/${dia.value}`);
  };
  const botaoDeDia = (rotulo, dias) => {
    const botao = criar('button', { type: 'button', ariaLabel: rotulo });
    botao.addEventListener('click', () => {
      dia.value = somarDias(ehDataIso(dia.value) ? dia.value : hoje, dias);
      mudarDia();
    });
    return botao;
  };
  dia.addEventListener('input', mudarDia);
  atualizar();

  return [
    criar('header', { className: 'topo' }, criar('h1', {}, 'Histórico')),
    criar('form', { className: 'escolher-dia' },
      botaoDeDia('Dia anterior', -1), dia, botaoDeDia('Dia seguinte', 1)),
    resumo,
    lista,
    vazio,
  ];
}
