// Authentic AddIt Product Visual Artwork Map (matches AddIt's iconic product thumbnails in Rows & 3-Column Tiles)

const PRODUCT_ART: [RegExp, string][] = [
  [/עגבני|tomato|שרי/i, '🍅'],
  [/מלפפו|cucumber/i, '🥒'],
  [/אבוקדו|avocado/i, '🥑'],
  [/בננ|banana/i, '🍌'],
  [/תפוח(?!י אדמה)|apple/i, '🍎'],
  [/תפוחי אדמה|תפוח אדמה|תפו״א|potato/i, '🥔'],
  [/בטטה|sweet potato/i, '🍠'],
  [/בצל|onion/i, '🧅'],
  [/שום|garlic/i, '🧄'],
  [/גזר|carrot/i, '🥕'],
  [/פלפל|גמבה|pepper/i, '🫑'],
  [/חריף|צ׳ילי|chili/i, '🌶️'],
  [/חסה|כרוב|עלים|סלרי|סלט|lettuce|cabbage/i, '🥬'],
  [/ברוקולי|broccoli/i, '🥦'],
  [/חציל|eggplant/i, '🍆'],
  [/קישוא|zucchini/i, '🥒'],
  [/לימון|lemon/i, '🍋'],
  [/תפוז|orange/i, '🍊'],
  [/תות|strawberr/i, '🍓'],
  [/ענב|grape/i, '🍇'],
  [/אבטיח|watermelon/i, '🍉'],
  [/פטרי|mushroom/i, '🍄'],
  [/כוסברה|פטרוזיליה|בזיליקום|נענע|herb/i, '🌿'],
  [/תירס|corn/i, '🌽'],
  [/חלב|שוקו|milk/i, '🥛'],
  [/ביצ|egg/i, '🥚'],
  [/קוטג|גבינ|מוצרלה|פרמזן|ריקוטה|בולגרית|cheese/i, '🧀'],
  [/חמאה|butter/i, '🧈'],
  [/יוגורט|שמנת|מילקי|yogurt|cream/i, '🥛'],
  [/חומוס|טחינה|hummus/i, '🥣'],
  [/לחם|חלה|בגט|לחמני|bread|challah/i, '🍞'],
  [/פיתה|פיתות|טורטי|pita/i, '🫓'],
  [/קרואסון|מאפה|croissant/i, '🥐'],
  [/עוף|שניצל|כרעיים|פרגית|chicken/i, '🍗'],
  [/בשר|בקר|קבב|המבורגר|סטייק|beef|meat/i, '🥩'],
  [/סלמון|דג|טונה|fish|salmon|tuna/i, '🐟'],
  [/פסטה|ספגטי|לזניה|נודלס|pasta|lasagna/i, '🍝'],
  [/אורז|קוסקוס|פתיתים|rice/i, '🍚'],
  [/קמח|סוכר|מלח|תבלין|פירורי|flour|sugar/i, '🧂'],
  [/שמן זית|זית|olive/i, '🫒'],
  [/שמן|oil/i, '🫗'],
  [/רוטב|רסק|קטשופ|מיונז|סויה|sauce/i, '🥫'],
  [/דבש|honey/i, '🍯'],
  [/קפה|coffee/i, '☕'],
  [/תה|tea/i, '🫖'],
  [/מים|סודה|water/i, '💧'],
  [/קולה|מיץ|שתייה|cola|juice/i, '🥤'],
  [/יין|wine/i, '🍷'],
  [/בירה|beer/i, '🍺'],
  [/גלידה|ארטיק|ice cream/i, '🍨'],
  [/פיצה|pizza/i, '🍕'],
  [/במבה|חטיף|צ׳יפס|bamba|snack/i, '🥨'],
  [/שוקולד|chocolate/i, '🍫'],
  [/עוגי|פתי בר|cookie/i, '🍪'],
  [/אגוז|שקד|פיצוח|nut/i, '🥜'],
  [/נייר טואלט|טישו|toilet/i, '🧻'],
  [/סבון|כלים|כביסה|שמפו|ניקיון|soap|clean/i, '🧴'],
  [/ספוג|מטלית|אקונומיקה/i, '🧽'],
  [/שיניים|toothpaste/i, '🪥'],
  [/חיתול|מגבונ|תינוק|baby/i, '👶'],
];

const CATEGORY_FALLBACK_ART: Record<string, string> = {
  produce: '🥗',
  dairy: '🥛',
  bakery: '🍞',
  meat: '🥩',
  pantry: '🍝',
  canned: '🥫',
  drinks: '🥤',
  frozen: '🧊',
  snacks: '🍪',
  cleaning: '🧴',
  pharma: '🪥',
  other: '🛒',
};

export function getProductArt(name: string, categoryId?: string): string {
  for (const [rx, art] of PRODUCT_ART) {
    if (rx.test(name)) return art;
  }
  return CATEGORY_FALLBACK_ART[categoryId || 'other'] || '🛒';
}

export function getCategorySoftBg(color: string, dark = false): string {
  // Subtle tinted square behind category icon (exact AddIt look)
  const hex = (color || '#0E2A47').replace('#', '');
  if (hex.length !== 6) return dark ? 'rgba(255,255,255,0.08)' : 'rgba(14,42,71,0.10)';
  const r = parseInt(hex.slice(0, 2), 16);
  const g = parseInt(hex.slice(2, 4), 16);
  const b = parseInt(hex.slice(4, 6), 16);
  return `rgba(${r}, ${g}, ${b}, ${dark ? 0.2 : 0.14})`;
}
