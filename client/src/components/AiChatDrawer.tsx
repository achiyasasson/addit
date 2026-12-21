import React, { useEffect, useRef, useState } from 'react';
import { api } from '../api';
import type { ChatMessage, Lang, LlmConfig, MainTab } from '../types';
import { Icon } from './Icons';

interface AiChatDrawerProps {
  open: boolean;
  activeListId: string;
  activeListName: string;
  lang: Lang;
  onClose: () => void;
  onRefresh: (selectListId?: string, navigateTab?: MainTab) => Promise<void>;
}

const QUICK_PROMPTS_HE = [
  'תוסיף מצרכים לשקשוקה',
  'תשווה מחירים ברשתות',
  'תוסיף 2 ק״ג תפוחים ו-3 קוטג׳',
  'מה יש ברשימה?',
  'תוסיף מצרכים ללזניה',
  'צור רשימת משימות לטיול בסופ״ש',
];

const QUICK_PROMPTS_EN = [
  'Add ingredients for lasagna',
  'Compare supermarket prices',
  'Add 2 kg apples and 3 milk',
  'Summarize my list',
];

function loadSavedLlm(): LlmConfig {
  try {
    const raw = localStorage.getItem('addit.llmConfig');
    if (raw) return JSON.parse(raw);
  } catch {}
  return { provider: 'local', apiKey: '', model: '' };
}

function renderFormattedText(text: string) {
  const parts = text.split(/(\*\*[^*]+\*\*)/g);
  return parts.map((part, idx) => {
    if (part.startsWith('**') && part.endsWith('**')) {
      return <strong key={idx}>{part.slice(2, -2)}</strong>;
    }
    return <React.Fragment key={idx}>{part}</React.Fragment>;
  });
}

export function AiChatDrawer({ open, activeListId, activeListName, lang, onClose, onRefresh }: AiChatDrawerProps) {
  const [messages, setMessages] = useState<ChatMessage[]>([
    {
      id: 'welcome',
      role: 'assistant',
      engine: 'AddIt Smart Engine',
      text:
        lang === 'he'
          ? `שלום! אני סוכן ה-AI של AddIt ומחובר ישירות ל-17 כלי ה-MCP של הרשימות שלך.\nאפשר לבקש ממני להוסיף מתכונים שלמים, להשוות מחירים ברשתות בישראל, לסמן מוצרים בעגלה או לפתוח רשימות חדשות.`
          : `Hi! I'm connected directly to AddIt's 17 MCP tools. Ask me to turn recipes into lists, compare supermarket prices, check off items, or create new lists.`,
      timestamp: new Date().toISOString(),
    },
  ]);
  const [input, setInput] = useState('');
  const [sending, setSending] = useState(false);
  const [showLlmConfig, setShowLlmConfig] = useState(false);
  const [llmConfig, setLlmConfig] = useState<LlmConfig>(loadSavedLlm);
  const endRef = useRef<HTMLDivElement>(null);

  const isHe = lang === 'he';

  useEffect(() => {
    endRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [messages, open]);

  if (!open) return null;

  function saveLlm(next: LlmConfig) {
    setLlmConfig(next);
    try {
      localStorage.setItem('addit.llmConfig', JSON.stringify(next));
    } catch {}
  }

  async function sendMessage(textToSend: string) {
    const clean = textToSend.trim();
    if (!clean || sending) return;
    setInput('');
    const userMsg: ChatMessage = {
      id: `u_${Date.now()}`,
      role: 'user',
      text: clean,
      timestamp: new Date().toISOString(),
    };
    setMessages((prev) => [...prev, userMsg]);
    setSending(true);
    try {
      const res = await api.aiChat(clean, activeListId, llmConfig.provider === 'local' ? undefined : llmConfig);
      setMessages((prev) => [
        ...prev,
        {
          id: `a_${Date.now()}`,
          role: 'assistant',
          text: res.reply,
          engine: res.engine,
          tool_calls: res.tool_calls,
          timestamp: new Date().toISOString(),
        },
      ]);
      await onRefresh(res.select_list_id, res.navigate_tab);
    } catch (err) {
      setMessages((prev) => [
        ...prev,
        {
          id: `e_${Date.now()}`,
          role: 'assistant',
          text: `${isHe ? 'שגיאה:' : 'Error:'} ${(err as Error).message}`,
          timestamp: new Date().toISOString(),
        },
      ]);
    } finally {
      setSending(false);
    }
  }

  const prompts = isHe ? QUICK_PROMPTS_HE : QUICK_PROMPTS_EN;

  return (
    <div className="drawer-backdrop" onClick={onClose} role="dialog" aria-modal="true" aria-label={isHe ? 'עוזר AddIt AI' : 'AddIt AI Assistant'}>
      <div className="drawer-panel" onClick={(e) => e.stopPropagation()}>
        <div className="modal-head">
          <div>
            <h2 className="modal-title" style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
              <Icon name="bot" size={22} />
              <span>{isHe ? 'עוזר AddIt AI' : 'AddIt AI Agent'}</span>
            </h2>
            <div style={{ fontSize: 'var(--text-note)', color: 'var(--color-header-muted)' }}>
              {isHe ? `פועל על: ${activeListName}` : `Active list: ${activeListName}`} ·{' '}
              {llmConfig.provider === 'local' ? (isHe ? 'מנוע מקומי חכם' : 'Built-in Smart Engine') : llmConfig.provider}
            </div>
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-1)' }}>
            <button
              type="button"
              className="addit-header-btn"
              style={{ width: 38, height: 38 }}
              onClick={() => setShowLlmConfig((v) => !v)}
              title={isHe ? 'חבר מפתח Gemini / OpenAI / OpenRouter' : 'Connect custom LLM API key'}
              aria-label={isHe ? 'הגדרות מודל AI' : 'AI model settings'}
            >
              <Icon name="sliders" size={20} />
            </button>
            <button type="button" className="addit-header-btn" style={{ width: 38, height: 38 }} onClick={onClose} aria-label={isHe ? 'סגור' : 'Close'}>
              <Icon name="x" size={20} />
            </button>
          </div>
        </div>

        {/* Optional BYOK LLM Provider Settings */}
        {showLlmConfig && (
          <div style={{ padding: 'var(--space-3) var(--space-4)', background: 'var(--color-surface-2)', borderBottom: 'var(--border-flat)', display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
            <div style={{ fontSize: 'var(--text-second)', fontWeight: 700 }}>
              {isHe ? 'חיבור מודל שפה חיצוני (BYOK — נשמר רק בדפדפן שלך)' : 'External LLM Provider (BYOK — stored locally)'}
            </div>
            <select
              className="select"
              value={llmConfig.provider}
              onChange={(e) => saveLlm({ ...llmConfig, provider: e.target.value as LlmConfig['provider'] })}
            >
              <option value="local">{isHe ? 'מנוע AddIt המובנה (ללא מפתח API)' : 'Built-in AddIt Smart Engine (No API Key)'}</option>
              <option value="gemini">Google Gemini (gemini-2.5-flash)</option>
              <option value="openai">OpenAI (gpt-4o-mini / gpt-4o)</option>
              <option value="openrouter">OpenRouter (Any Model)</option>
              <option value="custom">Custom OpenAI-Compatible / Ollama</option>
            </select>
            {llmConfig.provider !== 'local' && (
              <>
                <input
                  className="input num-ltr"
                  type="password"
                  placeholder="API Key"
                  value={llmConfig.apiKey}
                  onChange={(e) => saveLlm({ ...llmConfig, apiKey: e.target.value })}
                />
                <input
                  className="input num-ltr"
                  placeholder={llmConfig.provider === 'gemini' ? 'gemini-2.5-flash' : 'gpt-4o-mini'}
                  value={llmConfig.model}
                  onChange={(e) => saveLlm({ ...llmConfig, model: e.target.value })}
                />
                {llmConfig.provider === 'custom' && (
                  <input
                    className="input num-ltr"
                    placeholder="http://localhost:11434/v1"
                    value={llmConfig.baseUrl || ''}
                    onChange={(e) => saveLlm({ ...llmConfig, baseUrl: e.target.value })}
                  />
                )}
              </>
            )}
          </div>
        )}

        <div className="chat-messages">
          {messages.map((m) => (
            <div key={m.id} className={`chat-bubble ${m.role === 'user' ? 'is-user' : 'is-assistant'}`}>
              <div>{renderFormattedText(m.text)}</div>
              {m.tool_calls && m.tool_calls.length > 0 && (
                <div style={{ marginTop: 'var(--space-2)', paddingTop: 'var(--space-2)', borderTop: 'var(--border-flat)', display: 'flex', flexDirection: 'column', gap: 4 }}>
                  {m.tool_calls.map((tc, idx) => (
                    <div key={idx} style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', fontSize: 'var(--text-note)' }}>
                      <span className={`badge ${tc.ok ? 'badge-success' : 'badge-error'} num-ltr`} style={{ fontFamily: 'var(--font-mono)' }}>
                        MCP: {tc.tool}
                      </span>
                      <span style={{ color: 'var(--color-text-2)' }}>{tc.summary}</span>
                    </div>
                  ))}
                </div>
              )}
            </div>
          ))}
          {sending && (
            <div className="chat-bubble is-assistant">
              {isHe ? 'מפעיל כלי MCP ומעדכן את הרשימה...' : 'Executing MCP tools...'}
            </div>
          )}
          <div ref={endRef} />
        </div>

        {/* Quick Action Suggestions */}
        <div style={{ padding: 'var(--space-2) var(--space-4)', borderTop: 'var(--border-flat)' }}>
          <div className="quick-chips-bar">
            {prompts.map((p) => (
              <button key={p} type="button" className="quick-chip" onClick={() => void sendMessage(p)}>
                {p}
              </button>
            ))}
          </div>
        </div>

        <form
          className="chat-input-bar"
          onSubmit={(e) => {
            e.preventDefault();
            void sendMessage(input);
          }}
        >
          <input
            className="input"
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder={isHe ? 'בקש מהסוכן להוסיף, לסמן או להשוות...' : 'Ask the AI agent...'}
          />
          <button type="submit" className="btn btn-primary" disabled={sending || !input.trim()} aria-label={isHe ? 'שלח' : 'Send'}>
            <Icon name="send" size={18} />
          </button>
        </form>
      </div>
    </div>
  );
}
