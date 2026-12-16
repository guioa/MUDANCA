/**
 * Lê uma medida copiada do app Medidas do iPhone (ou digitada) e devolve em metros.
 * Aceita "1,23 m", "45 cm", "850 mm", "10 in", "4′ 2″" e texto em volta ("≈", rótulos).
 */
export type MeasureUnit = 'm' | 'cm' | 'mm';

const METERS_PER: Record<string, number> = { m: 1, cm: 0.01, mm: 0.001, in: 0.0254, ft: 0.3048 };

const NUMBER = String.raw`(\d+(?:[.,]\d+)?)`;
const FEET_INCHES = new RegExp(String.raw`${NUMBER}\s*(?:′|'|ft|pés?)\s*(?:${NUMBER}\s*(?:″|"|in|pol))?`, 'i');
const WITH_UNIT = new RegExp(String.raw`${NUMBER}\s*(mm|cm|m|in|pol|″|")(?![a-z])`, 'i');
const BARE = new RegExp(NUMBER);

const toNumber = (s: string): number => Number(s.replace(',', '.'));

const UNIT_ALIAS: Record<string, string> = { pol: 'in', '″': 'in', '"': 'in' };

function positive(meters: number): number | null {
  return Number.isFinite(meters) && meters > 0 ? meters : null;
}

export function parseMeasure(text: string, defaultUnit?: MeasureUnit): number | null {
  const feet = FEET_INCHES.exec(text);
  if (feet) {
    const inches = feet[2] ? toNumber(feet[2]) : 0;
    return positive(toNumber(feet[1]) * METERS_PER.ft + inches * METERS_PER.in);
  }
  const withUnit = WITH_UNIT.exec(text);
  if (withUnit) {
    const unit = withUnit[2].toLowerCase();
    return positive(toNumber(withUnit[1]) * METERS_PER[UNIT_ALIAS[unit] ?? unit]);
  }
  const bare = BARE.exec(text);
  if (bare && defaultUnit) return positive(toNumber(bare[1]) * METERS_PER[defaultUnit]);
  return null;
}

export const toCm = (meters: number): number => Math.round(meters * 100);
