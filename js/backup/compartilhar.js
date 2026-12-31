/**
 * Abre a folha de compartilhamento do iPhone ou, sem suporte, baixa o arquivo.
 * No iOS precisa ser chamada direto do toque, sem nenhum `await` antes.
 * @returns 'compartilhado', 'baixado' ou 'cancelado' (o usuário fechou a folha)
 */
export async function entregarArquivo(arquivo) {
  // Só `files`: com título ou texto junto, alguns apps mandam o texto e perdem o arquivo.
  const conteudo = { files: [arquivo] };
  if (navigator.canShare?.(conteudo)) {
    try {
      await navigator.share(conteudo);
      return 'compartilhado';
    } catch (erro) {
      if (erro.name === 'AbortError') return 'cancelado';
      console.error(erro); // a folha não abriu: ainda dá para baixar
    }
  }
  baixar(arquivo);
  return 'baixado';
}

function baixar(arquivo) {
  const link = document.createElement('a');
  link.href = URL.createObjectURL(arquivo);
  link.download = arquivo.name;
  document.body.append(link);
  link.click();
  link.remove();
  // O navegador ainda lê o endereço depois do clique.
  setTimeout(() => URL.revokeObjectURL(link.href), 60_000);
}
