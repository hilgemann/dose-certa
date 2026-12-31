// Data do último backup. Fica em localStorage porque é deste aparelho, não do estoque.

const CHAVE = 'dose-certa-ultimo-backup';
const SETE_DIAS_EM_MS = 7 * 24 * 60 * 60 * 1000;

/** @param ultimo Date do último backup, ou null se nunca houve */
export function precisaDeBackup(ultimo, agora) {
  if (ultimo === null) return true;
  // Math.abs: se o relógio estava adiantado, a data futura não cala o aviso.
  // A negação faz uma data ilegível (NaN) contar como nunca.
  return !(Math.abs(agora - ultimo) <= SETE_DIAS_EM_MS);
}

/** Date do último backup, ou null se nunca houve. */
export function lerUltimoBackup() {
  const texto = localStorage.getItem(CHAVE);
  return texto === null ? null : new Date(texto);
}

/** Nunca lança: perder o lembrete não pode fazer um backup pronto parecer falho. */
export function gravarUltimoBackup(data) {
  try {
    localStorage.setItem(CHAVE, data.toISOString());
  } catch (erro) {
    console.error(erro);
  }
}
