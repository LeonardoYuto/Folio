const TECHNICAL_OR_ENGLISH_ERROR_PATTERN =
  /sqlite|sql|documentdirectory|enoent|eaccess|stack|exception|null pointer|uuid|file:\/\/|content:\/\/|\buri\b|cannot read|undefined is not|failed to|network request|error:/i;

const MAX_FRIENDLY_ERROR_LENGTH = 160;

/**
 * Converte erros inesperados em mensagens amigáveis em português, ocultando
 * detalhes técnicos, caminhos de arquivo, identificadores internos e textos em inglês.
 */
export function toFriendlyErrorMessage(error: unknown, fallback: string): string {
  if (error instanceof Error) {
    const msg = error.message.trim();
    if (
      msg.length > 0 &&
      msg.length <= MAX_FRIENDLY_ERROR_LENGTH &&
      !TECHNICAL_OR_ENGLISH_ERROR_PATTERN.test(msg)
    ) {
      return msg;
    }
  }
  return fallback;
}
