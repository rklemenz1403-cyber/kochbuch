import { areaOf } from './db';
import { fmtShopQty, normUnit, toShopPart } from './ingredients';
import type { ExtraItem, ItemInfo, PlanEntry, Recipe } from './types';

export interface ShopLine {
  key: string; // Artikelname oder extra:<id>
  item: string;
  area: string;
  amounts: Map<string, number>;
  vague: boolean; // mindestens eine Zeile ohne Menge
  sources: string[];
  staple: boolean;
  extraId?: number;
}

export function buildShoppingList(
  entries: PlanEntry[],
  recipes: Map<string, Recipe>,
  infos: Map<string, ItemInfo>,
  extras: ExtraItem[],
): ShopLine[] {
  const lines = new Map<string, ShopLine>();
  for (const e of entries) {
    if (!e.recipeId) continue;
    const r = recipes.get(e.recipeId);
    if (!r) continue;
    const factor = e.servings / (r.servings || 1);
    for (const row of r.ingredients) {
      const p = toShopPart(row);
      if (!p) continue;
      let l = lines.get(p.item);
      if (!l) {
        l = {
          key: p.item,
          item: p.item,
          area: areaOf(p.item, infos),
          amounts: new Map(),
          vague: false,
          sources: [],
          staple: !!infos.get(p.item)?.staple,
        };
        lines.set(p.item, l);
      }
      if (p.qty === null) l.vague = true;
      else {
        const [q, u] = normUnit(p.qty * factor, p.unit);
        l.amounts.set(u, (l.amounts.get(u) ?? 0) + q);
      }
      if (!l.sources.includes(r.title)) l.sources.push(r.title);
    }
  }
  const out = [...lines.values()];
  for (const x of extras) {
    out.push({
      key: `extra:${x.id}`,
      item: x.text,
      area: x.area,
      amounts: new Map(),
      vague: false,
      sources: [],
      staple: false,
      extraId: x.id,
    });
  }
  return out.sort((a, b) => a.item.localeCompare(b.item, 'de'));
}

export function fmtAmounts(l: ShopLine): string {
  const parts = [...l.amounts].map(([u, q]) => fmtShopQty(q, u));
  if (l.vague && parts.length) parts.push('etwas');
  return parts.join(' + ');
}

export interface Section {
  area: string;
  lines: ShopLine[];
}

export function groupByArea(lines: ShopLine[], areas: string[]): Section[] {
  const known = [...areas];
  for (const l of lines) if (!known.includes(l.area)) known.push(l.area);
  return known
    .map((area) => ({ area, lines: lines.filter((l) => l.area === area) }))
    .filter((s) => s.lines.length);
}
