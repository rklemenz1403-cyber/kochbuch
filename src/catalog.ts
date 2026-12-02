// Zutaten-Stamm: jede Zutatenzeile wird auf einen Einkaufsartikel abgebildet,
// damit gleiche Zutaten zusammengerechnet und nach Ort im Laden sortiert werden.

export const DEFAULT_AREAS = [
  'Obst & Gemüse',
  'Brot & Backwaren',
  'Fleisch & Wurst',
  'Kühlregal',
  'Tiefkühl',
  'Vorratsschrank',
  'Gewürze & Backen',
  'Getränke',
  'Sonstiges',
];

export const DEFAULT_STAPLES = ['Salz', 'Pfeffer', 'Öl', 'Olivenöl', 'Zucker'];

type Entry = [item: string, area: string, patterns: string];

// patterns: durch | getrennte reguläre Ausdrücke (kleingeschrieben).
// Bei mehreren Treffern gewinnt der früheste, bei Gleichstand der längste.
const O = 'Obst & Gemüse', B = 'Brot & Backwaren', F = 'Fleisch & Wurst', K = 'Kühlregal',
  T = 'Tiefkühl', V = 'Vorratsschrank', G = 'Gewürze & Backen', D = 'Getränke', S = 'Sonstiges';

const ENTRIES: Entry[] = [
  // Obst & Gemüse
  ['Avocado', O, 'avocado'],
  ['Limette', O, 'limette'],
  ['Zitrone', O, 'zitrone(?!nsaft)|zitronenschale'],
  ['Tomaten', O, 'tomate'],
  ['Zwiebeln', O, 'zwiebel'],
  ['Rote Zwiebeln', O, 'rote zwiebel'],
  ['Frühlingszwiebeln', O, 'frühlingszwiebel|lauchzwiebel'],
  ['Schalotten', O, 'schalotte'],
  ['Knoblauch', O, 'knoblauch'],
  ['Chilischoten', O, 'chili(schote)?\\b|chilischote'],
  ['Ingwer', O, 'ingwer'],
  ['Koriander (frisch)', O, 'koriander'],
  ['Basilikum', O, 'basilikum'],
  ['Thai-Basilikum', O, 'thai-basilikum'],
  ['Petersilie', O, 'petersilie'],
  ['Dill', O, 'dill'],
  ['Minze', O, 'minze'],
  ['Schnittlauch', O, 'schnittlauch'],
  ['Thymian (frisch)', O, 'thymian'],
  ['Rosmarin', O, 'rosmarin'],
  ['Chinakohl', O, 'chinakohl'],
  ['Weißkohl', O, 'weißkohl'],
  ['Pak Choi', O, 'pak choi'],
  ['Paprika', O, 'paprika'],
  ['Hokkaido-Kürbis', O, 'kürbis(?!kern)'],
  ['Sojasprossen', O, 'sojasprossen'],
  ['Champignons', O, 'champignon'],
  ['Möhren', O, 'möhre|karotte'],
  ['Lauch', O, 'lauch'],
  ['Staudensellerie', O, 'sellerie'],
  ['Kartoffeln', O, 'kartoffel(?!chips)'],
  ['Salatgurke', O, 'salatgurke|\\bgurke|gurkenscheiben'],
  ['Eisbergsalat', O, 'eisbergsalat|römersalat'],
  ['Salat', O, '\\bsalat\\b|salatblätter'],
  ['Rucola', O, 'rauke|rucola'],
  ['Äpfel', O, 'äpfel|\\bapfel\\b'],
  ['Beeren oder Bananen', O, 'beeren'],
  ['Bananen', O, 'banane'],
  ['Zucchini', O, 'zucchini'],
  ['Aubergine', O, 'aubergine'],
  ['Brokkoli', O, 'brokkoli'],
  ['Blumenkohl', O, 'blumenkohl'],
  ['Spinat', O, 'spinat'],
  ['Süßkartoffeln', O, 'süßkartoffel'],
  ['Radieschen', O, 'radieschen'],
  ['Pilze', O, '\\bpilze'],

  // Brot & Backwaren
  ['Ciabatta', B, 'ciabatta'],
  ['Baguette', B, 'baguette'],
  ['Toastbrot', B, 'toast(brot)?\\b|sandwichtoast|toastbrot'],
  ['Brot', B, '\\bbrot\\b'],
  ['Pitabrot', B, 'pitabrot'],
  ['Fladenbrot', B, 'fladenbrot'],
  ['Burgerbrötchen', B, 'burgerbrötchen|brioche-buns'],

  // Fleisch & Wurst
  ['Hackfleisch', F, 'hackfleisch|\\bhack\\b'],
  ['Schweinehackfleisch', F, 'schweinehackfleisch'],
  ['Hähnchenbrust', F, 'hähnchenbrust'],
  ['Putenbrust (Aufschnitt)', F, 'putenbrust'],
  ['Rinderfilet', F, 'rinderfilet'],
  ['Rindergulasch', F, 'rindergulasch'],
  ['Schweinefilet', F, 'schweinefilet'],
  ['Schweinenacken', F, 'schweinenacken'],
  ['Schweinegyros', F, 'schweinegyros'],
  ['Speck (gewürfelt)', F, 'speck'],
  ['Bacon', F, 'bacon|frühstücksspeck'],
  ['Guanciale / Pancetta', F, 'guanciale'],
  ['Kochschinken', F, 'kochschinken'],
  ['Schwarzwälder Schinken', F, 'schwarzwälder schinken'],
  ['Salami', F, 'salami'],
  ['Bratwurst', F, 'bratwürst|bratwurst'],
  ['Fleischwurst', F, 'fleischwurst'],
  ['Hähnchenschenkel', F, 'hähnchenschenkel|hähnchenkeule'],
  ['Lachs', F, 'lachs'],
  ['Garnelen', T, 'garnelen'],

  // Kühlregal
  ['Eier', K, '\\bei\\b|\\beier\\b|eigelb'],
  ['Butter', K, 'butter(?!schmalz|kek)'],
  ['Butterschmalz', K, 'butterschmalz|\\bschmalz'],
  ['Sahne', K, 'sahne|schlagsahne'],
  ['Saure Sahne', K, 'saure sahne|sour cream'],
  ['Crème fraîche', K, 'crème fraîche'],
  ['Schmand', K, 'schmand'],
  ['Milch', K, 'milch'],
  ['Joghurt', K, 'joghurt'],
  ['Magerquark', K, 'quark'],
  ['Mascarpone', K, 'mascarpone'],
  ['Feta', K, 'feta'],
  ['Mozzarella', K, 'mozzarella'],
  ['Parmesan', K, 'parmesan'],
  ['Pecorino', K, 'pecorino'],
  ['Gouda', K, 'gouda'],
  ['Emmentaler', K, 'emmentaler'],
  ['Gruyère', K, 'gruyère'],
  ['Bergkäse', K, 'bergkäse'],
  ['Cheddar', K, 'cheddar'],
  ['Reibekäse', K, 'geriebener käse'],
  ['Käse (Scheiben)', K, '\\bkäse\\b'],
  ['Frische Hefe', K, 'frische hefe'],
  ['Spätzle', K, 'spätzle'],
  ['Hummus', K, 'hummus'],
  ['Guacamole', K, 'guacamole'],
  ['Weizentortillas', K, 'tortilla(?!-chips)'],
  ['Frischkäse', K, 'frischkäse'],
  ['Tofu', K, 'tofu'],

  // Tiefkühl
  ['Erbsen (TK)', T, 'erbsen'],

  // Vorratsschrank
  ['Spaghetti', V, 'spaghetti'],
  ['Rigatoni', V, 'rigatoni'],
  ['Hörnchennudeln', V, 'hörnchennudeln'],
  ['Lasagneplatten', V, 'lasagneplatten'],
  ['Reisbandnudeln', V, 'reisbandnudeln'],
  ['Ramen-Nudeln', V, 'ramen-'],
  ['Eiernudeln (Wok)', V, 'eiernudeln'],
  ['Reis', V, '\\breis\\b'],
  ['Langkornreis', V, 'langkornreis'],
  ['Risottoreis', V, 'risottoreis'],
  ['Kichererbsen (getrocknet)', V, 'kichererbsen'],
  ['Linsen', V, 'linsen'],
  ['Nudeln', V, 'nudeln|pasta|penne|tagliatelle|fusilli'],
  ['Kokosmilch', V, 'kokosmilch'],
  ['Honig', V, 'honig'],
  ['Ketchup', V, 'ketchup'],
  ['Kidneybohnen (Dose)', V, 'kidneybohnen'],
  ['Mais (Dose)', V, '\\bmais\\b'],
  ['Tomaten (Dose)', V, 'gehackte tomaten|stückige tomaten'],
  ['Passierte Tomaten', V, 'passierte tomaten'],
  ['Tomatenmark', V, 'tomatenmark'],
  ['Tomatensuppe', V, 'tomatensuppe'],
  ['Weinblätter (eingelegt)', V, 'weinblätter'],
  ['Oliven', V, 'oliven(?!öl)'],
  ['Gewürzgurken', V, 'gewürzgurke'],
  ['Gemüsebrühe', V, 'gemüsebrühe|gemüse- oder rinderbrühe|\\bbrühe'],
  ['Rinderbrühe', V, 'rinderbrühe|fleischbrühe'],
  ['Hühnerbrühe', V, 'hühnerbrühe'],
  ['Öl', V, '\\böl\\b|sonnenblumenöl|rapsöl'],
  ['Olivenöl', V, 'olivenöl'],
  ['Sesamöl', V, 'sesamöl'],
  ['Kürbiskernöl', V, 'kürbiskernöl'],
  ['Essig', V, 'essig'],
  ['Reisessig', V, 'reisessig'],
  ['Balsamico', V, 'balsamico'],
  ['Sojasauce', V, 'sojasauce'],
  ['Fischsauce', V, 'fischsauce'],
  ['Misopaste', V, 'misopaste'],
  ['Mirin', V, 'mirin'],
  ['Chilisauce', V, 'chilisauce'],
  ['BBQ-Sauce', V, 'bbq-sauce'],
  ['Senf', V, 'senf'],
  ['Mayonnaise', V, 'mayonnaise'],
  ['Pesto', V, 'pesto'],
  ['Zitronensaft', V, 'zitronensaft'],
  ['Taco-Schalen', V, 'taco-schalen'],
  ['Erdnüsse', V, 'erdnüsse'],
  ['Sesam', V, '\\bsesam\\b'],
  ['Kürbiskerne', V, 'kürbiskerne'],
  ['Walnüsse', V, 'walnüsse'],
  ['Mandeln (gemahlen)', V, 'gemahlene mandeln'],
  ['Mandeln (gehobelt)', V, 'gehobelte mandeln'],
  ['Johannisbeermarmelade', V, 'johannisbeermarmelade'],
  ['Löffelbiskuits', V, 'löffelbiskuits'],
  ['Espresso', V, 'espresso'],
  ['Zartbitterschokolade', V, 'zartbitterschokolade'],
  ['Schokolade', V, 'schokolade'],
  ['Ahornsirup', V, 'ahornsirup'],
  ['Kartoffelchips', V, 'kartoffelchips'],
  ['Semmelbrösel', V, 'semmelbrösel'],

  // Gewürze & Backen
  ['Salz', G, 'salz(?!lake|wasser)'],
  ['Pfeffer', G, 'pfeffer'],
  ['Zucker', G, 'zucker'],
  ['Brauner Zucker', G, 'brauner zucker'],
  ['Puderzucker', G, 'puderzucker'],
  ['Vanillezucker', G, 'vanillezucker'],
  ['Hagelzucker', G, 'hagelzucker'],
  ['Mehl', G, 'mehl'],
  ['Speisestärke', G, 'stärke'],
  ['Backpulver', G, 'backpulver'],
  ['Natron', G, 'natron'],
  ['Trockenhefe', G, 'trockenhefe'],
  ['Kakaopulver', G, 'kakao'],
  ['Vanilleschoten', G, 'vanilleschote|\\bvanille\\b'],
  ['Oregano', G, 'oregano'],
  ['Kreuzkümmel', G, 'kreuzkümmel'],
  ['Kümmel', G, '(?<!kreuz)kümmel'],
  ['Koriander (gemahlen)', G, 'gemahlener koriander'],
  ['Currypulver', G, 'curry'],
  ['Paprikapulver', G, 'paprikapulver|paprika edelsüß'],
  ['Paprikapulver (geräuchert)', G, 'geräuchertes paprikapulver'],
  ['Chilipulver', G, 'chilipulver'],
  ['Sternanis', G, 'sternanis'],
  ['Zimtstangen', G, 'zimtstange'],
  ['Zimt', G, 'zimt(?!stange|rolle)'],
  ['Kardamom', G, 'kardamom'],
  ['Lorbeerblätter', G, 'lorbeer'],
  ['Majoran', G, 'majoran'],
  ['Muskatnuss', G, 'muskat'],
  ['Piment', G, 'piment'],
  ['Nelken', G, 'nelke'],
  ['Pizzagewürz', G, 'pizzagewürz'],
  ['Gyrosgewürz', G, 'gyrosgewürz'],
  ['Taco-Gewürz', G, 'taco-gewürz'],
  ['Knoblauchpulver', G, 'knoblauchpulver'],

  // Getränke
  ['Weißwein', D, 'weißwein(?!essig)'],
  ['Rotwein', D, 'rotwein'],
  ['Metaxa', D, 'metaxa'],
  ['Marsala / Amaretto / Rum', D, 'marsala'],
  ['Mineralwasser', D, 'mineralwasser|sprudelwasser'],
  ['Apfelsaft', D, 'apfelsaft'],

  // Sonstiges
  ['Holzspieße', S, 'holzspieße'],
];

// Zeilen, die nichts zum Einkaufen erzeugen
const IGNORE = /^(heißes |lauwarmes |kaltes )?wasser\b|gurkenwasser|bratensatz/;

// \b in JS-Regex kennt keine Umlaute – daher eine Unicode-fähige Wortgrenze einsetzen.
const WB = '(?:(?<![\\p{L}\\d])(?=[\\p{L}\\d])|(?<=[\\p{L}\\d])(?![\\p{L}\\d]))';
const COMPILED = ENTRIES.map(([item, area, pat]) => ({
  item,
  area,
  re: new RegExp(pat.split('\\b').join(WB), 'iu'),
}));

export const CATALOG_AREA: Record<string, string> = Object.fromEntries(ENTRIES.map(([i, a]) => [i, a]));

/** Findet den Einkaufsartikel zu einem Zutatennamen. null = nicht einkaufen. */
export function matchItem(name: string): string | null {
  const n = name.toLowerCase();
  if (IGNORE.test(n)) return null;
  let best: { item: string; idx: number; len: number } | null = null;
  for (const c of COMPILED) {
    const m = c.re.exec(n);
    if (!m) continue;
    const cand = { item: c.item, idx: m.index, len: m[0].length };
    if (!best || cand.idx < best.idx || (cand.idx === best.idx && cand.len > best.len)) best = cand;
  }
  if (best) return best.item;
  // Unbekannt: bereinigten Namen als eigenen Artikel verwenden
  const clean = name.replace(/\(.*?\)/g, '').split(',')[0].replace(/\b(zum|für|nach) .*$/i, '').trim();
  return clean ? clean.charAt(0).toUpperCase() + clean.slice(1) : null;
}
