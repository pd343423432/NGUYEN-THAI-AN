import type {
  CcrNarrative,
  ChannelMetric,
  ExecutiveKpis,
  MonthlyMetric,
  ProductPerformance,
} from '../types/bi';
import { formatCompactVnd, formatInt, formatPct, formatVnd } from '../utils/format';
import { HorizontalBarList, MonthlyRevenueTrendChart } from './Charts';
import { KpiCard } from './KpiCard';

interface OverviewViewProps {
  kpis: ExecutiveKpis;
  channels: ChannelMetric[];
  monthly: MonthlyMetric[];
  products: ProductPerformance[];
  narratives: CcrNarrative[];
  onNavigateTab: (tab: string) => void;
}

export function OverviewView({
  kpis,
  channels,
  monthly,
  products,
  narratives,
  onNavigateTab,
}: OverviewViewProps) {
  const returnTone =
    kpis.returnRatePct >= 18 ? 'critical' : kpis.returnRatePct >= 12 ? 'warning' : 'positive';
  const netMarginTone =
    kpis.estimatedNetMarginPct >= 20
      ? 'positive'
      : kpis.estimatedNetMarginPct >= 10
        ? 'warning'
        : 'critical';

  return (
    <div className="space-y-6">
      {/* Primary KPI Strip */}
      <section aria-label="Chỉ số điều hành chính" className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Doanh thu thuần thực nhận"
          value={formatCompactVnd(kpis.netRevenue)}
          subline={`GMV ${formatVnd(kpis.gmv)} · ${formatInt(kpis.completedInvoices)} hóa đơn thành công`}
          sourceNote="Sổ cái thực tế"
        />
        <KpiCard
          label="Tỷ lệ hoàn & Thất thoát"
          value={formatPct(kpis.returnRatePct)}
          tone={returnTone}
          subline={`${formatInt(kpis.returnedInvoices)}/${formatInt(kpis.totalInvoices)} hóa đơn · ${formatCompactVnd(kpis.returnedRevenue)} hoàn trả`}
          sourceNote="Mục tiêu <12%"
        />
        <KpiCard
          label="Lợi nhuận gộp & Biên gộp"
          value={`${formatCompactVnd(kpis.grossProfit)} (${formatPct(kpis.grossMarginPct)})`}
          tone="positive"
          subline={`Giá vốn ${formatCompactVnd(kpis.cogs)} · AOV ${formatVnd(kpis.aov)}`}
          sourceNote="Sổ cái thực tế"
        />
        <KpiCard
          label="Lợi nhuận ròng ước tính"
          value={`${formatCompactVnd(kpis.estimatedNetProfit)} (${formatPct(kpis.estimatedNetMarginPct)})`}
          tone={netMarginTone}
          subline={`Sau ${formatCompactVnd(kpis.platformFee + kpis.kocFee + kpis.returnShippingCost)} chi phí ước tính`}
          sourceNote="Giả định mô hình"
        />
      </section>

      {/* Main Chart + Channel Mix */}
      <section className="grid grid-cols-1 xl:grid-cols-3 gap-5 items-stretch">
        <div className="xl:col-span-2 bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div className="flex items-baseline justify-between gap-4 mb-4">
            <div>
              <h2 className="text-base font-semibold text-slate-900">
                Xu hướng Doanh thu thuần & Tỷ lệ hoàn theo tháng
              </h2>
              <p className="text-xs text-slate-500 mt-0.5">
                {formatInt(kpis.unitsSold)} sản phẩm bán ròng · {formatInt(kpis.activeCustomers)} khách mua hàng · TB {kpis.avgBasketSize.toFixed(2)} SP/đơn
              </p>
            </div>
            <button
              type="button"
              onClick={() => onNavigateTab('sales')}
              className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap shrink-0"
            >
              Chi tiết kênh bán
            </button>
          </div>
          <MonthlyRevenueTrendChart data={monthly} />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between">
          <div>
            <div className="flex items-baseline justify-between gap-2 mb-4">
              <h2 className="text-base font-semibold text-slate-900">Doanh thu thuần theo Kênh</h2>
              <span className="text-xs text-slate-400">Kèm % hoàn</span>
            </div>
            <HorizontalBarList
              items={channels.map((ch) => ({
                label: ch.channel,
                value: ch.netRevenue,
                secondaryText: `${formatPct(ch.returnRatePct)} hoàn`,
                colorClass: ch.returnRatePct >= 18 ? 'bg-amber-500' : 'bg-blue-600',
              }))}
            />
          </div>
          <div className="pt-4 mt-4 border-t border-slate-100 flex items-center justify-between text-xs text-slate-500">
            <span>Lợi nhuận ròng phụ thuộc giả định phí kênh</span>
            <button
              type="button"
              onClick={() => onNavigateTab('profitability')}
              className="font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
            >
              Chỉnh mô hình
            </button>
          </div>
        </div>
      </section>

      {/* CCR Executive Narratives */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-2 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Nhận định Điều hành & Khuyến nghị Hành động
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Phân tích Bối cảnh · Vấn đề · Hành động giải quyết (CCR) trực tiếp từ phạm vi lọc
            </p>
          </div>
        </div>

        <div className="divide-y divide-slate-100">
          {narratives.map((n) => {
            const labelColor =
              n.severity === 'critical'
                ? 'text-red-700'
                : n.severity === 'warning'
                  ? 'text-amber-700'
                  : n.severity === 'positive'
                    ? 'text-emerald-700'
                    : 'text-blue-700';

            return (
              <article key={n.id} className="py-4 first:pt-1 last:pb-1 grid grid-cols-1 lg:grid-cols-12 gap-3">
                <div className="lg:col-span-3">
                  <h3 className={`text-sm font-semibold ${labelColor}`}>{n.title}</h3>
                </div>
                <div className="lg:col-span-9 grid grid-cols-1 md:grid-cols-3 gap-4 text-xs leading-relaxed">
                  <div>
                    <div className="font-semibold text-slate-700 mb-1">Bối cảnh</div>
                    <p className="text-slate-600">{n.context}</p>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-700 mb-1">Vấn đề trọng tâm</div>
                    <p className="text-slate-600">{n.complication}</p>
                  </div>
                  <div>
                    <div className="font-semibold text-slate-900 mb-1">Hành động khuyến nghị</div>
                    <p className="text-slate-700">{n.resolution}</p>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      </section>

      {/* Top Products Snapshot */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex items-baseline justify-between gap-4 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Sản phẩm dẫn đầu theo Doanh thu thuần</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Chỉ tính hóa đơn thành công · Tồn kho phản ánh số lượng hiện tại trong danh mục
            </p>
          </div>
          <button
            type="button"
            onClick={() => onNavigateTab('products')}
            className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
          >
            Mở Mô phỏng Combo
          </button>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-4">Mã SKU</th>
                <th className="py-2.5 pr-4">Tên sản phẩm</th>
                <th className="py-2.5 pr-4">Nhóm hàng</th>
                <th className="py-2.5 pr-4 text-right">Đã bán</th>
                <th className="py-2.5 pr-4 text-right">Doanh thu thuần</th>
                <th className="py-2.5 pr-4 text-right">Biên gộp</th>
                <th className="py-2.5 text-right">Tồn kho</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.slice(0, 6).map((p) => (
                <tr key={p.product_code} className="hover:bg-slate-50/80 transition-colors">
                  <td className="py-2.5 pr-4 font-mono text-xs text-slate-600 whitespace-nowrap">
                    {p.product_code}
                  </td>
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{p.product_name}</td>
                  <td className="py-2.5 pr-4 text-slate-600 text-xs">{p.category_leaf}</td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-800">
                    {formatInt(p.units_sold)}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-900 font-medium">
                    {formatVnd(p.net_revenue)}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-emerald-700">
                    {formatPct(p.gross_margin_pct)}
                  </td>
                  <td className="py-2.5 text-right font-mono tabular-nums text-slate-700">
                    {formatInt(p.stock_on_hand)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
