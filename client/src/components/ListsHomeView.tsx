// Authentic AddIt Home Screen ("הרשימות שלי") — matches official App Store screen_2.jpg
import React, { useState } from 'react';
import type { Lang, ListType, ShoppingList } from '../types';
import { Icon } from './Icons';

interface ListsHomeViewProps {
  lists: ShoppingList[];
  lang: Lang;
  onOpenSidebar: () => void;
  onSelectList: (id: string) => void;
  onCreateList: (name: string, type: ListType) => Promise<void>;
  onDeleteList: (id: string) => Promise<void>;
  onOpenShareForList: (id: string) => void;
  onOpenAiDrawer: () => void;
  onOpenAgentsHub: () => void;
}

export function ListsHomeView({
  lists,
  lang,
  onOpenSidebar,
  onSelectList,
  onCreateList,
  onDeleteList,
  onOpenShareForList,
  onOpenAiDrawer,
  onOpenAgentsHub,
}: ListsHomeViewProps) {
  const [listFilter, setListFilter] = useState<ListType>('shopping');
  const [searchOpen, setSearchOpen] = useState(false);
  const [searchText, setSearchText] = useState('');
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [menuListId, setMenuListId] = useState<string | null>(null);

  const isHe = lang === 'he';
  const shoppingCount = lists.filter((l) => l.type === 'shopping').length;
  const tasksCount = lists.filter((l) => l.type === 'tasks').length;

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

  return (
    <div className="main-pane">
      {/* Authentic Curved Deep Navy AddIt Header */}
      <header className="addit-curved-header addit-home-header">
        <div className="addit-bar-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <button
              type="button"
              className="addit-header-btn mobile-only"
              onClick={onOpenSidebar}
              aria-label={isHe ? 'תפריט' : 'Menu'}
            >
              <Icon name="menu" size={22} />
            </button>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
            <button
              type="button"
              className="addit-header-btn"
              onClick={onOpenAgentsHub}
              title={isHe ? 'חיבור סוכני AI ו-MCP' : 'AI Agents & MCP'}
              aria-label={isHe ? 'סוכני AI' : 'AI Agents'}
            >
              <Icon name="bot" size={21} />
            </button>
            <button
              type="button"
              className="addit-header-btn"
              onClick={onOpenAiDrawer}
              title={isHe ? 'עוזר AddIt AI' : 'AddIt AI Assistant'}
              aria-label={isHe ? 'עוזר AI' : 'AI Assistant'}
            >
              <Icon name="sparkles" size={21} />
            </button>
            <span className="addit-header-btn" title={isHe ? 'מסונכרן לענן בזמן אמת' : 'Live synced'}>
              <Icon name="cloud-check" size={21} />
            </span>
          </div>
        </div>

        <h1 className="addit-home-title">{isHe ? 'הרשימות שלי' : 'My Lists'}</h1>
      </header>

      {/* Floating White Pill Switcher overlapping bottom of curved navy header */}
      <div className="addit-home-body">
        <div className="addit-floating-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={listFilter === 'shopping'}
            className={`addit-floating-tab ${listFilter === 'shopping' ? 'is-active' : ''}`}
            onClick={() => setListFilter('shopping')}
          >
            <Icon name="cart" size={18} />
            <span>{isHe ? 'רשימות קניות' : 'Shopping Lists'}</span>
            <span className="num-ltr">{shoppingCount}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={listFilter === 'tasks'}
            className={`addit-floating-tab ${listFilter === 'tasks' ? 'is-active' : ''}`}
            onClick={() => setListFilter('tasks')}
          >
            <Icon name="tasks" size={18} />
            <span>{isHe ? 'רשימות משימות' : 'Task Lists'}</span>
            <span className="num-ltr">{tasksCount}</span>
          </button>
        </div>

        {/* Search row */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-2)' }}>
          {searchOpen ? (
            <input
              className="input"
              style={{ borderRadius: 'var(--radius-full)' }}
              value={searchText}
              onChange={(e) => setSearchText(e.target.value)}
              placeholder={isHe ? 'חפש רשימה...' : 'Search lists...'}
              autoFocus
            />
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
          {searchOpen && (
            <button type="button" className="icon-btn" onClick={() => { setSearchOpen(false); setSearchText(''); }}>
              <Icon name="x" size={18} />
            </button>
          )}
        </div>

        <div className="addit-home-section-label">
          {listFilter === 'shopping'
            ? isHe ? 'רשימות הקניות שלך' : 'Your shopping lists'
            : isHe ? 'רשימות המשימות שלך' : 'Your task lists'}
        </div>

        {/* AddIt Rounded List Cards with Progress Ring & Member Avatar Dots */}
        <div className="addit-list-cards">
          {visibleLists.map((lst) => {
            const total = lst.total_count || 0;
            const done = lst.checked_count || 0;
            const ratio = total > 0 ? done / total : 0;
            const r = 18;
            const circ = 2 * Math.PI * r;
            const offset = circ * (1 - ratio);

            return (
              <div key={lst.id} className="addit-list-card-wrap">
                <div className="addit-list-card" onClick={() => onSelectList(lst.id)}>
                  <div className="addit-list-ring">
                    <svg width="44" height="44" viewBox="0 0 44 44">
                      <circle cx="22" cy="22" r={r} strokeWidth="3.2" className="progress-ring-track" />
                      <circle
                        cx="22"
                        cy="22"
                        r={r}
                        strokeWidth="3.2"
                        style={{ stroke: lst.color || 'var(--color-success)' }}
                        className="progress-ring-fill"
                        strokeDasharray={circ}
                        strokeDashoffset={offset}
                      />
                    </svg>
                    <span className="progress-ring-label num-ltr">{done}/{total}</span>
                  </div>

                  <div style={{ flex: 1, minWidth: 0 }}>
                    <div className="addit-list-card-title truncate">{lst.name}</div>
                    <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 4 }}>
                      <div className="avatar-stack">
                        {lst.members.slice(0, 4).map((m) => (
                          <span
                            key={m.id}
                            className="addit-mini-avatar"
                            style={{ background: m.color }}
                            title={m.name}
                          >
                            {m.name.slice(0, 1)}
                          </span>
                        ))}
                      </div>
                      {lst.type === 'shopping' && lst.active_total > 0 && (
                        <span style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)' }} className="num-ltr">
                          · ₪{lst.active_total.toFixed(0)}
                        </span>
                      )}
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

                {menuListId === lst.id && (
                  <div className="addit-card-menu">
                    <button
                      type="button"
                      className="btn btn-secondary"
                      onClick={() => {
                        setMenuListId(null);
                        onOpenShareForList(lst.id);
                      }}
                    >
                      <Icon name="share" size={16} />
                      <span>{isHe ? 'שתף רשימה' : 'Share'}</span>
                    </button>
                    {lists.length > 1 && (
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={() => {
                          setMenuListId(null);
                          if (window.confirm(isHe ? `למחוק את "${lst.name}"?` : `Delete "${lst.name}"?`)) {
                            void onDeleteList(lst.id);
                          }
                        }}
                      >
                        <Icon name="trash" size={16} />
                        <span>{isHe ? 'מחק' : 'Delete'}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Dashed/Subtle New List Card (Exact match to screen_2.jpg) */}
        {creating ? (
          <form className="section-panel" onSubmit={handleCreate}>
            <input
              className="input"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={listFilter === 'shopping' ? (isHe ? 'שם רשימת הקניות...' : 'Shopping list name...') : (isHe ? 'שם רשימת המשימות...' : 'Task list name...')}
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
            <Icon name="plus" size={18} />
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
        <Icon name="plus" size={24} />
      </button>
    </div>
  );
}
