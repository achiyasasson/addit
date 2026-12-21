// Authentic AddIt Price Comparison Screen — matches screen_4.jpg & play_6.png
import React, { useEffect, useState } from 'react';
import { api } from '../api';
import { getProductArt } from '../productVisual';
import type { Lang, PriceComparisonResponse, ShoppingList } from '../types';
import { Icon } from './Icons';

interface PriceCompareViewProps {
  lists: ShoppingList[];
  activeListId: string;
  lang: Lang;
  onSelectList: (id: string) => void;
  onBack: () => void;
  onOpenReceipts: () => void;
  onApplyPrices: (listId: string, chainId: string) => Promise<void>;
}

const CITIES = ['תל אביב - יפו', 'ירושלים', 'חיפה', 'ראשון לציון', 'פתח תקווה', 'באר שבע', 'נתניה'];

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
  onBack,
  onOpenReceipts,
  onApplyPrices,
}: PriceCompareViewProps) {
  const [data, setData] = useState<PriceComparisonResponse | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [applying, setApplying] = useState(false);
  const [city, setCity] = useState(CITIES[0]);
  const [trackingPrice, setTrackingPrice] = useState(false);
  const [showMatrix, setShowMatrix] = useState(true);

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

  return (
    <div className="main-pane">
      {/* Authentic AddIt Curved Deep Navy Header with City Pill (screen_4.jpg & play_6.png) */}
      <header className="addit-curved-header">
        <div className="addit-bar-top">
          <div className="addit-header-title-wrap">
            <button type="button" className="addit-header-btn" onClick={onBack} aria-label={isHe ? 'חזרה' : 'Back'}>
              <Icon name={isHe ? 'arrow-right' : 'arrow-left'} size={22} />
            </button>
            <div>
              <h1 className="addit-header-title">{isHe ? 'מחירים' : 'Prices'}</h1>
              <div className="addit-header-sub">
                <span>{isHe ? 'איפה הכי זול לקנות את הסל שלך היום' : 'Find the cheapest store for your list'}</span>
              </div>
            </div>
          </div>

          <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
            <button type="button" className="addit-header-pill" onClick={onOpenReceipts}>
              <Icon name="receipt" size={15} />
              <span>{isHe ? 'קבלות' : 'Receipts'}</span>
            </button>
            <label className="addit-header-pill" style={{ cursor: 'pointer' }}>
              <Icon name="map-pin" size={15} />
              <select
                value={city}
                onChange={(e) => setCity(e.target.value)}
                aria-label={isHe ? 'בחר עיר' : 'Choose city'}
                style={{ border: 'none', background: 'transparent', color: 'inherit', fontWeight: 600, fontSize: 12, cursor: 'pointer' }}
              >
                {CITIES.map((c) => (
                  <option key={c} value={c} style={{ color: '#101417' }}>{c}</option>
                ))}
              </select>
            </label>
          </div>
        </div>
      </header>

      <div className="content-container">
        {/* List Selector */}
        <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
          <span style={{ fontSize: 'var(--text-second)', color: 'var(--color-text-2)', fontWeight: 500 }}>
            {isHe ? 'סל נבחר להשוואה:' : 'Selected basket:'}
          </span>
          <select
            className="select"
            style={{ width: 'auto', minHeight: 40 }}
            value={targetListId}
            onChange={(e) => onSelectList(e.target.value)}
          >
            {shoppingLists.map((l) => (
              <option key={l.id} value={l.id}>
                {l.name} ({l.active_count})
              </option>
            ))}
          </select>
        </div>

        {loading ? (
          <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-3)' }}>
            <div className="skeleton-line" style={{ height: 112 }} />
            <div className="skeleton-line" />
            <div className="skeleton-line" />
          </div>
        ) : error ? (
          <div className="state-panel"><p className="page-subtitle">{error}</p></div>
        ) : !data || data.item_count === 0 ? (
          <div className="state-panel">
            <div className="state-icon"><Icon name="prices" size={24} /></div>
            <h2 className="page-title">{isHe ? 'אין מוצרים להשוואה ברשימה זו' : 'No items to compare'}</h2>
          </div>
        ) : (
          <>
            {/* Authentic Green-Bordered "הכי זול עכשיו" Card (screen_4.jpg & play_6.png) */}
            {data.cheapest_chain && (
              <section className="addit-cheapest-card">
                <div>
                  <span style={{ fontSize: 'var(--text-note)', fontWeight: 700, color: 'var(--color-success)' }}>
                    {isHe ? 'הכי זול עכשיו' : 'Cheapest Right Now'}
                  </span>
                  <div style={{ fontSize: 'var(--text-title-s)', fontWeight: 700, marginTop: 4 }}>
                    {data.cheapest_chain.name_he}
                  </div>
                  <div style={{ display: 'flex', alignItems: 'center', gap: 6, marginTop: 6 }}>
                    <span className="badge badge-neutral">
                      <Icon name="map-pin" size={12} />
                      {city}
                    </span>
                    <span className="badge badge-success">
                      {isHe ? `חיסכון ₪${data.max_savings.toFixed(2)}` : `Save ₪${data.max_savings.toFixed(2)}`}
                    </span>
                  </div>
                </div>

                <div style={{ textAlign: 'end' }}>
                  <div className="addit-price-big num-ltr">
                    {data.cheapest_chain.total.toFixed(2)} ₪
                  </div>
                  <div style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)', marginTop: 2 }}>
                    {isHe ? `עבור ${data.item_count} מוצרים בסל` : `${data.item_count} items`}
                  </div>
                </div>
              </section>
            )}

            {/* Authentic "עקבו אחרי המחיר" Bell Card (screen_4.jpg & play_6.png) */}
            <section className="section-panel">
              <div className="section-panel-head">
                <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                  <span className="addit-search-circle" style={{ width: 42, height: 42 }}>
                    <Icon name="bell" size={20} />
                  </span>
                  <div>
                    <div style={{ fontWeight: 700 }}>{isHe ? 'עקבו אחרי מחיר הסל' : 'Track Basket Price'}</div>
                    <div style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)' }}>
                      {trackingPrice
                        ? isHe ? `מעקב פעיל ב-${city} — תקבלו התראה כשהמחיר ירד` : 'Tracking enabled'
                        : isHe ? 'תראו כאן התראה כשהמחיר בסופרים לידכם ירד' : 'Get notified when prices drop'}
                    </div>
                  </div>
                </div>
                <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap' }}>
                  <button
                    type="button"
                    className={`btn ${trackingPrice ? 'btn-secondary' : 'btn-primary'}`}
                    onClick={() => setTrackingPrice((v) => !v)}
                  >
                    <Icon name="bell" size={16} />
                    <span>{trackingPrice ? (isHe ? 'עוקב אחרי המחיר ✓' : 'Tracking ✓') : (isHe ? 'עקבו אחרי המחיר' : 'Track Price')}</span>
                  </button>
                  {data.cheapest_chain && (
                    <button
                      type="button"
                      className="btn btn-secondary"
                      disabled={applying}
                      onClick={async () => {
                        setApplying(true);
                        try {
                          await onApplyPrices(data.list_id, data.cheapest_chain!.chain_id);
                        } finally {
                          setApplying(false);
                        }
                      }}
                    >
                      <Icon name="check" size={16} />
                      <span>{isHe ? `עדכן לפי ${data.cheapest_chain.short}` : 'Apply Cheapest'}</span>
                    </button>
                  )}
                </div>
              </div>
            </section>

            {/* Authentic Store Chain Ranking List ("מחיר ב-6 רשתות" — play_6.png) */}
            <section className="section-panel">
              <div className="section-panel-head">
                <h2 className="section-panel-title">{isHe ? `מחיר ב-${data.chains.length} רשתות` : `Prices at ${data.chains.length} chains`}</h2>
                <button type="button" className="btn btn-ghost" onClick={() => setShowMatrix((v) => !v)}>
                  <span>{showMatrix ? (isHe ? 'הסתר פירוט מוצרים' : 'Hide Matrix') : (isHe ? 'הצג פירוט מוצרים' : 'Show Matrix')}</span>
                </button>
              </div>
              <div className="flat-list">
                {data.chains.map((chain, idx) => {
                  const diff = data.cheapest_chain ? Number((chain.total - data.cheapest_chain.total).toFixed(2)) : 0;
                  return (
                    <div key={chain.chain_id} className="flat-list-row">
                      <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-3)' }}>
                        <span
                          className="avatar"
                          style={{ background: chain.color, borderRadius: 10, width: 38, height: 38 }}
                        >
                          {chain.short.slice(0, 2)}
                        </span>
                        <div>
                          <div style={{ display: 'flex', alignItems: 'center', gap: 6, flexWrap: 'wrap' }}>
                            <strong>{isHe ? chain.name_he : chain.name_en}</strong>
                            {idx === 0 && (
                              <span style={{ color: 'var(--color-success)', fontSize: 'var(--text-note)', fontWeight: 700 }}>
                                • {isHe ? 'הזול ביותר' : 'Cheapest'}
                              </span>
                            )}
                          </div>
                          <div style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)' }}>
                            {city} · {chain.branch}
                            {chain.deals_count > 0 ? ` · ${chain.deals_count} ${isHe ? 'מבצעים' : 'deals'}` : ''}
                          </div>
                        </div>
                      </div>

                      <div style={{ textAlign: 'end' }}>
                        <div
                          className="num-ltr"
                          style={{
                            fontSize: 'var(--text-title-s)',
                            fontWeight: 700,
                            color: idx === 0 ? 'var(--color-success)' : 'var(--color-text)',
                          }}
                        >
                          {chain.total.toFixed(2)} ₪
                        </div>
                        {diff > 0 && (
                          <div className="num-ltr" style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)' }}>
                            +{diff.toFixed(2)} ₪
                          </div>
                        )}
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>

            {/* Product-by-Product Breakdown Matrix */}
            {showMatrix && (
              <section className="table-scroll">
                <table className="data-table">
                  <thead>
                    <tr>
                      <th>{isHe ? 'מוצר' : 'Product'}</th>
                      <th>{isHe ? 'כמות' : 'Qty'}</th>
                      {data.chains.slice(0, 4).map((c) => (
                        <th key={c.chain_id}>{c.short}</th>
                      ))}
                      <th>{isHe ? 'מגמה' : 'Trend'}</th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.matrix.map((row) => (
                      <tr key={row.item_id}>
                        <td style={{ fontWeight: 700 }}>
                          <span aria-hidden="true" style={{ marginInlineEnd: 6 }}>{getProductArt(row.name, row.category_id)}</span>
                          {row.name}
                        </td>
                        <td><span className="num-ltr">{row.amount}</span> {row.unit}</td>
                        {data.chains.slice(0, 4).map((c) => {
                          const cell = row.prices_by_chain[c.chain_id];
                          const isMin = row.cheapest_chain_id === c.chain_id;
                          return (
                            <td key={c.chain_id} className={isMin ? 'cell-cheapest' : ''}>
                              <div className="num-ltr">{cell?.line_total.toFixed(2)} ₪</div>
                              {cell?.deal && <div style={{ fontSize: 'var(--text-note)' }}>{cell.deal}</div>}
                            </td>
                          );
                        })}
                        <td><MiniSparkline values={row.history_6w} /></td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </section>
            )}
          </>
        )}
      </div>
    </div>
  );
}
