import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { Icon, RecipeThumb } from '../components';
import { db, setSetting, useSetting } from '../db';
import { normalizeText } from '../ingredients';
import type { Recipe } from '../types';

/** Suche + Filter + Sortierung der Rezeptliste (auch für Vor/Zurück in der Detailansicht) */
export function filterRecipes(recipes: Recipe[], query: string, tags: string[], favOnly: boolean): Recipe[] {
  const words = normalizeText(query).split(/\s+/).filter(Boolean);
  return recipes
    .filter((r) => !favOnly || r.favorite)
    .filter((r) => tags.every((t) => r.tags.includes(t)))
    .filter((r) => {
      if (!words.length) return true;
      const hay = normalizeText(
        [r.title, r.subtitle ?? '', r.tags.join(' '), r.ingredients.map((i) => i.name).join(' ')].join(' '),
      );
      return words.every((w) => hay.includes(w));
    })
    .sort((a, b) => a.title.localeCompare(b.title, 'de'));
}

/**
 * Reihenfolge, in der die Rezeptliste gerade angezeigt wird. Ist das aktuelle Rezept
 * durch einen Filter nicht enthalten (z. B. vom Wochenplan aus geöffnet), gilt die ganze Liste.
 */
export function useListOrder(currentId: string): Recipe[] {
  const recipes = useLiveQuery(() => db.recipes.toArray(), []) ?? [];
  const query = useSetting<string>('list.query', '');
  const tags = useSetting<string[]>('list.tags', []);
  const fav = useSetting<boolean>('list.fav', false);
  return useMemo(() => {
    const filtered = filterRecipes(recipes, query, tags, fav);
    return filtered.some((r) => r.id === currentId) ? filtered : filterRecipes(recipes, '', [], false);
  }, [recipes, query, tags, fav, currentId]);
}

export default function RecipeList() {
  const recipes = useLiveQuery(() => db.recipes.toArray(), []) ?? [];
  const query = useSetting<string>('list.query', '');
  const activeTags = useSetting<string[]>('list.tags', []);
  const favOnly = useSetting<boolean>('list.fav', false);
  const [menu, setMenu] = useState(false);

  const tags = useMemo(() => {
    const count = new Map<string, number>();
    for (const r of recipes) for (const t of r.tags) count.set(t, (count.get(t) ?? 0) + 1);
    return [...count].sort((a, b) => a[0].localeCompare(b[0], 'de'));
  }, [recipes]);

  const filtered = useMemo(() => filterRecipes(recipes, query, activeTags, favOnly), [recipes, query, activeTags, favOnly]);

  const toggleTag = (t: string) =>
    setSetting('list.tags', activeTags.includes(t) ? activeTags.filter((x) => x !== t) : [...activeTags, t]);

  const filtering = activeTags.length > 0 || favOnly || query;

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
          placeholder="Suche nach Gericht, Zutat oder Tag …"
          value={query}
          onChange={(e) => setSetting('list.query', e.target.value)}
        />
        {query && (
          <button className="btn btn-icon btn-icon-outline btn-xs" onClick={() => setSetting('list.query', '')} aria-label="Suche leeren">
            <Icon name="x" size={16} />
          </button>
        )}
      </div>

      <div className="chips">
        <button className={'chip' + (favOnly ? ' on' : '')} onClick={() => setSetting('list.fav', !favOnly)}>
          <Icon name="heart" size={14} filled={favOnly} /> Favoriten
        </button>
        {tags.map(([t, n]) => (
          <button key={t} className={'chip' + (activeTags.includes(t) ? ' on' : '')} onClick={() => toggleTag(t)}>
            {t} <span className="chip-n">{n}</span>
          </button>
        ))}
        {filtering && (
          <button
            className="chip ghost"
            onClick={() => {
              setSetting('list.tags', []);
              setSetting('list.fav', false);
              setSetting('list.query', '');
            }}
          >
            Filter zurücksetzen
          </button>
        )}
      </div>

      {filtered.length === 0 ? (
        <div className="empty">
          <p>Keine Rezepte gefunden.</p>
        </div>
      ) : (
        <div className="grid">
          {filtered.map((r) => (
            <Card key={r.id} r={r} />
          ))}
        </div>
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
