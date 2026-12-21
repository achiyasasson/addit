// Cloudflare D1 Async Repository — Full Multi-User Shopping & Tasks + Auth + OAuth + MCP + Receipts
import { DEFAULT_CATEGORIES, inferCategoryAndPrice } from '../server/catalog.mjs';
import { parseItemString } from '../server/parser.mjs';
import {
  createId,
  createPairingCode,
  createShareCode,
  hashPassword,
  randomHex,
  sha256Hex,
  verifyPassword,
} from './crypto-web.mjs';

const AVATAR_COLORS = ['#0E2A47', '#1E7A56', '#A87926', '#2B6CB0', '#B33A2E', '#6B46C1'];

function safeJson(str, fallback) {
  try {
    return str ? JSON.parse(str) : fallback;
  } catch {
    return fallback;
  }
}

function nowIso() {
  return new Date().toISOString();
}

export function createD1Repo(db) {
  let seeded = false;

  async function ensureSeeded() {
    if (seeded) return;
    const catRow = await db.prepare('SELECT COUNT(*) as c FROM categories').first();
    if (!catRow || catRow.c === 0) {
      const stmts = DEFAULT_CATEGORIES.map((c) =>
        db
          .prepare('INSERT OR IGNORE INTO categories (id, name_he, name_en, color, icon, sort_order, is_custom) VALUES (?, ?, ?, ?, ?, ?, 0)')
          .bind(c.id, c.name_he, c.name_en, c.color, c.icon, c.sort_order)
      );
      await db.batch(stmts);
    }

    const demoUser = await db.prepare("SELECT id FROM users WHERE id = 'usr_demo'").first();
    if (!demoUser) {
      const ts = nowIso();
      await db.batch([
        db.prepare("INSERT OR IGNORE INTO users (id, name, email, initials, color, created_at) VALUES ('usr_demo', 'אחיה', 'demo@addit.app', 'אח', '#0E2A47', ?)").bind(ts),
        db.prepare("INSERT OR IGNORE INTO users (id, name, email, initials, color, created_at) VALUES ('usr_dana', 'דנה', 'dana@addit.app', 'דנ', '#1E7A56', ?)").bind(ts),
        db.prepare("INSERT OR IGNORE INTO lists (id, name, type, color, share_code, view_mode, header_style, sort_order, created_at, updated_at) VALUES ('lst_demo_weekly', 'קניות שבועיות', 'shopping', '#0E2A47', 'DEMO2026', 'rows', 'classic', 1, ?, ?)").bind(ts, ts),
        db.prepare("INSERT OR IGNORE INTO list_members (list_id, user_id, role, joined_at) VALUES ('lst_demo_weekly', 'usr_demo', 'owner', ?)").bind(ts),
        db.prepare("INSERT OR IGNORE INTO list_members (list_id, user_id, role, joined_at) VALUES ('lst_demo_weekly', 'usr_dana', 'editor', ?)").bind(ts),
        db.prepare("INSERT OR IGNORE INTO lists (id, name, type, color, share_code, view_mode, header_style, sort_order, created_at, updated_at) VALUES ('lst_demo_tasks', 'משימות לבית', 'tasks', '#1E7A56', 'TASK2026', 'rows', 'classic', 2, ?, ?)").bind(ts, ts),
        db.prepare("INSERT OR IGNORE INTO list_members (list_id, user_id, role, joined_at) VALUES ('lst_demo_tasks', 'usr_demo', 'owner', ?)").bind(ts),
        db.prepare("INSERT OR IGNORE INTO list_members (list_id, user_id, role, joined_at) VALUES ('lst_demo_tasks', 'usr_dana', 'editor', ?)").bind(ts),
      ]);

      const demoItems = [
        ['עגבניות שרי', 2, 'אריזה', 'produce', 11.9, 0, 1, 'מתוקות במיוחד', '["טרי"]', 'דנה'],
        ['מלפפונים', 1, 'ק״ג', 'produce', 5.9, 0, 0, 'קטנים ומוצקים', '["טרי"]', 'אחיה'],
        ['אבוקדו', 0.5, 'ק״ג', 'produce', 14.9, 0, 0, '', '[]', 'דנה'],
        ['חלב תנובה 3%', 2, 'ליטר', 'dairy', 7.1, 0, 1, 'תוקף ארוך', '["דחוף"]', 'אחיה'],
        ['קוטג׳ תנובה 5%', 2, 'יח׳', 'dairy', 6.4, 0, 0, '', '[]', 'דנה'],
        ['ביצים L (תבנית 12)', 1, 'תבנית', 'dairy', 14.8, 0, 0, '', '["דחוף"]', 'אחיה'],
        ['לחם אחיד פרוס', 1, 'יח׳', 'bakery', 8.5, 0, 0, '', '[]', 'אחיה'],
        ['חזה עוף טרי', 1, 'ק״ג', 'meat', 36.9, 0, 0, 'פרוס לשניצל', '["קצבייה"]', 'דנה'],
        ['בננות', 1, 'ק״ג', 'produce', 7.9, 1, 0, '', '[]', 'אחיה'],
        ['חומוס אחלה', 1, 'יח׳', 'dairy', 13.9, 1, 0, '', '[]', 'דנה'],
      ];

      await db.batch([
        ...demoItems.map((it, idx) =>
          db
            .prepare(`INSERT INTO items (id, list_id, name, amount, unit, category_id, price, checked, checked_at, starred, notes, tags_json, assignee, due_date, image_url, barcode, added_by, added_by_agent, sort_order, created_at, updated_at)
              VALUES (?, 'lst_demo_weekly', ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, '', NULL, '', NULL, ?, NULL, ?, ?, ?)`)
            .bind(createId('itm'), it[0], it[1], it[2], it[3], it[4], it[5], it[5] ? ts : null, it[6], it[7], it[8], it[9], idx + 1, ts, ts)
        ),
        db
          .prepare(`INSERT INTO items (id, list_id, name, amount, unit, category_id, price, checked, checked_at, starred, notes, tags_json, assignee, due_date, image_url, barcode, added_by, added_by_agent, sort_order, created_at, updated_at)
            VALUES (?, 'lst_demo_tasks', 'להזמין טכנאי למזגן', 1, 'יח׳', 'other', 0, 0, NULL, 1, '', '["בית"]', 'אחיה', ?, '', NULL, 'אחיה', NULL, 1, ?, ?)`)
          .bind(createId('itm'), ts.slice(0, 10), ts, ts),
        db
          .prepare(`INSERT INTO items (id, list_id, name, amount, unit, category_id, price, checked, checked_at, starred, notes, tags_json, assignee, due_date, image_url, barcode, added_by, added_by_agent, sort_order, created_at, updated_at)
            VALUES (?, 'lst_demo_tasks', 'לחבר את Muse לרשימות הקניות', 1, 'יח׳', 'other', 0, 0, NULL, 1, '', '["AI"]', 'אחיה', ?, '', NULL, 'אחיה', NULL, 2, ?, ?)`)
          .bind(createId('itm'), ts.slice(0, 10), ts, ts),
        db
          .prepare(`INSERT INTO receipts (id, list_id, user_id, store_name, branch, total, purchased_at, items_json, notes, created_at)
            VALUES (?, 'lst_demo_weekly', 'usr_demo', 'רמי לוי שיווק השקמה', 'סניף תלפיות', 248.4, ?, ?, 'קנייה שבועית — חיסכון ₪34', ?)`)
          .bind(
            createId('rec'),
            ts.slice(0, 10),
            JSON.stringify([
              { name: 'חלב תנובה 3%', amount: 3, unit: 'ליטר', price: 6.5 },
              { name: 'ביצים L (תבנית 12)', amount: 2, unit: 'תבנית', price: 13.9 },
              { name: 'חזה עוף טרי', amount: 1.5, unit: 'ק״ג', price: 32.9 },
            ]),
            ts
          ),
      ]);
    }
    seeded = true;
  }

  function hydrateItem(row) {
    if (!row) return null;
    return { ...row, checked: Boolean(row.checked), starred: Boolean(row.starred), tags: safeJson(row.tags_json, []) };
  }

  function sanitizeUser(row) {
    if (!row) return null;
    return { id: row.id, name: row.name, email: row.email, initials: row.initials, color: row.color, created_at: row.created_at };
  }

  function hydrateToken(row) {
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      client_type: row.client_type,
      token_prefix: row.token_prefix,
      user_id: row.user_id,
      scopes: safeJson(row.scopes_json, ['read', 'write']),
      list_ids: safeJson(row.list_ids_json, []),
      active: Boolean(row.active),
      call_count: row.call_count,
      last_used_at: row.last_used_at,
      created_at: row.created_at,
    };
  }

  // ---------- Auth & Sessions ----------
  async function issueSession(userId) {
    const plain = `addit_sess_${randomHex(24)}`;
    const now = nowIso();
    const expiresAt = new Date(Date.now() + 30 * 86400_000).toISOString();
    await db
      .prepare('INSERT INTO user_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)')
      .bind(await sha256Hex(plain), userId, expiresAt, now)
      .run();
    return { token: plain, expires_at: expiresAt };
  }

  async function getSessionUser(plainToken) {
    if (!plainToken) return null;
    const clean = String(plainToken).replace(/^Bearer\s+/i, '').trim();
    if (!clean.startsWith('addit_sess_')) return null;
    const h = await sha256Hex(clean);
    const row = await db
      .prepare('SELECT u.*, s.expires_at FROM user_sessions s JOIN users u ON u.id = s.user_id WHERE s.token_hash = ?')
      .bind(h)
      .first();
    if (!row) return null;
    if (new Date(row.expires_at).getTime() < Date.now()) {
      await db.prepare('DELETE FROM user_sessions WHERE token_hash = ?').bind(h).run();
      return null;
    }
    return sanitizeUser(row);
  }

  async function register({ email, password, name }) {
    await ensureSeeded();
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) throw new Error('כתובת המייל אינה תקינה');
    if (!password || String(password).length < 6) throw new Error('הסיסמה חייבת להכיל לפחות 6 תווים');

    const existing = await db.prepare('SELECT * FROM users WHERE email = ?').bind(cleanEmail).first();
    if (existing && existing.password_hash) throw new Error('כבר קיים חשבון עם כתובת המייל הזו — נסה להתחבר');

    const displayName = String(name || '').trim() || cleanEmail.split('@')[0];
    const initials = displayName.slice(0, 2);
    const pwHash = await hashPassword(password);
    const ts = nowIso();

    let userId;
    if (existing) {
      userId = existing.id;
      await db.prepare('UPDATE users SET name = ?, initials = ?, password_hash = ? WHERE id = ?').bind(displayName, initials, pwHash, userId).run();
    } else {
      userId = createId('usr');
      const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
      await db
        .prepare('INSERT INTO users (id, name, email, initials, color, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)')
        .bind(userId, displayName, cleanEmail, initials, color, pwHash, ts)
        .run();
    }

    const memCount = await db.prepare('SELECT COUNT(*) as c FROM list_members WHERE user_id = ?').bind(userId).first();
    if (!memCount || memCount.c === 0) {
      const weekly = await createList({ name: 'קניות לשבוע', type: 'shopping', color: '#0E2A47', ownerUserId: userId });
      const starterItems = [
        { name: 'חלב תנובה 3%', amount: 2, unit: 'ליטר', category_id: 'dairy', price: 7.1 },
        { name: 'ביצים L (תבנית 12)', amount: 1, unit: 'תבנית', category_id: 'dairy', price: 14.8 },
        { name: 'עגבניות שרי', amount: 1, unit: 'אריזה', category_id: 'produce', price: 11.9 },
        { name: 'מלפפונים', amount: 1, unit: 'ק״ג', category_id: 'produce', price: 5.9 },
        { name: 'לחם אחיד פרוס', amount: 1, unit: 'יח׳', category_id: 'bakery', price: 8.5 },
      ];
      for (const it of starterItems) {
        await addItem(weekly.id, it, { name: displayName, type: 'user' });
      }
      const tasks = await createList({ name: 'משימות לבית', type: 'tasks', color: '#1E7A56', ownerUserId: userId });
      await addItem(tasks.id, { name: 'לחבר את AddIt ל-Muse או Claude', starred: true, due_date: ts.slice(0, 10) }, { name: displayName, type: 'user' });
      await addItem(tasks.id, { name: 'לשתף את רשימת הקניות עם בני הבית' }, { name: displayName, type: 'user' });
    }

    const user = sanitizeUser(await db.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first());
    const session = await issueSession(userId);
    return { user, session_token: session.token, expires_at: session.expires_at };
  }

  async function login({ email, password }) {
    await ensureSeeded();
    const cleanEmail = String(email || '').trim().toLowerCase();
    const row = await db.prepare('SELECT * FROM users WHERE email = ?').bind(cleanEmail).first();
    if (!row || !row.password_hash || !(await verifyPassword(password, row.password_hash))) {
      throw new Error('מייל או סיסמה שגויים');
    }
    const user = sanitizeUser(row);
    const session = await issueSession(user.id);
    return { user, session_token: session.token, expires_at: session.expires_at };
  }

  async function loginWithGoogle({ email, name }) {
    await ensureSeeded();
    const cleanEmail = String(email || '').trim().toLowerCase();
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(cleanEmail)) {
      throw new Error('כתובת המייל מחשבון Google אינה תקינה');
    }
    const displayName = String(name || '').trim() || cleanEmail.split('@')[0];
    const initials = displayName.slice(0, 2);
    const ts = nowIso();

    let existing = await db.prepare('SELECT * FROM users WHERE email = ?').bind(cleanEmail).first();
    let userId;
    let isNew = false;

    if (existing) {
      userId = existing.id;
      if (!existing.name || existing.name === cleanEmail.split('@')[0]) {
        await db.prepare('UPDATE users SET name = ?, initials = ? WHERE id = ?').bind(displayName, initials, userId).run();
      }
    } else {
      isNew = true;
      userId = createId('usr');
      const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
      await db
        .prepare('INSERT INTO users (id, name, email, initials, color, password_hash, created_at) VALUES (?, ?, ?, ?, ?, NULL, ?)')
        .bind(userId, displayName, cleanEmail, initials, color, ts)
        .run();
    }

    const memCount = await db.prepare('SELECT COUNT(*) as c FROM list_members WHERE user_id = ?').bind(userId).first();
    if (!memCount || memCount.c === 0) {
      const weekly = await createList({ name: 'קניות לשבוע', type: 'shopping', color: '#0E2A47', ownerUserId: userId });
      const starterItems = [
        { name: 'חלב תנובה 3%', amount: 2, unit: 'ליטר', category_id: 'dairy', price: 7.1 },
        { name: 'ביצים L (תבנית 12)', amount: 1, unit: 'תבנית', category_id: 'dairy', price: 14.8 },
        { name: 'עגבניות שרי', amount: 1, unit: 'אריזה', category_id: 'produce', price: 11.9 },
        { name: 'מלפפונים', amount: 1, unit: 'ק״ג', category_id: 'produce', price: 5.9 },
        { name: 'לחם אחיד פרוס', amount: 1, unit: 'יח׳', category_id: 'bakery', price: 8.5 },
      ];
      for (const it of starterItems) {
        await addItem(weekly.id, it, { name: displayName, type: 'user' });
      }
      const tasks = await createList({ name: 'משימות לבית', type: 'tasks', color: '#1E7A56', ownerUserId: userId });
      await addItem(tasks.id, { name: 'לחבר את AddIt ל-Muse או Claude', starred: true, due_date: ts.slice(0, 10) }, { name: displayName, type: 'user' });
      await addItem(tasks.id, { name: 'לשתף את רשימת הקניות עם בני הבית' }, { name: displayName, type: 'user' });
    }

    const user = sanitizeUser(await db.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first());
    const session = await issueSession(userId);
    return { user, session_token: session.token, expires_at: session.expires_at, is_new: isNew };
  }

  async function logout(plainToken) {
    if (!plainToken) return;
    const clean = String(plainToken).replace(/^Bearer\s+/i, '').trim();
    await db.prepare('DELETE FROM user_sessions WHERE token_hash = ?').bind(await sha256Hex(clean)).run();
  }

  async function updateProfile(userId, { name, current_password, new_password, color }) {
    const row = await db.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first();
    if (!row) throw new Error('משתמש לא נמצא');

    const nextName = name !== undefined ? String(name).trim() || row.name : row.name;
    const nextInitials = nextName.slice(0, 2);
    const nextColor = color || row.color;
    let nextHash = row.password_hash;

    if (new_password) {
      if (String(new_password).length < 6) throw new Error('הסיסמה החדשה חייבת להכיל לפחות 6 תווים');
      if (row.password_hash && !(await verifyPassword(current_password || '', row.password_hash))) {
        throw new Error('הסיסמה הנוכחית שגויה');
      }
      nextHash = await hashPassword(new_password);
    }

    await db
      .prepare('UPDATE users SET name = ?, initials = ?, color = ?, password_hash = ? WHERE id = ?')
      .bind(nextName, nextInitials, nextColor, nextHash, userId)
      .run();

    return sanitizeUser(await db.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first());
  }

  async function getUsers(userId = null) {
    await ensureSeeded();
    if (userId) {
      const { results } = await db
        .prepare(`
          SELECT DISTINCT u.id, u.name, u.email, u.initials, u.color, u.created_at
          FROM users u
          WHERE u.id = ?
             OR u.id IN (
               SELECT lm2.user_id FROM list_members lm1
               JOIN list_members lm2 ON lm1.list_id = lm2.list_id
               WHERE lm1.user_id = ?
             )
          ORDER BY u.created_at ASC
        `)
        .bind(userId, userId)
        .all();
      return results.map(sanitizeUser);
    }
    const { results } = await db.prepare('SELECT id, name, email, initials, color, created_at FROM users ORDER BY created_at ASC LIMIT 20').all();
    return results.map(sanitizeUser);
  }

  async function getSetting(key, fallback = '') {
    const row = await db.prepare('SELECT value FROM settings WHERE key = ?').bind(key).first();
    return row ? row.value : fallback;
  }

  async function setSetting(key, value) {
    await db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value').bind(key, String(value)).run();
  }

  // ---------- Lists, Categories, Items ----------
  async function getCategories() {
    await ensureSeeded();
    const { results } = await db.prepare('SELECT * FROM categories ORDER BY sort_order ASC, name_he ASC').all();
    return results;
  }

  async function createCategory({ name_he, name_en, color = '#2B6CB0', icon = 'box' }) {
    const id = createId('cat');
    const maxRow = await db.prepare('SELECT COALESCE(MAX(sort_order), 12) as m FROM categories').first();
    await db
      .prepare('INSERT INTO categories (id, name_he, name_en, color, icon, sort_order, is_custom) VALUES (?, ?, ?, ?, ?, ?, 1)')
      .bind(id, name_he.trim(), (name_en || name_he).trim(), color, icon, (maxRow?.m || 12) + 1)
      .run();
    return db.prepare('SELECT * FROM categories WHERE id = ?').bind(id).first();
  }

  async function reorderCategories(orderedIds) {
    if (!orderedIds.length) return getCategories();
    await db.batch(orderedIds.map((id, idx) => db.prepare('UPDATE categories SET sort_order = ? WHERE id = ?').bind(idx + 1, id)));
    return getCategories();
  }

  async function updateCategory(id, patch = {}) {
    const existing = await db.prepare('SELECT * FROM categories WHERE id = ?').bind(id).first();
    if (!existing) return null;
    const name_he = patch.name_he !== undefined ? String(patch.name_he).trim() || existing.name_he : existing.name_he;
    const name_en = patch.name_en !== undefined ? String(patch.name_en).trim() || existing.name_en : existing.name_en;
    const color = patch.color !== undefined ? String(patch.color) : existing.color;
    await db.prepare('UPDATE categories SET name_he = ?, name_en = ?, color = ? WHERE id = ?').bind(name_he, name_en, color, id).run();
    return db.prepare('SELECT * FROM categories WHERE id = ?').bind(id).first();
  }

  async function deleteCategory(id) {
    const res = await db.prepare('DELETE FROM categories WHERE id = ? AND is_custom = 1').bind(id).run();
    return (res.meta?.changes || 0) > 0;
  }

  async function getItemListId(itemId) {
    const row = await db.prepare('SELECT list_id FROM items WHERE id = ?').bind(itemId).first();
    return row?.list_id || null;
  }

  async function getActivityListId(activityId) {
    const row = await db.prepare('SELECT list_id FROM activity_log WHERE id = ?').bind(activityId).first();
    return row?.list_id || null;
  }

  async function isListMember(listId, userId) {
    if (!userId) return true;
    const row = await db.prepare('SELECT 1 as ok FROM list_members WHERE list_id = ? AND user_id = ?').bind(listId, userId).first();
    return Boolean(row);
  }

  async function getLists(userId = 'usr_demo') {
    await ensureSeeded();
    const uid = userId || 'usr_demo';
    const { results: lists } = await db
      .prepare(`
        SELECT l.* FROM lists l
        JOIN list_members lm ON lm.list_id = l.id
        WHERE lm.user_id = ?
        ORDER BY l.sort_order ASC, l.created_at ASC
      `)
      .bind(uid)
      .all();

    const out = [];
    for (const lst of lists) {
      const counts = await db
        .prepare(`
          SELECT
            COUNT(*) as total_count,
            SUM(CASE WHEN checked = 0 THEN 1 ELSE 0 END) as active_count,
            SUM(CASE WHEN checked = 1 THEN 1 ELSE 0 END) as checked_count,
            COALESCE(SUM(CASE WHEN checked = 0 THEN amount * price ELSE 0 END), 0) as active_total,
            COALESCE(SUM(CASE WHEN checked = 1 THEN amount * price ELSE 0 END), 0) as checked_total
          FROM items WHERE list_id = ?
        `)
        .bind(lst.id)
        .first();
      const { results: members } = await db
        .prepare(`
          SELECT u.id, u.name, u.email, u.initials, u.color, lm.role, lm.joined_at
          FROM list_members lm JOIN users u ON u.id = lm.user_id
          WHERE lm.list_id = ?
          ORDER BY CASE lm.role WHEN 'owner' THEN 0 ELSE 1 END, u.name ASC
        `)
        .bind(lst.id)
        .all();

      out.push({
        ...lst,
        total_count: counts?.total_count || 0,
        active_count: counts?.active_count || 0,
        checked_count: counts?.checked_count || 0,
        active_total: Number((counts?.active_total || 0).toFixed(2)),
        checked_total: Number((counts?.checked_total || 0).toFixed(2)),
        members,
      });
    }
    return out;
  }

  async function getListById(id) {
    const lst = await db.prepare('SELECT * FROM lists WHERE id = ?').bind(id).first();
    if (!lst) return null;
    const { results: itemRows } = await db
      .prepare('SELECT * FROM items WHERE list_id = ? ORDER BY checked ASC, sort_order ASC, created_at DESC')
      .bind(id)
      .all();
    const items = itemRows.map(hydrateItem);
    const { results: members } = await db
      .prepare('SELECT u.id, u.name, u.email, u.initials, u.color, lm.role, lm.joined_at FROM list_members lm JOIN users u ON u.id = lm.user_id WHERE lm.list_id = ?')
      .bind(id)
      .all();

    const active = items.filter((i) => !i.checked);
    const checked = items.filter((i) => i.checked);
    return {
      ...lst,
      items,
      members,
      total_count: items.length,
      active_count: active.length,
      checked_count: checked.length,
      active_total: Number(active.reduce((s, i) => s + i.amount * i.price, 0).toFixed(2)),
      checked_total: Number(checked.reduce((s, i) => s + i.amount * i.price, 0).toFixed(2)),
    };
  }

  async function findListByNameOrId(idOrName, userId = 'usr_demo') {
    await ensureSeeded();
    const uid = userId || 'usr_demo';
    if (!idOrName) {
      return db
        .prepare('SELECT l.* FROM lists l JOIN list_members lm ON lm.list_id = l.id WHERE lm.user_id = ? ORDER BY l.sort_order ASC LIMIT 1')
        .bind(uid)
        .first();
    }
    const byId = await db
      .prepare('SELECT l.* FROM lists l JOIN list_members lm ON lm.list_id = l.id WHERE l.id = ? AND lm.user_id = ?')
      .bind(idOrName, uid)
      .first();
    if (byId) return byId;
    const lower = String(idOrName).trim().toLowerCase();
    const { results: all } = await db
      .prepare('SELECT l.* FROM lists l JOIN list_members lm ON lm.list_id = l.id WHERE lm.user_id = ? ORDER BY l.sort_order ASC')
      .bind(uid)
      .all();
    return all.find((l) => l.name.toLowerCase() === lower) || all.find((l) => l.name.toLowerCase().includes(lower)) || null;
  }

  async function createList({ name, type = 'shopping', color = '#0E2A47', ownerUserId = 'usr_demo' }) {
    const id = createId('lst');
    const ts = nowIso();
    const maxRow = await db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM lists').first();
    const shareCode = createShareCode();
    await db.batch([
      db
        .prepare('INSERT INTO lists (id, name, type, color, share_code, view_mode, header_style, sort_order, created_at, updated_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
        .bind(id, name.trim(), type === 'tasks' ? 'tasks' : 'shopping', color, shareCode, 'rows', 'classic', (maxRow?.m || 0) + 1, ts, ts),
      db
        .prepare("INSERT OR IGNORE INTO list_members (list_id, user_id, role, joined_at) VALUES (?, ?, 'owner', ?)")
        .bind(id, ownerUserId || 'usr_demo', ts),
    ]);
    return getListById(id);
  }

  async function updateList(id, patch) {
    const cur = await db.prepare('SELECT * FROM lists WHERE id = ?').bind(id).first();
    if (!cur) return null;
    const name = patch.name !== undefined ? String(patch.name).trim() || cur.name : cur.name;
    const type = patch.type !== undefined ? (patch.type === 'tasks' ? 'tasks' : 'shopping') : cur.type;
    const color = patch.color !== undefined ? patch.color : cur.color;
    const viewMode = ['rows', 'tiles', 'receipt'].includes(patch.view_mode) ? patch.view_mode : cur.view_mode;
    const headerStyle = ['classic', 'band', 'bold', 'cards'].includes(patch.header_style) ? patch.header_style : cur.header_style;
    await db
      .prepare('UPDATE lists SET name = ?, type = ?, color = ?, view_mode = ?, header_style = ?, updated_at = ? WHERE id = ?')
      .bind(name, type, color, viewMode, headerStyle, nowIso(), id)
      .run();
    return getListById(id);
  }

  async function deleteList(id) {
    const res = await db.prepare('DELETE FROM lists WHERE id = ?').bind(id).run();
    return (res.meta?.changes || 0) > 0;
  }

  async function joinListByShareCode(shareCode, { name, email, userId = null }) {
    const lst = await db.prepare('SELECT * FROM lists WHERE UPPER(share_code) = UPPER(?)').bind(String(shareCode || '').trim()).first();
    if (!lst) return null;
    const ts = nowIso();
    let user = userId ? await db.prepare('SELECT * FROM users WHERE id = ?').bind(userId).first() : null;
    const cleanName = user?.name || String(name || 'אורח').trim();
    const cleanEmail = user?.email || String(email || `${createId('guest')}@addit.local`).trim().toLowerCase();
    if (!user) user = await db.prepare('SELECT * FROM users WHERE email = ?').bind(cleanEmail).first();
    if (!user) {
      const uid = createId('usr');
      const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
      await db
        .prepare('INSERT INTO users (id, name, email, initials, color, created_at) VALUES (?, ?, ?, ?, ?, ?)')
        .bind(uid, cleanName, cleanEmail, cleanName.slice(0, 2), color, ts)
        .run();
      user = await db.prepare('SELECT * FROM users WHERE id = ?').bind(uid).first();
    }
    await db
      .prepare("INSERT OR IGNORE INTO list_members (list_id, user_id, role, joined_at) VALUES (?, ?, 'editor', ?)")
      .bind(lst.id, user.id, ts)
      .run();
    await logActivity(lst.id, cleanName, 'user', 'join', null, lst.name, { email: cleanEmail }, null);
    return { list: await getListById(lst.id), user: sanitizeUser(user) };
  }

  async function removeListMember(listId, userId) {
    const row = await db.prepare('SELECT role FROM list_members WHERE list_id = ? AND user_id = ?').bind(listId, userId).first();
    if (!row || row.role === 'owner') return false;
    await db.prepare('DELETE FROM list_members WHERE list_id = ? AND user_id = ?').bind(listId, userId).run();
    return true;
  }

  async function logActivity(listId, actorName, actorType, action, itemId, itemName, details = {}, snapshot = null) {
    const id = createId('act');
    await db
      .prepare(`INSERT INTO activity_log (id, list_id, actor_name, actor_type, action, item_id, item_name, details_json, snapshot_json, reverted, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?)`)
      .bind(id, listId, actorName, actorType, action, itemId, itemName, JSON.stringify(details || {}), snapshot ? JSON.stringify(snapshot) : null, nowIso())
      .run();
    return id;
  }

  async function addItem(listId, input, actor = { name: 'אורח', type: 'user', agentName: null }) {
    const lst = await db.prepare('SELECT * FROM lists WHERE id = ?').bind(listId).first();
    if (!lst) throw new Error('הרשימה לא נמצאה');

    let parsed = typeof input === 'string' ? parseItemString(input) : null;
    const rawName = typeof input === 'string' ? (parsed?.name || input) : String(input.name || '').trim();
    if (!rawName) throw new Error('נדרש שם פריט');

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

    const existing = await db
      .prepare('SELECT * FROM items WHERE list_id = ? AND LOWER(TRIM(name)) = LOWER(TRIM(?)) LIMIT 1')
      .bind(listId, name)
      .first();

    if (existing && !input?.force_new) {
      const beforeSnap = hydrateItem(existing);
      if (existing.checked) {
        await db
          .prepare("UPDATE items SET checked = 0, checked_at = NULL, amount = ?, unit = ?, notes = CASE WHEN ? != '' THEN ? ELSE notes END, added_by = ?, added_by_agent = ?, updated_at = ? WHERE id = ?")
          .bind(amount, unit, notes, notes, actor.name, actor.agentName || null, ts, existing.id)
          .run();
        await db.prepare('UPDATE lists SET updated_at = ? WHERE id = ?').bind(ts, listId).run();
        const updated = hydrateItem(await db.prepare('SELECT * FROM items WHERE id = ?').bind(existing.id).first());
        await logActivity(listId, actor.name, actor.type, 'restore', updated.id, updated.name, { amount, unit }, beforeSnap);
        return { item: updated, merged: true, restored: true };
      } else {
        const newAmount = Number((existing.amount + amount).toFixed(2));
        await db
          .prepare("UPDATE items SET amount = ?, notes = CASE WHEN ? != '' THEN ? ELSE notes END, added_by_agent = COALESCE(?, added_by_agent), updated_at = ? WHERE id = ?")
          .bind(newAmount, notes, notes, actor.agentName || null, ts, existing.id)
          .run();
        await db.prepare('UPDATE lists SET updated_at = ? WHERE id = ?').bind(ts, listId).run();
        const updated = hydrateItem(await db.prepare('SELECT * FROM items WHERE id = ?').bind(existing.id).first());
        await logActivity(listId, actor.name, actor.type, 'update', updated.id, updated.name, { amount: newAmount }, beforeSnap);
        return { item: updated, merged: true, restored: false };
      }
    }

    const id = createId('itm');
    const maxRow = await db.prepare('SELECT COALESCE(MAX(sort_order), 0) as m FROM items WHERE list_id = ?').bind(listId).first();
    await db
      .prepare(`INSERT INTO items (id, list_id, name, amount, unit, category_id, price, checked, checked_at, starred, notes, tags_json, assignee, due_date, image_url, barcode, added_by, added_by_agent, sort_order, created_at, updated_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, 0, NULL, ?, ?, ?, ?, ?, '', ?, ?, ?, ?, ?, ?)`)
      .bind(id, listId, name, amount, unit, categoryId, price, starred, notes, JSON.stringify(tags), assignee, dueDate, barcode, actor.name, actor.agentName || null, (maxRow?.m || 0) + 1, ts, ts)
      .run();
    await db.prepare('UPDATE lists SET updated_at = ? WHERE id = ?').bind(ts, listId).run();
    const created = hydrateItem(await db.prepare('SELECT * FROM items WHERE id = ?').bind(id).first());
    await logActivity(listId, actor.name, actor.type, 'add', created.id, created.name, { amount, unit }, created);
    return { item: created, merged: false, restored: false };
  }

  async function updateItem(id, patch, actor = { name: 'אורח', type: 'user' }) {
    const existing = await db.prepare('SELECT * FROM items WHERE id = ?').bind(id).first();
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

    await db
      .prepare(`UPDATE items SET list_id = ?, name = ?, amount = ?, unit = ?, category_id = ?, price = ?, checked = ?, checked_at = ?, starred = ?, notes = ?, tags_json = ?, assignee = ?, due_date = ?, image_url = ?, barcode = ?, updated_at = ? WHERE id = ?`)
      .bind(listId, name, amount, unit, categoryId, price, checked, checkedAt, starred, notes, tagsJson, assignee, dueDate, imageUrl, barcode, ts, id)
      .run();
    await db.prepare('UPDATE lists SET updated_at = ? WHERE id = ?').bind(ts, listId).run();
    const updated = hydrateItem(await db.prepare('SELECT * FROM items WHERE id = ?').bind(id).first());
    const action = patch.checked !== undefined && checked !== existing.checked ? (checked ? 'check' : 'uncheck') : 'update';
    await logActivity(listId, actor.name, actor.type, action, updated.id, updated.name, patch, beforeSnap);
    return updated;
  }

  async function deleteItem(id, actor = { name: 'אורח', type: 'user' }) {
    const existing = await db.prepare('SELECT * FROM items WHERE id = ?').bind(id).first();
    if (!existing) return null;
    const snap = hydrateItem(existing);
    await db.prepare('DELETE FROM items WHERE id = ?').bind(id).run();
    await db.prepare('UPDATE lists SET updated_at = ? WHERE id = ?').bind(nowIso(), existing.list_id).run();
    await logActivity(existing.list_id, actor.name, actor.type, 'delete', existing.id, existing.name, {}, snap);
    return snap;
  }

  async function reorderItems(listId, orderedItemIds) {
    if (!orderedItemIds.length) return true;
    await db.batch([
      ...orderedItemIds.map((itemId, idx) => db.prepare('UPDATE items SET sort_order = ? WHERE id = ? AND list_id = ?').bind(idx + 1, itemId, listId)),
      db.prepare('UPDATE lists SET updated_at = ? WHERE id = ?').bind(nowIso(), listId),
    ]);
    return true;
  }

  async function clearCart(listId, actor = { name: 'אורח', type: 'user' }) {
    const { results } = await db.prepare('SELECT * FROM items WHERE list_id = ? AND checked = 1').bind(listId).all();
    const checkedItems = results.map(hydrateItem);
    if (!checkedItems.length) return { removed_count: 0, items: [] };
    await db.prepare('DELETE FROM items WHERE list_id = ? AND checked = 1').bind(listId).run();
    await db.prepare('UPDATE lists SET updated_at = ? WHERE id = ?').bind(nowIso(), listId).run();
    await logActivity(listId, actor.name, actor.type, 'clear_cart', null, `רוקנו ${checkedItems.length} פריטים מהסל`, { count: checkedItems.length }, checkedItems);
    return { removed_count: checkedItems.length, items: checkedItems };
  }

  async function returnCartToList(listId, actor = { name: 'אורח', type: 'user' }) {
    const { results } = await db.prepare('SELECT id FROM items WHERE list_id = ? AND checked = 1').bind(listId).all();
    if (!results.length) return { restored_count: 0 };
    const ts = nowIso();
    await db.prepare('UPDATE items SET checked = 0, checked_at = NULL, updated_at = ? WHERE list_id = ? AND checked = 1').bind(ts, listId).run();
    await db.prepare('UPDATE lists SET updated_at = ? WHERE id = ?').bind(ts, listId).run();
    await logActivity(listId, actor.name, actor.type, 'return_cart', null, `הוחזרו ${results.length} פריטים לרשימה`, { count: results.length }, results.map((r) => r.id));
    return { restored_count: results.length };
  }

  async function bulkAction(listId, itemIds, action, payload = {}, actor = { name: 'אורח', type: 'user' }) {
    const ts = nowIso();
    let affected = 0;
    for (const id of itemIds) {
      if (action === 'check') {
        const r = await db.prepare('UPDATE items SET checked = 1, checked_at = ?, updated_at = ? WHERE id = ? AND list_id = ?').bind(ts, ts, id, listId).run();
        affected += r.meta?.changes || 0;
      } else if (action === 'uncheck') {
        const r = await db.prepare('UPDATE items SET checked = 0, checked_at = NULL, updated_at = ? WHERE id = ? AND list_id = ?').bind(ts, id, listId).run();
        affected += r.meta?.changes || 0;
      } else if (action === 'delete') {
        if (await deleteItem(id, actor)) affected += 1;
      } else if (action === 'move_list' && payload.target_list_id) {
        const r = await db.prepare('UPDATE items SET list_id = ?, updated_at = ? WHERE id = ? AND list_id = ?').bind(payload.target_list_id, ts, id, listId).run();
        affected += r.meta?.changes || 0;
      }
    }
    await db.prepare('UPDATE lists SET updated_at = ? WHERE id = ?').bind(ts, listId).run();
    return { affected };
  }

  async function getActivity(listId, limit = 50) {
    const { results } = await db
      .prepare('SELECT * FROM activity_log WHERE list_id = ? ORDER BY created_at DESC LIMIT ?')
      .bind(listId, limit)
      .all();
    return results.map((r) => ({ ...r, details: safeJson(r.details_json, {}), reverted: Boolean(r.reverted), can_revert: Boolean(r.snapshot_json) && !r.reverted }));
  }

  async function revertActivity(activityId, actor = { name: 'אורח', type: 'user' }) {
    const act = await db.prepare('SELECT * FROM activity_log WHERE id = ?').bind(activityId).first();
    if (!act || act.reverted || !act.snapshot_json) return null;
    const snap = safeJson(act.snapshot_json, null);
    if (!snap) return null;
    const ts = nowIso();

    if (act.action === 'add' && snap.id) {
      await db.prepare('DELETE FROM items WHERE id = ?').bind(snap.id).run();
    } else if (act.action === 'delete' && snap.id) {
      await db
        .prepare(`INSERT OR REPLACE INTO items (id, list_id, name, amount, unit, category_id, price, checked, checked_at, starred, notes, tags_json, assignee, due_date, image_url, barcode, added_by, added_by_agent, sort_order, created_at, updated_at)
          VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`)
        .bind(snap.id, snap.list_id, snap.name, snap.amount, snap.unit, snap.category_id, snap.price, snap.checked ? 1 : 0, snap.checked_at || null, snap.starred ? 1 : 0, snap.notes || '', JSON.stringify(snap.tags || []), snap.assignee || '', snap.due_date || null, snap.image_url || '', snap.barcode || null, snap.added_by || 'אורח', snap.added_by_agent || null, snap.sort_order || 1, snap.created_at || ts, ts)
        .run();
    } else if (['update', 'check', 'uncheck', 'restore'].includes(act.action) && snap.id) {
      await db
        .prepare('UPDATE items SET name = ?, amount = ?, unit = ?, category_id = ?, price = ?, checked = ?, checked_at = ?, starred = ?, notes = ?, tags_json = ?, assignee = ?, due_date = ?, updated_at = ? WHERE id = ?')
        .bind(snap.name, snap.amount, snap.unit, snap.category_id, snap.price, snap.checked ? 1 : 0, snap.checked_at || null, snap.starred ? 1 : 0, snap.notes || '', JSON.stringify(snap.tags || []), snap.assignee || '', snap.due_date || null, ts, snap.id)
        .run();
    }
    await db.prepare('UPDATE activity_log SET reverted = 1 WHERE id = ?').bind(activityId).run();
    await db.prepare('UPDATE lists SET updated_at = ? WHERE id = ?').bind(ts, act.list_id).run();
    await logActivity(act.list_id, actor.name, actor.type, 'revert', act.item_id, `בוטל: ${act.item_name}`, { reverted_id: activityId }, null);
    return { reverted: true, list_id: act.list_id };
  }

  async function getRecentFrequentItems(userId = 'usr_demo', limit = 10) {
    const { results } = await db
      .prepare(`
        SELECT i.name, i.unit, i.category_id, i.price, COUNT(*) as freq, MAX(i.updated_at) as last_seen
        FROM items i JOIN list_members lm ON lm.list_id = i.list_id
        WHERE lm.user_id = ?
        GROUP BY LOWER(i.name)
        ORDER BY freq DESC, last_seen DESC LIMIT ?
      `)
      .bind(userId || 'usr_demo', limit)
      .all();
    return results;
  }

  async function searchAllItems(query, userId = 'usr_demo') {
    const q = `%${String(query || '').trim()}%`;
    const { results } = await db
      .prepare(`
        SELECT i.*, l.name as list_name, l.type as list_type
        FROM items i JOIN lists l ON l.id = i.list_id JOIN list_members lm ON lm.list_id = l.id
        WHERE lm.user_id = ? AND (i.name LIKE ? OR i.notes LIKE ? OR i.tags_json LIKE ?)
        ORDER BY i.checked ASC, i.updated_at DESC LIMIT 40
      `)
      .bind(userId || 'usr_demo', q, q, q)
      .all();
    return results.map((r) => ({ ...hydrateItem(r), list_name: r.list_name, list_type: r.list_type }));
  }

  async function getSyncVersion(userId = 'usr_demo') {
    const row = await db
      .prepare('SELECT MAX(l.updated_at) as v, COUNT(*) as c FROM lists l JOIN list_members lm ON lm.list_id = l.id WHERE lm.user_id = ?')
      .bind(userId || 'usr_demo')
      .first();
    return `${row?.v || '0'}:${row?.c || 0}`;
  }

  // ---------- Receipts ----------
  async function getReceipts(userId = 'usr_demo') {
    await ensureSeeded();
    const { results } = await db
      .prepare('SELECT * FROM receipts WHERE user_id = ? ORDER BY purchased_at DESC, created_at DESC')
      .bind(userId || 'usr_demo')
      .all();
    return results.map((r) => ({ ...r, items: safeJson(r.items_json, []) }));
  }

  async function createReceipt({ list_id = null, user_id = 'usr_demo', store_name, branch = '', total, purchased_at, items = [], notes = '' }) {
    const id = createId('rec');
    const ts = nowIso();
    const computedTotal = total !== undefined && Number(total) > 0
      ? Number(total)
      : Number(items.reduce((s, it) => s + (Number(it.amount) || 1) * (Number(it.price) || 0), 0).toFixed(2));
    await db
      .prepare('INSERT INTO receipts (id, list_id, user_id, store_name, branch, total, purchased_at, items_json, notes, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(id, list_id, user_id || 'usr_demo', store_name.trim(), branch.trim(), computedTotal, purchased_at || ts.slice(0, 10), JSON.stringify(items), notes.trim(), ts)
      .run();
    const created = await db.prepare('SELECT * FROM receipts WHERE id = ?').bind(id).first();
    return { ...created, items: safeJson(created.items_json, []) };
  }

  async function deleteReceipt(id, userId = null) {
    const res = userId
      ? await db.prepare('DELETE FROM receipts WHERE id = ? AND user_id = ?').bind(id, userId).run()
      : await db.prepare('DELETE FROM receipts WHERE id = ?').bind(id).run();
    return (res.meta?.changes || 0) > 0;
  }

  // ---------- Agent Tokens, Pairing, Webhooks & Audit ----------
  async function createAgentToken({ name, client_type = 'mcp', scopes = ['read', 'write'], list_ids = [], user_id = 'usr_demo' }) {
    const id = createId('agt');
    const plain = `addit_sk_${randomHex(20)}`;
    const prefix = plain.slice(0, 16);
    const hash = await sha256Hex(plain);
    const ts = nowIso();
    await db
      .prepare('INSERT INTO agent_tokens (id, name, client_type, token_hash, token_prefix, scopes_json, list_ids_json, user_id, active, call_count, last_used_at, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, 1, 0, NULL, ?)')
      .bind(id, name.trim(), client_type, hash, prefix, JSON.stringify(scopes), JSON.stringify(list_ids), user_id || 'usr_demo', ts)
      .run();
    const row = await db.prepare('SELECT * FROM agent_tokens WHERE id = ?').bind(id).first();
    return { ...hydrateToken(row), token: plain };
  }

  async function listAgentTokens(userId = 'usr_demo') {
    const { results } = await db
      .prepare('SELECT * FROM agent_tokens WHERE user_id = ? ORDER BY created_at DESC')
      .bind(userId || 'usr_demo')
      .all();
    return results.map(hydrateToken);
  }

  async function verifyAgentToken(plainToken) {
    if (!plainToken) return null;
    const clean = String(plainToken).replace(/^Bearer\s+/i, '').trim();
    const row = await db.prepare('SELECT * FROM agent_tokens WHERE token_hash = ? AND active = 1').bind(await sha256Hex(clean)).first();
    if (!row) return null;
    await db.prepare('UPDATE agent_tokens SET call_count = call_count + 1, last_used_at = ? WHERE id = ?').bind(nowIso(), row.id).run();
    return hydrateToken(row);
  }

  async function deleteAgentToken(id, userId = null) {
    const res = userId
      ? await db.prepare('DELETE FROM agent_tokens WHERE id = ? AND user_id = ?').bind(id, userId).run()
      : await db.prepare('DELETE FROM agent_tokens WHERE id = ?').bind(id).run();
    return (res.meta?.changes || 0) > 0;
  }

  async function getPairingCode(code) {
    const row = await db.prepare('SELECT * FROM pairing_codes WHERE UPPER(code) = UPPER(?)').bind(String(code || '').trim()).first();
    if (!row) return null;
    if (row.status === 'pending' && new Date(row.expires_at).getTime() < Date.now()) {
      await db.prepare("UPDATE pairing_codes SET status = 'expired' WHERE code = ?").bind(row.code).run();
      return { ...row, status: 'expired', scopes: safeJson(row.scopes_json, ['read', 'write']) };
    }
    return { ...row, scopes: safeJson(row.scopes_json, ['read', 'write']) };
  }

  async function requestPairingCode({ client_name = 'External AI Agent', client_type = 'mcp', scopes = ['read', 'write'] }) {
    const code = createPairingCode();
    const ts = nowIso();
    const expiresAt = new Date(Date.now() + 180_000).toISOString();
    await db
      .prepare("INSERT INTO pairing_codes (code, client_name, client_type, scopes_json, status, expires_at, created_at) VALUES (?, ?, ?, ?, 'pending', ?, ?)")
      .bind(code, client_name, client_type, JSON.stringify(scopes), expiresAt, ts)
      .run();
    return { code, client_name, client_type, scopes, status: 'pending', expires_at: expiresAt };
  }

  async function listPendingPairingCodes() {
    const { results } = await db
      .prepare("SELECT * FROM pairing_codes WHERE status = 'pending' AND expires_at > ? ORDER BY created_at DESC")
      .bind(nowIso())
      .all();
    return results.map((r) => ({ ...r, scopes: safeJson(r.scopes_json, ['read', 'write']) }));
  }

  async function approvePairingCode(code, customName, userId = 'usr_demo') {
    const row = await db.prepare('SELECT * FROM pairing_codes WHERE UPPER(code) = UPPER(?)').bind(String(code || '').trim()).first();
    if (!row) return { error: 'קוד לא נמצא' };
    if (row.status !== 'pending') return { error: 'הקוד כבר טופל' };
    if (new Date(row.expires_at).getTime() < Date.now()) return { error: 'פג תוקף הקוד' };
    const scopes = safeJson(row.scopes_json, ['read', 'write']);
    const issued = await createAgentToken({ name: customName || row.client_name, client_type: row.client_type, scopes, user_id: userId });
    await db
      .prepare("UPDATE pairing_codes SET status = 'approved', issued_token_plain = ?, issued_token_id = ? WHERE code = ?")
      .bind(issued.token, issued.id, row.code)
      .run();
    return { approved: true, code: row.code, token: issued };
  }

  async function rejectPairingCode(code) {
    await db.prepare("UPDATE pairing_codes SET status = 'rejected' WHERE UPPER(code) = UPPER(?)").bind(String(code || '').trim()).run();
    return true;
  }

  async function listWebhooks(userId = 'usr_demo') {
    const { results } = await db.prepare('SELECT * FROM webhooks WHERE user_id = ? ORDER BY created_at DESC').bind(userId || 'usr_demo').all();
    return results.map((w) => ({ ...w, events: safeJson(w.events_json, []), active: Boolean(w.active) }));
  }

  async function createWebhook({ name, url, events = ['item.added', 'item.checked', 'cart.cleared'], user_id = 'usr_demo' }) {
    const id = createId('whk');
    const secret = `whsec_${randomHex(16)}`;
    await db
      .prepare('INSERT INTO webhooks (id, user_id, name, url, events_json, secret, active, created_at) VALUES (?, ?, ?, ?, ?, ?, 1, ?)')
      .bind(id, user_id || 'usr_demo', name.trim(), url.trim(), JSON.stringify(events), secret, nowIso())
      .run();
    const w = await db.prepare('SELECT * FROM webhooks WHERE id = ?').bind(id).first();
    return { ...w, events: safeJson(w.events_json, []), active: Boolean(w.active) };
  }

  async function deleteWebhook(id, userId = null) {
    const res = userId
      ? await db.prepare('DELETE FROM webhooks WHERE id = ? AND user_id = ?').bind(id, userId).run()
      : await db.prepare('DELETE FROM webhooks WHERE id = ?').bind(id).run();
    return (res.meta?.changes || 0) > 0;
  }

  async function updateWebhookStatus(id, statusCode) {
    await db.prepare('UPDATE webhooks SET last_triggered_at = ?, last_status = ? WHERE id = ?').bind(nowIso(), statusCode, id).run();
  }

  async function logAgentCall({ token_id = null, user_id = null, agent_name, transport = 'mcp-http', tool_name, args = {}, result_summary = '', ok = true, duration_ms = 0 }) {
    await db
      .prepare('INSERT INTO agent_audit_log (id, token_id, user_id, agent_name, transport, tool_name, args_json, result_summary, ok, duration_ms, created_at) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)')
      .bind(createId('aud'), token_id, user_id, agent_name, transport, tool_name, JSON.stringify(args || {}), String(result_summary).slice(0, 500), ok ? 1 : 0, Math.round(duration_ms), nowIso())
      .run();
  }

  async function getAgentAuditLog(limit = 40, userId = 'usr_demo') {
    const { results } = await db
      .prepare('SELECT * FROM agent_audit_log WHERE user_id = ? ORDER BY created_at DESC LIMIT ?')
      .bind(userId || 'usr_demo', limit)
      .all();
    return results.map((r) => ({ ...r, args: safeJson(r.args_json, {}), ok: Boolean(r.ok) }));
  }

  return {
    db,
    ensureSeeded,
    issueSession,
    getSessionUser,
    register,
    login,
    loginWithGoogle,
    logout,
    updateProfile,
    getUsers,
    getSetting,
    setSetting,
    getCategories,
    createCategory,
    updateCategory,
    reorderCategories,
    deleteCategory,
    getItemListId,
    getActivityListId,
    isListMember,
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
    getSyncVersion,
    getReceipts,
    createReceipt,
    deleteReceipt,
    createAgentToken,
    listAgentTokens,
    verifyAgentToken,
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
