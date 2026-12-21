// Authentic AddIt Slide-Over Navigation Drawer — 1:1 Match to Screenshot 10
import React from 'react';
import type { Lang, MainTab, User } from '../types';
import { Icon } from './Icons';

interface SidebarProps {
  open: boolean;
  onClose: () => void;
  activeTab: MainTab;
  signedInUser: User | null;
  currentUser: string;
  lang: Lang;
  whatsNewCount: number;
  onSelectTab: (tab: MainTab) => void;
  onOpenAuth: () => void;
  onOpenPremium: () => void;
  onOpenWhatsNew: () => void;
  onShareApp: () => void;
  onOpenFeedback: () => void;
}

export function Sidebar({
  open,
  onClose,
  activeTab,
  signedInUser,
  currentUser,
  lang,
  whatsNewCount,
  onSelectTab,
  onOpenAuth,
  onOpenPremium,
  onOpenWhatsNew,
  onShareApp,
  onOpenFeedback,
}: SidebarProps) {
  const isHe = lang === 'he';

  const displayName = signedInUser?.name || currentUser || 'achiyasasson';
  const rawInitials =
    signedInUser?.initials ||
    displayName
      .trim()
      .split(/\s+/)
      .map((p) => p[0])
      .join('')
      .slice(0, 2)
      .toUpperCase();
  const initials = rawInitials.length >= 2 ? rawInitials : displayName.slice(0, 2).toUpperCase();
  const avatarColor = signedInUser?.color || '#B84B2A';

  function navigate(tab: MainTab) {
    onSelectTab(tab);
    onClose();
  }

  return (
    <>
      {open && <div className="drawer-nav-scrim" onClick={onClose} aria-hidden="true" />}
      <aside
        className={`addit-drawer ${open ? 'is-open' : ''}`}
        aria-label={isHe ? 'תפריט צד' : 'Navigation drawer'}
        aria-hidden={!open}
      >
        {/* Atmospheric Deep Navy-to-Teal Gradient User Header */}
        <div
          className="addit-drawer-header"
          role="button"
          tabIndex={0}
          onClick={() => {
            onClose();
            if (signedInUser) onSelectTab('settings');
            else onOpenAuth();
          }}
          onKeyDown={(e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              onClose();
              if (signedInUser) onSelectTab('settings');
              else onOpenAuth();
            }
          }}
        >
          <div className="addit-drawer-avatar-ring">
            <span className="addit-drawer-avatar" style={{ background: avatarColor }}>
              {initials}
            </span>
          </div>
          <div className="truncate" style={{ flex: 1, minWidth: 0 }}>
            <div className="addit-drawer-username truncate">{displayName}</div>
            {!signedInUser && (
              <div className="addit-drawer-sub truncate">
                {isHe ? 'לחצו להתחברות וסנכרון' : 'Tap to sign in & sync'}
              </div>
            )}
          </div>
        </div>

        {/* Exact 10 AddIt Menu Items from Screenshot 10 */}
        <nav className="addit-drawer-body">
          <button
            type="button"
            className={`addit-drawer-item ${activeTab === 'settings' ? 'is-active' : ''}`}
            onClick={() => navigate('settings')}
          >
            <span className="addit-drawer-icon is-gray">
              <Icon name="settings-sun" size={20} />
            </span>
            <span>{isHe ? 'הגדרות' : 'Settings'}</span>
          </button>

          <button
            type="button"
            className={`addit-drawer-item ${activeTab === 'prices' || activeTab === 'receipts' ? 'is-active' : ''}`}
            onClick={() => navigate('prices')}
          >
            <span className="addit-drawer-icon is-mint">
              <Icon name="tag" size={19} />
            </span>
            <span>{isHe ? 'מחירים' : 'Prices'}</span>
          </button>

          <button
            type="button"
            className={`addit-drawer-item ${activeTab === 'categories' ? 'is-active' : ''}`}
            onClick={() => navigate('categories')}
          >
            <span className="addit-drawer-icon is-gray">
              <Icon name="list-bullets" size={20} />
            </span>
            <span>{isHe ? 'ניהול קטגוריות' : 'Manage Categories'}</span>
          </button>

          <button
            type="button"
            className={`addit-drawer-item ${activeTab === 'catalog' ? 'is-active' : ''}`}
            onClick={() => navigate('catalog')}
          >
            <span className="addit-drawer-icon is-gray">
              <Icon name="box" size={20} />
            </span>
            <span>{isHe ? 'ניהול קטלוג' : 'Manage Catalog'}</span>
          </button>

          <button
            type="button"
            className="addit-drawer-item"
            onClick={() => {
              onClose();
              onOpenPremium();
            }}
          >
            <span className="addit-drawer-icon is-gold">
              <Icon name="star" size={20} />
            </span>
            <span>{isHe ? 'פרימיום' : 'Premium'}</span>
          </button>

          <button
            type="button"
            className={`addit-drawer-item ${activeTab === 'agents' ? 'is-active' : ''}`}
            onClick={() => navigate('agents')}
          >
            <span className="addit-drawer-icon is-mint">
              <Icon name="sparkle-4" size={20} />
            </span>
            <span>{isHe ? 'עוזרי AI' : 'AI Assistants'}</span>
          </button>

          <button
            type="button"
            className={`addit-drawer-item ${activeTab === 'tips' ? 'is-active' : ''}`}
            onClick={() => navigate('tips')}
          >
            <span className="addit-drawer-icon is-gray">
              <Icon name="help-circle" size={20} />
            </span>
            <span>{isHe ? 'טיפים וטריקים' : 'Tips & Tricks'}</span>
          </button>

          <button
            type="button"
            className="addit-drawer-item"
            onClick={() => {
              onClose();
              onOpenWhatsNew();
            }}
          >
            <span className="addit-drawer-icon is-mint">
              <Icon name="sparkle-4" size={20} />
            </span>
            <span className="addit-drawer-item-label">{isHe ? 'מה חדש' : "What's New"}</span>
            {whatsNewCount > 0 && (
              <span className="addit-drawer-badge-red">{whatsNewCount}</span>
            )}
          </button>

          <button
            type="button"
            className="addit-drawer-item"
            onClick={() => {
              onClose();
              onShareApp();
            }}
          >
            <span className="addit-drawer-icon is-gray">
              <Icon name="share" size={19} />
            </span>
            <span>{isHe ? 'המלץ על AddIt' : 'Recommend AddIt'}</span>
          </button>

          <button
            type="button"
            className="addit-drawer-item"
            onClick={() => {
              onClose();
              onOpenFeedback();
            }}
          >
            <span className="addit-drawer-icon is-gray">
              <Icon name="edit" size={19} />
            </span>
            <span>{isHe ? 'שלח פידבק' : 'Send Feedback'}</span>
          </button>
        </nav>

        {/* Exact AddIt Drawer Footer: ADDIT on start (right), green dot + הכל מסונכרן on end (left) */}
        <footer className="addit-drawer-footer">
          <span className="addit-drawer-brand">ADDIT</span>
          <span className="addit-drawer-sync">
            <span className="addit-drawer-sync-dot" aria-hidden="true" />
            <span>{isHe ? 'הכל מסונכרן' : 'All synced'}</span>
          </span>
        </footer>
      </aside>
    </>
  );
}
