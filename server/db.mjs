// SQLite Database & Domain Repository for AddIt Pro (Node 22 built-in node:sqlite)
import { DatabaseSync } from 'node:sqlite';
import crypto from 'node:crypto';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { DEFAULT_CATEGORIES, inferCategoryAndPrice } from './catalog.mjs';
import { parseItemString } from './parser.mjs';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const DEFAULT_DB_PATH = process.env.ADDIT_DB_PATH || path.resolve(__dirname, '..', 'data', 'addit.db');

export function createId(prefix = '') {
  const raw = crypto.randomBytes(6).toString('hex');
  return prefix ? `${prefix}_${raw}` : raw;
}

export function createShareCode() {
  return crypto.randomBytes(4).toString('hex').toUpperCase();
}

export function createPairingCode() {
  // 8-character human-readable code (no ambiguous 0/O/1/I), matching AddIt's 8-char approval flow
  const alphabet = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  let out = '';
  const bytes = crypto.randomBytes(8);
  for (let i = 0; i < 8; i++) out += alphabet[bytes[i] % alphabet.length];
  return out;
}

export function hashToken(token) {
  return crypto.createHash('sha256').update(String(token)).digest('hex');
}

export function openDatabase(dbPath = DEFAULT_DB_PATH) {
  if (dbPath !== ':memory:') {
    fs.mkdirSync(path.dirname(dbPath), { recursive: true });
  }
  const db = new DatabaseSync(dbPath);
  db.exec(`
    PRAGMA journal_mode = WAL;
    PRAGMA foreign_keys = ON;
    PRAGMA busy_timeout = 5000;

    CREATE TABLE IF NOT EXISTS users (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      email TEXT NOT NULL UNIQUE,
      initials TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#0E2A47',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS lists (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      type TEXT NOT NULL DEFAULT 'shopping',
      color TEXT NOT NULL DEFAULT '#0E2A47',
      share_code TEXT NOT NULL UNIQUE,
      view_mode TEXT NOT NULL DEFAULT 'rows',
      header_style TEXT NOT NULL DEFAULT 'classic',
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS list_members (
      list_id TEXT NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      role TEXT NOT NULL DEFAULT 'editor',
      joined_at TEXT NOT NULL,
      PRIMARY KEY (list_id, user_id)
    );

    CREATE TABLE IF NOT EXISTS categories (
      id TEXT PRIMARY KEY,
      name_he TEXT NOT NULL,
      name_en TEXT NOT NULL,
      color TEXT NOT NULL DEFAULT '#5C666B',
      icon TEXT NOT NULL DEFAULT 'box',
      sort_order INTEGER NOT NULL DEFAULT 100,
      is_custom INTEGER NOT NULL DEFAULT 0
    );

    CREATE TABLE IF NOT EXISTS items (
      id TEXT PRIMARY KEY,
      list_id TEXT NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
      name TEXT NOT NULL,
      amount REAL NOT NULL DEFAULT 1,
      unit TEXT NOT NULL DEFAULT 'יח׳',
      category_id TEXT NOT NULL DEFAULT 'other',
      price REAL NOT NULL DEFAULT 0,
      checked INTEGER NOT NULL DEFAULT 0,
      checked_at TEXT,
      starred INTEGER NOT NULL DEFAULT 0,
      notes TEXT NOT NULL DEFAULT '',
      tags_json TEXT NOT NULL DEFAULT '[]',
      assignee TEXT NOT NULL DEFAULT '',
      due_date TEXT,
      image_url TEXT NOT NULL DEFAULT '',
      barcode TEXT,
      added_by TEXT NOT NULL DEFAULT 'אחיה',
      added_by_agent TEXT,
      sort_order INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL,
      updated_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_items_list ON items(list_id, checked, sort_order);

    CREATE TABLE IF NOT EXISTS activity_log (
      id TEXT PRIMARY KEY,
      list_id TEXT NOT NULL REFERENCES lists(id) ON DELETE CASCADE,
      actor_name TEXT NOT NULL,
      actor_type TEXT NOT NULL DEFAULT 'user',
      action TEXT NOT NULL,
      item_id TEXT,
      item_name TEXT NOT NULL,
      details_json TEXT NOT NULL DEFAULT '{}',
      snapshot_json TEXT,
      reverted INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_activity_list ON activity_log(list_id, created_at DESC);

    CREATE TABLE IF NOT EXISTS receipts (
      id TEXT PRIMARY KEY,
      list_id TEXT,
      store_name TEXT NOT NULL,
      branch TEXT NOT NULL DEFAULT '',
      total REAL NOT NULL DEFAULT 0,
      purchased_at TEXT NOT NULL,
      items_json TEXT NOT NULL DEFAULT '[]',
      notes TEXT NOT NULL DEFAULT '',
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agent_tokens (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      client_type TEXT NOT NULL DEFAULT 'mcp',
      token_hash TEXT NOT NULL UNIQUE,
      token_prefix TEXT NOT NULL,
      scopes_json TEXT NOT NULL DEFAULT '["read","write"]',
      list_ids_json TEXT NOT NULL DEFAULT '[]',
      active INTEGER NOT NULL DEFAULT 1,
      call_count INTEGER NOT NULL DEFAULT 0,
      last_used_at TEXT,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS pairing_codes (
      code TEXT PRIMARY KEY,
      client_name TEXT NOT NULL,
      client_type TEXT NOT NULL DEFAULT 'mcp',
      scopes_json TEXT NOT NULL DEFAULT '["read","write"]',
      status TEXT NOT NULL DEFAULT 'pending',
      issued_token_plain TEXT,
      issued_token_id TEXT,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS webhooks (
      id TEXT PRIMARY KEY,
      name TEXT NOT NULL,
      url TEXT NOT NULL,
      events_json TEXT NOT NULL DEFAULT '["item.added","item.checked","cart.cleared"]',
      secret TEXT NOT NULL,
      active INTEGER NOT NULL DEFAULT 1,
      last_triggered_at TEXT,
      last_status INTEGER,
      created_at TEXT NOT NULL
    );

    CREATE TABLE IF NOT EXISTS agent_audit_log (
      id TEXT PRIMARY KEY,
      token_id TEXT,
      agent_name TEXT NOT NULL,
      transport TEXT NOT NULL DEFAULT 'mcp-http',
      tool_name TEXT NOT NULL,
      args_json TEXT NOT NULL DEFAULT '{}',
      result_summary TEXT NOT NULL DEFAULT '',
      ok INTEGER NOT NULL DEFAULT 1,
      duration_ms INTEGER NOT NULL DEFAULT 0,
      created_at TEXT NOT NULL
    );

    CREATE INDEX IF NOT EXISTS idx_audit_created ON agent_audit_log(created_at DESC);

    CREATE TABLE IF NOT EXISTS settings (
      key TEXT PRIMARY KEY,
      value TEXT NOT NULL
    );
  `);

  seedIfEmpty(db);
  return db;
}

function nowIso() {
  return new Date().toISOString();
}

function seedIfEmpty(db) {
  const catCount = db.prepare('SELECT COUNT(*) as c FROM categories').get().c;
  if (catCount === 0) {
    const insCat = db.prepare(
      'INSERT INTO categories (id, name_he, name_en, color, icon, sort_order, is_custom) VALUES (?, ?, ?, ?, ?, ?, 0)'
    );
    for (const c of DEFAULT_CATEGORIES) {
      insCat.run(c.id, c.name_he, c.name_en, c.color, c.icon, c.sort_order);
    }
  }

  const listCount = db.prepare('SELECT COUNT(*) as c FROM lists').get().c;
  if (listCount > 0) return;

  const ts = nowIso();
  const insUser = db.prepare(
    'INSERT INTO users (id, name, email, initials, color, created_at) VALUES (?, ?, ?, ?, ?, ?)'
  );
  insUser.run('usr_owner', 'אחיה', 'achiya@family.local', 'אח', '#0E2A47', ts);
  insUser.run('usr_partner', 'דנה', 'dana@family.local', 'דנ', '#27745A', ts);
  insUser.run('usr_family', 'נועם', 'noam@family.local', 'נע', '#A87926', ts);

  const insList = db.prepare(
    'INSERT INTO lists (id, name, type, color, share_code, view_mode, header_style, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
  );
  const insMem = db.prepare(
    'INSERT INTO list_members (list_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)'
  );

  insList.run('lst_weekly', 'קניות שבועיות', 'shopping', '#0E2A47', 'SHOP2026', 'rows', 'classic', 1, ts, ts);
  insMem.run('lst_weekly', 'usr_owner', 'owner', ts);
  insMem.run('lst_weekly', 'usr_partner', 'editor', ts);
  insMem.run('lst_weekly', 'usr_family', 'editor', ts);

  insList.run('lst_tasks', 'משימות לבית', 'tasks', '#27745A', 'TASK2026', 'rows', 'classic', 2, ts, ts);
  insMem.run('lst_tasks', 'usr_owner', 'owner', ts);
  insMem.run('lst_tasks', 'usr_partner', 'editor', ts);

  insList.run('lst_shabbat', 'ארוחת שישי', 'shopping', '#A87926', 'SHAB2026', 'rows', 'band', 3, ts, ts);
  insMem.run('lst_shabbat', 'usr_owner', 'owner', ts);
  insMem.run('lst_shabbat', 'usr_partner', 'editor', ts);

  const insItem = db.prepare(`
    INSERT INTO items (
      id, list_id, name, amount, unit, category_id, price, checked, checked_at,
      starred, notes, tags_json, assignee, due_date, image_url, barcode,
      added_by, added_by_agent, sort_order, created_at, updated_at
    ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);

  const weeklyItems = [
    { name: 'עגבניות שרי', amount: 2, unit: 'אריזה', cat: 'produce', price: 11.9, checked: 0, starred: 1, notes: 'מתוקות במיוחד', tags: ['טרי'], by: 'דנה', barcode: '7290000100028' },
    { name: 'מלפפונים', amount: 1, unit: 'ק״ג', cat: 'produce', price: 5.9, checked: 0, starred: 0, notes: 'קטנים ומוצקים', tags: ['טרי'], by: 'אחיה', barcode: '7290000100035' },
    { name: 'אבוקדו', amount: 0.5, unit: 'ק״ג', cat: 'produce', price: 14.9, checked: 0, starred: 0, notes: 'חלק בשל וחלק קשה', tags: [], by: 'דנה', barcode: '7290000100165' },
    { name: 'חלב תנובה 3%', amount: 2, unit: 'ליטר', cat: 'dairy', price: 7.1, checked: 0, starred: 1, notes: 'תוקף ארוך', tags: ['דחוף'], by: 'אחיה', barcode: '7290004127329' },
    { name: 'קוטג׳ תנובה 5%', amount: 2, unit: 'יח׳', cat: 'dairy', price: 6.4, checked: 0, starred: 0, notes: '', tags: [], by: 'דנה', barcode: '7290004131074' },
    { name: 'ביצים L (תבנית 12)', amount: 1, unit: 'תבנית', cat: 'dairy', price: 14.8, checked: 0, starred: 0, notes: '', tags: ['דחוף'], by: 'אחיה', barcode: '7290000200018' },
    { name: 'לחם אחיד פרוס', amount: 1, unit: 'יח׳', cat: 'bakery', price: 8.5, checked: 0, starred: 0, notes: 'או לחם כוסמין', tags: [], by: 'נועם', barcode: '7290000300015' },
    { name: 'חזה עוף טרי', amount: 1, unit: 'ק״ג', cat: 'meat', price: 36.9, checked: 0, starred: 0, notes: 'פרוס לשניצל', tags: ['קצבייה'], by: 'דנה', barcode: '7290000400012' },
    { name: 'פסטה ברילה 500 גרם', amount: 2, unit: 'חבילה', cat: 'pantry', price: 8.9, checked: 0, starred: 0, notes: 'פנה או פוזילי', tags: ['מבצע'], by: 'אחיה', barcode: '8076800195057' },
    { name: 'שמן זית כתית מעולה', amount: 1, unit: 'בקבוק', cat: 'canned', price: 39.9, checked: 0, starred: 0, notes: 'יד מרדכי / זיתא', tags: [], by: 'אחיה', barcode: '7290000600016' },
    { name: 'נייר טואלט לילי (32 גלילים)', amount: 1, unit: 'אריזה', cat: 'cleaning', price: 34.9, checked: 0, starred: 0, notes: '', tags: ['בית'], by: 'דנה', barcode: '7290000900017' },
    // Already in cart
    { name: 'בננות', amount: 1, unit: 'ק״ג', cat: 'produce', price: 7.9, checked: 1, starred: 0, notes: 'קצת ירוקות', tags: ['טרי'], by: 'אחיה', barcode: '7290000100233' },
    { name: 'חומוס אחלה', amount: 1, unit: 'יח׳', cat: 'dairy', price: 13.9, checked: 1, starred: 0, notes: '', tags: [], by: 'דנה', barcode: '7290000074009' },
    { name: 'קפה טורקי עלית', amount: 1, unit: 'חבילה', cat: 'drinks', price: 14.9, checked: 1, starred: 0, notes: 'בלי הל', tags: [], by: 'אחיה', barcode: '7290000700044' },
  ];

  weeklyItems.forEach((it, idx) => {
    insItem.run(
      createId('itm'), 'lst_weekly', it.name, it.amount, it.unit, it.cat, it.price,
      it.checked, it.checked ? ts : null, it.starred, it.notes, JSON.stringify(it.tags),
      '', null, '', it.barcode, it.by, null, idx + 1, ts, ts
    );
  });

  // Tasks list
  const today = new Date();
  const fmtDate = (offsetDays) => {
    const d = new Date(today.getTime() + offsetDays * 86400000);
    return d.toISOString().slice(0, 10);
  };

  const taskItems = [
    { name: 'להזמין טכנאי למזגן בסלון', starred: 1, notes: 'בודקים פילטר וגז לפני הקיץ', tags: ['בית', 'דחוף'], assignee: 'אחיה', due: fmtDate(0), checked: 0 },
    { name: 'לשלם ועד בית לחודש דצמבר', starred: 1, notes: 'העברה בביט ליואב', tags: ['חשבונות'], assignee: 'דנה', due: fmtDate(2), checked: 0 },
    { name: 'לאסוף חבילה מהדואר ברחוב הרצל', starred: 0, notes: 'קוד משלוח 8492', tags: ['סידורים'], assignee: 'אחיה', due: fmtDate(1), checked: 0 },
    { name: 'לקבוע תור לטיפול תקופתי לרכב', starred: 0, notes: 'מוסך מרכזי, לבקש רכב חלופי', tags: ['רכב'], assignee: 'דנה', due: fmtDate(5), checked: 0 },
    { name: 'להחליף נורה במרפסת', starred: 0, notes: 'נורת LED אור חם E27', tags: ['בית'], assignee: 'נועם', due: fmtDate(-1), checked: 0 },
    { name: 'לשלוח אישור הגעה לחתונה של עומר', starred: 0, notes: 'זוגי', tags: ['משפחה'], assignee: 'דנה', due: fmtDate(-2), checked: 1 },
  ];

  taskItems.forEach((t, idx) => {
    insItem.run(
      createId('itm'), 'lst_tasks', t.name, 1, 'יח׳', 'other', 0,
      t.checked, t.checked ? ts : null, t.starred, t.notes, JSON.stringify(t.tags),
      t.assignee, t.due, '', null, 'אחיה', null, idx + 1, ts, ts
    );
  });

  // Shabbat list
  const shabbatItems = [
    { name: 'חלה לשבת', amount: 2, unit: 'יח׳', cat: 'bakery', price: 12.9, notes: 'מתוקה עם שומשום' },
    { name: 'פילה סלמון טרי', amount: 1, unit: 'ק״ג', cat: 'meat', price: 89.9, notes: 'בלי עור' },
    { name: 'יין אדום יבש', amount: 1, unit: 'בקבוק', cat: 'drinks', price: 44.9, notes: 'יקב גולן / דלתון' },
    { name: 'חסה ערבית', amount: 1, unit: 'יח׳', cat: 'produce', price: 6.9, notes: '' },
    { name: 'תפוחי אדמה', amount: 1.5, unit: 'ק״ג', cat: 'produce', price: 5.9, notes: 'אדומים לאפייה' },
  ];

  shabbatItems.forEach((it, idx) => {
    insItem.run(
      createId('itm'), 'lst_shabbat', it.name, it.amount, it.unit, it.cat, it.price,
      0, null, 0, it.notes, '["שישי"]', '', null, '', null, 'דנה', null, idx + 1, ts, ts
    );
  });

  // Activity log
  const insAct = db.prepare(`
    INSERT INTO activity_log (id, list_id, actor_name, actor_type, action, item_id, item_name, details_json, snapshot_json, reverted, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
  `);
  insAct.run(createId('act'), 'lst_weekly', 'דנה', 'user', 'add', null, 'עגבניות שרי', JSON.stringify({ amount: 2, unit: 'אריזה' }), null, new Date(Date.now() - 3600000 * 3).toISOString());
  insAct.run(createId('act'), 'lst_weekly', 'אחיה', 'user', 'check', null, 'בננות', JSON.stringify({ checked: true }), null, new Date(Date.now() - 3600000 * 1.5).toISOString());
  insAct.run(createId('act'), 'lst_weekly', 'דנה', 'user', 'check', null, 'חומוס אחלה', JSON.stringify({ checked: true }), null, new Date(Date.now() - 1800000).toISOString());

  // Saved Receipts
  const insRec = db.prepare(`
    INSERT INTO receipts (id, list_id, store_name, branch, total, purchased_at, items_json, notes, created_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)
  `);
  insRec.run(
    createId('rec'), 'lst_weekly', 'רמי לוי שיווק השקמה', 'סניף תלפיות', 248.4,
    new Date(Date.now() - 86400000 * 6).toISOString().slice(0, 10),
    JSON.stringify([
      { name: 'חלב תנובה 3%', amount: 3, unit: 'ליטר', price: 6.5 },
      { name: 'ביצים L (תבנית 12)', amount: 2, unit: 'תבנית', price: 13.9 },
      { name: 'חזה עוף טרי', amount: 1.5, unit: 'ק״ג', price: 32.9 },
      { name: 'עגבניות', amount: 2, unit: 'ק״ג', price: 5.9 },
      { name: 'שמן זית כתית מעולה', amount: 1, unit: 'בקבוק', price: 36.9 },
      { name: 'נייר טואלט לילי (32 גלילים)', amount: 1, unit: 'אריזה', price: 31.9 },
      { name: 'פסטה ברילה 500 גרם', amount: 3, unit: 'חבילה', price: 7.9 },
      { name: 'קפה טורקי עלית', amount: 2, unit: 'חבילה', price: 13.5 },
      { name: 'קוטג׳ תנובה 5%', amount: 3, unit: 'יח׳', price: 5.9 },
    ]),
    'קנייה שבועית מלאה — חסכנו ₪34 מול סל ממוצע',
    ts
  );
  insRec.run(
    createId('rec'), 'lst_shabbat', 'יוחננוף', 'סניף מרכזי', 182.6,
    new Date(Date.now() - 86400000 * 13).toISOString().slice(0, 10),
    JSON.stringify([
      { name: 'פילה סלמון טרי', amount: 1, unit: 'ק״ג', price: 84.9 },
      { name: 'חלה לשבת', amount: 2, unit: 'יח׳', price: 11.9 },
      { name: 'יין אדום יבש', amount: 1, unit: 'בקבוק', price: 42.9 },
      { name: 'חומוס אחלה', amount: 1, unit: 'יח׳', price: 12.9 },
      { name: 'עגבניות שרי', amount: 2, unit: 'אריזה', price: 9.05 },
    ]),
    'קניות לארוחת שבת עם ההורים',
    ts
  );

  // Default setting: allow local MCP calls without token when on localhost (can be tightened in UI)
  db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)').run('mcp_require_token', 'false');
}

// ---------- Repository Methods ----------

export function createRepo(db) {
  function hydrateItem(row) {
    if (!row) return null;
    return {
      ...row,
      checked: Boolean(row.checked),
      starred: Boolean(row.starred),
      tags: safeJson(row.tags_json, []),
    };
  }

  function safeJson(str, fallback) {
    try {
      return str ? JSON.parse(str) : fallback;
    } catch {
      return fallback;
    }
  }

  function getSetting(key, fallback = null) {
    const row = db.prepare('SELECT value FROM settings WHERE key = ?').get(key);
    return row ? row.value : fallback;
  }

  function setSetting(key, value) {
    db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').run(key, String(value));
  }

  function getUsers() {
    return db.prepare('SELECT * FROM users ORDER BY created_at ASC').all();
  }

  function getCategories() {
    return db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, name_he ASC').all();
  }

  function createCategory({ name_he, name_en, color = '#2B6CB0', icon = 'box' }) {
    const id = createId('cat');
    const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 12) as m FROM categories').get().m;
    db.prepare(
      'INSERT INTO categories (id, name_he, name_en, color, icon, sort_order, is_custom) VALUES (?, ?, ?, ?, ?, ?, 1)'
    ).run(id, name_he.trim(), (name_en || name_he).trim(), color, icon, maxOrder + 1);
    return db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
  }

  function reorderCategories(orderedIds) {
    const stmt = db.prepare('UPDATE categories SET sort_order = ? WHERE id = ?');
    orderedIds.forEach((id, idx) => stmt.run(idx + 1, id));
    return getCategories();
  }

  function updateCategory(id, patch = {}) {
    const existing = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
    if (!existing) return null;
    const name_he = patch.name_he !== undefined ? String(patch.name_he).trim() || existing.name_he : existing.name_he;
    const name_en = patch.name_en !== undefined ? String(patch.name_en).trim() || existing.name_en : existing.name_en;
    const color = patch.color !== undefined ? String(patch.color) : existing.color;
    db.prepare('UPDATE categories SET name_he = ?, name_en = ?, color = ? WHERE id = ?').run(name_he, name_en, color, id);
    return db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
  }

  function deleteCategory(id) {
    const cat = db.prepare('SELECT * FROM categories WHERE id = ?').get(id);
    if (!cat || !cat.is_custom) return false;
    db.prepare("UPDATE items SET category_id = 'other' WHERE category_id = ?").run(id);
    db.prepare('DELETE FROM categories WHERE id = ?').run(id);
    return true;
  }

  function getLists(userId = null) {
    const lists = userId
      ? db
          .prepare(`
            SELECT l.* FROM lists l
            JOIN list_members lm ON lm.list_id = l.id
            WHERE lm.user_id = ?
            ORDER BY l.sort_order ASC, l.created_at ASC
          `)
          .all(userId)
      : db.prepare('SELECT * FROM lists ORDER BY sort_order ASC, created_at ASC').all();
    return lists.map((lst) => {
      const counts = db.prepare(`
        SELECT
          COUNT(*) as total_count,
          SUM(CASE WHEN checked = 0 THEN 1 ELSE 0 END) as active_count,
          SUM(CASE WHEN checked = 1 THEN 1 ELSE 0 END) as checked_count,
          COALESCE(SUM(CASE WHEN checked = 0 THEN amount * price ELSE 0 END), 0) as active_total,
          COALESCE(SUM(CASE WHEN checked = 1 THEN amount * price ELSE 0 END), 0) as checked_total
        FROM items WHERE list_id = ?
      `).get(lst.id);

      const members = db.prepare(`
        SELECT u.id, u.name, u.email, u.initials, u.color, lm.role, lm.joined_at
        FROM list_members lm
        JOIN users u ON u.id = lm.user_id
        WHERE lm.list_id = ?
        ORDER BY CASE lm.role WHEN 'owner' THEN 0 WHEN 'editor' THEN 1 ELSE 2 END, u.name ASC
      `).all(lst.id);

      return {
        ...lst,
        total_count: counts.total_count || 0,
        active_count: counts.active_count || 0,
        checked_count: counts.checked_count || 0,
        active_total: Number((counts.active_total || 0).toFixed(2)),
        checked_total: Number((counts.checked_total || 0).toFixed(2)),
        members,
      };
    });
  }

  function getListById(id) {
    const lst = db.prepare('SELECT * FROM lists WHERE id = ?').get(id);
    if (!lst) return null;
    const items = db
      .prepare('SELECT * FROM items WHERE list_id = ? ORDER BY checked ASC, sort_order ASC, created_at DESC')
      .all(id)
      .map(hydrateItem);

    const members = db.prepare(`
      SELECT u.id, u.name, u.email, u.initials, u.color, lm.role, lm.joined_at
      FROM list_members lm
      JOIN users u ON u.id = lm.user_id
      WHERE lm.list_id = ?
    `).all(id);

    const activeItems = items.filter((i) => !i.checked);
    const checkedItems = items.filter((i) => i.checked);
    const activeTotal = Number(activeItems.reduce((s, i) => s + i.amount * i.price, 0).toFixed(2));
    const checkedTotal = Number(checkedItems.reduce((s, i) => s + i.amount * i.price, 0).toFixed(2));

    return {
      ...lst,
      items,
      members,
      total_count: items.length,
      active_count: activeItems.length,
      checked_count: checkedItems.length,
      active_total: activeTotal,
      checked_total: checkedTotal,
    };
  }

  function isListMember(listId, userId) {
    if (!userId) return true;
    const row = db.prepare('SELECT 1 FROM list_members WHERE list_id = ? AND user_id = ?').get(listId, userId);
    return Boolean(row);
  }

  function findListByNameOrId(idOrName, userId = null) {
    if (!idOrName) {
      if (userId) {
        return db
          .prepare(`
            SELECT l.* FROM lists l
            JOIN list_members lm ON lm.list_id = l.id
            WHERE lm.user_id = ?
            ORDER BY l.sort_order ASC LIMIT 1
          `)
          .get(userId);
      }
      return db.prepare('SELECT * FROM lists ORDER BY sort_order ASC LIMIT 1').get();
    }
    const byId = userId
      ? db
          .prepare(`
            SELECT l.* FROM lists l
            JOIN list_members lm ON lm.list_id = l.id
            WHERE l.id = ? AND lm.user_id = ?
          `)
          .get(idOrName, userId)
      : db.prepare('SELECT * FROM lists WHERE id = ?').get(idOrName);
    if (byId) return byId;
    const lower = String(idOrName).trim().toLowerCase();
    const all = userId
      ? db
          .prepare(`
            SELECT l.* FROM lists l
            JOIN list_members lm ON lm.list_id = l.id
            WHERE lm.user_id = ?
            ORDER BY l.sort_order ASC
          `)
          .all(userId)
      : db.prepare('SELECT * FROM lists ORDER BY sort_order ASC').all();
    return (
      all.find((l) => l.name.toLowerCase() === lower) ||
      all.find((l) => l.name.toLowerCase().includes(lower)) ||
      null
    );
  }

  function createList({ name, type = 'shopping', color = '#0E2A47', ownerUserId = 'usr_owner' }) {
    const id = createId('lst');
    const ts = nowIso();
    const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM lists').get().m;
    const shareCode = createShareCode();
    db.prepare(
      'INSERT INTO lists (id, name, type, color, share_code, view_mode, header_style, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)'
    ).run(id, name.trim(), type === 'tasks' ? 'tasks' : 'shopping', color, shareCode, 'rows', 'classic', maxOrder + 1, ts, ts);
    db.prepare('INSERT OR IGNORE INTO list_members (list_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)').run(
      id, ownerUserId || 'usr_owner', 'owner', ts
    );
    return getListById(id);
  }

  function updateList(id, patch) {
    const current = db.prepare('SELECT * FROM lists WHERE id = ?').get(id);
    if (!current) return null;
    const name = patch.name !== undefined ? String(patch.name).trim() || current.name : current.name;
    const type = patch.type !== undefined ? (patch.type === 'tasks' ? 'tasks' : 'shopping') : current.type;
    const color = patch.color !== undefined ? patch.color : current.color;
    const viewMode = ['rows', 'tiles', 'receipt'].includes(patch.view_mode) ? patch.view_mode : current.view_mode;
    const headerStyle = ['classic', 'band', 'bold', 'cards'].includes(patch.header_style) ? patch.header_style : current.header_style;
    db.prepare(
      'UPDATE lists SET name = ?, type = ?, color = ?, view_mode = ?, header_style = ?, updated_at = ? WHERE id = ?'
    ).run(name, type, color, viewMode, headerStyle, nowIso(), id);
    return getListById(id);
  }

  function deleteList(id) {
    const existing = db.prepare('SELECT * FROM lists WHERE id = ?').get(id);
    if (!existing) return false;
    db.prepare('DELETE FROM lists WHERE id = ?').run(id);
    return true;
  }

  function joinListByShareCode(shareCode, { name, email, userId = null }) {
    const lst = db.prepare('SELECT * FROM lists WHERE UPPER(share_code) = UPPER(?)').get(String(shareCode || '').trim());
    if (!lst) return null;
    const ts = nowIso();
    let user = userId ? db.prepare('SELECT * FROM users WHERE id = ?').get(userId) : null;
    const cleanName = user?.name || String(name || 'אורח').trim();
    const cleanEmail = user?.email || String(email || `${createId('guest')}@family.local`).trim().toLowerCase();
    if (!user) {
      user = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
    }
    if (!user) {
      const uid = createId('usr');
      const initials = cleanName.slice(0, 2);
      const colors = ['#0E2A47', '#27745A', '#A87926', '#2B6CB0', '#B33A2E'];
      const color = colors[Math.floor(Math.random() * colors.length)];
      db.prepare('INSERT INTO users (id, name, email, initials, color, created_at) VALUES (?, ?, ?, ?, ?, ?)').run(
        uid, cleanName, cleanEmail, initials, color, ts
      );
      user = db.prepare('SELECT * FROM users WHERE id = ?').get(uid);
    }
    db.prepare('INSERT OR IGNORE INTO list_members (list_id, user_id, role, joined_at) VALUES (?, ?, ?, ?)').run(
      lst.id, user.id, 'editor', ts
    );
    logActivity(lst.id, cleanName, 'user', 'join', null, lst.name, { email: cleanEmail }, null);
    return { list: getListById(lst.id), user };
  }

  function removeListMember(listId, userId) {
    const row = db.prepare('SELECT role FROM list_members WHERE list_id = ? AND user_id = ?').get(listId, userId);
    if (!row || row.role === 'owner') return false;
    db.prepare('DELETE FROM list_members WHERE list_id = ? AND user_id = ?').run(listId, userId);
    return true;
  }

  function logActivity(listId, actorName, actorType, action, itemId, itemName, details = {}, snapshot = null) {
    const id = createId('act');
    db.prepare(`
      INSERT INTO activity_log (id, list_id, actor_name, actor_type, action, item_id, item_name, details_json, snapshot_json, reverted, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)
    `).run(
      id, listId, actorName, actorType, action, itemId, itemName,
      JSON.stringify(details || {}), snapshot ? JSON.stringify(snapshot) : null, nowIso()
    );
    return id;
  }

  function addItem(listId, input, actor = { name: 'אחיה', type: 'user', agentName: null }) {
    const lst = db.prepare('SELECT * FROM lists WHERE id = ?').get(listId);
    if (!lst) throw new Error('List not found');

    // Allow passing raw string or structured object
    let parsed = typeof input === 'string' ? parseItemString(input) : null;
    const rawName = typeof input === 'string' ? (parsed?.name || input) : String(input.name || '').trim();
    if (!rawName) throw new Error('Item name is required');

    // If object has only name (e.g. from quick add), still parse natural quantity if amount not explicitly provided
    if (typeof input === 'object' && input.amount === undefined && input.unit === undefined && lst.type === 'shopping') {
      parsed = parseItemString(rawName);
    }

    const name = parsed?.name || rawName;
    const inferred = inferCategoryAndPrice(name);
    const amount = Number(input?.amount ?? parsed?.amount ?? 1) || 1;
    const unit = input?.unit || parsed?.unit || (lst.type === 'shopping' ? inferred.default_unit : 'יח׳');
    const categoryId = input?.category_id || (lst.type === 'tasks' ? 'other' : (parsed?.category_id || inferred.category_id));
    const price = input?.price !== undefined ? Number(input.price) : (lst.type === 'tasks' ? 0 : inferred.estimated_price);
    const notes = input?.notes !== undefined ? String(input.notes) : (parsed?.notes || '');
    const tags = Array.isArray(input?.tags) ? input.tags : [];
    const starred = input?.starred ? 1 : 0;
    const assignee = input?.assignee ? String(input.assignee) : '';
    const dueDate = input?.due_date || null;
    const barcode = input?.barcode || parsed?.barcode || inferred.barcode || null;
    const ts = nowIso();

    // Smart merge: if same item exists in this list
    const existing = db
      .prepare('SELECT * FROM items WHERE list_id = ? AND LOWER(TRIM(name)) = LOWER(TRIM(?)) LIMIT 1')
      .get(listId, name);

    if (existing && !input?.force_new) {
      if (existing.checked) {
        // Restore from cart with new amount!
        const beforeSnap = hydrateItem(existing);
        db.prepare(
          'UPDATE items SET checked = 0, checked_at = NULL, amount = ?, unit = ?, notes = CASE WHEN ? != \'\' THEN ? ELSE notes END, added_by = ?, added_by_agent = ?, updated_at = ? WHERE id = ?'
        ).run(amount, unit, notes, notes, actor.name, actor.agentName || null, ts, existing.id);
        const updated = hydrateItem(db.prepare('SELECT * FROM items WHERE id = ?').get(existing.id));
        logActivity(listId, actor.name, actor.type, 'restore', updated.id, updated.name, { amount, unit }, beforeSnap);
        db.prepare('UPDATE lists SET updated_at = ? WHERE id = ?').run(ts, listId);
        return { item: updated, merged: true, restored: true };
      } else {
        // Increment amount on active item
        const beforeSnap = hydrateItem(existing);
        const newAmount = Number((existing.amount + amount).toFixed(2));
        db.prepare(
          'UPDATE items SET amount = ?, notes = CASE WHEN ? != \'\' THEN ? ELSE notes END, added_by_agent = COALESCE(?, added_by_agent), updated_at = ? WHERE id = ?'
        ).run(newAmount, notes, notes, actor.agentName || null, ts, existing.id);
        const updated = hydrateItem(db.prepare('SELECT * FROM items WHERE id = ?').get(existing.id));
        logActivity(listId, actor.name, actor.type, 'update', updated.id, updated.name, { amount: newAmount, delta: amount }, beforeSnap);
        db.prepare('UPDATE lists SET updated_at = ? WHERE id = ?').run(ts, listId);
        return { item: updated, merged: true, restored: false };
      }
    }

    const id = createId('itm');
    const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM items WHERE list_id = ?').get(listId).m;
    db.prepare(`
      INSERT INTO items (
        id, list_id, name, amount, unit, category_id, price, checked, checked_at,
        starred, notes, tags_json, assignee, due_date, image_url, barcode,
        added_by, added_by_agent, sort_order, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?)
    `).run(
      id, listId, name, amount, unit, categoryId, price, starred, notes,
      JSON.stringify(tags), assignee, dueDate, barcode, actor.name, actor.agentName || null,
      maxOrder + 1, ts, ts
    );
    db.prepare('UPDATE lists SET updated_at = ? WHERE id = ?').run(ts, listId);
    const created = hydrateItem(db.prepare('SELECT * FROM items WHERE id = ?').get(id));
    logActivity(listId, actor.name, actor.type, 'add', created.id, created.name, { amount, unit, category_id: categoryId }, created);
    return { item: created, merged: false, restored: false };
  }

  function updateItem(id, patch, actor = { name: 'אחיה', type: 'user', agentName: null }) {
    const existing = db.prepare('SELECT * FROM items WHERE id = ?').get(id);
    if (!existing) return null;
    const beforeSnap = hydrateItem(existing);
    const ts = nowIso();

    const name = patch.name !== undefined ? String(patch.name).trim() || existing.name : existing.name;
    const amount = patch.amount !== undefined ? Math.max(0.1, Number(patch.amount) || 1) : existing.amount;
    const unit = patch.unit !== undefined ? String(patch.unit) : existing.unit;
    const categoryId = patch.category_id !== undefined ? String(patch.category_id) : existing.category_id;
    const price = patch.price !== undefined ? Math.max(0, Number(patch.price) || 0) : existing.price;
    const checked = patch.checked !== undefined ? (patch.checked ? 1 : 0) : existing.checked;
    const checkedAt = patch.checked !== undefined ? (patch.checked ? ts : null) : existing.checked_at;
    const starred = patch.starred !== undefined ? (patch.starred ? 1 : 0) : existing.starred;
    const notes = patch.notes !== undefined ? String(patch.notes) : existing.notes;
    const tagsJson = patch.tags !== undefined ? JSON.stringify(Array.isArray(patch.tags) ? patch.tags : []) : existing.tags_json;
    const assignee = patch.assignee !== undefined ? String(patch.assignee) : existing.assignee;
    const dueDate = patch.due_date !== undefined ? (patch.due_date || null) : existing.due_date;
    const imageUrl = patch.image_url !== undefined ? String(patch.image_url) : existing.image_url;
    const barcode = patch.barcode !== undefined ? (patch.barcode || null) : existing.barcode;
    const listId = patch.list_id !== undefined ? String(patch.list_id) : existing.list_id;

    db.prepare(`
      UPDATE items SET
        list_id = ?, name = ?, amount = ?, unit = ?, category_id = ?, price = ?,
        checked = ?, checked_at = ?, starred = ?, notes = ?, tags_json = ?,
        assignee = ?, due_date = ?, image_url = ?, barcode = ?, updated_at = ?
      WHERE id = ?
    `).run(
      listId, name, amount, unit, categoryId, price,
      checked, checkedAt, starred, notes, tagsJson,
      assignee, dueDate, imageUrl, barcode, ts, id
    );
    db.prepare('UPDATE lists SET updated_at = ? WHERE id = ?').run(ts, listId);
    const updated = hydrateItem(db.prepare('SELECT * FROM items WHERE id = ?').get(id));

    const action = patch.checked !== undefined && checked !== existing.checked
      ? (checked ? 'check' : 'uncheck')
      : 'update';
    logActivity(listId, actor.name, actor.type, action, updated.id, updated.name, patch, beforeSnap);
    return updated;
  }

  function deleteItem(id, actor = { name: 'אחיה', type: 'user' }) {
    const existing = db.prepare('SELECT * FROM items WHERE id = ?').get(id);
    if (!existing) return null;
    const snap = hydrateItem(existing);
    db.prepare('DELETE FROM items WHERE id = ?').run(id);
    db.prepare('UPDATE lists SET updated_at = ? WHERE id = ?').run(nowIso(), existing.list_id);
    logActivity(existing.list_id, actor.name, actor.type, 'delete', existing.id, existing.name, {}, snap);
    return snap;
  }

  function reorderItems(listId, orderedItemIds) {
    const stmt = db.prepare('UPDATE items SET sort_order = ? WHERE id = ? AND list_id = ?');
    orderedItemIds.forEach((itemId, idx) => stmt.run(idx + 1, itemId, listId));
    db.prepare('UPDATE lists SET updated_at = ? WHERE id = ?').run(nowIso(), listId);
    return true;
  }

  function clearCart(listId, actor = { name: 'אחיה', type: 'user' }) {
    const checkedItems = db.prepare('SELECT * FROM items WHERE list_id = ? AND checked = 1').all(listId).map(hydrateItem);
    if (checkedItems.length === 0) return { removed_count: 0, items: [] };
    db.prepare('DELETE FROM items WHERE list_id = ? AND checked = 1').run(listId);
    db.prepare('UPDATE lists SET updated_at = ? WHERE id = ?').run(nowIso(), listId);
    logActivity(listId, actor.name, actor.type, 'clear_cart', null, `רוקנו ${checkedItems.length} פריטים מהעגלה`, { count: checkedItems.length }, checkedItems);
    return { removed_count: checkedItems.length, items: checkedItems };
  }

  function returnCartToList(listId, actor = { name: 'אחיה', type: 'user' }) {
    const checkedItems = db.prepare('SELECT * FROM items WHERE list_id = ? AND checked = 1').all(listId).map(hydrateItem);
    if (checkedItems.length === 0) return { restored_count: 0 };
    const ts = nowIso();
    db.prepare('UPDATE items SET checked = 0, checked_at = NULL, updated_at = ? WHERE list_id = ? AND checked = 1').run(ts, listId);
    db.prepare('UPDATE lists SET updated_at = ? WHERE id = ?').run(ts, listId);
    logActivity(listId, actor.name, actor.type, 'return_cart', null, `הוחזרו ${checkedItems.length} פריטים לרשימה`, { count: checkedItems.length }, checkedItems.map((i) => i.id));
    return { restored_count: checkedItems.length };
  }

  function bulkAction(listId, itemIds, action, payload = {}, actor = { name: 'אחיה', type: 'user' }) {
    const ts = nowIso();
    let affected = 0;
    for (const id of itemIds) {
      if (action === 'check') {
        const res = db.prepare('UPDATE items SET checked = 1, checked_at = ?, updated_at = ? WHERE id = ? AND list_id = ?').run(ts, ts, id, listId);
        affected += res.changes;
      } else if (action === 'uncheck') {
        const res = db.prepare('UPDATE items SET checked = 0, checked_at = NULL, updated_at = ? WHERE id = ? AND list_id = ?').run(ts, id, listId);
        affected += res.changes;
      } else if (action === 'delete') {
        if (deleteItem(id, actor)) affected += 1;
      } else if (action === 'move_category' && payload.category_id) {
        const res = db.prepare('UPDATE items SET category_id = ?, updated_at = ? WHERE id = ? AND list_id = ?').run(payload.category_id, ts, id, listId);
        affected += res.changes;
      } else if (action === 'move_list' && payload.target_list_id) {
        const res = db.prepare('UPDATE items SET list_id = ?, updated_at = ? WHERE id = ? AND list_id = ?').run(payload.target_list_id, ts, id, listId);
        affected += res.changes;
      }
    }
    db.prepare('UPDATE lists SET updated_at = ? WHERE id = ?').run(ts, listId);
    return { affected };
  }

  function getActivity(listId, limit = 50) {
    const rows = listId
      ? db.prepare('SELECT * FROM activity_log WHERE list_id = ? ORDER BY created_at DESC LIMIT ?').all(listId, limit)
      : db.prepare('SELECT * FROM activity_log ORDER BY created_at DESC LIMIT ?').all(limit);
    return rows.map((r) => ({
      ...r,
      details: safeJson(r.details_json, {}),
      reverted: Boolean(r.reverted),
      can_revert: Boolean(r.snapshot_json) && !r.reverted,
    }));
  }

  function revertActivity(activityId, actor = { name: 'אחיה', type: 'user' }) {
    const act = db.prepare('SELECT * FROM activity_log WHERE id = ?').get(activityId);
    if (!act || act.reverted || !act.snapshot_json) return null;
    const snap = safeJson(act.snapshot_json, null);
    if (!snap) return null;
    const ts = nowIso();

    if (act.action === 'add' && snap.id) {
      db.prepare('DELETE FROM items WHERE id = ?').run(snap.id);
    } else if (act.action === 'delete' && snap.id) {
      db.prepare(`
        INSERT OR REPLACE INTO items (
          id, list_id, name, amount, unit, category_id, price, checked, checked_at,
          starred, notes, tags_json, assignee, due_date, image_url, barcode,
          added_by, added_by_agent, sort_order, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
      `).run(
        snap.id, snap.list_id, snap.name, snap.amount, snap.unit, snap.category_id, snap.price,
        snap.checked ? 1 : 0, snap.checked_at || null, snap.starred ? 1 : 0, snap.notes || '',
        JSON.stringify(snap.tags || []), snap.assignee || '', snap.due_date || null,
        snap.image_url || '', snap.barcode || null, snap.added_by || 'אחיה', snap.added_by_agent || null,
        snap.sort_order || 1, snap.created_at || ts, ts
      );
    } else if (['update', 'check', 'uncheck', 'restore'].includes(act.action) && snap.id) {
      db.prepare(`
        UPDATE items SET name = ?, amount = ?, unit = ?, category_id = ?, price = ?,
          checked = ?, checked_at = ?, starred = ?, notes = ?, tags_json = ?,
          assignee = ?, due_date = ?, updated_at = ?
        WHERE id = ?
      `).run(
        snap.name, snap.amount, snap.unit, snap.category_id, snap.price,
        snap.checked ? 1 : 0, snap.checked_at || null, snap.starred ? 1 : 0,
        snap.notes || '', JSON.stringify(snap.tags || []), snap.assignee || '',
        snap.due_date || null, ts, snap.id
      );
    } else if (act.action === 'clear_cart' && Array.isArray(snap)) {
      for (const it of snap) {
        db.prepare(`
          INSERT OR REPLACE INTO items (
            id, list_id, name, amount, unit, category_id, price, checked, checked_at,
            starred, notes, tags_json, assignee, due_date, image_url, barcode,
            added_by, added_by_agent, sort_order, created_at, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, 1, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
        `).run(
          it.id, it.list_id, it.name, it.amount, it.unit, it.category_id, it.price,
          it.checked_at || ts, it.starred ? 1 : 0, it.notes || '',
          JSON.stringify(it.tags || []), it.assignee || '', it.due_date || null,
          it.image_url || '', it.barcode || null, it.added_by || 'אחיה', it.added_by_agent || null,
          it.sort_order || 1, it.created_at || ts, ts
        );
      }
    } else if (act.action === 'return_cart' && Array.isArray(snap)) {
      for (const itemId of snap) {
        db.prepare('UPDATE items SET checked = 1, checked_at = ?, updated_at = ? WHERE id = ?').run(ts, ts, itemId);
      }
    }

    db.prepare('UPDATE activity_log SET reverted = 1 WHERE id = ?').run(activityId);
    db.prepare('UPDATE lists SET updated_at = ? WHERE id = ?').run(ts, act.list_id);
    logActivity(act.list_id, actor.name, actor.type, 'revert', act.item_id, `בוטל: ${act.item_name}`, { reverted_id: activityId }, null);
    return { reverted: true, list_id: act.list_id };
  }

  function getRecentFrequentItems(limit = 10) {
    return db.prepare(`
      SELECT name, unit, category_id, price, COUNT(*) as freq, MAX(updated_at) as last_seen
      FROM items
      GROUP BY LOWER(name)
      ORDER BY freq DESC, last_seen DESC
      LIMIT ?
    `).all(limit);
  }

  function searchAllItems(query, userId = null) {
    const q = `%${String(query || '').trim()}%`;
    const rows = userId
      ? db.prepare(`
          SELECT i.*, l.name as list_name, l.type as list_type
          FROM items i
          JOIN lists l ON l.id = i.list_id
          JOIN list_members lm ON lm.list_id = l.id AND lm.user_id = ?
          WHERE i.name LIKE ? OR i.notes LIKE ? OR i.tags_json LIKE ?
          ORDER BY i.checked ASC, i.updated_at DESC
          LIMIT 40
        `).all(userId, q, q, q)
      : db.prepare(`
          SELECT i.*, l.name as list_name, l.type as list_type
          FROM items i
          JOIN lists l ON l.id = i.list_id
          WHERE i.name LIKE ? OR i.notes LIKE ? OR i.tags_json LIKE ?
          ORDER BY i.checked ASC, i.updated_at DESC
          LIMIT 40
        `).all(q, q, q);
    return rows.map((r) => ({ ...hydrateItem(r), list_name: r.list_name, list_type: r.list_type }));
  }

  // ---------- Receipts ----------
  function getReceipts(userId = null) {
    const rows = userId
      ? db.prepare('SELECT * FROM receipts WHERE user_id = ? OR user_id IS NULL ORDER BY purchased_at DESC, created_at DESC').all(userId)
      : db.prepare('SELECT * FROM receipts ORDER BY purchased_at DESC, created_at DESC').all();
    return rows.map((r) => ({
      ...r,
      items: safeJson(r.items_json, []),
    }));
  }

  function createReceipt({ list_id = null, user_id = 'usr_owner', store_name, branch = '', total, purchased_at, items = [], notes = '' }) {
    const id = createId('rec');
    const ts = nowIso();
    const computedTotal = total !== undefined && Number(total) > 0
      ? Number(total)
      : Number(items.reduce((s, it) => s + (Number(it.amount) || 1) * (Number(it.price) || 0), 0).toFixed(2));
    db.prepare(`
      INSERT INTO receipts (id, list_id, user_id, store_name, branch, total, purchased_at, items_json, notes, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, list_id, user_id || 'usr_owner', store_name.trim(), branch.trim(), computedTotal,
      purchased_at || ts.slice(0, 10), JSON.stringify(items), notes.trim(), ts
    );
    const created = db.prepare('SELECT * FROM receipts WHERE id = ?').get(id);
    return { ...created, items: safeJson(created.items_json, []) };
  }

  function deleteReceipt(id) {
    const res = db.prepare('DELETE FROM receipts WHERE id = ?').run(id);
    return res.changes > 0;
  }

  // ---------- AI Agent Tokens, 8-Char Pairing Codes, Webhooks & Audit Log ----------
  function createAgentToken({ name, client_type = 'mcp', scopes = ['read', 'write'], list_ids = [], user_id = 'usr_owner' }) {
    const id = createId('agt');
    const plain = `addit_sk_${crypto.randomBytes(20).toString('hex')}`;
    const prefix = plain.slice(0, 16);
    const hash = hashToken(plain);
    const ts = nowIso();
    db.prepare(`
      INSERT INTO agent_tokens (id, name, client_type, token_hash, token_prefix, scopes_json, list_ids_json, user_id, active, call_count, last_used_at, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 0, NULL, ?)
    `).run(id, name.trim(), client_type, hash, prefix, JSON.stringify(scopes), JSON.stringify(list_ids), user_id || 'usr_owner', ts);
    const row = db.prepare('SELECT * FROM agent_tokens WHERE id = ?').get(id);
    return {
      ...hydrateToken(row),
      token: plain, // Returned ONLY once at creation
    };
  }

  function hydrateToken(row) {
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      client_type: row.client_type,
      token_prefix: row.token_prefix,
      user_id: row.user_id || 'usr_owner',
      scopes: safeJson(row.scopes_json, ['read', 'write']),
      list_ids: safeJson(row.list_ids_json, []),
      active: Boolean(row.active),
      call_count: row.call_count,
      last_used_at: row.last_used_at,
      created_at: row.created_at,
    };
  }

  function listAgentTokens(userId = null) {
    const rows = userId
      ? db.prepare('SELECT * FROM agent_tokens WHERE user_id = ? ORDER BY created_at DESC').all(userId)
      : db.prepare('SELECT * FROM agent_tokens ORDER BY created_at DESC').all();
    return rows.map(hydrateToken);
  }

  function verifyAgentToken(plainToken) {
    if (!plainToken) return null;
    const clean = String(plainToken).replace(/^Bearer\s+/i, '').trim();
    const row = db.prepare('SELECT * FROM agent_tokens WHERE token_hash = ? AND active = 1').get(hashToken(clean));
    if (!row) return null;
    db.prepare('UPDATE agent_tokens SET call_count = call_count + 1, last_used_at = ? WHERE id = ?').run(nowIso(), row.id);
    return hydrateToken(row);
  }

  function revokeAgentToken(id) {
    const res = db.prepare('UPDATE agent_tokens SET active = 0 WHERE id = ?').run(id);
    return res.changes > 0;
  }

  function deleteAgentToken(id) {
    const res = db.prepare('DELETE FROM agent_tokens WHERE id = ?').run(id);
    return res.changes > 0;
  }

  // 8-Character Quick-Pair Device Approval Flow (mirrors AddIt's /connect flow!)
  function requestPairingCode({ client_name = 'External AI Agent', client_type = 'mcp', scopes = ['read', 'write'] }) {
    const code = createPairingCode();
    const ts = nowIso();
    const expiresAt = new Date(Date.now() + 180_000).toISOString(); // 3 minutes, exact match to AddIt!
    db.prepare(`
      INSERT INTO pairing_codes (code, client_name, client_type, scopes_json, status, expires_at, created_at)
      VALUES (?, ?, ?, ?, 'pending', ?, ?)
    `).run(code, client_name, client_type, JSON.stringify(scopes), expiresAt, ts);
    return { code, client_name, client_type, scopes, status: 'pending', expires_at: expiresAt };
  }

  function getPairingCode(code) {
    const row = db.prepare('SELECT * FROM pairing_codes WHERE UPPER(code) = UPPER(?)').get(String(code || '').trim());
    if (!row) return null;
    const expired = new Date(row.expires_at).getTime() < Date.now();
    return {
      code: row.code,
      client_name: row.client_name,
      client_type: row.client_type,
      scopes: safeJson(row.scopes_json, ['read', 'write']),
      status: expired && row.status === 'pending' ? 'expired' : row.status,
      expires_at: row.expires_at,
      issued_token_plain: row.status === 'approved' ? row.issued_token_plain : undefined,
      issued_token_id: row.issued_token_id,
    };
  }

  function listPendingPairingCodes() {
    const now = nowIso();
    return db
      .prepare("SELECT * FROM pairing_codes WHERE status = 'pending' AND expires_at > ? ORDER BY created_at DESC")
      .all(now)
      .map((r) => ({
        code: r.code,
        client_name: r.client_name,
        client_type: r.client_type,
        scopes: safeJson(r.scopes_json, ['read', 'write']),
        expires_at: r.expires_at,
        created_at: r.created_at,
      }));
  }

  function approvePairingCode(code, customName) {
    const row = db.prepare('SELECT * FROM pairing_codes WHERE UPPER(code) = UPPER(?)').get(String(code || '').trim());
    if (!row) return { error: 'קוד לא נמצא' };
    if (row.status !== 'pending') return { error: 'הקוד כבר טופל' };
    if (new Date(row.expires_at).getTime() < Date.now()) return { error: 'פג תוקף הקוד (מעל 3 דקות)' };

    const scopes = safeJson(row.scopes_json, ['read', 'write']);
    const issued = createAgentToken({
      name: customName || row.client_name,
      client_type: row.client_type,
      scopes,
    });
    db.prepare("UPDATE pairing_codes SET status = 'approved', issued_token_plain = ?, issued_token_id = ? WHERE code = ?")
      .run(issued.token, issued.id, row.code);
    return { approved: true, code: row.code, token: issued };
  }

  function rejectPairingCode(code) {
    const res = db.prepare("UPDATE pairing_codes SET status = 'rejected' WHERE UPPER(code) = UPPER(?) AND status = 'pending'").run(String(code || '').trim());
    return res.changes > 0;
  }

  // Webhooks
  function listWebhooks() {
    return db.prepare('SELECT * FROM webhooks ORDER BY created_at DESC').all().map((w) => ({
      ...w,
      events: safeJson(w.events_json, []),
      active: Boolean(w.active),
    }));
  }

  function createWebhook({ name, url, events = ['item.added', 'item.checked', 'cart.cleared'] }) {
    const id = createId('whk');
    const secret = `whsec_${crypto.randomBytes(16).toString('hex')}`;
    db.prepare(`
      INSERT INTO webhooks (id, name, url, events_json, secret, active, created_at)
      VALUES (?, ?, ?, ?, ?, 1, ?)
    `).run(id, name.trim(), url.trim(), JSON.stringify(events), secret, nowIso());
    const row = db.prepare('SELECT * FROM webhooks WHERE id = ?').get(id);
    return { ...row, events: safeJson(row.events_json, []), active: Boolean(row.active) };
  }

  function deleteWebhook(id) {
    return db.prepare('DELETE FROM webhooks WHERE id = ?').run(id).changes > 0;
  }

  function updateWebhookStatus(id, status) {
    db.prepare('UPDATE webhooks SET last_triggered_at = ?, last_status = ? WHERE id = ?').run(nowIso(), status, id);
  }

  // Agent Audit Log
  function logAgentCall({ token_id = null, agent_name, transport = 'mcp-http', tool_name, args = {}, result_summary = '', ok = true, duration_ms = 0 }) {
    const id = createId('aud');
    db.prepare(`
      INSERT INTO agent_audit_log (id, token_id, agent_name, transport, tool_name, args_json, result_summary, ok, duration_ms, created_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)
    `).run(
      id, token_id, agent_name, transport, tool_name,
      JSON.stringify(args || {}), String(result_summary).slice(0, 500),
      ok ? 1 : 0, Math.round(duration_ms), nowIso()
    );
    return id;
  }

  function getAgentAuditLog(limit = 40, userId = null) {
    const rows = userId
      ? db.prepare(`
          SELECT a.* FROM agent_audit_log a
          LEFT JOIN agent_tokens t ON t.id = a.token_id
          WHERE t.user_id = ?
          ORDER BY a.created_at DESC LIMIT ?
        `).all(userId, limit)
      : db.prepare('SELECT * FROM agent_audit_log ORDER BY created_at DESC LIMIT ?').all(limit);
    return rows.map((r) => ({
      ...r,
      args: safeJson(r.args_json, {}),
      ok: Boolean(r.ok),
    }));
  }

  return {
    db,
    isListMember,
    getSetting,
    setSetting,
    getUsers,
    getCategories,
    createCategory,
    updateCategory,
    reorderCategories,
    deleteCategory,
    getLists,
    getListById,
    findListByNameOrId,
    createList,
    updateList,
    deleteList,
    joinListByShareCode,
    removeListMember,
    addItem,
    updateItem,
    deleteItem,
    reorderItems,
    clearCart,
    returnCartToList,
    bulkAction,
    getActivity,
    revertActivity,
    getRecentFrequentItems,
    searchAllItems,
    getReceipts,
    createReceipt,
    deleteReceipt,
    createAgentToken,
    listAgentTokens,
    verifyAgentToken,
    revokeAgentToken,
    deleteAgentToken,
    requestPairingCode,
    getPairingCode,
    listPendingPairingCodes,
    approvePairingCode,
    rejectPairingCode,
    listWebhooks,
    createWebhook,
    deleteWebhook,
    updateWebhookStatus,
    logAgentCall,
    getAgentAuditLog,
  };
}
