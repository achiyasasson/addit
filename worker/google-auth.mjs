// Edge-Native Firebase / Google ID Token (RS256 JWT) Cryptographic Verifier
// Zero external dependencies — runs natively on Cloudflare Workers & Node 22 via Web Crypto API

export const DEFAULT_FIREBASE_PROJECT_ID = 'addit-pro-il';

const FIREBASE_JWKS_URL = 'https://www.googleapis.com/service_accounts/v1/jwk/securetoken@system.gserviceaccount.com';

let cachedJwks = null;
let cachedExpiresAt = 0;

function base64UrlToUint8Array(b64u) {
  const padded = b64u.replace(/-/g, '+').replace(/_/g, '/') + '='.repeat((4 - (b64u.length % 4)) % 4);
  const bin = atob(padded);
  const bytes = new Uint8Array(bin.length);
  for (let i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
  return bytes;
}

function decodeJwtPart(b64u) {
  const bytes = base64UrlToUint8Array(b64u);
  const text = new TextDecoder().decode(bytes);
  return JSON.parse(text);
}

async function fetchJwks(forceRefresh = false) {
  const now = Date.now();
  if (!forceRefresh && cachedJwks && now < cachedExpiresAt) {
    return cachedJwks;
  }
  const res = await fetch(FIREBASE_JWKS_URL);
  if (!res.ok) throw new Error(`Failed to fetch Google signing keys (${res.status})`);
  const data = await res.json();
  if (!Array.isArray(data.keys)) throw new Error('Invalid Google JWKS payload');

  const cc = res.headers.get('cache-control') || '';
  const m = cc.match(/max-age=(\d+)/i);
  const maxAgeSec = m ? Math.min(Number(m[1]), 3600) : 1800;

  cachedJwks = data.keys;
  cachedExpiresAt = now + maxAgeSec * 1000;
  return cachedJwks;
}

export async function verifyFirebaseIdToken(idToken, projectId = DEFAULT_FIREBASE_PROJECT_ID) {
  if (!idToken || typeof idToken !== 'string') {
    throw new Error('חסר אסימון אימות של Google');
  }
  const parts = idToken.split('.');
  if (parts.length !== 3) {
    throw new Error('אסימון Google אינו תקין');
  }

  const [headerB64, payloadB64, sigB64] = parts;
  let header;
  let payload;
  try {
    header = decodeJwtPart(headerB64);
    payload = decodeJwtPart(payloadB64);
  } catch {
    throw new Error('לא ניתן לפענח את אסימון Google');
  }

  if (header.alg !== 'RS256' || !header.kid) {
    throw new Error('אלגוריתם חתימה לא נתמך');
  }

  const expectedIss = `https://securetoken.google.com/${projectId}`;
  const nowSec = Math.floor(Date.now() / 1000);

  if (payload.aud !== projectId) {
    throw new Error('אסימון Google אינו מיועד לאפליקציה זו');
  }
  if (payload.iss !== expectedIss) {
    throw new Error('מנפיק האסימון אינו תקין');
  }
  if (!payload.sub || typeof payload.sub !== 'string') {
    throw new Error('מזהה משתמש חסר באסימון');
  }
  if (typeof payload.exp !== 'number' || payload.exp < nowSec - 30) {
    throw new Error('פג תוקף ההתחברות של Google — נסה שוב');
  }
  if (typeof payload.iat !== 'number' || payload.iat > nowSec + 300) {
    throw new Error('זמן ההנפקה של האסימון אינו תקין');
  }
  if (!payload.email) {
    throw new Error('חשבון Google לא החזיר כתובת מייל');
  }
  if (payload.email_verified === false) {
    throw new Error('כתובת המייל בחשבון Google אינה מאומתת');
  }

  let keys = await fetchJwks(false);
  let jwk = keys.find((k) => k.kid === header.kid);
  if (!jwk) {
    keys = await fetchJwks(true);
    jwk = keys.find((k) => k.kid === header.kid);
  }
  if (!jwk) {
    throw new Error('מפתח האימות של Google לא נמצא');
  }

  const cryptoKey = await crypto.subtle.importKey(
    'jwk',
    jwk,
    { name: 'RSASSA-PKCS1-v1_5', hash: 'SHA-256' },
    false,
    ['verify']
  );

  const signingInput = new TextEncoder().encode(`${headerB64}.${payloadB64}`);
  const signature = base64UrlToUint8Array(sigB64);
  const valid = await crypto.subtle.verify('RSASSA-PKCS1-v1_5', cryptoKey, signature, signingInput);
  if (!valid) {
    throw new Error('חתימת Google אינה תקינה');
  }

  return {
    uid: payload.sub,
    email: String(payload.email).trim().toLowerCase(),
    name: String(payload.name || '').trim() || String(payload.email).split('@')[0],
    picture: String(payload.picture || ''),
  };
}
