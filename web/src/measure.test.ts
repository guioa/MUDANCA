import { describe, expect, it } from 'vitest';
import { parseMeasure, toCm } from './measure';

describe('parseMeasure (texto copiado do app Medidas)', () => {
  it('lê metros com vírgula', () => expect(parseMeasure('1,23 m')).toBeCloseTo(1.23));
  it('lê centímetros', () => expect(parseMeasure('45 cm')).toBeCloseTo(0.45));
  it('lê milímetros', () => expect(parseMeasure('850 mm')).toBeCloseTo(0.85));
  it('ignora símbolos como ≈ e texto em volta', () => expect(parseMeasure('Comprimento: ≈ 2,5 m')).toBeCloseTo(2.5));
  it('lê polegadas', () => expect(parseMeasure('10 in')).toBeCloseTo(0.254));
  it('lê pés e polegadas', () => expect(parseMeasure('4′ 2″')).toBeCloseTo(1.27));
  it('lê pés com apóstrofo comum', () => expect(parseMeasure("3' 0\"")).toBeCloseTo(0.9144));
  it('usa a unidade padrão quando vem só o número', () => {
    expect(parseMeasure('120', 'cm')).toBeCloseTo(1.2);
    expect(parseMeasure('3,5', 'm')).toBeCloseTo(3.5);
  });
  it('devolve null sem número', () => expect(parseMeasure('olá')).toBeNull());
  it('devolve null para número sem unidade e sem padrão', () => expect(parseMeasure('12')).toBeNull());
  it('devolve null para zero', () => expect(parseMeasure('0 cm')).toBeNull());
});

describe('toCm', () => {
  it('arredonda para centímetro inteiro', () => expect(toCm(1.234)).toBe(123));
});
