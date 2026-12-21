// Authentic AddIt Email Login & Registration Screen (Desktop Split + Mobile Curved Navy Header)
import React, { useState } from 'react';
import { api } from '../api';
import type { Lang, User } from '../types';
import { BrandLogo, Icon } from './Icons';

interface AuthScreenProps {
  lang: Lang;
  onAuthenticated: (user: User) => void;
  onContinueDemo: () => void;
  onToggleLang: () => void;
}

export function AuthScreen({ lang, onAuthenticated, onContinueDemo, onToggleLang }: AuthScreenProps) {
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isHe = lang === 'he';

  async function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    setError(null);
    setBusy(true);
    try {
      const res =
        mode === 'register'
          ? await api.register({ email: email.trim(), password, name: name.trim() })
          : await api.login({ email: email.trim(), password });
      onAuthenticated(res.user);
    } catch (err) {
      setError((err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="auth-shell">
      {/* Left/End Brand Showcase (Desktop) & Top Curved Navy Header (Mobile) */}
      <section className="auth-hero">
        <div className="auth-hero-top">
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
            <BrandLogo size={40} />
            <span style={{ fontSize: 24, fontWeight: 700, color: 'var(--color-header-text)' }}>AddIt</span>
          </div>
          <button type="button" className="addit-header-pill" onClick={onToggleLang}>
            <Icon name="globe" size={15} />
            <span>{isHe ? 'EN' : 'עברית'}</span>
          </button>
        </div>

        <div className="auth-hero-copy">
          <h1 className="auth-hero-title">
            {isHe ? 'רשימות קניות ומשימות משותפות — בזמן אמת.' : 'Shared shopping & task lists — in real time.'}
          </h1>
          <p className="auth-hero-desc">
            {isHe
              ? 'התחברו עם חשבון המייל שלכם, שתפו רשימות עם המשפחה, השוו מחירים בסופרים וחברו את Muse, Claude או ChatGPT.'
              : 'Sign in with email, share lists live with your household, compare supermarket prices, and connect Muse, Claude, or ChatGPT.'}
          </p>
        </div>

        {/* Authentic AddIt Live Preview Card (Desktop) */}
        <div className="auth-preview-card hide-sm" aria-hidden="true">
          <div className="auth-preview-head">
            <div>
              <div style={{ fontWeight: 700, fontSize: 16 }}>קניות לשבוע</div>
              <div style={{ fontSize: 12, color: 'var(--color-text-2)' }}>מסונכרן בזמן אמת · 3 שותפים</div>
            </div>
            <span className="badge badge-success">MCP + OAuth</span>
          </div>
          <div className="auth-preview-row">
            <span className="check-box" />
            <span style={{ flex: 1, fontWeight: 500 }}>חלב תנובה 3%</span>
            <span className="addit-qty-pill">2 ליטר</span>
            <span style={{ fontSize: 20 }}>🥛</span>
          </div>
          <div className="auth-preview-row">
            <span className="check-box" />
            <span style={{ flex: 1, fontWeight: 500 }}>עגבניות שרי</span>
            <span className="badge badge-primary">AI · Muse</span>
            <span style={{ fontSize: 20 }}>🍅</span>
          </div>
          <div className="auth-preview-row" style={{ opacity: 0.6 }}>
            <span className="check-box is-checked"><Icon name="check" size={14} /></span>
            <span style={{ flex: 1, textDecoration: 'line-through' }}>אבוקדו</span>
            <span className="addit-qty-pill">0.5 ק״ג</span>
            <span style={{ fontSize: 20 }}>🥑</span>
          </div>
        </div>
      </section>

      {/* Right/Start Email Auth Card */}
      <main className="auth-form-pane">
        <div className="auth-card">
          <div className="addit-floating-tabs" style={{ marginTop: 0, boxShadow: 'none', background: 'var(--color-surface-2)' }} role="tablist">
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'login'}
              className={`addit-floating-tab ${mode === 'login' ? 'is-active' : ''}`}
              onClick={() => { setMode('login'); setError(null); }}
            >
              {isHe ? 'התחברות' : 'Sign In'}
            </button>
            <button
              type="button"
              role="tab"
              aria-selected={mode === 'register'}
              className={`addit-floating-tab ${mode === 'register' ? 'is-active' : ''}`}
              onClick={() => { setMode('register'); setError(null); }}
            >
              {isHe ? 'יצירת חשבון' : 'Create Account'}
            </button>
          </div>

          <div>
            <h2 className="page-title" style={{ fontSize: 'var(--text-title)' }}>
              {mode === 'login'
                ? isHe ? 'ברוכים השבים ל-AddIt' : 'Welcome back to AddIt'
                : isHe ? 'פתיחת חשבון חדש עם מייל' : 'Create your AddIt account'}
            </h2>
            <p className="page-subtitle" style={{ marginTop: 4 }}>
              {mode === 'login'
                ? isHe ? 'הזינו את כתובת המייל והסיסמה כדי להגיע לרשימות שלכם.' : 'Enter your email and password to access your lists.'
                : isHe ? 'ניצור עבורכם רשימות פתיחה מסודרות וחיבור מיידי ל-Muse / Claude.' : 'We will set up your starter lists and instant AI agent sync.'}
            </p>
          </div>

          <form onSubmit={handleSubmit} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            {mode === 'register' && (
              <div>
                <label className="field-label" htmlFor="auth-name">
                  {isHe ? 'שם מלא או כינוי' : 'Display Name'}
                </label>
                <input
                  id="auth-name"
                  className="input"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder={isHe ? 'לדוגמה: אחיה' : 'Your name'}
                  autoComplete="name"
                />
              </div>
            )}

            <div>
              <label className="field-label" htmlFor="auth-email">
                {isHe ? 'כתובת מייל' : 'Email Address'}
              </label>
              <input
                id="auth-email"
                className="input num-ltr"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="name@gmail.com"
                autoComplete="email"
                required
                autoFocus
              />
            </div>

            <div>
              <label className="field-label" htmlFor="auth-password">
                {isHe ? 'סיסמה (לפחות 6 תווים)' : 'Password (min 6 characters)'}
              </label>
              <div style={{ position: 'relative' }}>
                <input
                  id="auth-password"
                  className="input num-ltr"
                  style={{ paddingRight: 60 }}
                  type={showPassword ? 'text' : 'password'}
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  placeholder="••••••••"
                  autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
                  minLength={6}
                  required
                />
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{
                    position: 'absolute',
                    top: '50%',
                    right: 6,
                    transform: 'translateY(-50%)',
                    minHeight: 34,
                    padding: '0 10px',
                    fontSize: 'var(--text-note)',
                  }}
                  onClick={() => setShowPassword((v) => !v)}
                >
                  {showPassword ? (isHe ? 'הסתר' : 'Hide') : (isHe ? 'הצג' : 'Show')}
                </button>
              </div>
            </div>

            {error && (
              <div
                role="alert"
                style={{
                  background: 'var(--color-error-soft)',
                  color: 'var(--color-error)',
                  padding: '10px 14px',
                  borderRadius: 'var(--radius-field)',
                  fontSize: 'var(--text-second)',
                  fontWeight: 500,
                }}
              >
                {error}
              </div>
            )}

            <button type="submit" className="btn btn-primary" style={{ width: '100%', minHeight: 50 }} disabled={busy}>
              {busy
                ? isHe ? 'מתחבר...' : 'Signing in...'
                : mode === 'login'
                  ? isHe ? 'התחבר עם מייל' : 'Sign In with Email'
                  : isHe ? 'צור חשבון והתחל' : 'Create Account'}
            </button>
          </form>

          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', color: 'var(--color-text-2)', fontSize: 'var(--text-note)' }}>
            <span style={{ flex: 1, height: 1, background: 'var(--color-border)' }} />
            <span>{isHe ? 'או' : 'or'}</span>
            <span style={{ flex: 1, height: 1, background: 'var(--color-border)' }} />
          </div>

          <button type="button" className="btn btn-secondary" style={{ width: '100%' }} onClick={onContinueDemo}>
            <span>{isHe ? 'המשך ללא התחברות (תצוגת הדגמה)' : 'Continue in Demo Mode'}</span>
          </button>
        </div>
      </main>
    </div>
  );
}
