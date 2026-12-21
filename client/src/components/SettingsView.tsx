// Authentic AddIt Settings Screen ("הגדרות")
import React from 'react';
import type { Lang, ShoppingList, ThemeMode, User } from '../types';
import { Icon } from './Icons';

interface SettingsViewProps {
  lang: Lang;
  theme: ThemeMode;
  fontScale: number;
  startupListId: string;
  lists: ShoppingList[];
  signedInUser: User | null;
  currentUser: string;
  onBack: () => void;
  onToggleTheme: () => void;
  onToggleLang: () => void;
  onChangeFontScale: (scale: number) => void;
  onChangeStartupList: (id: string) => void;
  onOpenAuth: () => void;
  onSignOut: () => Promise<void>;
}

export function SettingsView({
  lang,
  theme,
  fontScale,
  startupListId,
  lists,
  signedInUser,
  currentUser,
  onBack,
  onToggleTheme,
  onToggleLang,
  onChangeFontScale,
  onChangeStartupList,
  onOpenAuth,
  onSignOut,
}: SettingsViewProps) {
  const isHe = lang === 'he';

  return (
    <div className="main-pane">
      {/* Curved Deep Navy Header matching AddIt screens */}
      <header className="addit-curved-header" style={{ paddingBottom: 18 }}>
        <div className="addit-bar-top" style={{ maxWidth: 680 }}>
          <div className="addit-header-title-wrap">
            <button
              type="button"
              className="addit-header-btn"
              onClick={onBack}
              aria-label={isHe ? 'חזרה' : 'Back'}
            >
              <Icon name={isHe ? 'arrow-right' : 'arrow-left'} size={22} />
            </button>
            <h1 className="addit-header-title">{isHe ? 'הגדרות' : 'Settings'}</h1>
          </div>
        </div>
      </header>

      <div className="addit-tips-body">
        {/* Account Section */}
        <section className="addit-tips-section">
          <h2 className="addit-tips-section-title">{isHe ? 'חשבון וסנכרון' : 'Account & Sync'}</h2>
          <div className="addit-tips-card">
            <div className="addit-tip-row" style={{ alignItems: 'center' }}>
              <span
                className="addit-drawer-avatar"
                style={{ width: 46, height: 46, fontSize: 16, background: signedInUser?.color || '#B84B2A', flexShrink: 0 }}
              >
                {(signedInUser?.initials || currentUser.slice(0, 2)).toUpperCase()}
              </span>
              <div className="addit-tip-content">
                <div className="addit-tip-title">{signedInUser?.name || currentUser}</div>
                <div className="addit-tip-desc num-ltr">
                  {signedInUser?.email || (isHe ? 'מצב מקומי — התחברו לסנכרון בענן' : 'Local mode — sign in to cloud sync')}
                </div>
              </div>
              {signedInUser ? (
                <button
                  type="button"
                  className="btn btn-danger"
                  style={{ minHeight: 38, padding: '0 14px', fontSize: 13 }}
                  onClick={() => void onSignOut()}
                >
                  {isHe ? 'התנתק' : 'Sign out'}
                </button>
              ) : (
                <button
                  type="button"
                  className="btn btn-primary"
                  style={{ minHeight: 38, padding: '0 14px', fontSize: 13 }}
                  onClick={onOpenAuth}
                >
                  {isHe ? 'התחבר' : 'Sign in'}
                </button>
              )}
            </div>
          </div>
        </section>

        {/* Appearance Section */}
        <section className="addit-tips-section">
          <h2 className="addit-tips-section-title">{isHe ? 'מראה ותצוגה' : 'Appearance'}</h2>
          <div className="addit-tips-card">
            <div className="addit-tip-row" style={{ alignItems: 'center' }}>
              <span className="addit-tip-icon-box" aria-hidden="true">🌙</span>
              <div className="addit-tip-content">
                <div className="addit-tip-title">{isHe ? 'ערכת נושא' : 'Theme'}</div>
                <div className="addit-tip-desc">
                  {theme === 'dark' ? (isHe ? 'מצב כהה פעיל' : 'Dark mode active') : (isHe ? 'מצב בהיר פעיל' : 'Light mode active')}
                </div>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ minHeight: 38, padding: '0 14px', fontSize: 13 }}
                onClick={onToggleTheme}
              >
                <Icon name={theme === 'dark' ? 'sun' : 'moon'} size={16} />
                <span>{theme === 'dark' ? (isHe ? 'בהיר' : 'Light') : (isHe ? 'כהה' : 'Dark')}</span>
              </button>
            </div>

            <div className="addit-tip-row" style={{ alignItems: 'center' }}>
              <span className="addit-tip-icon-box" aria-hidden="true">🔤</span>
              <div className="addit-tip-content">
                <div className="addit-tip-title">{isHe ? 'גודל גופן ברשימה (5 דרגות)' : 'List font size (5 steps)'}</div>
                <div style={{ display: 'flex', alignItems: 'center', gap: 10, marginTop: 8 }}>
                  {[1, 2, 3, 4, 5].map((step) => (
                    <button
                      key={step}
                      type="button"
                      className={`tag-pill ${fontScale === step ? 'is-active' : ''}`}
                      style={{ minWidth: 38, justifyContent: 'center' }}
                      onClick={() => onChangeFontScale(step)}
                    >
                      {step}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            <div className="addit-tip-row" style={{ alignItems: 'center' }}>
              <span className="addit-tip-icon-box" aria-hidden="true">🌐</span>
              <div className="addit-tip-content">
                <div className="addit-tip-title">{isHe ? 'שפת הממשק' : 'Interface Language'}</div>
                <div className="addit-tip-desc">{isHe ? 'עברית (RTL)' : 'English (LTR)'}</div>
              </div>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ minHeight: 38, padding: '0 14px', fontSize: 13 }}
                onClick={onToggleLang}
              >
                <Icon name="globe" size={16} />
                <span>{isHe ? 'English' : 'עברית'}</span>
              </button>
            </div>
          </div>
        </section>

        {/* Startup Behavior Section */}
        <section className="addit-tips-section">
          <h2 className="addit-tips-section-title">{isHe ? 'התנהגות אפליקציה' : 'App Behavior'}</h2>
          <div className="addit-tips-card">
            <div className="addit-tip-row" style={{ alignItems: 'center' }}>
              <span className="addit-tip-icon-box" aria-hidden="true">🚀</span>
              <div className="addit-tip-content">
                <div className="addit-tip-title">{isHe ? 'רשימה בעליית האפליקציה' : 'Startup Screen'}</div>
                <div className="addit-tip-desc" style={{ marginBottom: 8 }}>
                  {isHe ? 'בחרו אם לפתוח את מסך הבית או ישר רשימה מסוימת' : 'Choose Home screen or open directly into a list'}
                </div>
                <select
                  className="select"
                  value={startupListId}
                  onChange={(e) => onChangeStartupList(e.target.value)}
                >
                  <option value="">{isHe ? 'מסך הבית (הרשימות שלי)' : 'Home Screen (My Lists)'}</option>
                  {lists.map((l) => (
                    <option key={l.id} value={l.id}>
                      {l.name}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
