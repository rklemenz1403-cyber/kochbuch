import { useLiveQuery } from 'dexie-react-hooks';
import { useEffect, useMemo, useRef, useState } from 'react';
import { go, Icon, useToast } from '../components';
import { categoryOf, CATEGORIES, CATEGORY_TAGS, guessCategory } from '../categories';
import { db, newId } from '../db';
import { splitLine } from '../ingredients';
import type { IngredientRow, Note, Recipe } from '../types';

/** Vom Import vorbereiteter Entwurf */
let pendingDraft: Partial<Recipe> | null = null;
export function setDraft(d: Partial<Recipe>) {
  pendingDraft = d;
}

export function rowsToText(rows: IngredientRow[]): string {
  const out: string[] = [];
  let group: string | null = null;
  for (const r of rows) {
    if (r.group !== group) {
      if (r.group) out.push((out.length ? '\n' : '') + '# ' + r.group);
      group = r.group;
    }
    out.push([r.amount, r.name].filter(Boolean).join(' '));
  }
  return out.join('\n');
}

export function textToRows(text: string): IngredientRow[] {
  let group: string | null = null;
  const rows: IngredientRow[] = [];
  for (const raw of text.split('\n')) {
    const line = raw.trim();
    if (!line) continue;
    const g = line.match(/^#+\s*(.+?):?$/) ?? line.match(/^(?:für |zum )?(.+):$/i);
    if (g) {
      group = g[1].trim();
      continue;
    }
    const row = splitLine(line);
    // „Salz, Pfeffer“ → zwei Zeilen, damit beide auf der Einkaufsliste landen
    if (!row.amount && !/\d|:/.test(row.name) && /, | und /.test(row.name)) {
      for (const part of row.name.split(/, | und /)) if (part.trim()) rows.push({ group, amount: '', name: part.trim() });
    } else rows.push({ group, ...row });
  }
  return rows;
}

function notesToText(notes: Note[]): string {
  return notes.map((n) => `${n.label}: ${n.text}`).join('\n\n');
}

function textToNotes(text: string): Note[] {
  return text
    .split(/\n\s*\n/)
    .map((p) => p.trim())
    .filter(Boolean)
    .map((p) => {
      const m = p.match(/^(Tipp|Variante|Hinweis|Haltbarkeit|Notiz|[A-ZÄÖÜ][\wäöüß]{2,15}):\s*([\s\S]+)$/);
      return m ? { label: m[1], text: m[2].trim() } : { label: 'Notiz', text: p };
    });
}

export async function resizeImage(file: Blob, max = 1200): Promise<Blob> {
  const bmp = await createImageBitmap(file);
  const s = Math.min(1, max / Math.max(bmp.width, bmp.height));
  const c = document.createElement('canvas');
  c.width = Math.round(bmp.width * s);
  c.height = Math.round(bmp.height * s);
  c.getContext('2d')!.drawImage(bmp, 0, 0, c.width, c.height);
  return new Promise((res) => c.toBlob((b) => res(b!), 'image/jpeg', 0.82));
}

export default function RecipeEdit({ id }: { id?: string }) {
  const existing = useLiveQuery<Recipe | null | undefined>(async () => (id ? db.recipes.get(id) : null), [id]);
  const [draft] = useState(() => (!id ? pendingDraft : null));
  useEffect(() => {
    pendingDraft = null;
  }, []);
  if (id && existing === undefined) return <div className="page" />;
  if (id && !existing) return <div className="page empty"><p>Rezept nicht gefunden.</p></div>;
  return <Editor key={id ?? 'neu'} initial={existing ?? draft ?? {}} isNew={!id} />;
}

function Editor({ initial, isNew }: { initial: Partial<Recipe>; isNew: boolean }) {
  const allTags = useLiveQuery(async () => {
    const s = new Set<string>();
    await db.recipes.each((r) => r.tags.forEach((t) => !CATEGORY_TAGS.has(t) && s.add(t)));
    return [...s].sort((a, b) => a.localeCompare(b, 'de'));
  }, []) ?? [];
  const others = useLiveQuery(async () => (await db.recipes.toArray()).filter((r) => r.id !== initial.id), [initial.id]) ?? [];
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);

  const [title, setTitle] = useState(initial.title ?? '');
  const [subtitle, setSubtitle] = useState(initial.subtitle ?? '');
  const [category, setCategory] = useState(() =>
    initial.title ? categoryOf({ tags: [], subtitle: null, ...initial } as Recipe) : guessCategory((initial.tags ?? []).join(' ')),
  );
  const [tags, setTags] = useState<string[]>((initial.tags ?? []).filter((t) => !CATEGORY_TAGS.has(t)));
  const [related, setRelated] = useState<string[]>(initial.related ?? []);
  const [tagInput, setTagInput] = useState('');
  const [time, setTime] = useState(initial.time ?? '');
  const [difficulty, setDifficulty] = useState(initial.difficulty ?? '');
  const [servings, setServings] = useState(initial.servings ?? 4);
  const [servingsUnit, setServingsUnit] = useState(initial.servingsUnit ?? 'Portionen');
  const [ingText, setIngText] = useState(rowsToText(initial.ingredients ?? []));
  const [stepText, setStepText] = useState((initial.steps ?? []).join('\n\n'));
  const [noteText, setNoteText] = useState(notesToText(initial.notes ?? []));
  const [source, setSource] = useState(initial.source ?? '');
  const [image, setImage] = useState<string | null>(initial.image ?? null);
  const [imageBlob, setImageBlob] = useState<Blob | null>(initial.imageBlob ?? null);

  const preview = useMemo(() => (imageBlob ? URL.createObjectURL(imageBlob) : image), [imageBlob, image]);
  useEffect(() => () => {
    if (imageBlob && preview) URL.revokeObjectURL(preview);
  }, [preview, imageBlob]);

  const addTag = (t: string) => {
    const v = t.trim().replace(/,$/, '');
    if (v && !tags.includes(v)) setTags([...tags, v]);
    setTagInput('');
  };

  const onFile = async (f: File | undefined) => {
    if (!f) return;
    setImageBlob(await resizeImage(f));
    setImage(null);
  };

  const save = async () => {
    if (!title.trim()) {
      toast('Bitte einen Titel eingeben');
      return;
    }
    const pendingTag = tagInput.trim();
    const steps = stepText
      .split(/\n\s*\n|\n(?=\d+[.)]\s)/)
      .map((s) => s.replace(/^\d+[.)]\s*/, '').trim())
      .filter(Boolean);
    const rec: Recipe = {
      id: initial.id ?? newId(title),
      title: title.trim(),
      subtitle: subtitle.trim() || null,
      category,
      tags: pendingTag && !tags.includes(pendingTag) ? [...tags, pendingTag] : tags,
      time: time.trim() || null,
      difficulty: difficulty || null,
      servings: Math.max(1, servings),
      servingsUnit: servingsUnit.trim() || 'Portionen',
      image,
      imageBlob,
      ingredients: textToRows(ingText),
      steps: steps.length > 1 ? steps : stepText.split('\n').map((s) => s.trim()).filter(Boolean),
      notes: textToNotes(noteText),
      source: source.trim() || null,
      related: related.filter((x) => others.some((o) => o.id === x)),
      favorite: initial.favorite ?? false,
      createdAt: initial.createdAt ?? Date.now(),
      updatedAt: Date.now(),
    };
    await db.recipes.put(rec);
    toast(isNew ? 'Rezept angelegt' : 'Gespeichert');
    location.replace('#/rezept/' + encodeURIComponent(rec.id));
  };

  const suggestions = allTags.filter((t) => !tags.includes(t) && t.toLowerCase().includes(tagInput.toLowerCase()));

  return (
    <div className="page edit">
      <header className="page-head">
        <h1>{isNew ? 'Neues Rezept' : 'Rezept bearbeiten'}</h1>
        <div className="head-actions">
          <button className="btn btn-tertiary" onClick={() => (isNew ? go('') : history.back())}>Abbrechen</button>
          <button className="btn btn-primary" onClick={save}>
            <Icon name="check" size={18} /> Speichern
          </button>
        </div>
      </header>

      <div className="edit-grid">
        <div className="field-col">
          <label className="field">
            <span>Titel</span>
            <input value={title} onChange={(e) => setTitle(e.target.value)} placeholder="z. B. Linsensuppe" autoFocus={isNew} />
          </label>
          <label className="field">
            <span>Untertitel</span>
            <input value={subtitle} onChange={(e) => setSubtitle(e.target.value)} placeholder="Kurze Beschreibung (optional)" />
          </label>

          <label className="field">
            <span>Kategorie</span>
            <select value={category} onChange={(e) => setCategory(e.target.value)}>
              {CATEGORIES.map((c) => (
                <option key={c}>{c}</option>
              ))}
            </select>
          </label>

          <div className="field">
            <span>Tags <small className="muted">– z. B. die Küche: Italienisch, Asiatisch …</small></span>
            <div className="tag-input">
              {tags.map((t) => (
                <span key={t} className="chip on">
                  {t}
                  <button onClick={() => setTags(tags.filter((x) => x !== t))} aria-label={`${t} entfernen`}>
                    <Icon name="x" size={12} />
                  </button>
                </span>
              ))}
              <input
                value={tagInput}
                onChange={(e) => (e.target.value.endsWith(',') ? addTag(e.target.value) : setTagInput(e.target.value))}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    addTag(tagInput);
                  } else if (e.key === 'Backspace' && !tagInput && tags.length) setTags(tags.slice(0, -1));
                }}
                placeholder={tags.length ? '' : 'Tag eingeben und Enter drücken'}
              />
            </div>
            {tagInput && suggestions.length > 0 && (
              <div className="chips compact">
                {suggestions.slice(0, 8).map((t) => (
                  <button key={t} className="chip" onClick={() => addTag(t)}>{t}</button>
                ))}
              </div>
            )}
            {!tagInput && (
              <div className="chips compact">
                {allTags.filter((t) => !tags.includes(t)).slice(0, 12).map((t) => (
                  <button key={t} className="chip ghost" onClick={() => addTag(t)}>+ {t}</button>
                ))}
              </div>
            )}
          </div>

          <div className="row gap wrap">
            <label className="field grow">
              <span>Zeit</span>
              <input value={time} onChange={(e) => setTime(e.target.value)} placeholder="z. B. 45 Min." />
            </label>
            <label className="field grow">
              <span>Schwierigkeit</span>
              <select value={difficulty} onChange={(e) => setDifficulty(e.target.value)}>
                <option value="">–</option>
                <option>Einfach</option>
                <option>Mittel</option>
                <option>Anspruchsvoll</option>
              </select>
            </label>
          </div>
          <div className="row gap wrap">
            <label className="field" style={{ width: 110 }}>
              <span>Menge</span>
              <input type="number" min={1} value={servings} onChange={(e) => setServings(Number(e.target.value))} />
            </label>
            <label className="field grow">
              <span>Einheit</span>
              <input value={servingsUnit} onChange={(e) => setServingsUnit(e.target.value)} placeholder="Portionen, Stück …" />
            </label>
          </div>

          <div className="field">
            <span>Foto</span>
            <div className="img-edit">
              {preview ? <img src={preview} alt="" /> : <div className="placeholder"><Icon name="image" size={32} /></div>}
              <div className="col gap">
                <button className="btn btn-secondary btn-s" onClick={() => fileRef.current?.click()}>
                  <Icon name="image" size={16} /> {preview ? 'Foto ändern' : 'Foto wählen'}
                </button>
                {preview && (
                  <button className="btn btn-tertiary btn-s" onClick={() => { setImage(null); setImageBlob(null); }}>
                    Entfernen
                  </button>
                )}
              </div>
              <input ref={fileRef} type="file" accept="image/*" hidden onChange={(e) => onFile(e.target.files?.[0])} />
            </div>
          </div>
          <div className="field">
            <span>Dazu passt <small className="muted">– z. B. eine Soße oder Beilage</small></span>
            {related.length > 0 && (
              <div className="chips compact">
                {related.map((rid) => (
                  <span key={rid} className="chip on">
                    {others.find((o) => o.id === rid)?.title ?? rid}
                    <button onClick={() => setRelated(related.filter((x) => x !== rid))} aria-label="Verknüpfung entfernen">
                      <Icon name="x" size={12} />
                    </button>
                  </span>
                ))}
              </div>
            )}
            <select value="" onChange={(e) => e.target.value && setRelated([...related, e.target.value])}>
              <option value="">Rezept hinzufügen …</option>
              {CATEGORIES.map((c) => {
                const list = others
                  .filter((o) => categoryOf(o) === c && !related.includes(o.id))
                  .sort((a, b) => a.title.localeCompare(b.title, 'de'));
                return list.length ? (
                  <optgroup key={c} label={c}>
                    {list.map((o) => (
                      <option key={o.id} value={o.id}>{o.title}</option>
                    ))}
                  </optgroup>
                ) : null;
              })}
            </select>
          </div>
          <label className="field">
            <span>Quelle</span>
            <input value={source} onChange={(e) => setSource(e.target.value)} placeholder="Link oder Buch (optional)" />
          </label>
        </div>

        <div className="field-col">
          <label className="field">
            <span>Zutaten <small className="muted">– eine pro Zeile, z. B. „250 g Mehl“. Gruppen mit „# Teig“.</small></span>
            <textarea rows={12} value={ingText} onChange={(e) => setIngText(e.target.value)} placeholder={'# Teig\n250 g Mehl\n1 Prise Salz\n\n# Füllung\n2 Zwiebeln'} />
          </label>
          <label className="field">
            <span>Zubereitung <small className="muted">– ein Schritt pro Absatz</small></span>
            <textarea rows={12} value={stepText} onChange={(e) => setStepText(e.target.value)} placeholder={'Zwiebeln würfeln und anschwitzen.\n\nMehl einrühren …'} />
          </label>
          <label className="field">
            <span>Tipps &amp; Notizen <small className="muted">– z. B. „Tipp: …“</small></span>
            <textarea rows={4} value={noteText} onChange={(e) => setNoteText(e.target.value)} />
          </label>
        </div>
      </div>
    </div>
  );
}
