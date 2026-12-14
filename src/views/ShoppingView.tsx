import { useLiveQuery } from 'dexie-react-hooks';
import { useMemo, useState } from 'react';
import { Icon, Modal, useToast } from '../components';
import { fmtWeek, weekNumber } from '../dates';
import { db, useAreas } from '../db';
import { copyText, listToPdf, listToText, shareText, type ListExport } from '../export';
import { buildShoppingList, fmtAmounts, groupByArea, type ShopLine } from '../shopping';
import { usePlanWeek, useWeek, WeekSwitch } from './PlanView';

export default function ShoppingView() {
  const [week, setWeek] = useWeek();
  const entries = usePlanWeek(week);
  const areas = useAreas();
  const recipes = useLiveQuery(() => db.recipes.toArray(), []) ?? [];
  const infos = useLiveQuery(() => db.items.toArray(), []) ?? [];
  const extras = useLiveQuery(() => db.extras.where('week').equals(week).toArray(), [week]) ?? [];
  const checks = useLiveQuery(() => db.checks.where('key').startsWith(week + '|').toArray(), [week]) ?? [];
  const [editing, setEditing] = useState<ShopLine | null>(null);
  const [newText, setNewText] = useState('');
  const [newArea, setNewArea] = useState('Sonstiges');
  const toast = useToast();

  const byId = useMemo(() => new Map(recipes.map((r) => [r.id, r])), [recipes]);
  const infoMap = useMemo(() => new Map(infos.map((i) => [i.item, i])), [infos]);
  const checkMap = useMemo(() => new Map(checks.map((c) => [c.key, c.checked])), [checks]);

  const lines = useMemo(
    () => buildShoppingList(entries, byId, infoMap, extras),
    [entries, byId, infoMap, extras],
  );
  const isChecked = (l: ShopLine) => checkMap.get(`${week}|${l.key}`) ?? l.staple;
  const toggle = (l: ShopLine) => db.checks.put({ key: `${week}|${l.key}`, checked: !isChecked(l) });

  const main = lines.filter((l) => !l.staple);
  const staples = lines.filter((l) => l.staple);
  const sections = groupByArea(main, areas);
  const open = lines.filter((l) => !isChecked(l));
  const dishes = entries
    .filter((e) => e.recipeId && byId.has(e.recipeId))
    .map((e) => byId.get(e.recipeId!)!.title);

  const exportData = (): ListExport => ({
    title: `Einkaufsliste KW ${weekNumber(week)}`,
    subtitle: fmtWeek(week),
    dishes: [...new Set(dishes)],
    sections: groupByArea(open, areas),
  });

  const share = async () => {
    const x = exportData();
    const res = await shareText(x.title, listToText(x));
    if (res === 'copied') toast('Liste kopiert – in Google Notizen einfügen');
  };

  const addExtra = async () => {
    if (!newText.trim()) return;
    await db.extras.add({ week, text: newText.trim(), area: newArea });
    setNewText('');
  };

  return (
    <div className="page shop">
      <header className="page-head">
        <div>
          <h1>Einkaufsliste</h1>
          <p className="muted">
            {lines.length ? `${open.length} von ${lines.length} Artikeln offen` : 'Leer – plane zuerst Gerichte im Wochenplan'}
          </p>
        </div>
        <div className="head-actions wrap">
          <button className="btn btn-primary" onClick={share} disabled={!open.length}>
            <Icon name="share" size={18} /> Google Notizen
          </button>
          <button className="btn btn-secondary" onClick={() => listToPdf(exportData(), `Einkaufsliste-KW${weekNumber(week)}.pdf`)} disabled={!open.length}>
            <Icon name="pdf" size={18} /> PDF
          </button>
          <button
            className="btn btn-secondary"
            onClick={async () => {
              await copyText(listToText(exportData()));
              toast('Liste kopiert');
            }}
            disabled={!open.length}
          >
            <Icon name="copy" size={18} /> Kopieren
          </button>
        </div>
      </header>
      <WeekSwitch week={week} setWeek={setWeek} />

      {dishes.length > 0 && (
        <p className="dishes muted small">
          <strong>Für:</strong> {[...new Set(dishes)].join(' · ')}
        </p>
      )}

      <div className="add-extra">
        <input
          className="grow"
          placeholder="Etwas ergänzen, z. B. Spülmittel"
          value={newText}
          onChange={(e) => setNewText(e.target.value)}
          onKeyDown={(e) => e.key === 'Enter' && addExtra()}
        />
        <select value={newArea} onChange={(e) => setNewArea(e.target.value)} aria-label="Bereich">
          {areas.map((a) => (
            <option key={a}>{a}</option>
          ))}
        </select>
        <button className="btn btn-secondary" onClick={addExtra} disabled={!newText.trim()}>
          <Icon name="plus" size={18} />
        </button>
      </div>

      <div className="sections">
        {sections.map((s) => (
          <section key={s.area} className="shop-section">
            <h2>{s.area}</h2>
            <ul>
              {[...s.lines].sort((a, b) => Number(isChecked(a)) - Number(isChecked(b))).map((l) => (
                <Line key={l.key} l={l} checked={isChecked(l)} onToggle={() => toggle(l)} onEdit={() => setEditing(l)} />
              ))}
            </ul>
          </section>
        ))}
        {staples.length > 0 && (
          <section className="shop-section staples">
            <h2>Grundvorrat</h2>
            <p className="muted small">Hast du normalerweise da. Haken entfernen, wenn es auf die Liste soll.</p>
            <ul>
              {staples.map((l) => (
                <Line key={l.key} l={l} checked={isChecked(l)} onToggle={() => toggle(l)} onEdit={() => setEditing(l)} />
              ))}
            </ul>
          </section>
        )}
      </div>

      {editing && <ItemEditor line={editing} areas={areas} onClose={() => setEditing(null)} />}
    </div>
  );
}

function Line({ l, checked, onToggle, onEdit }: { l: ShopLine; checked: boolean; onToggle: () => void; onEdit: () => void }) {
  const amt = fmtAmounts(l);
  return (
    <li className={checked ? 'done' : ''}>
      <button className="check" onClick={onToggle} aria-pressed={checked} aria-label={l.item}>
        {checked && <Icon name="check" size={14} />}
      </button>
      <div className="line-main" onClick={onToggle}>
        <span className="line-name">{l.item}</span>
        {l.sources.length > 0 && <span className="line-src">{l.sources.join(', ')}</span>}
      </div>
      {amt && <span className="line-amt">{amt}</span>}
      <button className="btn btn-icon btn-icon-outline btn-xs" onClick={onEdit} aria-label="Bereich ändern">
        <Icon name="more" size={18} />
      </button>
    </li>
  );
}

function ItemEditor({ line, areas, onClose }: { line: ShopLine; areas: string[]; onClose: () => void }) {
  const info = useLiveQuery(() => db.items.get(line.item), [line.item]);

  if (line.extraId !== undefined) {
    return (
      <Modal title={line.item} onClose={onClose}>
        <div className="area-list">
          {areas.map((a) => (
            <button key={a} className={'area-opt' + (a === line.area ? ' on' : '')} onClick={() => { db.extras.update(line.extraId!, { area: a }); onClose(); }}>
              {a}
            </button>
          ))}
        </div>
        <button className="btn btn-danger btn-s" onClick={() => { db.extras.delete(line.extraId!); onClose(); }}>
          <Icon name="trash" size={16} /> Entfernen
        </button>
      </Modal>
    );
  }

  const setArea = async (area: string) => {
    await db.items.put({ ...(info ?? { item: line.item }), area });
    onClose();
  };
  const staple = !!info?.staple;

  return (
    <Modal title={line.item} onClose={onClose}>
      <p className="muted small">Wo findest du das im Laden? Die Zuordnung gilt ab jetzt für alle Wochen.</p>
      <div className="area-list">
        {areas.map((a) => (
          <button key={a} className={'area-opt' + (a === line.area ? ' on' : '')} onClick={() => setArea(a)}>
            {a}
          </button>
        ))}
      </div>
      <label className="toggle">
        <input type="checkbox" checked={staple} onChange={() => db.items.put({ ...(info ?? { item: line.item }), staple: !staple })} />
        <span>Grundvorrat – habe ich normalerweise immer da</span>
      </label>
    </Modal>
  );
}
