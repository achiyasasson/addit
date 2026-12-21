import React, { useEffect, useState } from 'react';
import { api } from '../api';
import type { Lang, PriceComparisonResponse, ShoppingList } from '../types';
import { Icon } from './Icons';

interface PriceCompareViewProps {
  lists: ShoppingList[];
  activeListId: string;
  lang: Lang;
  onSelectList: (id: string) => void;
  onOpenSidebar: () => void;
  onApplyPrices: (listId: string, chainId: string) => Promise<void>;
}

function MiniSparkline({ values }: { values: number[] }) {
  if (!values.length) return null;
  const min = Math.min(...values);
  const max = Math.max(...values);
  const span = max - min || 1;
  const pts = values
    .map((v, i) => {
      const x = (i / Math.max(1, values.length - 1)) * 56 + 2;
      const y = 18 - ((v - min) / span) * 14;
      return `${x.toFixed(1)},${y.toFixed(1)}`;
    })
    .join(' ');
  const rising = values[values.length - 1] > values[0];
  return (
    <svg width="60" height="22" viewBox="0 0 60 22" aria-label="6-week trend">
      <polyline
        fill="none"
        stroke={rising ? 'var(--color-error)' : 'var(--color-success)'}
        strokeWidth="2"
        strokeLinecap="round"
        strokeLinejoin="round"
        points={pts}
      />
    </svg>
  );
}

export function PriceCompareView({
  lists,
  activeListId,
  lang,
  onSelectList,
  onOpenSidebar,
  onApplyPrices,
}: PriceCompareViewProps) {
  const [data, setData] = useState<PriceComparisonResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);

  const isHe = lang === 'he';
  const shoppingLists = lists.filter((l) => l.type === 'shopping');
  const targetListId = shoppingLists.some((l) => l.id === activeListId)
    ? activeListId
    : shoppingLists[0]?.id || activeListId;

  useEffect(() => {
    if (!targetListId) return;
    setLoading(true);
    setError(null);
    api
      .comparePrices(targetListId)
      .then(setData)
      .catch((e) => setError(e.message))
      .finally(() => setLoading(false));
  }, [targetListId]);

  const maxTotal = data?.chains.reduce((m, c) => Math.max(m, c.total), 1) || 1;

  return (
    <div className="main-pane">
      <header className="page-header">
        <div className="page-header-row">
          <div className="page-title-group">
            <button type="button" className="icon-btn mobile-only" onClick={onOpenSidebar} aria-label={isHe ? 'תפריט' : 'Menu'}>
              <Icon name="menu" size={24} />
            </button>
            <div>
              <h1 className="page-title">{isHe ? 'השוואת מחירי סל בין רשתות' : 'Israeli Supermarket Price Comparison'}</h1>
              <p className="page-subtitle">
                {isHe ? 'בדיקת עלות סל הקניות המלא מול 6 רשתות שיווק מובילות בישראל' : 'Compare your full shopping basket across 6 Israeli chains'}
              </p>
            </div>
          </div>

          <div className="header-actions">
            <select
              className="select"
              style={{ width: 'auto', minHeight: 'var(--tap-min)' }}
              value={targetListId}
              onChange={(e) => onSelectList(e.target.value)}
              aria-label={isHe ? 'בחר רשימה להשוואה' : 'Choose list to compare'}
            >
              {shoppingLists.map((l) => (
                <option key={l.id} value={l.id}>
                  {l.name} ({l.active_count})
                </option>
              ))}
            </select>
          </div>
        </div>
      </header>

      <div className="content-container">
        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <div className="skeleton-line" style={{ height: 112 }} />
            <div className="skeleton-line" />
            <div className="skeleton-line" />
            <div className="skeleton-line" />
          </div>
        ) : error ? (
          <div className="state-panel">
            <p className="page-subtitle">{error}</p>
          </div>
        ) : !data || data.item_count === 0 ? (
          <div className="state-panel">
            <div className="state-icon">
              <Icon name="prices" size={24} />
            </div>
            <h2 className="page-title">{isHe ? 'אין מוצרים להשוואה ברשימה זו' : 'No items to compare'}</h2>
            <p className="page-subtitle">{isHe ? 'הוסף מוצרים לרשימת הקניות וחזור לכאן כדי לראות איפה הכי זול לקנות.' : 'Add items to your shopping list first.'}</p>
          </div>
        ) : (
          <>
            {/* Winner Savings Banner (1 Clear Focus + 1 Primary CTA) */}
            {data.cheapest_chain && (
              <section className="hero-banner">
                <div>
                  <span className="badge badge-success">
                    {isHe ? 'הסל המשתלם ביותר היום' : 'Cheapest Basket Today'}
                  </span>
                  <div className="hero-metric" style={{ marginTop: 'var(--space-2)' }}>
                    {data.cheapest_chain.name_he} · <span className="num-ltr">₪{data.cheapest_chain.total.toFixed(2)}</span>
                  </div>
                  <p className="page-subtitle" style={{ marginTop: 'var(--space-1)' }}>
                    {isHe
                      ? `חוסכים ₪${data.max_savings.toFixed(2)} מול ${data.priciest_chain?.short} · חושב עבור ${data.item_count} מוצרים`
                      : `Save ₪${data.max_savings.toFixed(2)} vs ${data.priciest_chain?.short} (${data.item_count} items)`}
                  </p>
                </div>

                <button
                  type="button"
                  className="btn btn-primary"
                  disabled={applying}
                  onClick={async () => {
                    if (!data.cheapest_chain) return;
                    setApplying(true);
                    try {
                      await onApplyPrices(data.list_id, data.cheapest_chain.chain_id);
                    } finally {
                      setApplying(false);
                    }
                  }}
                >
                  <Icon name="check" size={18} />
                  <span>
                    {applying
                      ? isHe ? 'מעדכן מחירים...' : 'Updating...'
                      : isHe ? `עדכן מחירים לפי ${data.cheapest_chain.short}` : `Apply ${data.cheapest_chain.short} Prices`}
                  </span>
                </button>
              </section>
            )}

            {/* Chain Ranking Bars */}
            <section className="chain-bars" aria-label={isHe ? 'דירוג רשתות' : 'Chain Ranking'}>
              {data.chains.map((chain, idx) => {
                const pct = Math.max(12, Math.round((chain.total / maxTotal) * 100));
                const diff = data.cheapest_chain ? Number((chain.total - data.cheapest_chain.total).toFixed(2)) : 0;
                return (
                  <div key={chain.chain_id} className={`chain-bar-row ${idx === 0 ? 'is-cheapest' : ''}`}>
                    <div className="chain-bar-top">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                        <span className={`badge ${idx === 0 ? 'badge-success' : 'badge-neutral'} num-ltr`}>#{idx + 1}</span>
                        <strong>{isHe ? chain.name_he : chain.name_en}</strong>
                        <span style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)' }}>{chain.branch}</span>
                        {chain.deals_count > 0 && (
                          <span className="badge badge-warning">
                            {isHe ? `${chain.deals_count} מבצעים פעילים` : `${chain.deals_count} deals`}
                          </span>
                        )}
                      </div>
                      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                        {diff > 0 && (
                          <span className="num-ltr" style={{ fontSize: 'var(--text-note)', color: 'var(--color-error)' }}>
                            +₪{diff.toFixed(2)}
                          </span>
                        )}
                        <strong className="num-ltr" style={{ fontSize: 'var(--text-title-s)' }}>
                          ₪{chain.total.toFixed(2)}
                        </strong>
                      </div>
                    </div>
                    <div className="bar-track">
                      <div className="bar-fill" style={{ width: `${pct}%` }} />
                    </div>
                  </div>
                );
              })}
            </section>

            {/* Detailed Product Matrix with 6-week Trend Sparkline */}
            <section className="table-scroll" aria-label={isHe ? 'פירוט לפי מוצר' : 'Itemized Matrix'}>
              <table className="data-table">
                <thead>
                  <tr>
                    <th>{isHe ? 'מוצר' : 'Product'}</th>
                    <th>{isHe ? 'כמות' : 'Qty'}</th>
                    {data.chains.slice(0, 4).map((c) => (
                      <th key={c.chain_id}>{c.short}</th>
                    ))}
                    <th>{isHe ? 'מגמה (6 שבועות)' : '6w Trend'}</th>
                  </tr>
                </thead>
                <tbody>
                  {data.matrix.map((row) => (
                    <tr key={row.item_id}>
                      <td style={{ fontWeight: 700 }}>{row.name}</td>
                      <td className="num-ltr">{row.amount} {row.unit}</td>
                      {data.chains.slice(0, 4).map((c) => {
                        const cell = row.prices_by_chain[c.chain_id];
                        const isMin = row.cheapest_chain_id === c.chain_id;
                        return (
                          <td key={c.chain_id} className={isMin ? 'cell-cheapest' : ''}>
                            <div className="num-ltr">₪{cell?.line_total.toFixed(2)}</div>
                            {cell?.deal && (
                              <div style={{ fontSize: 'var(--text-note)', fontWeight: 500 }}>{cell.deal}</div>
                            )}
                          </td>
                        );
                      })}
                      <td>
                        <MiniSparkline values={row.history_6w} />
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </section>
          </>
        )}
      </div>
    </div>
  );
}
