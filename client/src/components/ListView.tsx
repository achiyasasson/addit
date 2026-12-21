import React, { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api';
import type { CatalogItem, Category, HeaderStyle, Lang, ListItem, ShoppingList, ViewMode } from '../types';
import { Icon } from './Icons';

interface ListViewProps {
  list: ShoppingList | null;
  allLists: ShoppingList[];
  categories: Category[];
  recentItems: { name: string; unit: string; category_id: string; price: number }[];
  selectedItemId: string | null;
  loading: boolean;
  error: string | null;
  lang: Lang;
  onRetry: () => void;
  onOpenSidebar: () => void;
  onSelectItem: (item: ListItem | null) => void;
  onAddQuickItem: (text: string, catalogItem?: CatalogItem) => Promise<void>;
  onToggleItem: (item: ListItem) => Promise<void>;
  onUpdateAmount: (item: ListItem, delta: number) => Promise<void>;
  onToggleStar: (item: ListItem) => Promise<void>;
  onUpdateListMeta: (patch: Partial<ShoppingList>) => Promise<void>;
  onClearCart: () => Promise<void>;
  onReturnCart: () => Promise<void>;
  onSaveCartAsReceipt: () => Promise<void>;
  onReorderItems: (orderedIds: string[]) => Promise<void>;
  onReorderCategories: (orderedIds: string[]) => Promise<void>;
  onBulkAction: (ids: string[], action: string, payload?: Record<string, unknown>) => Promise<void>;
  onOpenShareModal: () => void;
  onOpenRecipeModal: () => void;
  onOpenBarcodeModal: () => void;
  onOpenAiDrawer: () => void;
  onOpenPrices: () => void;
}

export function ListView({
  list,
  allLists,
  categories,
  recentItems,
  selectedItemId,
  loading,
  error,
  lang,
  onRetry,
  onOpenSidebar,
  onSelectItem,
  onAddQuickItem,
  onToggleItem,
  onUpdateAmount,
  onToggleStar,
  onUpdateListMeta,
  onClearCart,
  onReturnCart,
  onSaveCartAsReceipt,
  onReorderItems,
  onReorderCategories,
  onBulkAction,
  onOpenShareModal,
  onOpenRecipeModal,
  onOpenBarcodeModal,
  onOpenAiDrawer,
  onOpenPrices,
}: ListViewProps) {
  const [composerText, setComposerText] = useState('');
  const [suggestions, setSuggestions] = useState<CatalogItem[]>([]);
  const [dropdownOpen, setDropdownOpen] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [collapsedCats, setCollapsedCats] = useState<Record<string, boolean>>({});
  const [cartCollapsed, setCartCollapsed] = useState(false);
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedBulkIds, setSelectedBulkIds] = useState<string[]>([]);
  const [dragItemId, setDragItemId] = useState<string | null>(null);
  const [dragCatId, setDragCatId] = useState<string | null>(null);
  const [showStyleMenu, setShowStyleMenu] = useState(false);
  const composerRef = useRef<HTMLDivElement>(null);

  const isHe = lang === 'he';

  useEffect(() => {
    const q = composerText.trim();
    if (!q || list?.type === 'tasks') {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      api.searchCatalog(q, 6).then((r) => setSuggestions(r.items)).catch(() => {});
    }, 120);
    return () => clearTimeout(timer);
  }, [composerText, list?.type]);

  useEffect(() => {
    function handleOutside(e: MouseEvent) {
      if (composerRef.current && !composerRef.current.contains(e.target as Node)) {
        setDropdownOpen(false);
      }
    }
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const catMap = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories]);

  const items = list?.items || [];
  const allTags = useMemo(() => {
    const set = new Set<string>();
    items.forEach((i) => i.tags?.forEach((t) => set.add(t)));
    return Array.from(set);
  }, [items]);

  const filteredItems = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return items.filter((it) => {
      if (activeTag && !it.tags?.includes(activeTag)) return false;
      if (q && !it.name.toLowerCase().includes(q) && !it.notes.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [items, searchQuery, activeTag]);

  const activeItems = useMemo(() => filteredItems.filter((i) => !i.checked), [filteredItems]);
  const cartItems = useMemo(() => filteredItems.filter((i) => i.checked), [filteredItems]);

  const groupedActive = useMemo(() => {
    if (list?.type === 'tasks') {
      return [{ category: { id: 'tasks_all', name_he: 'משימות לביצוע', name_en: 'Open Tasks', color: '#27745A', icon: 'tasks', sort_order: 1 }, items: activeItems }];
    }
    const map = new Map<string, ListItem[]>();
    for (const it of activeItems) {
      const cid = catMap[it.category_id] ? it.category_id : 'other';
      if (!map.has(cid)) map.set(cid, []);
      map.get(cid)!.push(it);
    }
    return categories
      .filter((c) => map.has(c.id))
      .map((c) => ({ category: c, items: map.get(c.id)! }));
  }, [activeItems, categories, catMap, list?.type]);

  const totalItemsCount = items.length;
  const checkedCount = items.filter((i) => i.checked).length;
  const progressRatio = totalItemsCount > 0 ? checkedCount / totalItemsCount : 0;
  const circumference = 2 * Math.PI * 17;
  const strokeDashoffset = circumference * (1 - progressRatio);
  const allDone = totalItemsCount > 0 && checkedCount === totalItemsCount;

  async function submitComposer(e: React.FormEvent) {
    e.preventDefault();
    if (!composerText.trim()) return;
    const val = composerText.trim();
    setComposerText('');
    setDropdownOpen(false);
    await onAddQuickItem(val);
  }

  function toggleBulkSelect(id: string) {
    setSelectedBulkIds((prev) => (prev.includes(id) ? prev.filter((x) => x !== id) : [...prev, id]));
  }

  function handleDropItem(targetItemId: string) {
    if (!dragItemId || dragItemId === targetItemId) return;
    const ids = activeItems.map((i) => i.id);
    const from = ids.indexOf(dragItemId);
    const to = ids.indexOf(targetItemId);
    if (from === -1 || to === -1) return;
    ids.splice(from, 1);
    ids.splice(to, 0, dragItemId);
    setDragItemId(null);
    void onReorderItems(ids);
  }

  function handleDropCategory(targetCatId: string) {
    if (!dragCatId || dragCatId === targetCatId) return;
    const ids = categories.map((c) => c.id);
    const from = ids.indexOf(dragCatId);
    const to = ids.indexOf(targetCatId);
    if (from === -1 || to === -1) return;
    ids.splice(from, 1);
    ids.splice(to, 0, dragCatId);
    setDragCatId(null);
    void onReorderCategories(ids);
  }

  function isOverdue(dueDate: string | null) {
    if (!dueDate) return false;
    return dueDate < new Date().toISOString().slice(0, 10);
  }

  // Loading Skeleton State
  if (loading && !list) {
    return (
      <div className="main-pane">
        <div className="content-container" style={{ paddingTop: 'var(--space-6)' }}>
          <div className="skeleton-line" style={{ width: '45%', height: 32 }} />
          <div className="skeleton-line" />
          <div className="skeleton-line" />
          <div className="skeleton-line" />
          <div className="skeleton-line" />
        </div>
      </div>
    );
  }

  // Error State
  if (error) {
    return (
      <div className="main-pane">
        <div className="content-container" style={{ paddingTop: 'var(--space-6)' }}>
          <div className="state-panel">
            <div className="state-icon">
              <Icon name="x" size={24} />
            </div>
            <h2 className="page-title">{isHe ? 'לא הצלחנו לטעון את הרשימה' : 'Could not load list'}</h2>
            <p className="page-subtitle">{error}</p>
            <button type="button" className="btn btn-primary" onClick={onRetry}>
              {isHe ? 'נסה שוב' : 'Try again'}
            </button>
          </div>
        </div>
      </div>
    );
  }

  if (!list) return null;

  const viewMode: ViewMode = list.view_mode || 'rows';
  const headerStyle: HeaderStyle = list.header_style || 'classic';

  return (
    <div className="main-pane">
      {/* Sticky Header */}
      <header className="page-header">
        <div className="page-header-row">
          <div className="page-title-group">
            <button
              type="button"
              className="icon-btn mobile-only"
              onClick={onOpenSidebar}
              aria-label={isHe ? 'פתח תפריט רשימות' : 'Open menu'}
            >
              <Icon name="menu" size={24} />
            </button>

            {/* Progress Ring */}
            <div className="progress-ring" title={isHe ? `${checkedCount} מתוך ${totalItemsCount} הושלמו` : `${checkedCount}/${totalItemsCount} done`}>
              <svg width="44" height="44" viewBox="0 0 44 44">
                <circle cx="22" cy="22" r="17" strokeWidth="3.5" className="progress-ring-track" />
                <circle
                  cx="22"
                  cy="22"
                  r="17"
                  strokeWidth="3.5"
                  className="progress-ring-fill"
                  strokeDasharray={circumference}
                  strokeDashoffset={strokeDashoffset}
                />
              </svg>
              <span className="progress-ring-label num-ltr">
                {checkedCount}/{totalItemsCount}
              </span>
            </div>

            <div className="truncate">
              <h1 className="page-title truncate">{list.name}</h1>
              <p className="page-subtitle">
                {list.type === 'shopping'
                  ? isHe
                    ? `${list.active_count} פריטים לקנייה · ${list.members.length} שותפים ברשימה`
                    : `${list.active_count} items to buy · ${list.members.length} members`
                  : isHe
                    ? `${list.active_count} משימות פתוחות · ${list.members.length} שותפים`
                    : `${list.active_count} open tasks · ${list.members.length} members`}
              </p>
            </div>
          </div>

          <div className="header-actions">
            <div className="avatar-stack desktop-only-inline" aria-label={isHe ? 'חברי הרשימה' : 'List members'}>
              {list.members.slice(0, 3).map((m) => (
                <span key={m.id} className="avatar" style={{ background: m.color }} title={m.name}>
                  {m.initials}
                </span>
              ))}
            </div>
            <button type="button" className="btn btn-secondary" onClick={onOpenShareModal} aria-label={isHe ? 'שתף והיסטוריה' : 'Share & History'}>
              <Icon name="share" size={18} />
              <span className="hide-sm">{isHe ? 'שתף והיסטוריה' : 'Share & History'}</span>
            </button>
            <button type="button" className="btn btn-primary" onClick={onOpenAiDrawer}>
              <Icon name="sparkles" size={18} />
              <span>{isHe ? 'עוזר AI' : 'AI Assistant'}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="content-container">
        {/* Smart Quick-Add Composer (AddIt Core Input) */}
        <div className="composer-wrap" ref={composerRef}>
          <form className="composer-box" onSubmit={submitComposer}>
            <Icon name="plus" size={20} />
            <input
              className="composer-input"
              value={composerText}
              onFocus={() => setDropdownOpen(true)}
              onChange={(e) => { setComposerText(e.target.value); setDropdownOpen(true); }}
              placeholder={
                list.type === 'shopping'
                  ? isHe
                    ? 'הוסף מוצר (לדוגמה: 2 ק״ג עגבניות, 3 חלב 3%)...'
                    : 'Add product (e.g. 2 kg tomatoes, 3 milk)...'
                  : isHe
                    ? 'הוסף משימה חדשה...'
                    : 'Add a new task...'
              }
              aria-label={isHe ? 'הוסף פריט לרשימה' : 'Add item to list'}
            />
            {list.type === 'shopping' && (
              <>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={onOpenBarcodeModal}
                  title={isHe ? 'סריקת / חיפוש ברקוד' : 'Barcode lookup'}
                  aria-label={isHe ? 'חיפוש ברקוד' : 'Barcode lookup'}
                >
                  <Icon name="barcode" size={20} />
                </button>
                <button
                  type="button"
                  className="icon-btn"
                  onClick={onOpenRecipeModal}
                  title={isHe ? 'ייבוא מתכון או הדבקת רשימה' : 'Import recipe or paste list'}
                  aria-label={isHe ? 'ייבוא מתכון או הדבקת רשימה' : 'Import recipe'}
                >
                  <Icon name="recipe" size={20} />
                </button>
              </>
            )}
            <button type="submit" className="btn btn-primary" disabled={!composerText.trim()}>
              {isHe ? 'הוסף' : 'Add'}
            </button>
          </form>

          {/* Instant Israeli Catalog Autocomplete */}
          {dropdownOpen && suggestions.length > 0 && (
            <div className="composer-dropdown" role="listbox" aria-label={isHe ? 'הצעות מהקטלוג' : 'Catalog suggestions'}>
              {suggestions.map((sug) => {
                const cat = catMap[sug.category];
                return (
                  <button
                    key={sug.barcode || sug.name}
                    type="button"
                    className="composer-option"
                    role="option"
                    onClick={() => {
                      setComposerText('');
                      setDropdownOpen(false);
                      void onAddQuickItem(sug.name, sug);
                    }}
                  >
                    <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                      <span className="cat-dot" style={{ background: cat?.color || 'var(--color-primary)' }} />
                      <div>
                        <div style={{ fontWeight: 700 }}>{sug.name}</div>
                        <div style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)' }}>
                          {isHe ? cat?.name_he : cat?.name_en} · {sug.unit}
                        </div>
                      </div>
                    </div>
                    <span className="badge badge-neutral num-ltr">₪{sug.price.toFixed(2)}</span>
                  </button>
                );
              })}
            </div>
          )}
        </div>

        {/* Quick-Add Recent Chips */}
        {list.type === 'shopping' && recentItems.length > 0 && (
          <div className="quick-chips-bar" aria-label={isHe ? 'הוספה מהירה' : 'Quick add'}>
            <span style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)', flexShrink: 0 }}>
              {isHe ? 'הוספה מהירה:' : 'Quick add:'}
            </span>
            {recentItems.slice(0, 8).map((rec) => (
              <button
                key={rec.name}
                type="button"
                className="quick-chip"
                onClick={() => void onAddQuickItem(rec.name)}
              >
                <Icon name="plus" size={14} />
                <span>{rec.name}</span>
              </button>
            ))}
          </div>
        )}

        {/* View Switcher, Search & Filters Toolbar */}
        <div className="list-toolbar">
          <div className="filter-strip">
            {list.type === 'shopping' && (
              <div className="segmented" role="group" aria-label={isHe ? 'תצוגת רשימה' : 'List view mode'}>
                <button
                  type="button"
                  className={`seg-btn ${viewMode === 'rows' ? 'is-active' : ''}`}
                  onClick={() => void onUpdateListMeta({ view_mode: 'rows' })}
                >
                  <Icon name="rows" size={16} />
                  <span>{isHe ? 'שורות' : 'Rows'}</span>
                </button>
                <button
                  type="button"
                  className={`seg-btn ${viewMode === 'tiles' ? 'is-active' : ''}`}
                  onClick={() => void onUpdateListMeta({ view_mode: 'tiles' })}
                >
                  <Icon name="tiles" size={16} />
                  <span>{isHe ? 'אריחים' : 'Tiles'}</span>
                </button>
                <button
                  type="button"
                  className={`seg-btn ${viewMode === 'receipt' ? 'is-active' : ''}`}
                  onClick={() => void onUpdateListMeta({ view_mode: 'receipt' })}
                >
                  <Icon name="receipt" size={16} />
                  <span>{isHe ? 'קבלה' : 'Receipt'}</span>
                </button>
              </div>
            )}

            <button
              type="button"
              className={`btn btn-secondary hide-sm ${bulkMode ? 'is-active' : ''}`}
              onClick={() => {
                setBulkMode((v) => !v);
                setSelectedBulkIds([]);
              }}
            >
              <Icon name="checklist" size={18} />
              <span>{isHe ? 'בחירה מרובה' : 'Select'}</span>
            </button>

            {list.type === 'shopping' && viewMode !== 'receipt' && (
              <button
                type="button"
                className="btn btn-secondary hide-sm"
                onClick={() => setShowStyleMenu((v) => !v)}
              >
                <Icon name="sliders" size={18} />
                <span>{isHe ? 'סגנון כותרות' : 'Headers'}</span>
              </button>
            )}
          </div>

          <div className="hide-sm" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <input
              className="input"
              style={{ minHeight: 'var(--tap-min)', width: 190, fontSize: 'var(--text-second)' }}
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              placeholder={isHe ? 'סנן ברשימה...' : 'Filter items...'}
              aria-label={isHe ? 'סינון פריטים ברשימה' : 'Filter list items'}
            />
          </div>
        </div>

        {/* Optional Category Header Style Picker */}
        {showStyleMenu && (
          <div className="surface-flat" style={{ padding: 'var(--space-3)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--space-2)' }}>
            <span style={{ fontSize: 'var(--text-second)', fontWeight: 700 }}>
              {isHe ? 'סגנון כותרות מחלקות (ניתן גם לגרור מחלקות לסידור לפי מסלול הסופר):' : 'Category Header Style (drag headers to match store aisle order):'}
            </span>
            <div className="segmented">
              {(['classic', 'band', 'bold', 'cards'] as HeaderStyle[]).map((st) => (
                <button
                  key={st}
                  type="button"
                  className={`seg-btn ${headerStyle === st ? 'is-active' : ''}`}
                  onClick={() => void onUpdateListMeta({ header_style: st })}
                >
                  {st === 'classic' ? (isHe ? 'קלאסי' : 'Classic') : st === 'band' ? (isHe ? 'רצועה' : 'Band') : st === 'bold' ? (isHe ? 'מודגש' : 'Bold') : (isHe ? 'כרטיס' : 'Cards')}
                </button>
              ))}
            </div>
          </div>
        )}

        {/* Tag Filter Pills */}
        {allTags.length > 0 && (
          <div className="filter-strip">
            <button
              type="button"
              className={`tag-pill ${activeTag === null ? 'is-active' : ''}`}
              onClick={() => setActiveTag(null)}
            >
              {isHe ? 'הכל' : 'All'}
            </button>
            {allTags.map((t) => (
              <button
                key={t}
                type="button"
                className={`tag-pill ${activeTag === t ? 'is-active' : ''}`}
                onClick={() => setActiveTag(activeTag === t ? null : t)}
              >
                <Icon name="tag" size={14} />
                {t}
              </button>
            ))}
          </div>
        )}

        {/* Bulk Action Bar */}
        {bulkMode && (
          <div className="bulk-bar">
            <strong>{isHe ? `נבחרו ${selectedBulkIds.length} פריטים` : `${selectedBulkIds.length} selected`}</strong>
            <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
              <button
                type="button"
                className="btn btn-secondary"
                disabled={selectedBulkIds.length === 0}
                onClick={async () => {
                  await onBulkAction(selectedBulkIds, 'check');
                  setSelectedBulkIds([]);
                  setBulkMode(false);
                }}
              >
                <Icon name="check" size={16} />
                {isHe ? 'סמן בעגלה' : 'Check all'}
              </button>
              {allLists.length > 1 && (
                <select
                  className="select"
                  style={{ width: 'auto', minHeight: 'var(--tap-min)' }}
                  defaultValue=""
                  disabled={selectedBulkIds.length === 0}
                  onChange={async (e) => {
                    if (!e.target.value) return;
                    await onBulkAction(selectedBulkIds, 'move_list', { target_list_id: e.target.value });
                    setSelectedBulkIds([]);
                    setBulkMode(false);
                  }}
                >
                  <option value="" disabled>{isHe ? 'העבר לרשימה...' : 'Move to list...'}</option>
                  {allLists.filter((l) => l.id !== list.id).map((l) => (
                    <option key={l.id} value={l.id}>{l.name}</option>
                  ))}
                </select>
              )}
              <button
                type="button"
                className="btn btn-danger"
                disabled={selectedBulkIds.length === 0}
                onClick={async () => {
                  await onBulkAction(selectedBulkIds, 'delete');
                  setSelectedBulkIds([]);
                  setBulkMode(false);
                }}
              >
                <Icon name="trash" size={16} />
                {isHe ? 'מחק' : 'Delete'}
              </button>
            </div>
          </div>
        )}

        {/* First-Success Celebration Banner when entire list is completed */}
        {allDone && (
          <div className="hero-banner">
            <div>
              <span className="badge badge-success">{isHe ? 'הקנייה הושלמה' : 'All Done'}</span>
              <h2 className="page-title" style={{ marginTop: 'var(--space-1)' }}>
                {isHe ? 'כל הכבוד! כל הפריטים ברשימה כבר בעגלה.' : 'Great job! Every item is checked off.'}
              </h2>
              <p className="page-subtitle">
                {isHe ? 'אפשר לשמור את הקנייה כקבלה למעקב הוצאות, או לרוקן את העגלה לקנייה הבאה.' : 'Save as a receipt or clear your cart for next time.'}
              </p>
            </div>
            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
              {list.type === 'shopping' && (
                <button type="button" className="btn btn-primary" onClick={() => void onSaveCartAsReceipt()}>
                  <Icon name="receipt" size={18} />
                  {isHe ? 'שמור כקבלה' : 'Save Receipt'}
                </button>
              )}
              <button type="button" className="btn btn-secondary" onClick={() => void onClearCart()}>
                {isHe ? 'רוקן עגלה' : 'Clear Cart'}
              </button>
            </div>
          </div>
        )}

        {/* Empty State */}
        {items.length === 0 ? (
          <div className="state-panel">
            <div className="state-icon">
              <Icon name={list.type === 'tasks' ? 'tasks' : 'cart'} size={28} />
            </div>
            <h2 className="page-title">{isHe ? 'הרשימה ריקה ומוכנה להתחיל' : 'Your list is empty'}</h2>
            <p className="page-subtitle" style={{ maxWidth: 420 }}>
              {list.type === 'shopping'
                ? isHe
                  ? 'הוסף פריטים למעלה (למשל "2 חלב"), ייבא מתכון שלם או בקש מסוכן ה-AI לבנות עבורך סל שבועי.'
                  : 'Add items above, import a recipe, or ask your AI assistant to build a weekly list.'
                : isHe
                  ? 'הוסף משימות לבית עם תאריכי יעד ושיוך לבני המשפחה.'
                  : 'Add household tasks with due dates and family assignees.'}
            </p>
            <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap', justifyContent: 'center' }}>
              {list.type === 'shopping' ? (
                <>
                  <button
                    type="button"
                    className="btn btn-primary"
                    onClick={() => void onAddQuickItem('2 חלב תנובה 3%\nביצים L (תבנית 12)\nלחם אחיד פרוס\n1 ק״ג עגבניות\n1 ק״ג מלפפונים')}
                  >
                    <Icon name="plus" size={18} />
                    {isHe ? 'הוסף 5 מוצרי בסיס' : 'Add 5 Essentials'}
                  </button>
                  <button type="button" className="btn btn-secondary" onClick={onOpenRecipeModal}>
                    <Icon name="recipe" size={18} />
                    {isHe ? 'ייבא מתכון' : 'Import Recipe'}
                  </button>
                </>
              ) : (
                <button type="button" className="btn btn-primary" onClick={() => void onAddQuickItem('לשלם חשבון חשמל')}>
                  <Icon name="plus" size={18} />
                  {isHe ? 'הוסף משימה ראשונה' : 'Add First Task'}
                </button>
              )}
            </div>
          </div>
        ) : viewMode === 'receipt' && list.type === 'shopping' ? (
          /* ---------- STORE RECEIPT VIEW ---------- */
          <div className="receipt-paper">
            <div className="receipt-head">
              <div style={{ fontWeight: 700, fontSize: 'var(--text-title-s)' }}>{list.name}</div>
              <div style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)' }}>
                {isHe ? 'תצוגת קבלה · לחיצה על שורה מסמנת בעגלה' : 'Receipt View · Tap line to check off'}
              </div>
            </div>
            {filteredItems.map((it) => (
              <button
                key={it.id}
                type="button"
                className="receipt-line"
                style={{ opacity: it.checked ? 0.55 : 1, textDecoration: it.checked ? 'line-through' : 'none' }}
                onClick={() => void onToggleItem(it)}
              >
                <span style={{ fontWeight: 500 }}>{it.name}</span>
                <span className="num-ltr" style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)' }}>
                  ×{it.amount} {it.unit}
                </span>
                <span className="receipt-dots" />
                <span className="num-ltr" style={{ fontWeight: 700 }}>
                  ₪{(it.amount * it.price).toFixed(2)}
                </span>
              </button>
            ))}
            <div className="receipt-total-row">
              <span>{isHe ? 'סה״כ משוער' : 'Estimated Total'}</span>
              <span className="num-ltr">₪{(list.active_total + list.checked_total).toFixed(2)}</span>
            </div>
          </div>
        ) : (
          /* ---------- ROWS OR TILES VIEW (Grouped by Supermarket Aisle) ---------- */
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-5)' }}>
            {groupedActive.map(({ category, items: groupItems }) => {
              const isCollapsed = Boolean(collapsedCats[category.id]);
              return (
                <section
                  key={category.id}
                  className="category-group"
                  draggable={list.type === 'shopping'}
                  onDragStart={() => setDragCatId(category.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropCategory(category.id)}
                >
                  <button
                    type="button"
                    className={`cat-header style-${headerStyle}`}
                    style={{ '--cat-color': category.color } as React.CSSProperties}
                    onClick={() => setCollapsedCats((p) => ({ ...p, [category.id]: !p[category.id] }))}
                  >
                    <span className="cat-header-left">
                      <Icon name={category.icon || 'box'} size={20} />
                      <span>{isHe ? category.name_he : category.name_en}</span>
                      <span className="badge badge-neutral num-ltr">{groupItems.length}</span>
                    </span>
                    <Icon name="chevron-down" size={18} />
                  </button>

                  {!isCollapsed && (
                    viewMode === 'tiles' && list.type === 'shopping' ? (
                      <div className="tiles-grid">
                        {groupItems.map((it) => (
                          <div
                            key={it.id}
                            className={`tile-card ${selectedItemId === it.id ? 'is-selected' : ''}`}
                            style={{ '--cat-color': category.color } as React.CSSProperties}
                          >
                            <div className="tile-top">
                              <span className="tile-icon-badge" style={{ '--cat-color': category.color } as React.CSSProperties}>
                                <Icon name={category.icon || 'box'} size={20} />
                              </span>
                              <button
                                type="button"
                                className="check-btn"
                                style={{ width: 36, height: 36 }}
                                onClick={() => void onToggleItem(it)}
                                aria-label={`${isHe ? 'סמן' : 'Check'} ${it.name}`}
                              >
                                <span className="check-box" />
                              </button>
                            </div>
                            <div onClick={() => onSelectItem(it)} style={{ cursor: 'pointer' }}>
                              <div className="item-name" style={{ fontWeight: 700 }}>{it.name}</div>
                              {it.notes && <div className="truncate" style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)' }}>{it.notes}</div>}
                            </div>
                            <div className="tile-bottom">
                              <span className="badge badge-neutral"><span className="num-ltr">{it.amount}</span> {it.unit}</span>
                              {it.price > 0 && <span className="num-ltr" style={{ fontWeight: 700 }}>₪{(it.amount * it.price).toFixed(1)}</span>}
                            </div>
                          </div>
                        ))}
                      </div>
                    ) : (
                      <div className="rows-container">
                        {groupItems.map((it) => (
                          <div
                            key={it.id}
                            className={`item-row ${selectedItemId === it.id ? 'is-selected' : ''} ${dragItemId === it.id ? 'is-dragging' : ''}`}
                            style={{ '--cat-color': category.color } as React.CSSProperties}
                            draggable
                            onDragStart={(e) => {
                              e.stopPropagation();
                              setDragItemId(it.id);
                            }}
                            onDragOver={(e) => {
                              e.preventDefault();
                              e.stopPropagation();
                            }}
                            onDrop={(e) => {
                              e.stopPropagation();
                              handleDropItem(it.id);
                            }}
                          >
                            {bulkMode ? (
                              <button
                                type="button"
                                className="check-btn"
                                onClick={() => toggleBulkSelect(it.id)}
                                aria-label={`${isHe ? 'בחר' : 'Select'} ${it.name}`}
                              >
                                <span className={`check-box ${selectedBulkIds.includes(it.id) ? 'is-checked' : ''}`}>
                                  {selectedBulkIds.includes(it.id) && <Icon name="check" size={16} />}
                                </span>
                              </button>
                            ) : (
                              <button
                                type="button"
                                className="check-btn"
                                onClick={() => void onToggleItem(it)}
                                aria-label={`${isHe ? 'סמן בעגלה' : 'Check off'} ${it.name}`}
                              >
                                <span className="check-box" />
                              </button>
                            )}

                            <div className="item-main" onClick={() => onSelectItem(it)}>
                              <div className="item-title-line">
                                <span className="item-name">{it.name}</span>
                                {it.added_by_agent && (
                                  <span className="badge badge-primary" title={isHe ? `נוסף ע״י ${it.added_by_agent}` : `Added by ${it.added_by_agent}`}>
                                    <Icon name="bot" size={13} />
                                    AI
                                  </span>
                                )}
                                {it.tags?.map((t) => (
                                  <span key={t} className="badge badge-neutral">{t}</span>
                                ))}
                              </div>
                              {(it.notes || it.assignee || it.due_date) && (
                                <div className="item-meta">
                                  {it.notes && <span className="truncate" style={{ maxWidth: 260 }}>{it.notes}</span>}
                                  {it.assignee && (
                                    <span className="badge badge-neutral">
                                      <Icon name="users" size={12} />
                                      {it.assignee}
                                    </span>
                                  )}
                                  {it.due_date && (
                                    <span className={`badge ${isOverdue(it.due_date) ? 'badge-error' : 'badge-warning'} num-ltr`}>
                                      <Icon name="calendar" size={12} />
                                      {it.due_date}
                                    </span>
                                  )}
                                </div>
                              )}
                            </div>

                            <div className="item-end">
                              {list.type === 'shopping' && (
                                <div className="stepper" aria-label={isHe ? 'שינוי כמות' : 'Quantity'}>
                                  <button
                                    type="button"
                                    className="stepper-btn"
                                    onClick={() => void onUpdateAmount(it, it.amount <= 1 ? -0.5 : -1)}
                                    aria-label={isHe ? 'הקטן כמות' : 'Decrease'}
                                  >
                                    <Icon name="minus" size={14} />
                                  </button>
                                  <span className="stepper-val">
                                    <span className="num-ltr">{it.amount}</span> <small style={{ fontWeight: 400 }}>{it.unit}</small>
                                  </span>
                                  <button
                                    type="button"
                                    className="stepper-btn"
                                    onClick={() => void onUpdateAmount(it, it.amount < 1 ? 0.5 : 1)}
                                    aria-label={isHe ? 'הגדל כמות' : 'Increase'}
                                  >
                                    <Icon name="plus" size={14} />
                                  </button>
                                </div>
                              )}

                              {list.type === 'shopping' && it.price > 0 && (
                                <span className="item-price num-ltr">₪{(it.amount * it.price).toFixed(1)}</span>
                              )}

                              <button
                                type="button"
                                className={`icon-btn ${it.starred ? 'is-active' : ''}`}
                                style={{ width: 36, height: 36 }}
                                onClick={() => void onToggleStar(it)}
                                aria-label={isHe ? 'סמן כמועדף' : 'Toggle favorite'}
                              >
                                <Icon name={it.starred ? 'star-filled' : 'star'} size={18} />
                              </button>
                            </div>
                          </div>
                        ))}
                      </div>
                    )
                  )}
                </section>
              );
            })}
          </div>
        )}

        {/* In Your Cart / Completed Section (Signature AddIt Feature) */}
        {cartItems.length > 0 && viewMode !== 'receipt' && (
          <section className="cart-section" aria-label={isHe ? 'בעגלה' : 'In Your Cart'}>
            <div className="cart-header">
              <button
                type="button"
                className="btn btn-ghost"
                style={{ paddingInline: 0 }}
                onClick={() => setCartCollapsed((v) => !v)}
              >
                <Icon name={list.type === 'shopping' ? 'cart' : 'check'} size={20} />
                <span style={{ fontSize: 'var(--text-body)', fontWeight: 700, color: 'var(--color-text)' }}>
                  {list.type === 'shopping' ? (isHe ? 'בעגלה' : 'In Your Cart') : (isHe ? 'הושלמו' : 'Completed')}
                </span>
                <span className="badge badge-success num-ltr">{cartItems.length}</span>
                <Icon name="chevron-down" size={16} />
              </button>

              <div className="cart-actions">
                <button type="button" className="btn btn-secondary" onClick={() => void onReturnCart()}>
                  <Icon name="undo" size={16} />
                  <span>{isHe ? 'החזר לרשימה' : 'Return to List'}</span>
                </button>
                {list.type === 'shopping' && (
                  <button type="button" className="btn btn-secondary" onClick={() => void onSaveCartAsReceipt()}>
                    <Icon name="receipt" size={16} />
                    <span>{isHe ? 'שמור כקבלה' : 'Save Receipt'}</span>
                  </button>
                )}
                <button type="button" className="btn btn-danger" onClick={() => void onClearCart()}>
                  <Icon name="trash" size={16} />
                  <span>{isHe ? 'רוקן עגלה' : 'Clear Cart'}</span>
                </button>
              </div>
            </div>

            {!cartCollapsed && (
              <div className="rows-container">
                {cartItems.map((it) => {
                  const cat = catMap[it.category_id];
                  return (
                    <div
                      key={it.id}
                      className={`item-row is-checked ${selectedItemId === it.id ? 'is-selected' : ''}`}
                      style={{ '--cat-color': cat?.color || 'var(--color-border)' } as React.CSSProperties}
                    >
                      <button
                        type="button"
                        className="check-btn"
                        onClick={() => void onToggleItem(it)}
                        aria-label={`${isHe ? 'החזר לרשימה' : 'Uncheck'} ${it.name}`}
                      >
                        <span className="check-box is-checked">
                          <Icon name="check" size={16} />
                        </span>
                      </button>
                      <div className="item-main" onClick={() => onSelectItem(it)}>
                        <span className="item-name">{it.name}</span>
                      </div>
                      <div className="item-end">
                        {list.type === 'shopping' && (
                          <span className="badge badge-neutral num-ltr">
                            {it.amount} {it.unit}
                          </span>
                        )}
                        {list.type === 'shopping' && it.price > 0 && (
                          <span className="item-price num-ltr">₪{(it.amount * it.price).toFixed(1)}</span>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        )}
      </div>

      {/* AddIt Signature Bottom Summary Bar */}
      {list.type === 'shopping' && (
        <footer className="summary-footer">
          <div className="summary-stats">
            <div className="summary-stat">
              {isHe ? 'ברשימה:' : 'In List:'} <strong className="num-ltr">{list.active_count}</strong>
            </div>
            <div className="summary-stat">
              {isHe ? 'בעגלה:' : 'In Cart:'} <strong className="num-ltr">{list.checked_count}</strong>
            </div>
            <div className="summary-stat">
              {isHe ? 'סה״כ:' : 'Total:'}{' '}
              <strong className="num-ltr">₪{list.active_total.toFixed(2)}</strong>
            </div>
            <div className="summary-stat hide-sm">
              {isHe ? 'בעגלה:' : 'Cart:'}{' '}
              <strong className="num-ltr">₪{list.checked_total.toFixed(2)}</strong>
            </div>
          </div>
          <button
            type="button"
            className="btn btn-secondary hide-sm"
            onClick={onOpenPrices}
            style={{ background: 'var(--color-surface)', color: 'var(--color-text)' }}
          >
            <Icon name="prices" size={18} />
            <span>{isHe ? 'השווה מחירים ברשתות' : 'Compare Prices'}</span>
          </button>
        </footer>
      )}
    </div>
  );
}
