import { useState } from 'react';
import { Icon, Modal, Stepper, useToast } from '../components';
import { addDays, fmtDay, fmtWeek, mondayOf, today, WEEKDAYS, weekDays } from '../dates';
import { db, setSetting, useSetting } from '../db';
import type { Recipe } from '../types';

export async function addToPlan(date: string, recipeId: string | null, servings: number, text: string | null = null) {
  const count = await db.plan.where('date').equals(date).count();
  await db.plan.add({ date, recipeId, text, servings, order: count });
}

export default function AddToPlan({ recipe, servings: initial, onClose }: { recipe: Recipe; servings: number; onClose: () => void }) {
  const planWeek = useSetting<string>('week', mondayOf(new Date()));
  const [week, setWeek] = useState(planWeek);
  const [servings, setServings] = useState(initial);
  const toast = useToast();
  const t = today();

  const pick = async (date: string) => {
    await addToPlan(date, recipe.id, servings);
    await setSetting('week', week);
    toast(`${recipe.title} → ${WEEKDAYS[weekDays(week).indexOf(date)]}, ${fmtDay(date)}`);
    onClose();
  };

  return (
    <Modal title="Zum Wochenplan hinzufügen" onClose={onClose}>
      <div className="week-switch">
        <button className="btn btn-icon btn-icon-outline btn-s" onClick={() => setWeek(addDays(week, -7))} aria-label="Vorige Woche">
          <Icon name="left" />
        </button>
        <strong>{fmtWeek(week)}</strong>
        <button className="btn btn-icon btn-icon-outline btn-s" onClick={() => setWeek(addDays(week, 7))} aria-label="Nächste Woche">
          <Icon name="right" />
        </button>
      </div>
      <div className="row between" style={{ margin: '12px 0 16px' }}>
        <span className="muted">{recipe.servingsUnit === 'Portionen' ? 'Portionen' : recipe.servingsUnit}</span>
        <Stepper value={servings} onChange={setServings} />
      </div>
      <div className="day-pick">
        {weekDays(week).map((d, i) => (
          <button key={d} className={'day-btn' + (d === t ? ' today' : '')} onClick={() => pick(d)}>
            <span>{WEEKDAYS[i]}</span>
            <small>{fmtDay(d)}</small>
          </button>
        ))}
      </div>
    </Modal>
  );
}
