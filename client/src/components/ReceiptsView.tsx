import React, { useEffect, useState } from 'react';
import { api } from '../api';
import type { Lang, Receipt, ShoppingList } from '../types';
import { Icon } from './Icons';

interface ReceiptsViewProps {
  activeList: ShoppingList | null;
  lang: Lang;
  onOpenSidebar: () => void;
  onRestockItems: (items: { name: string; amount: number; unit: string; price: number }[]) => Promise<void>;
  onNotify: (msg: string) => void;
}

export function ReceiptsView({ activeList, lang, onOpenSidebar, onRestockItems, onNotify }: ReceiptsViewProps) {
  const [receipts, setReceipts] = useState<Receipt[]>([]);
  const [loading, setLoading] = useState(true);
  const [creating, setCreating] = useState(false);
  const [storeName, setStoreName] = useState('רמי לוי שיווק השקמה');
  const [branch, setBranch] = useState('');
  const [total, setTotal] = useState('');
  const [notes, setNotes] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const isHe = lang === 'he';

  async function load() {
    setLoading(true);
    try {
      const r = await api.getReceipts();
      setReceipts(r.receipts);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  const totalSpent = receipts.reduce((s, r) => s + r.total, 0);
  const avgReceipt = receipts.length > 0 ? totalSpent / receipts.length : 0;

  async function handleSaveManual(e: React.FormEvent) {
    e.preventDefault();
    if (!storeName.trim()) return;
    await api.createReceipt({
      store_name: storeName.trim(),
      branch,
      total: Number(total) || 0,
      notes,
      items: [],
    });
    setCreating(false);
    setBranch('');
    setTotal('');
    setNotes('');
    onNotify(isHe ? 'הקבלה נשמרה בהצלחה' : 'Receipt saved');
    await load();
  }

  async function handleSaveFromCart() {
    if (!activeList) return;
    const checked = (activeList.items || []).filter((i) => i.checked);
    const source = checked.length > 0 ? checked : (activeList.items || []);
    if (source.length === 0) {
      onNotify(isHe ? 'אין פריטים ברשימה הפעילה לשמירה כקבלה' : 'No items to save');
      return;
    }
    await api.createReceipt({
      list_id: activeList.id,
      store_name: 'רמי לוי שיווק השקמה',
      branch: 'סניף קרוב',
      items: source.map((i) => ({ name: i.name, amount: i.amount, unit: i.unit, price: i.price })),
      notes: isHe ? `נשמר מתוך "${activeList.name}" (${source.length} פריטים)` : `Saved from ${activeList.name}`,
    });
    onNotify(isHe ? 'הקנייה נשמרה כקבלה!' : 'Cart saved as receipt!');
    await load();
  }

  async function handleDelete(id: string) {
    await api.deleteReceipt(id);
    onNotify(isHe ? 'הקבלה נמחקה' : 'Receipt deleted');
    await load();
  }

  return (
    <div className="main-pane">
      <header className="addit-curved-header">
        <div className="addit-bar-top">
          <div className="addit-header-title-wrap">
            <button type="button" className="addit-header-btn mobile-only" onClick={onOpenSidebar} aria-label={isHe ? 'תפריט' : 'Menu'}>
              <Icon name="menu" size={22} />
            </button>
            <div>
              <h1 className="addit-header-title">{isHe ? 'קבלות שמורות' : 'Saved Receipts'}</h1>
              <div className="addit-header-sub">
                <span>{isHe ? 'מעקב הוצאות והחזרת מוצרים לרשימה בלחיצה' : 'Track grocery trips and restock in one tap'}</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <button type="button" className="addit-header-pill" onClick={() => setCreating((v) => !v)}>
              <Icon name="plus" size={15} />
              <span>{isHe ? 'קבלה ידנית' : 'Manual'}</span>
            </button>
            <button type="button" className="addit-header-pill" onClick={() => void handleSaveFromCart()}>
              <Icon name="receipt" size={15} />
              <span>{isHe ? 'שמור מהסל' : 'Save Cart'}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="content-container">
        {/* Spending Summary */}
        <section className="hero-banner">
          <div>
            <span className="badge badge-primary">{isHe ? 'סיכום הוצאות מתועדות' : 'Tracked Spend'}</span>
            <div className="hero-metric num-ltr" style={{ marginTop: 'var(--space-2)' }}>
              ₪{totalSpent.toFixed(2)}
            </div>
            <p className="page-subtitle" style={{ marginTop: 'var(--space-1)' }}>
              {isHe
                ? `${receipts.length} קבלות שמורות · ממוצע לקנייה: ₪${avgReceipt.toFixed(2)}`
                : `${receipts.length} saved receipts · Average trip: ₪${avgReceipt.toFixed(2)}`}
            </p>
          </div>
        </section>

        {creating && (
          <form className="section-panel" onSubmit={handleSaveManual}>
            <h2 className="section-panel-title">{isHe ? 'הוספת קבלה חדשה' : 'New Receipt'}</h2>
            <div className="grid-2">
              <div>
                <label className="field-label">{isHe ? 'שם הרשת / החנות' : 'Store Name'}</label>
                <input className="input" value={storeName} onChange={(e) => setStoreName(e.target.value)} required />
              </div>
              <div>
                <label className="field-label">{isHe ? 'סניף' : 'Branch'}</label>
                <input className="input" value={branch} onChange={(e) => setBranch(e.target.value)} placeholder={isHe ? 'לדוגמה: תלפיות' : 'Branch'} />
              </div>
            </div>
            <div className="grid-2">
              <div>
                <label className="field-label">{isHe ? 'סכום כולל ששולם (₪)' : 'Total Paid (₪)'}</label>
                <input className="input num-ltr" type="number" step="0.1" value={total} onChange={(e) => setTotal(e.target.value)} required />
              </div>
              <div>
                <label className="field-label">{isHe ? 'הערה' : 'Note'}</label>
                <input className="input" value={notes} onChange={(e) => setNotes(e.target.value)} />
              </div>
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
              <button type="submit" className="btn btn-primary">{isHe ? 'שמור קבלה' : 'Save'}</button>
              <button type="button" className="btn btn-ghost" onClick={() => setCreating(false)}>{isHe ? 'ביטול' : 'Cancel'}</button>
            </div>
          </form>
        )}

        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <div className="skeleton-line" />
            <div className="skeleton-line" />
          </div>
        ) : receipts.length === 0 ? (
          <div className="state-panel">
            <div className="state-icon">
              <Icon name="receipt" size={24} />
            </div>
            <h2 className="page-title">{isHe ? 'עדיין אין קבלות שמורות' : 'No saved receipts yet'}</h2>
            <p className="page-subtitle">{isHe ? 'בסיום הקנייה לחץ על "שמור כקבלה" כדי לתעד מחירים והוצאות.' : 'Save your cart as a receipt after shopping.'}</p>
          </div>
        ) : (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            {receipts.map((rec) => {
              const expanded = expandedId === rec.id;
              return (
                <article key={rec.id} className="section-panel">
                  <div className="section-panel-head">
                    <div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                        <h3 style={{ margin: 0, fontSize: 'var(--text-body)', fontWeight: 700 }}>{rec.store_name}</h3>
                        {rec.branch && <span className="badge badge-neutral">{rec.branch}</span>}
                        <span className="badge badge-neutral num-ltr">{rec.purchased_at}</span>
                      </div>
                      {rec.notes && <p className="page-subtitle" style={{ marginTop: 4 }}>{rec.notes}</p>}
                    </div>

                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                      <strong className="num-ltr" style={{ fontSize: 'var(--text-title-s)' }}>₪{rec.total.toFixed(2)}</strong>
                      {rec.items.length > 0 && (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => setExpandedId(expanded ? null : rec.id)}
                        >
                          <span>{isHe ? `${rec.items.length} פריטים` : `${rec.items.length} items`}</span>
                          <Icon name="chevron-down" size={16} />
                        </button>
                      )}
                      {rec.items.length > 0 && (
                        <button
                          type="button"
                          className="btn btn-secondary"
                          onClick={() => void onRestockItems(rec.items)}
                        >
                          <Icon name="plus" size={16} />
                          <span>{isHe ? 'קנה שוב' : 'Restock'}</span>
                        </button>
                      )}
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={() => void handleDelete(rec.id)}
                        aria-label={isHe ? 'מחק קבלה' : 'Delete receipt'}
                      >
                        <Icon name="trash" size={18} />
                      </button>
                    </div>
                  </div>

                  {expanded && rec.items.length > 0 && (
                    <div className="flat-list">
                      {rec.items.map((it, idx) => (
                        <div key={`${rec.id}-${idx}`} className="flat-list-row">
                          <span>
                            <strong>{it.name}</strong>{' '}
                            <span style={{ color: 'var(--color-text-2)' }} className="num-ltr">
                              ({it.amount} {it.unit})
                            </span>
                          </span>
                          <span className="num-ltr" style={{ fontWeight: 700 }}>
                            ₪{(it.amount * it.price).toFixed(2)}
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </article>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
}
