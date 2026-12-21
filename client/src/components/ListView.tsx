import React, { useEffect, useMemo, useRef, useState } from 'react';
import { api } from '../api';
import { getCategorySoftBg, getProductArt } from '../productVisual';
import type { CatalogItem, Category, HeaderStyle, Lang, ListItem, ShoppingList, ThemeMode, ViewMode } from '../types';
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
  theme: ThemeMode;
  onRetry: () => void;
  onBackToHome: () => void;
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
  theme,
  onRetry,
  onBackToHome,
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
  const [showQuickChips, setShowQuickChips] = useState(false);
  const [showTagsBar, setShowTagsBar] = useState(false);
  const [activeTag, setActiveTag] = useState<string | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [expandedQtyId, setExpandedQtyId] = useState<string | null>(null);
  const [collapsedCats, setCollapsedCats] = useState<Record<string, boolean>>({});
  const [cartCollapsed, setCartCollapsed] = useState(false);
  const [bulkMode, setBulkMode] = useState(false);
  const [selectedBulkIds, setSelectedBulkIds] = useState<string[]>([]);
  const [dragItemId, setDragItemId] = useState<string | null>(null);
  const [dragCatId, setDragCatId] = useState<string | null>(null);
  const composerRef = useRef<HTMLDivElement>(null);
  const cartRef = useRef<HTMLElement>(null);

  const isHe = lang === 'he';
  const isDark = theme === 'dark';

  useEffect(() => {
    const q = composerText.trim();
    if (!q || list?.type === 'tasks') {
      setSuggestions([]);
      return;
    }
    const timer = setTimeout(() => {
      api.searchCatalog(q, 6).then((r) => setSuggestions(r.items)).catch(() => {});
    }, 100);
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
    return items.filter((it) => (!activeTag ? true : Boolean(it.tags?.includes(activeTag))));
  }, [items, activeTag]);

  const activeItems = useMemo(() => filteredItems.filter((i) => !i.checked), [filteredItems]);
  const cartItems = useMemo(() => filteredItems.filter((i) => i.checked), [filteredItems]);

  const groupedActive = useMemo(() => {
    const map = new Map<string, ListItem[]>();
    for (const it of activeItems) {
      const cid = catMap[it.category_id] ? it.category_id : 'other';
      if (!map.has(cid)) map.set(cid, []);
      map.get(cid)!.push(it);
    }
    return categories
      .filter((c) => map.has(c.id))
      .map((c) => ({ category: c, items: map.get(c.id)! }));
  }, [activeItems, categories, catMap]);

  const totalCount = items.length;
  const doneCount = items.filter((i) => i.checked).length;
  const pctDone = totalCount > 0 ? Math.round((doneCount / totalCount) * 100) : 0;

  async function submitComposer(e: React.FormEvent) {
    e.preventDefault();
    if (!composerText.trim()) return;
    const val = composerText.trim();
    setComposerText('');
    setDropdownOpen(false);
    await onAddQuickItem(val);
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

  function formatDueLabel(due: string | null) {
    if (!due) return null;
    const today = new Date().toISOString().slice(0, 10);
    const tomorrow = new Date(Date.now() + 86400000).toISOString().slice(0, 10);
    if (due === today) return { label: isHe ? 'היום' : 'Today', tone: 'badge-success' };
    if (due === tomorrow) return { label: isHe ? 'מחר' : 'Tomorrow', tone: 'badge-warning' };
    if (due < today) return { label: due, tone: 'badge-error' };
    return { label: due, tone: 'badge-neutral' };
  }

  if (loading && !list) {
    return (
      <div className="main-pane">
        <div className="content-container">
          <div className="skeleton-line" style={{ height: 64 }} />
          <div className="skeleton-line" />
          <div className="skeleton-line" />
          <div className="skeleton-line" />
        </div>
      </div>
    );
  }

  if (error) {
    return (
      <div className="main-pane">
        <div className="content-container">
          <div className="state-panel">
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
  const isTasks = list.type === 'tasks';
  const memberNames = list.members.map((m) => m.name).join(', ');

  // Task List split exactly like real AddIt (screen_3.jpg & play_2.png)
  const starredTasks = activeItems.filter((i) => i.starred);
  const regularTasks = activeItems.filter((i) => !i.starred);
  const todayIso = new Date().toISOString().slice(0, 10);
  const todayTasksCount = activeItems.filter((i) => i.due_date === todayIso).length;

  const taskCirc = 2 * Math.PI * 16;
  const taskDash = taskCirc * (1 - pctDone / 100);

  return (
    <div className="main-pane">
      {/* ============================================================
          AUTHENTIC ADDIT DEEP NAVY TOP HEADER
          (Curved for Tasks like screen_3.jpg, sleek full bar for Shopping like play_5.png)
         ============================================================ */}
      <header className={isTasks ? 'addit-curved-header' : 'addit-shopping-header'}>
        <div className="addit-bar-top">
          <div className="addit-header-title-wrap">
            <button
              type="button"
              className="addit-header-btn"
              onClick={onBackToHome}
              aria-label={isHe ? 'חזרה לרשימות שלי' : 'Back to My Lists'}
              title={isHe ? 'הרשימות שלי' : 'My Lists'}
            >
              <Icon name={isHe ? 'chevron-right' : 'chevron-left'} size={22} />
            </button>

            <div className="truncate">
              <div style={{ display: 'flex', alignItems: 'center', gap: 6 }}>
                <h1 className="addit-header-title truncate">{list.name}</h1>
                <span className="addit-header-dot" style={{ background: isTasks ? '#E5B95C' : '#4CC08C' }} />
              </div>
              <div className="addit-header-sub">
                <div className="avatar-stack">
                  {list.members.slice(0, 3).map((m) => (
                    <span
                      key={m.id}
                      className="addit-mini-avatar"
                      style={{ background: m.color, borderColor: 'var(--color-header-bg)' }}
                    >
                      {m.name.slice(0, 1)}
                    </span>
                  ))}
                </div>
                <span className="truncate">{memberNames}</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 2, position: 'relative' }}>
            <button
              type="button"
              className="addit-header-btn"
              onClick={onOpenAiDrawer}
              title={isHe ? 'עוזר AddIt AI' : 'AddIt AI'}
              aria-label={isHe ? 'עוזר AI' : 'AI Assistant'}
            >
              <Icon name="sparkles" size={20} />
            </button>
            <button
              type="button"
              className="addit-header-btn"
              onClick={onOpenShareModal}
              title={isHe ? 'שיתוף והיסטוריה' : 'Share & History'}
              aria-label={isHe ? 'שיתוף והיסטוריה' : 'Share & History'}
            >
              <Icon name="cloud-check" size={20} />
            </button>
            <button
              type="button"
              className="addit-header-btn"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label={isHe ? 'תפריט תצוגה ואפשרויות' : 'More options'}
              aria-expanded={menuOpen}
            >
              <Icon name="more-vertical" size={20} />
            </button>

            {menuOpen && (
              <div className="addit-dropdown-menu" onMouseLeave={() => setMenuOpen(false)}>
                {!isTasks && (
                  <>
                    <div className="sb-section-title" style={{ padding: '4px 10px' }}>
                      {isHe ? 'סגנון תצוגה' : 'List Layout'}
                    </div>
                    {(['rows', 'tiles', 'receipt'] as ViewMode[]).map((vm) => (
                      <button
                        key={vm}
                        type="button"
                        className={`sb-nav-item ${viewMode === vm ? 'is-active' : ''}`}
                        onClick={() => {
                          void onUpdateListMeta({ view_mode: vm });
                          setMenuOpen(false);
                        }}
                      >
                        <Icon name={vm} size={18} />
                        <span>
                          {vm === 'rows' ? (isHe ? 'תצוגת שורות' : 'Classic Rows') : vm === 'tiles' ? (isHe ? 'אריחים עם תמונות' : 'Picture Tiles') : (isHe ? 'תצוגת קבלה' : 'Store Receipt')}
                        </span>
                      </button>
                    ))}
                    <div className="sb-section-title" style={{ padding: '8px 10px 4px', borderTop: 'var(--border-flat)' }}>
                      {isHe ? 'כותרות מחלקות' : 'Category Headers'}
                    </div>
                    {(['classic', 'band', 'bold'] as HeaderStyle[]).map((hs) => (
                      <button
                        key={hs}
                        type="button"
                        className={`sb-nav-item ${headerStyle === hs ? 'is-active' : ''}`}
                        onClick={() => {
                          void onUpdateListMeta({ header_style: hs });
                          setMenuOpen(false);
                        }}
                      >
                        <Icon name="sliders" size={18} />
                        <span>
                          {hs === 'classic' ? (isHe ? 'קלאסי (AddIt)' : 'Classic') : hs === 'band' ? (isHe ? 'רצועה רכה' : 'Soft Band') : (isHe ? 'מודגש' : 'Bold')}
                        </span>
                      </button>
                    ))}
                  </>
                )}
                <div style={{ borderTop: 'var(--border-flat)', marginTop: 4, paddingTop: 4 }}>
                  <button
                    type="button"
                    className="sb-nav-item"
                    onClick={() => {
                      setBulkMode((v) => !v);
                      setSelectedBulkIds([]);
                      setMenuOpen(false);
                    }}
                  >
                    <Icon name="checklist" size={18} />
                    <span>{bulkMode ? (isHe ? 'סיום בחירה מרובה' : 'Exit Multi-Select') : (isHe ? 'בחירה מרובה' : 'Multi-Select')}</span>
                  </button>
                  {!isTasks && (
                    <button
                      type="button"
                      className="sb-nav-item"
                      onClick={() => {
                        setMenuOpen(false);
                        onOpenPrices();
                      }}
                    >
                      <Icon name="prices" size={18} />
                      <span>{isHe ? 'השוואת מחירים בסופרים' : 'Compare Prices'}</span>
                    </button>
                  )}
                  <button
                    type="button"
                    className="sb-nav-item"
                    onClick={() => {
                      setMenuOpen(false);
                      onOpenShareModal();
                    }}
                  >
                    <Icon name="share" size={18} />
                    <span>{isHe ? 'שיתוף והיסטוריה' : 'Share & History'}</span>
                  </button>
                </div>
              </div>
            )}
          </div>
        </div>

        {/* Task List Header Progress Row (exact match to screen_3.jpg & play_2.png) */}
        {isTasks && (
          <div className="addit-task-header-bottom">
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
              <div className="addit-list-ring" style={{ width: 40, height: 40 }}>
                <svg width="40" height="40" viewBox="0 0 40 40">
                  <circle cx="20" cy="20" r="16" strokeWidth="3.2" stroke="rgba(255,255,255,0.22)" fill="none" />
                  <circle
                    cx="20"
                    cy="20"
                    r="16"
                    strokeWidth="3.2"
                    stroke="#4CC08C"
                    fill="none"
                    strokeLinecap="round"
                    strokeDasharray={taskCirc}
                    strokeDashoffset={taskDash}
                  />
                </svg>
                <span className="num-ltr" style={{ position: 'absolute', fontSize: 12, fontWeight: 700, color: '#FFFFFF' }}>
                  {pctDone}%
                </span>
              </div>
              <span style={{ fontSize: 'var(--text-second)', color: 'var(--color-header-muted)' }}>
                {isHe ? `${doneCount} מתוך ${totalCount} משימות` : `${doneCount} of ${totalCount} tasks`}
              </span>
            </div>

            {todayTasksCount > 0 && (
              <span className="addit-header-pill">
                <span className="sb-sync-dot" />
                <span>{isHe ? `היום ${todayTasksCount}` : `Today ${todayTasksCount}`}</span>
              </span>
            )}
          </div>
        )}
      </header>

      {/* ============================================================
          AUTHENTIC ADDIT FLOATING WHITE QUICK-ADD BAR (play_5.png)
         ============================================================ */}
      <div className="addit-composer-shell" ref={composerRef}>
        <form className={`addit-composer-box ${isTasks ? 'is-task-pill' : ''}`} onSubmit={submitComposer}>
          <button
            type="submit"
            className={`addit-plus-square ${composerText.trim() ? 'is-ready' : ''}`}
            aria-label={isHe ? 'הוסף פריט' : 'Add item'}
          >
            <Icon name="plus" size={20} />
          </button>

          <input
            className="composer-input"
            value={composerText}
            onFocus={() => setDropdownOpen(true)}
            onChange={(e) => { setComposerText(e.target.value); setDropdownOpen(true); }}
            placeholder={
              isTasks
                ? isHe ? 'להשקות את הצמחים...' : 'Add a task...'
                : isHe ? 'אבוקדו, לחם מחמצת... (נסו "2 ליטר חלב")' : 'Avocado, 2L milk...'
            }
            aria-label={isHe ? 'הוסף פריט לרשימה' : 'Add item'}
          />

          {!isTasks && (
            <div style={{ display: 'flex', alignItems: 'center', gap: 2 }}>
              <button
                type="button"
                className={`icon-btn ${showTagsBar ? 'is-active' : ''}`}
                style={{ width: 38, height: 38 }}
                onClick={() => setShowTagsBar((v) => !v)}
                title={isHe ? 'סינון לפי תגיות ותצוגה' : 'Tags & Layout'}
                aria-label={isHe ? 'תגיות' : 'Tags'}
              >
                <Icon name="tag" size={19} />
              </button>
              <button
                type="button"
                className={`icon-btn ${showQuickChips ? 'is-active' : ''}`}
                style={{ width: 38, height: 38 }}
                onClick={() => setShowQuickChips((v) => !v)}
                title={isHe ? 'קנית לאחרונה' : 'Recent items'}
                aria-label={isHe ? 'מוצרים אחרונים' : 'Recent items'}
              >
                <Icon name="clock" size={19} />
              </button>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 38, height: 38 }}
                onClick={onOpenRecipeModal}
                title={isHe ? 'ייבוא מתכון / הדבקת רשימה' : 'Import recipe / paste'}
                aria-label={isHe ? 'מתכונים' : 'Recipes'}
              >
                <Icon name="basket" size={19} />
              </button>
            </div>
          )}
        </form>

        {/* Instant Israeli Catalog Autocomplete Dropdown */}
        {dropdownOpen && suggestions.length > 0 && (
          <div className="composer-dropdown" role="listbox">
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
                    <span className="addit-product-art" aria-hidden="true">{getProductArt(sug.name, sug.category)}</span>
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

      {/* Expandable Recent Items Chips */}
      {showQuickChips && !isTasks && (
        <div className="quick-chips-bar" style={{ marginBottom: 'var(--space-2)' }}>
          {recentItems.slice(0, 10).map((rec) => (
            <button key={rec.name} type="button" className="quick-chip" onClick={() => void onAddQuickItem(rec.name)}>
              <span aria-hidden="true">{getProductArt(rec.name, rec.category_id)}</span>
              <span>{rec.name}</span>
            </button>
          ))}
          <button type="button" className="quick-chip" onClick={onOpenBarcodeModal}>
            <Icon name="barcode" size={14} />
            <span>{isHe ? 'סריקת ברקוד' : 'Barcode'}</span>
          </button>
        </div>
      )}

      {/* Expandable Tag & Quick Layout Switcher */}
      {showTagsBar && !isTasks && (
        <div style={{ maxWidth: 820, width: '100%', margin: '0 auto var(--space-2)', padding: '0 var(--space-4)', display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
          <div className="segmented">
            <button type="button" className={`seg-btn ${viewMode === 'rows' ? 'is-active' : ''}`} onClick={() => void onUpdateListMeta({ view_mode: 'rows' })}>
              <Icon name="rows" size={15} /><span>{isHe ? 'שורות' : 'Rows'}</span>
            </button>
            <button type="button" className={`seg-btn ${viewMode === 'tiles' ? 'is-active' : ''}`} onClick={() => void onUpdateListMeta({ view_mode: 'tiles' })}>
              <Icon name="tiles" size={15} /><span>{isHe ? 'אריחים' : 'Tiles'}</span>
            </button>
            <button type="button" className={`seg-btn ${viewMode === 'receipt' ? 'is-active' : ''}`} onClick={() => void onUpdateListMeta({ view_mode: 'receipt' })}>
              <Icon name="receipt" size={15} /><span>{isHe ? 'קבלה' : 'Receipt'}</span>
            </button>
          </div>
          {allTags.length > 0 && (
            <div className="filter-strip">
              <button type="button" className={`tag-pill ${activeTag === null ? 'is-active' : ''}`} onClick={() => setActiveTag(null)}>
                {isHe ? 'הכל' : 'All'}
              </button>
              {allTags.map((t) => (
                <button key={t} type="button" className={`tag-pill ${activeTag === t ? 'is-active' : ''}`} onClick={() => setActiveTag(activeTag === t ? null : t)}>
                  {t}
                </button>
              ))}
            </div>
          )}
        </div>
      )}

      {/* Bulk Select Bar */}
      {bulkMode && (
        <div className="bulk-bar" style={{ maxWidth: 788, margin: '0 auto var(--space-3)', width: 'calc(100% - 32px)' }}>
          <strong>{isHe ? `נבחרו ${selectedBulkIds.length}` : `${selectedBulkIds.length} selected`}</strong>
          <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
            <button
              type="button"
              className="btn btn-secondary"
              disabled={!selectedBulkIds.length}
              onClick={async () => {
                await onBulkAction(selectedBulkIds, 'check');
                setSelectedBulkIds([]);
                setBulkMode(false);
              }}
            >
              {isHe ? 'סמן בסל' : 'Check'}
            </button>
            {allLists.length > 1 && (
              <select
                className="select"
                style={{ width: 'auto', minHeight: 'var(--tap-min)' }}
                defaultValue=""
                disabled={!selectedBulkIds.length}
                onChange={async (e) => {
                  if (!e.target.value) return;
                  await onBulkAction(selectedBulkIds, 'move_list', { target_list_id: e.target.value });
                  setSelectedBulkIds([]);
                  setBulkMode(false);
                }}
              >
                <option value="" disabled>{isHe ? 'העבר לרשימה...' : 'Move to...'}</option>
                {allLists.filter((l) => l.id !== list.id).map((l) => (
                  <option key={l.id} value={l.id}>{l.name}</option>
                ))}
              </select>
            )}
            <button
              type="button"
              className="btn btn-danger"
              disabled={!selectedBulkIds.length}
              onClick={async () => {
                await onBulkAction(selectedBulkIds, 'delete');
                setSelectedBulkIds([]);
                setBulkMode(false);
              }}
            >
              {isHe ? 'מחק' : 'Delete'}
            </button>
          </div>
        </div>
      )}

      {/* ============================================================
          MAIN LIST CANVAS
         ============================================================ */}
      <div className="addit-list-canvas">
        {items.length === 0 ? (
          <div className="state-panel">
            <div className="state-icon">
              <Icon name={isTasks ? 'tasks' : 'cart'} size={26} />
            </div>
            <h2 className="page-title">{isHe ? 'הרשימה ריקה ומוכנה' : 'List is empty'}</h2>
            <p className="page-subtitle">
              {isTasks
                ? isHe ? 'הוסיפו משימות לבית וסמנו בכוכב את מה שחשוב.' : 'Add tasks and star the important ones.'
                : isHe ? 'הוסיפו מוצרים למעלה — כל מוצר ייכנס אוטומטית למחלקה הנכונה בסופר.' : 'Add products above — auto-sorted by supermarket aisle.'}
            </p>
            {!isTasks && (
              <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap', justifyContent: 'center' }}>
                <button
                  type="button"
                  className="btn btn-primary"
                  onClick={() => void onAddQuickItem('2 חלב תנובה 3%\nביצים L (תבנית 12)\nקוטג׳ תנובה 5%\nעגבניות\nמלפפונים')}
                >
                  {isHe ? 'הוסף 5 מוצרי בסיס' : 'Add 5 Essentials'}
                </button>
                <button type="button" className="btn btn-secondary" onClick={onOpenRecipeModal}>
                  {isHe ? 'ייבא מתכון' : 'Import Recipe'}
                </button>
              </div>
            )}
          </div>
        ) : isTasks ? (
          /* ---------- OFFICIAL ADDIT TASK LIST (Starred / To Do / Completed) ---------- */
          <>
            {starredTasks.length > 0 && (
              <section>
                <div className="addit-cat-header">
                  <span className="addit-cat-header-main" style={{ color: 'var(--color-warning)' }}>
                    <Icon name="star-filled" size={18} />
                    <span className="addit-cat-name">{isHe ? 'מועדפים' : 'Starred'}</span>
                    <span className="badge badge-neutral num-ltr">{starredTasks.length}</span>
                  </span>
                </div>
                <div className="addit-task-card">
                  {starredTasks.map((t) => {
                    const due = formatDueLabel(t.due_date);
                    return (
                      <div key={t.id} className={`addit-task-row ${selectedItemId === t.id ? 'is-selected' : ''}`}>
                        <button type="button" className="check-btn" onClick={() => void onToggleItem(t)} aria-label={t.name}>
                          <span className="addit-task-circle is-starred" />
                        </button>
                        <div className="item-main" onClick={() => onSelectItem(t)}>
                          <div className="item-name">{t.name}</div>
                          {due && (
                            <div style={{ marginTop: 4 }}>
                              <span className={`badge ${due.tone}`}>
                                <Icon name="calendar" size={12} />
                                {due.label}
                              </span>
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ color: 'var(--color-warning)', width: 36, height: 36 }}
                          onClick={() => void onToggleStar(t)}
                          aria-label={isHe ? 'הסר מועדף' : 'Unstar'}
                        >
                          <Icon name="star-filled" size={18} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {regularTasks.length > 0 && (
              <section>
                <div className="addit-cat-header">
                  <span className="addit-cat-header-main">
                    <Icon name="rows" size={18} />
                    <span className="addit-cat-name">{isHe ? 'לביצוע' : 'To Do'}</span>
                    <span className="badge badge-neutral num-ltr">{regularTasks.length}</span>
                  </span>
                </div>
                <div className="addit-task-card">
                  {regularTasks.map((t) => {
                    const due = formatDueLabel(t.due_date);
                    return (
                      <div key={t.id} className={`addit-task-row ${selectedItemId === t.id ? 'is-selected' : ''}`}>
                        <button type="button" className="check-btn" onClick={() => void onToggleItem(t)} aria-label={t.name}>
                          <span className="addit-task-circle" />
                        </button>
                        <div className="item-main" onClick={() => onSelectItem(t)}>
                          <div className="item-name">{t.name}</div>
                          {(due || t.assignee) && (
                            <div className="item-meta" style={{ marginTop: 4 }}>
                              {due && (
                                <span className={`badge ${due.tone}`}>
                                  <Icon name="calendar" size={12} />
                                  {due.label}
                                </span>
                              )}
                              {t.assignee && <span className="badge badge-neutral">{t.assignee}</span>}
                            </div>
                          )}
                        </div>
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 36, height: 36 }}
                          onClick={() => onSelectItem(t)}
                          aria-label={isHe ? 'תאריך יעד' : 'Set due date'}
                        >
                          <Icon name="calendar" size={17} />
                        </button>
                        <button
                          type="button"
                          className="icon-btn"
                          style={{ width: 36, height: 36 }}
                          onClick={() => void onToggleStar(t)}
                          aria-label={isHe ? 'סמן כמועדף' : 'Star'}
                        >
                          <Icon name="star" size={18} />
                        </button>
                      </div>
                    );
                  })}
                </div>
              </section>
            )}

            {cartItems.length > 0 && (
              <section>
                <div className="cart-header">
                  <span className="addit-cat-header-main" style={{ color: 'var(--color-success)' }}>
                    <Icon name="check" size={18} />
                    <span className="addit-cat-name">{isHe ? 'הושלמו' : 'Completed'}</span>
                    <span className="badge badge-neutral num-ltr">{cartItems.length}</span>
                  </span>
                  <div className="cart-actions">
                    <button type="button" className="btn btn-secondary" style={{ minHeight: 36, padding: '0 12px' }} onClick={() => void onReturnCart()}>
                      <Icon name="undo" size={15} />
                      <span>{isHe ? 'אפס' : 'Reset'}</span>
                    </button>
                    <button type="button" className="btn btn-danger" style={{ minHeight: 36, padding: '0 12px' }} onClick={() => void onClearCart()}>
                      <Icon name="trash" size={15} />
                      <span>{isHe ? 'מחק' : 'Clear'}</span>
                    </button>
                  </div>
                </div>
                <div className="addit-task-card" style={{ marginTop: 'var(--space-2)' }}>
                  {cartItems.map((t) => (
                    <div key={t.id} className="addit-task-row is-checked">
                      <button type="button" className="check-btn" onClick={() => void onToggleItem(t)} aria-label={t.name}>
                        <span className="addit-task-circle is-checked">
                          <Icon name="check" size={14} />
                        </span>
                      </button>
                      <div className="item-main" onClick={() => onSelectItem(t)}>
                        <span className="item-name">{t.name}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : viewMode === 'receipt' ? (
          /* ---------- STORE RECEIPT VIEW ---------- */
          <div className="receipt-paper">
            <div className="receipt-head">
              <div style={{ fontWeight: 700, fontSize: 'var(--text-title-s)' }}>{list.name}</div>
              <div style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)' }}>
                {isHe ? 'תצוגת קבלה · לחיצה על מוצר מסמנת בסל' : 'Receipt View'}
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
                <span aria-hidden="true">{getProductArt(it.name, it.category_id)}</span>
                <span style={{ fontWeight: 500 }}>{it.name}</span>
                <span style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)' }}>
                  <span className="num-ltr">{it.amount}</span> {it.unit}
                </span>
                <span className="receipt-dots" />
                <span className="num-ltr" style={{ fontWeight: 700 }}>₪{(it.amount * it.price).toFixed(2)}</span>
              </button>
            ))}
            <div className="receipt-total-row">
              <span>{isHe ? 'סה״כ משוער' : 'Estimated Total'}</span>
              <span className="num-ltr">₪{(list.active_total + list.checked_total).toFixed(2)}</span>
            </div>
          </div>
        ) : (
          /* ---------- OFFICIAL ADDIT SHOPPING LIST (Rows OR 3-Col Picture Tiles) ---------- */
          <>
            {groupedActive.map(({ category, items: groupItems }) => {
              const isCollapsed = Boolean(collapsedCats[category.id]);
              return (
                <section
                  key={category.id}
                  className="addit-cat-group"
                  draggable
                  onDragStart={() => setDragCatId(category.id)}
                  onDragOver={(e) => e.preventDefault()}
                  onDrop={() => handleDropCategory(category.id)}
                >
                  <button
                    type="button"
                    className={`addit-cat-header style-${headerStyle}`}
                    style={{ '--cat-color': category.color } as React.CSSProperties}
                    onClick={() => setCollapsedCats((p) => ({ ...p, [category.id]: !p[category.id] }))}
                  >
                    <span className="addit-cat-header-main">
                      <span
                        className="addit-cat-icon-box"
                        style={{ background: getCategorySoftBg(category.color, isDark), color: category.color }}
                      >
                        <Icon name={category.icon || 'box'} size={17} />
                      </span>
                      <span className="addit-cat-title-stack">
                        <span className="addit-cat-name">{isHe ? category.name_he : category.name_en}</span>
                        <span className="addit-cat-underline" style={{ '--cat-color': category.color } as React.CSSProperties} />
                      </span>
                    </span>
                    <span style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)', fontWeight: 700 }} className="num-ltr">
                      {groupItems.length}
                    </span>
                  </button>

                  {!isCollapsed && (
                    viewMode === 'tiles' ? (
                      /* Exact AddIt 3-column Picture Tiles (play_8.png) */
                      <div className="addit-tiles-grid">
                        {groupItems.map((it) => (
                          <div
                            key={it.id}
                            className="addit-tile-card"
                            onClick={() => void onToggleItem(it)}
                          >
                            <button
                              type="button"
                              className="addit-tile-info-btn"
                              onClick={(e) => {
                                e.stopPropagation();
                                onSelectItem(it);
                              }}
                              aria-label={`${isHe ? 'פרטים' : 'Info'} ${it.name}`}
                            >
                              <Icon name="info" size={16} />
                            </button>
                            <span className="addit-tile-qty-pill">
                              <span className="num-ltr">{it.amount}</span> {it.unit}
                            </span>
                            <span className="addit-tile-art" aria-hidden="true">
                              {getProductArt(it.name, it.category_id)}
                            </span>
                            <span className="addit-tile-name">{it.name}</span>
                          </div>
                        ))}
                      </div>
                    ) : (
                      /* Exact AddIt Edge-to-Edge White Strips (screen_1.jpg & play_5.png & play_7.png) */
                      <div className="addit-rows-strip">
                        {groupItems.map((it) => {
                          const qtyExpanded = expandedQtyId === it.id;
                          return (
                            <div
                              key={it.id}
                              className={`addit-item-row ${selectedItemId === it.id ? 'is-selected' : ''}`}
                              style={{ '--cat-color': category.color } as React.CSSProperties}
                              draggable
                              onDragStart={(e) => { e.stopPropagation(); setDragItemId(it.id); }}
                              onDragOver={(e) => { e.preventDefault(); e.stopPropagation(); }}
                              onDrop={(e) => { e.stopPropagation(); handleDropItem(it.id); }}
                            >
                              {bulkMode ? (
                                <button
                                  type="button"
                                  className="check-btn"
                                  onClick={() => setSelectedBulkIds((p) => (p.includes(it.id) ? p.filter((x) => x !== it.id) : [...p, it.id]))}
                                  aria-label={it.name}
                                >
                                  <span className={`check-box ${selectedBulkIds.includes(it.id) ? 'is-checked' : ''}`}>
                                    {selectedBulkIds.includes(it.id) && <Icon name="check" size={15} />}
                                  </span>
                                </button>
                              ) : (
                                <button
                                  type="button"
                                  className="check-btn"
                                  onClick={() => void onToggleItem(it)}
                                  aria-label={`${isHe ? 'סמן בסל' : 'Check off'} ${it.name}`}
                                >
                                  <span className="check-box" />
                                </button>
                              )}

                              <div className="item-main" onClick={() => onSelectItem(it)}>
                                <div className="item-title-line">
                                  <span className="item-name">{it.name}</span>
                                  {it.added_by_agent && (
                                    <span className="badge badge-primary" title={it.added_by_agent}>
                                      <Icon name="bot" size={12} />
                                      AI
                                    </span>
                                  )}
                                </div>
                                {it.notes && (
                                  <div className="item-meta truncate">{it.notes}</div>
                                )}
                              </div>

                              <div className="item-end">
                                {qtyExpanded ? (
                                  <div className="stepper" onMouseLeave={() => setExpandedQtyId(null)}>
                                    <button type="button" className="stepper-btn" onClick={() => void onUpdateAmount(it, it.amount <= 1 ? -0.5 : -1)} aria-label="-">
                                      <Icon name="minus" size={13} />
                                    </button>
                                    <span className="stepper-val">
                                      <span className="num-ltr">{it.amount}</span> {it.unit}
                                    </span>
                                    <button type="button" className="stepper-btn" onClick={() => void onUpdateAmount(it, it.amount < 1 ? 0.5 : 1)} aria-label="+">
                                      <Icon name="plus" size={13} />
                                    </button>
                                  </div>
                                ) : (
                                  <button
                                    type="button"
                                    className="addit-qty-pill"
                                    onClick={() => setExpandedQtyId(it.id)}
                                    title={isHe ? 'לחץ לשינוי כמות' : 'Tap to adjust quantity'}
                                  >
                                    <span className="num-ltr">{it.amount}</span>
                                    <span>{it.unit}</span>
                                  </button>
                                )}

                                <span
                                  className="addit-product-art"
                                  aria-hidden="true"
                                  onClick={() => onSelectItem(it)}
                                  style={{ cursor: 'pointer' }}
                                >
                                  {getProductArt(it.name, it.category_id)}
                                </span>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )
                  )}
                </section>
              );
            })}

            {/* In Your Cart Section */}
            {cartItems.length > 0 && (
              <section className="cart-section" ref={cartRef}>
                <div className="cart-header">
                  <button
                    type="button"
                    className="btn btn-ghost"
                    style={{ paddingInline: 0 }}
                    onClick={() => setCartCollapsed((v) => !v)}
                  >
                    <Icon name="cart" size={19} />
                    <span style={{ fontWeight: 700, color: 'var(--color-text)' }}>{isHe ? 'בסל' : 'In Your Cart'}</span>
                    <span className="badge badge-success num-ltr">{cartItems.length}</span>
                    <Icon name="chevron-down" size={16} />
                  </button>

                  <div className="cart-actions">
                    <button type="button" className="btn btn-secondary" style={{ minHeight: 36, padding: '0 12px' }} onClick={() => void onReturnCart()}>
                      <Icon name="undo" size={15} />
                      <span>{isHe ? 'החזר לרשימה' : 'Return'}</span>
                    </button>
                    <button type="button" className="btn btn-secondary" style={{ minHeight: 36, padding: '0 12px' }} onClick={() => void onSaveCartAsReceipt()}>
                      <Icon name="receipt" size={15} />
                      <span>{isHe ? 'שמור קבלה' : 'Receipt'}</span>
                    </button>
                    <button type="button" className="btn btn-danger" style={{ minHeight: 36, padding: '0 12px' }} onClick={() => void onClearCart()}>
                      <Icon name="trash" size={15} />
                      <span>{isHe ? 'רוקן סל' : 'Clear'}</span>
                    </button>
                  </div>
                </div>

                {!cartCollapsed && (
                  <div className="addit-rows-strip">
                    {cartItems.map((it) => (
                      <div
                        key={it.id}
                        className="addit-item-row is-checked"
                        style={{ '--cat-color': 'var(--color-success)' } as React.CSSProperties}
                      >
                        <button type="button" className="check-btn" onClick={() => void onToggleItem(it)} aria-label={it.name}>
                          <span className="check-box is-checked">
                            <Icon name="check" size={15} />
                          </span>
                        </button>
                        <div className="item-main" onClick={() => onSelectItem(it)}>
                          <span className="item-name">{it.name}</span>
                        </div>
                        <div className="item-end">
                          <span className="addit-qty-pill">
                            <span className="num-ltr">{it.amount}</span> {it.unit}
                          </span>
                          <span className="addit-product-art" aria-hidden="true">
                            {getProductArt(it.name, it.category_id)}
                          </span>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            )}
          </>
        )}
      </div>

      {/* ============================================================
          AUTHENTIC ADDIT FLOATING NAVY BOTTOM PROGRESS CAPSULE (screen_1.jpg)
         ============================================================ */}
      {!isTasks && (
        <div className="addit-bottom-capsule-wrap">
          <div className="addit-bottom-capsule">
            <div className="addit-bottom-capsule-fill" style={{ width: `${pctDone}%` }} />
            <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
              <span>
                {isHe ? 'לקנות' : 'To buy'} <span className="num-ltr">{list.active_count}</span>
              </span>
              <span style={{ opacity: 0.4 }}>|</span>
              <span className="num-ltr" style={{ color: 'var(--color-header-muted)', fontWeight: 500 }}>
                ₪{list.active_total.toFixed(2)}
              </span>
            </div>
            <button
              type="button"
              onClick={() => cartRef.current?.scrollIntoView({ behavior: 'smooth' })}
              style={{ border: 'none', background: 'transparent', color: 'inherit', fontWeight: 700, display: 'inline-flex', alignItems: 'center', gap: 6 }}
            >
              <span>
                {isHe ? 'בסל' : 'In cart'} <span className="num-ltr">{list.checked_count}</span>
              </span>
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
