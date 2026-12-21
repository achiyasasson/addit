export type ListType = 'shopping' | 'tasks';
export type ViewMode = 'rows' | 'tiles' | 'receipt';
export type HeaderStyle = 'classic' | 'band' | 'bold' | 'cards';
export type MainTab = 'lists' | 'prices' | 'receipts' | 'agents' | 'categories' | 'catalog' | 'tips' | 'settings';
export type Lang = 'he' | 'en';
export type ThemeMode = 'light' | 'dark';

export interface User {
  id: string;
  name: string;
  email: string;
  initials: string;
  color: string;
  role?: 'owner' | 'editor' | 'viewer';
}

export interface Category {
  id: string;
  name_he: string;
  name_en: string;
  color: string;
  icon: string;
  sort_order: number;
  is_custom?: number;
}

export interface UnitOption {
  id: string;
  label_he: string;
  label_en: string;
}

export interface ListItem {
  id: string;
  list_id: string;
  name: string;
  amount: number;
  unit: string;
  category_id: string;
  price: number;
  checked: boolean;
  checked_at: string | null;
  starred: boolean;
  notes: string;
  tags: string[];
  assignee: string;
  due_date: string | null;
  image_url: string;
  barcode: string | null;
  added_by: string;
  added_by_agent: string | null;
  sort_order: number;
  created_at: string;
  updated_at: string;
}

export interface ShoppingList {
  id: string;
  name: string;
  type: ListType;
  color: string;
  share_code: string;
  view_mode: ViewMode;
  header_style: HeaderStyle;
  sort_order: number;
  total_count: number;
  active_count: number;
  checked_count: number;
  active_total: number;
  checked_total: number;
  members: User[];
  items?: ListItem[];
  created_at: string;
  updated_at: string;
}

export interface CatalogItem {
  name: string;
  en: string;
  category: string;
  unit: string;
  price: number;
  barcode: string;
  aliases: string[];
}

export interface ActivityEntry {
  id: string;
  list_id: string;
  actor_name: string;
  actor_type: 'user' | 'agent';
  action: string;
  item_id: string | null;
  item_name: string;
  details: Record<string, unknown>;
  reverted: boolean;
  can_revert: boolean;
  created_at: string;
}

export interface ChainComparison {
  chain_id: string;
  name_he: string;
  name_en: string;
  short: string;
  branch: string;
  color: string;
  total: number;
  deals_count: number;
  items: {
    item_id: string;
    name: string;
    amount: number;
    unit: string;
    unit_price: number;
    line_total: number;
    deal: string | null;
  }[];
}

export interface PriceComparisonResponse {
  list_id: string;
  list_name: string;
  item_count: number;
  using_checked_fallback: boolean;
  cheapest_chain: { chain_id: string; name_he: string; short: string; total: number } | null;
  priciest_chain: { chain_id: string; name_he: string; short: string; total: number } | null;
  max_savings: number;
  chains: ChainComparison[];
  matrix: {
    item_id: string;
    name: string;
    amount: number;
    unit: string;
    category_id: string;
    cheapest_chain_id: string;
    cheapest_total: number;
    prices_by_chain: Record<string, { unit_price: number; line_total: number; deal: string | null }>;
    history_6w: number[];
  }[];
}

export interface ReceiptItem {
  name: string;
  amount: number;
  unit: string;
  price: number;
}

export interface Receipt {
  id: string;
  list_id: string | null;
  store_name: string;
  branch: string;
  total: number;
  purchased_at: string;
  items: ReceiptItem[];
  notes: string;
  created_at: string;
}

export interface AgentToken {
  id: string;
  name: string;
  client_type: string;
  token_prefix: string;
  token?: string;
  scopes: string[];
  list_ids: string[];
  active: boolean;
  call_count: number;
  last_used_at: string | null;
  created_at: string;
}

export interface PairingCode {
  code: string;
  client_name: string;
  client_type: string;
  scopes: string[];
  expires_at: string;
  created_at: string;
}

export interface WebhookRecord {
  id: string;
  name: string;
  url: string;
  events: string[];
  secret: string;
  active: boolean;
  last_triggered_at: string | null;
  last_status: number | null;
  created_at: string;
}

export interface AgentAuditEntry {
  id: string;
  token_id: string | null;
  agent_name: string;
  transport: string;
  tool_name: string;
  args: Record<string, unknown>;
  result_summary: string;
  ok: boolean;
  duration_ms: number;
  created_at: string;
}

export interface AgentsOverview {
  mcp_http_url: string;
  mcp_stdio_command: string;
  openapi_url: string;
  mcp_require_token: boolean;
  tools: { name: string; scope: string; description: string }[];
  tokens: AgentToken[];
  pending_pairings: PairingCode[];
  webhooks: WebhookRecord[];
  audit_log: AgentAuditEntry[];
}

export interface LlmConfig {
  provider: 'local' | 'gemini' | 'openai' | 'openrouter' | 'custom';
  apiKey: string;
  model: string;
  baseUrl?: string;
}

export interface ChatMessage {
  id: string;
  role: 'user' | 'assistant';
  text: string;
  engine?: string;
  tool_calls?: { tool: string; args: Record<string, unknown>; ok: boolean; summary: string }[];
  timestamp: string;
}

export interface RecipeSummary {
  id: string;
  title_he: string;
  count: number;
  names: string[];
}
