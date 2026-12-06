import type {
  AssociationRule,
  BasketKpis,
  DatasetBundle,
  FactInvoice,
  FactInvoiceLine,
} from '../types/bi';

export function computeBasketKpis(
  invoices: FactInvoice[],
  lines: FactInvoiceLine[]
): BasketKpis {
  const completedInvs = invoices.filter((i) => i.is_returned === 0);
  const completedSet = new Set(completedInvs.map((i) => i.invoice_code));
  const completedTransactions = completedInvs.length;

  if (completedTransactions === 0) {
    return {
      completedTransactions: 0,
      multiItemBaskets: 0,
      multiItemRatePct: 0,
      avgLinesPerBasket: 0,
      aov: 0,
    };
  }

  const skusPerInv = new Map<string, Set<string>>();
  const linesCountPerInv = new Map<string, number>();

  for (const l of lines) {
    if (!completedSet.has(l.invoice_code)) continue;
    const set = skusPerInv.get(l.invoice_code) ?? new Set<string>();
    set.add(l.product_code);
    skusPerInv.set(l.invoice_code, set);
    linesCountPerInv.set(l.invoice_code, (linesCountPerInv.get(l.invoice_code) ?? 0) + 1);
  }

  let multiItemBaskets = 0;
  let totalLines = 0;
  for (const invCode of completedSet) {
    const skuCount = skusPerInv.get(invCode)?.size ?? 0;
    if (skuCount > 1) multiItemBaskets += 1;
    totalLines += linesCountPerInv.get(invCode) ?? 0;
  }

  const totalRev = completedInvs.reduce((acc, inv) => acc + inv.total_amount, 0);

  return {
    completedTransactions,
    multiItemBaskets,
    multiItemRatePct: (multiItemBaskets / completedTransactions) * 100,
    avgLinesPerBasket: totalLines / completedTransactions,
    aov: totalRev / completedTransactions,
  };
}

export function mineAssociationRules(
  dataset: DatasetBundle,
  invoices: FactInvoice[],
  lines: FactInvoiceLine[],
  options: { minSupport?: number; minConfidence?: number; minLift?: number } = {}
): AssociationRule[] {
  const minSupport = options.minSupport ?? 0.015;
  const minConfidence = options.minConfidence ?? 0.12;
  const minLift = options.minLift ?? 1.0;

  const completedSet = new Set(
    invoices.filter((i) => i.is_returned === 0).map((i) => i.invoice_code)
  );
  const prodMap = new Map(dataset.products.map((p) => [p.product_code, p]));

  // Build deduplicated sorted baskets per invoice
  const basketMap = new Map<string, Set<string>>();
  for (const l of lines) {
    if (!completedSet.has(l.invoice_code)) continue;
    const s = basketMap.get(l.invoice_code) ?? new Set<string>();
    s.add(l.product_code);
    basketMap.set(l.invoice_code, s);
  }

  const baskets = Array.from(basketMap.values()).map((s) => Array.from(s).sort());
  const n = baskets.length;
  if (n === 0) return [];

  const itemCount = new Map<string, number>();
  const pairCount = new Map<string, number>();

  for (const basket of baskets) {
    for (const item of basket) {
      itemCount.set(item, (itemCount.get(item) ?? 0) + 1);
    }
    for (let i = 0; i < basket.length; i++) {
      for (let j = i + 1; j < basket.length; j++) {
        const key = `${basket[i]}||${basket[j]}`;
        pairCount.set(key, (pairCount.get(key) ?? 0) + 1);
      }
    }
  }

  const rules: AssociationRule[] = [];

  for (const [key, abCount] of pairCount.entries()) {
    const [a, b] = key.split('||');
    const support = abCount / n;
    if (support < minSupport) continue;

    const aCount = itemCount.get(a) ?? 0;
    const bCount = itemCount.get(b) ?? 0;
    const prodA = prodMap.get(a);
    const prodB = prodMap.get(b);
    if (!prodA || !prodB) continue;

    const addDirection = (ant: typeof prodA, antCnt: number, cons: typeof prodB, consCnt: number) => {
      const confidence = antCnt > 0 ? abCount / antCnt : 0;
      const supportCons = consCnt / n;
      const lift = supportCons > 0 ? confidence / supportCons : 0;
      if (confidence < minConfidence || lift < minLift) return;

      const combinedRetailPrice = ant.sale_price + cons.sale_price;
      const combinedCostPrice = ant.cost_price + cons.cost_price;
      const combinedMarginPct =
        combinedRetailPrice > 0
          ? ((combinedRetailPrice - combinedCostPrice) / combinedRetailPrice) * 100
          : 0;
      const minStock = Math.min(ant.stock_on_hand, cons.stock_on_hand);

      rules.push({
        id: `${ant.product_code}->${cons.product_code}`,
        antecedentCode: ant.product_code,
        antecedentName: ant.product_name,
        consequentCode: cons.product_code,
        consequentName: cons.product_name,
        pairCount: abCount,
        antecedentCount: antCnt,
        consequentCount: consCnt,
        support,
        confidence,
        lift,
        combinedRetailPrice,
        combinedCostPrice,
        combinedMarginPct,
        minStock,
        stockSafe: minStock >= 10,
      });
    };

    addDirection(prodA, aCount, prodB, bCount);
    addDirection(prodB, bCount, prodA, aCount);
  }

  return rules.sort((x, y) => y.lift - x.lift || y.confidence - x.confidence);
}

export function simulateBundleEconomics(
  selectedSkus: string[],
  bundlePrice: number,
  dataset: DatasetBundle
) {
  const prods = dataset.products.filter((p) => selectedSkus.includes(p.product_code));
  const retailSum = prods.reduce((acc, p) => acc + p.sale_price, 0);
  const costSum = prods.reduce((acc, p) => acc + p.cost_price, 0);
  const minStock = prods.length > 0 ? Math.min(...prods.map((p) => p.stock_on_hand)) : 0;
  const discountVnd = Math.max(0, retailSum - bundlePrice);
  const discountPct = retailSum > 0 ? (discountVnd / retailSum) * 100 : 0;
  const grossProfit = bundlePrice - costSum;
  const grossMarginPct = bundlePrice > 0 ? (grossProfit / bundlePrice) * 100 : 0;

  return {
    products: prods,
    retailSum,
    costSum,
    bundlePrice,
    discountVnd,
    discountPct,
    grossProfit,
    grossMarginPct,
    minStock,
    stockSafe: prods.length >= 2 && minStock >= 10,
  };
}
