// Israeli Supermarket Price Comparison Engine (PriceHub-inspired)
// Deterministic per-product & per-chain realistic pricing with deals and 6-week history

export const CHAINS = [
  { id: 'rami_levy', name_he: 'רמי לוי שיווק השקמה', name_en: 'Rami Levy', short: 'רמי לוי', multiplier: 0.91, color: '#D32F2F', branch: 'תלפיות / סניף קרוב' },
  { id: 'osher_ad', name_he: 'אושר עד', name_en: 'Osher Ad', short: 'אושר עד', multiplier: 0.93, color: '#1565C0', branch: 'אזור תעשייה' },
  { id: 'yohananof', name_he: 'יוחננוף', name_en: 'Yohananof', short: 'יוחננוף', multiplier: 0.96, color: '#2E7D32', branch: 'סניף מרכזי' },
  { id: 'victory', name_he: 'ויקטורי', name_en: 'Victory', short: 'ויקטורי', multiplier: 0.99, color: '#E65100', branch: 'סניף עירוני' },
  { id: 'carrefour', name_he: 'קרפור היפר', name_en: 'Carrefour Hyper', short: 'קרפור', multiplier: 1.02, color: '#004E9A', branch: 'קניון האזור' },
  { id: 'shufersal', name_he: 'שופרסל דיל', name_en: 'Shufersal Deal', short: 'שופרסל דיל', multiplier: 1.06, color: '#C62828', branch: 'שופרסל אונליין / דיל' },
];

function stableHash(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i++) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return (h >>> 0) / 4294967295;
}

function roundIsraeliPrice(val) {
  if (val <= 0) return 0;
  // Israeli retail prices commonly end in .90, .50, .80, or .00
  const floor = Math.floor(val);
  const frac = val - floor;
  if (frac < 0.25) return Number((floor + 0.1).toFixed(2));
  if (frac < 0.65) return Number((floor + 0.5).toFixed(2));
  return Number((floor + 0.9).toFixed(2));
}

export function getProductChainPrice(itemName, basePrice, chainId) {
  const chain = CHAINS.find((c) => c.id === chainId) || CHAINS[0];
  const base = Number(basePrice) > 0 ? Number(basePrice) : 12.9;
  const jitter = (stableHash(`${itemName}:${chain.id}`) - 0.5) * 0.18; // +-9% product variance
  const raw = Math.max(1.9, base * (chain.multiplier + jitter));
  const unitPrice = roundIsraeliPrice(raw);

  // Occasional realistic chain deal
  const dealRoll = stableHash(`deal:${itemName}:${chain.id}`);
  let deal = null;
  if (dealRoll > 0.82 && unitPrice >= 6) {
    const bundlePrice = Math.floor(unitPrice * 1.75);
    deal = `2 ב-₪${bundlePrice}`;
  } else if (dealRoll < 0.12 && unitPrice >= 12) {
    deal = 'מבצע מועדון 10%-';
  }

  return { unitPrice, deal };
}

export function compareBasketPrices(items) {
  const activeItems = items.filter((it) => !it.checked);
  const targetItems = activeItems.length > 0 ? activeItems : items;

  const chainTotals = CHAINS.map((chain) => {
    let total = 0;
    let dealsCount = 0;
    const lineItems = targetItems.map((item) => {
      const qty = Math.max(0.1, Number(item.amount) || 1);
      const { unitPrice, deal } = getProductChainPrice(item.name, item.price, chain.id);
      if (deal) dealsCount += 1;
      const lineTotal = Number((unitPrice * qty).toFixed(2));
      total += lineTotal;
      return {
        item_id: item.id,
        name: item.name,
        amount: qty,
        unit: item.unit,
        unit_price: unitPrice,
        line_total: lineTotal,
        deal,
      };
    });

    return {
      chain_id: chain.id,
      name_he: chain.name_he,
      name_en: chain.name_en,
      short: chain.short,
      branch: chain.branch,
      color: chain.color,
      total: Number(total.toFixed(2)),
      deals_count: dealsCount,
      items: lineItems,
    };
  });

  chainTotals.sort((a, b) => a.total - b.total);

  const cheapest = chainTotals[0] || null;
  const priciest = chainTotals[chainTotals.length - 1] || null;
  const maxSavings = cheapest && priciest ? Number((priciest.total - cheapest.total).toFixed(2)) : 0;

  // Build item-by-item comparison matrix
  const matrix = targetItems.map((item) => {
    const pricesByChain = {};
    let minPrice = Infinity;
    let minChainId = null;

    for (const c of chainTotals) {
      const entry = c.items.find((li) => li.item_id === item.id);
      if (entry) {
        pricesByChain[c.chain_id] = {
          unit_price: entry.unit_price,
          line_total: entry.line_total,
          deal: entry.deal,
        };
        if (entry.line_total < minPrice) {
          minPrice = entry.line_total;
          minChainId = c.chain_id;
        }
      }
    }

    // 6-week price history trend for this item
    const base = Number(item.price) > 0 ? Number(item.price) : 12.9;
    const history = Array.from({ length: 6 }, (_, idx) => {
      const drift = (stableHash(`hist:${item.name}:${idx}`) - 0.45) * 0.14;
      return roundIsraeliPrice(base * (1 + drift));
    });

    return {
      item_id: item.id,
      name: item.name,
      amount: item.amount,
      unit: item.unit,
      category_id: item.category_id,
      cheapest_chain_id: minChainId,
      cheapest_total: Number(minPrice.toFixed(2)),
      prices_by_chain: pricesByChain,
      history_6w: history,
    };
  });

  return {
    item_count: targetItems.length,
    using_checked_fallback: activeItems.length === 0 && items.length > 0,
    cheapest_chain: cheapest ? { chain_id: cheapest.chain_id, name_he: cheapest.name_he, short: cheapest.short, total: cheapest.total } : null,
    priciest_chain: priciest ? { chain_id: priciest.chain_id, name_he: priciest.name_he, short: priciest.short, total: priciest.total } : null,
    max_savings: maxSavings,
    chains: chainTotals,
    matrix,
  };
}
