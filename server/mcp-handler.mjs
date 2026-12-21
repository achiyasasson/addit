// Model Context Protocol (MCP) JSON-RPC 2.0 Handler for AddIt Pro
// Shared across Streamable HTTP (/mcp), Local Stdio (mcp-stdio.mjs), and Built-in AI Agent

import { CATALOG, searchCatalog } from './catalog.mjs';
import { compareBasketPrices } from './prices.mjs';
import { BUILTIN_RECIPES, matchBuiltinRecipe, parseMultilineText } from './parser.mjs';

export const MCP_PROTOCOL_VERSION = '2025-03-26';

export const MCP_TOOLS = [
  {
    name: 'list_lists',
    scope: 'read',
    description: 'List all shared shopping and task lists with active item counts, cart counts, estimated totals (NIS), and members.',
    inputSchema: { type: 'object', properties: {}, additionalProperties: false },
  },
  {
    name: 'get_list',
    scope: 'read',
    description: 'Get full contents of a shopping or task list grouped by store aisle/category, including active items, in-cart/checked items, and totals. Accepts list_id or list_name (defaults to first shopping list).',
    inputSchema: {
      type: 'object',
      properties: {
        list_id: { type: 'string', description: 'List ID (e.g. lst_weekly) or list name (e.g. "קניות שבועיות")' },
        include_checked: { type: 'boolean', description: 'Include checked/in-cart items (default true)' },
      },
    },
  },
  {
    name: 'create_list',
    scope: 'write',
    description: 'Create a new shared shopping list or household task list.',
    inputSchema: {
      type: 'object',
      required: ['name'],
      properties: {
        name: { type: 'string', description: 'List name in Hebrew or English' },
        type: { type: 'string', enum: ['shopping', 'tasks'], description: 'List type (default: shopping)' },
        color: { type: 'string', description: 'Hex accent color (default: #0E2A47)' },
      },
    },
  },
  {
    name: 'add_items',
    scope: 'write',
    description: 'Add one or more items to a list. Automatically parses Hebrew/English quantities (e.g. "2 ק״ג עגבניות"), detects supermarket aisle category, looks up estimated price, and merges duplicates smartly.',
    inputSchema: {
      type: 'object',
      required: ['items'],
      properties: {
        list_id: { type: 'string', description: 'Target list ID or name (defaults to primary shopping list)' },
        items: {
          type: 'array',
          description: 'Array of item strings (e.g. "2 ק״ג עגבניות") or structured item objects',
          items: {
            oneOf: [
              { type: 'string' },
              {
                type: 'object',
                required: ['name'],
                properties: {
                  name: { type: 'string' },
                  amount: { type: 'number' },
                  unit: { type: 'string' },
                  category_id: { type: 'string' },
                  price: { type: 'number' },
                  notes: { type: 'string' },
                  tags: { type: 'array', items: { type: 'string' } },
                  starred: { type: 'boolean' },
                  assignee: { type: 'string' },
                  due_date: { type: 'string' },
                },
              },
            ],
          },
        },
      },
    },
  },
  {
    name: 'add_recipe_to_list',
    scope: 'write',
    description: 'Turn a recipe name (e.g. "שקשוקה", "לזניה", "ארוחת שישי") or free-text ingredient list into categorized grocery items on a shared list.',
    inputSchema: {
      type: 'object',
      required: ['recipe_name'],
      properties: {
        recipe_name: { type: 'string', description: 'Name of the dish/recipe' },
        list_id: { type: 'string', description: 'Target list ID or name (defaults to primary shopping list)' },
        servings_multiplier: { type: 'number', description: 'Optional multiplier for quantities (default 1)' },
        ingredients: {
          type: 'array',
          description: 'Optional explicit ingredient list (strings or objects). If omitted, matches built-in Israeli recipes.',
          items: {
            oneOf: [
              { type: 'string' },
              {
                type: 'object',
                required: ['name'],
                properties: {
                  name: { type: 'string' },
                  amount: { type: 'number' },
                  unit: { type: 'string' },
                  notes: { type: 'string' },
                },
              },
            ],
          },
        },
      },
    },
  },
  {
    name: 'update_item',
    scope: 'write',
    description: 'Update an existing item by item_id or item_name (change amount, unit, category, price, notes, tags, starred, assignee, due_date, or checked status).',
    inputSchema: {
      type: 'object',
      properties: {
        item_id: { type: 'string', description: 'Exact item ID' },
        item_name: { type: 'string', description: 'Fuzzy item name if item_id is not known' },
        list_id: { type: 'string', description: 'Optional list ID or name when searching by item_name' },
        name: { type: 'string' },
        amount: { type: 'number' },
        unit: { type: 'string' },
        category_id: { type: 'string' },
        price: { type: 'number' },
        checked: { type: 'boolean' },
        starred: { type: 'boolean' },
        notes: { type: 'string' },
        tags: { type: 'array', items: { type: 'string' } },
        assignee: { type: 'string' },
        due_date: { type: 'string' },
      },
    },
  },
  {
    name: 'toggle_items',
    scope: 'write',
    description: 'Check off (move to cart / complete) or uncheck one or multiple items by name or ID.',
    inputSchema: {
      type: 'object',
      required: ['checked'],
      properties: {
        list_id: { type: 'string', description: 'List ID or name (defaults to primary shopping list)' },
        item_names: { type: 'array', items: { type: 'string' }, description: 'Names of items to check/uncheck' },
        item_ids: { type: 'array', items: { type: 'string' }, description: 'IDs of items to check/uncheck' },
        checked: { type: 'boolean', description: 'true = move to cart / mark done, false = return to active list' },
      },
    },
  },
  {
    name: 'remove_items',
    scope: 'write',
    description: 'Permanently delete one or more items from a list by item_id or item_name.',
    inputSchema: {
      type: 'object',
      properties: {
        list_id: { type: 'string', description: 'List ID or name' },
        item_ids: { type: 'array', items: { type: 'string' } },
        item_names: { type: 'array', items: { type: 'string' } },
      },
    },
  },
  {
    name: 'clear_cart',
    scope: 'write',
    description: 'Remove all checked (in-cart) items from a list after finishing shopping.',
    inputSchema: {
      type: 'object',
      properties: {
        list_id: { type: 'string', description: 'List ID or name (defaults to primary shopping list)' },
      },
    },
  },
  {
    name: 'return_cart_to_list',
    scope: 'write',
    description: 'Uncheck all in-cart items and move them back into the active shopping list.',
    inputSchema: {
      type: 'object',
      properties: {
        list_id: { type: 'string', description: 'List ID or name' },
      },
    },
  },
  {
    name: 'compare_supermarket_prices',
    scope: 'read',
    description: 'Compare the active shopping list across 6 Israeli supermarket chains (Rami Levy, Osher Ad, Yohananof, Victory, Carrefour, Shufersal Deal) and return total basket cost, cheapest chain, deals, and maximum savings.',
    inputSchema: {
      type: 'object',
      properties: {
        list_id: { type: 'string', description: 'List ID or name (defaults to primary shopping list)' },
      },
    },
  },
  {
    name: 'search_catalog_and_lists',
    scope: 'read',
    description: 'Search the built-in Israeli product catalog (by Hebrew/English name or barcode) and search across all user lists.',
    inputSchema: {
      type: 'object',
      required: ['query'],
      properties: {
        query: { type: 'string', description: 'Product name, tag, note, or barcode' },
      },
    },
  },
  {
    name: 'list_categories',
    scope: 'read',
    description: 'List all supermarket aisle categories with IDs, Hebrew/English names, colors, and store aisle order.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'create_category',
    scope: 'write',
    description: 'Create a custom supermarket aisle category.',
    inputSchema: {
      type: 'object',
      required: ['name_he'],
      properties: {
        name_he: { type: 'string' },
        name_en: { type: 'string' },
        color: { type: 'string' },
      },
    },
  },
  {
    name: 'get_activity_history',
    scope: 'read',
    description: 'Get recent list activity history showing who (family member or AI agent) added, checked, or deleted items.',
    inputSchema: {
      type: 'object',
      properties: {
        list_id: { type: 'string' },
        limit: { type: 'number' },
      },
    },
  },
  {
    name: 'get_receipts',
    scope: 'read',
    description: 'List saved shopping receipts with store name, date, total spent (NIS), and purchased items.',
    inputSchema: { type: 'object', properties: {} },
  },
  {
    name: 'save_receipt',
    scope: 'write',
    description: 'Save a shopping receipt (either from the current in-cart items of a list or with explicit items and total).',
    inputSchema: {
      type: 'object',
      required: ['store_name'],
      properties: {
        store_name: { type: 'string', description: 'Supermarket name (e.g. "רמי לוי")' },
        branch: { type: 'string' },
        list_id: { type: 'string', description: 'Optional list to pull in-cart items from' },
        total: { type: 'number' },
        notes: { type: 'string' },
        items: {
          type: 'array',
          items: {
            type: 'object',
            properties: {
              name: { type: 'string' },
              amount: { type: 'number' },
              unit: { type: 'string' },
              price: { type: 'number' },
            },
          },
        },
      },
    },
  },
];

export const MCP_PROMPTS = [
  {
    name: 'recipe_to_shopping_list',
    description: 'Convert any recipe or dish idea into a categorized Israeli supermarket shopping list in AddIt.',
    arguments: [
      { name: 'dish', description: 'Name of the dish or recipe (e.g. "שקשוקה", "Lasagna")', required: true },
      { name: 'servings', description: 'Number of servings (default 4)', required: false },
    ],
  },
  {
    name: 'weekly_budget_optimizer',
    description: 'Inspect the active shopping list, compare Israeli supermarket chains, and suggest practical ways to save money.',
    arguments: [
      { name: 'list_name', description: 'Target list name (optional)', required: false },
    ],
  },
  {
    name: 'shabbat_meal_planner',
    description: 'Plan a full Shabbat dinner menu and add all missing ingredients to the shared AddIt list.',
    arguments: [
      { name: 'guests', description: 'Number of guests', required: false },
    ],
  },
];

export function createMcpHandler(repo, { onMutate = () => {}, onWebhook = () => {} } = {}) {
  function checkScope(tokenInfo, requiredScope, listId = null) {
    if (!tokenInfo) return { ok: true }; // Open local mode or built-in agent
    const scopes = tokenInfo.scopes || ['read', 'write'];
    if (requiredScope === 'write' && !scopes.includes('write') && !scopes.includes('admin')) {
      return { ok: false, error: 'Token lacks "write" permission for this action.' };
    }
    if (listId && Array.isArray(tokenInfo.list_ids) && tokenInfo.list_ids.length > 0) {
      if (!tokenInfo.list_ids.includes(listId)) {
        return { ok: false, error: `Token is not authorized to access list "${listId}".` };
      }
    }
    return { ok: true };
  }

  function resolveList(listIdOrName, tokenInfo, userId = null) {
    const lst = repo.findListByNameOrId(listIdOrName, userId || tokenInfo?.user_id || null);
    if (!lst) throw new Error(`לא נמצאה רשימה בשם או מזהה "${listIdOrName}"`);
    const perm = checkScope(tokenInfo, 'read', lst.id);
    if (!perm.ok) throw new Error(perm.error);
    return lst;
  }

  async function executeTool(toolName, args = {}, ctx = {}) {
    const start = Date.now();
    const agentName = ctx.agentName || ctx.tokenInfo?.name || 'AI Agent';
    const transport = ctx.transport || 'mcp-http';
    const tokenId = ctx.tokenInfo?.id || null;
    const ownerUserId = ctx.userId || ctx.tokenInfo?.user_id || null;
    const actor = { name: agentName, type: 'agent', agentName };

    const toolDef = MCP_TOOLS.find((t) => t.name === toolName);
    if (!toolDef) {
      throw new Error(`Unknown MCP tool: ${toolName}`);
    }

    const perm = checkScope(ctx.tokenInfo, toolDef.scope);
    if (!perm.ok) {
      repo.logAgentCall({ token_id: tokenId, agent_name: agentName, transport, tool_name: toolName, args, result_summary: perm.error, ok: false, duration_ms: Date.now() - start });
      throw new Error(perm.error);
    }

    try {
      let result;
      let summary = '';

      switch (toolName) {
        case 'list_lists': {
          const lists = repo.getLists(ownerUserId);
          result = { lists };
          summary = `${lists.length} lists returned`;
          break;
        }

        case 'get_list': {
          const lst = resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
          const full = repo.getListById(lst.id);
          const cats = repo.getCategories();
          const catMap = Object.fromEntries(cats.map((c) => [c.id, c]));
          const items = args.include_checked === false ? full.items.filter((i) => !i.checked) : full.items;
          const grouped = {};
          for (const it of items) {
            const key = it.checked ? '_cart' : (catMap[it.category_id]?.name_he || 'כללי ואחר');
            if (!grouped[key]) grouped[key] = [];
            grouped[key].push(it);
          }
          result = {
            id: full.id,
            name: full.name,
            type: full.type,
            active_count: full.active_count,
            checked_count: full.checked_count,
            active_total_nis: full.active_total,
            checked_total_nis: full.checked_total,
            members: full.members.map((m) => ({ name: m.name, role: m.role })),
            grouped_by_aisle: grouped,
            items,
          };
          summary = `"${full.name}" (${full.active_count} active, ${full.checked_count} in cart)`;
          break;
        }

        case 'create_list': {
          const created = repo.createList({ name: args.name, type: args.type || 'shopping', color: args.color || '#0E2A47', ownerUserId: ownerUserId || 'usr_owner' });
          result = { list: created };
          summary = `Created list "${created.name}" (${created.type})`;
          onMutate({ type: 'list.created', listId: created.id, actor: agentName, message: `${agentName} יצר רשימה: ${created.name}` });
          onWebhook('list.created', { list: created, actor: agentName });
          break;
        }

        case 'add_items': {
          const lst = resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
          const permW = checkScope(ctx.tokenInfo, 'write', lst.id);
          if (!permW.ok) throw new Error(permW.error);
          const rawItems = Array.isArray(args.items) ? args.items : [];
          const added = [];
          for (const entry of rawItems) {
            if (typeof entry === 'string') {
              const parsedList = parseMultilineText(entry);
              for (const p of parsedList) {
                added.push(repo.addItem(lst.id, p, actor));
              }
            } else if (entry && entry.name) {
              added.push(repo.addItem(lst.id, entry, actor));
            }
          }
          const names = added.map((a) => a.item.name);
          result = {
            list_id: lst.id,
            list_name: lst.name,
            added_count: added.length,
            items: added.map((a) => ({ ...a.item, merged: a.merged, restored: a.restored })),
          };
          summary = `Added ${added.length} item(s) to "${lst.name}": ${names.slice(0, 4).join(', ')}`;
          onMutate({
            type: 'items.added',
            listId: lst.id,
            actor: agentName,
            actorType: 'agent',
            message: `${agentName} הוסיף ${added.length} פריטים ל-${lst.name}`,
          });
          onWebhook('item.added', { list_id: lst.id, list_name: lst.name, items: result.items, actor: agentName });
          break;
        }

        case 'add_recipe_to_list': {
          const lst = resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
          const permW = checkScope(ctx.tokenInfo, 'write', lst.id);
          if (!permW.ok) throw new Error(permW.error);
          const mult = Number(args.servings_multiplier) > 0 ? Number(args.servings_multiplier) : 1;
          let ingredients = Array.isArray(args.ingredients) && args.ingredients.length > 0 ? args.ingredients : null;
          let recipeTitle = args.recipe_name;
          if (!ingredients) {
            const matched = matchBuiltinRecipe(args.recipe_name);
            if (!matched) {
              throw new Error(`לא נמצאו מצרכים מובנים למתכון "${args.recipe_name}". ניתן לשלוח מערך ingredients ישירות.`);
            }
            ingredients = matched.items;
            recipeTitle = matched.title_he;
          }
          const added = [];
          for (const ing of ingredients) {
            const input = typeof ing === 'string'
              ? ing
              : {
                  ...ing,
                  amount: Number(((Number(ing.amount) || 1) * mult).toFixed(2)),
                  tags: ['מתכון', args.recipe_name].slice(0, 2),
                };
            added.push(repo.addItem(lst.id, input, actor));
          }
          result = {
            recipe: recipeTitle,
            list_id: lst.id,
            list_name: lst.name,
            added_count: added.length,
            items: added.map((a) => a.item),
          };
          summary = `Recipe "${recipeTitle}" -> ${added.length} items added to "${lst.name}"`;
          onMutate({
            type: 'items.added',
            listId: lst.id,
            actor: agentName,
            actorType: 'agent',
            message: `${agentName} הוסיף מצרכים ל-${recipeTitle} (${added.length} פריטים)`,
          });
          onWebhook('item.added', { list_id: lst.id, recipe: recipeTitle, items: result.items, actor: agentName });
          break;
        }

        case 'update_item': {
          let targetId = args.item_id;
          if (!targetId && args.item_name) {
            const lst = resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
            const full = repo.getListById(lst.id);
            const needle = args.item_name.trim().toLowerCase();
            const found = full.items.find((i) => i.name.toLowerCase() === needle) ||
              full.items.find((i) => i.name.toLowerCase().includes(needle));
            if (!found) throw new Error(`לא נמצא פריט בשם "${args.item_name}" ברשימה "${full.name}"`);
            targetId = found.id;
          }
          if (!targetId) throw new Error('נדרש item_id או item_name');
          if (ownerUserId) {
            const checkRow = repo.db.prepare('SELECT list_id FROM items WHERE id = ?').get(targetId);
            if (!checkRow || !repo.isListMember(checkRow.list_id, ownerUserId)) {
              throw new Error('אין הרשאה לערוך פריט זה');
            }
          }
          const { item_id, item_name, list_id, ...patch } = args;
          const updated = repo.updateItem(targetId, patch, actor);
          if (!updated) throw new Error(`פריט "${targetId}" לא נמצא`);
          result = { item: updated };
          summary = `Updated "${updated.name}"`;
          onMutate({ type: 'item.updated', listId: updated.list_id, actor: agentName, actorType: 'agent', message: `${agentName} עדכן: ${updated.name}` });
          break;
        }

        case 'toggle_items': {
          const lst = resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
          const permW = checkScope(ctx.tokenInfo, 'write', lst.id);
          if (!permW.ok) throw new Error(permW.error);
          const full = repo.getListById(lst.id);
          const targets = new Map();
          for (const id of args.item_ids || []) {
            const m = full.items.find((i) => i.id === id);
            if (m) targets.set(m.id, m);
          }
          for (const name of args.item_names || []) {
            const needle = String(name).trim().toLowerCase();
            const m = full.items.find((i) => i.name.toLowerCase() === needle) ||
              full.items.find((i) => i.name.toLowerCase().includes(needle));
            if (m) targets.set(m.id, m);
          }
          const updated = [];
          for (const item of targets.values()) {
            updated.push(repo.updateItem(item.id, { checked: Boolean(args.checked) }, actor));
          }
          result = { list_id: lst.id, checked: Boolean(args.checked), updated_count: updated.length, items: updated };
          summary = `${args.checked ? 'Checked' : 'Unchecked'} ${updated.length} item(s) in "${lst.name}"`;
          onMutate({
            type: 'items.toggled',
            listId: lst.id,
            actor: agentName,
            actorType: 'agent',
            message: `${agentName} ${args.checked ? 'סימן בעגלה' : 'החזיר לרשימה'} ${updated.length} פריטים`,
          });
          onWebhook('item.checked', { list_id: lst.id, checked: Boolean(args.checked), items: updated, actor: agentName });
          break;
        }

        case 'remove_items': {
          const lst = resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
          const permW = checkScope(ctx.tokenInfo, 'write', lst.id);
          if (!permW.ok) throw new Error(permW.error);
          const full = repo.getListById(lst.id);
          const ids = new Set(args.item_ids || []);
          for (const name of args.item_names || []) {
            const needle = String(name).trim().toLowerCase();
            const m = full.items.find((i) => i.name.toLowerCase() === needle) ||
              full.items.find((i) => i.name.toLowerCase().includes(needle));
            if (m) ids.add(m.id);
          }
          const removed = [];
          for (const id of ids) {
            const del = repo.deleteItem(id, actor);
            if (del) removed.push(del);
          }
          result = { removed_count: removed.length, removed: removed.map((r) => ({ id: r.id, name: r.name })) };
          summary = `Removed ${removed.length} item(s)`;
          onMutate({ type: 'items.removed', listId: lst.id, actor: agentName, actorType: 'agent', message: `${agentName} מחק ${removed.length} פריטים` });
          break;
        }

        case 'clear_cart': {
          const lst = resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
          const permW = checkScope(ctx.tokenInfo, 'write', lst.id);
          if (!permW.ok) throw new Error(permW.error);
          const cleared = repo.clearCart(lst.id, actor);
          result = { list_id: lst.id, list_name: lst.name, ...cleared };
          summary = `Cleared ${cleared.removed_count} cart items from "${lst.name}"`;
          onMutate({ type: 'cart.cleared', listId: lst.id, actor: agentName, actorType: 'agent', message: `${agentName} רוקן את העגלה (${cleared.removed_count} פריטים)` });
          onWebhook('cart.cleared', { list_id: lst.id, removed_count: cleared.removed_count, actor: agentName });
          break;
        }

        case 'return_cart_to_list': {
          const lst = resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
          const permW = checkScope(ctx.tokenInfo, 'write', lst.id);
          if (!permW.ok) throw new Error(permW.error);
          const res = repo.returnCartToList(lst.id, actor);
          result = { list_id: lst.id, list_name: lst.name, ...res };
          summary = `Returned ${res.restored_count} items to "${lst.name}"`;
          onMutate({ type: 'cart.returned', listId: lst.id, actor: agentName, actorType: 'agent', message: `${agentName} החזיר ${res.restored_count} פריטים לרשימה` });
          break;
        }

        case 'compare_supermarket_prices': {
          const lst = resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
          const full = repo.getListById(lst.id);
          const comparison = compareBasketPrices(full.items);
          result = { list_id: full.id, list_name: full.name, ...comparison };
          summary = comparison.cheapest_chain
            ? `Cheapest: ${comparison.cheapest_chain.short} (₪${comparison.cheapest_chain.total}), save ₪${comparison.max_savings}`
            : 'Empty list';
          break;
        }

        case 'search_catalog_and_lists': {
          const catalogHits = searchCatalog(args.query, 8);
          const listHits = repo.searchAllItems(args.query, ownerUserId);
          result = { query: args.query, catalog_matches: catalogHits, list_matches: listHits };
          summary = `${catalogHits.length} catalog + ${listHits.length} list matches`;
          break;
        }

        case 'list_categories': {
          const categories = repo.getCategories();
          result = { categories };
          summary = `${categories.length} categories`;
          break;
        }

        case 'create_category': {
          const category = repo.createCategory({ name_he: args.name_he, name_en: args.name_en, color: args.color });
          result = { category };
          summary = `Created category "${category.name_he}"`;
          onMutate({ type: 'category.created', actor: agentName, message: `${agentName} הוסיף מחלקה: ${category.name_he}` });
          break;
        }

        case 'get_activity_history': {
          const lst = resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
          const activity = repo.getActivity(lst.id, Number(args.limit) || 25);
          result = { activity };
          summary = `${activity.length} activity entries`;
          break;
        }

        case 'get_receipts': {
          const receipts = repo.getReceipts(ownerUserId);
          result = { receipts };
          summary = `${receipts.length} receipts`;
          break;
        }

        case 'save_receipt': {
          let items = Array.isArray(args.items) ? args.items : [];
          let listId = null;
          if (items.length === 0 && args.list_id) {
            const lst = resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
            listId = lst.id;
            const full = repo.getListById(lst.id);
            const checked = full.items.filter((i) => i.checked);
            items = (checked.length > 0 ? checked : full.items).map((i) => ({
              name: i.name,
              amount: i.amount,
              unit: i.unit,
              price: i.price,
            }));
          }
          const receipt = repo.createReceipt({
            list_id: listId,
            user_id: ownerUserId || 'usr_owner',
            store_name: args.store_name,
            branch: args.branch || '',
            total: args.total,
            items,
            notes: args.notes || '',
          });
          result = { receipt };
          summary = `Saved receipt "${receipt.store_name}" (₪${receipt.total})`;
          onMutate({ type: 'receipt.saved', actor: agentName, actorType: 'agent', message: `${agentName} שמר קבלה מ-${receipt.store_name}` });
          onWebhook('receipt.saved', { receipt, actor: agentName });
          break;
        }

        default:
          throw new Error(`Unhandled tool: ${toolName}`);
      }

      repo.logAgentCall({
        token_id: tokenId,
        agent_name: agentName,
        transport,
        tool_name: toolName,
        args,
        result_summary: summary,
        ok: true,
        duration_ms: Date.now() - start,
      });

      return result;
    } catch (err) {
      repo.logAgentCall({
        token_id: tokenId,
        agent_name: agentName,
        transport,
        tool_name: toolName,
        args,
        result_summary: err.message,
        ok: false,
        duration_ms: Date.now() - start,
      });
      throw err;
    }
  }

  async function handleJsonRpc(msg, ctx = {}) {
    if (!msg || typeof msg !== 'object' || msg.jsonrpc !== '2.0') {
      return { jsonrpc: '2.0', id: msg?.id ?? null, error: { code: -32600, message: 'Invalid JSON-RPC 2.0 request' } };
    }

    const { id, method, params = {} } = msg;

    // Notifications have no id
    if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
      return null;
    }

    try {
      switch (method) {
        case 'initialize': {
          return {
            jsonrpc: '2.0',
            id,
            result: {
              protocolVersion: params?.protocolVersion || MCP_PROTOCOL_VERSION,
              capabilities: {
                tools: { listChanged: false },
                resources: { subscribe: false, listChanged: false },
                prompts: { listChanged: false },
              },
              serverInfo: {
                name: 'addit-pro-mcp',
                version: '1.0.0',
              },
              instructions:
                'AddIt Pro shared shopping & household tasks MCP server. Use list_lists and get_list to inspect lists, add_items or add_recipe_to_list to add categorized items in Hebrew or English, toggle_items to check items into the cart, and compare_supermarket_prices to compare baskets across Israeli supermarkets.',
            },
          };
        }

        case 'ping':
          return { jsonrpc: '2.0', id, result: { ok: true, server: 'addit-pro-mcp', timestamp: new Date().toISOString() } };

        case 'tools/list':
          return {
            jsonrpc: '2.0',
            id,
            result: {
              tools: MCP_TOOLS.map(({ name, description, inputSchema }) => ({ name, description, inputSchema })),
            },
          };

        case 'tools/call': {
          const toolName = params?.name;
          const toolArgs = params?.arguments || {};
          try {
            const output = await executeTool(toolName, toolArgs, ctx);
            return {
              jsonrpc: '2.0',
              id,
              result: {
                content: [{ type: 'text', text: JSON.stringify(output, null, 2) }],
                structuredContent: output,
                isError: false,
              },
            };
          } catch (err) {
            return {
              jsonrpc: '2.0',
              id,
              result: {
                content: [{ type: 'text', text: `Error: ${err.message}` }],
                isError: true,
              },
            };
          }
        }

        case 'resources/list': {
          const lists = repo.getLists();
          return {
            jsonrpc: '2.0',
            id,
            result: {
              resources: [
                {
                  uri: 'addit://lists',
                  name: 'All AddIt Lists',
                  description: 'Summary of all shared shopping & task lists',
                  mimeType: 'application/json',
                },
                {
                  uri: 'addit://catalog',
                  name: 'Israeli Supermarket Catalog',
                  description: 'Built-in catalog of Israeli grocery products, aisles, and baseline NIS prices',
                  mimeType: 'application/json',
                },
                {
                  uri: 'addit://recipes',
                  name: 'Built-in Israeli Recipes',
                  description: 'Ready-to-add Israeli recipes with ingredients',
                  mimeType: 'application/json',
                },
                ...lists.map((l) => ({
                  uri: `addit://list/${l.id}`,
                  name: l.name,
                  description: `${l.type === 'tasks' ? 'Task' : 'Shopping'} list (${l.active_count} active, ${l.checked_count} checked)`,
                  mimeType: 'application/json',
                })),
              ],
            },
          };
        }

        case 'resources/read': {
          const uri = String(params?.uri || '');
          let payload;
          if (uri === 'addit://lists') {
            payload = repo.getLists();
          } else if (uri === 'addit://catalog') {
            payload = CATALOG;
          } else if (uri === 'addit://recipes') {
            payload = BUILTIN_RECIPES;
          } else if (uri.startsWith('addit://list/')) {
            const lid = uri.slice('addit://list/'.length);
            payload = repo.getListById(lid);
            if (!payload) throw new Error(`List resource not found: ${uri}`);
          } else {
            throw new Error(`Unknown resource URI: ${uri}`);
          }
          return {
            jsonrpc: '2.0',
            id,
            result: {
              contents: [{ uri, mimeType: 'application/json', text: JSON.stringify(payload, null, 2) }],
            },
          };
        }

        case 'prompts/list':
          return { jsonrpc: '2.0', id, result: { prompts: MCP_PROMPTS } };

        case 'prompts/get': {
          const name = params?.name;
          const pArgs = params?.arguments || {};
          if (name === 'recipe_to_shopping_list') {
            const dish = pArgs.dish || 'שקשוקה';
            const servings = pArgs.servings || '4';
            return {
              jsonrpc: '2.0',
              id,
              result: {
                description: `Convert ${dish} into a categorized AddIt grocery list`,
                messages: [
                  {
                    role: 'user',
                    content: {
                      type: 'text',
                      text: `תכנן מצרכים ל-${dish} עבור ${servings} סועדים, בדוק מה כבר קיים ברשימת הקניות הראשית בעזרת get_list, והוסף את כל המצרכים החסרים בצורה מסודרת לפי מחלקות באמצעות add_items או add_recipe_to_list.`,
                    },
                  },
                ],
              },
            };
          }
          if (name === 'weekly_budget_optimizer') {
            return {
              jsonrpc: '2.0',
              id,
              result: {
                description: 'Compare Israeli supermarket chains and optimize weekly grocery spend',
                messages: [
                  {
                    role: 'user',
                    content: {
                      type: 'text',
                      text: `קרא את רשימת הקניות (${pArgs.list_name || 'הראשית'}) עם get_list, הפעל compare_supermarket_prices, והצג לי באיזו רשת הכי משתלם לקנות היום, כמה חוסכים, ואיזה מבצעים פעילים על המוצרים שלי.`,
                    },
                  },
                ],
              },
            };
          }
          if (name === 'shabbat_meal_planner') {
            const guests = pArgs.guests || '6';
            return {
              jsonrpc: '2.0',
              id,
              result: {
                description: 'Plan Shabbat dinner and populate AddIt list',
                messages: [
                  {
                    role: 'user',
                    content: {
                      type: 'text',
                      text: `תכנן תפריט ארוחת שישי חגיגית ל-${guests} אורחים והוסף את כל המצרכים לרשימת "ארוחת שישי" ב-AddIt באמצעות add_items.`,
                    },
                  },
                ],
              },
            };
          }
          return { jsonrpc: '2.0', id, error: { code: -32602, message: `Unknown prompt: ${name}` } };
        }

        default:
          return { jsonrpc: '2.0', id, error: { code: -32601, message: `Method not found: ${method}` } };
      }
    } catch (err) {
      return { jsonrpc: '2.0', id, error: { code: -32000, message: err.message } };
    }
  }

  return { handleJsonRpc, executeTool };
}
