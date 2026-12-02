import Dexie, { type Table } from 'dexie';
import { useLiveQuery } from 'dexie-react-hooks';
import { CATALOG_AREA, DEFAULT_AREAS, DEFAULT_STAPLES } from './catalog';
import seed from './data/seed.json';
import type { CheckState, ExtraItem, ItemInfo, PlanEntry, Recipe, Setting } from './types';

class KochbuchDB extends Dexie {
  recipes!: Table<Recipe, string>;
  plan!: Table<PlanEntry, number>;
  items!: Table<ItemInfo, string>;
  extras!: Table<ExtraItem, number>;
  checks!: Table<CheckState, string>;
  settings!: Table<Setting, string>;

  constructor() {
    super('kochbuch');
    this.version(1).stores({
      recipes: 'id, title, *tags, favorite',
      plan: '++id, date, recipeId',
      items: 'item',
      extras: '++id, week',
      checks: 'key',
      settings: 'key',
    });
  }
}

export const db = new KochbuchDB();

export async function ensureSeeded() {
  const done = await db.settings.get('seeded');
  if (done) return;
  await db.transaction('rw', db.recipes, db.settings, db.items, async () => {
    const now = Date.now();
    await db.recipes.bulkPut((seed as Recipe[]).map((r) => ({ ...r, favorite: false, createdAt: now, updatedAt: now })));
    await db.items.bulkPut(DEFAULT_STAPLES.map((item) => ({ item, staple: true })));
    await db.settings.put({ key: 'seeded', value: true });
  });
}

export async function getSetting<T>(key: string, fallback: T): Promise<T> {
  const s = await db.settings.get(key);
  return (s?.value as T) ?? fallback;
}

export function useSetting<T>(key: string, fallback: T): T {
  return useLiveQuery(async () => (await db.settings.get(key))?.value as T | undefined, [key]) ?? fallback;
}

export function setSetting(key: string, value: unknown) {
  return db.settings.put({ key, value });
}

export function useAreas(): string[] {
  return useSetting<string[]>('areas', DEFAULT_AREAS);
}

/** Bereich eines Artikels: eigene Zuordnung > Katalog > Sonstiges */
export function areaOf(item: string, infos: Map<string, ItemInfo>): string {
  return infos.get(item)?.area ?? CATALOG_AREA[item] ?? 'Sonstiges';
}

export function newId(title: string): string {
  const base = title
    .toLowerCase()
    .replace(/ä/g, 'ae').replace(/ö/g, 'oe').replace(/ü/g, 'ue').replace(/ß/g, 'ss')
    .normalize('NFD').replace(/[̀-ͯ]/g, '')
    .replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '');
  return `${base || 'rezept'}-${Date.now().toString(36)}`;
}

// ---------- Backup ----------

async function blobToDataUrl(b: Blob): Promise<string> {
  return new Promise((res, rej) => {
    const r = new FileReader();
    r.onload = () => res(r.result as string);
    r.onerror = rej;
    r.readAsDataURL(b);
  });
}

export async function exportAll(): Promise<string> {
  const recipes = await Promise.all(
    (await db.recipes.toArray()).map(async (r) => ({
      ...r,
      imageBlob: undefined,
      imageData: r.imageBlob ? await blobToDataUrl(r.imageBlob) : undefined,
    })),
  );
  return JSON.stringify({
    app: 'kochbuch',
    version: 1,
    exportedAt: new Date().toISOString(),
    recipes,
    plan: await db.plan.toArray(),
    items: await db.items.toArray(),
    extras: await db.extras.toArray(),
    settings: (await db.settings.toArray()).filter((s) => s.key !== 'seeded'),
  });
}

export async function importAll(json: string) {
  const data = JSON.parse(json);
  if (data.app !== 'kochbuch') throw new Error('Keine Kochbuch-Sicherung');
  const recipes: Recipe[] = await Promise.all(
    data.recipes.map(async (r: Recipe & { imageData?: string }) => {
      const { imageData, ...rest } = r;
      return { ...rest, imageBlob: imageData ? await (await fetch(imageData)).blob() : null };
    }),
  );
  await db.transaction('rw', [db.recipes, db.plan, db.items, db.extras, db.settings, db.checks], async () => {
    await Promise.all([db.recipes.clear(), db.plan.clear(), db.items.clear(), db.extras.clear(), db.checks.clear()]);
    await db.recipes.bulkPut(recipes);
    await db.plan.bulkPut(data.plan ?? []);
    await db.items.bulkPut(data.items ?? []);
    await db.extras.bulkPut(data.extras ?? []);
    for (const s of data.settings ?? []) await db.settings.put(s);
    await db.settings.put({ key: 'seeded', value: true });
  });
}
