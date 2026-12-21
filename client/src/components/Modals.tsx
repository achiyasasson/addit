import React, { useEffect, useState } from 'react';
import { api } from '../api';
import type { ActivityEntry, CatalogItem, Lang, MainTab, RecipeSummary, ShoppingList } from '../types';
import { Icon } from './Icons';

/* ---------- Share & Activity History Modal ---------- */
export function ShareHistoryModal({
  open,
  list,
  lang,
  onClose,
  onRefresh,
  onNotify,
}: {
  open: boolean;
  list: ShoppingList | null;
  lang: Lang;
  onClose: () => void;
  onRefresh: () => Promise<void>;
  onNotify: (msg: string) => void;
}) {
  const [tab, setTab] = useState<'share' | 'history'>('share');
  const [activity, setActivity] = useState<ActivityEntry[]>([]);
  const [inviteName, setInviteName] = useState('');
  const [inviteEmail, setInviteEmail] = useState('');

  const isHe = lang === 'he';

  useEffect(() => {
    if (open && list && tab === 'history') {
      api.getActivity(list.id).then((r) => setActivity(r.activity)).catch(() => {});
    }
  }, [open, list, tab]);

  if (!open || !list) return null;

  const shareUrl = `${window.location.origin}/?join=${list.share_code}`;
  const whatsappUrl = `https://wa.me/?text=${encodeURIComponent(
    `הצטרפו לרשימת "${list.name}" ב-AddIt (מתעדכנת בזמן אמת): ${shareUrl}`
  )}`;

  async function handleJoinSim(e: React.FormEvent) {
    e.preventDefault();
    if (!inviteName.trim() || !list) return;
    await api.joinList(list.share_code, inviteName.trim(), inviteEmail.trim() || undefined);
    setInviteName('');
    setInviteEmail('');
    onNotify(isHe ? 'שותף חדש הצטרף לרשימה!' : 'Member added to list!');
    await onRefresh();
  }

  async function handleRevert(actId: string) {
    await api.revertActivity(actId);
    onNotify(isHe ? 'השינוי שוחזר בהצלחה' : 'Change reverted');
    await onRefresh();
    if (list) {
      const r = await api.getActivity(list.id);
      setActivity(r.activity);
    }
  }

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={isHe ? 'שיתוף והיסטוריה' : 'Share & History'}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head is-curved" style={{ flexDirection: 'column', alignItems: 'stretch', gap: 'var(--space-2)' }}>
          <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
            <span style={{ fontSize: 'var(--text-note)', color: 'var(--color-header-muted)' }}>
              {isHe ? 'שיתוף רשימה בזמן אמת' : 'Real-Time List Sharing'}
            </span>
            <button type="button" className="addit-header-btn" style={{ width: 36, height: 36 }} onClick={onClose} aria-label={isHe ? 'סגור' : 'Close'}>
              <Icon name="x" size={20} />
            </button>
          </div>
          <div>
            <h2 className="modal-title" style={{ fontSize: 'var(--text-title)' }}>
              {isHe ? `שיתוף ${list.name}` : `Share ${list.name}`}
            </h2>
            <p style={{ margin: '4px 0 0', fontSize: 'var(--text-note)', color: 'var(--color-header-muted)' }}>
              {isHe ? 'לכל מי שיש גישה יוכל להוסיף, לסמן ולערוך פריטים.' : 'Anyone with access can add, check off, and edit items.'}
            </p>
          </div>
        </div>

        <div style={{ padding: 'var(--space-3) var(--space-5) 0' }}>
          <div className="segmented" style={{ width: '100%' }}>
            <button
              type="button"
              className={`seg-btn ${tab === 'share' ? 'is-active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => setTab('share')}
            >
              <Icon name="share" size={16} />
              <span>{isHe ? 'שיתוף ושותפים' : 'Share & Members'}</span>
            </button>
            <button
              type="button"
              className={`seg-btn ${tab === 'history' ? 'is-active' : ''}`}
              style={{ flex: 1, justifyContent: 'center' }}
              onClick={() => setTab('history')}
            >
              <Icon name="clock" size={16} />
              <span>{isHe ? 'היסטוריה ושחזור' : 'History & Undo'}</span>
            </button>
          </div>
        </div>

        <div className="modal-body">
          {tab === 'share' ? (
            <>
              <div>
                <div className="field-label">{isHe ? 'קישור שיתוף בזמן אמת (קוד:' : 'Real-Time Invite Link (Code:'} <strong className="num-ltr">{list.share_code}</strong>)</div>
                <div className="code-box">
                  <span className="truncate">{shareUrl}</span>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => {
                      navigator.clipboard?.writeText(shareUrl).catch(() => {});
                      onNotify(isHe ? 'קישור השיתוף הועתק!' : 'Invite link copied!');
                    }}
                  >
                    <Icon name="copy" size={16} />
                    {isHe ? 'העתק' : 'Copy'}
                  </button>
                </div>
                <div style={{ marginTop: 'var(--space-2)' }}>
                  <a href={whatsappUrl} target="_blank" rel="noopener noreferrer" className="btn btn-secondary" style={{ textDecoration: 'none' }}>
                    <Icon name="share" size={16} />
                    <span>{isHe ? 'שלח קישור בוואטסאפ' : 'Share via WhatsApp'}</span>
                  </a>
                </div>
              </div>

              <div>
                <div className="field-label">{isHe ? `שותפים ברשימה (${list.members.length})` : `Members (${list.members.length})`}</div>
                <div className="flat-list">
                  {list.members.map((m) => (
                    <div key={m.id} className="flat-list-row">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                        <span className="avatar" style={{ background: m.color }}>{m.initials}</span>
                        <div>
                          <div style={{ fontWeight: 700 }}>{m.name}</div>
                          <div style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)' }}>{m.email}</div>
                        </div>
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                        <span className="badge badge-neutral">{m.role === 'owner' ? (isHe ? 'בעלים' : 'Owner') : (isHe ? 'עורך' : 'Editor')}</span>
                        {m.role !== 'owner' && (
                          <button
                            type="button"
                            className="icon-btn"
                            onClick={async () => {
                              await api.removeMember(list.id, m.id);
                              await onRefresh();
                            }}
                            aria-label={`${isHe ? 'הסר את' : 'Remove'} ${m.name}`}
                          >
                            <Icon name="trash" size={16} />
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              <form onSubmit={handleJoinSim} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                <div className="field-label">{isHe ? 'הוסף בן משפחה / שותף ישירות' : 'Add Household Member'}</div>
                <div className="grid-2">
                  <input
                    className="input"
                    placeholder={isHe ? 'שם (לדוגמה: יעל)' : 'Name'}
                    value={inviteName}
                    onChange={(e) => setInviteName(e.target.value)}
                    required
                  />
                  <input
                    className="input num-ltr"
                    type="email"
                    placeholder="email@example.com"
                    value={inviteEmail}
                    onChange={(e) => setInviteEmail(e.target.value)}
                  />
                </div>
                <button type="submit" className="btn btn-secondary">
                  <Icon name="plus" size={16} />
                  <span>{isHe ? 'צרף לרשימה' : 'Add Member'}</span>
                </button>
              </form>
            </>
          ) : (
            <div className="flat-list">
              {activity.length === 0 ? (
                <p className="page-subtitle">{isHe ? 'אין עדיין היסטוריית שינויים ברשימה זו.' : 'No activity yet.'}</p>
              ) : (
                activity.map((act) => (
                  <div key={act.id} className="flat-list-row">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                        <span className={`badge ${act.actor_type === 'agent' ? 'badge-primary' : 'badge-neutral'}`}>
                          {act.actor_name}
                        </span>
                        <strong>{act.item_name}</strong>
                      </div>
                      <div style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)' }}>
                        {act.action} · <span className="num-ltr">{new Date(act.created_at).toLocaleString('he-IL')}</span>
                      </div>
                    </div>
                    {act.can_revert && (
                      <button type="button" className="btn btn-secondary" onClick={() => void handleRevert(act.id)}>
                        <Icon name="undo" size={16} />
                        <span>{isHe ? 'שחזר' : 'Undo'}</span>
                      </button>
                    )}
                  </div>
                ))
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- Recipe & Smart Paste Modal ---------- */
export function RecipePasteModal({
  open,
  recipes,
  lang,
  onClose,
  onPasteText,
  onAddRecipe,
}: {
  open: boolean;
  recipes: RecipeSummary[];
  lang: Lang;
  onClose: () => void;
  onPasteText: (text: string) => Promise<void>;
  onAddRecipe: (recipeName: string) => Promise<void>;
}) {
  const [text, setText] = useState('');
  const [busy, setBusy] = useState(false);
  const isHe = lang === 'he';

  if (!open) return null;

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={isHe ? 'ייבוא מתכון או רשימה' : 'Import Recipe or List'}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2 className="modal-title">{isHe ? 'הפיכת מתכון או טקסט לרשימת קניות' : 'Recipe & Smart Text Import'}</h2>
          <button type="button" className="addit-header-btn" style={{ width: 36, height: 36 }} onClick={onClose} aria-label={isHe ? 'סגור' : 'Close'}>
            <Icon name="x" size={20} />
          </button>
        </div>
        <div className="modal-body">
          <div>
            <div className="field-label">{isHe ? 'מתכונים ישראליים מוכנים (הוספה בלחיצה עם חלוקה למחלקות):' : 'One-Click Israeli Recipes:'}</div>
            <div className="filter-strip">
              {recipes.map((r) => (
                <button
                  key={r.id}
                  type="button"
                  className="quick-chip"
                  disabled={busy}
                  onClick={async () => {
                    setBusy(true);
                    try {
                      await onAddRecipe(r.names[0]);
                      onClose();
                    } finally {
                      setBusy(false);
                    }
                  }}
                >
                  <Icon name="plus" size={14} />
                  <span>{r.title_he}</span>
                </button>
              ))}
            </div>
          </div>

          <div>
            <label className="field-label" htmlFor="paste-area">
              {isHe ? 'או הדביקו הודעת וואטסאפ / רשימת מצרכים (שורה לכל פריט):' : 'Or paste a WhatsApp list or recipe ingredients (one per line):'}
            </label>
            <textarea
              id="paste-area"
              className="textarea"
              style={{ minHeight: 140 }}
              value={text}
              onChange={(e) => setText(e.target.value)}
              placeholder={isHe ? '2 ק״ג עגבניות\n3 חלב 3%\n500 גרם בשר טחון\nחבילה דפי לזניה\nמוצרלה מגורדת' : '2 kg tomatoes\n3 milk\n500g ground beef'}
            />
          </div>
        </div>
        <div className="modal-foot">
          <button type="button" className="btn btn-ghost" onClick={onClose}>{isHe ? 'ביטול' : 'Cancel'}</button>
          <button
            type="button"
            className="btn btn-primary"
            disabled={busy || !text.trim()}
            onClick={async () => {
              setBusy(true);
              try {
                await onPasteText(text);
                setText('');
                onClose();
              } finally {
                setBusy(false);
              }
            }}
          >
            <Icon name="plus" size={18} />
            <span>{isHe ? 'זהה מחלקות והוסף לרשימה' : 'Parse & Add All'}</span>
          </button>
        </div>
      </div>
    </div>
  );
}

/* ---------- Barcode Lookup Modal ---------- */
export function BarcodeModal({
  open,
  lang,
  onClose,
  onAddCatalogItem,
}: {
  open: boolean;
  lang: Lang;
  onClose: () => void;
  onAddCatalogItem: (item: CatalogItem) => Promise<void>;
}) {
  const [code, setCode] = useState('');
  const [found, setFound] = useState<CatalogItem | null>(null);
  const [err, setErr] = useState<string | null>(null);
  const isHe = lang === 'he';

  if (!open) return null;

  async function lookup(barcodeVal: string) {
    setCode(barcodeVal);
    setErr(null);
    setFound(null);
    if (!barcodeVal.trim()) return;
    try {
      const r = await api.lookupBarcode(barcodeVal.trim());
      setFound(r.item);
    } catch {
      setErr(isHe ? 'ברקוד לא נמצא במאגר המקומי — אפשר להוסיף את שם המוצר ישירות.' : 'Barcode not found in built-in catalog.');
    }
  }

  const samples = [
    { label: 'חלב תנובה 3%', code: '7290004127329' },
    { label: 'קוטג׳ 5%', code: '7290004131074' },
    { label: 'במבה 80 גרם', code: '7290000066318' },
    { label: 'פסטה ברילה', code: '8076800195057' },
  ];

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={isHe ? 'סריקת ברקוד' : 'Barcode Scanner'}>
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <h2 className="modal-title">{isHe ? 'חיפוש וסריקת ברקוד (ישראל 729)' : 'Israeli Barcode Lookup'}</h2>
          <button type="button" className="addit-header-btn" style={{ width: 36, height: 36 }} onClick={onClose} aria-label={isHe ? 'סגור' : 'Close'}>
            <Icon name="x" size={20} />
          </button>
        </div>
        <div className="modal-body">
          <form
            onSubmit={(e) => {
              e.preventDefault();
              void lookup(code);
            }}
            style={{ display: 'flex', gap: 'var(--space-2)' }}
          >
            <input
              className="input num-ltr"
              placeholder="7290004127329"
              value={code}
              onChange={(e) => setCode(e.target.value)}
              autoFocus
            />
            <button type="submit" className="btn btn-primary">{isHe ? 'חפש' : 'Lookup'}</button>
          </form>

          <div>
            <div className="field-label">{isHe ? 'ברקודים לדוגמה לבדיקה מהירה:' : 'Sample Israeli barcodes:'}</div>
            <div className="filter-strip">
              {samples.map((s) => (
                <button key={s.code} type="button" className="quick-chip" onClick={() => void lookup(s.code)}>
                  <Icon name="barcode" size={14} />
                  <span>{s.label}</span>
                </button>
              ))}
            </div>
          </div>

          {err && <p style={{ color: 'var(--color-error)', fontSize: 'var(--text-second)' }}>{err}</p>}

          {found && (
            <div className="hero-banner">
              <div>
                <span className="badge badge-success num-ltr">{found.barcode}</span>
                <div style={{ fontWeight: 700, fontSize: 'var(--text-title-s)', marginTop: 4 }}>{found.name}</div>
                <div style={{ fontSize: 'var(--text-second)', color: 'var(--color-text-2)' }}>
                  {found.unit} · <span className="num-ltr">₪{found.price.toFixed(2)}</span>
                </div>
              </div>
              <button
                type="button"
                className="btn btn-primary"
                onClick={async () => {
                  await onAddCatalogItem(found);
                  onClose();
                }}
              >
                <Icon name="plus" size={18} />
                {isHe ? 'הוסף לרשימה' : 'Add to List'}
              </button>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}

/* ---------- Command Palette (Ctrl+K) ---------- */
export function CommandPalette({
  open,
  lists,
  lang,
  onClose,
  onSelectList,
  onSelectTab,
  onOpenAi,
  onToggleTheme,
  onAddCatalogItem,
}: {
  open: boolean;
  lists: ShoppingList[];
  lang: Lang;
  onClose: () => void;
  onSelectList: (id: string) => void;
  onSelectTab: (tab: MainTab) => void;
  onOpenAi: () => void;
  onToggleTheme: () => void;
  onAddCatalogItem: (item: CatalogItem) => Promise<void>;
}) {
  const [query, setQuery] = useState('');
  const [catalogHits, setCatalogHits] = useState<CatalogItem[]>([]);
  const isHe = lang === 'he';

  useEffect(() => {
    if (!open) {
      setQuery('');
      setCatalogHits([]);
      return;
    }
    if (!query.trim()) {
      setCatalogHits([]);
      return;
    }
    const t = setTimeout(() => {
      api.searchCatalog(query, 5).then((r) => setCatalogHits(r.items)).catch(() => {});
    }, 100);
    return () => clearTimeout(t);
  }, [query, open]);

  if (!open) return null;

  const q = query.trim().toLowerCase();
  const matchedLists = lists.filter((l) => !q || l.name.toLowerCase().includes(q));

  return (
    <div className="modal-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label="Command Palette">
      <div className="modal-card" onClick={(e) => e.stopPropagation()}>
        <div style={{ padding: 'var(--space-3) var(--space-4)', borderBottom: 'var(--border-flat)', display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <Icon name="search" size={20} />
          <input
            className="composer-input"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder={isHe ? 'חפש רשימה, מוצר להוספה, או פעולה...' : 'Search lists, products, or commands...'}
            autoFocus
          />
          <button type="button" className="icon-btn" onClick={onClose} aria-label="Close">
            <Icon name="x" size={18} />
          </button>
        </div>

        <div className="modal-body" style={{ padding: 'var(--space-3)' }}>
          {catalogHits.length > 0 && (
            <div>
              <div className="sb-section-title" style={{ padding: '0 var(--space-2) var(--space-1)' }}>
                {isHe ? 'הוספה מיידית מהקטלוג' : 'Quick Add from Catalog'}
              </div>
              {catalogHits.map((c) => (
                <button
                  key={c.barcode || c.name}
                  type="button"
                  className="sb-nav-item"
                  onClick={async () => {
                    await onAddCatalogItem(c);
                    onClose();
                  }}
                >
                  <Icon name="plus" size={18} />
                  <span>{c.name}</span>
                  <span className="badge badge-neutral num-ltr" style={{ marginInlineStart: 'auto' }}>₪{c.price.toFixed(1)}</span>
                </button>
              ))}
            </div>
          )}

          {matchedLists.length > 0 && (
            <div>
              <div className="sb-section-title" style={{ padding: '0 var(--space-2) var(--space-1)' }}>
                {isHe ? 'מעבר לרשימה' : 'Switch List'}
              </div>
              {matchedLists.map((l) => (
                <button
                  key={l.id}
                  type="button"
                  className="sb-nav-item"
                  onClick={() => {
                    onSelectList(l.id);
                    onSelectTab('lists');
                    onClose();
                  }}
                >
                  <Icon name={l.type === 'tasks' ? 'tasks' : 'cart'} size={18} />
                  <span>{l.name}</span>
                  <span className="badge badge-neutral num-ltr" style={{ marginInlineStart: 'auto' }}>{l.active_count}</span>
                </button>
              ))}
            </div>
          )}

          <div>
            <div className="sb-section-title" style={{ padding: '0 var(--space-2) var(--space-1)' }}>
              {isHe ? 'פעולות מהירות' : 'Quick Actions'}
            </div>
            <button type="button" className="sb-nav-item" onClick={() => { onOpenAi(); onClose(); }}>
              <Icon name="sparkles" size={18} />
              <span>{isHe ? 'פתח עוזר AddIt AI' : 'Open AI Assistant'}</span>
            </button>
            <button type="button" className="sb-nav-item" onClick={() => { onSelectTab('agents'); onClose(); }}>
              <Icon name="bot" size={18} />
              <span>{isHe ? 'חיבור סוכני AI ו-MCP' : 'AI Agents & MCP Hub'}</span>
            </button>
            <button type="button" className="sb-nav-item" onClick={() => { onSelectTab('prices'); onClose(); }}>
              <Icon name="prices" size={18} />
              <span>{isHe ? 'השוואת מחירי סופרמרקטים' : 'Supermarket Price Comparison'}</span>
            </button>
            <button type="button" className="sb-nav-item" onClick={() => { onToggleTheme(); onClose(); }}>
              <Icon name="moon" size={18} />
              <span>{isHe ? 'החלף מצב בהיר / כהה' : 'Toggle Light / Dark Theme'}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
