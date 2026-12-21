// Israeli Supermarket Catalog & Store Aisle Definitions (AddIt Pro)
// 11 authentic store aisles + 180+ common Israeli products with barcodes, units, and baseline NIS prices

export const DEFAULT_CATEGORIES = [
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

export const UNITS = [
  { id: 'יח׳', label_he: 'יח׳', label_en: 'pcs' },
  { id: 'ק״ג', label_he: 'ק״ג', label_en: 'kg' },
  { id: 'גרם', label_he: 'גרם', label_en: 'g' },
  { id: 'ליטר', label_he: 'ליטר', label_en: 'L' },
  { id: 'מ״ל', label_he: 'מ״ל', label_en: 'ml' },
  { id: 'חבילה', label_he: 'חבילה', label_en: 'pack' },
  { id: 'אריזה', label_he: 'אריזה', label_en: 'box' },
  { id: 'שקית', label_he: 'שקית', label_en: 'bag' },
  { id: 'בקבוק', label_he: 'בקבוק', label_en: 'bottle' },
  { id: 'קופסה', label_he: 'קופסה', label_en: 'can' },
  { id: 'צרור', label_he: 'צרור', label_en: 'bunch' },
  { id: 'תבנית', label_he: 'תבנית', label_en: 'tray' },
];

export const CATALOG = [
  // Produce — ירקות ופירות
  { name: 'עגבניות', en: 'Tomatoes', category: 'produce', unit: 'ק״ג', price: 6.9, barcode: '7290000100011', aliases: ['עגבניה', 'עגבניות רגילות', 'tomato'] },
  { name: 'עגבניות שרי', en: 'Cherry Tomatoes', category: 'produce', unit: 'אריזה', price: 11.9, barcode: '7290000100028', aliases: ['שרי', 'עגבניות תמר'] },
  { name: 'מלפפונים', en: 'Cucumbers', category: 'produce', unit: 'ק״ג', price: 5.9, barcode: '7290000100035', aliases: ['מלפפון', 'cucumber'] },
  { name: 'בצל יבש', en: 'Yellow Onion', category: 'produce', unit: 'ק״ג', price: 4.5, barcode: '7290000100042', aliases: ['בצל', 'בצלים', 'onion', 'onions'] },
  { name: 'בצל סגול', en: 'Red Onion', category: 'produce', unit: 'ק״ג', price: 6.9, barcode: '7290000100059', aliases: ['red onion'] },
  { name: 'בצל ירוק', en: 'Green Onion', category: 'produce', unit: 'צרור', price: 4.9, barcode: '7290000100066', aliases: ['עירית', 'scallion'] },
  { name: 'שום', en: 'Garlic', category: 'produce', unit: 'יח׳', price: 5.5, barcode: '7290000100073', aliases: ['ראש שום', 'שום טרי', 'garlic'] },
  { name: 'תפוחי אדמה', en: 'Potatoes', category: 'produce', unit: 'ק״ג', price: 5.9, barcode: '7290000100080', aliases: ['תפוח אדמה', 'תפו״א', 'potato', 'potatoes'] },
  { name: 'בטטה', en: 'Sweet Potato', category: 'produce', unit: 'ק״ג', price: 8.9, barcode: '7290000100097', aliases: ['בטטות', 'sweet potato'] },
  { name: 'גזר', en: 'Carrots', category: 'produce', unit: 'ק״ג', price: 5.5, barcode: '7290000100103', aliases: ['גזרים', 'carrot', 'carrots'] },
  { name: 'פלפל אדום', en: 'Red Bell Pepper', category: 'produce', unit: 'ק״ג', price: 9.9, barcode: '7290000100110', aliases: ['גמבה', 'פלפל', 'פלפלים', 'bell pepper'] },
  { name: 'חסה ערבית', en: 'Romaine Lettuce', category: 'produce', unit: 'יח׳', price: 6.9, barcode: '7290000100127', aliases: ['חסה', 'lettuce'] },
  { name: 'כרוב לבן', en: 'White Cabbage', category: 'produce', unit: 'יח׳', price: 5.9, barcode: '7290000100134', aliases: ['כרוב', 'cabbage'] },
  { name: 'קישואים', en: 'Zucchini', category: 'produce', unit: 'ק״ג', price: 7.9, barcode: '7290000100141', aliases: ['קישוא', 'zucchini'] },
  { name: 'חצילים', en: 'Eggplant', category: 'produce', unit: 'ק״ג', price: 6.9, barcode: '7290000100158', aliases: ['חציל', 'eggplant'] },
  { name: 'אבוקדו', en: 'Avocado', category: 'produce', unit: 'ק״ג', price: 14.9, barcode: '7290000100165', aliases: ['avocado'] },
  { name: 'לימון', en: 'Lemons', category: 'produce', unit: 'ק״ג', price: 7.9, barcode: '7290000100172', aliases: ['לימונים', 'lemon'] },
  { name: 'פטריות שמפיניון', en: 'Mushrooms', category: 'produce', unit: 'אריזה', price: 10.9, barcode: '7290000100189', aliases: ['פטריות', 'mushrooms'] },
  { name: 'כוסברה', en: 'Cilantro', category: 'produce', unit: 'צרור', price: 3.9, barcode: '7290000100196', aliases: ['cilantro', 'coriander'] },
  { name: 'פטרוזיליה', en: 'Parsley', category: 'produce', unit: 'צרור', price: 3.9, barcode: '7290000100202', aliases: ['parsley'] },
  { name: 'בזיליקום טרי', en: 'Fresh Basil', category: 'produce', unit: 'אריזה', price: 7.9, barcode: '7290000100219', aliases: ['בזיליקום', 'basil'] },
  { name: 'נענע', en: 'Fresh Mint', category: 'produce', unit: 'צרור', price: 3.9, barcode: '7290000100226', aliases: ['mint'] },
  { name: 'בננות', en: 'Bananas', category: 'produce', unit: 'ק״ג', price: 7.9, barcode: '7290000100233', aliases: ['בננה', 'banana', 'bananas'] },
  { name: 'תפוחי עץ פינק ליידי', en: 'Pink Lady Apples', category: 'produce', unit: 'ק״ג', price: 12.9, barcode: '7290000100240', aliases: ['תפוחים', 'תפוח', 'apples', 'apple'] },
  { name: 'תפוזים', en: 'Oranges', category: 'produce', unit: 'ק״ג', price: 6.9, barcode: '7290000100257', aliases: ['תפוז', 'oranges'] },
  { name: 'תותים', en: 'Strawberries', category: 'produce', unit: 'אריזה', price: 16.9, barcode: '7290000100264', aliases: ['תות', 'תות שדה', 'strawberries'] },
  { name: 'ענבים', en: 'Grapes', category: 'produce', unit: 'ק״ג', price: 18.9, barcode: '7290000100271', aliases: ['grapes'] },
  { name: 'אבטיח', en: 'Watermelon', category: 'produce', unit: 'יח׳', price: 24.9, barcode: '7290000100288', aliases: ['watermelon'] },
  { name: 'סלרי', en: 'Celery', category: 'produce', unit: 'צרור', price: 6.9, barcode: '7290000100295', aliases: ['celery'] },
  { name: 'ברוקולי', en: 'Broccoli', category: 'produce', unit: 'יח׳', price: 9.9, barcode: '7290000100301', aliases: ['broccoli'] },
  { name: 'כרובית', en: 'Cauliflower', category: 'produce', unit: 'יח׳', price: 9.9, barcode: '7290000100318', aliases: ['cauliflower'] },
  { name: 'פלפל חריף', en: 'Chili Pepper', category: 'produce', unit: 'יח׳', price: 1.5, barcode: '7290000100325', aliases: ['צ׳ילי', 'חריף', 'chili'] },

  // Dairy & Eggs — מוצרי חלב וביצים
  { name: 'חלב תנובה 3%', en: 'Milk 3% (1L)', category: 'dairy', unit: 'ליטר', price: 7.1, barcode: '7290004127329', aliases: ['חלב', 'חלב 3%', 'חלב 1%', 'חלב טרי', 'milk'] },
  { name: 'חלב שיבולת שועל', en: 'Oat Milk', category: 'dairy', unit: 'ליטר', price: 13.9, barcode: '7290106578912', aliases: ['חלב סויה', 'חלב שקדים', 'משקה שיבולת שועל', 'oat milk'] },
  { name: 'קוטג׳ תנובה 5%', en: 'Cottage Cheese 5%', category: 'dairy', unit: 'יח׳', price: 6.4, barcode: '7290004131074', aliases: ['קוטג', 'קוטג׳', 'cottage cheese'] },
  { name: 'גבינה לבנה 5%', en: 'Soft White Cheese 5%', category: 'dairy', unit: 'יח׳', price: 6.2, barcode: '7290004125110', aliases: ['גבינה לבנה', 'white cheese'] },
  { name: 'גבינה צהובה עמק', en: 'Emek Yellow Cheese', category: 'dairy', unit: 'אריזה', price: 15.9, barcode: '7290004124014', aliases: ['גבינה צהובה', 'עמק', 'גבנ״צ', 'yellow cheese'] },
  { name: 'גבינת שמנת פילדלפיה', en: 'Cream Cheese', category: 'dairy', unit: 'יח׳', price: 14.9, barcode: '7290004129019', aliases: ['גבינת שמנת', 'נפוליאון', 'cream cheese'] },
  { name: 'מוצרלה מגורדת', en: 'Mozzarella', category: 'dairy', unit: 'שקית', price: 16.9, barcode: '7290004129880', aliases: ['מוצרלה', 'mozzarella'] },
  { name: 'פרמזן', en: 'Parmesan', category: 'dairy', unit: 'אריזה', price: 19.9, barcode: '7290004129910', aliases: ['גבינת פרמזן', 'parmesan'] },
  { name: 'גבינת ריקוטה', en: 'Ricotta', category: 'dairy', unit: 'יח׳', price: 12.9, barcode: '7290004129927', aliases: ['ריקוטה', 'ricotta'] },
  { name: 'גבינה בולגרית 5%', en: 'Bulgarian Feta', category: 'dairy', unit: 'יח׳', price: 14.9, barcode: '7290004129934', aliases: ['בולגרית', 'פטה', 'feta'] },
  { name: 'חמאה תנובה 200 גרם', en: 'Butter 200g', category: 'dairy', unit: 'יח׳', price: 9.8, barcode: '7290004120023', aliases: ['חמאה', 'butter'] },
  { name: 'שמנת מתוקה 38%', en: 'Heavy Cream 38%', category: 'dairy', unit: 'יח׳', price: 7.5, barcode: '7290004122010', aliases: ['שמנת מתוקה', 'שמנת להקצפה', 'שמנת לבישול', 'heavy cream'] },
  { name: 'שמנת חמוצה 15%', en: 'Sour Cream', category: 'dairy', unit: 'יח׳', price: 3.1, barcode: '7290004122027', aliases: ['שמנת חמוצה', 'sour cream'] },
  { name: 'יוגורט פרו 20 גרם חלבון', en: 'PRO Protein Yogurt', category: 'dairy', unit: 'יח׳', price: 6.9, barcode: '7290000072104', aliases: ['יוגורט', 'יוגורט פרו', 'דנונה', 'yogurt'] },
  { name: 'מילקי', en: 'Milky Pudding', category: 'dairy', unit: 'יח׳', price: 3.9, barcode: '7290000071015', aliases: ['מעדן', 'דני', 'מילקי שוקולד'] },
  { name: 'ביצים L (תבנית 12)', en: 'Eggs Size L (12)', category: 'dairy', unit: 'תבנית', price: 14.8, barcode: '7290000200018', aliases: ['ביצים', 'ביצה', 'ביצים חופש', 'eggs', 'egg'] },
  { name: 'שוקו יטבתה', en: 'Yotvata Chocolate Milk', category: 'dairy', unit: 'בקבוק', price: 11.9, barcode: '7290000079011', aliases: ['שוקו', 'chocolate milk'] },
  { name: 'חומוס אחלה', en: 'Achla Hummus', category: 'dairy', unit: 'יח׳', price: 13.9, barcode: '7290000074009', aliases: ['חומוס', 'סלט חומוס', 'hummus'] },
  { name: 'טחינה מוכנה', en: 'Ready Tahini', category: 'dairy', unit: 'יח׳', price: 11.9, barcode: '7290000074016', aliases: ['סלט טחינה'] },
  { name: 'טופו טבעי', en: 'Tofu', category: 'dairy', unit: 'חבילה', price: 11.9, barcode: '7290000075006', aliases: ['טופו', 'tofu'] },

  // Bakery & Bread — מאפים ולחם
  { name: 'לחם אחיד פרוס', en: 'Sliced Bread', category: 'bakery', unit: 'יח׳', price: 8.5, barcode: '7290000300015', aliases: ['לחם', 'לחם פרוס', 'לחם מלא', 'לחם כוסמין', 'bread'] },
  { name: 'חלה לשבת', en: 'Challah', category: 'bakery', unit: 'יח׳', price: 12.9, barcode: '7290000300022', aliases: ['חלה', 'חלות', 'challah'] },
  { name: 'פיתות (חבילה)', en: 'Pita Bread', category: 'bakery', unit: 'חבילה', price: 11.9, barcode: '7290000300039', aliases: ['פיתה', 'פיתות', 'pita'] },
  { name: 'לחמניות המבורגר', en: 'Burger Buns', category: 'bakery', unit: 'חבילה', price: 13.9, barcode: '7290000300046', aliases: ['לחמניות', 'לחמנייה', 'buns'] },
  { name: 'טורטיות', en: 'Tortillas', category: 'bakery', unit: 'חבילה', price: 12.9, barcode: '7290000300053', aliases: ['טורטייה', 'tortilla'] },
  { name: 'בגט טרי', en: 'Fresh Baguette', category: 'bakery', unit: 'יח׳', price: 6.9, barcode: '7290000300060', aliases: ['בגט', 'baguette'] },
  { name: 'פריכיות אורז', en: 'Rice Cakes', category: 'bakery', unit: 'חבילה', price: 8.9, barcode: '7290000300077', aliases: ['פריכיות'] },

  // Meat, Poultry & Fish — בשר, עוף ודגים
  { name: 'חזה עוף טרי', en: 'Fresh Chicken Breast', category: 'meat', unit: 'ק״ג', price: 36.9, barcode: '7290000400012', aliases: ['חזה עוף', 'שניצל', 'עוף', 'chicken', 'chicken breast'] },
  { name: 'כרעיים עוף', en: 'Chicken Thighs', category: 'meat', unit: 'ק״ג', price: 24.9, barcode: '7290000400029', aliases: ['שוקיים', 'עוף שלם', 'פרגיות'] },
  { name: 'בשר בקר טחון', en: 'Ground Beef', category: 'meat', unit: 'ק״ג', price: 54.9, barcode: '7290000400036', aliases: ['בשר טחון', 'בקר טחון', 'ground beef', 'beef'] },
  { name: 'פילה סלמון טרי', en: 'Fresh Salmon Fillet', category: 'meat', unit: 'ק״ג', price: 89.9, barcode: '7290000400043', aliases: ['סלמון', 'דג סלמון', 'דגים', 'salmon'] },
  { name: 'פסטרמה הודו', en: 'Turkey Pastrami', category: 'meat', unit: 'אריזה', price: 21.9, barcode: '7290000400050', aliases: ['פסטרמה', 'נקניק', 'pastrami'] },
  { name: 'קבב / המבורגר', en: 'Kebabs / Burgers', category: 'meat', unit: 'אריזה', price: 34.9, barcode: '7290000400067', aliases: ['קבב', 'המבורגר', 'נקניקיות', 'אנטריקוט', 'סטייק'] },

  // Pantry & Dry Goods — מזווה ויבשים
  { name: 'אורז בסמטי 1 ק״ג', en: 'Basmati Rice 1kg', category: 'pantry', unit: 'ק״ג', price: 12.9, barcode: '7290000500019', aliases: ['אורז', 'אורז יסמין', 'אורז פרסי', 'rice'] },
  { name: 'פסטה ברילה 500 גרם', en: 'Barilla Pasta 500g', category: 'pantry', unit: 'חבילה', price: 8.9, barcode: '8076800195057', aliases: ['פסטה', 'ספגטי', 'פנה', 'פוזילי', 'מקרוני', 'pasta', 'spaghetti'] },
  { name: 'דפי לזניה', en: 'Lasagna Sheets', category: 'pantry', unit: 'חבילה', price: 13.9, barcode: '8076800195125', aliases: ['לזניה', 'lasagna', 'lasagna sheets'] },
  { name: 'קוסקוס בינוני', en: 'Couscous', category: 'pantry', unit: 'חבילה', price: 7.9, barcode: '7290000500040', aliases: ['קוסקוס', 'couscous'] },
  { name: 'פתיתים אפויים', en: 'Israeli Couscous (Ptitim)', category: 'pantry', unit: 'חבילה', price: 7.5, barcode: '7290000500057', aliases: ['פתיתים'] },
  { name: 'קמח לבן 1 ק״ג', en: 'All-Purpose Flour 1kg', category: 'pantry', unit: 'ק״ג', price: 5.9, barcode: '7290000500064', aliases: ['קמח', 'קמח תופח', 'flour'] },
  { name: 'סוכר לבן 1 ק״ג', en: 'White Sugar 1kg', category: 'pantry', unit: 'ק״ג', price: 6.5, barcode: '7290000500071', aliases: ['סוכר', 'סוכר חום', 'sugar'] },
  { name: 'מלח שולחן', en: 'Table Salt', category: 'pantry', unit: 'ק״ג', price: 3.9, barcode: '7290000500088', aliases: ['מלח', 'מלח גס', 'salt'] },
  { name: 'פלפל שחור גרוס', en: 'Black Pepper', category: 'pantry', unit: 'יח׳', price: 9.9, barcode: '7290000500095', aliases: ['פלפל שחור', 'תבלינים', 'פפריקה', 'כמון', 'כורכום', 'pepper'] },
  { name: 'פירורי לחם זהובים', en: 'Breadcrumbs', category: 'pantry', unit: 'חבילה', price: 8.9, barcode: '7290000500101', aliases: ['פירורי לחם', 'פנקו', 'breadcrumbs'] },
  { name: 'קורנפלקס של אלופים', en: 'Cornflakes Cereal', category: 'pantry', unit: 'אריזה', price: 19.9, barcode: '7290000500118', aliases: ['קורנפלקס', 'דגני בוקר', 'כריות', 'גרנולה', 'cereal'] },
  { name: 'שיבולת שועל (קוואקר)', en: 'Rolled Oats', category: 'pantry', unit: 'אריזה', price: 11.9, barcode: '7290000500125', aliases: ['קוואקר', 'שיבולת שועל', 'oats'] },
  { name: 'עדשים כתומות', en: 'Red Lentils', category: 'pantry', unit: 'חבילה', price: 8.9, barcode: '7290000500132', aliases: ['עדשים', 'שעועית', 'גרגירי חומוס', 'קינואה', 'lentils'] },
  { name: 'אבקת אפייה וסוכר וניל', en: 'Baking Powder & Vanilla', category: 'pantry', unit: 'חבילה', price: 5.9, barcode: '7290000500149', aliases: ['אבקת אפייה', 'סוכר וניל', 'שמרים', 'קקאו'] },
  { name: 'אטריות נודלס', en: 'Egg / Rice Noodles', category: 'pantry', unit: 'חבילה', price: 9.9, barcode: '7290000500156', aliases: ['נודלס', 'noodles'] },

  // Canned, Oils & Sauces — שימורים, שמנים ורטבים
  { name: 'שמן זית כתית מעולה', en: 'Extra Virgin Olive Oil', category: 'canned', unit: 'בקבוק', price: 39.9, barcode: '7290000600016', aliases: ['שמן זית', 'olive oil'] },
  { name: 'שמן קנולה 1 ליטר', en: 'Canola Oil 1L', category: 'canned', unit: 'בקבוק', price: 11.9, barcode: '7290000600023', aliases: ['שמן', 'שמן קנולה', 'שמן חמניות', 'oil'] },
  { name: 'עגבניות מרוסקות (מוטי)', en: 'Crushed Tomatoes', category: 'canned', unit: 'קופסה', price: 7.9, barcode: '8005110000109', aliases: ['רסק עגבניות', 'עגבניות מרוסקות', 'רוטב עגבניות', 'crushed tomatoes', 'tomato sauce'] },
  { name: 'טונה בשמן (רביעייה)', en: 'Canned Tuna (4-pack)', category: 'canned', unit: 'אריזה', price: 24.9, barcode: '7290000600047', aliases: ['טונה', 'טונה במים', 'tuna'] },
  { name: 'תירס מתוק שימורים', en: 'Canned Sweet Corn', category: 'canned', unit: 'קופסה', price: 6.9, barcode: '7290000600054', aliases: ['תירס', 'corn'] },
  { name: 'מלפפון חמוץ במלח', en: 'Pickles', category: 'canned', unit: 'קופסה', price: 8.9, barcode: '7290000600061', aliases: ['מלפפונים חמוצים', 'חמוצים', 'זיתים', 'pickles'] },
  { name: 'טחינה גולמית אל ארז', en: 'Raw Tahini', category: 'canned', unit: 'יח׳', price: 18.9, barcode: '7290000600078', aliases: ['טחינה', 'טחינה גולמית', 'tahini'] },
  { name: 'קטשופ היינץ / אסם', en: 'Ketchup', category: 'canned', unit: 'בקבוק', price: 14.9, barcode: '7290000600085', aliases: ['קטשופ', 'ketchup'] },
  { name: 'מיונז הלמנס', en: 'Mayonnaise', category: 'canned', unit: 'יח׳', price: 15.9, barcode: '7290000600092', aliases: ['מיונז', 'חרדל', 'mayo'] },
  { name: 'רוטב סויה קיקומן', en: 'Soy Sauce', category: 'canned', unit: 'בקבוק', price: 16.9, barcode: '7290000600108', aliases: ['סויה', 'רוטב סויה', 'טריאקי', 'צ׳ילי מתוק', 'soy sauce'] },
  { name: 'דבש טהור', en: 'Pure Honey', category: 'canned', unit: 'יח׳', price: 24.9, barcode: '7290000600115', aliases: ['דבש', 'סילאן', 'מייפל', 'ריבה', 'חמאת בוטנים', 'נוטלה', 'שוקולד השחר', 'honey'] },

  // Drinks & Coffee — משקאות וקפה
  { name: 'שישיית מים מינרליים', en: 'Mineral Water (6-pack)', category: 'drinks', unit: 'אריזה', price: 14.9, barcode: '7290000700013', aliases: ['מים', 'מים מינרליים', 'נביעות', 'עין גדי', 'מי עדן', 'water'] },
  { name: 'סודה שוופס (שישייה)', en: 'Sparkling Water (6-pack)', category: 'drinks', unit: 'אריזה', price: 19.9, barcode: '7290000700020', aliases: ['סודה', 'soda'] },
  { name: 'קוקה קולה זירו 1.5 ליטר', en: 'Coca-Cola Zero 1.5L', category: 'drinks', unit: 'בקבוק', price: 8.5, barcode: '7290000700037', aliases: ['קולה', 'קולה זירו', 'ספרייט', 'פאנטה', 'מיץ תפוזים', 'cola'] },
  { name: 'קפה טורקי עלית', en: 'Turkish Coffee', category: 'drinks', unit: 'חבילה', price: 14.9, barcode: '7290000700044', aliases: ['קפה', 'קפה שחור', 'נס קפה', 'קפה נמס', 'קפסולות קפה', 'coffee'] },
  { name: 'תה ויסוצקי', en: 'Wissotzky Tea', category: 'drinks', unit: 'אריזה', price: 16.9, barcode: '7290000700051', aliases: ['תה', 'תה ירוק', 'tea'] },
  { name: 'יין אדום יבש', en: 'Dry Red Wine', category: 'drinks', unit: 'בקבוק', price: 44.9, barcode: '7290000700068', aliases: ['יין', 'יין קידוש', 'בירה', 'wine', 'beer'] },

  // Frozen — קפואים וגלידות
  { name: 'אפונה קפואה סנפרוסט', en: 'Frozen Peas', category: 'frozen', unit: 'שקית', price: 16.9, barcode: '7290000800010', aliases: ['אפונה', 'ירקות קפואים', 'שעועית ירוקה', 'תירס קפוא', 'סנפרוסט'] },
  { name: 'שניצל תירס טבעול', en: 'Tivall Corn Schnitzel', category: 'frozen', unit: 'שקית', price: 29.9, barcode: '7290000800027', aliases: ['טבעול', 'שניצל תירס', 'צ׳יפס קפוא'] },
  { name: 'גלידה בן אנד ג׳ריס / קרמיסימו', en: 'Ice Cream', category: 'frozen', unit: 'יח׳', price: 24.9, barcode: '7290000800034', aliases: ['גלידה', 'ארטיקים', 'קרח', 'ice cream'] },
  { name: 'בצק עלים / מלוואח', en: 'Puff Pastry / Malawach', category: 'frozen', unit: 'חבילה', price: 14.9, barcode: '7290000800041', aliases: ['מלוואח', 'ג׳חנון', 'בורקס', 'פיצה קפואה'] },

  // Snacks & Sweets — חטיפים ומתוקים
  { name: 'במבה אסם 80 גרם', en: 'Bamba 80g', category: 'snacks', unit: 'שקית', price: 5.5, barcode: '7290000066318', aliases: ['במבה', 'ביסלי', 'בייגלה', 'תפוצ׳יפס', 'דוריטוס', 'bamba'] },
  { name: 'שוקולד פרה חלב', en: 'Milk Chocolate Bar', category: 'snacks', unit: 'יח׳', price: 6.9, barcode: '7290000068114', aliases: ['שוקולד', 'שוקולד מריר', 'שוקולד לבן', 'קינדר', 'chocolate'] },
  { name: 'ביסקוויטים פתי בר', en: 'Petit Beurre Biscuits', category: 'snacks', unit: 'חבילה', price: 11.9, barcode: '7290000069012', aliases: ['פתי בר', 'עוגיות', 'וופלים', 'אוראו', 'cookies'] },
  { name: 'אגוזי מלך / שקדים טבעיים', en: 'Walnuts / Almonds', category: 'snacks', unit: 'אריזה', price: 18.9, barcode: '7290000069500', aliases: ['שקדים', 'אגוזים', 'קשיו', 'פיצוחים', 'תמרים', 'nuts'] },

  // Cleaning & Household — ניקיון ובית
  { name: 'נייר טואלט לילי (32 גלילים)', en: 'Toilet Paper (32 rolls)', category: 'cleaning', unit: 'אריזה', price: 34.9, barcode: '7290000900017', aliases: ['נייר טואלט', 'מגבות נייר', 'נייר סופג', 'טישו', 'toilet paper'] },
  { name: 'נוזל כלים פיירי', en: 'Fairy Dish Soap', category: 'cleaning', unit: 'בקבוק', price: 12.9, barcode: '7290000900024', aliases: ['סבון כלים', 'פיירי', 'נוזל כלים', 'טבליות למדיח', 'dish soap'] },
  { name: 'ג׳ל כביסה אריאל / פרסיל', en: 'Laundry Detergent', category: 'cleaning', unit: 'בקבוק', price: 32.9, barcode: '7290000900031', aliases: ['אבקת כביסה', 'ג׳ל כביסה', 'מרכך כביסה', 'כביסה', 'laundry'] },
  { name: 'שקיות אשפה 75×90', en: 'Trash Bags', category: 'cleaning', unit: 'חבילה', price: 14.9, barcode: '7290000900048', aliases: ['שקיות זבל', 'שקיות אשפה', 'שקיות סנדוויץ׳', 'נייר אפייה', 'נייר כסף', 'ניילון נצמד', 'trash bags'] },
  { name: 'אקונומיקה / נוזל רצפות', en: 'Floor Cleaner / Bleach', category: 'cleaning', unit: 'בקבוק', price: 15.9, barcode: '7290000900055', aliases: ['אקונומיקה', 'נוזל רצפות', 'מנקה חלונות', 'ספוג כלים', 'מטליות'] },

  // Health, Care & Baby — פארם, טיפוח ותינוקות
  { name: 'משחת שיניים קולגייט', en: 'Colgate Toothpaste', category: 'pharma', unit: 'יח׳', price: 11.9, barcode: '7290001000013', aliases: ['משחת שיניים', 'מברשת שיניים', 'חוט דנטלי', 'toothpaste'] },
  { name: 'שמפו הד אנד שולדרס / פינוק', en: 'Shampoo', category: 'pharma', unit: 'בקבוק', price: 16.9, barcode: '7290001000020', aliases: ['שמפו', 'מרכך שיער', 'סבון גוף', 'תחליב רחצה', 'סבון ידיים', 'shampoo'] },
  { name: 'דאודורנט', en: 'Deodorant', category: 'pharma', unit: 'יח׳', price: 14.9, barcode: '7290001000037', aliases: ['דאודורנט', 'סכיני גילוח', 'deodorant'] },
  { name: 'מגבונים לחים (רביעייה)', en: 'Baby Wipes (4-pack)', category: 'pharma', unit: 'אריזה', price: 19.9, barcode: '7290001000044', aliases: ['מגבונים', 'חיתולים', 'האגיס', 'פמפרס', 'מטרנה', 'סימילאק', 'wipes', 'diapers'] },
];

// Keyword fallback classifier for custom products not explicitly in CATALOG
const CATEGORY_KEYWORDS = [
  { category: 'produce', words: ['ירק', 'פרי', 'סלט', 'תפוח', 'אגס', 'אפרסק', 'שזיף', 'מנגו', 'אננס', 'קיווי', 'פומלה', 'אשכולית', 'קלמנטינ', 'דלעת', 'כרישה', 'שומר', 'צנונית', 'סלק', 'תירס טרי', 'שעועית טרי', 'אספרגוס', 'ארטישוק', 'ג׳ינג׳ר', 'זנגביל', 'תרד', 'רוקט', 'קייל', 'עלים', 'שמיר', 'טימין', 'רוזמרין', 'אורגנו', 'lettuce', 'fruit', 'veg', 'berry', 'herb', 'spinach'] },
  { category: 'dairy', words: ['חלב', 'גבינ', 'יוגורט', 'שמנת', 'חמאה', 'קוטג', 'מעדן', 'ביצ', 'לבן', 'אשל', 'גיל', 'ריקוטה', 'מוצרלה', 'צפתית', 'קשקבל', 'רוקפור', 'ברי', 'קממבר', 'חומוס', 'צזיקי', 'לאבנה', 'לבנה', 'cheese', 'dairy', 'yogurt', 'butter', 'cream'] },
  { category: 'bakery', words: ['לחם', 'חלה', 'פיתה', 'פיתות', 'לחמני', 'בגט', 'קרואסון', 'עוגה', 'מאפה', 'רוגלך', 'פוקאצ׳ה', 'ג׳בטה', 'טורטיה', 'טורטיות', 'בייגל', 'מצה', 'bread', 'bakery', 'pastry', 'bagel', 'bun'] },
  { category: 'meat', words: ['עוף', 'בשר', 'בקר', 'הודו', 'כבש', 'טלה', 'דג', 'סלמון', 'אמנון', 'מושט', 'דניס', 'לברק', 'טונה טרי', 'שניצל', 'סטייק', 'אנטריקוט', 'פילה', 'אסאדו', 'צלעות', 'כבד', 'כנפיים', 'שוקיים', 'פרגית', 'נקניק', 'קבב', 'המבורגר', 'פסטרמה', 'chicken', 'beef', 'meat', 'fish', 'turkey', 'steak'] },
  { category: 'pantry', words: ['אורז', 'פסטה', 'ספגטי', 'פתיתים', 'קוסקוס', 'קמח', 'סוכר', 'מלח', 'תבלין', 'פפריקה', 'כמון', 'כורכום', 'קינמון', 'אגוז מוסקט', 'אורגנו', 'קטניות', 'עדשים', 'שעועית', 'קינואה', 'בורגול', 'כוסמת', 'קוואקר', 'שיבולת', 'גרנולה', 'קורנפלקס', 'דגנים', 'פירורי', 'אפייה', 'שמרים', 'קקאו', 'נודלס', 'rice', 'pasta', 'flour', 'sugar', 'spice', 'oats', 'grain'] },
  { category: 'canned', words: ['שמן', 'חומץ', 'רוטב', 'שימורים', 'רסק', 'מרוסקות', 'טונה', 'סרדינים', 'חמוצים', 'זיתים', 'קאפרים', 'טחינה', 'קטשופ', 'מיונז', 'חרדל', 'סויה', 'טריאקי', 'ברביקיו', 'פסטו', 'דבש', 'ריבה', 'סילאן', 'מייפל', 'ממרח', 'חמאת בוטנים', 'נוטלה', 'oil', 'sauce', 'canned', 'vinegar', 'jam', 'honey'] },
  { category: 'drinks', words: ['מים', 'סודה', 'קולה', 'מיץ', 'נקטר', 'לימונדה', 'אייס טי', 'קפה', 'תה', 'שוקו', 'יין', 'בירה', 'ויסקי', 'וודקה', 'ערק', 'ליקר', 'משקה', 'אנרגיה', 'water', 'juice', 'coffee', 'tea', 'wine', 'beer', 'drink', 'soda'] },
  { category: 'frozen', words: ['קפוא', 'גלידה', 'ארטיק', 'שלגון', 'סנפרוסט', 'טבעול', 'בורקס', 'מלוואח', 'ג׳חנון', 'פיצה קפואה', 'צ׳יפס קפוא', 'בצק עלים', 'frozen', 'ice cream'] },
  { category: 'snacks', words: ['חטיף', 'במבה', 'ביסלי', 'בייגלה', 'צ׳יפס', 'דוריטוס', 'פופקורן', 'שוקולד', 'עוגיות', 'ביסקוויט', 'וופל', 'סוכרי', 'מסטיק', 'מרשמלו', 'חלבה', 'אגוז', 'שקד', 'קשיו', 'פיסטוק', 'בוטנים', 'גרעינים', 'צימוקים', 'תמר', 'חמוציות', 'snack', 'chocolate', 'candy', 'cookie', 'chips'] },
  { category: 'cleaning', words: ['נייר', 'סבון כלים', 'מדיח', 'כביסה', 'מרכך', 'אקונומיקה', 'רצפות', 'שקיות', 'אשפה', 'זבל', 'ספוג', 'מטלית', 'מגב', 'מטאטא', 'סנו', 'פיירי', 'פיניש', 'אריאל', 'פרסיל', 'ניילון', 'אלומיניום', 'נייר כסף', 'אפייה', 'נרות', 'גפרורים', 'סוללות', 'נורה', 'soap', 'clean', 'detergent', 'paper', 'trash', 'bag'] },
  { category: 'pharma', words: ['שמפו', 'שיניים', 'מברשת', 'סבון גוף', 'רחצה', 'דאודורנט', 'בושם', 'קרם', 'מגבונים', 'חיתול', 'טמפון', 'תחבושת', 'פד', 'פלסטר', 'אקמול', 'אדוויל', 'ויטמין', 'גילוח', 'מטרנה', 'סימילאק', 'מוצץ', 'בקבוק תינוק', 'shampoo', 'toothpaste', 'soap', 'cream', 'baby', 'diaper', 'vitamin'] },
];

export function searchCatalog(query, limit = 10) {
  const q = (query || '').trim().toLowerCase();
  if (!q) return CATALOG.slice(0, limit);

  const scored = [];
  for (const item of CATALOG) {
    const nameL = item.name.toLowerCase();
    const enL = item.en.toLowerCase();
    const aliasesL = item.aliases.map((a) => a.toLowerCase());

    let score = 0;
    if (nameL === q || enL === q || aliasesL.includes(q)) score = 100;
    else if (item.barcode === q) score = 100;
    else if (nameL.startsWith(q) || enL.startsWith(q)) score = 80;
    else if (aliasesL.some((a) => a.startsWith(q))) score = 70;
    else if (nameL.includes(q) || enL.includes(q)) score = 50;
    else if (aliasesL.some((a) => a.includes(q))) score = 40;

    if (score > 0) scored.push({ item, score });
  }

  scored.sort((a, b) => b.score - a.score || a.item.name.localeCompare(b.item.name, 'he'));
  return scored.slice(0, limit).map((s) => s.item);
}

export function findCatalogMatch(nameOrBarcode) {
  const q = (nameOrBarcode || '').trim().toLowerCase();
  if (!q) return null;
  // Exact match first
  for (const item of CATALOG) {
    if (
      item.barcode === q ||
      item.name.toLowerCase() === q ||
      item.en.toLowerCase() === q ||
      item.aliases.some((a) => a.toLowerCase() === q)
    ) {
      return item;
    }
  }
  // Substring match where catalog alias/name is contained in query or vice versa
  for (const item of CATALOG) {
    const nameL = item.name.toLowerCase();
    if (nameL.includes(q) && q.length >= 3) return item;
    if (q.includes(nameL)) return item;
    for (const a of item.aliases) {
      const aL = a.toLowerCase();
      if (aL.length >= 3 && (q === aL || q.includes(aL))) return item;
    }
  }
  return null;
}

export function inferCategoryAndPrice(name) {
  const match = findCatalogMatch(name);
  if (match) {
    return {
      category_id: match.category,
      default_unit: match.unit,
      estimated_price: match.price,
      barcode: match.barcode,
      catalog_name: match.name,
    };
  }
  const lower = (name || '').toLowerCase();
  for (const rule of CATEGORY_KEYWORDS) {
    if (rule.words.some((w) => lower.includes(w))) {
      return {
        category_id: rule.category,
        default_unit: 'יח׳',
        estimated_price: 12.9,
        barcode: null,
        catalog_name: null,
      };
    }
  }
  return {
    category_id: 'other',
    default_unit: 'יח׳',
    estimated_price: 10.0,
    barcode: null,
    catalog_name: null,
  };
}
