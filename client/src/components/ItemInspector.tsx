import React, { useEffect, useState } from 'react';
import type { Category, Lang, ListItem, ListType, UnitOption, User } from '../types';
import { Icon } from './Icons';

interface ItemInspectorProps {
  item: ListItem | null;
  listType: ListType;
  categories: Category[];
  units: UnitOption[];
  members: User[];
  lang: Lang;
  onClose: () => void;
  onSave: (itemId: string, patch: Partial<ListItem>) => Promise<void>;
  onDelete: (itemId: string) => Promise<void>;
  onCreateCategory: (name_he: string, color: string) => Promise<Category>;
}

const SUGGESTED_TAGS = ['דחוף', 'טרי', 'מבצע', 'אורגני', 'ללא גלוטן', 'שישי', 'קצבייה', 'בית'];
const SWATCHES = ['#27745A', '#2B6CB0', '#B7791F', '#B33A2E', '#9C6621', '#2C7A7B', '#6B46C1', '#0E2A47'];

export function ItemInspector({
  item,
  listType,
  categories,
  units,
  members,
  lang,
  onClose,
  onSave,
  onDelete,
  onCreateCategory,
}: ItemInspectorProps) {
  const [name, setName] = useState('');
  const [amount, setAmount] = useState(1);
  const [unit, setUnit] = useState('יח׳');
  const [categoryId, setCategoryId] = useState('other');
  const [price, setPrice] = useState(0);
  const [notes, setNotes] = useState('');
  const [tags, setTags] = useState<string[]>([]);
  const [tagInput, setTagInput] = useState('');
  const [starred, setStarred] = useState(false);
  const [assignee, setAssignee] = useState('');
  const [dueDate, setDueDate] = useState('');
  const [barcode, setBarcode] = useState('');
  const [imageUrl, setImageUrl] = useState('');
  const [saving, setSaving] = useState(false);

  const [addingCat, setAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [newCatColor, setNewCatColor] = useState(SWATCHES[0]);

  const isHe = lang === 'he';

  useEffect(() => {
    if (!item) return;
    setName(item.name);
    setAmount(item.amount);
    setUnit(item.unit);
    setCategoryId(item.category_id);
    setPrice(item.price);
    setNotes(item.notes || '');
    setTags(item.tags || []);
    setStarred(item.starred);
    setAssignee(item.assignee || '');
    setDueDate(item.due_date || '');
    setBarcode(item.barcode || '');
    setImageUrl(item.image_url || '');
    setAddingCat(false);
  }, [item]);

  if (!item) return null;

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!item || !name.trim()) return;
    setSaving(true);
    try {
      await onSave(item.id, {
        name: name.trim(),
        amount: Math.max(0.1, Number(amount) || 1),
        unit,
        category_id: categoryId,
        price: Math.max(0, Number(price) || 0),
        notes,
        tags,
        starred,
        assignee,
        due_date: dueDate || null,
        barcode: barcode || null,
        image_url: imageUrl,
      });
    } finally {
      setSaving(false);
    }
  }

  function addTag(raw: string) {
    const clean = raw.trim();
    if (clean && !tags.includes(clean)) {
      setTags([...tags, clean]);
    }
    setTagInput('');
  }

  function handlePhotoUpload(e: React.ChangeEvent<HTMLInputElement>) {
    const file = e.target.files?.[0];
    if (!file) return;
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') setImageUrl(reader.result);
    };
    reader.readAsDataURL(file);
  }

  async function handleAddCategory() {
    if (!newCatName.trim()) return;
    const cat = await onCreateCategory(newCatName.trim(), newCatColor);
    setCategoryId(cat.id);
    setNewCatName('');
    setAddingCat(false);
  }

  return (
    <aside className="inspector-pane" aria-label={isHe ? 'פרטי פריט' : 'Item Details'}>
      <div className="inspector-head">
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-2)' }}>
          <h2 className="modal-title">{isHe ? 'עריכת פריט' : 'Edit Item'}</h2>
          {item.added_by_agent && (
            <span className="badge badge-primary">
              <Icon name="bot" size={14} />
              {item.added_by_agent}
            </span>
          )}
        </div>
        <div style={{ display: 'flex', alignItems: 'center', gap: 'var(--space-1)' }}>
          <button
            type="button"
            className="addit-header-btn"
            style={{ width: 38, height: 38, color: starred ? '#E5B95C' : 'var(--color-header-text)' }}
            onClick={() => setStarred((s) => !s)}
            aria-label={isHe ? 'סמן בכוכב' : 'Toggle star'}
          >
            <Icon name={starred ? 'star-filled' : 'star'} size={20} />
          </button>
          <button type="button" className="addit-header-btn" style={{ width: 38, height: 38 }} onClick={onClose} aria-label={isHe ? 'סגור' : 'Close'}>
            <Icon name="x" size={20} />
          </button>
        </div>
      </div>

      <form id="inspector-form" className="inspector-body" onSubmit={handleSave}>
        <div>
          <label className="field-label" htmlFor="insp-name">{isHe ? 'שם המוצר / המשימה' : 'Name'}</label>
          <input id="insp-name" className="input" value={name} onChange={(e) => setName(e.target.value)} required />
        </div>

        {listType === 'shopping' && (
          <>
            <div className="grid-2">
              <div>
                <label className="field-label">{isHe ? 'כמות' : 'Amount'}</label>
                <div className="stepper" style={{ width: '100%', height: 'var(--control-height)', justifyContent: 'space-between' }}>
                  <button
                    type="button"
                    className="stepper-btn"
                    style={{ width: 'var(--tap-min)', height: 'var(--control-height)' }}
                    onClick={() => setAmount((a) => Math.max(0.5, Number((a - (a <= 1 ? 0.5 : 1)).toFixed(2))))}
                    aria-label={isHe ? 'הקטן כמות' : 'Decrease amount'}
                  >
                    <Icon name="minus" size={18} />
                  </button>
                  <input
                    type="number"
                    step="0.5"
                    min="0.1"
                    value={amount}
                    onChange={(e) => setAmount(parseFloat(e.target.value) || 1)}
                    className="num-ltr"
                    style={{ width: 64, textAlign: 'center', border: 'none', background: 'transparent', fontWeight: 700 }}
                  />
                  <button
                    type="button"
                    className="stepper-btn"
                    style={{ width: 'var(--tap-min)', height: 'var(--control-height)' }}
                    onClick={() => setAmount((a) => Number((a + (a < 1 ? 0.5 : 1)).toFixed(2)))}
                    aria-label={isHe ? 'הגדל כמות' : 'Increase amount'}
                  >
                    <Icon name="plus" size={18} />
                  </button>
                </div>
              </div>
              <div>
                <label className="field-label" htmlFor="insp-unit">{isHe ? 'יחידת מידה' : 'Unit'}</label>
                <select id="insp-unit" className="select" value={unit} onChange={(e) => setUnit(e.target.value)}>
                  {units.map((u) => (
                    <option key={u.id} value={u.id}>
                      {isHe ? u.label_he : u.label_en}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center' }}>
                <label className="field-label" htmlFor="insp-cat">{isHe ? 'מחלקה בסופר' : 'Store Aisle'}</label>
                <button
                  type="button"
                  className="btn btn-ghost"
                  style={{ minHeight: 32, padding: '0 var(--space-2)', fontSize: 'var(--text-note)' }}
                  onClick={() => setAddingCat((v) => !v)}
                >
                  {addingCat ? (isHe ? 'סגור' : 'Close') : (isHe ? '+ מחלקה חדשה' : '+ New aisle')}
                </button>
              </div>
              <select id="insp-cat" className="select" value={categoryId} onChange={(e) => setCategoryId(e.target.value)}>
                {categories.map((c) => (
                  <option key={c.id} value={c.id}>
                    {isHe ? c.name_he : c.name_en}
                  </option>
                ))}
              </select>

              {addingCat && (
                <div className="sb-new-form" style={{ marginTop: 'var(--space-2)' }}>
                  <input
                    className="input"
                    placeholder={isHe ? 'שם המחלקה (למשל: טבעוני)' : 'Category name'}
                    value={newCatName}
                    onChange={(e) => setNewCatName(e.target.value)}
                  />
                  <div className="swatch-row">
                    {SWATCHES.map((sw) => (
                      <button
                        key={sw}
                        type="button"
                        className={`swatch-btn ${newCatColor === sw ? 'is-active' : ''}`}
                        style={{ background: sw }}
                        onClick={() => setNewCatColor(sw)}
                        aria-label={sw}
                      />
                    ))}
                  </div>
                  <button type="button" className="btn btn-primary" onClick={handleAddCategory}>
                    {isHe ? 'הוסף מחלקה' : 'Add category'}
                  </button>
                </div>
              )}
            </div>

            <div className="grid-2">
              <div>
                <label className="field-label" htmlFor="insp-price">{isHe ? 'מחיר ליחידה (₪)' : 'Unit Price (₪)'}</label>
                <input
                  id="insp-price"
                  type="number"
                  step="0.1"
                  min="0"
                  className="input num-ltr"
                  value={price}
                  onChange={(e) => setPrice(parseFloat(e.target.value) || 0)}
                />
              </div>
              <div>
                <label className="field-label" htmlFor="insp-barcode">{isHe ? 'ברקוד' : 'Barcode'}</label>
                <input
                  id="insp-barcode"
                  className="input num-ltr"
                  value={barcode}
                  onChange={(e) => setBarcode(e.target.value)}
                  placeholder="729000..."
                />
              </div>
            </div>
          </>
        )}

        {/* Assignee & Due date (available for Tasks AND Shopping!) */}
        <div className="grid-2">
          <div>
            <label className="field-label" htmlFor="insp-assignee">{isHe ? 'אחראי/ת' : 'Assignee'}</label>
            <select id="insp-assignee" className="select" value={assignee} onChange={(e) => setAssignee(e.target.value)}>
              <option value="">{isHe ? 'ללא שיוך' : 'Unassigned'}</option>
              {members.map((m) => (
                <option key={m.id} value={m.name}>{m.name}</option>
              ))}
            </select>
          </div>
          <div>
            <label className="field-label" htmlFor="insp-due">{isHe ? 'תאריך יעד' : 'Due Date'}</label>
            <input id="insp-due" type="date" className="input num-ltr" value={dueDate} onChange={(e) => setDueDate(e.target.value)} />
          </div>
        </div>

        {/* Tags */}
        <div>
          <label className="field-label">{isHe ? 'תגיות' : 'Tags'}</label>
          <div style={{ display: 'flex', gap: 'var(--space-2)', flexWrap: 'wrap', marginBottom: 'var(--space-2)' }}>
            {tags.map((t) => (
              <span key={t} className="badge badge-primary" style={{ padding: '4px 10px' }}>
                {t}
                <button
                  type="button"
                  style={{ border: 'none', background: 'transparent', padding: 0, display: 'inline-flex' }}
                  onClick={() => setTags(tags.filter((x) => x !== t))}
                  aria-label={`${isHe ? 'הסר תגית' : 'Remove tag'} ${t}`}
                >
                  <Icon name="x" size={14} />
                </button>
              </span>
            ))}
          </div>
          <div style={{ display: 'flex', gap: 'var(--space-2)' }}>
            <input
              className="input"
              value={tagInput}
              onChange={(e) => setTagInput(e.target.value)}
              placeholder={isHe ? 'הוסף תגית...' : 'Add tag...'}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  addTag(tagInput);
                }
              }}
            />
            <button type="button" className="btn btn-secondary" onClick={() => addTag(tagInput)}>
              {isHe ? 'הוסף' : 'Add'}
            </button>
          </div>
          <div className="filter-strip" style={{ marginTop: 'var(--space-2)' }}>
            {SUGGESTED_TAGS.filter((s) => !tags.includes(s)).slice(0, 5).map((s) => (
              <button key={s} type="button" className="tag-pill" onClick={() => addTag(s)}>
                + {s}
              </button>
            ))}
          </div>
        </div>

        {/* Notes */}
        <div>
          <label className="field-label" htmlFor="insp-notes">{isHe ? 'הערות ומותג מועדף' : 'Notes & Preferred Brand'}</label>
          <textarea
            id="insp-notes"
            className="textarea"
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder={isHe ? 'לדוגמה: תוקף ארוך, אריזה משפחתית...' : 'e.g. Organic, long expiry...'}
          />
        </div>

        {/* Photo Attachment */}
        <div>
          <label className="field-label">{isHe ? 'תמונת מוצר' : 'Product Photo'}</label>
          {imageUrl ? (
            <div style={{ display: 'flex', flexDirection: 'column', gap: 'var(--space-2)' }}>
              <img
                src={imageUrl}
                alt={name}
                style={{ width: '100%', maxHeight: 160, objectFit: 'cover', borderRadius: 'var(--radius-button)' }}
              />
              <button type="button" className="btn btn-secondary" onClick={() => setImageUrl('')}>
                {isHe ? 'הסר תמונה' : 'Remove photo'}
              </button>
            </div>
          ) : (
            <label className="btn btn-secondary" style={{ width: '100%', cursor: 'pointer' }}>
              <Icon name="camera" size={18} />
              <span>{isHe ? 'צרף תמונה מהמכשיר' : 'Attach photo'}</span>
              <input type="file" accept="image/*" style={{ display: 'none' }} onChange={handlePhotoUpload} />
            </label>
          )}
        </div>

        <div style={{ fontSize: 'var(--text-note)', color: 'var(--color-text-2)' }}>
          {isHe ? `נוסף ע״י ${item.added_by}` : `Added by ${item.added_by}`} ·{' '}
          <span className="num-ltr">{new Date(item.created_at).toLocaleDateString('he-IL')}</span>
        </div>
      </form>

      <div className="inspector-foot">
        <button type="submit" form="inspector-form" className="btn btn-primary" style={{ flex: 1 }} disabled={saving}>
          {saving ? (isHe ? 'שומר...' : 'Saving...') : (isHe ? 'שמור שינויים' : 'Save Changes')}
        </button>
        <button
          type="button"
          className="btn btn-danger"
          onClick={() => void onDelete(item.id)}
          aria-label={isHe ? 'מחק פריט' : 'Delete item'}
        >
          <Icon name="trash" size={18} />
        </button>
      </div>
    </aside>
  );
}
