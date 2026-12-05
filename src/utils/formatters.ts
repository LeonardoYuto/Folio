/**
 * Calcula o percentual inteiro de leitura (0 a 100).
 * Retorna 0 quando o total de páginas ainda não foi identificado.
 */
export function calculateProgressPercent(lastPage: number, totalPages: number): number {
  if (!Number.isFinite(totalPages) || totalPages <= 0) {
    return 0;
  }
  if (!Number.isFinite(lastPage) || lastPage <= 0) {
    return 0;
  }
  const clamped = Math.min(lastPage, totalPages);
  return Math.max(0, Math.min(100, Math.round((clamped / totalPages) * 100)));
}

function padTwo(value: number): string {
  return String(value).padStart(2, '0');
}

function isSameLocalDay(a: Date, b: Date): boolean {
  return (
    a.getFullYear() === b.getFullYear() &&
    a.getMonth() === b.getMonth() &&
    a.getDate() === b.getDate()
  );
}

/**
 * Formata uma data ISO-8601 para exibição amigável em português ("Hoje às 21:18", "Ontem",
 * "Há 3 dias" ou "05/12/2026").
 */
export function formatRelativeDatePtBr(
  isoDate: string | null | undefined,
  now: Date = new Date(),
): string {
  if (!isoDate || isoDate.trim().length === 0) {
    return 'Agora';
  }

  const target = new Date(isoDate);
  if (Number.isNaN(target.getTime())) {
    return 'Agora';
  }

  if (isSameLocalDay(target, now)) {
    return `Hoje às ${padTwo(target.getHours())}:${padTwo(target.getMinutes())}`;
  }

  const yesterday = new Date(now.getFullYear(), now.getMonth(), now.getDate() - 1);
  if (isSameLocalDay(target, yesterday)) {
    return 'Ontem';
  }

  const startOfNowDay = new Date(now.getFullYear(), now.getMonth(), now.getDate());
  const startOfTargetDay = new Date(target.getFullYear(), target.getMonth(), target.getDate());
  const diffDays = Math.round(
    (startOfNowDay.getTime() - startOfTargetDay.getTime()) / (24 * 60 * 60 * 1000),
  );

  if (diffDays > 1 && diffDays <= 6) {
    return `Há ${diffDays} dias`;
  }

  return `${padTwo(target.getDate())}/${padTwo(target.getMonth() + 1)}/${target.getFullYear()}`;
}

/**
 * Converte o nome de um arquivo PDF em um título limpo de leitura
 * (remove extensão `.pdf`, substitui separadores redundantes e aplica fallback seguro).
 */
export function cleanPdfTitleFromFilename(fileName: string | null | undefined): string {
  if (!fileName) {
    return 'Livro sem título';
  }

  let base = fileName.trim();
  const slashIndex = Math.max(base.lastIndexOf('/'), base.lastIndexOf('\\'));
  if (slashIndex >= 0) {
    base = base.slice(slashIndex + 1);
  }

  base = base.replace(/\.pdf$/i, '');
  base = base.replace(/[_]+/g, ' ');
  base = base.replace(/\s+-\s+/g, ' — ');
  base = base.replace(/(?<=[a-zA-Z0-9])-(?=[a-zA-Z0-9])/g, ' ');
  base = base.replace(/\s+/g, ' ').trim();

  return base.length > 0 ? base : 'Livro sem título';
}
