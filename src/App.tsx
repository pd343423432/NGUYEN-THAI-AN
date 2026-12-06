import { useCallback, useEffect, useMemo, useState } from 'react';
import {
  BarChart3,
  Coins,
  Database,
  LayoutDashboard,
  Menu,
  Package,
  RotateCcw,
  Users,
  X,
} from 'lucide-react';
import { buildDatasetFromCsvStrings, parseUploadedFiles } from './analytics/csvParser';
import { computeBasketKpis, mineAssociationRules } from './analytics/mba';
import {
  applyInvoiceFilters,
  computeAreaBreakdown,
  computeChannelBreakdown,
  computeDataQualityReport,
  computeExecutiveKpis,
  computeMonthlyTrend,
  computeOrderReconciliation,
  computePaymentMix,
  computeProductPerformance,
  computeSellerBreakdown,
  generateCcrInsights,
  getDefaultFilters,
} from './analytics/metrics';
import { computeRfmSegmentation } from './analytics/rfm';
import { DataCenterView } from './components/DataCenterView';
import { MbaView } from './components/MbaView';
import { OverviewView } from './components/OverviewView';
import { ProfitabilityView } from './components/ProfitabilityView';
import { RfmView } from './components/RfmView';
import { SalesView } from './components/SalesView';
import type { DashboardFilters, DatasetBundle, UnitEconomicsConfig } from './types/bi';
import { downloadWorkbook } from './utils/format';

type NavTab = 'overview' | 'sales' | 'profitability' | 'rfm' | 'products' | 'data';

const NAV_ITEMS: { id: NavTab; label: string; subtitle: string; icon: typeof LayoutDashboard }[] = [
  { id: 'overview', label: 'Tổng quan Điều hành', subtitle: 'Cockpit 90 giây & CCR', icon: LayoutDashboard },
  { id: 'sales', label: 'Bán hàng & Kênh', subtitle: 'Kênh bán, khu vực & đơn hàng', icon: BarChart3 },
  { id: 'profitability', label: 'Kinh tế Đơn vị', subtitle: 'Lãi gộp & mô phỏng lãi ròng', icon: Coins },
  { id: 'rfm', label: 'Khách hàng & RFM', subtitle: 'Phân khúc & Early Access', icon: Users },
  { id: 'products', label: 'Sản phẩm & MBA', subtitle: 'Tồn kho & luật giỏ hàng', icon: Package },
  { id: 'data', label: 'Dữ liệu & Chất lượng', subtitle: 'Tải file, kiểm định & xuất', icon: Database },
];

async function fetchDefaultDataset(): Promise<DatasetBundle> {
  const files = [
    'DIM_CUSTOMERS.csv',
    'DIM_EMPLOYEES.csv',
    'DIM_PRODUCTS.csv',
    'FACT_ORDERS.csv',
    'FACT_ORDERS_LINES.csv',
    'FACT_INVOICES.csv',
    'FACT_INVOICE_LINES.csv',
  ];
  const texts = await Promise.all(
    files.map(async (f) => {
      const res = await fetch(`/data/${f}`);
      if (!res.ok) throw new Error(`Không thể tải /data/${f} (${res.status})`);
      return res.text();
    })
  );
  return buildDatasetFromCsvStrings(
    {
      customers: texts[0],
      employees: texts[1],
      products: texts[2],
      orders: texts[3],
      orderLines: texts[4],
      invoices: texts[5],
      invoiceLines: texts[6],
    },
    'FORM Studio (Bộ dữ liệu chuẩn GitHub)'
  );
}

export default function App() {
  const [activeTab, setActiveTab] = useState<NavTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [dataset, setDataset] = useState<DatasetBundle | null>(null);
  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState<string | null>(null);

  const [filters, setFilters] = useState<DashboardFilters>({
    dateStart: '2026-03-15',
    dateEnd: '2026-12-30',
    channel: 'All',
    category: 'All',
    area: 'All',
    seller: 'All',
    status: 'ALL',
    search: '',
  });

  const [unitConfig, setUnitConfig] = useState<UnitEconomicsConfig>({
    platformFeePct: 7,
    kocCommissionPct: 18,
    returnShippingFee: 30000,
    onlineChannelsOnly: true,
  });

  const [mbaThresholds, setMbaThresholds] = useState({ minSupport: 0.015, minConfidence: 0.12 });
  const [uploadMessage, setUploadMessage] = useState<string | null>(null);
  const [uploadError, setUploadError] = useState<string | null>(null);

  const loadInitial = useCallback(async () => {
    try {
      setLoading(true);
      setLoadError(null);
      const bundle = await fetchDefaultDataset();
      setDataset(bundle);
      setFilters(getDefaultFilters(bundle));
      setUploadMessage(null);
      setUploadError(null);
    } catch (err) {
      setLoadError(err instanceof Error ? err.message : 'Không thể nạp bộ dữ liệu.');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    void loadInitial();
  }, [loadInitial]);

  const handleUploadFiles = async (fileList: FileList) => {
    try {
      setUploadError(null);
      setUploadMessage(null);
      const files = Array.from(fileList);
      const { dataset: nextDs, updatedTables } = await parseUploadedFiles(files, dataset ?? undefined);
      setDataset(nextDs);
      setFilters(getDefaultFilters(nextDs));
      setUploadMessage(`Đã nạp thành công bảng ${updatedTables.join(', ')} từ tệp tải lên.`);
    } catch (err) {
      setUploadError(err instanceof Error ? err.message : 'Không thể đọc tệp đã tải lên.');
    }
  };

  const filterOptions = useMemo(() => {
    if (!dataset) return { channels: [], categories: [], areas: [], sellers: [] };
    return {
      channels: Array.from(new Set(dataset.invoices.map((i) => i.sales_channel))).sort(),
      categories: Array.from(new Set(dataset.products.map((p) => p.category_group))).sort(),
      areas: Array.from(new Set(dataset.customers.map((c) => c.area))).sort(),
      sellers: Array.from(new Set(dataset.invoices.map((i) => i.seller))).sort(),
    };
  }, [dataset]);

  const analytics = useMemo(() => {
    if (!dataset) return null;
    const scope = applyInvoiceFilters(dataset, filters);
    const kpis = computeExecutiveKpis(dataset, scope, unitConfig);
    const channels = computeChannelBreakdown(dataset, scope, unitConfig);
    const monthly = computeMonthlyTrend(dataset, scope);
    const products = computeProductPerformance(dataset, scope);
    const areas = computeAreaBreakdown(dataset, scope);
    const sellers = computeSellerBreakdown(dataset, scope);
    const paymentMix = computePaymentMix(scope);
    const reconciliation = computeOrderReconciliation(dataset, filters);
    const narratives = generateCcrInsights(kpis, channels, products, reconciliation);
    const qualityChecks = computeDataQualityReport(dataset);
    const rfm = computeRfmSegmentation(dataset, scope.invoices);
    const basketKpis = computeBasketKpis(scope.invoices, scope.lines);
    const rules = mineAssociationRules(dataset, scope.invoices, scope.lines, {
      minSupport: mbaThresholds.minSupport,
      minConfidence: mbaThresholds.minConfidence,
      minLift: 1.0,
    });

    return {
      scope,
      kpis,
      channels,
      monthly,
      products,
      areas,
      sellers,
      paymentMix,
      reconciliation,
      narratives,
      qualityChecks,
      rfm,
      basketKpis,
      rules,
    };
  }, [dataset, filters, unitConfig, mbaThresholds]);

  const defaultFilters = useMemo(() => (dataset ? getDefaultFilters(dataset) : null), [dataset]);
  const hasActiveFilters = useMemo(() => {
    if (!defaultFilters) return false;
    return (
      filters.dateStart !== defaultFilters.dateStart ||
      filters.dateEnd !== defaultFilters.dateEnd ||
      filters.channel !== 'All' ||
      filters.category !== 'All' ||
      filters.area !== 'All' ||
      filters.seller !== 'All' ||
      filters.status !== 'ALL' ||
      filters.search.trim() !== ''
    );
  }, [filters, defaultFilters]);

  const handleExportFullReport = () => {
    if (!analytics) return;
    downloadWorkbook('form_studio_bao_cao_bi.xlsx', [
      {
        name: 'Tong_quan_Dieu_hanh',
        rows: [
          {
            GMV_VND: analytics.kpis.gmv,
            Doanh_thu_thuan_VND: analytics.kpis.netRevenue,
            Gia_tri_hoan_VND: analytics.kpis.returnedRevenue,
            Ty_le_hoan_Pct: Number(analytics.kpis.returnRatePct.toFixed(2)),
            Gia_von_VND: analytics.kpis.cogs,
            Loi_nhuan_gop_VND: analytics.kpis.grossProfit,
            Bien_gop_Pct: Number(analytics.kpis.grossMarginPct.toFixed(2)),
            LN_rong_uoc_tinh_VND: Math.round(analytics.kpis.estimatedNetProfit),
            Bien_rong_uoc_tinh_Pct: Number(analytics.kpis.estimatedNetMarginPct.toFixed(2)),
          },
        ],
      },
      {
        name: 'Kenh_ban',
        rows: analytics.channels.map((c) => ({ ...c })),
      },
      {
        name: 'San_pham',
        rows: analytics.products.map((p) => ({ ...p })),
      },
      {
        name: 'Khach_hang_RFM',
        rows: analytics.rfm.map((r) => ({ ...r })),
      },
      {
        name: 'Hoa_don_da_loc',
        rows: analytics.scope.invoices.map((i) => ({ ...i })),
      },
    ]);
  };

  const activeNavItem = NAV_ITEMS.find((n) => n.id === activeTab)!;

  return (
    <div className="min-h-screen flex bg-slate-50 text-slate-900">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:w-64 lg:flex-col lg:fixed lg:inset-y-0 bg-white border-r border-slate-200">
        <div className="px-6 py-5 border-b border-slate-100">
          <div className="text-lg font-bold tracking-tight text-slate-900">FORM Studio</div>
          <div className="text-xs text-slate-500 mt-0.5">Phân tích Kinh doanh</div>
        </div>

        <nav className="flex-1 px-3 py-4 space-y-1" aria-label="Danh mục phân tích">
          {NAV_ITEMS.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left transition-colors ${
                  active
                    ? 'bg-slate-900 text-white'
                    : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                <div className="min-w-0">
                  <div className="text-sm font-medium leading-tight truncate">{item.label}</div>
                  <div
                    className={`text-[11px] leading-tight mt-0.5 truncate ${
                      active ? 'text-slate-300' : 'text-slate-400'
                    }`}
                  >
                    {item.subtitle}
                  </div>
                </div>
              </button>
            );
          })}
        </nav>

        <div className="px-5 py-4 border-t border-slate-100 text-[11px] text-slate-500 space-y-1">
          <div className="font-medium text-slate-700">Phạm vi dữ liệu</div>
          <div>
            {dataset
              ? `${dataset.invoices.length} hóa đơn · ${dataset.customers.length} khách hàng`
              : 'Đang nạp các bảng...'}
          </div>
        </div>
      </aside>

      {/* Mobile Navigation Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-50 lg:hidden flex">
          <div
            className="fixed inset-0 bg-slate-900/40"
            onClick={() => setMobileNavOpen(false)}
            aria-hidden="true"
          />
          <aside className="relative w-64 max-w-full bg-white h-full border-r border-slate-200 flex flex-col z-10">
            <div className="px-5 py-4 border-b border-slate-100 flex items-center justify-between">
              <span className="text-base font-bold text-slate-900">FORM Studio</span>
              <button
                type="button"
                aria-label="Đóng menu điều hướng"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 p-3 space-y-1">
              {NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2.5 rounded-lg text-left ${
                      active ? 'bg-slate-900 text-white' : 'text-slate-700 hover:bg-slate-100'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                    <span className="text-sm font-medium">{item.label}</span>
                  </button>
                );
              })}
            </nav>
          </aside>
        </div>
      )}

      {/* Main Content Shell */}
      <div className="flex-1 lg:pl-64 flex flex-col min-w-0">
        {/* Clean Top Header */}
        <header className="bg-white border-b border-slate-200 px-6 py-4 flex items-center justify-between gap-6 sticky top-0 z-30">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              aria-label="Mở menu điều hướng"
              onClick={() => setMobileNavOpen(true)}
              className="lg:hidden p-2 -ml-2 text-slate-600 hover:text-slate-900"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-baseline gap-2 min-w-0">
              <span className="hidden sm:inline text-sm text-slate-400 whitespace-nowrap">
                FORM Studio /
              </span>
              <h1 className="text-base sm:text-lg font-bold tracking-tight text-slate-900 whitespace-nowrap truncate">
                {activeNavItem.label}
              </h1>
            </div>
          </div>

          <div className="hidden lg:block text-xs text-slate-500 truncate">
            {activeNavItem.subtitle}
          </div>

          <div className="shrink-0">
            <button
              type="button"
              onClick={handleExportFullReport}
              disabled={!analytics}
              className="px-3.5 sm:px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 transition-colors disabled:opacity-40 whitespace-nowrap shrink-0"
            >
              Xuất <span className="hidden sm:inline">báo cáo </span>Excel
            </button>
          </div>
        </header>

        {/* Global Interactive Filter Toolbar */}
        {dataset && (
          <div className="bg-white border-b border-slate-200 px-6 py-3">
            <div className="flex flex-wrap items-center gap-3">
              <div className="flex items-center gap-1.5 text-xs">
                <label htmlFor="filter-date-start" className="text-slate-500 font-medium">
                  Từ
                </label>
                <input
                  id="filter-date-start"
                  type="date"
                  value={filters.dateStart}
                  onChange={(e) => setFilters((f) => ({ ...f, dateStart: e.target.value }))}
                  className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-xs text-slate-800"
                />
              </div>

              <div className="flex items-center gap-1.5 text-xs">
                <label htmlFor="filter-date-end" className="text-slate-500 font-medium">
                  Đến
                </label>
                <input
                  id="filter-date-end"
                  type="date"
                  value={filters.dateEnd}
                  onChange={(e) => setFilters((f) => ({ ...f, dateEnd: e.target.value }))}
                  className="px-2.5 py-1.5 bg-white border border-slate-300 rounded-lg font-mono text-xs text-slate-800"
                />
              </div>

              <select
                aria-label="Lọc theo Kênh bán"
                value={filters.channel}
                onChange={(e) => setFilters((f) => ({ ...f, channel: e.target.value }))}
                className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-800"
              >
                <option value="All">Tất cả kênh bán</option>
                {filterOptions.channels.map((ch) => (
                  <option key={ch} value={ch}>
                    {ch}
                  </option>
                ))}
              </select>

              <select
                aria-label="Lọc theo Nhóm sản phẩm"
                value={filters.category}
                onChange={(e) => setFilters((f) => ({ ...f, category: e.target.value }))}
                className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-800"
              >
                <option value="All">Tất cả nhóm hàng</option>
                {filterOptions.categories.map((cat) => (
                  <option key={cat} value={cat}>
                    {cat}
                  </option>
                ))}
              </select>

              <select
                aria-label="Lọc theo Khu vực"
                value={filters.area}
                onChange={(e) => setFilters((f) => ({ ...f, area: e.target.value }))}
                className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-800"
              >
                <option value="All">Tất cả khu vực</option>
                {filterOptions.areas.map((ar) => (
                  <option key={ar} value={ar}>
                    {ar}
                  </option>
                ))}
              </select>

              <select
                aria-label="Lọc theo Nhân viên"
                value={filters.seller}
                onChange={(e) => setFilters((f) => ({ ...f, seller: e.target.value }))}
                className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-800"
              >
                <option value="All">Tất cả nhân viên</option>
                {filterOptions.sellers.map((sel) => (
                  <option key={sel} value={sel}>
                    {sel}
                  </option>
                ))}
              </select>

              <input
                type="search"
                aria-label="Tìm hóa đơn, SKU hoặc khách hàng"
                placeholder="Tìm SKU, mã HĐ, khách..."
                value={filters.search}
                onChange={(e) => setFilters((f) => ({ ...f, search: e.target.value }))}
                className="px-3 py-1.5 bg-white border border-slate-300 rounded-lg text-xs text-slate-800 w-44"
              />

              <div className="flex items-center gap-1 p-0.5 bg-slate-100 rounded-lg" role="group" aria-label="Lọc trạng thái hóa đơn">
                {(['ALL', 'COMPLETED', 'RETURNED'] as const).map((st) => (
                  <button
                    key={st}
                    type="button"
                    onClick={() => setFilters((f) => ({ ...f, status: st }))}
                    className={`px-2.5 py-1 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                      filters.status === st
                        ? 'bg-white text-slate-900 shadow-xs'
                        : 'text-slate-600 hover:text-slate-900'
                    }`}
                  >
                    {st === 'ALL' ? 'Tất cả' : st === 'COMPLETED' ? 'Thành công' : 'Hoàn trả'}
                  </button>
                ))}
              </div>

              {hasActiveFilters && defaultFilters && (
                <button
                  type="button"
                  onClick={() => setFilters(defaultFilters)}
                  className="inline-flex items-center gap-1 px-2.5 py-1.5 text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
                >
                  <RotateCcw className="w-3 h-3" aria-hidden="true" />
                  Đặt lại bộ lọc
                </button>
              )}
            </div>
          </div>
        )}

        {/* Main Workspace Canvas */}
        <main className="flex-1 p-6 max-w-7xl w-full mx-auto">
          {loading && (
            <div className="space-y-4" aria-busy="true" aria-label="Đang nạp dữ liệu phân tích">
              <div className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
                {[1, 2, 3, 4].map((n) => (
                  <div key={n} className="h-28 bg-white border border-slate-200 rounded-xl animate-pulse" />
                ))}
              </div>
              <div className="h-72 bg-white border border-slate-200 rounded-xl animate-pulse" />
            </div>
          )}

          {loadError && !loading && (
            <div className="bg-white border border-red-200 rounded-xl p-6 text-sm text-red-800 space-y-3">
              <div className="font-semibold">Không thể tải bộ dữ liệu kinh doanh</div>
              <p>{loadError}</p>
              <button
                type="button"
                onClick={() => void loadInitial()}
                className="px-4 py-2 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800"
              >
                Thử tải lại dữ liệu
              </button>
            </div>
          )}

          {!loading && !loadError && dataset && analytics && (
            <>
              {analytics.scope.invoices.length === 0 && activeTab !== 'data' ? (
                <div className="bg-white border border-slate-200 rounded-xl p-10 text-center space-y-3">
                  <h2 className="text-base font-semibold text-slate-900">
                    Không có hóa đơn nào khớp với bộ lọc hiện tại
                  </h2>
                  <p className="text-xs text-slate-500 max-w-md mx-auto">
                    Hãy mở rộng khoảng thời gian hoặc đặt lại các bộ lọc kênh bán, nhóm hàng và khu vực.
                  </p>
                  {defaultFilters && (
                    <button
                      type="button"
                      onClick={() => setFilters(defaultFilters)}
                      className="px-4 py-2 text-xs font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700"
                    >
                      Đặt lại tất cả bộ lọc
                    </button>
                  )}
                </div>
              ) : (
                <>
                  {activeTab === 'overview' && (
                    <OverviewView
                      kpis={analytics.kpis}
                      channels={analytics.channels}
                      monthly={analytics.monthly}
                      products={analytics.products}
                      narratives={analytics.narratives}
                      onNavigateTab={(t) => setActiveTab(t as NavTab)}
                    />
                  )}
                  {activeTab === 'sales' && (
                    <SalesView
                      channels={analytics.channels}
                      areas={analytics.areas}
                      sellers={analytics.sellers}
                      paymentMix={analytics.paymentMix}
                      reconciliation={analytics.reconciliation}
                    />
                  )}
                  {activeTab === 'profitability' && (
                    <ProfitabilityView
                      kpis={analytics.kpis}
                      channels={analytics.channels}
                      products={analytics.products}
                      unitConfig={unitConfig}
                      onChangeUnitConfig={setUnitConfig}
                    />
                  )}
                  {activeTab === 'rfm' && <RfmView rows={analytics.rfm} />}
                  {activeTab === 'products' && (
                    <MbaView
                      dataset={dataset}
                      basketKpis={analytics.basketKpis}
                      rules={analytics.rules}
                      products={analytics.products}
                      minSupport={mbaThresholds.minSupport}
                      minConfidence={mbaThresholds.minConfidence}
                      onChangeThresholds={(minSupport, minConfidence) =>
                        setMbaThresholds({ minSupport, minConfidence })
                      }
                    />
                  )}
                  {activeTab === 'data' && (
                    <DataCenterView
                      dataset={dataset}
                      filteredInvoices={analytics.scope.invoices}
                      qualityChecks={analytics.qualityChecks}
                      uploadMessage={uploadMessage}
                      uploadError={uploadError}
                      onUploadFiles={(fl) => void handleUploadFiles(fl)}
                      onRestoreDefault={() => void loadInitial()}
                    />
                  )}
                </>
              )}
            </>
          )}
        </main>
      </div>
    </div>
  );
}
