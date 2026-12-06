import type {
  ChannelMetric,
  ExecutiveKpis,
  ProductPerformance,
  UnitEconomicsConfig,
} from '../types/bi';
import { formatCompactVnd, formatInt, formatPct, formatVnd } from '../utils/format';
import { KpiCard } from './KpiCard';

interface ProfitabilityViewProps {
  kpis: ExecutiveKpis;
  channels: ChannelMetric[];
  products: ProductPerformance[];
  unitConfig: UnitEconomicsConfig;
  onChangeUnitConfig: (next: UnitEconomicsConfig) => void;
}

export function ProfitabilityView({
  kpis,
  channels,
  products,
  unitConfig,
  onChangeUnitConfig,
}: ProfitabilityViewProps) {
  const waterfallSteps = [
    { label: 'Tổng giá trị giao dịch gộp (GMV)', amount: kpis.gmv, type: 'base' as const },
    { label: 'Doanh thu đơn hoàn trả bị trừ', amount: -kpis.returnedRevenue, type: 'deduct' as const },
    { label: 'Doanh thu thuần thực nhận (Sổ cái)', amount: kpis.netRevenue, type: 'subtotal' as const },
    { label: 'Giá vốn hàng bán (COGS)', amount: -kpis.cogs, type: 'deduct' as const },
    { label: 'Lợi nhuận gộp (Sổ cái)', amount: kpis.grossProfit, type: 'subtotal' as const },
    {
      label: `Phí sàn TMĐT ước tính (${unitConfig.platformFeePct.toFixed(1)}%)`,
      amount: -kpis.platformFee,
      type: 'model' as const,
    },
    {
      label: `Hoa hồng KOC / Affiliate (${unitConfig.kocCommissionPct.toFixed(1)}%)`,
      amount: -kpis.kocFee,
      type: 'model' as const,
    },
    {
      label: `Phí vận chuyển hoàn (${formatVnd(unitConfig.returnShippingFee)}/đơn)`,
      amount: -kpis.returnShippingCost,
      type: 'model' as const,
    },
    {
      label: 'Lợi nhuận ròng ước tính (Mô hình)',
      amount: kpis.estimatedNetProfit,
      type: 'final' as const,
    },
  ];

  const maxWaterfall = Math.max(kpis.gmv, 1);

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Lợi nhuận gộp"
          value={formatCompactVnd(kpis.grossProfit)}
          tone="positive"
          subline={`Biên gộp ${formatPct(kpis.grossMarginPct)} trên ${formatCompactVnd(kpis.netRevenue)} thực nhận`}
          sourceNote="Sổ cái thực tế"
        />
        <KpiCard
          label="Giá vốn (Đơn thành công)"
          value={formatCompactVnd(kpis.cogs)}
          subline={`${formatInt(kpis.unitsSold)} sản phẩm giao thành công`}
          sourceNote="Sổ cái thực tế"
        />
        <KpiCard
          label="Chi phí biến đổi ước tính"
          value={formatCompactVnd(kpis.platformFee + kpis.kocFee + kpis.returnShippingCost)}
          tone="warning"
          subline={`Sàn ${formatCompactVnd(kpis.platformFee)} · KOC ${formatCompactVnd(kpis.kocFee)} · Ship hoàn ${formatCompactVnd(kpis.returnShippingCost)}`}
          sourceNote="Giả định mô hình"
        />
        <KpiCard
          label="Lợi nhuận ròng ước tính"
          value={`${formatCompactVnd(kpis.estimatedNetProfit)} (${formatPct(kpis.estimatedNetMarginPct)})`}
          tone={kpis.estimatedNetProfit >= 0 ? 'positive' : 'critical'}
          subline={
            unitConfig.onlineChannelsOnly
              ? 'Áp dụng phí sàn & KOC cho TikTok, Shopee, Instagram'
              : 'Áp dụng phí đồng nhất cho mọi kênh bán'
          }
          sourceNote="Giả định mô hình"
        />
      </section>

      {/* Interactive Fee Assumption Controls + Waterfall */}
      <section className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <div className="xl:col-span-5 bg-white border border-slate-200 rounded-xl p-5 space-y-5">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Tham số Giả định Kinh tế Đơn vị
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Phí sàn, hoa hồng KOC và cước hoàn 2 chiều không có cột riêng trong file xuất KiotViet. Điều chỉnh thanh trượt bên dưới để mô phỏng độ nhạy lợi nhuận.
            </p>
          </div>

          <div className="space-y-4">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="platform-fee-slider" className="font-medium text-slate-700">
                  Phí sàn Thương mại điện tử (%)
                </label>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {unitConfig.platformFeePct.toFixed(1)}%
                </span>
              </div>
              <input
                id="platform-fee-slider"
                type="range"
                min={0}
                max={20}
                step={0.5}
                value={unitConfig.platformFeePct}
                onChange={(e) =>
                  onChangeUnitConfig({ ...unitConfig, platformFeePct: Number(e.target.value) })
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="koc-fee-slider" className="font-medium text-slate-700">
                  Hoa hồng KOC / Livestream (%)
                </label>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {unitConfig.kocCommissionPct.toFixed(1)}%
                </span>
              </div>
              <input
                id="koc-fee-slider"
                type="range"
                min={0}
                max={35}
                step={0.5}
                value={unitConfig.kocCommissionPct}
                onChange={(e) =>
                  onChangeUnitConfig({ ...unitConfig, kocCommissionPct: Number(e.target.value) })
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>

            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="return-ship-slider" className="font-medium text-slate-700">
                  Phí vận chuyển hoàn 2 chiều (mỗi đơn hoàn)
                </label>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {formatVnd(unitConfig.returnShippingFee)}
                </span>
              </div>
              <input
                id="return-ship-slider"
                type="range"
                min={0}
                max={60000}
                step={5000}
                value={unitConfig.returnShippingFee}
                onChange={(e) =>
                  onChangeUnitConfig({ ...unitConfig, returnShippingFee: Number(e.target.value) })
                }
                className="w-full accent-blue-600 cursor-pointer"
              />
            </div>

            <div className="pt-2 border-t border-slate-100 flex items-center justify-between gap-3">
              <div>
                <div className="text-xs font-medium text-slate-800">
                  Chỉ áp dụng phí sàn & KOC cho kênh Online
                </div>
                <div className="text-[11px] text-slate-500">
                  Loại trừ Cửa hàng Offline khỏi chi phí hoa hồng sàn
                </div>
              </div>
              <button
                type="button"
                role="switch"
                aria-checked={unitConfig.onlineChannelsOnly}
                aria-label="Chỉ áp dụng phí cho kênh Online"
                onClick={() =>
                  onChangeUnitConfig({
                    ...unitConfig,
                    onlineChannelsOnly: !unitConfig.onlineChannelsOnly,
                  })
                }
                className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap shrink-0 ${
                  unitConfig.onlineChannelsOnly
                    ? 'bg-blue-600 text-white border-blue-600'
                    : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
                }`}
              >
                {unitConfig.onlineChannelsOnly ? 'Chỉ kênh Online' : 'Tất cả kênh'}
              </button>
            </div>

            <button
              type="button"
              onClick={() =>
                onChangeUnitConfig({
                  platformFeePct: 7,
                  kocCommissionPct: 18,
                  returnShippingFee: 30000,
                  onlineChannelsOnly: true,
                })
              }
              className="text-xs font-medium text-slate-600 hover:text-slate-900 underline"
            >
              Khôi phục mặc định theo BRD (7% / 18% / 30,000 ₫)
            </button>
          </div>
        </div>

        <div className="xl:col-span-7 bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">
              Thác nước Lợi nhuận: Từ GMV đến Lợi nhuận ròng ước tính
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Phân tách rõ các khoản mục thực tế từ sổ cái và các chi phí biến đổi theo mô hình
            </p>
          </div>

          <div className="space-y-3">
            {waterfallSteps.map((step) => {
              const barPct = Math.min(100, Math.max(2, (Math.abs(step.amount) / maxWaterfall) * 100));
              const isNeg = step.amount < 0;
              const barColor =
                step.type === 'base'
                  ? 'bg-slate-700'
                  : step.type === 'subtotal'
                    ? 'bg-blue-600'
                    : step.type === 'final'
                      ? step.amount >= 0
                        ? 'bg-emerald-600'
                        : 'bg-red-600'
                      : step.type === 'model'
                        ? 'bg-amber-500'
                        : 'bg-red-400';

              return (
                <div key={step.label} className="grid grid-cols-12 items-center gap-3 text-xs">
                  <div className="col-span-5 text-slate-700 font-medium truncate">
                    {step.label}
                  </div>
                  <div className="col-span-4 h-2.5 bg-slate-100 rounded-full overflow-hidden">
                    <div
                      className={`h-full rounded-full ${barColor}`}
                      style={{ width: `${barPct}%` }}
                    />
                  </div>
                  <div
                    className={`col-span-3 text-right font-mono tabular-nums font-medium ${
                      isNeg
                        ? 'text-red-700'
                        : step.type === 'final'
                          ? 'text-emerald-700'
                          : 'text-slate-900'
                    }`}
                  >
                    {step.amount < 0 ? `-${formatVnd(Math.abs(step.amount))}` : formatVnd(step.amount)}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* Channel Margin Comparison */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">
            So sánh Biên lợi nhuận theo Kênh bán
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Biên gộp thực tế (sổ cái) đối chiếu với biên ròng ước tính sau chi phí kênh
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-4">Kênh bán</th>
                <th className="py-2.5 pr-4 text-right">Doanh thu thuần</th>
                <th className="py-2.5 pr-4 text-right">Giá vốn (COGS)</th>
                <th className="py-2.5 pr-4 text-right">Lợi nhuận gộp</th>
                <th className="py-2.5 pr-4 text-right">Biên gộp</th>
                <th className="py-2.5 pr-4 text-right">LN ròng ước tính</th>
                <th className="py-2.5 text-right">Biên ròng UT</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {channels.map((c) => (
                <tr key={c.channel} className="hover:bg-slate-50/80">
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{c.channel}</td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums">{formatVnd(c.netRevenue)}</td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-600">{formatVnd(c.cogs)}</td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-900">{formatVnd(c.grossProfit)}</td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-emerald-700">{formatPct(c.grossMarginPct)}</td>
                  <td
                    className={`py-2.5 pr-4 text-right font-mono tabular-nums font-medium ${
                      c.estimatedNetProfit >= 0 ? 'text-emerald-700' : 'text-red-700'
                    }`}
                  >
                    {formatVnd(c.estimatedNetProfit)}
                  </td>
                  <td
                    className={`py-2.5 text-right font-mono tabular-nums font-medium ${
                      c.estimatedNetMarginPct >= 15
                        ? 'text-emerald-700'
                        : c.estimatedNetMarginPct >= 0
                          ? 'text-amber-700'
                          : 'text-red-700'
                    }`}
                  >
                    {formatPct(c.estimatedNetMarginPct)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* SKU Gross Margin Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">Biên lợi nhuận Đơn vị & Lợi nhuận gộp theo SKU</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Số liệu trực tiếp từ giá bán và giá vốn trong bảng DIM_PRODUCTS
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-4">Mã SKU</th>
                <th className="py-2.5 pr-4">Tên sản phẩm</th>
                <th className="py-2.5 pr-4 text-right">Giá bán</th>
                <th className="py-2.5 pr-4 text-right">Giá vốn</th>
                <th className="py-2.5 pr-4 text-right">Biên đơn vị</th>
                <th className="py-2.5 pr-4 text-right">Số lượng bán</th>
                <th className="py-2.5 text-right">Lợi nhuận gộp thực tế</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => (
                <tr key={p.product_code} className="hover:bg-slate-50/80">
                  <td className="py-2.5 pr-4 font-mono text-xs text-slate-600">{p.product_code}</td>
                  <td className="py-2.5 pr-4 font-medium text-slate-900">{p.product_name}</td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums">{formatVnd(p.sale_price)}</td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-600">{formatVnd(p.cost_price)}</td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-emerald-700">
                    {formatPct(p.unit_margin_pct)}
                  </td>
                  <td className="py-2.5 pr-4 text-right font-mono tabular-nums">{formatInt(p.units_sold)}</td>
                  <td className="py-2.5 text-right font-mono tabular-nums font-medium text-slate-900">
                    {formatVnd(p.gross_profit)}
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
