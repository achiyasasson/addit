import React, { useEffect, useState } from 'react';
import { api } from '../api';
import type { AgentsOverview, AgentToken, Lang } from '../types';
import { Icon } from './Icons';

interface AgentsHubViewProps {
  lang: Lang;
  onOpenSidebar: () => void;
  onOpenAiDrawer: () => void;
  onNotify: (msg: string) => void;
}

type GuideClient = 'muse' | 'claude' | 'chatgpt' | 'claude-code' | 'antigravity' | 'cursor' | 'windsurf' | 'vscode' | 'rest';

export function AgentsHubView({ lang, onOpenSidebar, onOpenAiDrawer, onNotify }: AgentsHubViewProps) {
  const [data, setData] = useState<AgentsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [testing, setTesting] = useState(false);
  const [testResult, setTestResult] = useState<{ ok: boolean; tool_count: number; protocol_version: string } | null>(null);

  // Token creation
  const [tokenName, setTokenName] = useState('');
  const [tokenClientType, setTokenClientType] = useState('muse');
  const [tokenScope, setTokenScope] = useState<'rw' | 'ro'>('rw');
  const [newlyCreatedToken, setNewlyCreatedToken] = useState<AgentToken | null>(null);

  // 8-char Quick-Pair Code (AddIt /connect style)
  const [pairCodeInput, setPairCodeInput] = useState('');
  const [demoPairCode, setDemoPairCode] = useState<string | null>(null);

  // Webhooks
  const [whName, setWhName] = useState('');
  const [whUrl, setWhUrl] = useState('');

  // Setup guide selector — default directly to Muse (Meta AI)!
  const [guideTab, setGuideTab] = useState<GuideClient>('muse');

  const isHe = lang === 'he';

  async function load() {
    setLoading(true);
    try {
      const ov = await api.getAgentsOverview();
      setData(ov);
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void load();
  }, []);

  function copyText(text: string, label: string) {
    navigator.clipboard?.writeText(text).catch(() => {});
    onNotify(isHe ? `הועתק: ${label}` : `Copied: ${label}`);
  }

  async function handleTestMcp() {
    setTesting(true);
    try {
      const res = await api.testMcp();
      setTestResult(res);
      onNotify(isHe ? `שרת MCP פעיל! זוהו ${res.tool_count} כלים` : `MCP live! ${res.tool_count} tools ready`);
      await load();
    } catch (e) {
      onNotify((e as Error).message);
    } finally {
      setTesting(false);
    }
  }

  async function handleCreateToken(e: React.FormEvent) {
    e.preventDefault();
    if (!tokenName.trim()) return;
    const res = await api.createAgentToken({
      name: tokenName.trim(),
      client_type: tokenClientType,
      scopes: tokenScope === 'ro' ? ['read'] : ['read', 'write'],
    });
    setNewlyCreatedToken(res.token_record);
    setTokenName('');
    onNotify(isHe ? 'מפתח סוכן נוצר בהצלחה' : 'Agent API token created');
    await load();
  }

  async function handleApproveCode(codeToApprove: string) {
    if (!codeToApprove.trim()) return;
    try {
      const res = await api.approvePairingCode(codeToApprove.trim());
      setNewlyCreatedToken(res.token);
      setPairCodeInput('');
      setDemoPairCode(null);
      onNotify(isHe ? `אושר חיבור לסוכן "${res.token.name}"!` : `Approved "${res.token.name}"!`);
      await load();
    } catch (e) {
      onNotify((e as Error).message);
    }
  }

  async function handleDemoPairRequest() {
    const res = await api.requestPairingCode('Claude / External Agent (Test)', 'mcp');
    setDemoPairCode(res.code);
    setPairCodeInput(res.code);
    onNotify(isHe ? `נוצר קוד אישור ל-3 דקות: ${res.code}` : `Generated 3-min pairing code: ${res.code}`);
    await load();
  }

  async function handleCreateWebhook(e: React.FormEvent) {
    e.preventDefault();
    if (!whName.trim() || !whUrl.trim()) return;
    await api.createWebhook({
      name: whName.trim(),
      url: whUrl.trim(),
      events: ['item.added', 'item.checked', 'cart.cleared', 'receipt.saved', 'list.created'],
    });
    setWhName('');
    setWhUrl('');
    onNotify(isHe ? 'Webhook חובר בהצלחה' : 'Webhook added');
    await load();
  }

  const mcpUrl = data?.mcp_http_url || 'https://addit-pro.addit-pro.workers.dev/mcp';
  const stdioCmd = data?.mcp_stdio_command || 'npx -y mcp-remote https://addit-pro.addit-pro.workers.dev/mcp';
  const openApiUrl = data?.openapi_url || 'https://addit-pro.addit-pro.workers.dev/openapi.json';
  const sampleToken = newlyCreatedToken?.token || 'addit_sk_YOUR_TOKEN';
  const musePrompt = `Create a custom connector named AddIt. Transport: remote streamable HTTP. Server URL: ${mcpUrl}. Auth: OAuth.`;

  const guideSnippets: Record<GuideClient, { title: string; where: string; steps: string[]; code: string }> = {
    muse: {
      title: 'Muse (Meta AI)',
      where: isHe ? 'העוזר של Meta — מוסיפים מחבר ישירות מתוך הצ׳אט' : "Meta's Muse — add connector directly from chat",
      steps: [
        isHe ? 'ב-Muse אין כפתור להוספת מחבר. העתיקו את הבקשה שלמטה ושלחו אותה ל-Muse בצ׳אט.' : 'Copy the prompt below and send it to Muse in chat.',
        isHe ? 'פתחו את קישור ההתחברות ש-Muse מציג ולחצו "אשר חיבור" במסך האישור של AddIt.' : 'Open the sign-in link Muse shows and click Approve in AddIt.',
        isHe ? 'מעכשיו אפשר לבקש מ-Muse להוסיף מוצרים, להפוך מתכון לרשימת קניות או להשוות מחירים!' : 'Now ask Muse to add items, turn recipes into lists, or compare prices!',
      ],
      code: musePrompt,
    },
    claude: {
      title: 'Claude',
      where: isHe ? 'claude.ai, אפליקציית המחשב ואפליקציות הטלפון של Claude' : 'claude.ai, Claude desktop & mobile apps',
      steps: [
        isHe ? 'ב-claude.ai או באפליקציית Claude למחשב, פתחו Customize ← Connectors (או Settings ← Connectors).' : 'In claude.ai, open Customize -> Connectors.',
        isHe ? `בחרו Add custom connector. שם: AddIt. כתובת: ${mcpUrl}` : `Click Add custom connector. Name: AddIt. URL: ${mcpUrl}`,
        isHe ? 'בחרו Connect ולחצו "אשר חיבור". מעכשיו AddIt עובד גם באפליקציית Claude בטלפון!' : 'Click Connect and approve OAuth access.',
      ],
      code: `Name: AddIt\nRemote MCP Server URL: ${mcpUrl}\nAuth: OAuth 2.1 (Automatic Discovery)`,
    },
    chatgpt: {
      title: 'ChatGPT',
      where: isHe ? 'chatgpt.com — Settings ← Apps ← Developer mode' : 'chatgpt.com — Developer mode / Apps',
      steps: [
        isHe ? 'היכנסו ל-Settings ← Apps ← Advanced settings והפעילו Developer mode.' : 'Go to Settings -> Apps -> Advanced settings and enable Developer mode.',
        isHe ? `בחרו Create app. שם: AddIt. כתובת: ${mcpUrl}. אימות: OAuth.` : `Select Create app. Name: AddIt. URL: ${mcpUrl}. Auth: OAuth.`,
        isHe ? 'לחצו "אשר חיבור" ואחר כך בקשו מ-ChatGPT להשתמש ב-AddIt בשיחה.' : 'Approve access and ask ChatGPT to use AddIt in chat.',
      ],
      code: `MCP Server URL: ${mcpUrl}\nAuth: OAuth\nOpenAPI 3.1 Spec: ${openApiUrl}`,
    },
    'claude-code': {
      title: 'Claude Code',
      where: isHe ? 'טרמינל (CLI)' : 'Terminal CLI',
      steps: [
        isHe ? 'הריצו את הפקודה בטרמינל ואז הקלידו /mcp ובחרו addit להתחברות OAuth:' : 'Run in terminal, then run /mcp to authenticate:',
      ],
      code: `claude mcp add --transport http addit ${mcpUrl}`,
    },
    antigravity: {
      title: 'Antigravity',
      where: 'mcp_config.json (Streamable HTTP + OAuth)',
      steps: [
        isHe ? 'הוסיפו את השרת לקובץ mcp_config.json:' : 'Add to mcp_config.json:',
      ],
      code: JSON.stringify({ mcpServers: { addit: { serverUrl: mcpUrl } } }, null, 2),
    },
    cursor: {
      title: 'Cursor',
      where: 'Cursor Settings → MCP (mcp.json)',
      steps: [isHe ? 'הוסיפו תחת mcpServers בקובץ mcp.json ואז לחצו Connect:' : 'Add under mcpServers in mcp.json and click Connect:'],
      code: JSON.stringify({ mcpServers: { addit: { url: mcpUrl } } }, null, 2),
    },
    windsurf: {
      title: 'Windsurf',
      where: 'Cascade → MCP servers (mcp_config.json)',
      steps: [isHe ? 'הוסיפו תחת mcpServers בקובץ mcp_config.json:' : 'Add under mcpServers in mcp_config.json:'],
      code: JSON.stringify({ mcpServers: { addit: { serverUrl: mcpUrl } } }, null, 2),
    },
    vscode: {
      title: 'VS Code (Copilot)',
      where: 'Command Palette → MCP: Add Server → HTTP',
      steps: [isHe ? 'הוסיפו ל-.vscode/mcp.json או דרך Command Palette:' : 'Add to .vscode/mcp.json:'],
      code: JSON.stringify({ servers: { addit: { type: 'http', url: mcpUrl } } }, null, 2),
    },
    rest: {
      title: 'REST / curl / n8n',
      where: isHe ? 'כל סוכן, סקריפט או אוטומציה' : 'Any agent, script, or automation',
      steps: [isHe ? 'דוגמה להוספת מוצרים ישירות דרך ה-REST API:' : 'Direct REST API example:'],
      code: `curl -X POST ${mcpUrl.replace('/mcp', '/api/v1/lists/lst_weekly/items')} \\\n  -H "Authorization: Bearer ${sampleToken}" \\\n  -H "Content-Type: application/json" \\\n  -d '{"text": "2 ק״ג עגבניות\\n3 חלב 3%"}'`,
    },
  };

  return (
    <div className="main-pane">
      <header className="addit-curved-header">
        <div className="addit-bar-top">
          <div className="addit-header-title-wrap">
            <button type="button" className="addit-header-btn mobile-only" onClick={onOpenSidebar} aria-label={isHe ? 'תפריט' : 'Menu'}>
              <Icon name="menu" size={22} />
            </button>
            <div>
              <h1 className="addit-header-title">{isHe ? 'עוזרי AI וחיבור MCP' : 'AI Agents & MCP'}</h1>
              <div className="addit-header-sub">
                <span>
                  {isHe
                    ? 'חברו את AddIt ל-Claude, ChatGPT, Antigravity, Cursor וכל סוכן AI — בחינם'
                    : 'Connect Claude, ChatGPT, Antigravity, Cursor & any AI agent — free'}
                </span>
              </div>
            </div>
          </div>
          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <button type="button" className="addit-header-pill" onClick={onOpenAiDrawer}>
              <Icon name="sparkles" size={15} />
              <span>{isHe ? 'עוזר AI' : 'AI Chat'}</span>
            </button>
            <button type="button" className="addit-header-pill" onClick={() => void handleTestMcp()} disabled={testing}>
              <Icon name="terminal" size={15} />
              <span>{testing ? (isHe ? 'בודק...' : 'Testing...') : (isHe ? 'בדוק MCP' : 'Test MCP')}</span>
            </button>
          </div>
        </div>
      </header>

      <div className="content-container">
        {loading && !data ? (
          <div className="skeleton-line" style={{ height: 140 }} />
        ) : (
          <>
            {/* 1. MCP Server Endpoints & Live Status */}
            <section className="section-panel">
              <div className="section-panel-head">
                <h2 className="section-panel-title">
                  <Icon name="bot" size={22} />
                  <span>{isHe ? 'כתובות שרת ה-MCP וה-API' : 'MCP & OpenAPI Endpoints'}</span>
                </h2>
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                  <span className="badge badge-success">
                    {isHe ? `${data?.tools.length || 17} כלים פעילים` : `${data?.tools.length || 17} Active Tools`}
                  </span>
                  {testResult && (
                    <span className="badge badge-primary num-ltr">
                      MCP {testResult.protocol_version} OK
                    </span>
                  )}
                </div>
              </div>

              <div>
                <div className="field-label">{isHe ? 'כתובת מחבר MCP מרוחק (Streamable HTTP JSON-RPC 2.0)' : 'Remote MCP Connector URL (Streamable HTTP)'}</div>
                <div className="code-box">
                  <span>{mcpUrl}</span>
                  <button type="button" className="btn btn-secondary" onClick={() => copyText(mcpUrl, 'MCP URL')}>
                    <Icon name="copy" size={16} />
                    {isHe ? 'העתק' : 'Copy'}
                  </button>
                </div>
              </div>

              <div>
                <div className="field-label">{isHe ? 'שרת MCP מקומי (Local Stdio — מתעדכן בזמן אמת בדפדפן)' : 'Local Stdio MCP Server Command'}</div>
                <div className="code-box">
                  <span>{stdioCmd}</span>
                  <button type="button" className="btn btn-secondary" onClick={() => copyText(stdioCmd, 'Stdio Command')}>
                    <Icon name="copy" size={16} />
                    {isHe ? 'העתק' : 'Copy'}
                  </button>
                </div>
              </div>

              <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', flexWrap: 'wrap', gap: 'var(--space-3)', paddingTop: 'var(--space-2)', borderTop: 'var(--border-flat)' }}>
                <div>
                  <strong>{isHe ? 'דרוש מפתח Bearer API בחיבור MCP' : 'Require Bearer API Key for MCP'}</strong>
                  <div style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)' }}>
                    {isHe
                      ? 'כשכבוי — מאפשר חיבור מקומי מהיר מיד. כשדלוק — כל סוכן חייב מפתח מאושר עם הרשאות מוגדרות.'
                      : 'When off, local agents connect instantly. Turn on to enforce scoped Bearer tokens.'}
                  </div>
                </div>
                <button
                  type="button"
                  className={`btn ${data?.mcp_require_token ? 'btn-primary' : 'btn-secondary'}`}
                  onClick={async () => {
                    await api.updateAgentSettings(!data?.mcp_require_token);
                    await load();
                  }}
                >
                  <Icon name="shield" size={18} />
                  <span>{data?.mcp_require_token ? (isHe ? 'אימות מפתח חובה: פעיל' : 'Token Required: ON') : (isHe ? 'מצב פתוח מקומי: פעיל' : 'Open Local Mode: ON')}</span>
                </button>
              </div>
            </section>

            {/* 2. Quick-Pair 8-Character Approval Flow (Matches AddIt /connect!) */}
            <section className="section-panel">
              <div className="section-panel-head">
                <h2 className="section-panel-title">
                  <Icon name="shield" size={22} />
                  <span>{isHe ? 'אישור חיבור מהיר בקוד (8 תווים — כמו ב-AddIt)' : '8-Character Quick-Pair Approval'}</span>
                </h2>
                <button type="button" className="btn btn-secondary" onClick={() => void handleDemoPairRequest()}>
                  {isHe ? 'צור בקשת קוד לבדיקה' : 'Generate Test Code'}
                </button>
              </div>
              <p className="page-subtitle">
                {isHe
                  ? 'כשסוכן חיצוני מבקש להתחבר ללא סיסמה, הוא מציג קוד בן 8 תווים שתקף ל-3 דקות. הזינו אותו כאן כדי לאשר ולייצר לו הרשאה.'
                  : 'When an external AI assistant requests pairing without a password, enter its 8-character code here within 3 minutes.'}
              </p>

              <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                <input
                  className="input num-ltr"
                  style={{ maxWidth: 260, fontFamily: 'var(--font-mono)', fontWeight: 700, letterSpacing: '0.12em', textTransform: 'uppercase' }}
                  placeholder="ABCD2345"
                  maxLength={8}
                  value={pairCodeInput}
                  onChange={(e) => setPairCodeInput(e.target.value.toUpperCase())}
                />
                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={pairCodeInput.trim().length < 6}
                  onClick={() => void handleApproveCode(pairCodeInput)}
                >
                  <Icon name="check" size={18} />
                  <span>{isHe ? 'אשר חיבור סוכן' : 'Approve Connection'}</span>
                </button>
              </div>

              {demoPairCode && (
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)', flexWrap: 'wrap' }}>
                  <span>{isHe ? 'קוד ממתין לאישור:' : 'Pending demo code:'}</span>
                  <span className="pair-code-display">{demoPairCode}</span>
                </div>
              )}

              {data && data.pending_pairings.length > 0 && (
                <div className="flat-list">
                  {data.pending_pairings.map((p) => (
                    <div key={p.code} className="flat-list-row">
                      <div>
                        <strong className="num-ltr" style={{ fontFamily: 'var(--font-mono)' }}>{p.code}</strong> · {p.client_name}
                      </div>
                      <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                        <button type="button" className="btn btn-primary" onClick={() => void handleApproveCode(p.code)}>
                          {isHe ? 'אשר' : 'Approve'}
                        </button>
                        <button
                          type="button"
                          className="btn btn-ghost"
                          onClick={async () => {
                            await api.rejectPairingCode(p.code);
                            await load();
                          }}
                        >
                          {isHe ? 'דחה' : 'Reject'}
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 3. Scoped API Keys / Connected Agents */}
            <section className="section-panel">
              <h2 className="section-panel-title">
                <Icon name="key" size={22} />
                <span>{isHe ? 'מפתחות API וסוכנים מחוברים' : 'Scoped Agent API Keys'}</span>
              </h2>

              <form onSubmit={handleCreateToken} style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                <input
                  className="input"
                  style={{ flex: '1 1 200px' }}
                  value={tokenName}
                  onChange={(e) => setTokenName(e.target.value)}
                  placeholder={isHe ? 'שם הסוכן (למשל: Claude Desktop, סוכן מתכונים)' : 'Agent name (e.g. Claude Desktop)'}
                  required
                />
                <select
                  className="select"
                  style={{ width: 'auto' }}
                  value={tokenClientType}
                  onChange={(e) => setTokenClientType(e.target.value)}
                >
                  <option value="claude">Claude / MCP</option>
                  <option value="chatgpt">ChatGPT</option>
                  <option value="antigravity">Antigravity</option>
                  <option value="cursor">Cursor / IDE</option>
                  <option value="rest">REST / Automation</option>
                </select>
                <select
                  className="select"
                  style={{ width: 'auto' }}
                  value={tokenScope}
                  onChange={(e) => setTokenScope(e.target.value as 'rw' | 'ro')}
                >
                  <option value="rw">{isHe ? 'קריאה וכתיבה (מלא)' : 'Read & Write'}</option>
                  <option value="ro">{isHe ? 'קריאה בלבד' : 'Read Only'}</option>
                </select>
                <button type="submit" className="btn btn-primary">
                  <Icon name="plus" size={18} />
                  <span>{isHe ? 'צור מפתח' : 'Create Key'}</span>
                </button>
              </form>

              {newlyCreatedToken?.token && (
                <div className="hero-banner" style={{ borderInlineStartColor: 'var(--color-primary)' }}>
                  <div style={{ minWidth: 0, flex: 1 }}>
                    <span className="badge badge-success">{isHe ? 'מפתח חדש — העתיקו ושמרו כעת' : 'New Secret Key — Copy Now'}</span>
                    <div className="code-box" style={{ marginTop: 'var(--space-2)' }}>
                      <span>{newlyCreatedToken.token}</span>
                      <button
                        type="button"
                        className="btn btn-primary"
                        onClick={() => copyText(newlyCreatedToken.token!, 'API Token')}
                      >
                        <Icon name="copy" size={16} />
                        {isHe ? 'העתק' : 'Copy'}
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {data && data.tokens.length > 0 ? (
                <div className="flat-list">
                  {data.tokens.map((tok) => (
                    <div key={tok.id} className="flat-list-row">
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                          <strong>{tok.name}</strong>
                          <span className="badge badge-neutral">{tok.client_type}</span>
                          <span className="badge badge-primary">{tok.scopes.join(', ')}</span>
                        </div>
                        <div style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)' }}>
                          <span className="num-ltr" style={{ fontFamily: 'var(--font-mono)' }}>{tok.token_prefix}…</span> ·{' '}
                          {isHe ? `${tok.call_count} קריאות` : `${tok.call_count} calls`}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={async () => {
                          await api.deleteAgentToken(tok.id);
                          onNotify(isHe ? 'הגישה של הסוכן בוטלה' : 'Agent revoked');
                          await load();
                        }}
                      >
                        {isHe ? 'נתק סוכן' : 'Revoke'}
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="page-subtitle">{isHe ? 'אין עדיין מפתחות שמורים. צור מפתח מעלה או חבר סוכן ישירות לכתובת ה-MCP.' : 'No API keys created yet.'}</p>
              )}
            </section>

            {/* 4. Ready-to-Copy Guides for 8 AI Clients */}
            <section className="section-panel">
              <h2 className="section-panel-title">
                <Icon name="terminal" size={22} />
                <span>{isHe ? 'מדריכי חיבור מוכנים להדבקה (8 פלטפורמות)' : 'Ready-to-Copy Setup Guides (8 Clients)'}</span>
              </h2>

              <div className="filter-strip">
                {(Object.keys(guideSnippets) as GuideClient[]).map((k) => (
                  <button
                    key={k}
                    type="button"
                    className={`tag-pill ${guideTab === k ? 'is-active' : ''}`}
                    onClick={() => setGuideTab(k)}
                  >
                    {guideSnippets[k].title}
                  </button>
                ))}
              </div>

              <div>
                <div style={{ fontWeight: 700 }}>{guideSnippets[guideTab].title}</div>
                <div style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)', marginBottom: 'var(--space-2)' }}>
                  {guideSnippets[guideTab].where}
                </div>
                <ol style={{ margin: '0 0 var(--space-2)', paddingInlineStart: 'var(--space-5)', fontSize: 'var(--text-second)' }}>
                  {guideSnippets[guideTab].steps.map((s, idx) => (
                    <li key={idx}>{s}</li>
                  ))}
                </ol>
                <pre className="code-block">{guideSnippets[guideTab].code}</pre>
                <div style={{ marginTop: 'var(--space-2)' }}>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => copyText(guideSnippets[guideTab].code, guideSnippets[guideTab].title)}
                  >
                    <Icon name="copy" size={16} />
                    {isHe ? 'העתק הגדרה' : 'Copy Config'}
                  </button>
                </div>
              </div>
            </section>

            {/* 5. Outgoing Webhooks */}
            <section className="section-panel">
              <h2 className="section-panel-title">
                <Icon name="webhook" size={22} />
                <span>{isHe ? 'Webhooks יוצאים לסוכנים ואוטומציות' : 'Outgoing Event Webhooks'}</span>
              </h2>
              <p className="page-subtitle">
                {isHe
                  ? 'שלחו עדכון חתום (HMAC-SHA256) לסוכן אוטומטי, שרת n8n או בוט וואטסאפ בכל פעם שמוסיפים מוצר או מרוקנים עגלה.'
                  : 'Push signed HMAC-SHA256 webhook events when items are added, checked, or receipts saved.'}
              </p>
              <form onSubmit={handleCreateWebhook} style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                <input
                  className="input"
                  style={{ flex: '1 1 160px' }}
                  placeholder={isHe ? 'שם (למשל: בוט תזכורות)' : 'Webhook name'}
                  value={whName}
                  onChange={(e) => setWhName(e.target.value)}
                  required
                />
                <input
                  className="input num-ltr"
                  style={{ flex: '2 1 240px' }}
                  placeholder="https://your-agent.example/webhook"
                  value={whUrl}
                  onChange={(e) => setWhUrl(e.target.value)}
                  required
                />
                <button type="submit" className="btn btn-secondary">
                  <Icon name="plus" size={18} />
                  {isHe ? 'הוסף Webhook' : 'Add Webhook'}
                </button>
              </form>

              {data && data.webhooks.length > 0 && (
                <div className="flat-list">
                  {data.webhooks.map((w) => (
                    <div key={w.id} className="flat-list-row">
                      <div style={{ minWidth: 0 }}>
                        <strong>{w.name}</strong>
                        <div className="num-ltr truncate" style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)', maxWidth: 380 }}>
                          {w.url}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="icon-btn"
                        onClick={async () => {
                          await api.deleteWebhook(w.id);
                          await load();
                        }}
                        aria-label="Delete webhook"
                      >
                        <Icon name="trash" size={18} />
                      </button>
                    </div>
                  ))}
                </div>
              )}
            </section>

            {/* 6. Live Agent Audit Log + MCP Tools List */}
            <section className="section-panel">
              <div className="section-panel-head">
                <h2 className="section-panel-title">
                  <Icon name="clock" size={22} />
                  <span>{isHe ? 'יומן פעולות סוכני AI בזמן אמת' : 'Live AI Agent Audit Log'}</span>
                </h2>
                <button type="button" className="btn btn-secondary" onClick={() => void load()}>
                  {isHe ? 'רענן יומן' : 'Refresh'}
                </button>
              </div>

              {data && data.audit_log.length > 0 ? (
                <div className="flat-list">
                  {data.audit_log.slice(0, 15).map((entry) => (
                    <div key={entry.id} className="flat-list-row">
                      <div>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                          <span className={`badge ${entry.ok ? 'badge-success' : 'badge-error'}`}>{entry.transport}</span>
                          <strong className="num-ltr" style={{ fontFamily: 'var(--font-mono)' }}>{entry.tool_name}</strong>
                          <span style={{ color: 'var(--color-text-2)', fontSize: 'var(--text-second)' }}>({entry.agent_name})</span>
                        </div>
                        <div style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)', marginTop: 2 }}>
                          {entry.result_summary}
                        </div>
                      </div>
                      <span className="badge badge-neutral num-ltr">{entry.duration_ms}ms</span>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="page-subtitle">
                  {isHe
                    ? 'עדיין לא נרשמו קריאות סוכנים. לחץ על "נסה את העוזר המובנה" או "בדוק חיבור MCP חי" כדי לראות פעולות כאן בזמן אמת.'
                    : 'No agent calls recorded yet. Try the Built-in AI Assistant or click Test Live MCP.'}
                </p>
              )}
            </section>

            {/* 7. Complete MCP Tool Schema Catalog */}
            {data && (
              <section className="section-panel">
                <h2 className="section-panel-title">
                  <Icon name="checklist" size={22} />
                  <span>{isHe ? `כל ${data.tools.length} כלי ה-MCP הזמינים לסוכנים` : `All ${data.tools.length} Available MCP Tools`}</span>
                </h2>
                <div className="flat-list">
                  {data.tools.map((t) => (
                    <div key={t.name} className="flat-list-row">
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                          <strong className="num-ltr" style={{ fontFamily: 'var(--font-mono)' }}>{t.name}</strong>
                          <span className={`badge ${t.scope === 'write' ? 'badge-warning' : 'badge-neutral'}`}>{t.scope}</span>
                        </div>
                        <div style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)', marginTop: 2 }}>{t.description}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
