import { useEffect } from 'react';
import { Icon, useRoute } from './components';
import ImportView from './views/ImportView';
import PlanView from './views/PlanView';
import RecipeDetail from './views/RecipeDetail';
import RecipeEdit from './views/RecipeEdit';
import RecipeList from './views/RecipeList';
import SettingsView from './views/SettingsView';
import ShoppingView from './views/ShoppingView';

const TABS = [
  { path: '', label: 'Rezepte', icon: 'book' },
  { path: 'plan', label: 'Wochenplan', icon: 'calendar' },
  { path: 'einkauf', label: 'Einkauf', icon: 'cart' },
  { path: 'einstellungen', label: 'Einstellungen', icon: 'settings' },
];

export default function App() {
  const route = useRoute();
  const [head, a, b] = route;

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [route.join('/')]);

  let view;
  if (head === 'rezept' && a && b === 'bearbeiten') view = <RecipeEdit id={a} />;
  else if (head === 'rezept' && a) view = <RecipeDetail id={a} />;
  else if (head === 'neu') view = <RecipeEdit />;
  else if (head === 'import') view = <ImportView />;
  else if (head === 'plan') view = <PlanView />;
  else if (head === 'einkauf') view = <ShoppingView />;
  else if (head === 'einstellungen') view = <SettingsView />;
  else view = <RecipeList />;

  const active = head === 'rezept' || head === 'neu' || head === 'import' ? '' : head ?? '';

  return (
    <div className="app">
      <nav className="nav">
        <a className="brand" href="#/">
          <span className="brand-mark"><Icon name="chef" size={20} /></span>
          Kochbuch
        </a>
        <div className="nav-links">
          {TABS.map((t) => (
            <a key={t.path} href={'#/' + t.path} className={'nav-link' + (active === t.path ? ' active' : '')}>
              <Icon name={t.icon} size={22} />
              <span>{t.label}</span>
            </a>
          ))}
        </div>
      </nav>
      <main className="main">{view}</main>
    </div>
  );
}
