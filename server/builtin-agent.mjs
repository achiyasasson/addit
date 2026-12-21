// Built-in AddIt AI Agent (Works out-of-the-box in Hebrew & English + Optional BYOK Gemini / OpenAI / Anthropic / OpenRouter)
// Executes actions directly through the exact same MCP tool engine so every call is live-synced & audited!

import { MCP_TOOLS } from './mcp-handler.mjs';
import { matchBuiltinRecipe, parseMultilineText } from './parser.mjs';

async function runExternalLLM({ provider, apiKey, model, baseUrl, message, activeListId, executeTool, repo }) {
  const lists = repo.getLists();
  const activeList = lists.find((l) => l.id === activeListId) || lists[0];
  const systemPrompt = `אתה עוזר ה-AI הרשמי של אפליקציית AddIt (רשימות קניות ומשימות משותפות).
ענה תמיד בעברית טבעית, קצרה וברורה (אלא אם המשתמש פנה באנגלית).
הרשימה הפעילה כרגע במסך: "${activeList?.name || ''}" (מזהה: ${activeList?.id || ''}, סוג: ${activeList?.type || 'shopping'}).
כל הרשימות הקיימות: ${lists.map((l) => `${l.name} [${l.id}]`).join(', ')}.
השתמש בכלים (tools) כדי לבצע פעולות אמיתיות ברשימות (הוספה, סימון, מחיקה, השוואת מחירים, מתכונים, יצירת רשימה). תמיד ציין בקצרה מה ביצעת.`;

  const toolTrace = [];

  if (provider === 'gemini') {
    const chosenModel = model || 'gemini-2.5-flash';
    const geminiDecls = MCP_TOOLS.map((t) => ({
      name: t.name,
      description: t.description,
      parameters: simplifySchemaForGemini(t.inputSchema),
    }));

    const contents = [{ role: 'user', parts: [{ text: message }] }];

    for (let step = 0; step < 5; step++) {
      const resp = await fetch(
        `https://generativelanguage.googleapis.com/v1beta/models/${encodeURIComponent(chosenModel)}:generateContent?key=${encodeURIComponent(apiKey)}`,
        {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({
            systemInstruction: { parts: [{ text: systemPrompt }] },
            contents,
            tools: [{ functionDeclarations: geminiDecls }],
          }),
        }
      );
      if (!resp.ok) {
        const errText = await resp.text();
        throw new Error(`Gemini API (${resp.status}): ${errText.slice(0, 220)}`);
      }
      const data = await resp.json();
      const parts = data.candidates?.[0]?.content?.parts || [];
      const fnCalls = parts.filter((p) => p.functionCall);

      if (fnCalls.length === 0) {
        const replyText = parts.map((p) => p.text || '').join('\n').trim() || 'בוצע!';
        return { reply: replyText, tool_calls: toolTrace, engine: `Gemini (${chosenModel})` };
      }

      contents.push({ role: 'model', parts });
      const responseParts = [];
      for (const fc of fnCalls) {
        const name = fc.functionCall.name;
        const args = fc.functionCall.args || {};
        if (!args.list_id && activeList?.id && ['get_list', 'add_items', 'add_recipe_to_list', 'toggle_items', 'remove_items', 'clear_cart', 'return_cart_to_list', 'compare_supermarket_prices'].includes(name)) {
          args.list_id = activeList.id;
        }
        try {
          const out = await executeTool(name, args, { agentName: `Gemini (${chosenModel})`, transport: 'builtin' });
          toolTrace.push({ tool: name, args, ok: true, summary: summarizeOutput(name, out) });
          responseParts.push({ functionResponse: { name, response: out } });
        } catch (err) {
          toolTrace.push({ tool: name, args, ok: false, summary: err.message });
          responseParts.push({ functionResponse: { name, response: { error: err.message } } });
        }
      }
      contents.push({ role: 'user', parts: responseParts });
    }
    return { reply: 'הפעולות בוצעו בהצלחה.', tool_calls: toolTrace, engine: `Gemini (${chosenModel})` };
  }

  // OpenAI / OpenRouter / Ollama compatible endpoint
  if (provider === 'openai' || provider === 'openrouter' || provider === 'custom') {
    const endpoint =
      provider === 'openrouter'
        ? 'https://openrouter.ai/api/v1/chat/completions'
        : provider === 'custom' && baseUrl
          ? `${baseUrl.replace(/\/$/, '')}/chat/completions`
          : 'https://api.openai.com/v1/chat/completions';
    const chosenModel = model || (provider === 'openrouter' ? 'google/gemini-2.5-flash' : 'gpt-4o-mini');

    const oaTools = MCP_TOOLS.map((t) => ({
      type: 'function',
      function: { name: t.name, description: t.description, parameters: t.inputSchema },
    }));

    const messages = [
      { role: 'system', content: systemPrompt },
      { role: 'user', content: message },
    ];

    for (let step = 0; step < 5; step++) {
      const resp = await fetch(endpoint, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: `Bearer ${apiKey}`,
        },
        body: JSON.stringify({ model: chosenModel, messages, tools: oaTools }),
      });
      if (!resp.ok) {
        const errText = await resp.text();
        throw new Error(`LLM API (${resp.status}): ${errText.slice(0, 220)}`);
      }
      const data = await resp.json();
      const msg = data.choices?.[0]?.message;
      if (!msg?.tool_calls?.length) {
        return { reply: msg?.content || 'בוצע!', tool_calls: toolTrace, engine: `${provider} (${chosenModel})` };
      }

      messages.push(msg);
      for (const tc of msg.tool_calls) {
        const name = tc.function.name;
        let args = {};
        try { args = JSON.parse(tc.function.arguments || '{}'); } catch {}
        if (!args.list_id && activeList?.id && ['get_list', 'add_items', 'add_recipe_to_list', 'toggle_items', 'remove_items', 'clear_cart', 'return_cart_to_list', 'compare_supermarket_prices'].includes(name)) {
          args.list_id = activeList.id;
        }
        try {
          const out = await executeTool(name, args, { agentName: `${provider} (${chosenModel})`, transport: 'builtin' });
          toolTrace.push({ tool: name, args, ok: true, summary: summarizeOutput(name, out) });
          messages.push({ role: 'tool', tool_call_id: tc.id, content: JSON.stringify(out) });
        } catch (err) {
          toolTrace.push({ tool: name, args, ok: false, summary: err.message });
          messages.push({ role: 'tool', tool_call_id: tc.id, content: JSON.stringify({ error: err.message }) });
        }
      }
    }
    return { reply: 'בוצע!', tool_calls: toolTrace, engine: `${provider} (${chosenModel})` };
  }

  throw new Error(`ספק לא נתמך: ${provider}`);
}

function simplifySchemaForGemini(schema) {
  if (!schema || typeof schema !== 'object') return { type: 'OBJECT', properties: {} };
  const props = {};
  for (const [k, v] of Object.entries(schema.properties || {})) {
    if (v.type === 'array') {
      props[k] = { type: 'ARRAY', description: v.description || '', items: { type: 'STRING' } };
    } else if (v.type === 'number') {
      props[k] = { type: 'NUMBER', description: v.description || '' };
    } else if (v.type === 'boolean') {
      props[k] = { type: 'BOOLEAN', description: v.description || '' };
    } else {
      props[k] = { type: 'STRING', description: v.description || '' };
    }
  }
  return {
    type: 'OBJECT',
    properties: props,
    ...(Array.isArray(schema.required) && schema.required.length ? { required: schema.required } : {}),
  };
}

function summarizeOutput(tool, out) {
  if (!out) return 'בוצע';
  if (tool === 'add_items' || tool === 'add_recipe_to_list') return `נוספו ${out.added_count} פריטים`;
  if (tool === 'toggle_items') return `${out.checked ? 'סומנו' : 'הוחזרו'} ${out.updated_count} פריטים`;
  if (tool === 'compare_supermarket_prices' && out.cheapest_chain) return `${out.cheapest_chain.short}: ₪${out.cheapest_chain.total}`;
  if (tool === 'clear_cart') return `רוקנו ${out.removed_count} פריטים`;
  if (tool === 'create_list') return `נוצרה רשימה "${out.list?.name}"`;
  return 'הושלם בהצלחה';
}

// Smart Local Built-in Hebrew/English Agent (Zero API Key Required!)
export async function handleBuiltinAgentChat({ message, activeListId, llmConfig, executeTool, repo }) {
  const text = String(message || '').trim();
  if (!text) return { reply: 'כתוב לי מה תרצה להוסיף, לסמן, או להשוות.', tool_calls: [], engine: 'AddIt Smart Engine' };

  // If user configured a live external LLM key (Gemini / OpenAI / OpenRouter / Ollama), run real tool-calling LLM!
  if (llmConfig?.apiKey && llmConfig?.provider && llmConfig.provider !== 'local') {
    return await runExternalLLM({
      ...llmConfig,
      message: text,
      activeListId,
      executeTool,
      repo,
    });
  }

  const lower = text.toLowerCase();
  const ctx = { agentName: 'AddIt Smart AI', transport: 'builtin' };
  const toolTrace = [];
  const call = async (name, args) => {
    const out = await executeTool(name, args, ctx);
    toolTrace.push({ tool: name, args, ok: true, summary: summarizeOutput(name, out) });
    return out;
  };

  // 1. Price Comparison
  if (/השוו|מחיר|זול|רשתות|סופר|compare|price|cheap/.test(lower)) {
    const cmp = await call('compare_supermarket_prices', { list_id: activeListId });
    if (!cmp.cheapest_chain) {
      return { reply: 'הרשימה ריקה כרגע, הוסף מוצרים ואשווה עבורך מחירים בין 6 הרשתות.', tool_calls: toolTrace, engine: 'AddIt Smart Engine' };
    }
    const top3 = cmp.chains
      .slice(0, 3)
      .map((c, idx) => `${idx + 1}. **${c.short}** — ₪${c.total.toFixed(2)}${c.deals_count ? ` (${c.deals_count} מבצעים)` : ''}`)
      .join('\n');
    return {
      reply: `השוויתי את **${cmp.item_count} המוצרים** ברשימה "${cmp.list_name}" בין 6 רשתות בישראל:\n\n${top3}\n\nהכי משתלם היום: **${cmp.cheapest_chain.name_he}** — חיסכון של **₪${cmp.max_savings.toFixed(2)}** מול הרשת היקרה ביותר.`,
      tool_calls: toolTrace,
      engine: 'AddIt Smart Engine',
      navigate_tab: 'prices',
    };
  }

  // 2. Clear cart / return cart
  if (/רוקן|נקה.*עגלה|מחק.*עגלה|clear cart/.test(lower)) {
    const res = await call('clear_cart', { list_id: activeListId });
    return {
      reply: res.removed_count > 0
        ? `רוקנתי **${res.removed_count} פריטים** מהעגלה ברשימה "${res.list_name}". אפשר לשחזר בכל רגע מהיסטוריית השינויים.`
        : 'העגלה כבר ריקה.',
      tool_calls: toolTrace,
      engine: 'AddIt Smart Engine',
    };
  }

  if (/החזר.*עגלה|החזר לרשימה|return cart/.test(lower)) {
    const res = await call('return_cart_to_list', { list_id: activeListId });
    return {
      reply: res.restored_count > 0
        ? `החזרתי **${res.restored_count} פריטים** מהעגלה בחזרה לרשימה הפעילה.`
        : 'אין פריטים בעגלה כרגע.',
      tool_calls: toolTrace,
      engine: 'AddIt Smart Engine',
    };
  }

  // 3. Create a new list
  const createListMatch = text.match(/(?:צור|פתח|תפתח|תיצור|הוסף)\s+רשימ(?:ת|ה)\s+(?:(משימות|קניות)\s+)?(?:חדשה\s+)?(?:בשם\s+|ל)?(.+)/i);
  if (createListMatch) {
    const isTask = createListMatch[1] === 'משימות' || /משימות/.test(text);
    const listName = createListMatch[2].replace(/^["״']|["״']$/g, '').trim();
    if (listName) {
      const res = await call('create_list', { name: listName, type: isTask ? 'tasks' : 'shopping' });
      return {
        reply: `יצרתי רשימת ${isTask ? 'משימות' : 'קניות'} חדשה בשם **"${res.list.name}"**. אפשר להתחיל להוסיף אליה פריטים או לשתף אותה עם בני הבית!`,
        tool_calls: toolTrace,
        engine: 'AddIt Smart Engine',
        select_list_id: res.list.id,
      };
    }
  }

  // 4. Built-in Recipe detection ("תוסיף מצרכים לשקשוקה", "לזניה", "ארוחת שישי", "על האש")
  const recipe = matchBuiltinRecipe(text);
  if (recipe && (/מתכון|מצרכים|תוסיף|הוסף|תכנן|בא לי|ארוח|לעשות|להכין|recipe|add|make/.test(lower) || text.split(/\s+/).length <= 3)) {
    const res = await call('add_recipe_to_list', { recipe_name: recipe.names[0], list_id: activeListId });
    const listPreview = res.items.map((i) => `• ${i.name} (${i.amount} ${i.unit})`).join('\n');
    return {
      reply: `הוספתי **${res.added_count} מצרכים** עבור **${res.recipe}** לרשימה "${res.list_name}", מסודרים אוטומטית לפי מחלקות הסופר:\n\n${listPreview}`,
      tool_calls: toolTrace,
      engine: 'AddIt Smart Engine',
    };
  }

  // 5. Check off / uncheck items ("תסמן חלב וביצים", "קניתי עגבניות")
  const checkMatch = text.match(/^(?:תסמן|סמן|סמני|קניתי|הושלם|check off|check|done)\s+(?:את\s+)?(.+)/i);
  if (checkMatch) {
    const names = checkMatch[1].split(/(?:,| ו|\s+ו-|\s+and\s+)/).map((s) => s.trim()).filter(Boolean);
    const res = await call('toggle_items', { list_id: activeListId, item_names: names, checked: true });
    return {
      reply: res.updated_count > 0
        ? `סימנתי בעגלה **${res.updated_count} פריטים**: ${res.items.map((i) => i.name).join(', ')}.`
        : `לא מצאתי פריטים תואמים ל-"${names.join(', ')}" ברשימה הפעילה.`,
      tool_calls: toolTrace,
      engine: 'AddIt Smart Engine',
    };
  }

  // 6. Remove items ("תמחק חלב")
  const removeMatch = text.match(/^(?:תמחק|מחק|הסר|תוריד|remove|delete)\s+(?:את\s+)?(.+)/i);
  if (removeMatch) {
    const names = removeMatch[1].split(/(?:,| ו|\s+ו-|\s+and\s+)/).map((s) => s.trim()).filter(Boolean);
    const res = await call('remove_items', { list_id: activeListId, item_names: names });
    return {
      reply: res.removed_count > 0
        ? `מחקתי **${res.removed_count} פריטים**: ${res.removed.map((i) => i.name).join(', ')}.`
        : `לא נמצאו פריטים תואמים למחיקה.`,
      tool_calls: toolTrace,
      engine: 'AddIt Smart Engine',
    };
  }

  // 7. Read / Summarize active list ("מה יש ברשימה?", "תקריא את הרשימה", "כמה יעלה")
  if (/מה יש|תקריא|הצג|רשימה|סיכום|כמה.*עולה|what.*list|show list|summary/.test(lower)) {
    const full = await call('get_list', { list_id: activeListId });
    const lines = Object.entries(full.grouped_by_aisle)
      .filter(([k]) => k !== '_cart')
      .map(([aisle, arr]) => `**${aisle}:** ${arr.map((i) => `${i.name} (${i.amount} ${i.unit})`).join(', ')}`)
      .join('\n');
    return {
      reply: `ברשימה **"${full.name}"** יש כרגע **${full.active_count} פריטים לקנייה** (₪${full.active_total_nis.toFixed(2)} משוער) ו-**${full.checked_count} בעגלה**:\n\n${lines || 'הרשימה ריקה כרגע!'}`,
      tool_calls: toolTrace,
      engine: 'AddIt Smart Engine',
    };
  }

  // 8. Show receipts / spend
  if (/קבלות|הוצאות|כמה הוצאתי|receipt/.test(lower)) {
    const rec = await call('get_receipts', {});
    const totalSpent = rec.receipts.reduce((s, r) => s + r.total, 0);
    return {
      reply: `שמורות אצלך **${rec.receipts.length} קבלות** בסכום מצטבר של **₪${totalSpent.toFixed(2)}**:\n${rec.receipts.slice(0, 4).map((r) => `• ${r.store_name} (${r.purchased_at}) — ₪${r.total.toFixed(2)}`).join('\n')}`,
      tool_calls: toolTrace,
      engine: 'AddIt Smart Engine',
      navigate_tab: 'receipts',
    };
  }

  // 9. Add items (default natural language: "תוסיף 2 חלב, 3 קוטג׳ ו-1 ק״ג עגבניות" or just "חלב, ביצים, לחם")
  const cleaned = text
    .replace(/^(?:תוסיף|הוסף|הוסיפי|תרשום|רשום|צריך|קנה|add|buy)\s+(?:לרשימה\s+|לי\s+)?/i, '')
    .replace(/\s+ו-/g, ', ')
    .replace(/\s+ו(?=[א-ת])/g, ', ');

  const parsedItems = parseMultilineText(cleaned);
  if (parsedItems.length > 0) {
    const res = await call('add_items', { list_id: activeListId, items: parsedItems });
    const summary = res.items.map((i) => `• **${i.name}** — ${i.amount} ${i.unit}`).join('\n');
    return {
      reply: `הוספתי **${res.added_count} פריטים** לרשימה "${res.list_name}" ושיבצתי אותם אוטומטית במחלקות:\n\n${summary}`,
      tool_calls: toolTrace,
      engine: 'AddIt Smart Engine',
    };
  }

  return {
    reply: `לא הייתי בטוח מה לבצע. אפשר לנסות למשל:\n• "תוסיף מצרכים לשקשוקה"\n• "תוסיף 2 ק״ג תפוחים ו-3 קוטג׳"\n• "תשווה מחירים ברשתות"\n• "תסמן חלב וביצים"\n• "מה יש ברשימה?"\n\nאפשר גם להזין מפתח Gemini / OpenAI בהגדרות העוזר כדי להפעיל מודל שפה מלא!`,
    tool_calls: toolTrace,
    engine: 'AddIt Smart Engine',
  };
}
