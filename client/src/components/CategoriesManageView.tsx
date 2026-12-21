// Authentic AddIt Category Management Screen ("ניהול קטגוריות") — 1:1 Match to Screenshot 2
import React, { useEffect, useMemo, useState } from 'react';
import type { Category, Lang } from '../types';
import { Icon } from './Icons';

interface CategoriesManageViewProps {
  categories: Category[];
  lang: Lang;
  onBack: () => void;
  onCreateCategory: (body: { name_he: string; name_en?: string; color: string }) => Promise<void>;
  onUpdateCategory: (id: string, patch: { name_he?: string; color?: string }) => Promise<void>;
  onDeleteCategory: (id: string) => Promise<void>;
  onReorderCategories: (orderedIds: string[]) => Promise<void>;
}

const CAT_COLORS = [
  '#2D9CDB', // Dairy Blue
  '#A58B1E', // Olive Gold
  '#32C759', // Laundry Green
  '#5A4FCF', // Cleaning Indigo
  '#8C93A4', // Paper Slate
  '#8F4B1E', // Sweet Spreads Brown
  '#8E35A8', // Salty Purple
  '#C2185B', // Sweets Crimson
  '#6E6D4E', // Bakery Olive
  '#2196A4', // Salads Teal
  '#7A2021', // Sausages Dark Red
  '#27745A', // Produce Green
];

export function CategoriesManageView({
  categories,
  lang,
  onBack,
  onCreateCategory,
  onUpdateCategory,
  onDeleteCategory,
  onReorderCategories,
}: CategoriesManageViewProps) {
  const [search, setSearch] = useState('');
  const [sortAlpha, setSortAlpha] = useState(false);
  const [menuId, setMenuId] = useState<string | null>(null);
  const [modalMode, setModalMode] = useState<'create' | 'edit' | null>(null);
  const [editTarget, setEditTarget] = useState<Category | null>(null);
  const [nameInput, setNameInput] = useState('');
  const [colorInput, setColorInput] = useState(CAT_COLORS[0]);
  const [saving, setSaving] = useState(false);

  const isHe = lang === 'he';

  useEffect(() => {
    if (!menuId) return;
    const close = () => setMenuId(null);
    window.addEventListener('click', close);
    return () => window.removeEventListener('click', close);
  }, [menuId]);

  const displayed = useMemo(() => {
    const q = search.trim().toLowerCase();
    let list = categories.filter((c) => {
      if (!q) return true;
      return c.name_he.toLowerCase().includes(q) || c.name_en.toLowerCase().includes(q);
    });
    if (sortAlpha) {
      list = [...list].sort((a, b) =>
        (isHe ? a.name_he : a.name_en).localeCompare(isHe ? b.name_he : b.name_en, isHe ? 'he' : 'en')
      );
    }
    return list;
  }, [categories, search, sortAlpha, isHe]);

  function openCreate() {
    setEditTarget(null);
    setNameInput('');
    setColorInput(CAT_COLORS[categories.length % CAT_COLORS.length]);
    setModalMode('create');
  }

  function openEdit(cat: Category) {
    setEditTarget(cat);
    setNameInput(isHe ? cat.name_he : cat.name_en);
    setColorInput(cat.color || CAT_COLORS[0]);
    setModalMode('edit');
  }

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!nameInput.trim()) return;
    setSaving(true);
    try {
      if (modalMode === 'create') {
        await onCreateCategory({ name_he: nameInput.trim(), name_en: nameInput.trim(), color: colorInput });
      } else if (modalMode === 'edit' && editTarget) {
        await onUpdateCategory(editTarget.id, { name_he: nameInput.trim(), color: colorInput });
      }
      setModalMode(null);
    } finally {
      setSaving(false);
    }
  }

  async function moveCategory(id: string, delta: -1 | 1) {
    const ids = categories.map((c) => c.id);
    const idx = ids.indexOf(id);
    const nextIdx = idx + delta;
    if (idx === -1 || nextIdx < 0 || nextIdx >= ids.length) return;
    ids.splice(idx, 1);
    ids.splice(nextIdx, 0, id);
    await onReorderCategories(ids);
  }

  return (
    <div className="main-pane" style={{ background: 'var(--color-surface)' }}>
      {/* Flat Deep Navy Header matching Screenshot 2 */}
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
            <h1 className="addit-header-title">{isHe ? 'ניהול קטגוריות' : 'Manage Categories'}</h1>
          </div>

          <button
            type="button"
            className="addit-header-btn"
            onClick={openCreate}
            aria-label={isHe ? 'קטגוריה חדשה' : 'New category'}
            title={isHe ? 'קטגוריה חדשה' : 'New category'}
          >
            <Icon name="plus" size={23} />
          </button>
        </div>
      </header>

      {/* Search Pill + Sort Button Row (Screenshot 2) */}
      <div className="addit-catmgr-toolbar">
        <div className="addit-catmgr-search">
          <Icon name="search" size={18} />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder={isHe ? 'חפש קטגוריה' : 'Search category'}
            aria-label={isHe ? 'חפש קטגוריה' : 'Search category'}
          />
          {search && (
            <button
              type="button"
              onClick={() => setSearch('')}
              style={{ border: 'none', background: 'transparent', padding: 4, display: 'inline-flex', color: 'inherit' }}
              aria-label={isHe ? 'נקה' : 'Clear'}
            >
              <Icon name="x" size={16} />
            </button>
          )}
        </div>

        <button
          type="button"
          className={`addit-catmgr-sort-btn ${sortAlpha ? 'is-active' : ''}`}
          onClick={() => setSortAlpha((v) => !v)}
          title={sortAlpha ? (isHe ? 'ממוין לפי א-ב (לחץ לסדר מותאם)' : 'Sorted A-Z') : (isHe ? 'מיין לפי א-ב' : 'Sort A-Z')}
          aria-label={isHe ? 'מיון קטגוריות' : 'Sort categories'}
        >
          <Icon name="sort-arrows" size={20} />
        </button>
      </div>

      {/* Edge-to-Edge Category Rows with Colored Vertical Pill on Start (Right) & 3 Dots on End (Left) */}
      <div className="addit-catmgr-list">
        {displayed.map((cat, idx) => (
          <div key={cat.id} className="addit-catmgr-row">
            <span
              className="addit-catmgr-pill"
              style={{ background: cat.color || CAT_COLORS[idx % CAT_COLORS.length] }}
              aria-hidden="true"
            />
            <span className="addit-catmgr-name truncate">{isHe ? cat.name_he : cat.name_en}</span>
            <button
              type="button"
              className="icon-btn"
              onClick={(e) => {
                e.stopPropagation();
                setMenuId(menuId === cat.id ? null : cat.id);
              }}
              aria-label={isHe ? `אפשרויות עבור ${cat.name_he}` : `Options for ${cat.name_en}`}
            >
              <Icon name="more-vertical" size={19} />
            </button>

            {menuId === cat.id && (
              <div className="addit-card-popover" style={{ top: 48 }} onClick={(e) => e.stopPropagation()}>
                <button
                  type="button"
                  className="addit-card-popover-btn"
                  onClick={() => {
                    setMenuId(null);
                    openEdit(cat);
                  }}
                >
                  <Icon name="edit" size={16} />
                  <span>{isHe ? 'שינוי שם וצבע' : 'Edit name & color'}</span>
                </button>
                {!sortAlpha && idx > 0 && (
                  <button
                    type="button"
                    className="addit-card-popover-btn"
                    onClick={() => {
                      setMenuId(null);
                      void moveCategory(cat.id, -1);
                    }}
                  >
                    <Icon name="chevron-right" size={16} />
                    <span>{isHe ? 'הזז למעלה' : 'Move up'}</span>
                  </button>
                )}
                {!sortAlpha && idx < displayed.length - 1 && (
                  <button
                    type="button"
                    className="addit-card-popover-btn"
                    onClick={() => {
                      setMenuId(null);
                      void moveCategory(cat.id, 1);
                    }}
                  >
                    <Icon name="chevron-down" size={16} />
                    <span>{isHe ? 'הזז למטה' : 'Move down'}</span>
                  </button>
                )}
                {cat.is_custom === 1 && (
                  <button
                    type="button"
                    className="addit-card-popover-btn is-danger"
                    onClick={() => {
                      setMenuId(null);
                      if (window.confirm(isHe ? `למחוק את "${cat.name_he}"?` : `Delete "${cat.name_en}"?`)) {
                        void onDeleteCategory(cat.id);
                      }
                    }}
                  >
                    <Icon name="trash" size={16} />
                    <span>{isHe ? 'מחק קטגוריה' : 'Delete category'}</span>
                  </button>
                )}
              </div>
            )}
          </div>
        ))}
      </div>

      {/* Create / Edit Category Modal */}
      {modalMode && (
        <div className="modal-backdrop" onClick={() => setModalMode(null)}>
          <div className="modal-card" style={{ maxWidth: 420 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2 className="modal-title">
                {modalMode === 'create'
                  ? isHe ? 'קטגוריה חדשה' : 'New Category'
                  : isHe ? 'עריכת קטגוריה' : 'Edit Category'}
              </h2>
              <button type="button" className="addit-header-btn" onClick={() => setModalMode(null)}>
                <Icon name="x" size={20} />
              </button>
            </div>
            <form className="modal-body" onSubmit={handleSave}>
              <div>
                <label className="field-label">{isHe ? 'שם הקטגוריה' : 'Category name'}</label>
                <input
                  className="input"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder={isHe ? 'למשל: מוצרי חלב, תבלינים...' : 'e.g. Dairy, Spices...'}
                  autoFocus
                />
              </div>
              <div>
                <label className="field-label">{isHe ? 'צבע פס הקטגוריה' : 'Category bar color'}</label>
                <div className="swatch-row">
                  {CAT_COLORS.map((c) => (
                    <button
                      key={c}
                      type="button"
                      className={`swatch-btn ${colorInput === c ? 'is-active' : ''}`}
                      style={{ background: c }}
                      onClick={() => setColorInput(c)}
                      aria-label={c}
                    />
                  ))}
                </div>
              </div>
              <div style={{ display: 'flex', gap: 8, marginTop: 4 }}>
                <button type="submit" className="btn btn-primary" style={{ flex: 1 }} disabled={saving || !nameInput.trim()}>
                  {isHe ? 'שמור' : 'Save'}
                </button>
                <button type="button" className="btn btn-ghost" onClick={() => setModalMode(null)}>
                  {isHe ? 'ביטול' : 'Cancel'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
