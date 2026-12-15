import { describe, expect, it } from 'vitest';
import { countdownLabel, daysUntil, packProgress } from './progress';

describe('contagem para a mudança', () => {
  const today = new Date(2027, 0, 10, 22, 30); // 10/01/2027 à noite

  it('conta dias de calendário, ignorando o horário', () => {
    expect(daysUntil('2027-01-10', today)).toBe(0);
    expect(daysUntil('2027-01-11', today)).toBe(1);
    expect(daysUntil('2027-02-01', today)).toBe(22);
    expect(daysUntil('2027-01-08', today)).toBe(-2);
  });

  it('escreve o texto da contagem', () => {
    expect(countdownLabel(22)).toBe('Faltam 22 dias');
    expect(countdownLabel(1)).toBe('É amanhã!');
    expect(countdownLabel(0)).toBe('É hoje!');
    expect(countdownLabel(-1)).toBe('Foi ontem');
    expect(countdownLabel(-5)).toBe('Foi há 5 dias');
  });
});

describe('andamento da embalagem', () => {
  it('calcula embalados, transportados e a porcentagem', () => {
    expect(packProgress({ a_embalar: 3, embalado: 4, transportado: 2, desembalado: 1 })).toEqual({
      total: 10,
      packed: 7,
      moved: 3,
      percent: 70,
    });
  });

  it('não divide por zero sem itens', () => {
    expect(packProgress({})).toEqual({ total: 0, packed: 0, moved: 0, percent: 0 });
  });
});
