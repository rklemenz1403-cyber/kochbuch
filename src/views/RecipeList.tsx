import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { Icon, RecipeThumb } from '../components';
import { db, setSetting, useSetting } from '../db';
import { categoryIndex, categoryOf, CATEGORIES, CATEGORY_TAGS, isQuick, QUICK_MINUTES } from '../categories';
import { normalizeText } from '../ingredients';
import type { Recipe } from '../types';

export interface ListFilter {
  query: string;
  tags: string[];
  fav: boolean;
  quick: boolean;
  cat: string;
}

/** Suche + Filter + Sortierung der Rezeptliste (auch für Vor/Zurück in der Detailansicht):
 *  nach Kategorie in fester Reihenfolge, darin alphabetisch. */
export function filterRecipes(recipes: Recipe[], f: ListFilter): Recipe[] {
  const words = normalizeText(f.query).split(/\s+/).filter(Boolean);
  return recipes
    .filter((r) => !f.fav || r.favorite)
    .filter((r) => !f.quick || isQuick(r))
    .filter((r) => !f.cat || categoryOf(r) === f.cat)
    .filter((r) => f.tags.every((t) => r.tags.includes(t)))
    .filter((r) => {
      if (!words.length) return true;
      const hay = normalizeText(
        [r.title, r.subtitle ?? '', categoryOf(r), r.tags.join(' '), r.ingredients.map((i) => i.name).join(' ')].join(' '),
      );
      return words.every((w) => hay.includes(w));
    })
    .sort((a, b) => categoryIndex(a) - categoryIndex(b) || a.title.localeCompare(b.title, 'de'));
}

const NO_FILTER: ListFilter = { query: '', tags: [], fav: false, quick: false, cat: '' };

function useListFilter(): ListFilter {
  return {
    query: useSetting<string>('list.query', ''),
    tags: useSetting<string[]>('list.tags', []),
    fav: useSetting<boolean>('list.fav', false),
    quick: useSetting<boolean>('list.quick', false),
    cat: useSetting<string>('list.cat', ''),
  };
}

function resetFilter() {
  setSetting('list.tags', []);
  setSetting('list.fav', false);
  setSetting('list.quick', false);
  setSetting('list.query', '');
  setSetting('list.cat', '');
}

/**
 * Reihenfolge, in der die Rezeptliste gerade angezeigt wird. Ist das aktuelle Rezept
 * durch einen Filter nicht enthalten (z. B. vom Wochenplan aus geöffnet), gilt die ganze Liste.
 */
export function useListOrder(currentId: string): Recipe[] {
  const recipes = useLiveQuery(() => db.recipes.toArray(), []) ?? [];
  const f = useListFilter();
  const key = JSON.stringify(f);
  return useMemo(() => {
    const filtered = filterRecipes(recipes, f);
    return filtered.some((r) => r.id === currentId) ? filtered : filterRecipes(recipes, NO_FILTER);
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [recipes, key, currentId]);
}

export default function RecipeList() {
  const recipes = useLiveQuery(() => db.recipes.toArray(), []) ?? [];
  const f = useListFilter();
  const key = JSON.stringify(f);
  const [menu, setMenu] = useState(false);

  // Tag-Filter: freie Tags (z. B. Küche), ohne die alten Kategorie-Tags
  const tags = useMemo(() => {
    const count = new Map<string, number>();
    for (const r of recipes) for (const t of r.tags) if (!CATEGORY_TAGS.has(t)) count.set(t, (count.get(t) ?? 0) + 1);
    return [...count].sort((a, b) => a[0].localeCompare(b[0], 'de'));
  }, [recipes]);

  const catCount = useMemo(() => {
    const m = new Map<string, number>();
    for (const r of recipes) m.set(categoryOf(r), (m.get(categoryOf(r)) ?? 0) + 1);
    return m;
  }, [recipes]);

  // eslint-disable-next-line react-hooks/exhaustive-deps
  const filtered = useMemo(() => filterRecipes(recipes, f), [recipes, key]);
  const sections = useMemo(() => {
    const out: { cat: string; items: Recipe[] }[] = [];
    for (const r of filtered) {
      const c = categoryOf(r);
      if (out[out.length - 1]?.cat !== c) out.push({ cat: c, items: [] });
      out[out.length - 1].items.push(r);
    }
    return out;
  }, [filtered]);

  const toggleTag = (t: string) => setSetting('list.tags', f.tags.includes(t) ? f.tags.filter((x) => x !== t) : [...f.tags, t]);
  const filtering = f.tags.length > 0 || f.fav || f.quick || f.query || f.cat;
  const quickCount = recipes.filter(isQuick).length;

  return (
    <div className="page">
      <header className="page-head">
        <div>
          <h1>Rezepte</h1>
          <p className="muted">{recipes.length} Gerichte im Kochbuch</p>
        </div>
        <div className="head-actions">
          <div className="menu-wrap">
            <button className="btn btn-primary" onClick={() => setMenu(!menu)}>
              <Icon name="plus" size={18} /> Neues Rezept
            </button>
            {menu && (
              <div className="menu" onMouseLeave={() => setMenu(false)}>
                <a href="#/neu" onClick={() => setMenu(false)}>
                  <Icon name="edit" size={18} /> Selbst eingeben
                </a>
                <a href="#/import" onClick={() => setMenu(false)}>
                  <Icon name="link" size={18} /> Aus dem Internet importieren
                </a>
              </div>
            )}
          </div>
        </div>
      </header>

      <div className="search">
        <Icon name="search" size={18} />
        <input
          type="search"
          placeholder="Suche nach Gericht, Zutat oder Küche …"
          value={f.query}
          onChange={(e) => setSetting('list.query', e.target.value)}
        />
        {f.query && (
          <button className="btn btn-icon btn-icon-outline btn-xs" onClick={() => setSetting('list.query', '')} aria-label="Suche leeren">
            <Icon name="x" size={16} />
          </button>
        )}
      </div>

      <nav className="cat-tabs" aria-label="Kategorien">
        <button aria-current={!f.cat ? 'true' : undefined} onClick={() => setSetting('list.cat', '')}>
          Alle
        </button>
        {CATEGORIES.filter((c) => catCount.get(c)).map((c) => (
          <button key={c} aria-current={f.cat === c ? 'true' : undefined} onClick={() => setSetting('list.cat', f.cat === c ? '' : c)}>
            {c} <span className="chip-n">{catCount.get(c)}</span>
          </button>
        ))}
      </nav>

      <div className="chips">
        <button className={'chip' + (f.fav ? ' on' : '')} aria-pressed={f.fav} onClick={() => setSetting('list.fav', !f.fav)}>
          <Icon name="heart" size={14} /> Favoriten
        </button>
        <button className={'chip' + (f.quick ? ' on' : '')} aria-pressed={f.quick} onClick={() => setSetting('list.quick', !f.quick)}>
          <Icon name="clock" size={14} /> Bis {QUICK_MINUTES} Min. <span className="chip-n">{quickCount}</span>
        </button>
        <span className="chips-sep" aria-hidden="true" />
        {tags.map(([t, n]) => (
          <button key={t} className={'chip' + (f.tags.includes(t) ? ' on' : '')} aria-pressed={f.tags.includes(t)} onClick={() => toggleTag(t)}>
            {t} <span className="chip-n">{n}</span>
          </button>
        ))}
        {filtering && (
          <button className="chip ghost" onClick={resetFilter}>
            Filter zurücksetzen
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="empty">
          <p>Keine Rezepte gefunden.</p>
        </div>
      ) : (
        sections.map((sec) => (
          <section key={sec.cat} className="list-section" aria-labelledby={'sec-' + sec.cat}>
            <h2 id={'sec-' + sec.cat}>
              {sec.cat} <span className="sec-n">{sec.items.length}</span>
            </h2>
            <div className="grid">
              {sec.items.map((r) => (
                <Card key={r.id} r={r} />
              ))}
            </div>
          </section>
        ))
      )}
    </div>
  );
}

function Card({ r }: { r: Recipe }) {
  return (
    <a
      className="card"
      href={'#/rezept/' + encodeURIComponent(r.id)}
      draggable
      onDragStart={(e) => e.dataTransfer.setData('text/recipe', r.id)}
    >
      <div className="card-img">
        <RecipeThumb recipe={r} />
        {r.favorite && (
          <span className="card-fav">
            <Icon name="heart" size={14} filled />
          </span>
        )}
      </div>
      <div className="card-body">
        <h3>{r.title}</h3>
        <div className="card-meta">
          {r.time && (
            <span>
              <Icon name="clock" size={14} /> {r.time.replace(/ (plus|inkl\.).*$/, '')}
            </span>
          )}
          {r.tags.slice(0, 2).map((t) => (
            <span key={t} className="tag">
              {t}
            </span>
          ))}
        </div>
      </div>
    </a>
  );
}
