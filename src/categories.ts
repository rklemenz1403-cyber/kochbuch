import type { Recipe } from './types';

/** Feste Kategorien („Was ist es?“), in der Reihenfolge der Rezeptliste. Jedes Rezept hat genau eine. */
export const CATEGORIES = [
  'Hauptgerichte',
  'Suppen und Eintöpfe',
  'Salate',
  'Snacks und Vorspeisen',
  'Frühstück',
  'Süßes und Gebäck',
  'Beilagen und Soßen',
] as const;

export const DEFAULT_CATEGORY = 'Hauptgerichte';

/** Alte Tags (vor der Umstellung) → Kategorie, für selbst bearbeitete Rezepte ohne Kategorie */
const OLD_TAGS: Record<string, string> = {
  'Hauptgerichte': 'Hauptgerichte',
  'Pasta und Nudeln': 'Hauptgerichte',
  'Wraps, Burger und Sandwiches': 'Hauptgerichte',
  'Suppen': 'Suppen und Eintöpfe',
  'Salate': 'Salate',
  'Vorspeisen und Snacks': 'Snacks und Vorspeisen',
  'Frühstück': 'Frühstück',
  'Süßes und Backen': 'Süßes und Gebäck',
  'Soßen und Dips': 'Beilagen und Soßen',
};

/** Tags, die Kategorien sind oder früher waren – werden nicht als Tag-Filter angezeigt */
export const CATEGORY_TAGS = new Set<string>([...Object.keys(OLD_TAGS), ...CATEGORIES]);

export function categoryOf(r: Recipe): string {
  if (r.category && CATEGORIES.includes(r.category as never)) return r.category;
  for (const t of r.tags) if (OLD_TAGS[t]) return OLD_TAGS[t];
  return guessCategory([r.title, r.subtitle ?? '', ...r.tags].join(' '));
}

export const categoryIndex = (r: Recipe) => CATEGORIES.indexOf(categoryOf(r) as never);

/** Kategorie aus freiem Text raten (Import) */
export function guessCategory(text: string): string {
  const t = text.toLowerCase();
  if (/suppe|eintopf|brühe|ramen|pho\b/.test(t)) return 'Suppen und Eintöpfe';
  if (/salat/.test(t)) return 'Salate';
  if (/frühstück|breakfast|porridge|müsli|pancake|omelett/.test(t)) return 'Frühstück';
  if (/kuchen|torte|keks|cookie|plätzchen|dessert|nachtisch|muffin|brownie|gebäck|süß/.test(t)) return 'Süßes und Gebäck';
  if (/soße|sauce|dip|beilage|dressing|pesto/.test(t)) return 'Beilagen und Soßen';
  if (/snack|vorspeise|fingerfood|häppchen|tapas|antipasti/.test(t)) return 'Snacks und Vorspeisen';
  return DEFAULT_CATEGORY;
}

/** Arbeitszeit in Minuten aus „1 Std. 15 Min.“; null, wenn Warte-, Kühl- oder Gehzeit dazukommt */
export function minutesOf(time: string | null): number | null {
  if (!time || /plus|inkl|über nacht/i.test(time)) return null;
  const h = time.match(/(\d+)\s*Std/);
  const m = time.match(/(\d+)\s*Min/);
  if (!h && !m) return null;
  return (h ? Number(h[1]) * 60 : 0) + (m ? Number(m[1]) : 0);
}

export const QUICK_MINUTES = 30;
export const isQuick = (r: Recipe) => (minutesOf(r.time) ?? Infinity) <= QUICK_MINUTES;
