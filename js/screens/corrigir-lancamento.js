import { apagarLancamento, corrigirLancamento } from '../core/correcao.js';
import { compararTextos } from '../core/textos.js';
import { listarTudo } from '../db/banco.js';
import { aplicar } from '../db/alteracoes.js';
import { avisarGravado } from './avisos.js';
import { barra, contar, criar } from './elementos.js';
import {
  areaDeApagar, bloco, campo, entradaDeNumero, escolhaDeCanecao, formulario, grupo, lerNumero, lista,
  mensagemDeErro, stepper,
} from './formulario.js';
import { formatarData } from './linha-lancamento.js';

const TEXTOS = {
  entrada: { artigo: 'a', nome: 'entrada', doses: 'Doses compradas' },
  saida: { artigo: 'o', nome: 'uso', doses: 'Doses usadas' },
  perda: { artigo: 'a', nome: 'perda', doses: 'Doses perdidas' },
};

export async function telaCorrigirLancamento(db, id) {
  const dados = await listarTudo(db);
  const lancamento = dados.transacoes.find((t) => t.id === id);
  const historicoDoDia = `#/historico/${lancamento?.data ?? ''}`;
  const voltar = barra(historicoDoDia, 'Histórico');
  if (!lancamento) {
    return [voltar, criar('p', { className: 'aviso' }, 'Lançamento não encontrado.')];
  }
  const ehSaida = lancamento.tipo === 'saida';
  const textos = TEXTOS[lancamento.tipo];

  const touro = lista(opcoesDeTouro(dados), lancamento.touro_id);
  touro.ariaLabel = 'Touro';
  touro.addEventListener('change', () => atualizar());
  const canecao = escolhaDeCanecao(dados, lancamento.canecao_id, () => atualizar());
  const quantidade = stepper(() => atualizar(), { inicial: lancamento.quantidade });
  const raque = entradaDeNumero({ value: lancamento.raque });
  raque.addEventListener('input', () => atualizar());
  const data = criar('input', { type: 'date', value: lancamento.data });
  data.addEventListener('input', () => atualizar());
  const vacas = entradaDeNumero({ placeholder: 'Opcional', value: lancamento.vacas ?? '' });
  const preview = criar('p', { className: 'preview', role: 'status' });

  const campos = () => ({
    canecao_id: canecao.valor(),
    touro_id: Number(touro.value),
    raque: lerNumero(raque),
    quantidade: quantidade.valor(),
    data: data.value,
    ...(ehSaida && { vacas: lerNumero(vacas) }),
  });

  const { elemento, botao } = formulario(
    {
      textoDoBotao: 'Salvar correção',
      aoConfirmar: async () => {
        const corrigidos = campos();
        await aplicar(db, (atuais) => corrigirLancamento(id, corrigidos, atuais));
        avisarGravado('Correção gravada.');
        location.replace(`#/historico/${corrigidos.data}`);
      },
    },
    grupo('Touro', touro),
    grupo('Canecão', ...canecao.elementos),
    bloco(campo('Número do hack', raque)),
    grupo(textos.doses, quantidade.elemento),
    preview,
    bloco(
      campo('Data', data),
      ...(ehSaida ? [campo('Vacas inseminadas', vacas)] : []),
    ),
  );

  function atualizar() {
    try {
      const { gravar } = corrigirLancamento(id, { ...campos(), vacas: undefined }, dados);
      const { quantidade: saldo } = gravar.alocacoes.at(-1);
      preview.textContent = `Com a correção, ficam ${contar(saldo, 'dose', 'doses')} neste hack.`;
      preview.classList.remove('preview-erro');
      botao.disabled = false;
    } catch (erro) {
      preview.textContent = mensagemDeErro(erro);
      preview.classList.add('preview-erro');
      botao.disabled = true;
    }
  }
  atualizar();

  return [
    voltar,
    criar('header', { className: 'topo ficha-topo' },
      criar('h1', {}, `Corrigir ${textos.nome}`)),
    elemento,
    areaDeApagar({
      texto: 'Apagar lançamento',
      pergunta: `Apagar ${textos.artigo} ${textos.nome} de `
        + `${contar(lancamento.quantidade, 'dose', 'doses')} em ${formatarData(lancamento.data)}? `
        + 'O saldo será refeito. Não dá para desfazer.',
      aoApagar: async () => {
        await aplicar(db, (atuais) => apagarLancamento(id, atuais));
        avisarGravado('Lançamento apagado.');
        location.replace(historicoDoDia);
      },
    }),
  ];
}

function opcoesDeTouro({ touros, produtores }) {
  return touros
    .map((t) => ({
      valor: t.id,
      texto: `${t.nome_codigo} · ${produtores.find((p) => p.id === t.produtor_id).nome}`,
    }))
    .sort((a, b) => compararTextos(a.texto, b.texto));
}
