// Authentic AddIt Catalog Management Screen ("ניהול קטלוג") with Category Tabs at Top
import React, { useEffect, useMemo, useState } from 'react';
import { api } from '../api';
import { getProductArt } from '../productVisual';
import type { CatalogItem, Category, Lang, ShoppingList } from '../types';
import { Icon } from './Icons';

interface CatalogManageViewProps {
  categories: Category[];
  activeList: ShoppingList | null;
  lang: Lang;
  onBack: () => void;
  onAddCatalogItem: (item: CatalogItem) => Promise<void>;
  onNotify: (msg: string) => void;
}

export function CatalogManageView({
  categories,
  activeList,
  lang,
  onBack,
  onAddCatalogItem,
  onNotify,
}: CatalogManageViewProps) {
  const [items, setItems] = useState<CatalogItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [selectedCat, setSelectedCat] = useState<string>('all');
  const [search, setSearch] = useState('');

  const isHe = lang === 'he';

  useEffect(() => {
    setLoading(true);
    api
      .searchCatalog('', 250)
      .then((res) => setItems(res.items || []))
      .catch(() => setItems([]))
      .finally(() => setLoading(false));
  }, []);

  const catMap = useMemo(() => Object.fromEntries(categories.map((c) => [c.id, c])), [categories]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return items.filter((it) => {
      if (selectedCat !== 'all' && it.category !== selectedCat) return false;
      if (!q) return true;
      return (
        it.name.toLowerCase().includes(q) ||
        it.en.toLowerCase().includes(q) ||
        (it.barcode || '').includes(q)
      );
    });
  }, [items, selectedCat, search]);

  return (
    <div className="main-pane" style={{ background: 'var(--color-surface)' }}>
      {/* Flat Deep Navy Header */}
      <header className="addit-shopping-header">
        <div className="addit-bar-top" style={{ maxWidth: 680 }}>
          <div className="addit-header-title-wrap">
            <button
              type="button"
              className="addit-header-btn"
              onClick={onBack}
              aria-label={isHe ? 'חזרה' : 'Back'}
            >
              <Icon name={isHe ? 'chevron-right' : 'chevron-left'} size={22} />
            </button>
            <div>
              <h1 className="addit-header-title">{isHe ? 'ניהול קטלוג' : 'Manage Catalog'}</h1>
              {activeList && (
                <div className="addit-header-sub">
                  <span>{isHe ? `לחיצה מוסיפה אל "${activeList.name}"` : `Tap to add to "${activeList.name}"`}</span>
                </div>
              )}
            </div>
          </div>
        </div>
      </header>

      {/* Search Bar */}
      <div className="addit-catmgr-toolbar">
        <div className="addit-catmgr-search">
          <Icon name="search" size={18} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isHe ? 'חפש מוצר או ברקוד בקטלוג...' : 'Search product or barcode...'}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              style={{ border: 'none', background: 'transparent', padding: 4, display: 'inline-flex', color: 'inherit' }}
            >
              <Icon name="x" size={16} />
            </button>
          )}
        </div>
      </div>

      {/* Category Tabs at Top (Exact pattern from Screenshot 7 tip) */}
      <div style={{ maxWidth: 680, width: '100%', margin: '0 auto' }}>
        <div className="addit-catalog-tabs" role="tablist">
          <button
            type="button"
            role="tab"
            aria-selected={selectedCat === 'all'}
            className={`addit-catalog-tab ${selectedCat === 'all' ? 'is-active' : ''}`}
            onClick={() => setSelectedCat('all')}
          >
            {isHe ? `הכל (${items.length})` : `All (${items.length})`}
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              role="tab"
              aria-selected={selectedCat === cat.id}
              className={`addit-catalog-tab ${selectedCat === cat.id ? 'is-active' : ''}`}
              onClick={() => setSelectedCat(cat.id)}
            >
              <span
                style={{
                  width: 8,
                  height: 8,
                  borderRadius: '999px',
                  background: selectedCat === cat.id ? 'currentColor' : cat.color,
                  display: 'inline-block',
                }}
              />
              <span>{isHe ? cat.name_he : cat.name_en}</span>
            </button>
          ))}
        </div>
      </div>

      {/* Catalog Product Rows */}
      <div className="addit-catmgr-list">
        {loading ? (
          <div style={{ padding: 16, display: 'flex', flexDirection: 'column', gap: 10 }}>
            <div className="skeleton-line" />
            <div className="skeleton-line" />
            <div className="skeleton-line" />
          </div>
        ) : filtered.length === 0 ? (
          <div style={{ padding: 36, textAlign: 'center', color: 'var(--color-text-2)' }}>
            {isHe ? 'לא נמצאו מוצרים תואמים בקטלוג' : 'No matching catalog items'}
          </div>
        ) : (
          filtered.map((item) => {
            const cat = catMap[item.category];
            return (
              <div key={`${item.barcode}-${item.name}`} className="addit-catmgr-row">
                <span
                  className="addit-catmgr-pill"
                  style={{ background: cat?.color || 'var(--color-primary)' }}
                  aria-hidden="true"
                />
                <span style={{ fontSize: 22, lineHeight: 1 }} aria-hidden="true">
                  {getProductArt(item.name, item.category)}
                </span>
                <div style={{ flex: 1, minWidth: 0 }}>
                  <div className="truncate" style={{ fontSize: 15.5, fontWeight: 500 }}>
                    {isHe ? item.name : item.en || item.name}
                  </div>
                  <div style={{ fontSize: 12, color: 'var(--color-text-2)', display: 'flex', gap: 8 }}>
                    <span>{cat ? (isHe ? cat.name_he : cat.name_en) : ''}</span>
                    <span className="num-ltr">· ₪{item.price.toFixed(1)}</span>
                    {item.barcode && <span className="num-ltr">· {item.barcode}</span>}
                  </div>
                </div>
                <button
                  type="button"
                  className="btn btn-secondary"
                  style={{ minHeight: 36, padding: '0 12px', fontSize: 13 }}
                  onClick={async () => {
                    await onAddCatalogItem(item);
                    onNotify(isHe ? `נוסף לרשימה: ${item.name}` : `Added: ${item.name}`);
                  }}
                >
                  <Icon name="plus" size={15} />
                  <span>{isHe ? 'הוסף' : 'Add'}</span>
                </button>
              </div>
            );
          })
        )}
      </div>
    </div>
  );
}
