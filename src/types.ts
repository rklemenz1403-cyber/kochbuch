export interface IngredientRow {
  group: string | null;
  amount: string;
  name: string;
}

export interface Note {
  label: string;
  text: string;
}

export interface Recipe {
  id: string;
  title: string;
  subtitle: string | null;
  /** feste Kategorie, siehe categories.ts */
  category?: string;
  /** freie Tags, z. B. die Küche */
  tags: string[];
  time: string | null;
  difficulty: string | null;
  servings: number;
  servingsUnit: string;
  image: string | null; // Pfad zu mitgeliefertem Bild
  imageBlob?: Blob | null; // eigenes Foto
  ingredients: IngredientRow[];
  steps: string[];
  notes: Note[];
  source?: string | null;
  /** passende Rezepte, z. B. eine Soße („Dazu passt“) */
  related?: string[];
  favorite?: boolean;
  createdAt?: number;
  updatedAt?: number;
}

export interface PlanEntry {
  id?: number;
  date: string; // YYYY-MM-DD
  recipeId: string | null;
  text: string | null;
  servings: number;
  order: number;
}

export interface ItemInfo {
  item: string;
  area?: string;
  staple?: boolean;
}

export interface ExtraItem {
  id?: number;
  week: string; // Montag YYYY-MM-DD
  text: string;
  area: string;
}

export interface CheckState {
  key: string; // `${week}|${item}`
  checked: boolean;
}

export interface Setting {
  key: string;
  value: unknown;
}
