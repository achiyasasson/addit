import React, { useState } from 'react';
import type { Lang, ListType, MainTab, ShoppingList, ThemeMode, User } from '../types';
import { BrandLogo, Icon } from './Icons';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  lists: ShoppingList[];
  activeListId: string;
  activeTab: MainTab;
  onlineClients: number;
  signedInUser: User | null;
  users: User[];
  currentUser: string;
  onChangeUser: (name: string) => void;
  onOpenAuth: () => void;
  onSignOut: () => Promise<void>;
  theme: ThemeMode;
  onToggleTheme: () => void;
  lang: Lang;
  onToggleLang: () => void;
  onSelectTab: (tab: MainTab) => void;
  onSelectList: (id: string) => void;
  onCreateList: (name: string, type: ListType) => Promise<void>;
  onDeleteList: (id: string) => Promise<void>;
  onOpenCommandPalette: () => void;
  onOpenAiDrawer: () => void;
}

export function Sidebar({
  open,
  onClose,
  lists,
  activeListId,
  activeTab,
  onlineClients,
  signedInUser,
  users,
  currentUser,
  onChangeUser,
  onOpenAuth,
  onSignOut,
  theme,
  onToggleTheme,
  lang,
  onToggleLang,
  onSelectTab,
  onSelectList,
  onCreateList,
  onDeleteList,
  onOpenCommandPalette,
  onOpenAiDrawer,
}: SidebarProps) {
  const [creating, setCreating] = useState(false);
  const [newName, setNewName] = useState('');
  const [newType, setNewType] = useState<ListType>('shopping');
  const [busy, setBusy] = useState(false);

  const isHe = lang === 'he';
  const shoppingLists = lists.filter((l) => l.type === 'shopping');
  const taskLists = lists.filter((l) => l.type === 'tasks');

  async function handleCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!newName.trim()) return;
    setBusy(true);
    try {
      await onCreateList(newName.trim(), newType);
      setNewName('');
      setCreating(false);
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      {open && <div className="sidebar-scrim" onClick={onClose} aria-hidden="true" />}
      <aside className={`sidebar ${open ? 'is-open' : ''}`} aria-label={isHe ? 'ניווט ראשי' : 'Primary Navigation'}>
        <div className="sb-header">
          <div className="sb-brand">
            <BrandLogo size={34} />
            <div className="truncate">
              <div className="sb-brand-name">AddIt</div>
              <div className="sb-sync-pill">
                <span className="sb-sync-dot" aria-hidden="true" />
                <span>{isHe ? `מסונכרן · ${onlineClients} מחובר` : `Live Sync · ${onlineClients} online`}</span>
              </div>
            </div>
          </div>
          <button
            type="button"
            className="addit-header-btn mobile-only"
            style={{ width: 38, height: 38 }}
            onClick={onClose}
            aria-label={isHe ? 'סגור תפריט' : 'Close menu'}
          >
            <Icon name="x" size={20} />
          </button>
        </div>

        <button type="button" className="sb-search-btn" onClick={() => { onOpenCommandPalette(); onClose(); }}>
          <span style={{ display: 'inline-flex', alignItems: 'center', gap: 'var(--space-2)', whiteSpace: 'nowrap' }}>
            <Icon name="search" size={18} />
            <span>{isHe ? 'חיפוש מהיר...' : 'Quick search...'}</span>
          </span>
          <span className="sb-kbd num-ltr">Ctrl+K</span>
        </button>

        <div className="sb-scroll">
          <nav className="sb-nav" aria-label={isHe ? 'מסכים ראשיים' : 'Main Views'}>
            <button
              type="button"
              className={`sb-nav-item ${activeTab === 'lists' ? 'is-active' : ''}`}
              onClick={() => { onSelectTab('lists'); onClose(); }}
            >
              <Icon name="cart" size={20} />
              <span>{isHe ? 'הרשימות שלי' : 'My Lists'}</span>
            </button>
            <button
              type="button"
              className={`sb-nav-item ${activeTab === 'prices' ? 'is-active' : ''}`}
              onClick={() => { onSelectTab('prices'); onClose(); }}
            >
              <Icon name="prices" size={20} />
              <span>{isHe ? 'השוואת מחירים' : 'Price Comparison'}</span>
            </button>
            <button
              type="button"
              className={`sb-nav-item ${activeTab === 'receipts' ? 'is-active' : ''}`}
              onClick={() => { onSelectTab('receipts'); onClose(); }}
            >
              <Icon name="receipt" size={20} />
              <span>{isHe ? 'קבלות שמורות' : 'Saved Receipts'}</span>
            </button>
            <button
              type="button"
              className={`sb-nav-item ${activeTab === 'agents' ? 'is-active' : ''}`}
              onClick={() => { onSelectTab('agents'); onClose(); }}
            >
              <Icon name="bot" size={20} />
              <span>{isHe ? 'סוכני AI ו-MCP' : 'AI Agents & MCP'}</span>
              <span className="badge badge-success" style={{ marginInlineStart: 'auto' }}>MCP</span>
            </button>
          </nav>

          {/* Shopping Lists */}
          <div>
            <div className="sb-section-head">
              <span className="sb-section-title">{isHe ? 'רשימות קניות' : 'Shopping Lists'}</span>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 32, height: 32 }}
                onClick={() => { setNewType('shopping'); setCreating((v) => !v); }}
                aria-label={isHe ? 'רשימת קניות חדשה' : 'New shopping list'}
                title={isHe ? 'רשימה חדשה' : 'New list'}
              >
                <Icon name="plus" size={18} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
              {shoppingLists.map((lst) => (
                <div key={lst.id} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                  <button
                    type="button"
                    className={`sb-list-row ${activeTab === 'lists' && activeListId === lst.id ? 'is-active' : ''}`}
                    onClick={() => { onSelectList(lst.id); onClose(); }}
                  >
                    <span className="sb-list-dot" style={{ background: lst.color }} aria-hidden="true" />
                    <span className="truncate">{lst.name}</span>
                    <span className="sb-list-count num-ltr">{lst.active_count}</span>
                  </button>
                  {lists.length > 1 && (
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 34, height: 34 }}
                      aria-label={`${isHe ? 'מחק רשימה' : 'Delete list'} ${lst.name}`}
                      onClick={() => {
                        if (window.confirm(isHe ? `למחוק את הרשימה "${lst.name}"?` : `Delete "${lst.name}"?`)) {
                          void onDeleteList(lst.id);
                        }
                      }}
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {/* Task Lists */}
          <div>
            <div className="sb-section-head">
              <span className="sb-section-title">{isHe ? 'רשימות משימות' : 'Task Lists'}</span>
              <button
                type="button"
                className="icon-btn"
                style={{ width: 32, height: 32 }}
                onClick={() => { setNewType('tasks'); setCreating(true); }}
                aria-label={isHe ? 'רשימת משימות חדשה' : 'New task list'}
              >
                <Icon name="plus" size={18} />
              </button>
            </div>
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-1)' }}>
              {taskLists.map((lst) => (
                <div key={lst.id} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
                  <button
                    type="button"
                    className={`sb-list-row ${activeTab === 'lists' && activeListId === lst.id ? 'is-active' : ''}`}
                    onClick={() => { onSelectList(lst.id); onClose(); }}
                  >
                    <Icon name="tasks" size={18} />
                    <span className="truncate">{lst.name}</span>
                    <span className="sb-list-count num-ltr">{lst.active_count}</span>
                  </button>
                  {lists.length > 1 && (
                    <button
                      type="button"
                      className="icon-btn"
                      style={{ width: 34, height: 34 }}
                      aria-label={`${isHe ? 'מחק רשימה' : 'Delete list'} ${lst.name}`}
                      onClick={() => {
                        if (window.confirm(isHe ? `למחוק את הרשימה "${lst.name}"?` : `Delete "${lst.name}"?`)) {
                          void onDeleteList(lst.id);
                        }
                      }}
                    >
                      <Icon name="trash" size={16} />
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>

          {creating && (
            <form className="sb-new-form" onSubmit={handleCreate}>
              <input
                className="input"
                value={newName}
                onChange={(e) => setNewName(e.target.value)}
                placeholder={isHe ? 'שם הרשימה החדשה...' : 'New list name...'}
                autoFocus
              />
              <div className="segmented" style={{ width: '100%' }}>
                <button
                  type="button"
                  className={`seg-btn ${newType === 'shopping' ? 'is-active' : ''}`}
                  style={{ flex: 1, justifyContent: 'center' }}
                  onClick={() => setNewType('shopping')}
                >
                  {isHe ? 'קניות' : 'Shopping'}
                </button>
                <button
                  type="button"
                  className={`seg-btn ${newType === 'tasks' ? 'is-active' : ''}`}
                  style={{ flex: 1, justifyContent: 'center' }}
                  onClick={() => setNewType('tasks')}
                >
                  {isHe ? 'משימות' : 'Tasks'}
                </button>
              </div>
              <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={busy || !newName.trim()}>
                  {isHe ? 'צור רשימה' : 'Create'}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setCreating(false)}>
                  {isHe ? 'ביטול' : 'Cancel'}
                </button>
              </div>
            </form>
          )}

          <button
            type="button"
            className="btn btn-secondary"
            style={{ width: '100%', justifyContent: 'flex-start' }}
            onClick={() => { onOpenAiDrawer(); onClose(); }}
          >
            <Icon name="sparkles" size={20} />
            <span>{isHe ? 'פתח עוזר AddIt AI' : 'Open AddIt AI Assistant'}</span>
          </button>
        </div>

        <div className="sb-footer">
          {signedInUser ? (
            <div className="sb-account-card">
              <span className="avatar" style={{ background: signedInUser.color }}>
                {signedInUser.initials}
              </span>
              <div className="truncate" style={{ flex: 1, minWidth: 0 }}>
                <div className="truncate" style={{ fontWeight: 700, fontSize: 'var(--text-second)' }}>
                  {signedInUser.name}
                </div>
                <div className="truncate num-ltr" style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)' }}>
                  {signedInUser.email}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-ghost"
                style={{ minHeight: 34, padding: '0 10px', fontSize: 'var(--text-note)' }}
                onClick={() => { void onSignOut(); onClose(); }}
              >
                {isHe ? 'התנתק' : 'Sign out'}
              </button>
            </div>
          ) : (
            <button
              type="button"
              className="btn btn-primary"
              style={{ width: '100%' }}
              onClick={() => { onOpenAuth(); onClose(); }}
            >
              <Icon name="users" size={18} />
              <span>{isHe ? 'התחבר עם חשבון מייל' : 'Sign in with Email'}</span>
            </button>
          )}
          <div className="sb-footer-controls">
            <button
              type="button"
              className="btn btn-secondary"
              style={{ flex: 1 }}
              onClick={onToggleTheme}
              aria-label={isHe ? 'החלף מצב תצוגה' : 'Toggle theme'}
            >
              <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={18} />
              <span>{theme === 'dark' ? (isHe ? 'בהיר' : 'Light') : (isHe ? 'כהה' : 'Dark')}</span>
            </button>
            <button
              type="button"
              className="btn btn-secondary"
              style={{ flex: 1 }}
              onClick={onToggleLang}
              aria-label={isHe ? 'החלף שפה' : 'Switch language'}
            >
              <Icon name="globe" size={18} />
              <span>{isHe ? 'EN' : 'עברית'}</span>
            </button>
          </div>
        </div>
      </aside>
    </>
  );
}
