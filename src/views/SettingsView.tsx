import { useLiveQuery } from 'dexie-react-hooks';
import { useRef, useState } from 'react';
import { Icon, useToast } from '../components';
import { DEFAULT_AREAS } from '../catalog';
import { db, exportAll, importAll, setSetting, useAreas, useSetting } from '../db';

export default function SettingsView() {
  const areas = useAreas();
  const proxy = useSetting<string>('proxy', '');
  const toast = useToast();
  const fileRef = useRef<HTMLInputElement>(null);
  const [newArea, setNewArea] = useState('');

  const tags = useLiveQuery(async () => {
    const m = new Map<string, number>();
    await db.recipes.each((r) => r.tags.forEach((t) => m.set(t, (m.get(t) ?? 0) + 1)));
    return [...m].sort((a, b) => a[0].localeCompare(b[0], 'de'));
  }, []) ?? [];
  const staples = useLiveQuery(() => db.items.filter((i) => !!i.staple).toArray(), []) ?? [];

  const moveArea = (i: number, d: number) => {
    const a = [...areas];
    const j = i + d;
    if (j < 0 || j >= a.length) return;
    [a[i], a[j]] = [a[j], a[i]];
    setSetting('areas', a);
  };

  const renameTag = async (from: string) => {
    const to = prompt(`Tag „${from}“ umbenennen in:`, from)?.trim();
    if (!to || to === from) return;
    await db.recipes.where('tags').equals(from).modify((r) => {
      r.tags = [...new Set(r.tags.map((t) => (t === from ? to : t)))];
    });
    toast('Tag umbenannt');
  };

  const deleteTag = async (tag: string) => {
    if (!confirm(`Tag „${tag}“ bei allen Rezepten entfernen?`)) return;
    await db.recipes.where('tags').equals(tag).modify((r) => {
      r.tags = r.tags.filter((t) => t !== tag);
    });
  };

  const backup = async () => {
    const blob = new Blob([await exportAll()], { type: 'application/json' });
    const a = document.createElement('a');
    a.href = URL.createObjectURL(blob);
    a.download = `kochbuch-sicherung-${new Date().toISOString().slice(0, 10)}.json`;
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 1000);
  };

  const restore = async (f?: File) => {
    if (!f) return;
    if (!confirm('Alle aktuellen Daten werden durch die Sicherung ersetzt. Fortfahren?')) return;
    try {
      await importAll(await f.text());
      toast('Sicherung wiederhergestellt');
    } catch (e) {
      alert('Import fehlgeschlagen: ' + (e as Error).message);
    }
  };

  return (
    <div className="page narrow settings">
      <header className="page-head">
        <h1>Einstellungen</h1>
      </header>

      <section className="panel">
        <h2>Reihenfolge im Laden</h2>
        <p className="muted small">So sortiert sich die Einkaufsliste. Bringe die Bereiche in die Reihenfolge, in der du durch deinen Laden läufst.</p>
        <ul className="order-list">
          {areas.map((a, i) => (
            <li key={a}>
              <span>{a}</span>
              <div className="row">
                <button className="btn btn-icon btn-icon-outline btn-xs" onClick={() => moveArea(i, -1)} disabled={i === 0} aria-label="Nach oben"><Icon name="up" size={16} /></button>
                <button className="btn btn-icon btn-icon-outline btn-xs" onClick={() => moveArea(i, 1)} disabled={i === areas.length - 1} aria-label="Nach unten"><Icon name="down" size={16} /></button>
                {!DEFAULT_AREAS.includes(a) && (
                  <button className="btn btn-icon btn-icon-outline btn-xs" onClick={() => setSetting('areas', areas.filter((x) => x !== a))} aria-label="Entfernen"><Icon name="x" size={16} /></button>
                )}
              </div>
            </li>
          ))}
        </ul>
        <div className="row gap">
          <input className="grow" placeholder="Neuer Bereich, z. B. Drogerie" value={newArea} onChange={(e) => setNewArea(e.target.value)} />
          <button
            className="btn btn-secondary"
            disabled={!newArea.trim() || areas.includes(newArea.trim())}
            onClick={() => {
              setSetting('areas', [...areas, newArea.trim()]);
              setNewArea('');
            }}
          >
            Hinzufügen
          </button>
        </div>
      </section>

      <section className="panel">
        <h2>Tags</h2>
        <ul className="order-list">
          {tags.map(([t, n]) => (
            <li key={t}>
              <span>{t} <small className="muted">· {n}</small></span>
              <div className="row">
                <button className="btn btn-icon btn-icon-outline btn-xs" onClick={() => renameTag(t)} aria-label="Umbenennen"><Icon name="edit" size={16} /></button>
                <button className="btn btn-icon btn-icon-outline btn-xs" onClick={() => deleteTag(t)} aria-label="Löschen"><Icon name="trash" size={16} /></button>
              </div>
            </li>
          ))}
        </ul>
      </section>

      <section className="panel">
        <h2>Grundvorrat</h2>
        <p className="muted small">Diese Zutaten stehen in der Einkaufsliste separat und sind vorab abgehakt. Weitere legst du direkt in der Einkaufsliste über „⋯“ fest.</p>
        <div className="chips">
          {staples.map((s) => (
            <span key={s.item} className="chip on">
              {s.item}
              <button onClick={() => db.items.put({ ...s, staple: false })} aria-label={`${s.item} entfernen`}><Icon name="x" size={12} /></button>
            </span>
          ))}
        </div>
      </section>

      <section className="panel">
        <h2>Sicherung</h2>
        <p className="muted small">Alle Rezepte, Fotos, Pläne und Einstellungen als Datei speichern – zum Sichern oder um sie auf ein anderes Gerät zu übertragen.</p>
        <div className="row gap wrap">
          <button className="btn btn-secondary" onClick={backup}><Icon name="down" size={18} /> Sicherung herunterladen</button>
          <button className="btn btn-secondary" onClick={() => fileRef.current?.click()}><Icon name="up" size={18} /> Sicherung laden</button>
          <input ref={fileRef} type="file" accept="application/json,.json" hidden onChange={(e) => restore(e.target.files?.[0])} />
        </div>
      </section>

      <section className="panel">
        <h2>Import aus dem Internet</h2>
        <p className="muted small">
          Viele Rezeptseiten erlauben keinen direkten Abruf aus dem Browser. Optional kann ein Abruf-Dienst (CORS-Proxy) eingetragen werden;
          <code>{'{url}'}</code> wird durch die Rezeptadresse ersetzt. Die Adresse der Seite wird dann über diesen Dienst geladen.
        </p>
        <input
          placeholder="z. B. https://mein-proxy.example/?url={url}"
          value={proxy}
          onChange={(e) => setSetting('proxy', e.target.value)}
        />
      </section>
    </div>
  );
}
