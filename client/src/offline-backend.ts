// Standalone Browser Storage Engine for Static Hosting (GitHub Pages)
// Automatically activates ONLY when no live Node/SQLite backend is reachable,
// so the GitHub Pages link is 100% functional out of the box!

import type {
  ActivityEntry,
  AgentsOverview,
  AgentToken,
  CatalogItem,
  Category,
  ListItem,
  LlmConfig,
  PriceComparisonResponse,
  Receipt,
  RecipeSummary,
  ShoppingList,
  UnitOption,
  User,
  WebhookRecord,
} from './types';

const STORAGE_KEY = 'addit.standalone.v1';

const DEFAULT_CATEGORIES: Category[] = [
  { id: 'produce', name_he: 'ירקות ופירות', name_en: 'Fruits & Vegetables', color: '#27745A', icon: 'leaf', sort_order: 1 },
  { id: 'dairy', name_he: 'מוצרי חלב וביצים', name_en: 'Dairy & Eggs', color: '#2B6CB0', icon: 'milk', sort_order: 2 },
  { id: 'bakery', name_he: 'מאפים ולחם', name_en: 'Bakery & Bread', color: '#B7791F', icon: 'bread', sort_order: 3 },
  { id: 'meat', name_he: 'בשר, עוף ודגים', name_en: 'Meat, Poultry & Fish', color: '#B33A2E', icon: 'beef', sort_order: 4 },
  { id: 'pantry', name_he: 'מזווה ויבשים', name_en: 'Pantry & Dry Goods', color: '#9C6621', icon: 'wheat', sort_order: 5 },
  { id: 'canned', name_he: 'שימורים, שמנים ורטבים', name_en: 'Canned, Oils & Sauces', color: '#C05621', icon: 'jar', sort_order: 6 },
  { id: 'drinks', name_he: 'משקאות וקפה', name_en: 'Drinks & Coffee', color: '#285E61', icon: 'cup', sort_order: 7 },
  { id: 'frozen', name_he: 'קפואים וגלידות', name_en: 'Frozen Foods', color: '#2C7A7B', icon: 'snowflake', sort_order: 8 },
  { id: 'snacks', name_he: 'חטיפים ומתוקים', name_en: 'Snacks & Sweets', color: '#9B2C2C', icon: 'cookie', sort_order: 9 },
  { id: 'cleaning', name_he: 'ניקיון ובית', name_en: 'Cleaning & Household', color: '#3B5998', icon: 'sparkles', sort_order: 10 },
  { id: 'pharma', name_he: 'פארם, טיפוח ותינוקות', name_en: 'Health, Care & Baby', color: '#6B46C1', icon: 'heart', sort_order: 11 },
  { id: 'other', name_he: 'כללי ואחר', name_en: 'Other', color: '#5C666B', icon: 'box', sort_order: 12 },
];

const UNITS: UnitOption[] = [
  { id: 'יח׳', label_he: 'יח׳', label_en: 'pcs' },
  { id: 'ק״ג', label_he: 'ק״ג', label_en: 'kg' },
  { id: 'גרם', label_he: 'גרם', label_en: 'g' },
  { id: 'ליטר', label_he: 'ליטר', label_en: 'L' },
  { id: 'חבילה', label_he: 'חבילה', label_en: 'pack' },
  { id: 'אריזה', label_he: 'אריזה', label_en: 'box' },
  { id: 'בקבוק', label_he: 'בקבוק', label_en: 'bottle' },
  { id: 'קופסה', label_he: 'קופסה', label_en: 'can' },
  { id: 'צרור', label_he: 'צרור', label_en: 'bunch' },
  { id: 'תבנית', label_he: 'תבנית', label_en: 'tray' },
];

const CATALOG: CatalogItem[] = [
  { name: 'עגבניות', en: 'Tomatoes', category: 'produce', unit: 'ק״ג', price: 6.9, barcode: '7290000100011', aliases: ['עגבניה'] },
  { name: 'עגבניות שרי', en: 'Cherry Tomatoes', category: 'produce', unit: 'אריזה', price: 11.9, barcode: '7290000100028', aliases: ['שרי'] },
  { name: 'מלפפונים', en: 'Cucumbers', category: 'produce', unit: 'ק״ג', price: 5.9, barcode: '7290000100035', aliases: ['מלפפון'] },
  { name: 'בצל יבש', en: 'Onion', category: 'produce', unit: 'ק״ג', price: 4.5, barcode: '7290000100042', aliases: ['בצל'] },
  { name: 'שום', en: 'Garlic', category: 'produce', unit: 'יח׳', price: 5.5, barcode: '7290000100073', aliases: ['שום'] },
  { name: 'אבוקדו', en: 'Avocado', category: 'produce', unit: 'ק״ג', price: 14.9, barcode: '7290000100165', aliases: ['אבוקדו'] },
  { name: 'בננות', en: 'Bananas', category: 'produce', unit: 'ק״ג', price: 7.9, barcode: '7290000100233', aliases: ['בננה'] },
  { name: 'תפוחי עץ פינק ליידי', en: 'Apples', category: 'produce', unit: 'ק״ג', price: 12.9, barcode: '7290000100240', aliases: ['תפוחים', 'תפוח'] },
  { name: 'פלפל אדום', en: 'Red Pepper', category: 'produce', unit: 'ק״ג', price: 9.9, barcode: '7290000100110', aliases: ['גמבה', 'פלפל'] },
  { name: 'חלב תנובה 3%', en: 'Milk 3%', category: 'dairy', unit: 'ליטר', price: 7.1, barcode: '7290004127329', aliases: ['חלב'] },
  { name: 'קוטג׳ תנובה 5%', en: 'Cottage Cheese', category: 'dairy', unit: 'יח׳', price: 6.4, barcode: '7290004131074', aliases: ['קוטג', 'קוטג׳'] },
  { name: 'ביצים L (תבנית 12)', en: 'Eggs L (12)', category: 'dairy', unit: 'תבנית', price: 14.8, barcode: '7290000200018', aliases: ['ביצים'] },
  { name: 'גבינה צהובה עמק', en: 'Yellow Cheese', category: 'dairy', unit: 'אריזה', price: 15.9, barcode: '7290004124014', aliases: ['גבינה צהובה', 'עמק'] },
  { name: 'מוצרלה מגורדת', en: 'Mozzarella', category: 'dairy', unit: 'שקית', price: 16.9, barcode: '7290004129880', aliases: ['מוצרלה'] },
  { name: 'חומוס אחלה', en: 'Hummus', category: 'dairy', unit: 'יח׳', price: 13.9, barcode: '7290000074009', aliases: ['חומוס'] },
  { name: 'לחם אחיד פרוס', en: 'Sliced Bread', category: 'bakery', unit: 'יח׳', price: 8.5, barcode: '7290000300015', aliases: ['לחם'] },
  { name: 'חלה לשבת', en: 'Challah', category: 'bakery', unit: 'יח׳', price: 12.9, barcode: '7290000300022', aliases: ['חלה'] },
  { name: 'חזה עוף טרי', en: 'Chicken Breast', category: 'meat', unit: 'ק״ג', price: 36.9, barcode: '7290000400012', aliases: ['עוף', 'שניצל'] },
  { name: 'בשר בקר טחון', en: 'Ground Beef', category: 'meat', unit: 'ק״ג', price: 54.9, barcode: '7290000400036', aliases: ['בשר טחון'] },
  { name: 'פילה סלמון טרי', en: 'Salmon Fillet', category: 'meat', unit: 'ק״ג', price: 89.9, barcode: '7290000400043', aliases: ['סלמון'] },
  { name: 'פסטה ברילה 500 גרם', en: 'Barilla Pasta', category: 'pantry', unit: 'חבילה', price: 8.9, barcode: '8076800195057', aliases: ['פסטה'] },
  { name: 'אורז בסמטי 1 ק״ג', en: 'Basmati Rice', category: 'pantry', unit: 'ק״ג', price: 12.9, barcode: '7290000500019', aliases: ['אורז'] },
  { name: 'שמן זית כתית מעולה', en: 'Olive Oil', category: 'canned', unit: 'בקבוק', price: 39.9, barcode: '7290000600016', aliases: ['שמן זית'] },
  { name: 'עגבניות מרוסקות (מוטי)', en: 'Crushed Tomatoes', category: 'canned', unit: 'קופסה', price: 7.9, barcode: '8005110000109', aliases: ['רסק עגבניות'] },
  { name: 'קפה טורקי עלית', en: 'Turkish Coffee', category: 'drinks', unit: 'חבילה', price: 14.9, barcode: '7290000700044', aliases: ['קפה'] },
  { name: 'במבה אסם 80 גרם', en: 'Bamba 80g', category: 'snacks', unit: 'שקית', price: 5.5, barcode: '7290000066318', aliases: ['במבה'] },
  { name: 'נייר טואלט לילי (32 גלילים)', en: 'Toilet Paper', category: 'cleaning', unit: 'אריזה', price: 34.9, barcode: '7290000900017', aliases: ['נייר טואלט'] },
];

const CHAINS = [
  { id: 'rami_levy', name_he: 'רמי לוי שיווק השקמה', name_en: 'Rami Levy', short: 'רמי לוי', multiplier: 0.91, color: '#D32F2F', branch: 'תלפיות / סניף קרוב' },
  { id: 'osher_ad', name_he: 'אושר עד', name_en: 'Osher Ad', short: 'אושר עד', multiplier: 0.93, color: '#1565C0', branch: 'אזור תעשייה' },
  { id: 'yohananof', name_he: 'יוחננוף', name_en: 'Yohananof', short: 'יוחננוף', multiplier: 0.96, color: '#2E7D32', branch: 'סניף מרכזי' },
  { id: 'victory', name_he: 'ויקטורי', name_en: 'Victory', short: 'ויקטורי', multiplier: 0.99, color: '#E65100', branch: 'סניף עירוני' },
  { id: 'carrefour', name_he: 'קרפור היפר', name_en: 'Carrefour Hyper', short: 'קרפור', multiplier: 1.02, color: '#004E9A', branch: 'קניון האזור' },
  { id: 'shufersal', name_he: 'שופרסל דיל', name_en: 'Shufersal Deal', short: 'שופרסל דיל', multiplier: 1.06, color: '#C62828', branch: 'שופרסל אונליין / דיל' },
];

const RECIPES: { id: string; title_he: string; names: string[]; items: { name: string; amount: number; unit: string }[] }[] = [
  {
    id: 'shakshuka',
    title_he: 'שקשוקה ישראלית (ל-4 סועדים)',
    names: ['שקשוקה', 'shakshuka'],
    items: [
      { name: 'עגבניות', amount: 1, unit: 'ק״ג' },
      { name: 'עגבניות מרוסקות (מוטי)', amount: 1, unit: 'קופסה' },
      { name: 'פלפל אדום', amount: 2, unit: 'יח׳' },
      { name: 'בצל יבש', amount: 1, unit: 'יח׳' },
      { name: 'שום', amount: 1, unit: 'יח׳' },
      { name: 'ביצים L (תבנית 12)', amount: 1, unit: 'תבנית' },
      { name: 'שמן זית כתית מעולה', amount: 1, unit: 'בקבוק' },
      { name: 'חלה לשבת', amount: 1, unit: 'יח׳' },
    ],
  },
  {
    id: 'lasagna',
    title_he: 'לזניה איטלקית',
    names: ['לזניה', 'lasagna'],
    items: [
      { name: 'פסטה ברילה 500 גרם', amount: 1, unit: 'חבילה' },
      { name: 'בשר בקר טחון', amount: 0.5, unit: 'ק״ג' },
      { name: 'עגבניות מרוסקות (מוטי)', amount: 2, unit: 'קופסה' },
      { name: 'מוצרלה מגורדת', amount: 1, unit: 'שקית' },
      { name: 'בצל יבש', amount: 1, unit: 'יח׳' },
      { name: 'שום', amount: 1, unit: 'יח׳' },
    ],
  },
  {
    id: 'shabbat',
    title_he: 'קניות לארוחת שישי',
    names: ['שישי', 'שבת', 'shabbat'],
    items: [
      { name: 'חלה לשבת', amount: 2, unit: 'יח׳' },
      { name: 'פילה סלמון טרי', amount: 1, unit: 'ק״ג' },
      { name: 'חזה עוף טרי', amount: 1, unit: 'ק״ג' },
      { name: 'אורז בסמטי 1 ק״ג', amount: 1, unit: 'ק״ג' },
      { name: 'חומוס אחלה', amount: 1, unit: 'יח׳' },
      { name: 'עגבניות שרי', amount: 1, unit: 'אריזה' },
    ],
  },
];

interface StandaloneStore {
  users: User[];
  categories: Category[];
  lists: ShoppingList[];
  items: ListItem[];
  activity: ActivityEntry[];
  receipts: Receipt[];
  tokens: AgentToken[];
  webhooks: WebhookRecord[];
}

function uid(prefix: string) {
  return `${prefix}_${Math.random().toString(36).slice(2, 10)}`;
}

function createInitialStore(): StandaloneStore {
  const ts = new Date().toISOString();
  const users: User[] = [
    { id: 'usr_owner', name: 'אחיה', email: 'achiya@family.local', initials: 'אח', color: '#0E2A47', role: 'owner' },
    { id: 'usr_partner', name: 'דנה', email: 'dana@family.local', initials: 'דנ', color: '#27745A', role: 'editor' },
    { id: 'usr_family', name: 'נועם', email: 'noam@family.local', initials: 'נע', color: '#A87926', role: 'editor' },
  ];
  const lists: ShoppingList[] = [
    { id: 'lst_weekly', name: 'קניות שבועיות', type: 'shopping', color: '#0E2A47', share_code: 'SHOP2026', view_mode: 'rows', header_style: 'classic', sort_order: 1, total_count: 0, active_count: 0, checked_count: 0, active_total: 0, checked_total: 0, members: users, created_at: ts, updated_at: ts },
    { id: 'lst_tasks', name: 'משימות לבית', type: 'tasks', color: '#27745A', share_code: 'TASK2026', view_mode: 'rows', header_style: 'classic', sort_order: 2, total_count: 0, active_count: 0, checked_count: 0, active_total: 0, checked_total: 0, members: users.slice(0, 2), created_at: ts, updated_at: ts },
    { id: 'lst_shabbat', name: 'ארוחת שישי', type: 'shopping', color: '#A87926', share_code: 'SHAB2026', view_mode: 'rows', header_style: 'band', sort_order: 3, total_count: 0, active_count: 0, checked_count: 0, active_total: 0, checked_total: 0, members: users.slice(0, 2), created_at: ts, updated_at: ts },
  ];

  const makeItem = (partial: Partial<ListItem> & { list_id: string; name: string }): ListItem => ({
    id: uid('itm'),
    amount: 1,
    unit: 'יח׳',
    category_id: 'other',
    price: 0,
    checked: false,
    checked_at: null,
    starred: false,
    notes: '',
    tags: [],
    assignee: '',
    due_date: null,
    image_url: '',
    barcode: null,
    added_by: 'אחיה',
    added_by_agent: null,
    sort_order: 1,
    created_at: ts,
    updated_at: ts,
    ...partial,
  });

  const items: ListItem[] = [
    makeItem({ list_id: 'lst_weekly', name: 'עגבניות שרי', amount: 2, unit: 'אריזה', category_id: 'produce', price: 11.9, starred: true, notes: 'מתוקות במיוחד', tags: ['טרי'], added_by: 'דנה' }),
    makeItem({ list_id: 'lst_weekly', name: 'מלפפונים', amount: 1, unit: 'ק״ג', category_id: 'produce', price: 5.9, notes: 'קטנים ומוצקים', tags: ['טרי'] }),
    makeItem({ list_id: 'lst_weekly', name: 'אבוקדו', amount: 0.5, unit: 'ק״ג', category_id: 'produce', price: 14.9, notes: 'חלק בשל וחלק קשה', added_by: 'דנה' }),
    makeItem({ list_id: 'lst_weekly', name: 'חלב תנובה 3%', amount: 2, unit: 'ליטר', category_id: 'dairy', price: 7.1, starred: true, notes: 'תוקף ארוך', tags: ['דחוף'] }),
    makeItem({ list_id: 'lst_weekly', name: 'קוטג׳ תנובה 5%', amount: 2, unit: 'יח׳', category_id: 'dairy', price: 6.4, added_by: 'דנה' }),
    makeItem({ list_id: 'lst_weekly', name: 'ביצים L (תבנית 12)', amount: 1, unit: 'תבנית', category_id: 'dairy', price: 14.8, tags: ['דחוף'] }),
    makeItem({ list_id: 'lst_weekly', name: 'לחם אחיד פרוס', amount: 1, unit: 'יח׳', category_id: 'bakery', price: 8.5, added_by: 'נועם' }),
    makeItem({ list_id: 'lst_weekly', name: 'חזה עוף טרי', amount: 1, unit: 'ק״ג', category_id: 'meat', price: 36.9, tags: ['קצבייה'], added_by: 'דנה' }),
    makeItem({ list_id: 'lst_weekly', name: 'פסטה ברילה 500 גרם', amount: 2, unit: 'חבילה', category_id: 'pantry', price: 8.9, tags: ['מבצע'] }),
    makeItem({ list_id: 'lst_weekly', name: 'שמן זית כתית מעולה', amount: 1, unit: 'בקבוק', category_id: 'canned', price: 39.9 }),
    makeItem({ list_id: 'lst_weekly', name: 'נייר טואלט לילי (32 גלילים)', amount: 1, unit: 'אריזה', category_id: 'cleaning', price: 34.9, tags: ['בית'] }),
    makeItem({ list_id: 'lst_weekly', name: 'בננות', amount: 1, unit: 'ק״ג', category_id: 'produce', price: 7.9, checked: true, checked_at: ts }),
    makeItem({ list_id: 'lst_weekly', name: 'חומוס אחלה', amount: 1, unit: 'יח׳', category_id: 'dairy', price: 13.9, checked: true, checked_at: ts, added_by: 'דנה' }),
    makeItem({ list_id: 'lst_weekly', name: 'קפה טורקי עלית', amount: 1, unit: 'חבילה', category_id: 'drinks', price: 14.9, checked: true, checked_at: ts }),
    makeItem({ list_id: 'lst_tasks', name: 'להזמין טכנאי למזגן בסלון', starred: true, tags: ['בית', 'דחוף'], assignee: 'אחיה', due_date: ts.slice(0, 10) }),
    makeItem({ list_id: 'lst_tasks', name: 'לשלם ועד בית', starred: true, tags: ['חשבונות'], assignee: 'דנה', due_date: ts.slice(0, 10) }),
    makeItem({ list_id: 'lst_tasks', name: 'לאסוף חבילה מהדואר', tags: ['סידורים'], assignee: 'אחיה' }),
    makeItem({ list_id: 'lst_shabbat', name: 'חלה לשבת', amount: 2, unit: 'יח׳', category_id: 'bakery', price: 12.9 }),
    makeItem({ list_id: 'lst_shabbat', name: 'פילה סלמון טרי', amount: 1, unit: 'ק״ג', category_id: 'meat', price: 89.9 }),
  ];

  const receipts: Receipt[] = [
    {
      id: 'rec_1',
      list_id: 'lst_weekly',
      store_name: 'רמי לוי שיווק השקמה',
      branch: 'סניף תלפיות',
      total: 248.4,
      purchased_at: new Date(Date.now() - 86400000 * 6).toISOString().slice(0, 10),
      items: [
        { name: 'חלב תנובה 3%', amount: 3, unit: 'ליטר', price: 6.5 },
        { name: 'ביצים L (תבנית 12)', amount: 2, unit: 'תבנית', price: 13.9 },
        { name: 'חזה עוף טרי', amount: 1.5, unit: 'ק״ג', price: 32.9 },
      ],
      notes: 'קנייה שבועית מלאה — חסכנו ₪34 מול סל ממוצע',
      created_at: ts,
    },
  ];

  return { users, categories: DEFAULT_CATEGORIES, lists, items, activity: [], receipts, tokens: [], webhooks: [] };
}

function loadStore(): StandaloneStore {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (raw) return JSON.parse(raw);
  } catch {}
  const init = createInitialStore();
  saveStore(init);
  return init;
}

function saveStore(store: StandaloneStore) {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(store));
  } catch {}
}

function computeListStats(store: StandaloneStore, lst: ShoppingList): ShoppingList {
  const listItems = store.items.filter((i) => i.list_id === lst.id);
  const active = listItems.filter((i) => !i.checked);
  const checked = listItems.filter((i) => i.checked);
  return {
    ...lst,
    items: listItems,
    total_count: listItems.length,
    active_count: active.length,
    checked_count: checked.length,
    active_total: Number(active.reduce((s, i) => s + i.amount * i.price, 0).toFixed(2)),
    checked_total: Number(checked.reduce((s, i) => s + i.amount * i.price, 0).toFixed(2)),
  };
}

function parseQuick(raw: string) {
  let text = raw.trim();
  let amount = 1;
  let unit = '';
  const m = text.match(/^(\d+(?:[.,]\d+)?)\s+(ק״ג|ק"ג|קג|גרם|ליטר|חבילה|אריזה|בקבוק|קופסה|יח׳)?\s*(.+)$/);
  if (m) {
    amount = parseFloat(m[1].replace(',', '.')) || 1;
    unit = m[2] || '';
    text = m[3].trim();
  }
  const lower = text.toLowerCase();
  const cat = CATALOG.find(
    (c) => c.name.toLowerCase().includes(lower) || lower.includes(c.name.toLowerCase()) || c.aliases.some((a) => lower.includes(a))
  );
  return {
    name: text,
    amount,
    unit: unit || cat?.unit || 'יח׳',
    category_id: cat?.category || 'other',
    price: cat?.price || 11.9,
    barcode: cat?.barcode || null,
  };
}

export const standaloneApi = {
  bootstrap() {
    const store = loadStore();
    return {
      lists: store.lists.map((l) => computeListStats(store, l)),
      categories: store.categories,
      units: UNITS,
      users: store.users,
      recent_items: CATALOG.slice(0, 10).map((c) => ({ name: c.name, unit: c.unit, category_id: c.category, price: c.price })),
      recipes: RECIPES.map((r): RecipeSummary => ({ id: r.id, title_he: r.title_he, count: r.items.length, names: r.names })),
      online_clients: 1,
      mcp_require_token: false,
    };
  },

  getList(id: string) {
    const store = loadStore();
    const lst = store.lists.find((l) => l.id === id) || store.lists[0];
    return { list: computeListStats(store, lst) };
  },

  createList(body: { name: string; type: 'shopping' | 'tasks'; color?: string }) {
    const store = loadStore();
    const ts = new Date().toISOString();
    const lst: ShoppingList = {
      id: uid('lst'),
      name: body.name,
      type: body.type,
      color: body.color || '#0E2A47',
      share_code: Math.random().toString(36).slice(2, 10).toUpperCase(),
      view_mode: 'rows',
      header_style: 'classic',
      sort_order: store.lists.length + 1,
      total_count: 0,
      active_count: 0,
      checked_count: 0,
      active_total: 0,
      checked_total: 0,
      members: [store.users[0]],
      created_at: ts,
      updated_at: ts,
    };
    store.lists.push(lst);
    saveStore(store);
    return { list: computeListStats(store, lst) };
  },

  updateList(id: string, patch: Partial<ShoppingList>) {
    const store = loadStore();
    const idx = store.lists.findIndex((l) => l.id === id);
    if (idx >= 0) store.lists[idx] = { ...store.lists[idx], ...patch, updated_at: new Date().toISOString() };
    saveStore(store);
    return { list: computeListStats(store, store.lists[Math.max(0, idx)]) };
  },

  deleteList(id: string) {
    const store = loadStore();
    store.lists = store.lists.filter((l) => l.id !== id);
    store.items = store.items.filter((i) => i.list_id !== id);
    saveStore(store);
    return { deleted: true };
  },

  addItems(listId: string, body: { text?: string; name?: string; amount?: number; unit?: string; category_id?: string; price?: number; barcode?: string; items?: unknown[] }, actor = 'אחיה', agentName: string | null = null) {
    const store = loadStore();
    const ts = new Date().toISOString();
    const added: ListItem[] = [];
    const lines = body.text
      ? body.text.split(/\r?\n|,/).map((s) => s.trim()).filter(Boolean)
      : Array.isArray(body.items)
        ? body.items
        : body.name
          ? [body]
          : [];

    for (const entry of lines) {
      const parsed = typeof entry === 'string' ? parseQuick(entry) : { ...parseQuick((entry as { name: string }).name), ...(entry as object) };
      const item: ListItem = {
        id: uid('itm'),
        list_id: listId,
        name: parsed.name,
        amount: Number(parsed.amount) || 1,
        unit: parsed.unit || 'יח׳',
        category_id: parsed.category_id || 'other',
        price: Number(parsed.price) || 0,
        checked: false,
        checked_at: null,
        starred: false,
        notes: '',
        tags: [],
        assignee: '',
        due_date: null,
        image_url: '',
        barcode: parsed.barcode || null,
        added_by: actor,
        added_by_agent: agentName,
        sort_order: store.items.length + 1,
        created_at: ts,
        updated_at: ts,
      };
      store.items.push(item);
      added.push(item);
    }
    saveStore(store);
    return { items: added };
  },

  updateItem(itemId: string, patch: Partial<ListItem>) {
    const store = loadStore();
    const idx = store.items.findIndex((i) => i.id === itemId);
    if (idx >= 0) store.items[idx] = { ...store.items[idx], ...patch, updated_at: new Date().toISOString() };
    saveStore(store);
    return { item: store.items[idx] };
  },

  deleteItem(itemId: string) {
    const store = loadStore();
    store.items = store.items.filter((i) => i.id !== itemId);
    saveStore(store);
    return { deleted: true };
  },

  clearCart(listId: string) {
    const store = loadStore();
    const before = store.items.length;
    store.items = store.items.filter((i) => !(i.list_id === listId && i.checked));
    saveStore(store);
    return { removed_count: before - store.items.length };
  },

  returnCart(listId: string) {
    const store = loadStore();
    let restored = 0;
    store.items = store.items.map((i) => {
      if (i.list_id === listId && i.checked) {
        restored++;
        return { ...i, checked: false, checked_at: null };
      }
      return i;
    });
    saveStore(store);
    return { restored_count: restored };
  },

  searchCatalog(q: string, limit = 8) {
    const lower = q.trim().toLowerCase();
    const items = CATALOG.filter(
      (c) => !lower || c.name.toLowerCase().includes(lower) || c.en.toLowerCase().includes(lower) || c.barcode.includes(lower) || c.aliases.some((a) => a.includes(lower))
    ).slice(0, limit);
    return { items, total_catalog: CATALOG.length };
  },

  comparePrices(listId: string): PriceComparisonResponse {
    const store = loadStore();
    const lst = store.lists.find((l) => l.id === listId) || store.lists[0];
    const items = store.items.filter((i) => i.list_id === lst.id && !i.checked);
    const chains = CHAINS.map((c) => {
      const lineItems = items.map((it) => {
        const up = Number(((it.price || 12) * c.multiplier).toFixed(2));
        return { item_id: it.id, name: it.name, amount: it.amount, unit: it.unit, unit_price: up, line_total: Number((up * it.amount).toFixed(2)), deal: null };
      });
      const total = Number(lineItems.reduce((s, li) => s + li.line_total, 0).toFixed(2));
      return { chain_id: c.id, name_he: c.name_he, name_en: c.name_en, short: c.short, branch: c.branch, color: c.color, total, deals_count: 1, items: lineItems };
    }).sort((a, b) => a.total - b.total);

    const cheapest = chains[0] || null;
    const priciest = chains[chains.length - 1] || null;
    const matrix = items.map((it) => {
      const prices_by_chain: Record<string, { unit_price: number; line_total: number; deal: string | null }> = {};
      for (const c of chains) {
        const li = c.items.find((x) => x.item_id === it.id)!;
        prices_by_chain[c.chain_id] = { unit_price: li.unit_price, line_total: li.line_total, deal: null };
      }
      return {
        item_id: it.id,
        name: it.name,
        amount: it.amount,
        unit: it.unit,
        category_id: it.category_id,
        cheapest_chain_id: cheapest?.chain_id || 'rami_levy',
        cheapest_total: prices_by_chain[cheapest?.chain_id || 'rami_levy']?.line_total || 0,
        prices_by_chain,
        history_6w: [it.price * 1.03, it.price * 0.99, it.price * 1.01, it.price, it.price * 0.98, it.price],
      };
    });

    return {
      list_id: lst.id,
      list_name: lst.name,
      item_count: items.length,
      using_checked_fallback: false,
      cheapest_chain: cheapest ? { chain_id: cheapest.chain_id, name_he: cheapest.name_he, short: cheapest.short, total: cheapest.total } : null,
      priciest_chain: priciest ? { chain_id: priciest.chain_id, name_he: priciest.name_he, short: priciest.short, total: priciest.total } : null,
      max_savings: cheapest && priciest ? Number((priciest.total - cheapest.total).toFixed(2)) : 0,
      chains,
      matrix,
    };
  },

  getReceipts() {
    return { receipts: loadStore().receipts };
  },

  createReceipt(body: { store_name: string; branch?: string; list_id?: string | null; total?: number; purchased_at?: string; items?: unknown[]; notes?: string }) {
    const store = loadStore();
    const ts = new Date().toISOString();
    const items = (body.items || []) as { name: string; amount: number; unit: string; price: number }[];
    const total = body.total || Number(items.reduce((s, i) => s + i.amount * i.price, 0).toFixed(2));
    const rec: Receipt = {
      id: uid('rec'),
      list_id: body.list_id || null,
      store_name: body.store_name,
      branch: body.branch || '',
      total,
      purchased_at: body.purchased_at || ts.slice(0, 10),
      items,
      notes: body.notes || '',
      created_at: ts,
    };
    store.receipts.unshift(rec);
    saveStore(store);
    return { receipt: rec };
  },

  deleteReceipt(id: string) {
    const store = loadStore();
    store.receipts = store.receipts.filter((r) => r.id !== id);
    saveStore(store);
    return { deleted: true };
  },

  getAgentsOverview(): AgentsOverview {
    const store = loadStore();
    return {
      mcp_http_url: 'https://addit-pro.addit-pro.workers.dev/mcp',
      mcp_stdio_command: 'npx -y mcp-remote https://addit-pro.addit-pro.workers.dev/mcp',
      openapi_url: 'https://addit-pro.addit-pro.workers.dev/openapi.json',
      mcp_require_token: false,
      tools: [
        { name: 'list_lists', scope: 'read', description: 'List all shared shopping and task lists' },
        { name: 'get_list', scope: 'read', description: 'Get full list contents grouped by supermarket aisle' },
        { name: 'add_items', scope: 'write', description: 'Smart-add Hebrew/English items with auto-categorization' },
        { name: 'add_recipe_to_list', scope: 'write', description: 'Turn any recipe into categorized shopping items' },
        { name: 'toggle_items', scope: 'write', description: 'Check/uncheck items into cart' },
        { name: 'compare_supermarket_prices', scope: 'read', description: 'Compare basket prices across 6 Israeli chains' },
      ],
      tokens: store.tokens,
      pending_pairings: [],
      webhooks: store.webhooks,
      audit_log: [],
    };
  },

  aiChat(message: string, activeListId: string, _llm?: LlmConfig) {
    const lower = message.toLowerCase();
    if (/השוו|מחיר|זול|רשת/.test(lower)) {
      const cmp = this.comparePrices(activeListId);
      return {
        reply: cmp.cheapest_chain
          ? `הכי זול היום: **${cmp.cheapest_chain.name_he}** (₪${cmp.cheapest_chain.total.toFixed(2)}) — חיסכון של **₪${cmp.max_savings.toFixed(2)}**!`
          : 'הרשימה ריקה כרגע.',
        engine: 'AddIt Browser Smart Engine',
        tool_calls: [{ tool: 'compare_supermarket_prices', args: {}, ok: true, summary: cmp.cheapest_chain?.short || 'OK' }],
        navigate_tab: 'prices' as const,
      };
    }
    const recipe = RECIPES.find((r) => r.names.some((n) => lower.includes(n)));
    if (recipe) {
      this.addItems(activeListId, { items: recipe.items }, 'AddIt Smart AI', 'AddIt Smart AI');
      return {
        reply: `הוספתי **${recipe.items.length} מצרכים** עבור **${recipe.title_he}** מסודרים לפי מחלקות!`,
        engine: 'AddIt Browser Smart Engine',
        tool_calls: [{ tool: 'add_recipe_to_list', args: { recipe: recipe.id }, ok: true, summary: `נוספו ${recipe.items.length} פריטים` }],
      };
    }
    const clean = message.replace(/^(?:תוסיף|הוסף|קנה|add)\s+/i, '');
    const added = this.addItems(activeListId, { text: clean }, 'AddIt Smart AI', 'AddIt Smart AI');
    return {
      reply: `הוספתי **${added.items.length} פריטים** לרשימה: ${added.items.map((i) => i.name).join(', ')}.`,
      engine: 'AddIt Browser Smart Engine',
      tool_calls: [{ tool: 'add_items', args: {}, ok: true, summary: `נוספו ${added.items.length} פריטים` }],
    };
  },
};
