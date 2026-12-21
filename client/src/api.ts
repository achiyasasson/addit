import { standaloneApi } from './offline-backend';
import type {
  ActivityEntry,
  AgentsOverview,
  AgentToken,
  CatalogItem,
  Category,
  ListItem,
  LlmConfig,
  PriceComparisonResponse,
  Receipt,
  RecipeSummary,
  ShoppingList,
  UnitOption,
  User,
  WebhookRecord,
} from './types';

let currentActorName = 'אחיה';
let staticMode = false;

const DEFAULT_REMOTE_API = 'https://addit-pro.addit-pro.workers.dev';
const SESSION_KEY = 'addit.sessionToken';

export function getSessionToken(): string {
  try {
    return localStorage.getItem(SESSION_KEY) || '';
  } catch {
    return '';
  }
}

export function setSessionToken(tok: string | null) {
  try {
    if (tok) localStorage.setItem(SESSION_KEY, tok);
    else localStorage.removeItem(SESSION_KEY);
  } catch {}
}

function getApiBase() {
  if (typeof window === 'undefined') return '';
  const override = localStorage.getItem('addit.apiBase');
  if (override) return override.replace(/\/$/, '');
  if (window.location.hostname.endsWith('github.io')) return DEFAULT_REMOTE_API;
  return '';
}

export function isStaticMode() {
  return staticMode;
}

export function setCurrentActorName(name: string) {
  currentActorName = name || 'אחיה';
}

async function req<T>(path: string, init: RequestInit = {}): Promise<T> {
  const sessionTok = getSessionToken();
  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
    'X-Actor-Name': encodeURIComponent(currentActorName),
    ...(sessionTok ? { 'X-Session-Token': sessionTok } : {}),
    ...(init.headers as Record<string, string> | undefined),
  };
  const res = await fetch(`${getApiBase()}${path}`, { ...init, headers });
  const contentType = res.headers.get('content-type') || '';
  if (!contentType.includes('application/json')) {
    throw new Error('STATIC_HOST_NO_API');
  }
  const text = await res.text();
  let data: unknown = {};
  try {
    data = text ? JSON.parse(text) : {};
  } catch {
    throw new Error('STATIC_HOST_NO_API');
  }
  if (!res.ok) {
    const errMsg = (data as { error?: string })?.error || `שגיאת שרת (${res.status})`;
    throw new Error(errMsg);
  }
  return data as T;
}

async function withFallback<T>(onlineFn: () => Promise<T>, offlineFn: () => T): Promise<T> {
  if (staticMode) return offlineFn();
  try {
    return await onlineFn();
  } catch (err) {
    const msg = (err as Error)?.message || '';
    if (msg === 'STATIC_HOST_NO_API' || msg.includes('Failed to fetch') || msg.includes('NetworkError')) {
      staticMode = true;
      return offlineFn();
    }
    throw err;
  }
}

export const api = {
  register: async (body: { email: string; password: string; name?: string }) => {
    const res = await withFallback(
      () => req<{ user: User; session_token: string }>('/api/v1/auth/register', { method: 'POST', body: JSON.stringify(body) }),
      () => {
        const displayName = body.name || body.email.split('@')[0];
        const user: User = { id: 'usr_local', name: displayName, email: body.email.toLowerCase(), initials: displayName.slice(0, 2), color: '#0E2A47' };
        localStorage.setItem('addit.localUser', JSON.stringify(user));
        return { user, session_token: 'addit_sess_local' };
      }
    );
    setSessionToken(res.session_token);
    setCurrentActorName(res.user.name);
    return res;
  },

  login: async (body: { email: string; password: string }) => {
    const res = await withFallback(
      () => req<{ user: User; session_token: string }>('/api/v1/auth/login', { method: 'POST', body: JSON.stringify(body) }),
      () => {
        const displayName = body.email.split('@')[0];
        const user: User = { id: 'usr_local', name: displayName, email: body.email.toLowerCase(), initials: displayName.slice(0, 2), color: '#0E2A47' };
        localStorage.setItem('addit.localUser', JSON.stringify(user));
        return { user, session_token: 'addit_sess_local' };
      }
    );
    setSessionToken(res.session_token);
    setCurrentActorName(res.user.name);
    return res;
  },

  loginWithGoogle: async (id_token: string) => {
    const res = await req<{ user: User; session_token: string; is_new?: boolean }>('/api/v1/auth/google', {
      method: 'POST',
      body: JSON.stringify({ id_token }),
    });
    setSessionToken(res.session_token);
    setCurrentActorName(res.user.name);
    return res;
  },

  me: () =>
    withFallback(
      () => req<{ user: User | null }>('/api/v1/auth/me'),
      () => {
        try {
          const raw = localStorage.getItem('addit.localUser');
          return { user: raw ? (JSON.parse(raw) as User) : null };
        } catch {
          return { user: null };
        }
      }
    ),

  logout: async () => {
    try {
      await req('/api/v1/auth/logout', { method: 'POST' });
    } catch {}
    setSessionToken(null);
    try { localStorage.removeItem('addit.localUser'); } catch {}
  },

  updateProfile: (body: { name?: string; current_password?: string; new_password?: string; color?: string }) =>
    withFallback(
      () => req<{ user: User }>('/api/v1/auth/profile', { method: 'PATCH', body: JSON.stringify(body) }),
      () => {
        const name = body.name || currentActorName;
        return { user: { id: 'usr_local', name, email: 'local@addit', initials: name.slice(0, 2), color: body.color || '#0E2A47' } };
      }
    ),

  bootstrap: () =>
    withFallback(
      () =>
        req<{
          current_user?: User | null;
          lists: ShoppingList[];
          categories: Category[];
          units: UnitOption[];
          users: User[];
          recent_items: { name: string; unit: string; category_id: string; price: number }[];
          recipes: RecipeSummary[];
          online_clients: number;
          mcp_require_token: boolean;
        }>('/api/v1/bootstrap'),
      () => ({ current_user: null, ...standaloneApi.bootstrap() })
    ),

  getList: (id: string) =>
    withFallback(() => req<{ list: ShoppingList }>(`/api/v1/lists/${encodeURIComponent(id)}`), () => standaloneApi.getList(id)),

  createList: (body: { name: string; type: 'shopping' | 'tasks'; color?: string }) =>
    withFallback(
      () => req<{ list: ShoppingList }>('/api/v1/lists', { method: 'POST', body: JSON.stringify(body) }),
      () => standaloneApi.createList(body)
    ),

  updateList: (id: string, patch: Partial<ShoppingList>) =>
    withFallback(
      () => req<{ list: ShoppingList }>(`/api/v1/lists/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) }),
      () => standaloneApi.updateList(id, patch)
    ),

  deleteList: (id: string) =>
    withFallback(
      () => req<{ deleted: boolean }>(`/api/v1/lists/${encodeURIComponent(id)}`, { method: 'DELETE' }),
      () => standaloneApi.deleteList(id)
    ),

  joinList: (share_code: string, name: string, email?: string) =>
    withFallback(
      () =>
        req<{ list: ShoppingList; user: User }>('/api/v1/lists/join', {
          method: 'POST',
          body: JSON.stringify({ share_code, name, email }),
        }),
      () => ({
        list: standaloneApi.bootstrap().lists[0],
        user: { id: 'usr_guest', name, email: email || 'guest@family.local', initials: name.slice(0, 2), color: '#27745A', role: 'editor' as const },
      })
    ),

  removeMember: (listId: string, userId: string) =>
    withFallback(
      () => req<{ removed: boolean }>(`/api/v1/lists/${encodeURIComponent(listId)}/members/${encodeURIComponent(userId)}`, { method: 'DELETE' }),
      () => ({ removed: true })
    ),

  addItems: (listId: string, body: { text?: string; name?: string; amount?: number; unit?: string; category_id?: string; price?: number; barcode?: string; items?: unknown[] }) =>
    withFallback(
      () => req<{ items: ListItem[] }>(`/api/v1/lists/${encodeURIComponent(listId)}/items`, { method: 'POST', body: JSON.stringify(body) }),
      () => standaloneApi.addItems(listId, body, currentActorName)
    ),

  updateItem: (itemId: string, patch: Partial<ListItem>) =>
    withFallback(
      () => req<{ item: ListItem }>(`/api/v1/items/${encodeURIComponent(itemId)}`, { method: 'PATCH', body: JSON.stringify(patch) }),
      () => standaloneApi.updateItem(itemId, patch)
    ),

  deleteItem: (itemId: string) =>
    withFallback(
      () => req<{ deleted: boolean }>(`/api/v1/items/${encodeURIComponent(itemId)}`, { method: 'DELETE' }),
      () => standaloneApi.deleteItem(itemId)
    ),

  reorderItems: (listId: string, ordered_ids: string[]) =>
    withFallback(
      () => req<{ ok: boolean }>(`/api/v1/lists/${encodeURIComponent(listId)}/items/reorder`, { method: 'PUT', body: JSON.stringify({ ordered_ids }) }),
      () => ({ ok: true })
    ),

  bulkAction: (listId: string, item_ids: string[], action: string, payload?: Record<string, unknown>) =>
    withFallback(
      () => req<{ affected: number }>(`/api/v1/lists/${encodeURIComponent(listId)}/items/bulk`, { method: 'POST', body: JSON.stringify({ item_ids, action, payload }) }),
      () => {
        item_ids.forEach((id) => {
          if (action === 'check') standaloneApi.updateItem(id, { checked: true });
          else if (action === 'delete') standaloneApi.deleteItem(id);
        });
        return { affected: item_ids.length };
      }
    ),

  clearCart: (listId: string) =>
    withFallback(() => req<{ removed_count: number }>(`/api/v1/lists/${encodeURIComponent(listId)}/cart/clear`, { method: 'POST' }), () => standaloneApi.clearCart(listId)),

  returnCart: (listId: string) =>
    withFallback(() => req<{ restored_count: number }>(`/api/v1/lists/${encodeURIComponent(listId)}/cart/return`, { method: 'POST' }), () => standaloneApi.returnCart(listId)),

  searchCatalog: (q: string, limit = 8) =>
    withFallback(() => req<{ items: CatalogItem[]; total_catalog: number }>(`/api/v1/catalog?q=${encodeURIComponent(q)}&limit=${limit}`), () => standaloneApi.searchCatalog(q, limit)),

  lookupBarcode: (code: string) =>
    withFallback(
      () => req<{ item: CatalogItem }>(`/api/v1/barcode/${encodeURIComponent(code)}`),
      () => {
        const hit = standaloneApi.searchCatalog(code, 1).items[0];
        if (!hit) throw new Error('ברקוד לא נמצא במאגר');
        return { item: hit };
      }
    ),

  globalSearch: (q: string) =>
    withFallback(
      () => req<{ list_items: (ListItem & { list_name: string })[]; catalog: CatalogItem[] }>(`/api/v1/search?q=${encodeURIComponent(q)}`),
      () => ({ list_items: [], catalog: standaloneApi.searchCatalog(q, 8).items })
    ),

  createCategory: (body: { name_he: string; name_en?: string; color: string }) =>
    withFallback(
      () => req<{ category: Category }>('/api/v1/categories', { method: 'POST', body: JSON.stringify(body) }),
      () => ({ category: { id: `cat_${Date.now()}`, name_he: body.name_he, name_en: body.name_en || body.name_he, color: body.color, icon: 'box', sort_order: 99, is_custom: 1 } })
    ),

  updateCategory: (id: string, patch: { name_he?: string; name_en?: string; color?: string }) =>
    withFallback(
      () => req<{ category: Category }>(`/api/v1/categories/${encodeURIComponent(id)}`, { method: 'PATCH', body: JSON.stringify(patch) }),
      () => ({ category: { id, name_he: patch.name_he || '', name_en: patch.name_en || patch.name_he || '', color: patch.color || '#2B6CB0', icon: 'box', sort_order: 99 } })
    ),

  deleteCategory: (id: string) =>
    withFallback(
      () => req<{ deleted: boolean }>(`/api/v1/categories/${encodeURIComponent(id)}`, { method: 'DELETE' }),
      () => ({ deleted: true })
    ),

  reorderCategories: (ordered_ids: string[]) =>
    withFallback(
      () => req<{ categories: Category[] }>('/api/v1/categories/reorder', { method: 'PUT', body: JSON.stringify({ ordered_ids }) }),
      () => ({ categories: standaloneApi.bootstrap().categories })
    ),

  comparePrices: (listId: string) =>
    withFallback(() => req<PriceComparisonResponse>(`/api/v1/lists/${encodeURIComponent(listId)}/compare-prices`), () => standaloneApi.comparePrices(listId)),

  applyChainPrices: (listId: string, chain_id: string) =>
    withFallback(
      () => req<{ applied_chain: string; list: ShoppingList }>(`/api/v1/lists/${encodeURIComponent(listId)}/apply-chain-prices`, { method: 'POST', body: JSON.stringify({ chain_id }) }),
      () => ({ applied_chain: chain_id, list: standaloneApi.getList(listId).list })
    ),

  getActivity: (listId: string) =>
    withFallback(() => req<{ activity: ActivityEntry[] }>(`/api/v1/lists/${encodeURIComponent(listId)}/activity`), () => ({ activity: [] })),

  revertActivity: (activityId: string) =>
    withFallback(() => req<{ reverted: boolean }>(`/api/v1/activity/${encodeURIComponent(activityId)}/revert`, { method: 'POST' }), () => ({ reverted: false })),

  getReceipts: () => withFallback(() => req<{ receipts: Receipt[] }>('/api/v1/receipts'), () => standaloneApi.getReceipts()),

  createReceipt: (body: { store_name: string; branch?: string; list_id?: string | null; total?: number; purchased_at?: string; items?: unknown[]; notes?: string }) =>
    withFallback(() => req<{ receipt: Receipt }>('/api/v1/receipts', { method: 'POST', body: JSON.stringify(body) }), () => standaloneApi.createReceipt(body)),

  deleteReceipt: (id: string) =>
    withFallback(() => req<{ deleted: boolean }>(`/api/v1/receipts/${encodeURIComponent(id)}`, { method: 'DELETE' }), () => standaloneApi.deleteReceipt(id)),

  getAgentsOverview: () => withFallback(() => req<AgentsOverview>('/api/v1/agents/overview'), () => standaloneApi.getAgentsOverview()),

  updateAgentSettings: (mcp_require_token: boolean) =>
    withFallback(() => req<{ mcp_require_token: boolean }>('/api/v1/agents/settings', { method: 'PATCH', body: JSON.stringify({ mcp_require_token }) }), () => ({ mcp_require_token })),

  createAgentToken: (body: { name: string; client_type: string; scopes: string[]; list_ids?: string[] }) =>
    withFallback(
      () => req<{ token_record: AgentToken }>('/api/v1/agents/tokens', { method: 'POST', body: JSON.stringify(body) }),
      () => ({
        token_record: {
          id: `agt_${Date.now()}`,
          name: body.name,
          client_type: body.client_type,
          token_prefix: 'addit_sk_demo',
          token: `addit_sk_local_${Math.random().toString(36).slice(2, 12)}`,
          scopes: body.scopes,
          list_ids: [],
          active: true,
          call_count: 0,
          last_used_at: null,
          created_at: new Date().toISOString(),
        },
      })
    ),

  deleteAgentToken: (id: string) =>
    withFallback(() => req<{ deleted: boolean }>(`/api/v1/agents/tokens/${encodeURIComponent(id)}`, { method: 'DELETE' }), () => ({ deleted: true })),

  requestPairingCode: (client_name: string, client_type = 'mcp') =>
    withFallback(
      () => req<{ code: string; client_name: string; expires_at: string }>('/api/v1/agents/pair/request', { method: 'POST', body: JSON.stringify({ client_name, client_type }) }),
      () => ({ code: 'DEMO2026', client_name, expires_at: new Date(Date.now() + 180000).toISOString() })
    ),

  approvePairingCode: (code: string, name?: string) =>
    withFallback(
      () => req<{ approved: boolean; token: AgentToken }>('/api/v1/agents/pair/approve', { method: 'POST', body: JSON.stringify({ code, name }) }),
      () => ({
        approved: true,
        token: {
          id: `agt_${Date.now()}`,
          name: name || 'Paired Agent',
          client_type: 'mcp',
          token_prefix: 'addit_sk_pair',
          token: `addit_sk_pair_${code}`,
          scopes: ['read', 'write'],
          list_ids: [],
          active: true,
          call_count: 0,
          last_used_at: null,
          created_at: new Date().toISOString(),
        },
      })
    ),

  rejectPairingCode: (code: string) =>
    withFallback(() => req<{ rejected: boolean }>('/api/v1/agents/pair/reject', { method: 'POST', body: JSON.stringify({ code }) }), () => ({ rejected: true })),

  createWebhook: (body: { name: string; url: string; events: string[] }) =>
    withFallback(
      () => req<{ webhook: WebhookRecord }>('/api/v1/agents/webhooks', { method: 'POST', body: JSON.stringify(body) }),
      () => ({ webhook: { id: `whk_${Date.now()}`, ...body, secret: 'whsec_local', active: true, last_triggered_at: null, last_status: null, created_at: new Date().toISOString() } })
    ),

  deleteWebhook: (id: string) =>
    withFallback(() => req<{ deleted: boolean }>(`/api/v1/agents/webhooks/${encodeURIComponent(id)}`, { method: 'DELETE' }), () => ({ deleted: true })),

  testMcp: () =>
    withFallback(
      () => req<{ ok: boolean; tool_count: number; protocol_version: string }>('/api/v1/agents/test-mcp', { method: 'POST' }),
      () => ({ ok: true, tool_count: 17, protocol_version: '2025-03-26 (Static Preview)' })
    ),

  aiChat: (message: string, active_list_id: string, llm_config?: LlmConfig) =>
    withFallback(
      () =>
        req<{
          reply: string;
          engine: string;
          tool_calls: { tool: string; args: Record<string, unknown>; ok: boolean; summary: string }[];
          navigate_tab?: 'lists' | 'prices' | 'receipts' | 'agents';
          select_list_id?: string;
        }>('/api/v1/ai/chat', {
          method: 'POST',
          body: JSON.stringify({ message, active_list_id, llm_config }),
        }),
      () => standaloneApi.aiChat(message, active_list_id, llm_config)
    ),
};

export function subscribeEvents(onEvent: (evt: { type: string; listId?: string; message?: string; actor?: string; actorType?: string; online?: number }) => void) {
  if (staticMode || typeof window === 'undefined') return () => {};

  let stopped = false;
  let pollTimer: number | null = null;
  let lastVersion: string | null = null;
  let es: EventSource | null = null;

  const startPolling = () => {
    if (stopped || pollTimer !== null) return;
    const poll = async () => {
      if (stopped || staticMode) return;
      if (document.visibilityState === 'hidden') return;
      try {
        const sessionTok = getSessionToken();
        const headers: Record<string, string> = sessionTok ? { 'X-Session-Token': sessionTok } : {};
        const res = await fetch(`${getApiBase()}/api/v1/sync-version`, { headers });
        if (!res.ok) return;
        const ct = res.headers.get('content-type') || '';
        if (!ct.includes('application/json')) return;
        const data = (await res.json()) as { version?: string };
        if (data.version) {
          if (lastVersion !== null && data.version !== lastVersion) {
            onEvent({ type: 'sync.updated' });
          }
          lastVersion = data.version;
        }
      } catch {}
    };
    void poll();
    pollTimer = window.setInterval(() => void poll(), 3500);
  };

  const host = window.location.hostname;
  const preferSse = host === 'localhost' || host === '127.0.0.1';

  if (preferSse) {
    try {
      es = new EventSource(`${getApiBase()}/api/events`);
      es.addEventListener('sync', (e) => {
        try {
          onEvent(JSON.parse((e as MessageEvent).data));
        } catch {}
      });
      es.onerror = () => {
        es?.close();
        es = null;
        startPolling();
      };
    } catch {
      startPolling();
    }
  } else {
    startPolling();
  }

  return () => {
    stopped = true;
    if (es) es.close();
    if (pollTimer !== null) window.clearInterval(pollTimer);
  };
}
