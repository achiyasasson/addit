// Smart Hebrew & English Natural-Language Item & Recipe Parser
// Handles "2 ק״ג עגבניות", "3 חלב 3%", "500 גרם חזה עוף", multi-line pastes, and built-in Israeli recipes

import { inferCategoryAndPrice } from './catalog.mjs';

const UNIT_ALIASES = new Map([
  ['יח', 'יח׳'], ['יח׳', 'יח׳'], ["יח'", 'יח׳'], ['יחידה', 'יח׳'], ['יחידות', 'יח׳'], ['pcs', 'יח׳'], ['pc', 'יח׳'], ['each', 'יח׳'],
  ['קג', 'ק״ג'], ['ק״ג', 'ק״ג'], ['ק"ג', 'ק״ג'], ['קילו', 'ק״ג'], ['קילוגרם', 'ק״ג'], ['kg', 'ק״ג'], ['kilo', 'ק״ג'],
  ['גר', 'גרם'], ['גרם', 'גרם'], ['גרמים', 'גרם'], ['g', 'גרם'], ['gr', 'גרם'], ['gram', 'גרם'], ['grams', 'גרם'],
  ['ל', 'ליטר'], ['ליטר', 'ליטר'], ['ליטרים', 'ליטר'], ['l', 'ליטר'], ['liter', 'ליטר'], ['liters', 'ליטר'],
  ['מל', 'מ״ל'], ['מ״ל', 'מ״ל'], ['מ"ל', 'מ״ל'], ['ml', 'מ״ל'],
  ['חבילה', 'חבילה'], ['חבילות', 'חבילה'], ['חב', 'חבילה'], ['חב׳', 'חבילה'], ['pack', 'חבילה'], ['packs', 'חבילה'],
  ['אריזה', 'אריזה'], ['אריזות', 'אריזה'], ['מארז', 'אריזה'], ['box', 'אריזה'],
  ['שקית', 'שקית'], ['שקיות', 'שקית'], ['bag', 'שקית'], ['bags', 'שקית'],
  ['בקבוק', 'בקבוק'], ['בקבוקים', 'בקבוק'], ['bottle', 'בקבוק'], ['bottles', 'בקבוק'],
  ['קופסה', 'קופסה'], ['קופסא', 'קופסה'], ['קופסאות', 'קופסה'], ['פחית', 'קופסה'], ['can', 'קופסה'], ['cans', 'קופסה'],
  ['צרור', 'צרור'], ['צרורות', 'צרור'], ['bunch', 'צרור'],
  ['תבנית', 'תבנית'], ['תבניות', 'תבנית'], ['tray', 'תבנית'],
]);

const HEBREW_NUM_WORDS = {
  'חצי': 0.5,
  'אחד': 1, 'אחת': 1,
  'שניים': 2, 'שתיים': 2, 'שני': 2, 'שתי': 2, 'זוג': 2,
  'שלוש': 3, 'שלושה': 3,
  'ארבע': 4, 'ארבעה': 4,
  'חמש': 5, 'חמישה': 5,
  'שש': 6, 'שישה': 6,
  'שבע': 7, 'שבעה': 7,
  'שמונה': 8,
  'תשע': 9, 'תשעה': 9,
  'עשר': 10, 'עשרה': 10,
};

export function parseItemString(rawText) {
  let text = String(rawText || '')
    .replace(/^[\s•\-–—*✓✔☐☑\d]+[.)]?\s+(?=[א-תa-zA-Z])/, (m) => {
      // Only strip bullet symbols, NOT quantities like "2 חלב"
      if (/^[\s•\-–—*✓✔☐☑]/.test(m)) return '';
      if (/^\s*\d+[.)]\s+/.test(m)) return '';
      return m;
    })
    .trim();

  if (!text) return null;

  let amount = 1;
  let unit = null;
  let explicitAmount = false;

  // Pattern 1: leading number + optional unit, e.g. "2 ק״ג עגבניות", "500 גרם חזה עוף", "3 חלב", "1.5 ליטר קולה", "2x חלב"
  const leadNumMatch = text.match(/^(\d+(?:[.,]\d+)?)\s*(?:x|×)?\s+(.+)$/i);
  if (leadNumMatch) {
    amount = parseFloat(leadNumMatch[1].replace(',', '.'));
    explicitAmount = true;
    text = leadNumMatch[2].trim();
  } else {
    // Pattern 1b: attached unit like "500g chicken" or "2kg tomatoes"
    const attachedMatch = text.match(/^(\d+(?:[.,]\d+)?)(kg|g|gr|ml|l|ק״ג|ק"ג|קג|גרם)\s+(.+)$/i);
    if (attachedMatch) {
      amount = parseFloat(attachedMatch[1].replace(',', '.'));
      explicitAmount = true;
      unit = UNIT_ALIASES.get(attachedMatch[2].toLowerCase()) || attachedMatch[2];
      text = attachedMatch[3].trim();
    } else {
      // Pattern 1c: Hebrew word number like "שני קוטג׳" or "חצי קילו עגבניות"
      const parts = text.split(/\s+/);
      if (parts.length >= 2 && HEBREW_NUM_WORDS[parts[0]] !== undefined) {
        amount = HEBREW_NUM_WORDS[parts[0]];
        explicitAmount = true;
        text = parts.slice(1).join(' ').trim();
      }
    }
  }

  // Check if next token is a known unit (e.g. "ק״ג עגבניות" or "חבילה פסטה")
  if (!unit) {
    const tokens = text.split(/\s+/);
    if (tokens.length >= 2) {
      const firstClean = tokens[0].toLowerCase().replace(/[.,:]/g, '');
      if (UNIT_ALIASES.has(firstClean)) {
        unit = UNIT_ALIASES.get(firstClean);
        text = tokens.slice(1).join(' ').trim();
      }
    }
  }

  // Pattern 2: trailing quantity like "חלב x2" or "עגבניות 2 ק״ג" or "ביצים (2)"
  if (!explicitAmount) {
    const trailMatch = text.match(/^(.+?)\s+(?:x|×)?(\d+(?:[.,]\d+)?)\s*([א-ת״"a-zA-Z']*)$/);
    if (trailMatch && !/\d+%$/.test(text)) {
      const maybeUnit = trailMatch[3].toLowerCase().replace(/[.,]/g, '');
      if (!maybeUnit || UNIT_ALIASES.has(maybeUnit)) {
        const candidateName = trailMatch[1].trim();
        // Avoid parsing percentage like "חלב 3%" as quantity 3
        if (candidateName.length >= 2) {
          amount = parseFloat(trailMatch[2].replace(',', '.'));
          if (maybeUnit && UNIT_ALIASES.has(maybeUnit)) unit = UNIT_ALIASES.get(maybeUnit);
          text = candidateName;
        }
      }
    }
  }

  // Extract inline note in parentheses e.g. "חלב (תנובה קרטון)"
  let notes = '';
  const parenMatch = text.match(/^(.+?)\s*\(([^)]+)\)\s*$/);
  if (parenMatch && !/תבנית|רביעייה|שישייה|32|12|חבילה/.test(parenMatch[2])) {
    text = parenMatch[1].trim();
    notes = parenMatch[2].trim();
  }

  const inferred = inferCategoryAndPrice(text);

  return {
    name: text,
    amount: Number.isFinite(amount) && amount > 0 ? amount : 1,
    unit: unit || inferred.default_unit || 'יח׳',
    category_id: inferred.category_id,
    price: inferred.estimated_price,
    barcode: inferred.barcode,
    notes,
  };
}

export function parseMultilineText(text) {
  const raw = String(text || '');
  // Split on newlines, or commas when single line has multiple items
  const lines = raw.includes('\n')
    ? raw.split(/\r?\n/)
    : raw.split(/[,،;]+/);

  return lines
    .map((line) => parseItemString(line))
    .filter((item) => item && item.name.length > 0);
}

// Built-in Israeli & International Recipes for Instant Offline AI Agent & Recipe-to-List
export const BUILTIN_RECIPES = [
  {
    id: 'shakshuka',
    names: ['שקשוקה', 'shakshuka'],
    title_he: 'שקשוקה ישראלית (ל-4 סועדים)',
    items: [
      { name: 'עגבניות', amount: 1, unit: 'ק״ג' },
      { name: 'עגבניות מרוסקות (מוטי)', amount: 1, unit: 'קופסה' },
      { name: 'פלפל אדום', amount: 2, unit: 'יח׳' },
      { name: 'בצל יבש', amount: 1, unit: 'יח׳' },
      { name: 'שום', amount: 1, unit: 'יח׳' },
      { name: 'ביצים L (תבנית 12)', amount: 1, unit: 'תבנית' },
      { name: 'פטרוזיליה', amount: 1, unit: 'צרור' },
      { name: 'שמן זית כתית מעולה', amount: 1, unit: 'בקבוק' },
      { name: 'חלה לשבת', amount: 1, unit: 'יח׳' },
    ],
  },
  {
    id: 'lasagna',
    names: ['לזניה', 'lasagna'],
    title_he: 'לזניה בשרית / איטלקית',
    items: [
      { name: 'דפי לזניה', amount: 1, unit: 'חבילה' },
      { name: 'בשר בקר טחון', amount: 0.5, unit: 'ק״ג' },
      { name: 'עגבניות מרוסקות (מוטי)', amount: 2, unit: 'קופסה' },
      { name: 'בצל יבש', amount: 2, unit: 'יח׳' },
      { name: 'שום', amount: 1, unit: 'יח׳' },
      { name: 'מוצרלה מגורדת', amount: 1, unit: 'שקית' },
      { name: 'פרמזן', amount: 1, unit: 'אריזה' },
      { name: 'גבינת ריקוטה', amount: 1, unit: 'יח׳' },
      { name: 'בזיליקום טרי', amount: 1, unit: 'אריזה' },
    ],
  },
  {
    id: 'bolognese',
    names: ['בולונז', 'פסטה בולונז', 'ספגטי', 'פסטה', 'bolognese', 'pasta'],
    title_he: 'פסטה בולונז משפחתית',
    items: [
      { name: 'פסטה ברילה 500 גרם', amount: 2, unit: 'חבילה' },
      { name: 'בשר בקר טחון', amount: 0.5, unit: 'ק״ג' },
      { name: 'עגבניות מרוסקות (מוטי)', amount: 2, unit: 'קופסה' },
      { name: 'בצל יבש', amount: 1, unit: 'יח׳' },
      { name: 'גזר', amount: 2, unit: 'יח׳' },
      { name: 'סלרי', amount: 1, unit: 'צרור' },
      { name: 'שום', amount: 1, unit: 'יח׳' },
      { name: 'פרמזן', amount: 1, unit: 'אריזה' },
    ],
  },
  {
    id: 'schnitzel',
    names: ['שניצל', 'שניצל ופירה', 'פירה', 'schnitzel'],
    title_he: 'שניצל ביתי ופירה',
    items: [
      { name: 'חזה עוף טרי', amount: 1, unit: 'ק״ג' },
      { name: 'פירורי לחם זהובים', amount: 1, unit: 'חבילה' },
      { name: 'ביצים L (תבנית 12)', amount: 1, unit: 'תבנית' },
      { name: 'תפוחי אדמה', amount: 1.5, unit: 'ק״ג' },
      { name: 'שמן קנולה 1 ליטר', amount: 1, unit: 'בקבוק' },
      { name: 'לימון', amount: 2, unit: 'יח׳' },
    ],
  },
  {
    id: 'shabbat',
    names: ['שבת', 'ארוחת שישי', 'שישי', 'קידוש', 'shabbat'],
    title_he: 'קניות לארוחת שישי',
    items: [
      { name: 'חלה לשבת', amount: 2, unit: 'יח׳' },
      { name: 'יין אדום יבש', amount: 1, unit: 'בקבוק' },
      { name: 'פילה סלמון טרי', amount: 1, unit: 'ק״ג' },
      { name: 'כרעיים עוף', amount: 1.5, unit: 'ק״ג' },
      { name: 'תפוחי אדמה', amount: 2, unit: 'ק״ג' },
      { name: 'אורז בסמטי 1 ק״ג', amount: 1, unit: 'ק״ג' },
      { name: 'חסה ערבית', amount: 1, unit: 'יח׳' },
      { name: 'עגבניות שרי', amount: 1, unit: 'אריזה' },
      { name: 'חומוס אחלה', amount: 1, unit: 'יח׳' },
      { name: 'טחינה גולמית אל ארז', amount: 1, unit: 'יח׳' },
    ],
  },
  {
    id: 'bbq',
    names: ['מנגל', 'על האש', 'ברביקיו', 'bbq'],
    title_he: 'רשימה לעל האש / מנגל',
    items: [
      { name: 'קבב / המבורגר', amount: 2, unit: 'אריזה' },
      { name: 'כרעיים עוף', amount: 1.5, unit: 'ק״ג' },
      { name: 'פיתות (חבילה)', amount: 2, unit: 'חבילה' },
      { name: 'חומוס אחלה', amount: 2, unit: 'יח׳' },
      { name: 'טחינה מוכנה', amount: 1, unit: 'יח׳' },
      { name: 'מלפפון חמוץ במלח', amount: 1, unit: 'קופסה' },
      { name: 'עגבניות', amount: 1, unit: 'ק״ג' },
      { name: 'בצל יבש', amount: 1, unit: 'ק״ג' },
      { name: 'שישיית מים מינרליים', amount: 1, unit: 'אריזה' },
      { name: 'קוקה קולה זירו 1.5 ליטר', amount: 2, unit: 'בקבוק' },
      { name: 'שקיות אשפה 75×90', amount: 1, unit: 'חבילה' },
    ],
  },
  {
    id: 'pancakes',
    names: ['פנקייק', 'פנקייקים', 'pancake', 'pancakes'],
    title_he: 'פנקייקים לשבת בבוקר',
    items: [
      { name: 'קמח לבן 1 ק״ג', amount: 1, unit: 'ק״ג' },
      { name: 'חלב תנובה 3%', amount: 1, unit: 'ליטר' },
      { name: 'ביצים L (תבנית 12)', amount: 1, unit: 'תבנית' },
      { name: 'חמאה תנובה 200 גרם', amount: 1, unit: 'יח׳' },
      { name: 'אבקת אפייה וסוכר וניל', amount: 1, unit: 'חבילה' },
      { name: 'דבש טהור', amount: 1, unit: 'יח׳' },
      { name: 'תותים', amount: 1, unit: 'אריזה' },
      { name: 'בננות', amount: 0.5, unit: 'ק״ג' },
    ],
  },
  {
    id: 'stirfry',
    names: ['מוקפץ', 'נודלס', 'אסייתי', 'stir fry', 'noodles'],
    title_he: 'מוקפץ עוף וירקות',
    items: [
      { name: 'חזה עוף טרי', amount: 0.7, unit: 'ק״ג' },
      { name: 'אטריות נודלס', amount: 2, unit: 'חבילה' },
      { name: 'גזר', amount: 0.5, unit: 'ק״ג' },
      { name: 'פלפל אדום', amount: 2, unit: 'יח׳' },
      { name: 'כרוב לבן', amount: 1, unit: 'יח׳' },
      { name: 'ברוקולי', amount: 1, unit: 'יח׳' },
      { name: 'בצל ירוק', amount: 1, unit: 'צרור' },
      { name: 'רוטב סויה קיקומן', amount: 1, unit: 'בקבוק' },
    ],
  },
  {
    id: 'pizza',
    names: ['פיצה', 'pizza'],
    title_he: 'פיצה ביתית',
    items: [
      { name: 'קמח לבן 1 ק״ג', amount: 1, unit: 'ק״ג' },
      { name: 'עגבניות מרוסקות (מוטי)', amount: 1, unit: 'קופסה' },
      { name: 'מוצרלה מגורדת', amount: 2, unit: 'שקית' },
      { name: 'פטריות שמפיניון', amount: 1, unit: 'אריזה' },
      { name: 'בזיליקום טרי', amount: 1, unit: 'אריזה' },
      { name: 'שמן זית כתית מעולה', amount: 1, unit: 'בקבוק' },
    ],
  },
  {
    id: 'salad',
    names: ['סלט', 'סלט ישראלי', 'סלט יווני', 'salad'],
    title_he: 'סלט ישראלי / יווני עשיר',
    items: [
      { name: 'עגבניות', amount: 0.5, unit: 'ק״ג' },
      { name: 'מלפפונים', amount: 0.5, unit: 'ק״ג' },
      { name: 'חסה ערבית', amount: 1, unit: 'יח׳' },
      { name: 'בצל סגול', amount: 1, unit: 'יח׳' },
      { name: 'גבינה בולגרית 5%', amount: 1, unit: 'יח׳' },
      { name: 'לימון', amount: 2, unit: 'יח׳' },
      { name: 'שמן זית כתית מעולה', amount: 1, unit: 'בקבוק' },
    ],
  },
];

export function matchBuiltinRecipe(text) {
  const q = String(text || '').toLowerCase();
  for (const r of BUILTIN_RECIPES) {
    if (r.names.some((n) => q.includes(n))) return r;
  }
  return null;
}
