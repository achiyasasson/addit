// Authentic AddIt Tips & Tricks Screen ("טיפים וטריקים") — 1:1 Match to Screenshots 1, 3, 4, 7, 9
import React from 'react';
import type { Lang } from '../types';
import { Icon } from './Icons';

interface TipsViewProps {
  lang: Lang;
  onBack: () => void;
}

interface TipItem {
  emoji: string;
  title: string;
  desc: string;
}

interface TipSection {
  heading: string;
  items: TipItem[];
}

const HE_SECTIONS: TipSection[] = [
  {
    heading: 'מחירים',
    items: [
      {
        emoji: '📷',
        title: 'סריקה או חיפוש לרשימה',
        desc: 'הקישו על כפתור הברקוד בשורת ההוספה: המצלמה נפתחת מיד. סרקו מוצר כדי לראות איפה הכי משתלם ולהוסיף אותו, או חפשו כל מוצר. בחירת חנות היא אופציונלית.',
      },
      {
        emoji: '🏷️',
        title: 'השוואת מחירים',
        desc: 'פתחו את מחירים מהתפריט כדי לחפש מוצר ולראות את המחיר שלו בכל החנויות באזור.',
      },
      {
        emoji: '🛒',
        title: 'השוואת כל הרשימה',
        desc: 'ברשימת קניות, פתחו את התפריט ⋮ ← השוואת מחירים וראו כמה עולה כל הרשימה בכל סופר לידכם.',
      },
      {
        emoji: '🔔',
        title: 'מעקב אחרי מחיר',
        desc: 'בעמוד המחיר של מוצר, לחצו על הפעמון כדי לעקוב. המוצרים שבמעקב מחכים במחירים ← מעקב מחירים.',
      },
      {
        emoji: '🧾',
        title: 'סריקת קבלה',
        desc: 'במחירים, סרקו קבלה מהסופר כדי לשמור כמה שילמתם ולראות אם היה זול יותר במקום אחר.',
      },
    ],
  },
  {
    heading: 'הוספת מוצרים',
    items: [
      {
        emoji: '🔢',
        title: 'כתבו את הכמות עם השם',
        desc: 'כתבו „2 חלב“, „חלב x2“ או „1.5 ק"ג עגבניות“ – הכמות והיחידה יתמלאו לבד.',
      },
      {
        emoji: '🕒',
        title: 'להוסיף שוב את מה שקונים תמיד',
        desc: 'כשתיבת ההוספה ריקה, לחצו על השעון ל„נוספו לאחרונה“. לחיצה על מוצר מוסיפה אותו שוב – החלון נשאר פתוח כדי להוסיף כמה.',
      },
      {
        emoji: '🧺',
        title: 'הוספה מהקטלוג',
        desc: 'כשתיבת ההוספה ריקה, לחצו על הסל כדי לעבור על כל המוצרים לפי קטגוריה. לחיצה מוסיפה, לחיצה נוספת מגדילה את הכמות.',
      },
      {
        emoji: '🪄',
        title: 'סידור אוטומטי של „אחר“',
        desc: '⋮ ← סידור אוטומטי לקטגוריות מציע קטגוריה לכל מוצר שנמצא ב„אחר“. אתם מאשרים לפני שמשהו זז.',
      },
      {
        emoji: '📦',
        title: 'ניהול קטלוג חדש',
        desc: 'בתפריט הצד ← ניהול קטלוג, הקטגוריות מופיעות עכשיו כלשוניות למעלה. הקישו על מוצר כדי לשנות שם, קטגוריה, תמונה או ברקוד. החזיקו מוצר וגררו אותו ללשונית כדי להעביר אותו, או הקישו בחירה כדי להעביר כמה מוצרים יחד. תמיד אפשר לבטל.',
      },
    ],
  },
  {
    heading: 'בתוך הרשימה',
    items: [
      {
        emoji: '✋',
        title: 'לחיצה ארוכה כדי להזיז',
        desc: 'לחצו לחיצה ארוכה על מוצר וגררו אותו למקום חדש – או שחררו אותו על כותרת של קטגוריה אחרת כדי להעביר אותו אליה.',
      },
      {
        emoji: '↩️',
        title: 'מחקתם בטעות? בטל',
        desc: 'אחרי מחיקת מוצר, סמן הכל או ניקוי העגלה מופיע לכמה שניות פס „בטל“. לחיצה עליו מחזירה הכל. גם סימון מוצר מציג לרגע פס „בטל“.',
      },
      {
        emoji: '🛒',
        title: 'להתחיל קנייה חדשה בלחיצה',
        desc: 'לפס „בעגלה“ יש איפוס (מבטל את הסימון של הכל, מוכן לפעם הבאה) ומחיקה (מוחק את מה שקניתם).',
      },
      {
        emoji: '➕',
        title: 'לשנות הרבה כמויות מהר',
        desc: '⋮ ← מצב עריכה מוסיף לכל שורה כפתורי - / + וכפתור מחיקה.',
      },
      {
        emoji: '🎨',
        title: 'שינוי שם או צבע לקטגוריה',
        desc: 'לחצו על כותרת של קטגוריה ברשימה כדי לשנות את השם והצבע שלה.',
      },
      {
        emoji: '🔄',
        title: 'משיכה למטה לסנכרון',
        desc: 'משכו את הרשימה למטה כדי לקבל את השינויים האחרונים מכל השותפים. גם לחיצה על הענן מסנכרנת.',
      },
      {
        emoji: '⚙️',
        title: 'לחיצה על שם הרשימה פותחת הגדרות',
        desc: 'לחצו על שם הרשימה למעלה כדי לפתוח את הגדרות הרשימה: מיון, מראה, תמונות ועוד.',
      },
      {
        emoji: '🏷️',
        title: 'תגיות + סינון',
        desc: 'תייגו פריטים (קוסטקו, מסיבה...) במסך עריכת הפריט. כדי לראות רק תגית אחת, הפעילו בהגדרות הרשימה ← כפתור סינון לפי תגית, והקישו על כפתור התגית ליד שורת ההוספה. כשתגית נבחרה, גם פריטים חדשים מקבלים אותה.',
      },
    ],
  },
  {
    heading: 'להתאים לעצמכם',
    items: [
      {
        emoji: '🧾',
        title: 'שורות, אריחים או קבלה',
        desc: 'הגדרות רשימה ← מראה הרשימה. באריחים, לחיצה מסמנת מוצר ולחיצה ארוכה (או ⓘ) פותחת אותו.',
      },
      {
        emoji: '🏷️',
        title: 'כותרות קטגוריה בולטות',
        desc: 'הגדרות רשימה ← כותרות קטגוריה: מודגש, פס צבע או כרטיסים.',
      },
      {
        emoji: '🙈',
        title: 'מעדיפים רשימה נקייה?',
        desc: 'הגדרות רשימה ← תמונות מסתיר את התמונות ברשימה הזו. כדי לוותר על האימוג׳ים האוטומטיים בכל מקום, כבו את הגדרות ← תמונות אימוג׳י אוטומטיות.',
      },
      {
        emoji: '🔍',
        title: 'הגדלת תמונות מוצר',
        desc: 'לחצו על תמונה של מוצר כדי לראות אותה במסך מלא. צביטה או לחיצה כפולה מגדילות, החלקה עוברת בין תמונות.',
      },
      {
        emoji: '⏱️',
        title: 'המוצר האחרון שסימנתם למעלה',
        desc: 'הגדרות רשימה ← סדר בעגלה ← סומנו לאחרונה מציג קודם את מה שהכנסתם עכשיו לעגלה, במקום לפי א-ב.',
      },
      {
        emoji: '💰',
        title: 'סרגל הסיכום כמו שאתם רוצים',
        desc: 'לחצו על סרגל הסיכום בתחתית הרשימה כדי להפוך אותו לצף או מוצמד, להציג מחירים או להסתיר. מחזירים אותו מ־⋮ ← הצגת סרגל הסיכום.',
      },
      {
        emoji: '📌',
        title: 'להצמיד את הכפתורים שאתם אוהבים',
        desc: 'הגדרות רשימה ← כפתורים מעל הרשימה: בחרו 2 מתוך עריכה, סנכרון, חיפוש או עדכוני רשימה שיופיעו בכותרת. השאר נשארים ב־⋮.',
      },
      {
        emoji: '🌙',
        title: 'טקסט גדול יותר, מצב כהה',
        desc: 'בהגדרות אפשר לשנות את גודל הגופן ברשימה (5 דרגות) ולבחור בהיר / כהה / כמו בטלפון.',
      },
    ],
  },
  {
    heading: 'מסך הבית',
    items: [
      {
        emoji: '💻',
        title: 'AddIt גם במחשב',
        desc: 'פתחו את AddIt בכל דפדפן והתחברו עם Google או עם האימייל. הרשימות מסתנכרנות עם הטלפון בזמן אמת.',
      },
      {
        emoji: '📦',
        title: 'לסדר את הרשימות',
        desc: 'לחיצה ארוכה על כרטיס רשימה וגרירה למקום חדש.',
      },
      {
        emoji: '📋',
        title: 'לשכפל רשימה',
        desc: '⋮ בכרטיס רשימה ← שכפל רשימה יוצר עותק – נוח לקנייה שבועית או לרשימת ציוד.',
      },
      {
        emoji: '👉',
        title: 'החלקה בין קניות למשימות',
        desc: 'במסך הבית, החליקו ימינה או שמאלה כדי לעבור בין הלשוניות.',
      },
      {
        emoji: '⬛',
        title: 'לראות יותר רשימות בבת אחת',
        desc: 'השתמשו במתג רשימה / רשת מעל הרשימות כדי להציג שלושה כרטיסים בשורה.',
      },
      {
        emoji: '📱',
        title: 'הרשימה על מסך הבית של הטלפון',
        desc: 'הוסיפו את AddIt למסך הבית בטלפון (PWA) ובחרו רשימה. לחיצה על מוצר מסמנת אותו מיד.',
      },
      {
        emoji: '🚀',
        title: 'להיפתח ישר לרשימה',
        desc: 'הגדרות ← רשימה בעליית האפליקציה פותחת את הרשימה שבחרתם בכל פעם שהאפליקציה עולה.',
      },
      {
        emoji: '🤖',
        title: 'לבקש מעוזר AI להוסיף פריטים',
        desc: 'תפריט ← עוזרי AI מחבר את AddIt ל-Claude, ל-ChatGPT, ל-Meta Muse ולעוזרים אחרים. התחברתם עם Google או אימייל? אשרו שם את החיבור בלחיצה.',
      },
    ],
  },
  {
    heading: 'לשתף ולקנות ביחד',
    items: [
      {
        emoji: '🔗',
        title: 'לשתף רשימה בלינק',
        desc: 'לחצו על כפתור השיתוף ברשימה ושלחו קישור בוואטסאפ. כל מי שנכנס רואה שינויים בזמן אמת.',
      },
      {
        emoji: '👥',
        title: 'לראות מי קונה איתכם',
        desc: 'האותיות הצבעוניות על כל כרטיס רשימה מראות את כל השותפים המשותפים לרשימה.',
      },
    ],
  },
];

const EN_SECTIONS: TipSection[] = [
  {
    heading: 'Prices',
    items: [
      { emoji: '📷', title: 'Scan or search into your list', desc: 'Tap the barcode button in the add bar to scan a product, compare prices, and add it right away.' },
      { emoji: '🏷️', title: 'Compare supermarket prices', desc: 'Open Prices from the drawer to compare your basket across Israeli supermarket chains.' },
      { emoji: '🧾', title: 'Save & track receipts', desc: 'Save your completed cart as a receipt and restock items in one tap.' },
    ],
  },
  {
    heading: 'Adding Items',
    items: [
      { emoji: '🔢', title: 'Type quantity with the name', desc: 'Type "2 milk" or "1.5 kg tomatoes" — quantity and unit fill in automatically.' },
      { emoji: '📦', title: 'Catalog management', desc: 'Open Manage Catalog from the drawer to browse by category tabs and add products quickly.' },
    ],
  },
  {
    heading: 'Home Screen & AI',
    items: [
      { emoji: '⬛', title: 'See more lists at once', desc: 'Use the List / Grid toggle above your lists to view three cards per row.' },
      { emoji: '📋', title: 'Duplicate a list', desc: 'Open ⋮ on any list card → Duplicate list to create a copy for weekly shopping.' },
      { emoji: '🤖', title: 'Connect AI Assistants (MCP)', desc: 'Menu → AI Assistants connects AddIt to Claude, ChatGPT, Meta Muse, and other MCP assistants.' },
    ],
  },
];

export function TipsView({ lang, onBack }: TipsViewProps) {
  const isHe = lang === 'he';
  const sections = isHe ? HE_SECTIONS : EN_SECTIONS;

  return (
    <div className="main-pane">
      {/* Curved Deep Navy Header matching Screenshots 1, 3, 4, 7, 9 */}
      <header className="addit-curved-header" style={{ paddingBottom: 18 }}>
        <div className="addit-bar-top" style={{ maxWidth: 680 }}>
          <div className="addit-header-title-wrap">
            <button
              type="button"
              className="addit-header-btn"
              onClick={onBack}
              aria-label={isHe ? 'חזרה' : 'Back'}
            >
              <Icon name={isHe ? 'arrow-right' : 'arrow-left'} size={22} />
            </button>
            <h1 className="addit-header-title">{isHe ? 'טיפים וטריקים' : 'Tips & Tricks'}</h1>
          </div>
        </div>
      </header>

      <div className="addit-tips-body">
        {sections.map((section) => (
          <section key={section.heading} className="addit-tips-section">
            <h2 className="addit-tips-section-title">{section.heading}</h2>
            <div className="addit-tips-card">
              {section.items.map((tip) => (
                <div key={tip.title} className="addit-tip-row">
                  <span className="addit-tip-icon-box" aria-hidden="true">
                    {tip.emoji}
                  </span>
                  <div className="addit-tip-content">
                    <div className="addit-tip-title">{tip.title}</div>
                    <div className="addit-tip-desc">{tip.desc}</div>
                  </div>
                </div>
              ))}
            </div>
          </section>
        ))}
      </div>
    </div>
  );
}
