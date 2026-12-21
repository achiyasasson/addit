// Authentic AddIt Google Sign-In Screen (Desktop Split + Mobile Curved Navy Header)
import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { consumeGoogleRedirectIdToken, signInWithGoogle } from '../firebase';
import type { Lang, User } from '../types';
import { BrandLogo, Icon } from './Icons';

interface AuthScreenProps {
  lang: Lang;
  onAuthenticated: (user: User) => void;
  onContinueDemo: () => void;
  onToggleLang: () => void;
}

function GoogleLogoSvg() {
  return (
    <svg width="20" height="20" viewBox="0 0 24 24" aria-hidden="true">
      <path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z" />
      <path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z" />
      <path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z" />
      <path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z" />
    </svg>
  );
}

export function AuthScreen({ lang, onAuthenticated, onContinueDemo, onToggleLang }: AuthScreenProps) {
  const [showEmailForm, setShowEmailForm] = useState(false);
  const [mode, setMode] = useState<'login' | 'register'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [name, setName] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [googleBusy, setGoogleBusy] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const isHe = lang === 'he';

  // Complete mobile redirect Google sign-in automatically when returning from Google
  useEffect(() => {
    let active = true;
    consumeGoogleRedirectIdToken()
      .then(async (idToken) => {
        if (!active || !idToken) return;
        setGoogleBusy(true);
        try {
          const res = await api.loginWithGoogle(idToken);
          if (active) onAuthenticated(res.user);
        } catch (err) {
          if (active) setError((err as Error).message);
        } finally {
          if (active) setGoogleBusy(false);
        }
      })
      .catch(() => {});
    return () => {
      active = false;
    };
  }, [onAuthenticated]);

  async function handleGoogleLogin() {
    setError(null);
    setGoogleBusy(true);
    try {
      const idToken = await signInWithGoogle();
      if (!idToken) return; // Redirecting to Google on mobile
      const res = await api.loginWithGoogle(idToken);
      onAuthenticated(res.user);
    } catch (err) {
      setError((err as Error).message || (isHe ? 'ההתחברות עם Google נכשלה' : 'Google sign-in failed'));
    } finally {
      setGoogleBusy(false);
    }
  }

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
              ? 'התחברו בלחיצה אחת עם חשבון Google שלכם, שתפו רשימות עם המשפחה, השוו מחירים בסופרים וחברו את Muse, Claude או ChatGPT.'
              : 'Sign in with one tap using Google, share lists live with your household, compare supermarket prices, and connect Muse, Claude, or ChatGPT.'}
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

      {/* Right/Start Auth Card */}
      <main className="auth-form-pane">
        <div className="auth-card">
          <div>
            <h2 className="page-title" style={{ fontSize: 'var(--text-title)' }}>
              {isHe ? 'כניסה מהירה ל-AddIt' : 'Sign in to AddIt'}
            </h2>
            <p className="page-subtitle" style={{ marginTop: 4 }}>
              {isHe
                ? 'ללא סיסמאות — התחברו בלחיצה עם חשבון ה-Google שלכם וגשו לרשימות ולסוכני ה-AI האישיים שלכם.'
                : 'No passwords needed — continue with Google to access your personal lists and AI agents.'}
            </p>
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

          {/* Primary 1-Click Continue with Google Button */}
          <button
            type="button"
            className="btn-google-auth"
            onClick={() => void handleGoogleLogin()}
            disabled={googleBusy || busy}
          >
            <GoogleLogoSvg />
            <span>
              {googleBusy
                ? isHe ? 'מתחבר עם Google...' : 'Signing in with Google...'
                : isHe ? 'המשך עם Google' : 'Continue with Google'}
            </span>
          </button>

          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', color: 'var(--color-text-2)', fontSize: 'var(--text-note)' }}>
            <span style={{ flex: 1, height: 1, background: 'var(--color-border)' }} />
            <span>{isHe ? 'או' : 'or'}</span>
            <span style={{ flex: 1, height: 1, background: 'var(--color-border)' }} />
          </div>

          {!showEmailForm ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              <button
                type="button"
                className="btn btn-secondary"
                style={{ width: '100%' }}
                onClick={() => { setShowEmailForm(true); setError(null); }}
              >
                <span>{isHe ? 'כניסה עם מייל וסיסמה (למי שאין Gmail)' : 'Use email & password instead'}</span>
              </button>
              <button type="button" className="btn btn-ghost" style={{ width: '100%' }} onClick={onContinueDemo}>
                <span>{isHe ? 'המשך ללא התחברות (תצוגת הדגמה)' : 'Continue in Demo Mode'}</span>
              </button>
            </div>
          ) : (
            <>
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
                    placeholder="name@example.com"
                    autoComplete="email"
                    required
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

                <button type="submit" className="btn btn-primary" style={{ width: '100%', minHeight: 48 }} disabled={busy}>
                  {busy
                    ? isHe ? 'מתחבר...' : 'Signing in...'
                    : mode === 'login'
                      ? isHe ? 'התחבר עם מייל' : 'Sign In with Email'
                      : isHe ? 'צור חשבון והתחל' : 'Create Account'}
                </button>
              </form>

              <button type="button" className="btn btn-ghost" style={{ width: '100%' }} onClick={onContinueDemo}>
                <span>{isHe ? 'המשך ללא התחברות (תצוגת הדגמה)' : 'Continue in Demo Mode'}</span>
              </button>
            </>
          )}
        </div>
      </main>
    </div>
  );
}
