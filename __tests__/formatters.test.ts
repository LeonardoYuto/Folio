/// <reference types="jest" />

import {
  calculateProgressPercent,
  cleanPdfTitleFromFilename,
  formatRelativeDatePtBr,
} from '../src/utils/formatters';

describe('formatters', () => {
  describe('calculateProgressPercent', () => {
    it('retorna 0 quando totalPages é 0 ou inválido', () => {
      expect(calculateProgressPercent(1, 0)).toBe(0);
      expect(calculateProgressPercent(10, -5)).toBe(0);
      expect(calculateProgressPercent(Number.NaN, 100)).toBe(0);
    });

    it('calcula porcentagem arredondada e limita a 100', () => {
      expect(calculateProgressPercent(142, 611)).toBe(23);
      expect(calculateProgressPercent(1, 2)).toBe(50);
      expect(calculateProgressPercent(700, 611)).toBe(100);
    });
  });

  describe('formatRelativeDatePtBr', () => {
    const now = new Date(2026, 11, 5, 22, 10, 0);

    it('formata datas do mesmo dia com horário local', () => {
      const sameDay = new Date(2026, 11, 5, 9, 5, 0).toISOString();
      expect(formatRelativeDatePtBr(sameDay, now)).toBe('Hoje às 09:05');
    });

    it('formata ontem e últimos dias em português', () => {
      const yesterday = new Date(2026, 11, 4, 18, 0, 0).toISOString();
      const threeDaysAgo = new Date(2026, 11, 2, 12, 0, 0).toISOString();
      const older = new Date(2026, 10, 10, 12, 0, 0).toISOString();

      expect(formatRelativeDatePtBr(yesterday, now)).toBe('Ontem');
      expect(formatRelativeDatePtBr(threeDaysAgo, now)).toBe('Há 3 dias');
      expect(formatRelativeDatePtBr(older, now)).toBe('10/11/2026');
    });

    it('trata valores nulos ou inválidos com segurança', () => {
      expect(formatRelativeDatePtBr(null, now)).toBe('Agora');
      expect(formatRelativeDatePtBr('data-invalida', now)).toBe('Agora');
    });
  });

  describe('cleanPdfTitleFromFilename', () => {
    it('limpa extensão .pdf, sublinhados e hífens de nomes de arquivo', () => {
      expect(cleanPdfTitleFromFilename('designing_data-intensive_applications.pdf')).toBe(
        'designing data intensive applications',
      );
      expect(cleanPdfTitleFromFilename('/downloads/Entendendo Algoritmos.PDF')).toBe(
        'Entendendo Algoritmos',
      );
      expect(cleanPdfTitleFromFilename('Cap_3 - Armazenamento.pdf')).toBe(
        'Cap 3 — Armazenamento',
      );
    });

    it('aplica fallback para nomes vazios', () => {
      expect(cleanPdfTitleFromFilename('')).toBe('Livro sem título');
      expect(cleanPdfTitleFromFilename('.pdf')).toBe('Livro sem título');
      expect(cleanPdfTitleFromFilename(null)).toBe('Livro sem título');
    });
  });
});
