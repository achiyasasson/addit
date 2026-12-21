// Standards-Compliant OAuth 2.1 + PKCE (S256/plain) + Dynamic Client Registration (RFC 7591)
// + Protected Resource Metadata (RFC 9728) + Auth Server Metadata (RFC 8414)
// Built for Cloudflare Workers + D1 — Multi-User Isolated (Meta Muse, Claude, ChatGPT, Cursor, VS Code)

import { randomHex, sha256Hex, verifyPkce } from './crypto-web.mjs';
import { verifyFirebaseIdToken, DEFAULT_FIREBASE_PROJECT_ID } from './google-auth.mjs';

const PUBLIC_FIREBASE_WEB_CONFIG = {
  apiKey: 'AIzaSyD9xwER8_M4cREvDHree79o8DbkOe5-oLY',
  authDomain: 'addit-pro-il.firebaseapp.com',
  projectId: 'addit-pro-il',
  appId: '1:913030257712:web:5a28d51330393a8391a1f5',
};

function escapeHtml(s) {
  return String(s || '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}

function parseFormOrJson(raw, contentType = '') {
  if (!raw || !raw.trim()) return {};
  if (contentType.includes('application/x-www-form-urlencoded')) {
    const params = new URLSearchParams(raw);
    const out = {};
    for (const [k, v] of params.entries()) out[k] = v;
    return out;
  }
  try {
    return JSON.parse(raw);
  } catch {
    const params = new URLSearchParams(raw);
    const out = {};
    for (const [k, v] of params.entries()) out[k] = v;
    return out;
  }
}

export function createD1OAuthHandler(db, repo, { verifyGoogleToken = verifyFirebaseIdToken, firebaseProjectId = DEFAULT_FIREBASE_PROJECT_ID } = {}) {
  function getProtectedResourceMetadata(origin) {
    return {
      resource: `${origin}/mcp`,
      authorization_servers: [origin],
      scopes_supported: ['read', 'write'],
      bearer_methods_supported: ['header'],
      resource_name: 'AddIt Pro — Shared Shopping & Tasks MCP',
      resource_documentation: `${origin}/`,
    };
  }

  function getAuthorizationServerMetadata(origin) {
    return {
      issuer: origin,
      authorization_endpoint: `${origin}/oauth/authorize`,
      token_endpoint: `${origin}/oauth/token`,
      registration_endpoint: `${origin}/oauth/register`,
      revocation_endpoint: `${origin}/oauth/revoke`,
      response_types_supported: ['code'],
      response_modes_supported: ['query'],
      grant_types_supported: ['authorization_code', 'refresh_token'],
      code_challenge_methods_supported: ['S256', 'plain'],
      token_endpoint_auth_methods_supported: ['none', 'client_secret_post', 'client_secret_basic'],
      scopes_supported: ['read', 'write'],
      service_documentation: `${origin}/`,
    };
  }

  async function registerClient(body) {
    const clientName = String(body?.client_name || 'AI Assistant').trim().slice(0, 100);
    const redirectUris = Array.isArray(body?.redirect_uris) ? body.redirect_uris.map(String) : [];
    const authMethod = String(body?.token_endpoint_auth_method || 'none');
    const clientId = `addit_cli_${randomHex(12)}`;
    const clientSecret = authMethod === 'none' ? null : `addit_sec_${randomHex(20)}`;
    const now = new Date().toISOString();

    await db
      .prepare(`
        INSERT INTO oauth_clients (client_id, client_secret, client_name, redirect_uris_json, token_endpoint_auth_method, created_at)
        VALUES (?, ?, ?, ?, ?, ?)
      `)
      .bind(clientId, clientSecret, clientName, JSON.stringify(redirectUris), authMethod, now)
      .run();

    return {
      client_id: clientId,
      ...(clientSecret ? { client_secret: clientSecret } : {}),
      client_id_issued_at: Math.floor(Date.now() / 1000),
      client_secret_expires_at: 0,
      client_name: clientName,
      redirect_uris: redirectUris,
      grant_types: ['authorization_code', 'refresh_token'],
      response_types: ['code'],
      token_endpoint_auth_method: authMethod,
    };
  }

  async function inferFriendlyClientName(clientId, redirectUri) {
    const row = await db.prepare('SELECT client_name FROM oauth_clients WHERE client_id = ?').bind(clientId).first();
    if (row?.client_name) return row.client_name;
    const hay = `${clientId || ''} ${redirectUri || ''}`.toLowerCase();
    if (hay.includes('meta') || hay.includes('muse') || hay.includes('facebook')) return 'Muse (Meta AI)';
    if (hay.includes('claude') || hay.includes('anthropic')) return 'Claude';
    if (hay.includes('openai') || hay.includes('chatgpt')) return 'ChatGPT';
    if (hay.includes('cursor')) return 'Cursor';
    if (hay.includes('windsurf') || hay.includes('codeium')) return 'Windsurf';
    if (hay.includes('vscode') || hay.includes('github')) return 'VS Code Copilot';
    if (hay.includes('antigravity') || hay.includes('google')) return 'Antigravity';
    return 'AI Assistant';
  }

  async function renderConsentHtml({
    clientId,
    clientName,
    redirectUri,
    state,
    scope,
    resource,
    codeChallenge,
    codeChallengeMethod,
    origin,
    signedInUser = null,
    errorMsg = '',
  }) {
    const pinRequired = Boolean(await repo.getSetting('oauth_pin', ''));
    let firstPartyAuthDomain = PUBLIC_FIREBASE_WEB_CONFIG.authDomain;
    try {
      const parsedOrigin = new URL(origin);
      if (parsedOrigin.protocol === 'https:') {
        firstPartyAuthDomain = parsedOrigin.hostname;
      }
    } catch {}
    const runtimeFirebaseConfig = {
      ...PUBLIC_FIREBASE_WEB_CONFIG,
      authDomain: firstPartyAuthDomain,
    };
    return `<!doctype html>
<html lang="he" dir="rtl">
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1" />
  <title>התחברות ואישור גישה | AddIt</title>
  <link href="https://fonts.googleapis.com/css2?family=Heebo:wght@400;500;700&display=swap" rel="stylesheet" />
  <style>
    * { box-sizing: border-box; }
    body {
      margin: 0; min-height: 100vh; font-family: 'Heebo', system-ui, sans-serif;
      background: #F6F7F4; color: #101417; display: flex; align-items: center; justify-content: center; padding: 16px;
    }
    .card {
      width: 100%; max-width: 440px; background: #FFFFFF; border-radius: 22px;
      box-shadow: 0 12px 32px rgba(14, 42, 71, 0.14); overflow: hidden; border: 1px solid #E5E7E2;
    }
    .head {
      background: #0E2A47; color: #FFFFFF; padding: 24px 24px 28px; border-radius: 0 0 24px 24px;
    }
    .brand { display: flex; align-items: center; gap: 12px; margin-bottom: 14px; }
    .head h1 { margin: 0; font-size: 22px; font-weight: 700; }
    .head p { margin: 6px 0 0; font-size: 14px; color: #BDD0E4; }
    .body { padding: 24px; display: flex; flex-direction: column; gap: 14px; }
    .client-pill {
      display: flex; align-items: center; justify-content: space-between; gap: 12px;
      padding: 12px 16px; border-radius: 14px; background: #F0F1EC;
    }
    .client-name { font-weight: 700; font-size: 16px; }
    .badge {
      background: #E0F2EA; color: #1E7A56; font-size: 12px; font-weight: 700;
      padding: 4px 10px; border-radius: 999px;
    }
    .perms { margin: 0; padding: 0 18px 0 0; font-size: 14px; color: #545E64; line-height: 1.65; }
    .field-lbl { display: block; font-size: 13px; font-weight: 500; color: #545E64; margin-bottom: 4px; }
    .input {
      width: 100%; height: 46px; padding: 0 14px; border-radius: 12px; border: 1px solid #CCD1CA;
      font-size: 15px; font-family: inherit;
    }
    .err {
      background: #FCE8E6; color: #C03428; padding: 10px 14px; border-radius: 10px; font-size: 14px; font-weight: 500;
    }
    .actions { display: flex; gap: 10px; margin-top: 4px; }
    .btn {
      flex: 1; height: 48px; border-radius: 999px; border: none; font-family: inherit;
      font-size: 15px; font-weight: 700; cursor: pointer;
    }
    .btn-primary { background: #0E2A47; color: #FFFFFF; }
    .btn-primary:hover { background: #173B61; }
    .btn-cancel { background: #F0F1EC; color: #545E64; }
    .btn-google {
      width: 100%; height: 50px; border-radius: 999px; border: 1px solid #CCD1CA;
      background: #FFFFFF; color: #101417; font-family: inherit; font-size: 15px; font-weight: 700;
      display: flex; align-items: center; justify-content: center; gap: 10px; cursor: pointer;
    }
    .btn-google:hover { background: #F6F7F4; }
    .btn-google:disabled { opacity: 0.6; cursor: wait; }
    .alt-details { border-top: 1px solid #E5E7E2; padding-top: 10px; }
    .alt-details summary { cursor: pointer; font-size: 13px; font-weight: 500; color: #545E64; list-style: none; text-align: center; }
    .foot { font-size: 12px; color: #545E64; text-align: center; }
  </style>
</head>
<body>
  <div class="card">
    <div class="head">
      <div class="brand">
        <svg width="36" height="36" viewBox="0 0 64 64" fill="none"><rect width="64" height="64" rx="16" fill="#173B61"/><path d="M12 18h6.5l5.5 23h21l4.5-16H21" stroke="#fff" stroke-width="3.2" stroke-linecap="round" stroke-linejoin="round"/><circle cx="26" cy="49" r="3.2" fill="#fff"/><circle cx="43" cy="49" r="3.2" fill="#fff"/><circle cx="47" cy="41" r="11" fill="#1E7A56" stroke="#173B61" stroke-width="2.5"/><path d="M47 35.5v11M41.5 41h11" stroke="#fff" stroke-width="2.8" stroke-linecap="round"/></svg>
        <span style="font-size:20px;font-weight:700;">AddIt</span>
      </div>
      <h1>חיבור עוזר AI לרשימות שלך</h1>
      <p>התחבר לחשבון האישי שלך כדי שהעוזר יפעל אך ורק ברשימות שלך.</p>
    </div>
    <form id="oauthConsentForm" class="body" method="POST" action="/oauth/authorize">
      <input type="hidden" name="client_id" value="${escapeHtml(clientId)}" />
      <input type="hidden" name="client_name" value="${escapeHtml(clientName)}" />
      <input type="hidden" name="redirect_uri" value="${escapeHtml(redirectUri)}" />
      <input type="hidden" name="state" value="${escapeHtml(state)}" />
      <input type="hidden" name="scope" value="${escapeHtml(scope)}" />
      <input type="hidden" name="resource" value="${escapeHtml(resource)}" />
      <input type="hidden" name="code_challenge" value="${escapeHtml(codeChallenge)}" />
      <input type="hidden" name="code_challenge_method" value="${escapeHtml(codeChallengeMethod)}" />
      <input type="hidden" name="google_id_token" id="googleIdTokenInput" value="" />
      <input type="hidden" name="decision" id="decisionHiddenInput" value="approve" />

      <div class="client-pill">
        <div>
          <div style="font-size:12px;color:#545E64;">מבקש להתחבר:</div>
          <div class="client-name">${escapeHtml(clientName)}</div>
        </div>
        <span class="badge">MCP OAuth 2.1</span>
      </div>

      ${
        signedInUser
          ? `<div class="client-pill" style="background:#E4ECF5;">
               <div>
                 <div style="font-size:12px;color:#0E2A47;">מחובר לחשבון AddIt:</div>
                 <div style="font-weight:700;color:#0E2A47;">${escapeHtml(signedInUser.name)} (${escapeHtml(signedInUser.email)})</div>
               </div>
             </div>`
          : `<div id="googleAuthBox" style="display:flex;flex-direction:column;gap:12px;">
               <button type="button" id="googleSignInBtn" class="btn-google" style="background:#0E2A47;color:#FFFFFF;border-color:#0E2A47;">
                 <svg width="20" height="20" viewBox="0 0 24 24" style="background:#fff;border-radius:999px;padding:2px;"><path fill="#4285F4" d="M23.49 12.27c0-.79-.07-1.54-.2-2.27H12v4.51h6.47c-.29 1.48-1.14 2.73-2.4 3.58v3h3.86c2.26-2.09 3.56-5.17 3.56-8.82z"/><path fill="#34A853" d="M12 24c3.24 0 5.95-1.08 7.93-2.91l-3.86-3c-1.08.72-2.45 1.16-4.07 1.16-3.13 0-5.78-2.11-6.73-4.96H1.29v3.09C3.26 21.3 7.31 24 12 24z"/><path fill="#FBBC05" d="M5.27 14.29c-.25-.72-.38-1.49-.38-2.29s.14-1.57.38-2.29V6.62H1.29C.47 8.24 0 10.06 0 12s.47 3.76 1.29 5.38l3.98-3.09z"/><path fill="#EA4335" d="M12 4.75c1.77 0 3.35.61 4.6 1.8l3.42-3.42C17.95 1.19 15.24 0 12 0 7.31 0 3.26 2.7 1.29 6.62l3.98 3.09c.95-2.85 3.6-4.96 6.73-4.96z"/></svg>
                 <span id="googleBtnLabel">המשך עם Google ואשר חיבור</span>
               </button>
               <div id="googleStatusPill" class="client-pill" style="display:none;background:#E0F2EA;color:#1E7A56;font-weight:700;"></div>
               <div id="googleErrBox" class="err" style="display:none;"></div>
               <details class="alt-details">
                 <summary>או התחברות עם מייל וסיסמה</summary>
                 <div style="display:flex;flex-direction:column;gap:10px;margin-top:10px;">
                   <div>
                     <label class="field-lbl">כתובת מייל</label>
                     <input class="input" type="email" name="email" dir="ltr" placeholder="name@gmail.com" />
                   </div>
                   <div>
                     <label class="field-lbl">סיסמה</label>
                     <input class="input" type="password" name="password" dir="ltr" placeholder="לפחות 6 תווים" minlength="6" />
                   </div>
                   <label style="display:flex;align-items:center;gap:8px;font-size:13px;color:#545E64;cursor:pointer;">
                     <input type="checkbox" name="create_account" value="1" />
                     <span>צור חשבון חדש עם המייל הזה</span>
                   </label>
                   <button type="submit" name="decision" value="approve" class="btn btn-primary">התחבר ואשר חיבור</button>
                 </div>
               </details>
             </div>`
      }

      <ul class="perms">
        <li>קריאת רשימות הקניות והמשימות המשותפות שלך</li>
        <li>הוספת מוצרים, כמויות ומתכונים שלמים לפי מחלקות</li>
        <li>סימון פריטים בסל והשוואת מחירים ברשתות בישראל</li>
      </ul>

      ${errorMsg ? `<div class="err">${escapeHtml(errorMsg)}</div>` : ''}

      ${
        pinRequired
          ? `<div>
               <label class="field-lbl">קוד אבטחה (PIN)</label>
               <input class="input" type="password" name="pin" placeholder="הזן קוד PIN" required />
             </div>`
          : ''
      }

      <div class="actions">
        ${signedInUser ? '<button type="submit" name="decision" value="approve" class="btn btn-primary">אשר חיבור</button>' : ''}
        <button type="submit" name="decision" value="deny" class="btn btn-cancel" onclick="document.getElementById('decisionHiddenInput').value='deny'">ביטול</button>
      </div>

      <div class="foot">
        תוכל לנתק את החיבור בכל רגע דרך <a href="${escapeHtml(origin)}" style="color:#0E2A47;font-weight:700;">AddIt ← סוכני AI</a>.
      </div>
    </form>
  </div>
  ${
    signedInUser
      ? ''
      : `<script type="module">
    import { initializeApp } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-app.js';
    import { getAuth, GoogleAuthProvider, signInWithPopup, signInWithRedirect, getRedirectResult } from 'https://www.gstatic.com/firebasejs/11.6.0/firebase-auth.js';

    const app = initializeApp(${JSON.stringify(runtimeFirebaseConfig)});
    const auth = getAuth(app);
    const form = document.getElementById('oauthConsentForm');
    const btn = document.getElementById('googleSignInBtn');
    const btnLabel = document.getElementById('googleBtnLabel');
    const tokenInput = document.getElementById('googleIdTokenInput');
    const decisionInput = document.getElementById('decisionHiddenInput');
    const statusPill = document.getElementById('googleStatusPill');
    const errBox = document.getElementById('googleErrBox');
    const isMobile = /iPhone|iPad|iPod|Android/i.test(navigator.userAgent);

    async function completeGoogleUser(user) {
      if (btn) btn.disabled = true;
      if (statusPill) {
        statusPill.style.display = 'flex';
        statusPill.textContent = 'מאמת חשבון Google (' + (user.email || '') + ') ומחבר את ${escapeHtml(clientName)}...';
      }
      const idToken = await user.getIdToken();
      tokenInput.value = idToken;
      decisionInput.value = 'approve';
      form.submit();
    }

    getRedirectResult(auth)
      .then((res) => {
        if (res && res.user) void completeGoogleUser(res.user);
      })
      .catch((err) => {
        if (err && err.message) {
          errBox.textContent = err.message;
          errBox.style.display = 'block';
        }
      });

    if (btn) {
      btn.addEventListener('click', async () => {
        btn.disabled = true;
        errBox.style.display = 'none';
        if (btnLabel) btnLabel.textContent = 'מעביר להתחברות עם Google...';
        const provider = new GoogleAuthProvider();
        provider.setCustomParameters({ prompt: 'select_account' });
        try {
          if (isMobile) {
            await signInWithRedirect(auth, provider);
            return;
          }
          const res = await signInWithPopup(auth, provider);
          await completeGoogleUser(res.user);
        } catch (err) {
          if (err && (err.code === 'auth/popup-blocked' || err.code === 'auth/operation-not-supported-in-this-environment')) {
            await signInWithRedirect(auth, provider);
            return;
          }
          errBox.textContent = (err && err.message) || 'ההתחברות עם Google בוטלה';
          errBox.style.display = 'block';
          if (btnLabel) btnLabel.textContent = 'המשך עם Google ואשר חיבור';
          btn.disabled = false;
        }
      });
    }
  </script>`
  }
</body>
</html>`;
  }

  async function resolveRedirectUri(clientId, requestedRedirectUri) {
    const explicit = String(requestedRedirectUri || '').trim();
    if (explicit) return explicit;
    if (!clientId) return '';
    const row = await db.prepare('SELECT redirect_uris_json FROM oauth_clients WHERE client_id = ?').bind(clientId).first();
    if (!row?.redirect_uris_json) return '';
    try {
      const uris = JSON.parse(row.redirect_uris_json);
      if (Array.isArray(uris) && uris.length === 1 && typeof uris[0] === 'string' && uris[0].trim()) {
        return uris[0].trim();
      }
    } catch {}
    return '';
  }

  async function handleAuthorizeGet(url, origin, signedInUser = null) {
    const clientId = url.searchParams.get('client_id') || 'unknown_client';
    const redirectUri = await resolveRedirectUri(clientId, url.searchParams.get('redirect_uri') || '');
    const state = url.searchParams.get('state') || '';
    const scope = url.searchParams.get('scope') || 'read write';
    const resource = url.searchParams.get('resource') || `${origin}/mcp`;
    const codeChallenge = url.searchParams.get('code_challenge') || '';
    const codeChallengeMethod = url.searchParams.get('code_challenge_method') || (codeChallenge ? 'S256' : '');
    const clientName = await inferFriendlyClientName(clientId, redirectUri);

    if (!redirectUri) {
      return { status: 400, contentType: 'text/plain; charset=utf-8', body: 'Missing redirect_uri parameter' };
    }

    return {
      status: 200,
      contentType: 'text/html; charset=utf-8',
      body: await renderConsentHtml({
        clientId,
        clientName,
        redirectUri,
        state,
        scope,
        resource,
        codeChallenge,
        codeChallengeMethod,
        origin,
        signedInUser,
      }),
    };
  }

  async function handleAuthorizePost(rawBody, contentType, origin, signedInUser = null) {
    const data = parseFormOrJson(rawBody, contentType);
    const {
      client_id = 'unknown_client',
      client_name = 'AI Assistant',
      redirect_uri = '',
      state = '',
      scope = 'read write',
      resource = `${origin}/mcp`,
      code_challenge = '',
      code_challenge_method = '',
      decision = 'approve',
      pin = '',
      email = '',
      password = '',
      create_account = '',
      google_id_token = '',
    } = data;

    const resolvedRedirectUri = await resolveRedirectUri(client_id, redirect_uri);
    if (!resolvedRedirectUri) {
      return { status: 400, contentType: 'text/plain; charset=utf-8', body: 'Missing redirect_uri' };
    }

    const target = new URL(resolvedRedirectUri);

    if (decision !== 'approve') {
      target.searchParams.set('error', 'access_denied');
      if (state) target.searchParams.set('state', state);
      return { status: 302, location: target.toString() };
    }

    // Strict multi-user OAuth: must have active session, verified Google ID token, OR valid email+password!
    let resolvedUserId = signedInUser?.id || null;
    let sessionCookieToken = null;
    if (!resolvedUserId && google_id_token) {
      try {
        const verified = await verifyGoogleToken(google_id_token, firebaseProjectId);
        const result = await repo.loginWithGoogle(verified);
        resolvedUserId = result.user.id;
        sessionCookieToken = result.session_token;
      } catch (err) {
        return {
          status: 200,
          contentType: 'text/html; charset=utf-8',
          body: await renderConsentHtml({
            clientId: client_id,
            clientName: client_name,
            redirectUri: resolvedRedirectUri,
            state,
            scope,
            resource,
            codeChallenge: code_challenge,
            codeChallengeMethod: code_challenge_method,
            origin,
            signedInUser: null,
            errorMsg: err.message,
          }),
        };
      }
    }
    if (!resolvedUserId) {
      if (!email || !password) {
        return {
          status: 200,
          contentType: 'text/html; charset=utf-8',
          body: await renderConsentHtml({
            clientId: client_id,
            clientName: client_name,
            redirectUri: resolvedRedirectUri,
            state,
            scope,
            resource,
            codeChallenge: code_challenge,
            codeChallengeMethod: code_challenge_method,
            origin,
            signedInUser: null,
            errorMsg: 'יש להתחבר עם Google (או מייל וסיסמה) כדי לחבר את העוזר לחשבון האישי שלך.',
          }),
        };
      }
      try {
        const result = create_account === '1'
          ? await repo.register({ email, password })
          : await repo.login({ email, password });
        resolvedUserId = result.user.id;
        sessionCookieToken = result.session_token;
      } catch (err) {
        return {
          status: 200,
          contentType: 'text/html; charset=utf-8',
          body: await renderConsentHtml({
            clientId: client_id,
            clientName: client_name,
            redirectUri: resolvedRedirectUri,
            state,
            scope,
            resource,
            codeChallenge: code_challenge,
            codeChallengeMethod: code_challenge_method,
            origin,
            signedInUser: null,
            errorMsg: err.message,
          }),
        };
      }
    }

    const savedPin = await repo.getSetting('oauth_pin', '');
    if (savedPin && String(pin).trim() !== savedPin) {
      return {
        status: 200,
        contentType: 'text/html; charset=utf-8',
        body: await renderConsentHtml({
          clientId: client_id,
          clientName: client_name,
          redirectUri: resolvedRedirectUri,
          state,
          scope,
          resource,
          codeChallenge: code_challenge,
          codeChallengeMethod: code_challenge_method,
          origin,
          signedInUser,
          errorMsg: 'קוד האבטחה שגוי — נסה שוב.',
        }),
      };
    }

    const code = `addit_code_${randomHex(20)}`;
    const expiresAt = new Date(Date.now() + 5 * 60_000).toISOString();
    await db
      .prepare(`
        INSERT INTO oauth_codes (code, client_id, client_name, redirect_uri, scope, resource, code_challenge, code_challenge_method, user_id, used, expires_at, created_at)
        VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
      `)
      .bind(code, client_id, client_name, resolvedRedirectUri, scope, resource, code_challenge || null, code_challenge_method || null, resolvedUserId, expiresAt, new Date().toISOString())
      .run();

    target.searchParams.set('code', code);
    if (state) target.searchParams.set('state', state);
    return { status: 302, location: target.toString(), sessionCookieToken };
  }

  async function handleTokenPost(rawBody, contentType, authHeader = '') {
    const body = parseFormOrJson(rawBody, contentType);
    const grantType = body.grant_type;

    let basicClientId = null;
    if (authHeader.startsWith('Basic ')) {
      try {
        const decoded = atob(authHeader.slice(6));
        basicClientId = decoded.split(':')[0];
      } catch {}
    }

    if (grantType === 'authorization_code') {
      const code = body.code;
      const redirectUri = body.redirect_uri;
      const codeVerifier = body.code_verifier;
      if (!code) {
        return { status: 400, json: { error: 'invalid_request', error_description: 'Missing code' } };
      }

      const row = await db.prepare('SELECT * FROM oauth_codes WHERE code = ?').bind(code).first();
      if (!row || row.used) {
        return { status: 400, json: { error: 'invalid_grant', error_description: 'Invalid or already used authorization code' } };
      }
      if (new Date(row.expires_at).getTime() < Date.now()) {
        return { status: 400, json: { error: 'invalid_grant', error_description: 'Authorization code expired' } };
      }
      if (redirectUri && row.redirect_uri && redirectUri !== row.redirect_uri) {
        return { status: 400, json: { error: 'invalid_grant', error_description: 'redirect_uri mismatch' } };
      }
      if (!(await verifyPkce(codeVerifier, row.code_challenge, row.code_challenge_method))) {
        return { status: 400, json: { error: 'invalid_grant', error_description: 'PKCE code_verifier verification failed' } };
      }

      await db.prepare('UPDATE oauth_codes SET used = 1 WHERE code = ?').bind(code).run();

      const scopeList = String(row.scope || 'read write').split(/\s+/).filter(Boolean);
      const scopes = scopeList.length ? scopeList : ['read', 'write'];
      const lowName = row.client_name.toLowerCase();
      const clientType = lowName.includes('muse')
        ? 'muse'
        : lowName.includes('claude')
          ? 'claude'
          : lowName.includes('chatgpt')
            ? 'chatgpt'
            : 'oauth-mcp';

      const created = await repo.createAgentToken({
        name: row.client_name,
        client_type: clientType,
        user_id: row.user_id,
        scopes: scopes.includes('write') || scopes.includes('read') ? scopes : ['read', 'write'],
      });

      const refreshPlain = `addit_rt_${randomHex(24)}`;
      await db
        .prepare(`
          INSERT INTO oauth_refresh_tokens (token_hash, agent_token_id, client_id, client_name, scope, user_id, revoked, created_at)
          VALUES (?, ?, ?, ?, ?, ?, 0, ?)
        `)
        .bind(await sha256Hex(refreshPlain), created.id, row.client_id || basicClientId || '', row.client_name, scopes.join(' '), row.user_id, new Date().toISOString())
        .run();

      return {
        status: 200,
        json: {
          access_token: created.token,
          token_type: 'Bearer',
          expires_in: 60 * 60 * 24 * 30,
          refresh_token: refreshPlain,
          scope: scopes.join(' '),
        },
      };
    }

    if (grantType === 'refresh_token') {
      const rt = body.refresh_token;
      if (!rt) {
        return { status: 400, json: { error: 'invalid_request', error_description: 'Missing refresh_token' } };
      }
      const row = await db
        .prepare('SELECT * FROM oauth_refresh_tokens WHERE token_hash = ? AND revoked = 0')
        .bind(await sha256Hex(rt))
        .first();
      if (!row) {
        return { status: 400, json: { error: 'invalid_grant', error_description: 'Invalid or revoked refresh_token' } };
      }
      const scopes = String(row.scope || 'read write').split(/\s+/).filter(Boolean);
      const created = await repo.createAgentToken({
        name: row.client_name,
        client_type: 'oauth-mcp',
        user_id: row.user_id,
        scopes: scopes.length ? scopes : ['read', 'write'],
      });
      return {
        status: 200,
        json: {
          access_token: created.token,
          token_type: 'Bearer',
          expires_in: 60 * 60 * 24 * 30,
          refresh_token: rt,
          scope: scopes.join(' '),
        },
      };
    }

    return { status: 400, json: { error: 'unsupported_grant_type' } };
  }

  async function handleRevokePost(rawBody, contentType) {
    const body = parseFormOrJson(rawBody, contentType);
    const token = String(body.token || '').trim();
    if (token) {
      const h = await sha256Hex(token);
      await db.prepare('UPDATE oauth_refresh_tokens SET revoked = 1 WHERE token_hash = ?').bind(h).run();
      await db.prepare('UPDATE agent_tokens SET active = 0 WHERE token_hash = ?').bind(h).run();
    }
    return { status: 200, json: { revoked: true } };
  }

  return {
    getProtectedResourceMetadata,
    getAuthorizationServerMetadata,
    registerClient,
    handleAuthorizeGet,
    handleAuthorizePost,
    handleTokenPost,
    handleRevokePost,
  };
}
