// Async Model Context Protocol (MCP) JSON-RPC 2.0 Handler for Cloudflare Workers + D1
// Strictly enforces per-user list_members isolation on every tool & resource!

import { CATALOG, searchCatalog } from '../server/catalog.mjs';
import { compareBasketPrices } from '../server/prices.mjs';
import { BUILTIN_RECIPES, matchBuiltinRecipe, parseMultilineText } from '../server/parser.mjs';
import { MCP_TOOLS, MCP_PROMPTS, MCP_PROTOCOL_VERSION } from '../server/mcp-handler.mjs';

export { MCP_TOOLS, MCP_PROMPTS, MCP_PROTOCOL_VERSION };

export function createD1McpHandler(repo, { onWebhook = () => {} } = {}) {
  function checkScope(tokenInfo, requiredScope, listId = null) {
    if (!tokenInfo) return { ok: true };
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

  async function resolveList(listIdOrName, tokenInfo, userId = null) {
    const uid = userId || tokenInfo?.user_id || 'usr_demo';
    const lst = await repo.findListByNameOrId(listIdOrName, uid);
    if (!lst) throw new Error(`לא נמצאה רשימה בשם או מזהה "${listIdOrName || ''}"`);
    const perm = checkScope(tokenInfo, 'read', lst.id);
    if (!perm.ok) throw new Error(perm.error);
    return lst;
  }

  async function executeTool(toolName, args = {}, ctx = {}) {
    const start = Date.now();
    const agentName = ctx.agentName || ctx.tokenInfo?.name || 'AI Agent';
    const transport = ctx.transport || 'mcp-http';
    const tokenId = ctx.tokenInfo?.id || null;
    const ownerUserId = ctx.userId || ctx.tokenInfo?.user_id || 'usr_demo';
    const actor = { name: agentName, type: 'agent', agentName };

    const toolDef = MCP_TOOLS.find((t) => t.name === toolName);
    if (!toolDef) throw new Error(`Unknown MCP tool: ${toolName}`);

    const perm = checkScope(ctx.tokenInfo, toolDef.scope);
    if (!perm.ok) {
      await repo.logAgentCall({
        token_id: tokenId,
        user_id: ownerUserId,
        agent_name: agentName,
        transport,
        tool_name: toolName,
        args,
        result_summary: perm.error,
        ok: false,
        duration_ms: Date.now() - start,
      });
      throw new Error(perm.error);
    }

    try {
      let result;
      let summary = '';

      switch (toolName) {
        case 'list_lists': {
          const lists = await repo.getLists(ownerUserId);
          result = { lists };
          summary = `${lists.length} lists returned`;
          break;
        }

        case 'get_list': {
          const lst = await resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
          const full = await repo.getListById(lst.id);
          const cats = await repo.getCategories();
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
          const created = await repo.createList({
            name: args.name,
            type: args.type || 'shopping',
            color: args.color || '#0E2A47',
            ownerUserId,
          });
          result = { list: created };
          summary = `Created list "${created.name}" (${created.type})`;
          onWebhook('list.created', { list: created, actor: agentName }, ownerUserId);
          break;
        }

        case 'add_items': {
          const lst = await resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
          const permW = checkScope(ctx.tokenInfo, 'write', lst.id);
          if (!permW.ok) throw new Error(permW.error);
          const rawItems = Array.isArray(args.items) ? args.items : [];
          const added = [];
          for (const entry of rawItems) {
            if (typeof entry === 'string') {
              const parsedList = parseMultilineText(entry);
              for (const p of parsedList) {
                added.push(await repo.addItem(lst.id, p, actor));
              }
            } else if (entry && entry.name) {
              added.push(await repo.addItem(lst.id, entry, actor));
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
          onWebhook('item.added', { list_id: lst.id, list_name: lst.name, items: result.items, actor: agentName }, ownerUserId);
          break;
        }

        case 'add_recipe_to_list': {
          const lst = await resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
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
            added.push(await repo.addItem(lst.id, input, actor));
          }
          result = {
            recipe: recipeTitle,
            list_id: lst.id,
            list_name: lst.name,
            added_count: added.length,
            items: added.map((a) => a.item),
          };
          summary = `Recipe "${recipeTitle}" -> ${added.length} items added to "${lst.name}"`;
          onWebhook('item.added', { list_id: lst.id, recipe: recipeTitle, items: result.items, actor: agentName }, ownerUserId);
          break;
        }

        case 'update_item': {
          let targetId = args.item_id;
          if (!targetId && args.item_name) {
            const lst = await resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
            const full = await repo.getListById(lst.id);
            const needle = args.item_name.trim().toLowerCase();
            const found = full.items.find((i) => i.name.toLowerCase() === needle) ||
              full.items.find((i) => i.name.toLowerCase().includes(needle));
            if (!found) throw new Error(`לא נמצא פריט בשם "${args.item_name}" ברשימה "${full.name}"`);
            targetId = found.id;
          }
          if (!targetId) throw new Error('נדרש item_id או item_name');
          const itemListId = await repo.getItemListId(targetId);
          if (!itemListId || !(await repo.isListMember(itemListId, ownerUserId))) {
            throw new Error('אין הרשאה לערוך פריט זה');
          }
          const permW = checkScope(ctx.tokenInfo, 'write', itemListId);
          if (!permW.ok) throw new Error(permW.error);
          const { item_id, item_name, list_id, ...patch } = args;
          const updated = await repo.updateItem(targetId, patch, actor);
          if (!updated) throw new Error(`פריט "${targetId}" לא נמצא`);
          result = { item: updated };
          summary = `Updated "${updated.name}"`;
          break;
        }

        case 'toggle_items': {
          const lst = await resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
          const permW = checkScope(ctx.tokenInfo, 'write', lst.id);
          if (!permW.ok) throw new Error(permW.error);
          const full = await repo.getListById(lst.id);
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
            updated.push(await repo.updateItem(item.id, { checked: Boolean(args.checked) }, actor));
          }
          result = { list_id: lst.id, checked: Boolean(args.checked), updated_count: updated.length, items: updated };
          summary = `${args.checked ? 'Checked' : 'Unchecked'} ${updated.length} item(s) in "${lst.name}"`;
          onWebhook('item.checked', { list_id: lst.id, checked: Boolean(args.checked), items: updated, actor: agentName }, ownerUserId);
          break;
        }

        case 'remove_items': {
          const lst = await resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
          const permW = checkScope(ctx.tokenInfo, 'write', lst.id);
          if (!permW.ok) throw new Error(permW.error);
          const full = await repo.getListById(lst.id);
          const allowedIds = new Set(full.items.map((i) => i.id));
          const ids = new Set((args.item_ids || []).filter((id) => allowedIds.has(id)));
          for (const name of args.item_names || []) {
            const needle = String(name).trim().toLowerCase();
            const m = full.items.find((i) => i.name.toLowerCase() === needle) ||
              full.items.find((i) => i.name.toLowerCase().includes(needle));
            if (m) ids.add(m.id);
          }
          const removed = [];
          for (const id of ids) {
            const del = await repo.deleteItem(id, actor);
            if (del) removed.push(del);
          }
          result = { removed_count: removed.length, removed: removed.map((r) => ({ id: r.id, name: r.name })) };
          summary = `Removed ${removed.length} item(s)`;
          break;
        }

        case 'clear_cart': {
          const lst = await resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
          const permW = checkScope(ctx.tokenInfo, 'write', lst.id);
          if (!permW.ok) throw new Error(permW.error);
          const cleared = await repo.clearCart(lst.id, actor);
          result = { list_id: lst.id, list_name: lst.name, ...cleared };
          summary = `Cleared ${cleared.removed_count} cart items from "${lst.name}"`;
          onWebhook('cart.cleared', { list_id: lst.id, removed_count: cleared.removed_count, actor: agentName }, ownerUserId);
          break;
        }

        case 'return_cart_to_list': {
          const lst = await resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
          const permW = checkScope(ctx.tokenInfo, 'write', lst.id);
          if (!permW.ok) throw new Error(permW.error);
          const res = await repo.returnCartToList(lst.id, actor);
          result = { list_id: lst.id, list_name: lst.name, ...res };
          summary = `Returned ${res.restored_count} items to "${lst.name}"`;
          break;
        }

        case 'compare_supermarket_prices': {
          const lst = await resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
          const full = await repo.getListById(lst.id);
          const comparison = compareBasketPrices(full.items);
          result = { list_id: full.id, list_name: full.name, ...comparison };
          summary = comparison.cheapest_chain
            ? `Cheapest: ${comparison.cheapest_chain.short} (₪${comparison.cheapest_chain.total}), save ₪${comparison.max_savings}`
            : 'Empty list';
          break;
        }

        case 'search_catalog_and_lists': {
          const catalogHits = searchCatalog(args.query, 8);
          const listHits = await repo.searchAllItems(args.query, ownerUserId);
          result = { query: args.query, catalog_matches: catalogHits, list_matches: listHits };
          summary = `${catalogHits.length} catalog + ${listHits.length} list matches`;
          break;
        }

        case 'list_categories': {
          const categories = await repo.getCategories();
          result = { categories };
          summary = `${categories.length} categories`;
          break;
        }

        case 'create_category': {
          const category = await repo.createCategory({ name_he: args.name_he, name_en: args.name_en, color: args.color });
          result = { category };
          summary = `Created category "${category.name_he}"`;
          break;
        }

        case 'get_activity_history': {
          const lst = await resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
          const activity = await repo.getActivity(lst.id, Number(args.limit) || 25);
          result = { activity };
          summary = `${activity.length} activity entries`;
          break;
        }

        case 'get_receipts': {
          const receipts = await repo.getReceipts(ownerUserId);
          result = { receipts };
          summary = `${receipts.length} receipts`;
          break;
        }

        case 'save_receipt': {
          let items = Array.isArray(args.items) ? args.items : [];
          let listId = null;
          if (items.length === 0 && args.list_id) {
            const lst = await resolveList(args.list_id, ctx.tokenInfo, ownerUserId);
            listId = lst.id;
            const full = await repo.getListById(lst.id);
            const checked = full.items.filter((i) => i.checked);
            items = (checked.length > 0 ? checked : full.items).map((i) => ({
              name: i.name,
              amount: i.amount,
              unit: i.unit,
              price: i.price,
            }));
          }
          const receipt = await repo.createReceipt({
            list_id: listId,
            user_id: ownerUserId,
            store_name: args.store_name,
            branch: args.branch || '',
            total: args.total,
            items,
            notes: args.notes || '',
          });
          result = { receipt };
          summary = `Saved receipt "${receipt.store_name}" (₪${receipt.total})`;
          onWebhook('receipt.saved', { receipt, actor: agentName }, ownerUserId);
          break;
        }

        default:
          throw new Error(`Unhandled tool: ${toolName}`);
      }

      await repo.logAgentCall({
        token_id: tokenId,
        user_id: ownerUserId,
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
      await repo.logAgentCall({
        token_id: tokenId,
        user_id: ownerUserId,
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
    const ownerUserId = ctx.userId || ctx.tokenInfo?.user_id || 'usr_demo';

    if (method === 'notifications/initialized' || method === 'notifications/cancelled') {
      return null;
    }

    try {
      switch (method) {
        case 'initialize':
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
                version: '2.0.0',
              },
              instructions:
                'AddIt Pro shared shopping & household tasks MCP server. Use list_lists and get_list to inspect the authenticated user’s lists, add_items or add_recipe_to_list to add categorized items in Hebrew or English, toggle_items to check items into the cart, and compare_supermarket_prices to compare baskets across Israeli supermarkets.',
            },
          };

        case 'ping':
          return { jsonrpc: '2.0', id, result: { ok: true, server: 'addit-pro-mcp', runtime: 'cloudflare-workers', timestamp: new Date().toISOString() } };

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
          const lists = await repo.getLists(ownerUserId);
          return {
            jsonrpc: '2.0',
            id,
            result: {
              resources: [
                { uri: 'addit://lists', name: 'My AddIt Lists', description: 'Summary of your shared shopping & task lists', mimeType: 'application/json' },
                { uri: 'addit://catalog', name: 'Israeli Supermarket Catalog', description: 'Built-in catalog of Israeli grocery products, aisles, and baseline NIS prices', mimeType: 'application/json' },
                { uri: 'addit://recipes', name: 'Built-in Israeli Recipes', description: 'Ready-to-add Israeli recipes with ingredients', mimeType: 'application/json' },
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
            payload = await repo.getLists(ownerUserId);
          } else if (uri === 'addit://catalog') {
            payload = CATALOG;
          } else if (uri === 'addit://recipes') {
            payload = BUILTIN_RECIPES;
          } else if (uri.startsWith('addit://list/')) {
            const lid = uri.slice('addit://list/'.length);
            if (!(await repo.isListMember(lid, ownerUserId))) {
              throw new Error(`Access denied to list resource: ${uri}`);
            }
            payload = await repo.getListById(lid);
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
