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
import { AiChatDrawer } from './components/AiChatDrawer';
import { BarcodeModal, CommandPalette, RecipePasteModal, ShareHistoryModal } from './components/Modals';
import { Icon } from './components/Icons';

export function App() {
  const [lists, setLists] = useState<ShoppingList[]>([]);
  const [activeListId, setActiveListId] = useState<string>('');
  const [activeList, setActiveList] = useState<ShoppingList | null>(null);
  const [categories, setCategories] = useState<Category[]>([]);
  const [units, setUnits] = useState<UnitOption[]>([]);
  const [users, setUsers] = useState<User[]>([]);
  const [recentItems, setRecentItems] = useState<{ name: string; unit: string; category_id: string; price: number }[]>([]);
  const [recipes, setRecipes] = useState<RecipeSummary[]>([]);
  const [onlineClients, setOnlineClients] = useState(1);

  const [activeTab, setActiveTab] = useState<MainTab>('lists');
  const [showListsHome, setShowListsHome] = useState(false);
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
  const [currentUser, setCurrentUser] = useState('אחיה');
  const [theme, setTheme] = useState<ThemeMode>(() =>
    document.documentElement.dataset.theme === 'dark' ? 'dark' : 'light'
  );
  const [lang, setLang] = useState<Lang>(() => (document.documentElement.lang === 'en' ? 'en' : 'he'));
  const [toasts, setToasts] = useState<{ id: number; text: string }[]>([]);

  const isHe = lang === 'he';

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
      setUsers(data.users);
      setRecentItems(data.recent_items);
      setRecipes(data.recipes);
      setOnlineClients(data.online_clients);

      const targetId =
        preferredListId && data.lists.some((l) => l.id === preferredListId)
          ? preferredListId
          : activeListId && data.lists.some((l) => l.id === activeListId)
            ? activeListId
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
  }, [activeListId]);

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

  // Real-time SSE sync (reflects household partners AND external MCP AI Agents instantly!)
  useEffect(() => {
    const unsub = subscribeEvents((evt) => {
      if (evt.type === 'presence' && evt.online) {
        setOnlineClients(evt.online);
        return;
      }
      if (evt.message && (evt.actorType === 'agent' || evt.actor !== currentUser)) {
        notify(evt.message);
      }
      void loadBootstrap();
    });
    return unsub;
  }, [loadBootstrap, notify, currentUser]);

  // Keyboard shortcuts (Ctrl+K Command Palette, Ctrl+J AI Drawer, Esc close)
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

  function handleChangeUser(name: string) {
    setCurrentUser(name);
    setCurrentActorName(name);
    notify(isHe ? `פעיל כעת כ-${name}` : `Active as ${name}`);
  }

  async function handleCreateList(name: string, type: ListType) {
    const res = await api.createList({ name, type, color: type === 'tasks' ? '#27745A' : '#0E2A47' });
    notify(isHe ? `נוצרה רשימה "${res.list.name}"` : `Created "${res.list.name}"`);
    await loadBootstrap(res.list.id);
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

  const showInspector = activeTab === 'lists' && Boolean(selectedItem);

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
      <Sidebar
        open={sidebarOpen}
        onClose={() => setSidebarOpen(false)}
        lists={lists}
        activeListId={activeListId}
        activeTab={activeTab}
        onlineClients={onlineClients}
        signedInUser={signedInUser}
        users={users}
        currentUser={currentUser}
        onChangeUser={handleChangeUser}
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
        theme={theme}
        onToggleTheme={toggleTheme}
        lang={lang}
        onToggleLang={toggleLang}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          if (tab === 'lists') setShowListsHome(true);
          if (tab !== 'lists') setSelectedItem(null);
        }}
        onSelectList={(id) => {
          setActiveListId(id);
          setActiveTab('lists');
          setShowListsHome(false);
          setSelectedItem(null);
        }}
        onCreateList={handleCreateList}
        onDeleteList={handleDeleteList}
        onOpenCommandPalette={() => setCmdOpen(true)}
        onOpenAiDrawer={() => setAiDrawerOpen(true)}
      />

      {activeTab === 'lists' && showListsHome && (
        <ListsHomeView
          lists={lists}
          lang={lang}
          onOpenSidebar={() => setSidebarOpen(true)}
          onSelectList={(id) => {
            setActiveListId(id);
            setShowListsHome(false);
          }}
          onCreateList={handleCreateList}
          onDeleteList={handleDeleteList}
          onOpenShareForList={(id) => {
            setActiveListId(id);
            setShareOpen(true);
          }}
          onOpenAiDrawer={() => setAiDrawerOpen(true)}
          onOpenAgentsHub={() => setActiveTab('agents')}
        />
      )}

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
          onBackToHome={() => {
            setSelectedItem(null);
            setShowListsHome(true);
          }}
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

      {activeTab === 'prices' && (
        <PriceCompareView
          lists={lists}
          activeListId={activeListId}
          lang={lang}
          onSelectList={setActiveListId}
          onOpenSidebar={() => setSidebarOpen(true)}
          onApplyPrices={async (lid, cid) => {
            const res = await api.applyChainPrices(lid, cid);
            notify(isHe ? `מחירי הרשימה עודכנו לפי ${res.applied_chain}` : `Updated prices from ${res.applied_chain}`);
            await loadBootstrap(lid);
          }}
        />
      )}

      {activeTab === 'receipts' && (
        <ReceiptsView
          activeList={activeList}
          lang={lang}
          onOpenSidebar={() => setSidebarOpen(true)}
          onRestockItems={async (items) => {
            if (!activeListId) return;
            await api.addItems(activeListId, { items });
            notify(isHe ? `הוחזרו ${items.length} פריטים לרשימה הפעילה` : `Restocked ${items.length} items`);
            setActiveTab('lists');
            await loadBootstrap();
          }}
          onNotify={notify}
        />
      )}

      {activeTab === 'agents' && (
        <AgentsHubView
          lang={lang}
          onOpenSidebar={() => setSidebarOpen(true)}
          onOpenAiDrawer={() => setAiDrawerOpen(true)}
          onNotify={notify}
        />
      )}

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

      {/* Mobile Bottom Navigation (4 clear tabs: Icon + Label always, thumb zone) */}
      <nav className="mobile-bottom-nav" aria-label={isHe ? 'ניווט תחתון' : 'Bottom Navigation'}>
        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'lists' ? 'is-active' : ''}`}
          onClick={() => {
            if (activeTab === 'lists') setShowListsHome((v) => !v);
            else setActiveTab('lists');
          }}
        >
          <Icon name="cart" size={22} />
          <span>{isHe ? 'רשימות' : 'Lists'}</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'prices' ? 'is-active' : ''}`}
          onClick={() => { setActiveTab('prices'); setSelectedItem(null); }}
        >
          <Icon name="prices" size={22} />
          <span>{isHe ? 'מחירים' : 'Prices'}</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'receipts' ? 'is-active' : ''}`}
          onClick={() => { setActiveTab('receipts'); setSelectedItem(null); }}
        >
          <Icon name="receipt" size={22} />
          <span>{isHe ? 'קבלות' : 'Receipts'}</span>
        </button>
        <button
          type="button"
          className={`mobile-nav-btn ${activeTab === 'agents' ? 'is-active' : ''}`}
          onClick={() => { setActiveTab('agents'); setSelectedItem(null); }}
        >
          <Icon name="bot" size={22} />
          <span>{isHe ? 'סוכני AI' : 'AI Agents'}</span>
        </button>
      </nav>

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
        onSelectList={setActiveListId}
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
