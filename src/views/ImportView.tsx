import { guessCategory } from '../categories';
import { useState } from 'react';
import { go, Icon } from '../components';
import { getSetting } from '../db';
import { splitLine } from '../ingredients';
import type { IngredientRow, Recipe } from '../types';
import { setDraft, textToRows } from './RecipeEdit';

// ---------- schema.org/Recipe aus HTML lesen ----------

function isoDuration(s: unknown): string | null {
  if (typeof s !== 'string') return null;
  const m = s.match(/^P(?:(\d+)D)?T?(?:(\d+)H)?(?:(\d+)M)?/);
  if (!m) return null;
  const h = Number(m[1] ?? 0) * 24 + Number(m[2] ?? 0);
  const min = Number(m[3] ?? 0);
  if (!h && !min) return null;
  return [h ? `${h} Std.` : '', min ? `${min} Min.` : ''].filter(Boolean).join(' ');
}

function textOf(x: unknown): string {
  if (!x) return '';
  if (typeof x === 'string') return x;
  if (Array.isArray(x)) return x.map(textOf).join(' ');
  if (typeof x === 'object') return textOf((x as Record<string, unknown>).text ?? (x as Record<string, unknown>).name);
  return String(x);
}

function decode(s: string): string {
  const d = document.createElement('textarea');
  d.innerHTML = s.replace(/<[^>]+>/g, ' ');
  return d.value.replace(/\s+/g, ' ').trim();
}

function instructions(x: unknown): string[] {
  if (!x) return [];
  if (typeof x === 'string') return decode(x).split(/(?<=\.)\s+(?=[A-ZÄÖÜ])|\n+/).map((s) => s.trim()).filter(Boolean);
  if (Array.isArray(x)) return x.flatMap(instructions);
  const o = x as Record<string, unknown>;
  if (o['@type'] === 'HowToSection') return instructions(o.itemListElement);
  return [decode(textOf(o))].filter(Boolean);
}

function imageOf(x: unknown): string | null {
  if (!x) return null;
  if (typeof x === 'string') return x;
  if (Array.isArray(x)) return imageOf(x[0]);
  return imageOf((x as Record<string, unknown>).url);
}

function findRecipe(node: unknown): Record<string, unknown> | null {
  if (!node || typeof node !== 'object') return null;
  if (Array.isArray(node)) {
    for (const n of node) {
      const r = findRecipe(n);
      if (r) return r;
    }
    return null;
  }
  const o = node as Record<string, unknown>;
  const t = o['@type'];
  if (t === 'Recipe' || (Array.isArray(t) && t.includes('Recipe'))) return o;
  return findRecipe(o['@graph']) ?? null;
}

export function recipeFromHtml(html: string, url?: string): Partial<Recipe> | null {
  const doc = new DOMParser().parseFromString(html, 'text/html');
  for (const s of doc.querySelectorAll('script[type="application/ld+json"]')) {
    let data: unknown;
    try {
      data = JSON.parse(s.textContent ?? '');
    } catch {
      continue;
    }
    const r = findRecipe(data);
    if (!r) continue;
    const yieldStr = textOf(Array.isArray(r.recipeYield) ? r.recipeYield[0] : r.recipeYield);
    const ym = yieldStr.match(/(\d+)\s*(.*)/);
    const ingredients: IngredientRow[] = ((r.recipeIngredient as string[]) ?? []).map((l) => ({
      group: null,
      ...splitLine(decode(String(l))),
    }));
    const cat = textOf(r.recipeCategory);
    let img = imageOf(r.image);
    if (img && url) img = new URL(img, url).href;
    return {
      title: decode(textOf(r.name)),
      subtitle: decode(textOf(r.description)).slice(0, 160) || null,
      category: guessCategory(cat + ' ' + textOf(r.name)),
      tags: textOf(r.recipeCuisine) ? textOf(r.recipeCuisine).split(/,\s*/).slice(0, 2) : [],
      time: isoDuration(r.totalTime) ?? isoDuration(r.cookTime),
      servings: ym ? Number(ym[1]) : 4,
      servingsUnit: ym && ym[2] && !/portion|person|serving/i.test(ym[2]) ? ym[2].trim() : 'Portionen',
      ingredients,
      steps: instructions(r.recipeInstructions),
      notes: [],
      image: img,
      source: url ?? null,
    };
  }
  return null;
}

/** Freitext: Zutaten- und Zubereitungsteil anhand von Überschriften erkennen. */
export function recipeFromText(text: string): Partial<Recipe> {
  const lines = text.split('\n').map((l) => l.trim());
  const title = lines.find(Boolean) ?? 'Neues Rezept';
  const iIng = lines.findIndex((l) => /^zutaten\b/i.test(l));
  const iSteps = lines.findIndex((l) => /^(zubereitung|anleitung|so geht'?s)\b/i.test(l));
  let ingLines: string[] = [];
  let stepLines: string[] = [];
  if (iIng >= 0 && iSteps > iIng) {
    ingLines = lines.slice(iIng + 1, iSteps);
    stepLines = lines.slice(iSteps + 1);
  } else {
    for (const l of lines.slice(1)) {
      if (!l) continue;
      const s = splitLine(l);
      (s.amount && l.length < 60 ? ingLines : stepLines).push(l);
    }
  }
  const stepText = stepLines.join('\n').trim();
  const paragraphs = /\n\s*\n/.test(stepText) ? stepText.split(/\n\s*\n/) : stepText.split('\n');
  return {
    title,
    ingredients: textToRows(ingLines.join('\n')),
    steps: paragraphs.map((s) => s.replace(/^\d+[.)]\s*/, '').replace(/\n/g, ' ').trim()).filter(Boolean),
    notes: [],
    category: guessCategory(title),
    tags: [],
  };
}

export default function ImportView() {
  const [url, setUrl] = useState('');
  const [paste, setPaste] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const openDraft = (d: Partial<Recipe>) => {
    setDraft(d);
    go('neu');
  };

  const fromUrl = async () => {
    setError(null);
    setBusy(true);
    try {
      const proxy = await getSetting<string>('proxy', '');
      const target = proxy ? proxy.replace('{url}', encodeURIComponent(url)) : url;
      const res = await fetch(target);
      if (!res.ok) throw new Error(String(res.status));
      const html = await res.text();
      const r = recipeFromHtml(html, url);
      if (!r) throw new Error('kein Rezept');
      openDraft(r);
    } catch (e) {
      setError(
        (e as Error).message === 'kein Rezept'
          ? 'Auf der Seite wurden keine Rezeptdaten gefunden. Kopiere den Rezepttext und füge ihn unten ein.'
          : 'Die Seite lässt sich nicht direkt abrufen (viele Seiten blockieren das). Kopiere stattdessen den Rezepttext oder den Seitenquelltext und füge ihn unten ein.',
      );
    } finally {
      setBusy(false);
    }
  };

  const fromPaste = () => {
    const isHtml = /<html|<script|<\/div>/i.test(paste);
    const r = isHtml ? recipeFromHtml(paste, /^https?:/.test(url) ? url : undefined) : null;
    openDraft(r ?? { ...recipeFromText(paste), source: url || null });
  };

  return (
    <div className="page narrow">
      <header className="page-head">
        <div>
          <h1>Rezept importieren</h1>
          <p className="muted">Das Rezept wird übernommen und als Entwurf geöffnet. Du kannst es vor dem Speichern anpassen.</p>
        </div>
      </header>

      <section className="panel">
        <h2>Von einer Webseite</h2>
        <div className="row gap">
          <input className="grow" type="url" placeholder="https://…" value={url} onChange={(e) => setUrl(e.target.value)} />
          <button className="btn btn-primary" disabled={!/^https?:\/\//.test(url) || busy} onClick={fromUrl}>
            {busy ? 'Lädt …' : 'Abrufen'}
          </button>
        </div>
        {error && <p className="error">{error}</p>}
      </section>

      <section className="panel">
        <h2>Text oder Seitenquelltext einfügen</h2>
        <p className="muted small">
          Rezepttext markieren, kopieren und hier einfügen. Am besten mit den Überschriften „Zutaten“ und „Zubereitung“.
          Alternativ den Seitenquelltext einfügen (im Browser „view-source:“ vor die Adresse setzen), dann werden die Rezeptdaten automatisch erkannt.
        </p>
        <textarea rows={12} value={paste} onChange={(e) => setPaste(e.target.value)} placeholder={'Kartoffelsuppe\n\nZutaten\n1 kg Kartoffeln\n2 Zwiebeln\n\nZubereitung\nKartoffeln schälen …'} />
        <div className="row end">
          <button className="btn btn-primary" disabled={!paste.trim()} onClick={fromPaste}>
            <Icon name="check" size={18} /> Übernehmen
          </button>
        </div>
      </section>
    </div>
  );
}
