import { entregarArquivo } from '../backup/compartilhar.js';
import { gerarBackup, nomeDoBackup } from '../backup/exportar-backup.js';
import { gerarCsv, nomeDaPlanilha } from '../backup/exportar-csv.js';
import { ErroBackup, lerBackup, resumirBackup } from '../backup/importar-backup.js';
import { gravarUltimoBackup, lerUltimoBackup, precisaDeBackup } from '../backup/lembrete.js';
import { listarTudo } from '../db/banco.js';
import { restaurarTudo } from '../db/restaurar.js';
import { contar, criar } from './elementos.js';

export async function telaBackup(db) {
  // Lidos já na abertura: no iOS a folha de compartilhamento só abre logo após o
  // toque, sem tempo de esperar o banco.
  let dados = await listarTudo(db);

  const ultimo = criar('p', { className: 'ultimo-backup' });
  const aviso = criar('p', { className: 'aviso', role: 'status' });
  const confirmacao = criar('section', { className: 'cartao confirmacao', hidden: true });
  const seletor = criar('input', {
    type: 'file',
    accept: '.json,application/json',
    hidden: true,
  });
  const fazer = criar('button', { type: 'button', className: 'principal' }, 'Fazer backup');
  const planilha = criar('button', { type: 'button' }, 'Exportar planilha');
  const restaurar = criar('button', { type: 'button' }, 'Restaurar backup');
  const acoes = criar('div', { className: 'acoes' }, fazer, planilha, restaurar, seletor);

  const mostrarUltimo = () => {
    const data = lerUltimoBackup();
    ultimo.textContent = data
      ? `Último backup: ${formatarDataHora(data)}`
      : 'Nenhum backup feito neste aparelho.';
    ultimo.classList.toggle('atrasado', precisaDeBackup(data, new Date()));
  };

  /** Trava os botões durante a operação: um segundo toque não a repete. */
  const executar = async (operacao, mensagemDeErro) => {
    const botoes = [fazer, planilha, restaurar, ...confirmacao.querySelectorAll('button')];
    for (const botao of botoes) botao.disabled = true;
    aviso.textContent = '';
    try {
      await operacao();
    } catch (erro) {
      if (!(erro instanceof ErroBackup)) console.error(erro);
      aviso.textContent = erro instanceof ErroBackup ? erro.message : mensagemDeErro;
    } finally {
      for (const botao of botoes) botao.disabled = false;
    }
  };

  const fecharConfirmacao = () => {
    confirmacao.hidden = true;
    confirmacao.replaceChildren();
    acoes.hidden = false;
  };

  fazer.addEventListener('click', () => executar(async () => {
    const agora = new Date();
    const resultado = await entregarArquivo(
      new File([gerarBackup(dados, agora)], nomeDoBackup(agora), { type: 'application/json' }),
    );
    if (resultado === 'cancelado') {
      aviso.textContent = 'Backup cancelado. Nada foi guardado.';
      return;
    }
    gravarUltimoBackup(agora);
    mostrarUltimo();
    aviso.textContent = resultado === 'baixado'
      ? 'Backup baixado. Confira na pasta de downloads.'
      : 'Backup feito.';
  }, 'Não foi possível fazer o backup. Tente de novo.'));

  planilha.addEventListener('click', () => executar(async () => {
    const resultado = await entregarArquivo(
      new File([gerarCsv(dados)], nomeDaPlanilha(new Date()), { type: 'text/csv' }),
    );
    if (resultado === 'baixado') {
      aviso.textContent = 'Planilha baixada. Confira na pasta de downloads.';
    }
  }, 'Não foi possível exportar a planilha. Tente de novo.'));

  restaurar.addEventListener('click', () => seletor.click());
  seletor.addEventListener('change', () => executar(async () => {
    const [arquivo] = seletor.files;
    if (!arquivo) return;
    const texto = await arquivo.text();
    seletor.value = ''; // permite escolher o mesmo arquivo de novo
    const backup = lerBackup(texto);
    acoes.hidden = true;
    confirmacao.replaceChildren(...pedirConfirmacao(resumirBackup(backup), {
      aoConfirmar: () => executar(() => substituirTudo(backup),
        'Não foi possível restaurar. Seus dados de antes continuam aqui, sem mudança.'),
      aoCancelar: fecharConfirmacao,
    }));
    confirmacao.hidden = false;
    confirmacao.querySelector('h2').focus();
  }, 'Não foi possível ler o arquivo. Tente de novo.'));

  const substituirTudo = async (backup) => {
    await restaurarTudo(db, backup.dados);
    dados = backup.dados;
    const { gerado_em, numero_produtores, doses } = resumirBackup(backup);
    fecharConfirmacao();
    aviso.textContent = `Backup restaurado: ${descrever(numero_produtores, doses)}.`;
    // O que está no app agora está guardado neste arquivo, com a data dele.
    gravarUltimoBackup(gerado_em);
    mostrarUltimo();
  };

  mostrarUltimo();
  return [
    criar('a', { className: 'voltar', href: '#/' }, '‹ Produtores'),
    criar('header', { className: 'topo ficha-topo' }, criar('h1', {}, 'Backup'), ultimo),
    criar('section', { className: 'cartao orientacao' },
      criar('p', {}, 'Os dados só existem neste iPhone. Sem backup, perder o aparelho é perder o estoque.'),
      criar('p', {},
        'Ao fazer o backup, escolha ',
        criar('strong', {}, 'Salvar em Arquivos (iCloud)'),
        '. Mandar no WhatsApp não é guardar.')),
    aviso,
    confirmacao,
    acoes,
    criar('p', { className: 'detalhe' },
      'A planilha serve para ler e imprimir. Para restaurar, use o arquivo do backup.'),
  ];
}

function pedirConfirmacao({ gerado_em, numero_produtores, doses }, { aoConfirmar, aoCancelar }) {
  const confirmar = criar('button', { type: 'button', className: 'perigo' }, 'Substituir tudo');
  const cancelar = criar('button', { type: 'button' }, 'Cancelar');
  confirmar.addEventListener('click', aoConfirmar);
  cancelar.addEventListener('click', aoCancelar);
  return [
    criar('h2', { className: 'nome', tabIndex: -1 }, 'Substituir tudo o que existe hoje?'),
    criar('p', {}, `Backup de ${formatarDataHora(gerado_em)}`),
    criar('p', {}, criar('strong', {}, descrever(numero_produtores, doses))),
    criar('p', {}, 'TODOS os dados que estão no app agora serão apagados e trocados pelos deste arquivo. Não dá para desfazer.'),
    criar('div', { className: 'acoes' }, confirmar, cancelar),
  ];
}

function descrever(numeroProdutores, doses) {
  return `${contar(numeroProdutores, 'produtor', 'produtores')} e ${contar(doses, 'dose', 'doses')}`;
}

function formatarDataHora(data) {
  const dia = data.toLocaleDateString('pt-BR');
  const hora = data.toLocaleTimeString('pt-BR', { hour: '2-digit', minute: '2-digit' });
  return `${dia} às ${hora}`;
}
