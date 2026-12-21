import React, { useEffect, useState } from 'react';
import { api } from '../api';
import type { AgentsOverview, AgentToken, Lang } from '../types';
import { Icon } from './Icons';

interface AgentsHubViewProps {
  lang: Lang;
  onBack: () => void;
  onOpenAiDrawer: () => void;
  onNotify: (msg: string) => void;
}

type HubSection = 'connect' | 'connected' | 'advanced';
type GuideClient = 'muse' | 'claude' | 'chatgpt' | 'claude-code' | 'cursor' | 'windsurf' | 'vscode' | 'antigravity';

export function AgentsHubView({ lang, onBack, onOpenAiDrawer, onNotify }: AgentsHubViewProps) {
  const [data, setData] = useState<AgentsOverview | null>(null);
  const [loading, setLoading] = useState(true);
  const [section, setSection] = useState<HubSection>('connect');
  const [guideTab, setGuideTab] = useState<GuideClient>('muse');
  const [copiedId, setCopiedId] = useState<string | null>(null);

  const [testing, setTesting] = useState(false);
  const [testOk, setTestOk] = useState<boolean | null>(null);

  // Advanced tab state
  const [tokenName, setTokenName] = useState('');
  const [tokenClientType, setTokenClientType] = useState('muse');
  const [tokenScope, setTokenScope] = useState<'rw' | 'ro'>('rw');
  const [newlyCreatedToken, setNewlyCreatedToken] = useState<AgentToken | null>(null);
  const [pairCodeInput, setPairCodeInput] = useState('');
  const [whName, setWhName] = useState('');
  const [whUrl, setWhUrl] = useState('');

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

  function copyText(text: string, label: string, key = 'main') {
    navigator.clipboard?.writeText(text).catch(() => {});
    setCopiedId(key);
    onNotify(isHe ? `הועתק: ${label}` : `Copied: ${label}`);
    setTimeout(() => {
      setCopiedId((prev) => (prev === key ? null : prev));
    }, 2200);
  }

  async function handleTestMcp() {
    setTesting(true);
    try {
      const res = await api.testMcp();
      setTestOk(res.ok);
      onNotify(isHe ? `החיבור תקין! ${res.tool_count} כלים פעילים` : `MCP live! ${res.tool_count} tools ready`);
      await load();
    } catch (e) {
      setTestOk(false);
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
      onNotify(isHe ? `אושר חיבור לסוכן "${res.token.name}"!` : `Approved "${res.token.name}"!`);
      await load();
    } catch (e) {
      onNotify((e as Error).message);
    }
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
  const musePrompt = `Create a custom connector named AddIt. Transport: remote streamable HTTP. Server URL: ${mcpUrl}. Auth: OAuth.`;

  const guides: Record<
    GuideClient,
    {
      name: string;
      badge: string;
      shortDesc: string;
      ctaLabel: string;
      copyPayload: string;
      copyName: string;
      steps: string[];
    }
  > = {
    muse: {
      name: 'Meta Muse',
      badge: isHe ? 'מומלץ' : 'Popular',
      shortDesc: isHe ? 'מדביקים הודעה אחת בצ׳אט של Muse ומאשרים עם Google' : 'Paste one message in Muse chat & approve with Google',
      ctaLabel: isHe ? 'העתק הודעה ל-Muse' : 'Copy Muse Prompt',
      copyPayload: musePrompt,
      copyName: 'Meta Muse',
      steps: [
        isHe ? 'העתק את ההודעה למטה ושלח אותה ל-Muse בצ׳אט.' : 'Copy the prompt below and send it to Muse in chat.',
        isHe ? 'לחץ על קישור ההתחברות ש-Muse מחזיר והתחבר עם Google.' : 'Open the sign-in link Muse shows and sign in with Google.',
        isHe ? 'בקש מ-Muse להוסיף מוצרים, מתכונים או להשוות מחירים!' : 'Ask Muse to add items, recipes, or compare prices!',
      ],
    },
    claude: {
      name: 'Claude',
      badge: isHe ? 'ווב וטלפון' : 'Web & App',
      shortDesc: isHe ? 'מחברים פעם אחת ב-claude.ai וזה עובד גם בטלפון' : 'Connect once on claude.ai — works on desktop & mobile',
      ctaLabel: isHe ? 'העתק כתובת MCP ל-Claude' : 'Copy MCP URL for Claude',
      copyPayload: mcpUrl,
      copyName: 'Claude MCP URL',
      steps: [
        isHe ? 'ב-claude.ai פתח Settings ← Connectors ← Add custom connector.' : 'In claude.ai open Settings → Connectors → Add custom connector.',
        isHe ? 'שם: AddIt · הדבק את כתובת ה-MCP שהועתקה.' : 'Name: AddIt · Paste the copied MCP URL.',
        isHe ? 'לחץ Connect, התחבר עם Google ואשר חיבור.' : 'Click Connect, sign in with Google, and approve.',
      ],
    },
    chatgpt: {
      name: 'ChatGPT',
      badge: 'Apps / MCP',
      shortDesc: isHe ? 'חיבור ישיר דרך Settings ← Apps ב-chatgpt.com' : 'Connect directly via Settings → Apps on chatgpt.com',
      ctaLabel: isHe ? 'העתק כתובת MCP ל-ChatGPT' : 'Copy MCP URL for ChatGPT',
      copyPayload: mcpUrl,
      copyName: 'ChatGPT MCP URL',
      steps: [
        isHe ? 'ב-chatgpt.com פתח Settings ← Apps והפעל Developer mode.' : 'In chatgpt.com open Settings → Apps and enable Developer mode.',
        isHe ? 'לחץ Create app, שם: AddIt, הדבק את כתובת ה-MCP ובחר Auth: OAuth.' : 'Click Create app, Name: AddIt, paste MCP URL, Auth: OAuth.',
        isHe ? 'התחבר עם Google ואשר חיבור.' : 'Sign in with Google and approve.',
      ],
    },
    'claude-code': {
      name: 'Claude Code',
      badge: 'CLI',
      shortDesc: isHe ? 'פקודת טרמינל אחת' : 'Single terminal command',
      ctaLabel: isHe ? 'העתק פקודה' : 'Copy Command',
      copyPayload: `claude mcp add --transport http addit ${mcpUrl}`,
      copyName: 'Claude Code CLI',
      steps: [
        isHe ? 'הרץ את הפקודה בטרמינל.' : 'Run the command in your terminal.',
        isHe ? 'הקלד /mcp ובחר addit להתחברות OAuth עם Google.' : 'Run /mcp and pick addit to sign in with Google.',
      ],
    },
    cursor: {
      name: 'Cursor',
      badge: 'IDE',
      shortDesc: 'mcp.json',
      ctaLabel: isHe ? 'העתק הגדרת JSON' : 'Copy JSON',
      copyPayload: JSON.stringify({ mcpServers: { addit: { url: mcpUrl } } }, null, 2),
      copyName: 'Cursor mcp.json',
      steps: [
        isHe ? 'הוסף את הקוד לקובץ mcp.json ב-Cursor Settings ← MCP.' : 'Paste into mcp.json in Cursor Settings → MCP.',
        isHe ? 'לחץ Connect ואשר עם Google.' : 'Click Connect and approve with Google.',
      ],
    },
    windsurf: {
      name: 'Windsurf',
      badge: 'IDE',
      shortDesc: 'mcp_config.json',
      ctaLabel: isHe ? 'העתק הגדרת JSON' : 'Copy JSON',
      copyPayload: JSON.stringify({ mcpServers: { addit: { serverUrl: mcpUrl } } }, null, 2),
      copyName: 'Windsurf config',
      steps: [
        isHe ? 'הוסף תחת Cascade ← MCP servers בקובץ mcp_config.json.' : 'Add under Cascade → MCP servers in mcp_config.json.',
      ],
    },
    vscode: {
      name: 'VS Code',
      badge: 'Copilot',
      shortDesc: '.vscode/mcp.json',
      ctaLabel: isHe ? 'העתק הגדרת JSON' : 'Copy JSON',
      copyPayload: JSON.stringify({ servers: { addit: { type: 'http', url: mcpUrl } } }, null, 2),
      copyName: 'VS Code mcp.json',
      steps: [
        isHe ? 'הוסף לקובץ .vscode/mcp.json או דרך Command Palette ← MCP: Add Server.' : 'Add to .vscode/mcp.json or Command Palette → MCP: Add Server.',
      ],
    },
    antigravity: {
      name: 'Antigravity',
      badge: 'MCP',
      shortDesc: 'mcp_config.json',
      ctaLabel: isHe ? 'העתק הגדרת JSON' : 'Copy JSON',
      copyPayload: JSON.stringify({ mcpServers: { addit: { serverUrl: mcpUrl } } }, null, 2),
      copyName: 'Antigravity config',
      steps: [
        isHe ? 'הוסף לקובץ mcp_config.json ואשר חיבור OAuth.' : 'Add to mcp_config.json and approve OAuth.',
      ],
    },
  };

  const activeGuide = guides[guideTab];
  const connectedCount = data?.tokens.length || 0;
  const primaryClients: GuideClient[] = ['muse', 'claude', 'chatgpt'];
  const devClients: GuideClient[] = ['claude-code', 'cursor', 'windsurf', 'vscode', 'antigravity'];

  return (
    <div className="main-pane">
      {/* Clean AddIt Curved Header matching ListsHomeView */}
      <header className="addit-curved-header addit-home-header">
        <div className="addit-bar-top">
          <button type="button" className="addit-header-btn" onClick={onBack} aria-label={isHe ? 'חזרה' : 'Back'}>
            <Icon name={isHe ? 'arrow-right' : 'arrow-left'} size={22} />
          </button>
          <div style={{ flex: 1 }} />
          <button type="button" className="addit-header-pill" onClick={onOpenAiDrawer}>
            <Icon name="sparkles" size={15} />
            <span>{isHe ? 'צ׳אט AI' : 'AI Chat'}</span>
          </button>
        </div>
        <h1 className="addit-home-title">{isHe ? 'עוזרי AI' : 'AI Assistants'}</h1>
        <p className="ai-header-sub">
          {isHe ? 'חבר את Muse, Claude או ChatGPT לרשימות הפרטיות שלך' : 'Connect Muse, Claude, or ChatGPT to your personal lists'}
        </p>
      </header>

      <div className="addit-home-body">
        {/* Floating 3-Tab Pill Bar (AddIt Signature) */}
        <div className="addit-floating-tabs is-3col" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={section === 'connect'}
            className={`addit-floating-tab ${section === 'connect' ? 'is-active' : ''}`}
            onClick={() => setSection('connect')}
          >
            <span>{isHe ? 'חיבור מהיר' : 'Connect'}</span>
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === 'connected'}
            className={`addit-floating-tab ${section === 'connected' ? 'is-active' : ''}`}
            onClick={() => setSection('connected')}
          >
            <span>{isHe ? 'מחוברים' : 'Connected'}</span>
            {connectedCount > 0 && <span className="addit-floating-tab-count num-ltr">({connectedCount})</span>}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={section === 'advanced'}
            className={`addit-floating-tab ${section === 'advanced' ? 'is-active' : ''}`}
            onClick={() => setSection('advanced')}
          >
            <span>{isHe ? 'מתקדם' : 'Advanced'}</span>
          </button>
        </div>

        {loading && !data ? (
          <div className="skeleton-line" style={{ height: 140 }} />
        ) : section === 'connect' ? (
          <>
            {/* 1. Primary 3 Assistant Cards (Muse, Claude, ChatGPT) */}
            <div className="ai-picker-grid" role="radiogroup" aria-label={isHe ? 'בחר עוזר AI' : 'Choose AI Assistant'}>
              {primaryClients.map((key) => {
                const g = guides[key];
                const active = guideTab === key;
                return (
                  <button
                    key={key}
                    type="button"
                    className={`ai-picker-card ${active ? 'is-active' : ''}`}
                    onClick={() => setGuideTab(key)}
                  >
                    <div className="ai-picker-top">
                      <strong>{g.name}</strong>
                      <span className={`badge ${active ? 'badge-primary' : 'badge-neutral'}`}>{g.badge}</span>
                    </div>
                  </button>
                );
              })}
            </div>

            {/* Secondary developer clients row (compact) */}
            <div className="ai-dev-chips">
              <span className="ai-dev-label">{isHe ? 'עוד כלים:' : 'More:'}</span>
              {devClients.map((key) => (
                <button
                  key={key}
                  type="button"
                  className={`tag-pill ${guideTab === key ? 'is-active' : ''}`}
                  onClick={() => setGuideTab(key)}
                >
                  {guides[key].name}
                </button>
              ))}
            </div>

            {/* 2. Single Clean Focused Connect Card */}
            <section className="ai-connect-card">
              <div className="ai-connect-head">
                <div>
                  <h2 className="ai-connect-title">{activeGuide.name}</h2>
                  <p className="ai-connect-desc">{activeGuide.shortDesc}</p>
                </div>
                <span className="badge badge-success">OAuth 2.1</span>
              </div>

              <ol className="ai-step-list">
                {activeGuide.steps.map((step, idx) => (
                  <li key={idx} className="ai-step-item">
                    <span className="ai-step-num num-ltr">{idx + 1}</span>
                    <span>{step}</span>
                  </li>
                ))}
              </ol>

              {/* Big Clear 1-Click Copy CTA */}
              <button
                type="button"
                className="btn btn-primary ai-main-copy-btn"
                onClick={() => copyText(activeGuide.copyPayload, activeGuide.copyName, 'hero')}
              >
                <Icon name={copiedId === 'hero' ? 'check' : 'copy'} size={18} />
                <span>{copiedId === 'hero' ? (isHe ? 'הועתק ללוח!' : 'Copied!') : activeGuide.ctaLabel}</span>
              </button>

              <pre className="code-block ai-code-preview">{activeGuide.copyPayload}</pre>
            </section>

            {/* 3. Built-in AI Assistant Quick Card */}
            <section className="ai-builtin-card">
              <div style={{ minWidth: 0, flex: 1 }}>
                <strong>{isHe ? 'העוזר המובנה של AddIt' : 'Built-in AddIt AI'}</strong>
                <div className="ai-muted-note">
                  {isHe ? 'הוספת מתכונים, מוצרים והשוואת מחירים ישר מתוך האפליקציה — בלי שום הגדרה.' : 'Add recipes, items, and compare prices right inside the app.'}
                </div>
              </div>
              <button type="button" className="btn btn-secondary" onClick={onOpenAiDrawer}>
                <Icon name="sparkles" size={16} />
                <span>{isHe ? 'פתח צ׳אט' : 'Open Chat'}</span>
              </button>
            </section>
          </>
        ) : section === 'connected' ? (
          <>
            {/* Live Server Health Pill */}
            <section className="ai-connect-card">
              <div className="ai-connect-head">
                <div>
                  <h2 className="ai-connect-title">{isHe ? 'סטטוס שרת ה-AI' : 'MCP Server Status'}</h2>
                  <p className="ai-connect-desc">
                    {testOk === false
                      ? isHe ? 'זוהתה שגיאה בבדיקת החיבור' : 'Connection test failed'
                      : isHe
                        ? `פעיל בענן · ${data?.tools.length || 17} כלים זמינים לסוכנים שלך`
                        : `Cloud active · ${data?.tools.length || 17} tools ready`}
                  </p>
                </div>
                <button type="button" className="btn btn-secondary" onClick={() => void handleTestMcp()} disabled={testing}>
                  <Icon name="check" size={16} />
                  <span>{testing ? (isHe ? 'בודק...' : 'Testing...') : (isHe ? 'בדוק חיבור' : 'Test')}</span>
                </button>
              </div>
            </section>

            {/* Connected Agents List */}
            <section className="ai-connect-card">
              <h2 className="ai-connect-title">{isHe ? 'עוזרים מחוברים לחשבון שלך' : 'Connected Assistants'}</h2>
              {data && data.tokens.length > 0 ? (
                <div className="flat-list">
                  {data.tokens.map((tok) => (
                    <div key={tok.id} className="flat-list-row">
                      <div style={{ minWidth: 0 }}>
                        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                          <strong>{tok.name}</strong>
                          <span className="badge badge-success">{isHe ? 'פעיל' : 'Active'}</span>
                        </div>
                        <div className="ai-muted-note">
                          {isHe ? `${tok.call_count} פעולות בוצעו` : `${tok.call_count} actions`}
                        </div>
                      </div>
                      <button
                        type="button"
                        className="btn btn-danger"
                        onClick={async () => {
                          await api.deleteAgentToken(tok.id);
                          onNotify(isHe ? 'העוזר נותק מהחשבון שלך' : 'Assistant disconnected');
                          await load();
                        }}
                      >
                        {isHe ? 'נתק' : 'Disconnect'}
                      </button>
                    </div>
                  ))}
                </div>
              ) : (
                <div className="ai-empty-box">
                  <p className="ai-muted-note" style={{ margin: 0 }}>
                    {isHe ? 'עדיין לא חיברת עוזר AI לחשבון הזה.' : 'No external AI assistant connected yet.'}
                  </p>
                  <button type="button" className="btn btn-primary" onClick={() => setSection('connect')}>
                    {isHe ? 'חבר את Muse או Claude' : 'Connect Muse or Claude'}
                  </button>
                </div>
              )}
            </section>

            {/* Recent AI Activity (clean, concise) */}
            {data && data.audit_log.length > 0 && (
              <section className="ai-connect-card">
                <h2 className="ai-connect-title">{isHe ? 'פעילות AI אחרונה' : 'Recent AI Activity'}</h2>
                <div className="flat-list">
                  {data.audit_log.slice(0, 8).map((entry) => (
                    <div key={entry.id} className="flat-list-row">
                      <div style={{ minWidth: 0, flex: 1 }}>
                        <div style={{ fontWeight: 600 }}>{entry.agent_name}</div>
                        <div className="ai-muted-note">{entry.result_summary}</div>
                      </div>
                      <span className={`badge ${entry.ok ? 'badge-success' : 'badge-error'}`}>
                        {entry.ok ? (isHe ? 'בוצע' : 'OK') : (isHe ? 'שגיאה' : 'Err')}
                      </span>
                    </div>
                  ))}
                </div>
              </section>
            )}
          </>
        ) : (
          /* Advanced Tab — Clean Collapsible Accordions for Developers & Power Users */
          <div className="ai-accordions">
            {/* 1. Raw Endpoints */}
            <details className="ai-accordion" open>
              <summary className="ai-accordion-summary">
                <span>{isHe ? 'כתובות MCP ו-API' : 'MCP & API Endpoints'}</span>
                <span className="badge badge-neutral">HTTP / Stdio</span>
              </summary>
              <div className="ai-accordion-body">
                <div>
                  <div className="field-label">{isHe ? 'כתובת MCP מרוחקת' : 'Remote MCP URL'}</div>
                  <div className="code-box">
                    <span>{mcpUrl}</span>
                    <button type="button" className="btn btn-secondary" onClick={() => copyText(mcpUrl, 'MCP URL', 'mcp')}>
                      {copiedId === 'mcp' ? (isHe ? 'הועתק' : 'Copied') : (isHe ? 'העתק' : 'Copy')}
                    </button>
                  </div>
                </div>
                <div>
                  <div className="field-label">{isHe ? 'פקודת Stdio מקומית' : 'Local Stdio Bridge'}</div>
                  <div className="code-box">
                    <span>{stdioCmd}</span>
                    <button type="button" className="btn btn-secondary" onClick={() => copyText(stdioCmd, 'Stdio', 'stdio')}>
                      {copiedId === 'stdio' ? (isHe ? 'הועתק' : 'Copied') : (isHe ? 'העתק' : 'Copy')}
                    </button>
                  </div>
                </div>
              </div>
            </details>

            {/* 2. Manual API Keys */}
            <details className="ai-accordion">
              <summary className="ai-accordion-summary">
                <span>{isHe ? 'יצירת מפתח API ידני (Bearer)' : 'Manual Bearer API Keys'}</span>
                <span className="badge badge-neutral">REST / n8n</span>
              </summary>
              <div className="ai-accordion-body">
                <form onSubmit={handleCreateToken} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                  <input
                    className="input"
                    value={tokenName}
                    onChange={(e) => setTokenName(e.target.value)}
                    placeholder={isHe ? 'שם המפתח (למשל: אוטומציית n8n)' : 'Key name'}
                    required
                  />
                  <div className="grid-2">
                    <select className="select" value={tokenClientType} onChange={(e) => setTokenClientType(e.target.value)}>
                      <option value="muse">Meta Muse</option>
                      <option value="claude">Claude / MCP</option>
                      <option value="chatgpt">ChatGPT</option>
                      <option value="rest">REST / Automation</option>
                    </select>
                    <select className="select" value={tokenScope} onChange={(e) => setTokenScope(e.target.value as 'rw' | 'ro')}>
                      <option value="rw">{isHe ? 'קריאה וכתיבה' : 'Read & Write'}</option>
                      <option value="ro">{isHe ? 'קריאה בלבד' : 'Read Only'}</option>
                    </select>
                  </div>
                  <button type="submit" className="btn btn-primary">
                    <Icon name="plus" size={16} />
                    <span>{isHe ? 'צור מפתח חדש' : 'Create Key'}</span>
                  </button>
                </form>

                {newlyCreatedToken?.token && (
                  <div className="code-box">
                    <span>{newlyCreatedToken.token}</span>
                    <button type="button" className="btn btn-primary" onClick={() => copyText(newlyCreatedToken.token!, 'API Token', 'tok')}>
                      {isHe ? 'העתק' : 'Copy'}
                    </button>
                  </div>
                )}
              </div>
            </details>

            {/* 3. 8-Character Quick-Pair Code */}
            <details className="ai-accordion">
              <summary className="ai-accordion-summary">
                <span>{isHe ? 'אישור קוד מהיר (8 תווים)' : '8-Char Device Pairing'}</span>
                <span className="badge badge-neutral num-ltr">/connect</span>
              </summary>
              <div className="ai-accordion-body">
                <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
                  <input
                    className="input num-ltr"
                    style={{ fontFamily: 'var(--font-mono)', fontWeight: 700, letterSpacing: '0.1em', textTransform: 'uppercase' }}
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
                    {isHe ? 'אשר' : 'Approve'}
                  </button>
                </div>
              </div>
            </details>

            {/* 4. Outgoing Webhooks */}
            <details className="ai-accordion">
              <summary className="ai-accordion-summary">
                <span>{isHe ? 'Webhooks יוצאים' : 'Outgoing Webhooks'}</span>
                <span className="badge badge-neutral num-ltr">{data?.webhooks.length || 0}</span>
              </summary>
              <div className="ai-accordion-body">
                <form onSubmit={handleCreateWebhook} style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
                  <input className="input" placeholder={isHe ? 'שם (למשל: בוט וואטסאפ)' : 'Webhook name'} value={whName} onChange={(e) => setWhName(e.target.value)} required />
                  <input className="input num-ltr" placeholder="https://example.com/webhook" value={whUrl} onChange={(e) => setWhUrl(e.target.value)} required />
                  <button type="submit" className="btn btn-secondary">
                    <Icon name="plus" size={16} />
                    <span>{isHe ? 'הוסף Webhook' : 'Add Webhook'}</span>
                  </button>
                </form>
                {data && data.webhooks.length > 0 && (
                  <div className="flat-list">
                    {data.webhooks.map((w) => (
                      <div key={w.id} className="flat-list-row">
                        <div style={{ minWidth: 0 }}>
                          <strong>{w.name}</strong>
                          <div className="num-ltr truncate ai-muted-note">{w.url}</div>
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
              </div>
            </details>

            {/* 5. MCP Tools Reference */}
            {data && (
              <details className="ai-accordion">
                <summary className="ai-accordion-summary">
                  <span>{isHe ? `רשימת כלי ה-MCP הזמינים (${data.tools.length})` : `Available MCP Tools (${data.tools.length})`}</span>
                  <span className="badge badge-neutral">Schema</span>
                </summary>
                <div className="ai-accordion-body">
                  <div className="flat-list">
                    {data.tools.map((t) => (
                      <div key={t.name} className="flat-list-row">
                        <div style={{ minWidth: 0, flex: 1 }}>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
                            <strong className="num-ltr" style={{ fontFamily: 'var(--font-mono)', fontSize: 'var(--text-second)' }}>{t.name}</strong>
                            <span className={`badge ${t.scope === 'write' ? 'badge-warning' : 'badge-neutral'}`}>{t.scope}</span>
                          </div>
                          <div className="ai-muted-note">{t.description}</div>
                        </div>
                      </div>
                    ))}
                  </div>
                </div>
              </details>
            )}
          </div>
        )}
      </div>
    </div>
  );
}
