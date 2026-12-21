// Secure Email + Password Authentication & Session Management (Node 22 built-in crypto.scrypt)
import crypto from 'node:crypto';
import { createId, hashToken } from './db.mjs';

const AVATAR_COLORS = ['#0E2A47', '#1E7A56', '#A87926', '#2B6CB0', '#B33A2E', '#6B46C1'];

export function initAuthTables(db) {
  // Add password_hash column to users if not already present (safe migration for existing DBs)
  const cols = db.prepare('PRAGMA table_info(users)').all().map((c) => c.name);
  if (!cols.includes('password_hash')) {
    db.exec('ALTER TABLE users ADD COLUMN password_hash TEXT');
  }

  db.exec(`
    CREATE TABLE IF NOT EXISTS user_sessions (
      token_hash TEXT PRIMARY KEY,
      user_id TEXT NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      expires_at TEXT NOT NULL,
      created_at TEXT NOT NULL
    );
    CREATE INDEX IF NOT EXISTS idx_sessions_user ON user_sessions(user_id);
  `);

  // Also add user_id to agent_tokens and receipts if missing
  const tokCols = db.prepare('PRAGMA table_info(agent_tokens)').all().map((c) => c.name);
  if (!tokCols.includes('user_id')) {
    db.exec("ALTER TABLE agent_tokens ADD COLUMN user_id TEXT DEFAULT 'usr_owner'");
  }
  const recCols = db.prepare('PRAGMA table_info(receipts)').all().map((c) => c.name);
  if (!recCols.includes('user_id')) {
    db.exec("ALTER TABLE receipts ADD COLUMN user_id TEXT DEFAULT 'usr_owner'");
  }
}

export function hashPassword(password) {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(String(password), salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

export function verifyPassword(password, storedHash) {
  if (!storedHash || !storedHash.includes(':')) return false;
  const [salt, keyHex] = storedHash.split(':');
  const derived = crypto.scryptSync(String(password), salt, 64);
  const stored = Buffer.from(keyHex, 'hex');
  if (derived.length !== stored.length) return false;
  return crypto.timingSafeEqual(derived, stored);
}

export function normalizeEmail(email) {
  return String(email || '').trim().toLowerCase();
}

export function isValidEmail(email) {
  return /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/.test(email);
}

export function parseCookies(cookieHeader = '') {
  const out = {};
  for (const part of String(cookieHeader || '').split(';')) {
    const idx = part.indexOf('=');
    if (idx === -1) continue;
    const k = part.slice(0, idx).trim();
    const v = part.slice(idx + 1).trim();
    if (k) out[k] = decodeURIComponent(v);
  }
  return out;
}

export function createAuthService(db, repo) {
  initAuthTables(db);

  function sanitizeUser(row) {
    if (!row) return null;
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      initials: row.initials,
      color: row.color,
      created_at: row.created_at,
    };
  }

  function issueSession(userId) {
    const plain = `addit_sess_${crypto.randomBytes(24).toString('hex')}`;
    const now = new Date().toISOString();
    const expiresAt = new Date(Date.now() + 30 * 86400_000).toISOString(); // 30 days
    db.prepare('INSERT INTO user_sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)').run(
      hashToken(plain),
      userId,
      expiresAt,
      now
    );
    return { token: plain, expires_at: expiresAt };
  }

  function getSessionUser(plainToken) {
    if (!plainToken) return null;
    const clean = String(plainToken).replace(/^Bearer\s+/i, '').trim();
    if (!clean.startsWith('addit_sess_')) return null;
    const row = db
      .prepare(`
        SELECT u.*, s.expires_at
        FROM user_sessions s
        JOIN users u ON u.id = s.user_id
        WHERE s.token_hash = ?
      `)
      .get(hashToken(clean));
    if (!row) return null;
    if (new Date(row.expires_at).getTime() < Date.now()) {
      db.prepare('DELETE FROM user_sessions WHERE token_hash = ?').run(hashToken(clean));
      return null;
    }
    return sanitizeUser(row);
  }

  function extractRequestUser(req) {
    const authHeader = req.headers.authorization || '';
    const sessionHeader = req.headers['x-session-token'] || '';
    const cookies = parseCookies(req.headers.cookie || '');
    const candidates = [sessionHeader, authHeader, cookies.addit_session].filter(Boolean);
    for (const c of candidates) {
      const user = getSessionUser(c);
      if (user) return user;
    }
    return null;
  }

  function register({ email, password, name }) {
    const cleanEmail = normalizeEmail(email);
    if (!isValidEmail(cleanEmail)) {
      throw new Error('כתובת המייל אינה תקינה');
    }
    if (!password || String(password).length < 6) {
      throw new Error('הסיסמה חייבת להכיל לפחות 6 תווים');
    }

    const existing = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
    if (existing && existing.password_hash) {
      throw new Error('כבר קיים חשבון עם כתובת המייל הזו — נסה להתחבר');
    }

    const displayName = String(name || '').trim() || cleanEmail.split('@')[0];
    const initials = displayName.slice(0, 2);
    const pwHash = hashPassword(password);
    const ts = new Date().toISOString();

    let userId;
    if (existing) {
      // Upgrade invited/pre-seeded user without password
      userId = existing.id;
      db.prepare('UPDATE users SET name = ?, initials = ?, password_hash = ? WHERE id = ?').run(
        displayName,
        initials,
        pwHash,
        userId
      );
    } else {
      userId = createId('usr');
      const color = AVATAR_COLORS[Math.floor(Math.random() * AVATAR_COLORS.length)];
      db.prepare('INSERT INTO users (id, name, email, initials, color, password_hash, created_at) VALUES (?, ?, ?, ?, ?, ?, ?)').run(
        userId,
        displayName,
        cleanEmail,
        initials,
        color,
        pwHash,
        ts
      );
    }

    // Ensure new user has starter shopping & tasks lists if they don't belong to any list yet
    const membershipCount = db.prepare('SELECT COUNT(*) as c FROM list_members WHERE user_id = ?').get(userId).c;
    if (membershipCount === 0) {
      const weekly = repo.createList({ name: 'קניות לשבוע', type: 'shopping', color: '#0E2A47', ownerUserId: userId });
      repo.addItem(weekly.id, { name: 'חלב תנובה 3%', amount: 2, unit: 'ליטר', category_id: 'dairy', price: 7.1 }, { name: displayName, type: 'user' });
      repo.addItem(weekly.id, { name: 'ביצים L (תבנית 12)', amount: 1, unit: 'תבנית', category_id: 'dairy', price: 14.8 }, { name: displayName, type: 'user' });
      repo.addItem(weekly.id, { name: 'עגבניות שרי', amount: 1, unit: 'אריזה', category_id: 'produce', price: 11.9 }, { name: displayName, type: 'user' });
      repo.addItem(weekly.id, { name: 'מלפפונים', amount: 1, unit: 'ק״ג', category_id: 'produce', price: 5.9 }, { name: displayName, type: 'user' });
      repo.addItem(weekly.id, { name: 'לחם אחיד פרוס', amount: 1, unit: 'יח׳', category_id: 'bakery', price: 8.5 }, { name: displayName, type: 'user' });

      const tasks = repo.createList({ name: 'משימות לבית', type: 'tasks', color: '#1E7A56', ownerUserId: userId });
      repo.addItem(tasks.id, { name: 'להזמין קניות לשבת', starred: true, due_date: ts.slice(0, 10) }, { name: displayName, type: 'user' });
      repo.addItem(tasks.id, { name: 'לחבר את AddIt ל-Muse או Claude' }, { name: displayName, type: 'user' });
    }

    const user = sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(userId));
    const session = issueSession(userId);
    return { user, session_token: session.token, expires_at: session.expires_at };
  }

  function login({ email, password }) {
    const cleanEmail = normalizeEmail(email);
    if (!cleanEmail || !password) {
      throw new Error('נדרשים מייל וסיסמה');
    }
    const row = db.prepare('SELECT * FROM users WHERE email = ?').get(cleanEmail);
    if (!row || !row.password_hash || !verifyPassword(password, row.password_hash)) {
      throw new Error('מייל או סיסמה שגויים');
    }
    const user = sanitizeUser(row);
    const session = issueSession(user.id);
    return { user, session_token: session.token, expires_at: session.expires_at };
  }

  function logout(plainToken) {
    if (!plainToken) return;
    const clean = String(plainToken).replace(/^Bearer\s+/i, '').trim();
    db.prepare('DELETE FROM user_sessions WHERE token_hash = ?').run(hashToken(clean));
  }

  function updateProfile(userId, { name, current_password, new_password, color }) {
    const row = db.prepare('SELECT * FROM users WHERE id = ?').get(userId);
    if (!row) throw new Error('משתמש לא נמצא');
    const nextName = name !== undefined ? String(name).trim() || row.name : row.name;
    const nextColor = color || row.color;
    let nextHash = row.password_hash;

    if (new_password) {
      if (String(new_password).length < 6) throw new Error('סיסמה חדשה חייבת להכיל לפחות 6 תווים');
      if (row.password_hash && !verifyPassword(current_password || '', row.password_hash)) {
        throw new Error('הסיסמה הנוכחית שגויה');
      }
      nextHash = hashPassword(new_password);
    }

    db.prepare('UPDATE users SET name = ?, initials = ?, color = ?, password_hash = ? WHERE id = ?').run(
      nextName,
      nextName.slice(0, 2),
      nextColor,
      nextHash,
      userId
    );
    return sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(userId));
  }

  function getUserById(userId) {
    return sanitizeUser(db.prepare('SELECT * FROM users WHERE id = ?').get(userId));
  }

  return {
    register,
    login,
    logout,
    updateProfile,
    issueSession,
    getSessionUser,
    extractRequestUser,
    getUserById,
    sanitizeUser,
  };
}
