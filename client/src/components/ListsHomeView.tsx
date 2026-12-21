// Authentic AddIt Home Screen ("הרשימות שלי") — 1:1 Match to Screenshots 5, 6, 8
import React, { useEffect, useRef, useState } from 'react';
import type { Lang, ListType, ShoppingList } from '../types';
import { Icon } from './Icons';

interface ListsHomeViewProps {
  lists: ShoppingList[];
  lang: Lang;
  onOpenSidebar: () => void;
  onOpenPrices: () => void;
  onSyncNow: () => Promise<void>;
  onSelectList: (id: string) => void;
  onCreateList: (name: string, type: ListType) => Promise<void>;
  onDuplicateList: (list: ShoppingList) => Promise<void>;
  onRenameList: (id: string, name: string, color: string) => Promise<void>;
  onDeleteList: (id: string) => Promise<void>;
  onOpenShareForList: (id: string) => void;
}

type HomeViewMode = 'grid' | 'list';

const RING_PALETTE = ['#B84B2A', '#C29B27', '#5B6ABF', '#2A7B5B', '#7C4DFF', '#C0446C'];

function getRingColor(lst: ShoppingList, idx: number) {
  if (lst.color && lst.color !== '#0E2A47' && lst.color !== '#0D253E') return lst.color;
  return RING_PALETTE[idx % RING_PALETTE.length];
}

export function ListsHomeView({
  lists,
  lang,
  onOpenSidebar,
  onOpenPrices,
  onSyncNow,
  onSelectList,
  onCreateList,
  onDuplicateList,
  onRenameList,
  onDeleteList,
  onOpenShareForList,
}: ListsHomeViewProps) {
  const [listFilter, setListFilter] = useState<ListType>('shopping');
  const [homeView, setHomeView] = useState<HomeViewMode>(() => {
    try {
      return localStorage.getItem('addit.homeViewMode') === 'list' ? 'list' : 'grid';
    } catch {
      return 'grid';
    }
  });
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [menuListId, setMenuListId] = useState<string | null>(null);
  const [editingList, setEditingList] = useState<ShoppingList | null>(null);
  const [editName, setEditName] = useState('');
  const [editColor, setEditColor] = useState(RING_PALETTE[0]);
  const [syncing, setSyncing] = useState(false);
  const touchStartX = useRef<number | null>(null);

  const isHe = lang === 'he';
  const shoppingCount = lists.filter((l) => l.type === 'shopping').length;
  const tasksCount = lists.filter((l) => l.type === 'tasks').length;

  useEffect(() => {
    function handleOutsideClick() {
      setMenuListId(null);
    }
    if (menuListId) {
      window.addEventListener('click', handleOutsideClick);
      return () => window.removeEventListener('click', handleOutsideClick);
    }
  }, [menuListId]);

  function changeHomeView(mode: HomeViewMode) {
    setHomeView(mode);
    try {
      localStorage.setItem('addit.homeViewMode', mode);
    } catch {}
  }

  const visibleLists = lists.filter((l) => {
    if (l.type !== listFilter) return false;
    if (searchText.trim() && !l.name.toLowerCase().includes(searchText.trim().toLowerCase())) return false;
    return true;
  });

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    await onCreateList(newName.trim(), listFilter);
    setNewName('');
    setCreating(false);
  }

  async function handleSaveEdit(e: React.FormEvent) {
    e.preventDefault();
    if (!editingList || !editName.trim()) return;
    await onRenameList(editingList.id, editName.trim(), editColor);
    setEditingList(null);
  }

  async function handleSyncClick() {
    setSyncing(true);
    try {
      await onSyncNow();
    } finally {
      setTimeout(() => setSyncing(false), 350);
    }
  }

  function onTouchStart(e: React.TouchEvent) {
    touchStartX.current = e.touches[0]?.clientX ?? null;
  }

  function onTouchEnd(e: React.TouchEvent) {
    if (touchStartX.current === null) return;
    const dx = (e.changedTouches[0]?.clientX ?? touchStartX.current) - touchStartX.current;
    touchStartX.current = null;
    if (Math.abs(dx) < 60) return;
    // Swipe between Shopping and Tasks tabs
    setListFilter((prev) => (prev === 'shopping' ? 'tasks' : 'shopping'));
  }

  function renderProgressRing(lst: ShoppingList, idx: number) {
    const total = lst.total_count || 0;
    const done = lst.checked_count || 0;
    const ratio = total > 0 ? done / total : 0;
    const r = 19;
    const circ = 2 * Math.PI * r;
    const offset = circ * (1 - ratio);
    const strokeColor = done > 0 ? getRingColor(lst, idx) : 'var(--color-border)';

    return (
      <div className="addit-list-ring">
        <svg width="46" height="46" viewBox="0 0 46 46" aria-hidden="true">
          <circle cx="23" cy="23" r={r} strokeWidth="3.5" className="progress-ring-track" />
          <circle
            cx="23"
            cy="23"
            r={r}
            strokeWidth="3.5"
            style={{ stroke: strokeColor }}
            className="progress-ring-fill"
            strokeDasharray={circ}
            strokeDashoffset={offset}
          />
        </svg>
        <span className="progress-ring-label num-ltr">
          {done}/{total}
        </span>
      </div>
    );
  }

  function renderAvatars(lst: ShoppingList, maxVisible: number) {
    const members = lst.members || [];
    const shown = members.slice(0, maxVisible);
    const extra = members.length - shown.length;
    return (
      <div className="avatar-stack">
        {shown.map((m) => (
          <span
            key={m.id}
            className="addit-mini-avatar"
            style={{ background: m.color || '#B84B2A' }}
            title={m.name}
          >
            {m.name.trim().slice(0, 1)}
          </span>
        ))}
        {extra > 0 && (
          <span className="addit-mini-avatar is-more num-ltr">+{extra}</span>
        )}
      </div>
    );
  }

  function renderCardMenu(lst: ShoppingList, idx: number) {
    if (menuListId !== lst.id) return null;
    return (
      <div className="addit-card-popover" onClick={(e) => e.stopPropagation()}>
        <button
          type="button"
          className="addit-card-popover-btn"
          onClick={() => {
            setMenuListId(null);
            void onDuplicateList(lst);
          }}
        >
          <Icon name="copy" size={16} />
          <span>{isHe ? 'שכפל רשימה' : 'Duplicate list'}</span>
        </button>
        <button
          type="button"
          className="addit-card-popover-btn"
          onClick={() => {
            setMenuListId(null);
            onOpenShareForList(lst.id);
          }}
        >
          <Icon name="share" size={16} />
          <span>{isHe ? 'שתף רשימה' : 'Share list'}</span>
        </button>
        <button
          type="button"
          className="addit-card-popover-btn"
          onClick={() => {
            setMenuListId(null);
            setEditingList(lst);
            setEditName(lst.name);
            setEditColor(getRingColor(lst, idx));
          }}
        >
          <Icon name="edit" size={16} />
          <span>{isHe ? 'ערוך שם וצבע' : 'Edit name & color'}</span>
        </button>
        {lists.length > 1 && (
          <button
            type="button"
            className="addit-card-popover-btn is-danger"
            onClick={() => {
              setMenuListId(null);
              if (window.confirm(isHe ? `למחוק את "${lst.name}"?` : `Delete "${lst.name}"?`)) {
                void onDeleteList(lst.id);
              }
            }}
          >
            <Icon name="trash" size={16} />
            <span>{isHe ? 'מחק רשימה' : 'Delete list'}</span>
          </button>
        )}
      </div>
    );
  }

  return (
    <div className="main-pane" onTouchStart={onTouchStart} onTouchEnd={onTouchEnd}>
      {/* Exact Curved Deep Navy AddIt Home Header (Screenshots 5, 6, 8) */}
      <header className="addit-curved-header addit-home-header">
        <div className="addit-bar-top">
          <button
            type="button"
            className="addit-header-btn"
            onClick={onOpenSidebar}
            aria-label={isHe ? 'תפריט' : 'Menu'}
          >
            <Icon name="menu" size={23} />
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 4 }}>
            <button
              type="button"
              className="addit-header-btn"
              onClick={onOpenPrices}
              title={isHe ? 'מחירים והשוואת סופרים' : 'Prices'}
              aria-label={isHe ? 'מחירים' : 'Prices'}
            >
              <Icon name="tag" size={21} />
            </button>
            <button
              type="button"
              className="addit-header-btn"
              onClick={() => void handleSyncClick()}
              title={isHe ? 'הכל מסונכרן · לחץ לסנכרון' : 'All synced · tap to sync'}
              aria-label={isHe ? 'סנכרון' : 'Sync'}
              style={{ opacity: syncing ? 0.6 : 1 }}
            >
              <Icon name="cloud-check" size={22} />
            </button>
          </div>
        </div>

        <h1 className="addit-home-title">{isHe ? 'הרשימות שלי' : 'My Lists'}</h1>
      </header>

      {/* Main Home Body */}
      <div className="addit-home-body">
        {/* Floating White Pill Switcher overlapping bottom of Curved Navy Header */}
        <div className="addit-floating-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={listFilter === 'shopping'}
            className={`addit-floating-tab ${listFilter === 'shopping' ? 'is-active' : ''}`}
            onClick={() => setListFilter('shopping')}
          >
            <Icon name="cart" size={18} />
            <span>{isHe ? 'רשימות קניות' : 'Shopping'}</span>
            <span className="addit-floating-tab-count num-ltr">{shoppingCount}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={listFilter === 'tasks'}
            className={`addit-floating-tab ${listFilter === 'tasks' ? 'is-active' : ''}`}
            onClick={() => setListFilter('tasks')}
          >
            <Icon name="double-check" size={18} />
            <span>{isHe ? 'רשימות משימות' : 'Tasks'}</span>
            <span className="addit-floating-tab-count num-ltr">{tasksCount}</span>
          </button>
        </div>

        {/* Search Square Row (Start-aligned like Screenshots 5, 6, 8) */}
        <div style={{ display: 'flex', alignItems: 'center', gap: 8 }}>
          {searchOpen ? (
            <>
              <input
                className="input"
                style={{ borderRadius: '14px', minHeight: 44 }}
                value={searchText}
                onChange={(e) => setSearchText(e.target.value)}
                placeholder={isHe ? 'חפש רשימה...' : 'Search lists...'}
                autoFocus
              />
              <button
                type="button"
                className="icon-btn"
                onClick={() => {
                  setSearchOpen(false);
                  setSearchText('');
                }}
                aria-label={isHe ? 'סגור חיפוש' : 'Close search'}
              >
                <Icon name="x" size={18} />
              </button>
            </>
          ) : (
            <button
              type="button"
              className="addit-search-circle"
              onClick={() => setSearchOpen(true)}
              aria-label={isHe ? 'חפש רשימה' : 'Search lists'}
            >
              <Icon name="search" size={20} />
            </button>
          )}
        </div>

        {/* Section Label + Grid/List View Toggle Pill (Screenshots 5, 6, 8) */}
        <div className="addit-home-subbar">
          <div className="addit-home-section-label">
            {listFilter === 'shopping'
              ? isHe ? 'רשימות הקניות שלך' : 'Your shopping lists'
              : isHe ? 'רשימות המשימות שלך' : 'Your task lists'}
          </div>

          <div className="addit-view-toggle" role="group" aria-label={isHe ? 'תצוגת רשימות' : 'Lists view mode'}>
            <button
              type="button"
              className={`addit-view-toggle-btn ${homeView === 'list' ? 'is-active' : ''}`}
              onClick={() => changeHomeView('list')}
              aria-label={isHe ? 'תצוגת רשימה' : 'List view'}
              title={isHe ? 'תצוגת רשימה' : 'List view'}
            >
              <Icon name="list-bullets" size={17} />
            </button>
            <button
              type="button"
              className={`addit-view-toggle-btn ${homeView === 'grid' ? 'is-active' : ''}`}
              onClick={() => changeHomeView('grid')}
              aria-label={isHe ? 'תצוגת רשת' : 'Grid view'}
              title={isHe ? 'תצוגת רשת (3 בשורה)' : 'Grid view'}
            >
              <Icon name="grid-4" size={16} />
            </button>
          </div>
        </div>

        {/* Cards: 3-Column Grid View (Screenshots 5 & 6) OR Full-Width List View (Screenshot 8) */}
        {homeView === 'grid' ? (
          <div className="addit-lists-grid">
            {visibleLists.map((lst, idx) => (
              <div key={lst.id} className="addit-grid-card" onClick={() => onSelectList(lst.id)}>
                <div className="addit-grid-card-top">
                  {renderProgressRing(lst, idx)}
                  <button
                    type="button"
                    className="addit-grid-dots-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuListId(menuListId === lst.id ? null : lst.id);
                    }}
                    aria-label={isHe ? 'אפשרויות רשימה' : 'List options'}
                  >
                    <Icon name="more-vertical" size={17} />
                  </button>
                </div>

                <div className="addit-grid-card-title">{lst.name}</div>

                <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'flex-start' }}>
                  {renderAvatars(lst, 3)}
                </div>

                {renderCardMenu(lst, idx)}
              </div>
            ))}
          </div>
        ) : (
          <div className="addit-list-cards">
            {visibleLists.map((lst, idx) => (
              <div key={lst.id} className="addit-list-card-wrap">
                <div className="addit-list-card" onClick={() => onSelectList(lst.id)}>
                  {renderProgressRing(lst, idx)}

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="addit-list-card-title truncate">{lst.name}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
                      {renderAvatars(lst, 5)}
                    </div>
                  </div>

                  <button
                    type="button"
                    className="icon-btn"
                    onClick={(e) => {
                      e.stopPropagation();
                      setMenuListId(menuListId === lst.id ? null : lst.id);
                    }}
                    aria-label={isHe ? 'אפשרויות רשימה' : 'List options'}
                  >
                    <Icon name="more-vertical" size={18} />
                  </button>
                </div>

                {renderCardMenu(lst, idx)}
              </div>
            ))}
          </div>
        )}

        {/* Thin Solid-Border New List Card (Exact Match to Screenshots 5, 6, 8) */}
        {creating ? (
          <form className="section-panel" onSubmit={handleCreate}>
            <input
              className="input"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={
                listFilter === 'shopping'
                  ? isHe ? 'שם רשימת הקניות...' : 'Shopping list name...'
                  : isHe ? 'שם רשימת המשימות...' : 'Task list name...'
              }
              autoFocus
            />
            <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
              <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={!newName.trim()}>
                {isHe ? 'צור רשימה' : 'Create List'}
              </button>
              <button type="button" className="btn btn-ghost" onClick={() => setCreating(false)}>
                {isHe ? 'ביטול' : 'Cancel'}
              </button>
            </div>
          </form>
        ) : (
          <button type="button" className="addit-new-list-btn" onClick={() => setCreating(true)}>
            <Icon name="plus" size={19} />
            <span>
              {listFilter === 'shopping'
                ? isHe ? 'רשימת קניות חדשה' : 'New shopping list'
                : isHe ? 'רשימת משימות חדשה' : 'New task list'}
            </span>
          </button>
        )}
      </div>

      {/* AddIt Floating Circular Navy FAB (+) */}
      <button
        type="button"
        className="addit-fab"
        onClick={() => setCreating(true)}
        aria-label={isHe ? 'רשימה חדשה' : 'New list'}
      >
        <Icon name="plus" size={25} />
      </button>

      {/* Edit List Name & Ring Color Modal */}
      {editingList && (
        <div className="modal-backdrop" onClick={() => setEditingList(null)}>
          <div className="modal-card" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2 className="modal-title">{isHe ? 'עריכת רשימה' : 'Edit List'}</h2>
              <button type="button" className="addit-header-btn" onClick={() => setEditingList(null)}>
                <Icon name="x" size={20} />
              </button>
            </div>
            <form className="modal-body" onSubmit={handleSaveEdit}>
              <div>
                <label className="field-label">{isHe ? 'שם הרשימה' : 'List name'}</label>
                <input
                  className="input"
                  value={editName}
                  onChange={(e) => setEditName(e.target.value)}
                  autoFocus
                />
              </div>
              <div>
                <label className="field-label">{isHe ? 'צבע טבעת' : 'Ring color'}</label>
                <div className="swatch-row">
                  {RING_PALETTE.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`swatch-btn ${editColor === c ? 'is-active' : ''}`}
                      style={{ background: c }}
                      onClick={() => setEditColor(c)}
                      aria-label={c}
                    />
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={!editName.trim()}>
                  {isHe ? 'שמור' : 'Save'}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setEditingList(null)}>
                  {isHe ? 'ביטול' : 'Cancel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
