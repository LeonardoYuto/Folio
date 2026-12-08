/// <reference types="jest" />
import { toFriendlyErrorMessage } from '../src/utils/errorMessages';

describe('toFriendlyErrorMessage', () => {
  const fallback = 'Não foi possível concluir esta ação. Tente novamente.';

  it('preserva mensagens curtas e amigáveis em português', () => {
    expect(
      toFriendlyErrorMessage(
        new Error('  O título do livro não pode ser vazio.  '),
        fallback,
      ),
    ).toBe('O título do livro não pode ser vazio.');

    expect(
      toFriendlyErrorMessage(
        new Error('Já existe um caderno com esse nome neste livro.'),
        fallback,
      ),
    ).toBe('Já existe um caderno com esse nome neste livro.');
  });

  it('preserva mensagens amigáveis com até 160 caracteres e filtra acima de 160', () => {
    const exact160 = 'a'.repeat(160);
    const over160 = 'a'.repeat(161);

    expect(toFriendlyErrorMessage(new Error(exact160), fallback)).toBe(exact160);
    expect(toFriendlyErrorMessage(new Error(over160), fallback)).toBe(fallback);
  });

  it('retorna fallback para valores não-Error ou mensagens vazias', () => {
    expect(toFriendlyErrorMessage(new Error(''), fallback)).toBe(fallback);
    expect(toFriendlyErrorMessage(new Error('   '), fallback)).toBe(fallback);
    expect(toFriendlyErrorMessage('erro em texto puro', fallback)).toBe(fallback);
    expect(toFriendlyErrorMessage(null, fallback)).toBe(fallback);
    expect(toFriendlyErrorMessage(undefined, fallback)).toBe(fallback);
    expect(toFriendlyErrorMessage({ message: 'objeto qualquer' }, fallback)).toBe(
      fallback,
    );
  });

  it('filtra mensagens contendo UUID, caminhos de arquivo, URI e jargões técnicos', () => {
    const technicalErrors = [
      'Nenhum gerador de UUID v4 disponível.',
      'Workspace uuid=550e8400-e29b-41d4-a716-446655440000 inválido',
      'Arquivo ausente em file:///data/user/0/app/books/123.pdf',
      'Erro ao ler content://com.android.providers.downloads/document/12',
      'A URI de origem do PDF é obrigatória para importação.',
      'Falha de SQLite: database is locked',
      'Erro na consulta SQL ao carregar registros',
      'DocumentDirectory indisponível no dispositivo',
      'ENOENT: no such file or directory',
      'EACCESS: permission denied',
      'Stack trace inesperado na execução',
      'Unhandled Java exception occurred',
      'Null pointer dereference in native module',
    ];

    for (const message of technicalErrors) {
      expect(toFriendlyErrorMessage(new Error(message), fallback)).toBe(fallback);
    }
  });

  it('filtra mensagens padrão em inglês como Cannot read, Failed to e Error:', () => {
    const englishErrors = [
      "Cannot read property 'id' of undefined",
      'undefined is not an object',
      'Failed to open database connection',
      'Network request failed',
      'TypeError: invalid argument',
    ];

    for (const message of englishErrors) {
      expect(toFriendlyErrorMessage(new Error(message), fallback)).toBe(fallback);
    }
  });

  it('não bloqueia palavras em português que contenham "uri" como substring', () => {
    const validPtBr = 'Conteúdo curioso não pôde ser salvo neste momento.';
    expect(toFriendlyErrorMessage(new Error(validPtBr), fallback)).toBe(validPtBr);
  });
});
