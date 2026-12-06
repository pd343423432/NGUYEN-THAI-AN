import type {
  AreaMetric,
  CcrNarrative,
  ChannelMetric,
  DashboardFilters,
  DataQualityCheck,
  DatasetBundle,
  ExecutiveKpis,
  FactInvoice,
  FactInvoiceLine,
  MonthlyMetric,
  OrderReconciliationSummary,
  ProductPerformance,
  SellerMetric,
  UnitEconomicsConfig,
} from '../types/bi';

export const ONLINE_CHANNELS = new Set(['TikTok Shop', 'Shopee', 'Instagram']);

export function getDefaultFilters(dataset: DatasetBundle): DashboardFilters {
  const dates = dataset.invoices.map((i) => i.invoice_date).filter(Boolean).sort();
  return {
    dateStart: dates[0] ?? '2026-03-01',
    dateEnd: dates[dates.length - 1] ?? '2026-12-31',
    channel: 'All',
    category: 'All',
    area: 'All',
    seller: 'All',
    status: 'ALL',
    search: '',
  };
}

export interface FilteredScope {
  invoices: FactInvoice[];
  lines: FactInvoiceLine[];
  isLineAttributed: boolean;
}

export function applyInvoiceFilters(
  dataset: DatasetBundle,
  filters: DashboardFilters
): FilteredScope {
  const custAreaMap = new Map<string, string>();
  const custNameMap = new Map<string, string>();
  for (const c of dataset.customers) {
    custAreaMap.set(c.customer_code, c.area);
    custNameMap.set(c.customer_code, c.customer_name);
  }

  const prodMap = new Map(dataset.products.map((p) => [p.product_code, p]));
  const searchLower = filters.search.trim().toLowerCase();

  // Check if category or search targets product SKU/name
  const hasCategoryFilter = filters.category !== 'All';

  // Step 1: Pre-filter lines by category (and search if matching SKU/product name)
  const linesByInvoice = new Map<string, FactInvoiceLine[]>();
  for (const line of dataset.invoiceLines) {
    const arr = linesByInvoice.get(line.invoice_code);
    if (arr) arr.push(line);
    else linesByInvoice.set(line.invoice_code, [line]);
  }

  const filteredInvoices: FactInvoice[] = [];
  const filteredLines: FactInvoiceLine[] = [];

  for (const inv of dataset.invoices) {
    if (filters.dateStart && inv.invoice_date < filters.dateStart) continue;
    if (filters.dateEnd && inv.invoice_date > filters.dateEnd) continue;
    if (filters.channel !== 'All' && inv.sales_channel !== filters.channel) continue;
    if (filters.seller !== 'All' && inv.seller !== filters.seller) continue;
    if (filters.status === 'COMPLETED' && inv.is_returned !== 0) continue;
    if (filters.status === 'RETURNED' && inv.is_returned !== 1) continue;

    const area = custAreaMap.get(inv.customer_code) ?? 'Unknown';
    if (filters.area !== 'All' && area !== filters.area) continue;

    const invLines = linesByInvoice.get(inv.invoice_code) ?? [];

    if (searchLower) {
      const custName = (custNameMap.get(inv.customer_code) ?? '').toLowerCase();
      const invMatch =
        inv.invoice_code.toLowerCase().includes(searchLower) ||
        inv.customer_code.toLowerCase().includes(searchLower) ||
        custName.includes(searchLower) ||
        inv.seller.toLowerCase().includes(searchLower);

      const lineMatch = invLines.some((l) => {
        const p = prodMap.get(l.product_code);
        return (
          l.product_code.toLowerCase().includes(searchLower) ||
          (p?.product_name.toLowerCase().includes(searchLower) ?? false)
        );
      });

      if (!invMatch && !lineMatch) continue;
    }

    if (hasCategoryFilter) {
      const matchingLines = invLines.filter((l) => {
        const p = prodMap.get(l.product_code);
        return p?.category_group === filters.category;
      });
      if (matchingLines.length === 0) continue;
      filteredInvoices.push(inv);
      filteredLines.push(...matchingLines);
    } else {
      filteredInvoices.push(inv);
      filteredLines.push(...invLines);
    }
  }

  return {
    invoices: filteredInvoices,
    lines: filteredLines,
    isLineAttributed: hasCategoryFilter,
  };
}

function calculateChannelFees(
  channel: string,
  completedNetRev: number,
  returnedCount: number,
  cfg: UnitEconomicsConfig
): { platformFee: number; kocFee: number; returnShippingCost: number } {
  const isOnline = ONLINE_CHANNELS.has(channel);
  const feeEligible = !cfg.onlineChannelsOnly || isOnline;
  return {
    platformFee: feeEligible ? completedNetRev * (cfg.platformFeePct / 100) : 0,
    kocFee: feeEligible ? completedNetRev * (cfg.kocCommissionPct / 100) : 0,
    returnShippingCost: returnedCount * cfg.returnShippingFee,
  };
}

export function computeExecutiveKpis(
  dataset: DatasetBundle,
  scope: FilteredScope,
  cfg: UnitEconomicsConfig
): ExecutiveKpis {
  const { invoices, lines, isLineAttributed } = scope;
  const prodMap = new Map(dataset.products.map((p) => [p.product_code, p]));
  const invStatusMap = new Map(invoices.map((i) => [i.invoice_code, i]));

  const totalInvoices = invoices.length;
  const completedInvs = invoices.filter((i) => i.is_returned === 0);
  const returnedInvs = invoices.filter((i) => i.is_returned === 1);
  const completedCount = completedInvs.length;
  const returnedCount = returnedInvs.length;

  let gmv = 0;
  let netRevenue = 0;
  let returnedRevenue = 0;

  if (isLineAttributed) {
    for (const l of lines) {
      const inv = invStatusMap.get(l.invoice_code);
      if (!inv) continue;
      gmv += l.line_total;
      if (inv.is_returned === 0) netRevenue += l.line_total;
      else returnedRevenue += l.line_total;
    }
  } else {
    for (const inv of invoices) {
      gmv += inv.total_amount;
      if (inv.is_returned === 0) netRevenue += inv.total_amount;
      else returnedRevenue += inv.total_amount;
    }
  }

  let cogs = 0;
  let unitsSold = 0;
  for (const l of lines) {
    const inv = invStatusMap.get(l.invoice_code);
    if (!inv || inv.is_returned !== 0) continue;
    const prod = prodMap.get(l.product_code);
    unitsSold += l.quantity;
    cogs += (prod?.cost_price ?? 0) * l.quantity;
  }

  // Channel-accurate unit economics sum
  let platformFee = 0;
  let kocFee = 0;
  let returnShippingCost = 0;

  const byChannel = new Map<string, { netRev: number; retCnt: number }>();
  if (isLineAttributed) {
    for (const l of lines) {
      const inv = invStatusMap.get(l.invoice_code);
      if (!inv) continue;
      const entry = byChannel.get(inv.sales_channel) ?? { netRev: 0, retCnt: 0 };
      if (inv.is_returned === 0) entry.netRev += l.line_total;
      byChannel.set(inv.sales_channel, entry);
    }
    for (const inv of returnedInvs) {
      const entry = byChannel.get(inv.sales_channel) ?? { netRev: 0, retCnt: 0 };
      entry.retCnt += 1;
      byChannel.set(inv.sales_channel, entry);
    }
  } else {
    for (const inv of invoices) {
      const entry = byChannel.get(inv.sales_channel) ?? { netRev: 0, retCnt: 0 };
      if (inv.is_returned === 0) entry.netRev += inv.total_amount;
      else entry.retCnt += 1;
      byChannel.set(inv.sales_channel, entry);
    }
  }

  for (const [ch, stats] of byChannel.entries()) {
    const fees = calculateChannelFees(ch, stats.netRev, stats.retCnt, cfg);
    platformFee += fees.platformFee;
    kocFee += fees.kocFee;
    returnShippingCost += fees.returnShippingCost;
  }

  const grossProfit = netRevenue - cogs;
  const grossMarginPct = netRevenue > 0 ? (grossProfit / netRevenue) * 100 : 0;
  const estimatedNetProfit =
    grossProfit - platformFee - kocFee - returnShippingCost;
  const estimatedNetMarginPct =
    netRevenue > 0 ? (estimatedNetProfit / netRevenue) * 100 : 0;

  const activeCustomers = new Set(completedInvs.map((i) => i.customer_code)).size;
  const returnRatePct = totalInvoices > 0 ? (returnedCount / totalInvoices) * 100 : 0;
  const aov = completedCount > 0 ? netRevenue / completedCount : 0;
  const avgBasketSize = completedCount > 0 ? unitsSold / completedCount : 0;

  return {
    gmv,
    netRevenue,
    returnedRevenue,
    returnRatePct,
    totalInvoices,
    completedInvoices: completedCount,
    returnedInvoices: returnedCount,
    activeCustomers,
    aov,
    unitsSold,
    avgBasketSize,
    cogs,
    grossProfit,
    grossMarginPct,
    platformFee,
    kocFee,
    returnShippingCost,
    estimatedNetProfit,
    estimatedNetMarginPct,
    isLineAttributed,
  };
}

export function computeChannelBreakdown(
  dataset: DatasetBundle,
  scope: FilteredScope,
  cfg: UnitEconomicsConfig
): ChannelMetric[] {
  const prodMap = new Map(dataset.products.map((p) => [p.product_code, p]));
  const invMap = new Map(scope.invoices.map((i) => [i.invoice_code, i]));

  const acc = new Map<
    string,
    {
      totalInvoices: number;
      completedInvoices: number;
      returnedInvoices: number;
      gmv: number;
      netRevenue: number;
      cogs: number;
    }
  >();

  for (const inv of scope.invoices) {
    const cur = acc.get(inv.sales_channel) ?? {
      totalInvoices: 0,
      completedInvoices: 0,
      returnedInvoices: 0,
      gmv: 0,
      netRevenue: 0,
      cogs: 0,
    };
    cur.totalInvoices += 1;
    if (inv.is_returned === 0) cur.completedInvoices += 1;
    else cur.returnedInvoices += 1;

    if (!scope.isLineAttributed) {
      cur.gmv += inv.total_amount;
      if (inv.is_returned === 0) cur.netRevenue += inv.total_amount;
    }
    acc.set(inv.sales_channel, cur);
  }

  for (const line of scope.lines) {
    const inv = invMap.get(line.invoice_code);
    if (!inv) continue;
    const cur = acc.get(inv.sales_channel);
    if (!cur) continue;
    if (scope.isLineAttributed) {
      cur.gmv += line.line_total;
      if (inv.is_returned === 0) cur.netRevenue += line.line_total;
    }
    if (inv.is_returned === 0) {
      const prod = prodMap.get(line.product_code);
      cur.cogs += (prod?.cost_price ?? 0) * line.quantity;
    }
  }

  return Array.from(acc.entries())
    .map(([channel, s]) => {
      const grossProfit = s.netRevenue - s.cogs;
      const grossMarginPct = s.netRevenue > 0 ? (grossProfit / s.netRevenue) * 100 : 0;
      const fees = calculateChannelFees(channel, s.netRevenue, s.returnedInvoices, cfg);
      const estimatedNetProfit =
        grossProfit - fees.platformFee - fees.kocFee - fees.returnShippingCost;
      const estimatedNetMarginPct =
        s.netRevenue > 0 ? (estimatedNetProfit / s.netRevenue) * 100 : 0;
      return {
        channel,
        totalInvoices: s.totalInvoices,
        completedInvoices: s.completedInvoices,
        returnedInvoices: s.returnedInvoices,
        returnRatePct: s.totalInvoices > 0 ? (s.returnedInvoices / s.totalInvoices) * 100 : 0,
        gmv: s.gmv,
        netRevenue: s.netRevenue,
        cogs: s.cogs,
        grossProfit,
        grossMarginPct,
        estimatedNetProfit,
        estimatedNetMarginPct,
        aov: s.completedInvoices > 0 ? s.netRevenue / s.completedInvoices : 0,
      };
    })
    .sort((a, b) => b.netRevenue - a.netRevenue);
}

export function computeMonthlyTrend(
  dataset: DatasetBundle,
  scope: FilteredScope
): MonthlyMetric[] {
  const prodMap = new Map(dataset.products.map((p) => [p.product_code, p]));
  const invMap = new Map(scope.invoices.map((i) => [i.invoice_code, i]));
  const byMonth = new Map<
    string,
    {
      gmv: number;
      netRevenue: number;
      returnedRevenue: number;
      totalInvoices: number;
      returnedInvoices: number;
      cogs: number;
    }
  >();

  for (const inv of scope.invoices) {
    const m = inv.invoice_month || 'Unknown';
    const cur = byMonth.get(m) ?? {
      gmv: 0,
      netRevenue: 0,
      returnedRevenue: 0,
      totalInvoices: 0,
      returnedInvoices: 0,
      cogs: 0,
    };
    cur.totalInvoices += 1;
    if (inv.is_returned === 1) cur.returnedInvoices += 1;
    if (!scope.isLineAttributed) {
      cur.gmv += inv.total_amount;
      if (inv.is_returned === 0) cur.netRevenue += inv.total_amount;
      else cur.returnedRevenue += inv.total_amount;
    }
    byMonth.set(m, cur);
  }

  for (const line of scope.lines) {
    const inv = invMap.get(line.invoice_code);
    if (!inv) continue;
    const cur = byMonth.get(inv.invoice_month || 'Unknown');
    if (!cur) continue;
    if (scope.isLineAttributed) {
      cur.gmv += line.line_total;
      if (inv.is_returned === 0) cur.netRevenue += line.line_total;
      else cur.returnedRevenue += line.line_total;
    }
    if (inv.is_returned === 0) {
      const prod = prodMap.get(line.product_code);
      cur.cogs += (prod?.cost_price ?? 0) * line.quantity;
    }
  }

  return Array.from(byMonth.entries())
    .sort((a, b) => a[0].localeCompare(b[0]))
    .map(([month, s]) => ({
      month,
      gmv: s.gmv,
      netRevenue: s.netRevenue,
      returnedRevenue: s.returnedRevenue,
      totalInvoices: s.totalInvoices,
      returnedInvoices: s.returnedInvoices,
      returnRatePct: s.totalInvoices > 0 ? (s.returnedInvoices / s.totalInvoices) * 100 : 0,
      grossProfit: s.netRevenue - s.cogs,
    }));
}

export function computeProductPerformance(
  dataset: DatasetBundle,
  scope: FilteredScope
): ProductPerformance[] {
  const invMap = new Map(scope.invoices.map((i) => [i.invoice_code, i]));
  const stats = new Map<
    string,
    {
      unitsSold: number;
      returnedUnits: number;
      netRevenue: number;
      cogs: number;
      invoices: Set<string>;
    }
  >();

  for (const p of dataset.products) {
    stats.set(p.product_code, {
      unitsSold: 0,
      returnedUnits: 0,
      netRevenue: 0,
      cogs: 0,
      invoices: new Set(),
    });
  }

  for (const l of scope.lines) {
    const inv = invMap.get(l.invoice_code);
    if (!inv) continue;
    const cur = stats.get(l.product_code);
    if (!cur) continue;
    const prod = dataset.products.find((p) => p.product_code === l.product_code);
    if (inv.is_returned === 0) {
      cur.unitsSold += l.quantity;
      cur.netRevenue += l.line_total;
      cur.cogs += (prod?.cost_price ?? 0) * l.quantity;
      cur.invoices.add(l.invoice_code);
    } else {
      cur.returnedUnits += l.quantity;
    }
  }

  return dataset.products
    .map((p) => {
      const s = stats.get(p.product_code)!;
      const grossProfit = s.netRevenue - s.cogs;
      return {
        product_code: p.product_code,
        product_name: p.product_name,
        category_leaf: p.category_leaf,
        sale_price: p.sale_price,
        cost_price: p.cost_price,
        unit_margin_pct: p.sale_price > 0 ? ((p.sale_price - p.cost_price) / p.sale_price) * 100 : 0,
        stock_on_hand: p.stock_on_hand,
        units_sold: s.unitsSold,
        returned_units: s.returnedUnits,
        net_revenue: s.netRevenue,
        cogs: s.cogs,
        gross_profit: grossProfit,
        gross_margin_pct: s.netRevenue > 0 ? (grossProfit / s.netRevenue) * 100 : 0,
        invoice_appearances: s.invoices.size,
      };
    })
    .sort((a, b) => b.net_revenue - a.net_revenue);
}

export function computeAreaBreakdown(
  dataset: DatasetBundle,
  scope: FilteredScope
): AreaMetric[] {
  const custAreaMap = new Map<string, string>();
  const regByArea = new Map<string, number>();

  for (const c of dataset.customers) {
    custAreaMap.set(c.customer_code, c.area);
    regByArea.set(c.area, (regByArea.get(c.area) ?? 0) + 1);
  }

  const invMap = new Map(scope.invoices.map((i) => [i.invoice_code, i]));
  const acc = new Map<
    string,
    { buyers: Set<string>; completed: number; returned: number; netRevenue: number }
  >();

  for (const area of regByArea.keys()) {
    acc.set(area, { buyers: new Set(), completed: 0, returned: 0, netRevenue: 0 });
  }

  for (const inv of scope.invoices) {
    const area = custAreaMap.get(inv.customer_code) ?? 'Unknown';
    const cur = acc.get(area) ?? { buyers: new Set(), completed: 0, returned: 0, netRevenue: 0 };
    if (inv.is_returned === 0) {
      cur.completed += 1;
      cur.buyers.add(inv.customer_code);
      if (!scope.isLineAttributed) cur.netRevenue += inv.total_amount;
    } else {
      cur.returned += 1;
    }
    acc.set(area, cur);
  }

  if (scope.isLineAttributed) {
    for (const l of scope.lines) {
      const inv = invMap.get(l.invoice_code);
      if (!inv || inv.is_returned !== 0) continue;
      const area = custAreaMap.get(inv.customer_code) ?? 'Unknown';
      const cur = acc.get(area);
      if (cur) cur.netRevenue += l.line_total;
    }
  }

  return Array.from(acc.entries())
    .map(([area, s]) => {
      const total = s.completed + s.returned;
      return {
        area,
        registeredCustomers: regByArea.get(area) ?? 0,
        activeBuyers: s.buyers.size,
        completedInvoices: s.completed,
        returnedInvoices: s.returned,
        returnRatePct: total > 0 ? (s.returned / total) * 100 : 0,
        netRevenue: s.netRevenue,
      };
    })
    .filter((a) => a.registeredCustomers > 0 || a.completedInvoices > 0)
    .sort((a, b) => b.netRevenue - a.netRevenue);
}

export function computeSellerBreakdown(
  dataset: DatasetBundle,
  scope: FilteredScope
): SellerMetric[] {
  const empMap = new Map(dataset.employees.map((e) => [e.employee_name, e]));
  const invMap = new Map(scope.invoices.map((i) => [i.invoice_code, i]));
  const acc = new Map<
    string,
    { total: number; completed: number; returned: number; netRevenue: number }
  >();

  for (const inv of scope.invoices) {
    const cur = acc.get(inv.seller) ?? { total: 0, completed: 0, returned: 0, netRevenue: 0 };
    cur.total += 1;
    if (inv.is_returned === 0) {
      cur.completed += 1;
      if (!scope.isLineAttributed) cur.netRevenue += inv.total_amount;
    } else {
      cur.returned += 1;
    }
    acc.set(inv.seller, cur);
  }

  if (scope.isLineAttributed) {
    for (const l of scope.lines) {
      const inv = invMap.get(l.invoice_code);
      if (!inv || inv.is_returned !== 0) continue;
      const cur = acc.get(inv.seller);
      if (cur) cur.netRevenue += l.line_total;
    }
  }

  return Array.from(acc.entries())
    .map(([seller, s]) => {
      const emp = empMap.get(seller);
      return {
        seller,
        employeeCode: emp?.employee_code ?? 'N/A',
        department: emp?.department ?? 'Sales',
        branchWorking: emp?.branch_working ?? 'Unassigned',
        totalInvoices: s.total,
        completedInvoices: s.completed,
        returnedInvoices: s.returned,
        returnRatePct: s.total > 0 ? (s.returned / s.total) * 100 : 0,
        netRevenue: s.netRevenue,
        aov: s.completed > 0 ? s.netRevenue / s.completed : 0,
      };
    })
    .sort((a, b) => b.netRevenue - a.netRevenue);
}

export function computePaymentMix(scope: FilteredScope): { method: string; amount: number; sharePct: number }[] {
  let cash = 0;
  let card = 0;
  let transfer = 0;

  for (const inv of scope.invoices) {
    if (inv.is_returned !== 0) continue;
    cash += inv.pay_cash;
    card += inv.pay_card;
    transfer += inv.pay_transfer;
  }

  const total = cash + card + transfer;
  return [
    { method: 'Chuyển khoản ngân hàng', amount: transfer, sharePct: total > 0 ? (transfer / total) * 100 : 0 },
    { method: 'Tiền mặt (COD / POS)', amount: cash, sharePct: total > 0 ? (cash / total) * 100 : 0 },
    { method: 'Quẹt thẻ', amount: card, sharePct: total > 0 ? (card / total) * 100 : 0 },
  ].sort((a, b) => b.amount - a.amount);
}

export function computeOrderReconciliation(
  dataset: DatasetBundle,
  filters: DashboardFilters
): OrderReconciliationSummary {
  const custAreaMap = new Map(dataset.customers.map((c) => [c.customer_code, c.area]));
  const filteredOrders = dataset.orders.filter((o) => {
    if (filters.dateStart && o.order_date < filters.dateStart) return false;
    if (filters.dateEnd && o.order_date > filters.dateEnd) return false;
    if (filters.channel !== 'All' && o.sales_channel !== filters.channel) return false;
    if (filters.seller !== 'All' && o.seller !== filters.seller) return false;
    if (filters.area !== 'All' && (custAreaMap.get(o.customer_code) ?? 'Unknown') !== filters.area) {
      return false;
    }
    return true;
  });

  const invSet = new Set(dataset.invoices.map((i) => i.invoice_code));
  let completedWithInvoice = 0;
  let completedWithoutInvoice = 0;
  let cancelledOrders = 0;
  let inProgressOrders = 0;
  let uninvoicedCompletedValue = 0;
  const uninvoicedOrders = [];

  for (const o of filteredOrders) {
    if (o.status === 'Đã hủy') {
      cancelledOrders += 1;
    } else if (o.status === 'Đang xử lý') {
      inProgressOrders += 1;
    } else if (o.invoice_code && invSet.has(o.invoice_code)) {
      completedWithInvoice += 1;
    } else {
      completedWithoutInvoice += 1;
      uninvoicedCompletedValue += o.amount_due;
      uninvoicedOrders.push(o);
    }
  }

  return {
    totalOrders: filteredOrders.length,
    completedWithInvoice,
    completedWithoutInvoice,
    cancelledOrders,
    inProgressOrders,
    uninvoicedCompletedValue,
    uninvoicedOrders,
  };
}

export function generateCcrInsights(
  kpis: ExecutiveKpis,
  channels: ChannelMetric[],
  products: ProductPerformance[],
  reconciliation: OrderReconciliationSummary
): CcrNarrative[] {
  if (kpis.totalInvoices === 0) {
    return [
      {
        id: 'empty',
        title: 'Không có giao dịch khớp với bộ lọc hiện tại',
        severity: 'info',
        context: 'Tập bộ lọc ngày, kênh bán hoặc thuộc tính hiện tại trả về 0 hóa đơn.',
        complication: 'Không thể tính toán các chỉ số tài chính và kinh tế đơn vị trên tập dữ liệu rỗng.',
        resolution: 'Đặt lại bộ lọc hoặc mở rộng khoảng thời gian để khôi phục số liệu phân tích.',
      },
    ];
  }

  const narratives: CcrNarrative[] = [];
  const fmtVnd = (n: number) => `${Math.round(n).toLocaleString('en-US')} ₫`;

  // 1. Return leakage vs revenue realization
  const returnSeverity: CcrNarrative['severity'] =
    kpis.returnRatePct >= 18 ? 'critical' : kpis.returnRatePct >= 12 ? 'warning' : 'positive';
  narratives.push({
    id: 'revenue-leakage',
    title: 'Chuyển hóa GMV thành Doanh thu thuần',
    severity: returnSeverity,
    context: `Các giao dịch trong phạm vi lọc đạt ${fmtVnd(kpis.gmv)} GMV qua ${kpis.totalInvoices} hóa đơn (${kpis.completedInvoices} đơn thành công).`,
    complication: `${kpis.returnedInvoices} hóa đơn hoàn trả (${kpis.returnRatePct.toFixed(1)}%) làm thất thoát ${fmtVnd(kpis.returnedRevenue)} doanh thu gộp và phát sinh thêm ${fmtVnd(kpis.returnShippingCost)} chi phí vận chuyển hoàn ước tính.`,
    resolution:
      kpis.returnRatePct > 12
        ? 'Siết chặt xác nhận đơn COD và tư vấn chọn size trên các kênh có tỷ lệ hoàn cao để đưa tỷ lệ hoàn về dưới ngưỡng mục tiêu 12%.'
        : 'Tỷ lệ hoàn hiện nằm trong ngưỡng mục tiêu <12%; tiếp tục duy trì quy trình tư vấn size và xác nhận đơn trước khi giao.',
  });

  // 2. Channel risk / profit leader
  const highestReturnCh = [...channels].sort((a, b) => b.returnRatePct - a.returnRatePct)[0];
  const topProfitCh = [...channels].sort((a, b) => b.estimatedNetProfit - a.estimatedNetProfit)[0];
  if (highestReturnCh && topProfitCh) {
    narratives.push({
      id: 'channel-economics',
      title: 'Phân hóa Tỷ lệ hoàn & Biên lợi nhuận theo Kênh',
      severity: highestReturnCh.returnRatePct >= 20 ? 'warning' : 'info',
      context: `${topProfitCh.channel} dẫn đầu lợi nhuận ròng ước tính với ${fmtVnd(topProfitCh.estimatedNetProfit)} (biên ròng ước tính ${topProfitCh.estimatedNetMarginPct.toFixed(1)}%).`,
      complication: `${highestReturnCh.channel} ghi nhận tỷ lệ hoàn cao nhất ở mức ${highestReturnCh.returnRatePct.toFixed(1)}% (${highestReturnCh.returnedInvoices}/${highestReturnCh.totalInvoices} hóa đơn), bào mòn biên đóng góp sau phí sàn và hoa hồng KOC.`,
      resolution:
        highestReturnCh.channel === 'TikTok Shop'
          ? 'Chuyển ưu đãi livestream TikTok từ giảm giá đơn lẻ sang gói combo nhiều sản phẩm và điều hướng khách VIP mua lại qua kênh trực tiếp.'
          : `Kiểm tra nguyên nhân hoàn đơn trên kênh ${highestReturnCh.channel} đồng thời mở rộng quy mô ở kênh ${topProfitCh.channel}.`,
    });
  }

  // 3. Inventory & reconciliation alert
  const beanie = products.find((p) => p.product_code === 'BEANIE-001');
  if (reconciliation.completedWithoutInvoice > 0) {
    narratives.push({
      id: 'reconciliation-inventory',
      title: 'Độ lệch Đơn hàng - Hóa đơn & Cơ hội Tồn kho',
      severity: 'warning',
      context: `Nhật ký đơn hàng ghi nhận ${reconciliation.totalOrders} đơn trong kỳ${beanie ? `, trong đó ${beanie.product_name} còn tồn ${beanie.stock_on_hand} chiếc (biên gộp ${beanie.unit_margin_pct.toFixed(1)}%)` : ''}.`,
      complication: `${reconciliation.completedWithoutInvoice} đơn ở trạng thái "Đã hoàn thành" (${fmtVnd(reconciliation.uninvoicedCompletedValue)}) chưa có bản ghi hóa đơn tương ứng trong FACT_INVOICES.`,
      resolution:
        'Đối soát các đơn hoàn thành chưa xuất hóa đơn với sao kê sàn/KiotViet, đồng thời đóng gói phụ kiện biên cao (Beanie/Tất) vào combo Hoodie để tăng AOV.',
    });
  }

  return narratives;
}

export function computeDataQualityReport(dataset: DatasetBundle): DataQualityCheck[] {
  const checks: DataQualityCheck[] = [];

  // 1. Primary key uniqueness on invoices & customers
  const invKeys = new Set(dataset.invoices.map((i) => i.invoice_code));
  const custKeys = new Set(dataset.customers.map((c) => c.customer_code));
  checks.push({
    checkName: 'Tính duy nhất Khóa chính',
    category: 'Integrity',
    status: invKeys.size === dataset.invoices.length && custKeys.size === dataset.customers.length ? 'PASS' : 'WARN',
    metricValue: `${invKeys.size}/${dataset.invoices.length} hóa đơn · ${custKeys.size}/${dataset.customers.length} khách`,
    detail: 'Kiểm tra không có mã hóa đơn (invoice_code) hoặc mã khách hàng (customer_code) bị trùng lặp.',
  });

  // 2. Payment reconciliation
  let payMismatches = 0;
  for (const inv of dataset.invoices) {
    const sum = inv.pay_cash + inv.pay_card + inv.pay_transfer;
    if (Math.abs(sum - inv.total_amount) > 1) payMismatches++;
  }
  checks.push({
    checkName: 'Đối soát Phương thức Thanh toán',
    category: 'Reconciliation',
    status: payMismatches === 0 ? 'PASS' : 'WARN',
    metricValue: `${payMismatches} sai lệch`,
    detail: 'Kiểm tra pay_cash + pay_card + pay_transfer == total_amount trên toàn bộ hóa đơn.',
  });

  // 3. Invoice lines to header reconciliation
  const lineSums = new Map<string, number>();
  for (const l of dataset.invoiceLines) {
    lineSums.set(l.invoice_code, (lineSums.get(l.invoice_code) ?? 0) + l.line_total);
  }
  let lineMismatches = 0;
  for (const inv of dataset.invoices) {
    const expected = (lineSums.get(inv.invoice_code) ?? 0) - inv.invoice_discount_amount;
    if (Math.abs(expected - inv.total_amount) > 1) lineMismatches++;
  }
  checks.push({
    checkName: 'Đối soát Chi tiết dòng với Tổng hóa đơn',
    category: 'Reconciliation',
    status: lineMismatches === 0 ? 'PASS' : 'WARN',
    metricValue: `${lineMismatches} sai lệch`,
    detail: 'Kiểm tra SUM(line_total) - invoice_discount_amount == total_amount.',
  });

  // 4. Orders marked completed without invoice_code
  const invSet = new Set(dataset.invoices.map((i) => i.invoice_code));
  const uninvoicedCompleted = dataset.orders.filter(
    (o) => o.status === 'Đã hoàn thành' && (!o.invoice_code || !invSet.has(o.invoice_code))
  ).length;
  checks.push({
    checkName: 'Đơn hoàn thành chưa có Hóa đơn',
    category: 'Reconciliation',
    status: uninvoicedCompleted > 0 ? 'WARN' : 'PASS',
    metricValue: `${uninvoicedCompleted} đơn`,
    detail: 'Đơn hàng trạng thái "Đã hoàn thành" nhưng chưa liên kết tới bản ghi trong FACT_INVOICES.',
  });

  // 5. Empty B2B fields & zero-order customers
  const emptyCompany = dataset.customers.filter((c) => !c.company).length;
  const orderedCusts = new Set(dataset.orders.map((o) => o.customer_code));
  const zeroOrderCusts = dataset.customers.filter((c) => !orderedCusts.has(c.customer_code)).length;
  checks.push({
    checkName: 'Độ đầy đủ & Tỷ lệ ngủ đông Khách hàng',
    category: 'Completeness',
    status: 'INFO',
    metricValue: `${zeroOrderCusts} chưa từng đặt · ${emptyCompany} trống tên công ty`,
    detail: 'Toàn bộ hồ sơ là khách lẻ (Cá nhân); 181 hồ sơ có ngày mặc định 2026-03-01 và 0 đơn hàng.',
  });

  // 6. Customer total_sales vs non-returned invoices
  const netByCust = new Map<string, number>();
  for (const inv of dataset.invoices) {
    if (inv.is_returned === 0) {
      netByCust.set(inv.customer_code, (netByCust.get(inv.customer_code) ?? 0) + inv.total_amount);
    }
  }
  let custSalesMismatch = 0;
  for (const c of dataset.customers) {
    if (Math.abs((netByCust.get(c.customer_code) ?? 0) - c.total_sales) > 1) {
      custSalesMismatch++;
    }
  }
  checks.push({
    checkName: 'Đồng bộ Doanh số Tích lũy Khách hàng',
    category: 'Reconciliation',
    status: custSalesMismatch === 0 ? 'PASS' : 'WARN',
    metricValue: `${custSalesMismatch} sai lệch`,
    detail: 'Xác minh DIM_CUSTOMERS.total_sales khớp với SUM(hóa đơn không hoàn trả).',
  });

  return checks;
}
