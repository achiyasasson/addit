import React, { useCallback, useEffect, useState } from 'react';
import { api, setCurrentActorName, subscribeEvents } from './api';
import { signOutGoogle } from './firebase';
import type { CatalogItem, Category, Lang, ListItem, ListType, MainTab, RecipeSummary, ShoppingList, ThemeMode, UnitOption, User } from './types';
import { Sidebar } from './components/Sidebar';
import { AuthScreen } from './components/AuthScreen';
import { ListsHomeView } from './components/ListsHomeView';
import { ListView } from './components/ListView';
import { ItemInspector } from './components/ItemInspector';
import { PriceCompareView } from './components/PriceCompareView';
import { ReceiptsView } from './components/ReceiptsView';
import { AgentsHubView } from './components/AgentsHubView';
import { CategoriesManageView } from './components/CategoriesManageView';
import { CatalogManageView } from './components/CatalogManageView';
import { TipsView } from './components/TipsView';
import { SettingsView } from './components/SettingsView';
import { AiChatDrawer } from './components/AiChatDrawer';
import { BarcodeModal, CommandPalette, RecipePasteModal, ShareHistoryModal } from './components/Modals';
import { Icon } from './components/Icons';

const FONT_STEP_PX: Record<number, string> = {
  1: '14px',
  2: '15px',
  3: '16px',
  4: '17.5px',
  5: '19px',
};

const WHATS_NEW_ITEMS = [
  'מסך בית בעיצוב AddIt חדש עם תצוגת רשת (3 כרטיסים בשורה) ותצוגת רשימה',
  'תפריט צד מעוצב עם גישה מהירה להגדרות, מחירים, קטגוריות, קטלוג ועוזרי AI',
  'מסך ניהול קטגוריות חדש עם פסי צבע, חיפוש, מיון ושינוי שם וצבע',
  'מסך טיפים וטריקים מלא ומסודר לפי קטגוריות',
  'ניהול קטלוג חדש עם לשוניות קטגוריה למעלה והוספה בלחיצה',
  'שכפול רשימה בלחיצה אחת מתוך תפריט שלוש הנקודות בכרטיס',
  'החלקה ימינה ושמאלה במסך הבית למעבר בין רשימות קניות למשימות',
  'התחברות בלחיצה אחת עם Google וסנכרון ענן בזמן אמת',
  'חיבור OAuth 2.1 + MCP ל-Claude, ChatGPT, Meta Muse וכל עוזר AI',
  'הגדרות גודל גופן (5 דרגות), מצב כהה ובחירת רשימה בעליית האפליקציה',
];

export function App() {
  const [lists, setLists] = useState<ShoppingList[]>([]);
  const [activeListId, setActiveListId] = useState<string>('');
  const [activeList, setActiveList] = useState<ShoppingList | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [units, setUnits] = useState<UnitOption[]>([]);
  const [recentItems, setRecentItems] = useState<{ name: string; unit: string; category_id: string; price: number }[]>([]);
  const [recipes, setRecipes] = useState<RecipeSummary[]>([]);

  const [startupListId, setStartupListId] = useState<string>(() => {
    try {
      return localStorage.getItem('addit.startupListId') || '';
    } catch {
      return '';
    }
  });
  const [activeTab, setActiveTab] = useState<MainTab>('lists');
  const [showListsHome, setShowListsHome] = useState<boolean>(() => !startupListId);
  const [selectedItem, setSelectedItem] = useState<ListItem | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [sidebarOpen, setSidebarOpen] = useState(false);

  // Modals & Drawers
  const [shareOpen, setShareOpen] = useState(false);
  const [recipeOpen, setRecipeOpen] = useState(false);
  const [barcodeOpen, setBarcodeOpen] = useState(false);
  const [cmdOpen, setCmdOpen] = useState(false);
  const [aiDrawerOpen, setAiDrawerOpen] = useState(false);
  const [premiumOpen, setPremiumOpen] = useState(false);
  const [whatsNewOpen, setWhatsNewOpen] = useState(false);
  const [whatsNewCount, setWhatsNewCount] = useState<number>(() => {
    try {
      return localStorage.getItem('addit.whatsNewSeen') === 'v2' ? 0 : 10;
    } catch {
      return 10;
    }
  });
  const [feedbackOpen, setFeedbackOpen] = useState(false);
  const [feedbackText, setFeedbackText] = useState('');

  // User Preferences & Auth
  const [authChecked, setAuthChecked] = useState(false);
  const [signedInUser, setSignedInUser] = useState<User | null>(null);
  const [demoMode, setDemoMode] = useState<boolean>(() => {
    try {
      return localStorage.getItem('addit.demoMode') === '1';
    } catch {
      return false;
    }
  });
  const [showAuthScreen, setShowAuthScreen] = useState(false);
  const [currentUser, setCurrentUser] = useState('achiyasasson');
  const [theme, setTheme] = useState<ThemeMode>(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  );
  const [lang, setLang] = useState<Lang>(() => (document.documentElement.lang === 'en' ? 'en' : 'he'));
  const [fontScale, setFontScale] = useState<number>(() => {
    try {
      const saved = Number(localStorage.getItem('addit.fontScale') || '3');
      return saved >= 1 && saved <= 5 ? saved : 3;
    } catch {
      return 3;
    }
  });
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);

  const isHe = lang === 'he';

  useEffect(() => {
    document.documentElement.style.setProperty('--text-body', FONT_STEP_PX[fontScale] || '16px');
  }, [fontScale]);

  const notify = useCallback((text: string) => {
    const id = Date.now() + Math.random();
    setToasts((prev) => [...prev.slice(-2), { id, text }]);
    setTimeout(() => {
      setToasts((prev) => prev.filter((t) => t.id !== id));
    }, 3600);
  }, []);

  const loadBootstrap = useCallback(async (preferredListId?: string) => {
    try {
      setError(null);
      const data = await api.bootstrap();
      setLists(data.lists);
      setCategories(data.categories);
      setUnits(data.units);
      setRecentItems(data.recent_items);
      setRecipes(data.recipes);

      const targetId =
        preferredListId && data.lists.some((l) => l.id === preferredListId)
          ? preferredListId
          : activeListId && data.lists.some((l) => l.id === activeListId)
            ? activeListId
            : startupListId && data.lists.some((l) => l.id === startupListId)
              ? startupListId
              : data.lists[0]?.id || '';

      if (targetId) {
        setActiveListId(targetId);
        const full = await api.getList(targetId);
        setActiveList(full.list);
        setSelectedItem((prev) =>
          prev ? full.list.items?.find((i) => i.id === prev.id) || null : null
        );
      } else {
        setActiveList(null);
      }
    } catch (e) {
      setError((e as Error).message);
    } finally {
      setLoading(false);
    }
  }, [activeListId, startupListId]);

  // Initial auth check + URL query support (?join=CODE or /connect)
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const joinCode = params.get('join');
    if (window.location.pathname === '/connect') {
      setActiveTab('agents');
    }

    api
      .me()
      .then(async ({ user }) => {
        if (user) {
          setSignedInUser(user);
          setCurrentUser(user.name);
          setCurrentActorName(user.name);
        }
        setAuthChecked(true);
        if (joinCode) {
          const guestName = user?.name || window.prompt('הזינו את שמכם להצטרפות לרשימה המשותפת:', 'אורח') || 'אורח';
          try {
            const r = await api.joinList(joinCode, guestName, user?.email);
            setCurrentUser(r.user.name);
            setCurrentActorName(r.user.name);
            setDemoMode(true);
            setShowListsHome(false);
            notify(`הצטרפת לרשימה "${r.list.name}"!`);
            window.history.replaceState({}, '', '/');
            await loadBootstrap(r.list.id);
            return;
          } catch {}
        }
        if (user || demoMode) {
          await loadBootstrap();
        }
      })
      .catch(() => {
        setAuthChecked(true);
        if (demoMode) void loadBootstrap();
      });
  }, []);

  // Reload active list whenever activeListId changes
  useEffect(() => {
    if (!activeListId) return;
    api
      .getList(activeListId)
      .then((r) => {
        setActiveList(r.list);
        setSelectedItem((prev) => (prev ? r.list.items?.find((i) => i.id === prev.id) || null : null));
      })
      .catch(() => {});
  }, [activeListId]);

  // Real-time SSE / Poll sync
  useEffect(() => {
    const unsub = subscribeEvents((evt) => {
      if (evt.type === 'presence') return;
      if (evt.message && (evt.actorType === 'agent' || evt.actor !== currentUser)) {
        notify(evt.message);
      }
      void loadBootstrap();
    });
    return unsub;
  }, [loadBootstrap, notify, currentUser]);

  // Keyboard shortcuts
  useEffect(() => {
    function onKey(e: KeyboardEvent) {
      if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setCmdOpen((v) => !v);
      } else if ((e.metaKey || e.ctrlKey) && e.key.toLowerCase() === 'j') {
        e.preventDefault();
        setAiDrawerOpen((v) => !v);
      } else if (e.key === 'Escape') {
        setCmdOpen(false);
        setShareOpen(false);
        setRecipeOpen(false);
        setBarcodeOpen(false);
        setAiDrawerOpen(false);
        setPremiumOpen(false);
        setWhatsNewOpen(false);
        setFeedbackOpen(false);
        setSidebarOpen(false);
      }
    }
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, []);

  function toggleTheme() {
    const next: ThemeMode = theme === 'dark' ? 'light' : 'dark';
    setTheme(next);
    document.documentElement.dataset.theme = next;
    try {
      localStorage.setItem('addit.theme', next);
    } catch {}
  }

  function toggleLang() {
    const next: Lang = lang === 'he' ? 'en' : 'he';
    setLang(next);
    document.documentElement.lang = next;
    document.documentElement.dir = next === 'he' ? 'rtl' : 'ltr';
    try {
      localStorage.setItem('addit.lang', next);
    } catch {}
  }

  function handleChangeFontScale(step: number) {
    setFontScale(step);
    try {
      localStorage.setItem('addit.fontScale', String(step));
    } catch {}
  }

  function handleChangeStartupList(id: string) {
    setStartupListId(id);
    try {
      if (id) localStorage.setItem('addit.startupListId', id);
      else localStorage.removeItem('addit.startupListId');
    } catch {}
    notify(isHe ? 'העדפת מסך הפתיחה נשמרה' : 'Startup preference saved');
  }

  function goHome() {
    setActiveTab('lists');
    setShowListsHome(true);
    setSelectedItem(null);
  }

  async function handleCreateList(name: string, type: ListType) {
    const colors = ['#B84B2A', '#C29B27', '#5B6ABF', '#2A7B5B'];
    const color = type === 'tasks' ? '#2A7B5B' : colors[lists.length % colors.length];
    const res = await api.createList({ name, type, color });
    notify(isHe ? `נוצרה רשימה "${res.list.name}"` : `Created "${res.list.name}"`);
    await loadBootstrap(res.list.id);
  }

  async function handleDuplicateList(sourceList: ShoppingList) {
    const full = await api.getList(sourceList.id);
    const copyName = isHe ? `${sourceList.name} - העתק` : `${sourceList.name} - Copy`;
    const created = await api.createList({ name: copyName, type: sourceList.type, color: sourceList.color });
    const srcItems = full.list.items || [];
    if (srcItems.length > 0) {
      await api.addItems(created.list.id, {
        items: srcItems.map((it) => ({
          name: it.name,
          amount: it.amount,
          unit: it.unit,
          category_id: it.category_id,
          price: it.price,
          notes: it.notes,
          barcode: it.barcode,
        })),
      });
    }
    notify(isHe ? `שוכפלה הרשימה "${copyName}"` : `Duplicated "${copyName}"`);
    await loadBootstrap(created.list.id);
  }

  async function handleRenameList(id: string, name: string, color: string) {
    await api.updateList(id, { name, color });
    notify(isHe ? 'הרשימה עודכנה' : 'List updated');
    await loadBootstrap();
  }

  async function handleDeleteList(id: string) {
    await api.deleteList(id);
    notify(isHe ? 'הרשימה נמחקה' : 'List deleted');
    await loadBootstrap();
  }

  async function handleAddQuickItem(text: string, catalogItem?: CatalogItem) {
    if (!activeListId) return;
    if (catalogItem) {
      await api.addItems(activeListId, {
        name: catalogItem.name,
        amount: 1,
        unit: catalogItem.unit,
        category_id: catalogItem.category,
        price: catalogItem.price,
        barcode: catalogItem.barcode,
      });
    } else {
      await api.addItems(activeListId, { text });
    }
    await loadBootstrap();
  }

  async function handleToggleItem(item: ListItem) {
    await api.updateItem(item.id, { checked: !item.checked });
    await loadBootstrap();
  }

  async function handleUpdateAmount(item: ListItem, delta: number) {
    const next = Math.max(0.5, Number((item.amount + delta).toFixed(2)));
    await api.updateItem(item.id, { amount: next });
    await loadBootstrap();
  }

  async function handleToggleStar(item: ListItem) {
    await api.updateItem(item.id, { starred: !item.starred });
    await loadBootstrap();
  }

  async function handleSaveItem(itemId: string, patch: Partial<ListItem>) {
    await api.updateItem(itemId, patch);
    notify(isHe ? 'הפריט עודכן' : 'Item updated');
    await loadBootstrap();
  }

  async function handleDeleteItem(itemId: string) {
    await api.deleteItem(itemId);
    setSelectedItem(null);
    notify(isHe ? 'הפריט נמחק' : 'Item deleted');
    await loadBootstrap();
  }

  async function handleSaveCartAsReceipt() {
    if (!activeList) return;
    const checked = (activeList.items || []).filter((i) => i.checked);
    const items = (checked.length > 0 ? checked : (activeList.items || [])).map((i) => ({
      name: i.name,
      amount: i.amount,
      unit: i.unit,
      price: i.price,
    }));
    await api.createReceipt({
      list_id: activeList.id,
      store_name: 'רמי לוי שיווק השקמה',
      branch: 'סניף קרוב',
      items,
      notes: isHe ? `נשמר מתוך "${activeList.name}"` : `Saved from ${activeList.name}`,
    });
    notify(isHe ? 'הקנייה נשמרה כקבלה!' : 'Saved as receipt!');
  }

  function handleShareApp() {
    const url = window.location.origin;
    if (navigator.share) {
      navigator.share({ title: 'AddIt', text: isHe ? 'רשימות קניות ומשימות משותפות בזמן אמת!' : 'Shared shopping & task lists!', url }).catch(() => {});
    } else {
      navigator.clipboard?.writeText(url).catch(() => {});
      notify(isHe ? 'קישור ההזמנה ל-AddIt הועתק!' : 'AddIt invite link copied!');
    }
  }

  const showInspector = activeTab === 'lists' && !showListsHome && Boolean(selectedItem);

  if (authChecked && ((!signedInUser && !demoMode) || showAuthScreen)) {
    return (
      <AuthScreen
        lang={lang}
        onToggleLang={toggleLang}
        onAuthenticated={async (user) => {
          setSignedInUser(user);
          setCurrentUser(user.name);
          setCurrentActorName(user.name);
          setShowAuthScreen(false);
          setDemoMode(false);
          try { localStorage.removeItem('addit.demoMode'); } catch {}
          notify(isHe ? `שלום ${user.name}! התחברת בהצלחה` : `Welcome, ${user.name}!`);
          await loadBootstrap();
        }}
        onContinueDemo={async () => {
          setDemoMode(true);
          setShowAuthScreen(false);
          try { localStorage.setItem('addit.demoMode', '1'); } catch {}
          await loadBootstrap();
        }}
      />
    );
  }

  return (
    <div className={`app-shell ${showInspector ? 'has-inspector' : ''}`}>
      {/* Authentic AddIt Slide-Over Navigation Drawer (Screenshot 10) */}
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        activeTab={activeTab}
        signedInUser={signedInUser}
        currentUser={currentUser}
        lang={lang}
        whatsNewCount={whatsNewCount}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab === 'lists') setShowListsHome(true);
          if (tab !== 'lists') setSelectedItem(null);
        }}
        onOpenAuth={() => setShowAuthScreen(true)}
        onOpenPremium={() => setPremiumOpen(true)}
        onOpenWhatsNew={() => {
          setWhatsNewOpen(true);
          setWhatsNewCount(0);
          try { localStorage.setItem('addit.whatsNewSeen', 'v2'); } catch {}
        }}
        onShareApp={handleShareApp}
        onOpenFeedback={() => setFeedbackOpen(true)}
      />

      {/* 1. Home Screen — "הרשימות שלי" (Screenshots 5, 6, 8) */}
      {activeTab === 'lists' && showListsHome && (
        <ListsHomeView
          lists={lists}
          lang={lang}
          onOpenSidebar={() => setSidebarOpen(true)}
          onOpenPrices={() => setActiveTab('prices')}
          onSyncNow={async () => {
            await loadBootstrap();
            notify(isHe ? 'הכל מסונכרן' : 'All synced');
          }}
          onSelectList={(id) => {
            setActiveListId(id);
            setShowListsHome(false);
          }}
          onCreateList={handleCreateList}
          onDuplicateList={handleDuplicateList}
          onRenameList={handleRenameList}
          onDeleteList={handleDeleteList}
          onOpenShareForList={(id) => {
            setActiveListId(id);
            setShareOpen(true);
          }}
        />
      )}

      {/* 2. Inside a Shopping / Task List */}
      {activeTab === 'lists' && !showListsHome && (
        <ListView
          list={activeList}
          allLists={lists}
          categories={categories}
          recentItems={recentItems}
          selectedItemId={selectedItem?.id || null}
          loading={loading}
          error={error}
          lang={lang}
          theme={theme}
          onRetry={() => void loadBootstrap()}
          onBackToHome={goHome}
          onSelectItem={(it) => setSelectedItem(it)}
          onAddQuickItem={handleAddQuickItem}
          onToggleItem={handleToggleItem}
          onUpdateAmount={handleUpdateAmount}
          onToggleStar={handleToggleStar}
          onUpdateListMeta={async (patch) => {
            if (!activeListId) return;
            await api.updateList(activeListId, patch);
            await loadBootstrap();
          }}
          onClearCart={async () => {
            if (!activeListId) return;
            const r = await api.clearCart(activeListId);
            notify(isHe ? `רוקנו ${r.removed_count} פריטים מהעגלה` : `Cleared ${r.removed_count} items`);
            await loadBootstrap();
          }}
          onReturnCart={async () => {
            if (!activeListId) return;
            const r = await api.returnCart(activeListId);
            notify(isHe ? `הוחזרו ${r.restored_count} פריטים לרשימה` : `Returned ${r.restored_count} items`);
            await loadBootstrap();
          }}
          onSaveCartAsReceipt={handleSaveCartAsReceipt}
          onReorderItems={async (ids) => {
            if (!activeListId) return;
            await api.reorderItems(activeListId, ids);
            await loadBootstrap();
          }}
          onReorderCategories={async (ids) => {
            await api.reorderCategories(ids);
            notify(isHe ? 'סדר המחלקות עודכן לפי מסלול הסופר שלך' : 'Aisle order updated');
            await loadBootstrap();
          }}
          onBulkAction={async (ids, action, payload) => {
            if (!activeListId) return;
            await api.bulkAction(activeListId, ids, action, payload);
            notify(isHe ? 'הפעולה בוצעה על הפריטים שנבחרו' : 'Bulk action applied');
            await loadBootstrap();
          }}
          onOpenShareModal={() => setShareOpen(true)}
          onOpenRecipeModal={() => setRecipeOpen(true)}
          onOpenBarcodeModal={() => setBarcodeOpen(true)}
          onOpenAiDrawer={() => setAiDrawerOpen(true)}
          onOpenPrices={() => setActiveTab('prices')}
        />
      )}

      {/* 3. Prices Comparison */}
      {activeTab === 'prices' && (
        <PriceCompareView
          lists={lists}
          activeListId={activeListId}
          lang={lang}
          onSelectList={setActiveListId}
          onBack={goHome}
          onOpenReceipts={() => setActiveTab('receipts')}
          onApplyPrices={async (lid, cid) => {
            const res = await api.applyChainPrices(lid, cid);
            notify(isHe ? `מחירי הרשימה עודכנו לפי ${res.applied_chain}` : `Updated prices from ${res.applied_chain}`);
            await loadBootstrap(lid);
          }}
        />
      )}

      {/* 4. Saved Receipts */}
      {activeTab === 'receipts' && (
        <ReceiptsView
          activeList={activeList}
          lang={lang}
          onBack={() => setActiveTab('prices')}
          onRestockItems={async (items) => {
            if (!activeListId) return;
            await api.addItems(activeListId, { items });
            notify(isHe ? `הוחזרו ${items.length} פריטים לרשימה הפעילה` : `Restocked ${items.length} items`);
            setActiveTab('lists');
            setShowListsHome(false);
            await loadBootstrap();
          }}
          onNotify={notify}
        />
      )}

      {/* 5. Category Management — "ניהול קטגוריות" (Screenshot 2) */}
      {activeTab === 'categories' && (
        <CategoriesManageView
          categories={categories}
          lang={lang}
          onBack={goHome}
          onCreateCategory={async (body) => {
            await api.createCategory(body);
            notify(isHe ? `נוספה הקטגוריה "${body.name_he}"` : 'Category added');
            await loadBootstrap();
          }}
          onUpdateCategory={async (id, patch) => {
            await api.updateCategory(id, patch);
            notify(isHe ? 'הקטגוריה עודכנה' : 'Category updated');
            await loadBootstrap();
          }}
          onDeleteCategory={async (id) => {
            await api.deleteCategory(id);
            notify(isHe ? 'הקטגוריה נמחקה' : 'Category deleted');
            await loadBootstrap();
          }}
          onReorderCategories={async (ids) => {
            await api.reorderCategories(ids);
            notify(isHe ? 'סדר הקטגוריות עודכן' : 'Categories reordered');
            await loadBootstrap();
          }}
        />
      )}

      {/* 6. Catalog Management — "ניהול קטלוג" */}
      {activeTab === 'catalog' && (
        <CatalogManageView
          categories={categories}
          activeList={activeList}
          lang={lang}
          onBack={goHome}
          onAddCatalogItem={async (catItem) => {
            await handleAddQuickItem(catItem.name, catItem);
          }}
          onNotify={notify}
        />
      )}

      {/* 7. AI Assistants & MCP */}
      {activeTab === 'agents' && (
        <AgentsHubView
          lang={lang}
          onBack={goHome}
          onOpenAiDrawer={() => setAiDrawerOpen(true)}
          onNotify={notify}
        />
      )}

      {/* 8. Tips & Tricks — "טיפים וטריקים" (Screenshots 1, 3, 4, 7, 9) */}
      {activeTab === 'tips' && <TipsView lang={lang} onBack={goHome} />}

      {/* 9. Settings — "הגדרות" */}
      {activeTab === 'settings' && (
        <SettingsView
          lang={lang}
          theme={theme}
          fontScale={fontScale}
          startupListId={startupListId}
          lists={lists}
          signedInUser={signedInUser}
          currentUser={currentUser}
          onBack={goHome}
          onToggleTheme={toggleTheme}
          onToggleLang={toggleLang}
          onChangeFontScale={handleChangeFontScale}
          onChangeStartupList={handleChangeStartupList}
          onOpenAuth={() => setShowAuthScreen(true)}
          onSignOut={async () => {
            await api.logout();
            await signOutGoogle();
            setSignedInUser(null);
            setDemoMode(false);
            try { localStorage.removeItem('addit.demoMode'); } catch {}
            setShowAuthScreen(true);
            notify(isHe ? 'התנתקת מהחשבון' : 'Signed out');
          }}
        />
      )}

      {/* Item Inspector Pane */}
      {showInspector && activeList && (
        <ItemInspector
          item={selectedItem}
          listType={activeList.type}
          categories={categories}
          units={units}
          members={activeList.members}
          lang={lang}
          onClose={() => setSelectedItem(null)}
          onSave={handleSaveItem}
          onDelete={handleDeleteItem}
          onCreateCategory={async (name_he, color) => {
            const r = await api.createCategory({ name_he, color });
            await loadBootstrap();
            return r.category;
          }}
        />
      )}

      {/* Modals & Drawers */}
      <ShareHistoryModal
        open={shareOpen}
        list={activeList}
        lang={lang}
        onClose={() => setShareOpen(false)}
        onRefresh={() => loadBootstrap()}
        onNotify={notify}
      />

      <RecipePasteModal
        open={recipeOpen}
        recipes={recipes}
        lang={lang}
        onClose={() => setRecipeOpen(false)}
        onPasteText={async (text) => {
          if (!activeListId) return;
          const r = await api.addItems(activeListId, { text });
          notify(isHe ? `נוספו ${r.items.length} פריטים ומסודרים לפי מחלקות` : `Added ${r.items.length} items`);
          await loadBootstrap();
        }}
        onAddRecipe={async (recipeName) => {
          await api.aiChat(`תוסיף מצרכים ל${recipeName}`, activeListId);
          notify(isHe ? `נוספו מצרכים ל${recipeName}` : `Added recipe: ${recipeName}`);
          await loadBootstrap();
        }}
      />

      <BarcodeModal
        open={barcodeOpen}
        lang={lang}
        onClose={() => setBarcodeOpen(false)}
        onAddCatalogItem={async (catItem) => {
          await handleAddQuickItem(catItem.name, catItem);
          notify(isHe ? `נוסף מהברקוד: ${catItem.name}` : `Added: ${catItem.name}`);
        }}
      />

      <CommandPalette
        open={cmdOpen}
        lists={lists}
        lang={lang}
        onClose={() => setCmdOpen(false)}
        onSelectList={(id) => {
          setActiveListId(id);
          setActiveTab('lists');
          setShowListsHome(false);
        }}
        onSelectTab={setActiveTab}
        onOpenAi={() => setAiDrawerOpen(true)}
        onToggleTheme={toggleTheme}
        onAddCatalogItem={async (catItem) => {
          await handleAddQuickItem(catItem.name, catItem);
          notify(isHe ? `נוסף: ${catItem.name}` : `Added: ${catItem.name}`);
        }}
      />

      <AiChatDrawer
        open={aiDrawerOpen}
        activeListId={activeListId}
        activeListName={activeList?.name || ''}
        lang={lang}
        onClose={() => setAiDrawerOpen(false)}
        onRefresh={async (selectListId, navTab) => {
          if (navTab) setActiveTab(navTab);
          await loadBootstrap(selectListId);
        }}
      />

      {/* Premium Modal */}
      {premiumOpen && (
        <div className="modal-backdrop" onClick={() => setPremiumOpen(false)}>
          <div className="modal-card" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head is-curved">
              <h2 className="modal-title">{isHe ? 'AddIt פרימיום' : 'AddIt Premium'}</h2>
              <button type="button" className="addit-header-btn" onClick={() => setPremiumOpen(false)}>
                <Icon name="x" size={20} />
              </button>
            </div>
            <div className="modal-body">
              <div style={{ display: 'flex', alignItems: 'center', gap: 12 }}>
                <span className="addit-drawer-icon is-gold" style={{ width: 46, height: 46 }}>
                  <Icon name="star" size={24} />
                </span>
                <div>
                  <div style={{ fontWeight: 700, fontSize: 17 }}>
                    {isHe ? 'כל יכולות הפרימיום פתוחות בחינם!' : 'All Premium features unlocked!'}
                  </div>
                  <div style={{ fontSize: 13.5, color: 'var(--color-text-2)' }}>
                    {isHe ? 'ללא פרסומות · חיבור עוזרי AI · השוואת מחירים מלאה' : 'No ads · AI Assistants · Full Price Comparison'}
                  </div>
                </div>
              </div>
              <button type="button" className="btn btn-primary" onClick={() => setPremiumOpen(false)}>
                {isHe ? 'מעולה!' : 'Awesome!'}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* What's New Modal */}
      {whatsNewOpen && (
        <div className="modal-backdrop" onClick={() => setWhatsNewOpen(false)}>
          <div className="modal-card" style={{ maxWidth: 480 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head is-curved">
              <h2 className="modal-title">{isHe ? 'מה חדש ב-AddIt' : "What's New in AddIt"}</h2>
              <button type="button" className="addit-header-btn" onClick={() => setWhatsNewOpen(false)}>
                <Icon name="x" size={20} />
              </button>
            </div>
            <div className="modal-body">
              <div className="addit-tips-card">
                {WHATS_NEW_ITEMS.map((item, i) => (
                  <div key={i} className="addit-tip-row" style={{ padding: '12px 14px', alignItems: 'center' }}>
                    <span className="addit-drawer-icon is-mint" style={{ width: 32, height: 32 }}>
                      <Icon name="sparkle-4" size={16} />
                    </span>
                    <span style={{ fontSize: 14, color: 'var(--color-text)' }}>{item}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Feedback Modal */}
      {feedbackOpen && (
        <div className="modal-backdrop" onClick={() => setFeedbackOpen(false)}>
          <div className="modal-card" style={{ maxWidth: 440 }} onClick={(e) => e.stopPropagation()}>
            <div className="modal-head">
              <h2 className="modal-title">{isHe ? 'שלח פידבק' : 'Send Feedback'}</h2>
              <button type="button" className="addit-header-btn" onClick={() => setFeedbackOpen(false)}>
                <Icon name="x" size={20} />
              </button>
            </div>
            <form
              className="modal-body"
              onSubmit={(e) => {
                e.preventDefault();
                setFeedbackOpen(false);
                setFeedbackText('');
                notify(isHe ? 'תודה על הפידבק! ההודעה נשמרה.' : 'Thanks for your feedback!');
              }}
            >
              <textarea
                className="textarea"
                value={feedbackText}
                onChange={(e) => setFeedbackText(e.target.value)}
                placeholder={isHe ? 'ספרו לנו מה אהבתם או מה אפשר לשפר...' : 'Tell us what you think...'}
                autoFocus
              />
              <button type="submit" className="btn btn-primary" disabled={!feedbackText.trim()}>
                {isHe ? 'שלח פידבק' : 'Send'}
              </button>
            </form>
          </div>
        </div>
      )}

      {/* Toast Region */}
      <div className="toast-region" aria-live="polite">
        {toasts.map((t) => (
          <div key={t.id} className="toast">
            <span>{t.text}</span>
          </div>
        ))}
      </div>
    </div>
  );
}
