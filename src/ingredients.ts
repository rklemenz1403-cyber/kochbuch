import { matchItem } from './catalog';
import type { IngredientRow } from './types';

const FRAC: Record<string, number> = { '½': 0.5, '¼': 0.25, '¾': 0.75, '⅓': 1 / 3, '⅔': 2 / 3 };
const NUM = '(?:\\d+(?:[.,]\\d+)?\\s*[½¼¾⅓⅔]?|[½¼¾⅓⅔])';

/** Einheiten, die in der Mengen-Spalte stehen dürfen */
const UNITS = ['g', 'kg', 'ml', 'l', 'EL', 'TL', 'Prise', 'Prisen', 'Päckchen', 'Pck.', 'Scheibe', 'Scheiben', 'Bund',
  'Stange', 'Stangen', 'Dose', 'Dosen', 'cm', 'Zehe', 'Zehen', 'Zweig', 'Zweige', 'Messerspitze', 'Messerspitzen',
  'Würfel', 'Handvoll', 'Stück', 'Becher', 'Glas', 'Tasse', 'Tassen', 'Msp.', 'Blatt', 'Blätter'];

/** Einheiten, die oft im Namen stehen („2 Zweige Thymian“, „1 kleines Bund Petersilie“) */
const NAME_UNIT = /^(?:(?:kleine[snr]?|große[snr]?|gehäufte[rn]?)\s+)?(Bund|Zweige?|Messerspitzen?|Würfel|Handvoll|Stangen?|Scheiben?|Dosen?)\s+/i;

const UNIT_CANON: Record<string, string> = {
  prisen: 'Prise', 'pck.': 'Päckchen', scheibe: 'Scheiben', stangen: 'Stange', dosen: 'Dose',
  zehen: 'Zehe', zweige: 'Zweig', messerspitzen: 'Messerspitze', 'msp.': 'Messerspitze',
  tassen: 'Tasse', blätter: 'Blatt', stück: '',
};

export function canonUnit(u: string): string {
  const low = u.toLowerCase();
  if (low in UNIT_CANON) return UNIT_CANON[low];
  const found = UNITS.find((x) => x.toLowerCase() === low);
  return found ?? u;
}

export function parseNum(s: string): number {
  s = s.trim().replace(',', '.');
  let total = 0;
  const m = s.match(/^(\d+(?:\.\d+)?)?\s*([½¼¾⅓⅔])?$/);
  if (!m) return NaN;
  if (m[1]) total += parseFloat(m[1]);
  if (m[2]) total += FRAC[m[2]];
  return total;
}

export interface ParsedAmount {
  qty: number | null;
  qtyMax: number | null;
  unit: string;
}

/** „250–300 ml“ → {qty:250, qtyMax:300, unit:'ml'} */
export function parseAmount(amount: string): ParsedAmount {
  const a = amount.trim();
  const m = a.match(new RegExp(`^(${NUM})(?:\\s*[–-]\\s*(${NUM}))?\\s*(.*)$`));
  if (!m) return { qty: null, qtyMax: null, unit: a };
  return {
    qty: parseNum(m[1]),
    qtyMax: m[2] ? parseNum(m[2]) : null,
    unit: m[3] ? canonUnit(m[3]) : '',
  };
}

/** Teilt eine frei eingegebene Zeile („250 g Mehl“) in Menge und Name. */
export function splitLine(line: string): { amount: string; name: string } {
  const l = line.trim().replace(/^[-•*]\s*/, '');
  const unitAlt = UNITS.map((u) => u.replace('.', '\\.')).sort((a, b) => b.length - a.length).join('|');
  const m = l.match(new RegExp(`^(${NUM}(?:\\s*[–-]\\s*${NUM})?)(?:\\s*(${unitAlt})(?=\\s|$))?\\s+(.+)$`, 'i'));
  if (!m) return { amount: '', name: l };
  return { amount: [m[1].replace(/\s+/g, ''), m[2]].filter(Boolean).join(' '), name: m[3].trim() };
}

export interface ShopPart {
  item: string;
  qty: number | null;
  unit: string;
}

/** Bildet eine Rezeptzeile auf einen Einkaufsposten ab (oder null). */
export function toShopPart(row: IngredientRow): ShopPart | null {
  const name = row.name;
  let { qty, qtyMax, unit } = parseAmount(row.amount);
  let rest = name;
  if (!unit) {
    const m = name.match(NAME_UNIT);
    if (m) {
      unit = canonUnit(m[1]);
      rest = name.slice(m[0].length);
    }
  }
  let item = matchItem(rest);
  if (!item) return null;
  if (item === 'Tomaten' && unit === 'Dose') item = 'Tomaten (Dose)';
  if (item === 'Knoblauch' && !unit && qty !== null) unit = 'Zehe';
  const q = qtyMax ?? qty; // bei Spannen lieber die größere Menge einkaufen
  return { item, qty: q ?? null, unit };
}

// ---------- Formatierung ----------

const NICE_FRAC: [number, string][] = [[0.25, '¼'], [1 / 3, '⅓'], [0.5, '½'], [2 / 3, '⅔'], [0.75, '¾']];

export function fmtNum(n: number): string {
  const whole = Math.floor(n + 1e-9);
  const frac = n - whole;
  if (frac < 0.04) return String(whole);
  for (const [v, s] of NICE_FRAC) {
    if (Math.abs(frac - v) < 0.04) return (whole ? String(whole) : '') + s;
  }
  const r = n >= 10 ? Math.round(n) : Math.round(n * 10) / 10;
  return String(r).replace('.', ',');
}

function roundNice(n: number, unit: string): number {
  if ((unit === 'g' || unit === 'ml') && n >= 50) return Math.round(n / 10) * 10;
  if ((unit === 'g' || unit === 'ml') && n >= 10) return Math.round(n / 5) * 5;
  return n;
}

/** Skaliert die Mengenangabe einer Zeile (für die Rezeptansicht). */
export function scaleAmount(amount: string, factor: number): string {
  if (factor === 1 || !amount) return amount;
  const p = parseAmount(amount);
  if (p.qty === null) return amount;
  const fmt = (v: number) => fmtNum(roundNice(v * factor, p.unit));
  const q = fmt(p.qty) + (p.qtyMax !== null ? '–' + fmt(p.qtyMax) : '');
  return p.unit ? `${q} ${p.unit}` : q;
}

const PLURAL: Record<string, string> = {
  Zehe: 'Zehen', Zweig: 'Zweige', Messerspitze: 'Messerspitzen', Stange: 'Stangen', Dose: 'Dosen',
  Prise: 'Prisen', Tasse: 'Tassen',
};

/** Formatiert eine Summe für die Einkaufsliste: 1500 g → 1,5 kg; Stückzahlen aufrunden */
export function fmtShopQty(qty: number, unit: string): string {
  const dec = (n: number) => String(Math.round(n / 100) / 10).replace('.', ',');
  if (unit === 'g' && qty >= 1000) return dec(qty) + ' kg';
  if (unit === 'ml' && qty >= 1000) return dec(qty) + ' l';
  if (unit === 'g' || unit === 'ml') return `${Math.round(roundNice(qty, unit))} ${unit}`;
  if (unit === '' || unit === 'Zehe' || unit === 'Dose' || unit === 'Päckchen' || unit === 'Scheiben' || unit === 'Stange') {
    const n = Math.ceil(qty - 0.05);
    const u = n > 1 && PLURAL[unit] ? PLURAL[unit] : unit;
    return u ? `${n} ${u}` : `${n}`;
  }
  const n = roundNice(qty, unit);
  const u = n > 1 && PLURAL[unit] ? PLURAL[unit] : unit;
  return `${fmtNum(n)} ${u}`.trim();
}

/** Normalisiert Einheiten zum Addieren: kg→g, l→ml */
export function normUnit(qty: number, unit: string): [number, string] {
  if (unit === 'kg') return [qty * 1000, 'g'];
  if (unit === 'l') return [qty * 1000, 'ml'];
  return [qty, unit];
}

export function normalizeText(s: string): string {
  return s.toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '').replace(/ß/g, 'ss');
}
