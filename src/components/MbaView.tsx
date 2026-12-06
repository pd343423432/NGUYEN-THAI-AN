import { useMemo, useState } from 'react';
import { simulateBundleEconomics } from '../analytics/mba';
import type {
  AssociationRule,
  BasketKpis,
  DatasetBundle,
  ProductPerformance,
} from '../types/bi';
import { formatInt, formatPct, formatVnd } from '../utils/format';
import { KpiCard } from './KpiCard';

interface MbaViewProps {
  dataset: DatasetBundle;
  basketKpis: BasketKpis;
  rules: AssociationRule[];
  products: ProductPerformance[];
  minSupport: number;
  minConfidence: number;
  onChangeThresholds: (minSupport: number, minConfidence: number) => void;
}

export function MbaView({
  dataset,
  basketKpis,
  rules,
  products,
  minSupport,
  minConfidence,
  onChangeThresholds,
}: MbaViewProps) {
  const [selectedSkus, setSelectedSkus] = useState<string[]>([
    'FORM-HOODIE-BLK-M',
    'BEANIE-001',
  ]);
  const [bundlePrice, setBundlePrice] = useState<number>(799000);

  const sim = useMemo(
    () => simulateBundleEconomics(selectedSkus, bundlePrice, dataset),
    [selectedSkus, bundlePrice, dataset]
  );

  const toggleSku = (code: string) => {
    setSelectedSkus((prev) =>
      prev.includes(code) ? prev.filter((c) => c !== code) : [...prev, code]
    );
  };

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Giỏ hàng thành công"
          value={formatInt(basketKpis.completedTransactions)}
          subline="Hóa đơn không hoàn trả dùng để khai phá mua kèm"
        />
        <KpiCard
          label="Tỷ lệ giỏ hàng nhiều món"
          value={formatPct(basketKpis.multiItemRatePct)}
          tone="positive"
          subline={`${formatInt(basketKpis.multiItemBaskets)} hóa đơn có từ 2 SKU trở lên`}
        />
        <KpiCard
          label="Số dòng TB / giỏ hàng"
          value={basketKpis.avgLinesPerBasket.toFixed(2)}
          subline="Trung bình số dòng sản phẩm trên mỗi đơn thành công"
        />
        <KpiCard
          label="Luật kết hợp tìm được"
          value={formatInt(rules.length)}
          subline={`Ngưỡng Support >=${(minSupport * 100).toFixed(1)}% & Confidence >=${(minConfidence * 100).toFixed(0)}%`}
        />
      </section>

      {/* Bundle Margin Simulator */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Mô phỏng Biên lợi nhuận & Tồn kho Combo Thông minh
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Chọn từ 2 SKU trở lên để thử nghiệm giá bán combo nhưng vẫn bảo vệ biên gộp và an toàn tồn kho (BR-RULE-03: tồn tối thiểu &ge; 10)
            </p>
          </div>
          <button
            type="button"
            onClick={() => {
              setSelectedSkus(['FORM-HOODIE-BLK-M', 'BEANIE-001']);
              setBundlePrice(799000);
            }}
            className="text-xs font-medium text-blue-600 hover:text-blue-700 whitespace-nowrap"
          >
            Nạp mẫu Combo Hoodie + Beanie
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
          <div className="lg:col-span-7 space-y-2 max-h-64 overflow-y-auto pr-2">
            {dataset.products.map((p) => {
              const checked = selectedSkus.includes(p.product_code);
              return (
                <label
                  key={p.product_code}
                  className={`flex items-center justify-between gap-3 px-3 py-2 rounded-lg border text-xs cursor-pointer transition-colors ${
                    checked
                      ? 'border-blue-600 bg-blue-50/50 text-slate-900'
                      : 'border-slate-200 hover:bg-slate-50 text-slate-700'
                  }`}
                >
                  <span className="flex items-center gap-2.5 min-w-0">
                    <input
                      type="checkbox"
                      checked={checked}
                      onChange={() => toggleSku(p.product_code)}
                      className="accent-blue-600"
                    />
                    <span className="font-medium truncate">{p.product_name}</span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-500 shrink-0">
                    {formatVnd(p.sale_price)} · tồn {p.stock_on_hand}
                  </span>
                </label>
              );
            })}
          </div>

          <div className="lg:col-span-5 flex flex-col justify-between gap-4 border-t lg:border-t-0 lg:border-l border-slate-100 pt-4 lg:pt-0 lg:pl-6">
            <div>
              <div className="flex justify-between text-xs mb-1.5">
                <label htmlFor="bundle-price-input" className="font-medium text-slate-700">
                  Giá bán Combo đề xuất (VNĐ)
                </label>
                <span className="font-mono tabular-nums font-semibold text-slate-900">
                  {formatVnd(bundlePrice)}
                </span>
              </div>
              <input
                id="bundle-price-input"
                type="number"
                step={10000}
                min={50000}
                value={bundlePrice}
                onChange={(e) => setBundlePrice(Math.max(0, Number(e.target.value)))}
                className="w-full px-3 py-2 text-sm font-mono tabular-nums border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
              />
            </div>

            <dl className="grid grid-cols-2 gap-3 text-xs">
              <div>
                <dt className="text-slate-500">Tổng giá bán lẻ gốc</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-900 text-sm mt-0.5">
                  {formatVnd(sim.retailSum)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Mức giảm cho khách</dt>
                <dd className="font-mono tabular-nums font-semibold text-blue-700 text-sm mt-0.5">
                  {formatPct(sim.discountPct)} ({formatVnd(sim.discountVnd)})
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Tổng giá vốn Combo</dt>
                <dd className="font-mono tabular-nums font-semibold text-slate-800 text-sm mt-0.5">
                  {formatVnd(sim.costSum)}
                </dd>
              </div>
              <div>
                <dt className="text-slate-500">Biên lợi nhuận gộp Combo</dt>
                <dd
                  className={`font-mono tabular-nums font-semibold text-sm mt-0.5 ${
                    sim.grossMarginPct >= 50 ? 'text-emerald-700' : 'text-amber-700'
                  }`}
                >
                  {formatPct(sim.grossMarginPct)} ({formatVnd(sim.grossProfit)})
                </dd>
              </div>
            </dl>

            <div className="pt-3 border-t border-slate-100 text-xs">
              {sim.products.length < 2 ? (
                <span className="text-amber-700 font-medium">Vui lòng chọn ít nhất 2 SKU để mô phỏng combo.</span>
              ) : sim.stockSafe ? (
                <span className="text-emerald-700 font-medium">
                  Đạt chuẩn an toàn tồn kho · SKU thấp nhất còn {formatInt(sim.minStock)} chiếc (yêu cầu &ge; 10).
                </span>
              ) : (
                <span className="text-red-700 font-medium">
                  Cảnh báo tồn kho · SKU thấp nhất chỉ còn {formatInt(sim.minStock)} chiếc.
                </span>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* Association Rules Table */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Luật Kết hợp Apriori (Mua Sản phẩm A &rarr; Kèm Sản phẩm B)
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Xếp hạng theo chỉ số Lift (&gt;1.0 cho thấy khả năng mua kèm cao hơn ngẫu nhiên)
            </p>
          </div>
          <div className="flex flex-wrap items-center gap-4 text-xs">
            <label className="flex items-center gap-2 text-slate-700">
              Min Support:
              <select
                value={minSupport}
                onChange={(e) => onChangeThresholds(Number(e.target.value), minConfidence)}
                className="px-2 py-1 border border-slate-300 rounded-md font-mono"
              >
                <option value={0.01}>1.0%</option>
                <option value={0.015}>1.5%</option>
                <option value={0.02}>2.0%</option>
                <option value={0.03}>3.0%</option>
              </select>
            </label>
            <label className="flex items-center gap-2 text-slate-700">
              Min Confidence:
              <select
                value={minConfidence}
                onChange={(e) => onChangeThresholds(minSupport, Number(e.target.value))}
                className="px-2 py-1 border border-slate-300 rounded-md font-mono"
              >
                <option value={0.05}>5%</option>
                <option value={0.12}>12%</option>
                <option value={0.2}>20%</option>
                <option value={0.3}>30%</option>
              </select>
            </label>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-3">Sản phẩm gốc (Nếu mua)</th>
                <th className="py-2.5 pr-3">Sản phẩm kèm (Thường mua cùng)</th>
                <th className="py-2.5 pr-3 text-right">Số đơn chung</th>
                <th className="py-2.5 pr-3 text-right">Support</th>
                <th className="py-2.5 pr-3 text-right">Confidence</th>
                <th className="py-2.5 pr-3 text-right">Lift</th>
                <th className="py-2.5 text-right">Biên gộp cặp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {rules.slice(0, 20).map((r) => (
                <tr key={r.id} className="hover:bg-slate-50/80">
                  <td className="py-2.5 pr-3 font-medium text-slate-900">{r.antecedentName}</td>
                  <td className="py-2.5 pr-3 text-slate-800">{r.consequentName}</td>
                  <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{r.pairCount}</td>
                  <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{formatPct(r.support * 100)}</td>
                  <td className="py-2.5 pr-3 text-right font-mono tabular-nums">{formatPct(r.confidence * 100)}</td>
                  <td
                    className={`py-2.5 pr-3 text-right font-mono tabular-nums font-semibold ${
                      r.lift >= 1.5 ? 'text-emerald-700' : 'text-slate-900'
                    }`}
                  >
                    {r.lift.toFixed(2)}x
                  </td>
                  <td className="py-2.5 text-right font-mono tabular-nums text-emerald-700">
                    {formatPct(r.combinedMarginPct)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
          {rules.length === 0 && (
            <div className="py-8 text-center text-sm text-slate-500">
              Không có luật kết hợp nào đạt ngưỡng lọc hiện tại. Hãy thử giảm Min Support hoặc Min Confidence.
            </div>
          )}
        </div>
      </section>

      {/* Complete Inventory & Performance Ledger */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">Bảng tổng hợp Tồn kho & Tốc độ bán theo SKU</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Toàn bộ {formatInt(products.length)} mã SKU xếp hạng theo doanh thu thuần trong phạm vi lọc
          </p>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2 pr-3">Mã SKU</th>
                <th className="py-2 pr-3">Sản phẩm</th>
                <th className="py-2 pr-3 text-right">Tồn kho</th>
                <th className="py-2 pr-3 text-right">Đã bán</th>
                <th className="py-2 pr-3 text-right">Đơn vị hoàn</th>
                <th className="py-2 pr-3 text-right">Doanh thu thuần</th>
                <th className="py-2 text-right">Lợi nhuận gộp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {products.map((p) => (
                <tr key={p.product_code} className="hover:bg-slate-50/80">
                  <td className="py-2 pr-3 font-mono text-slate-600">{p.product_code}</td>
                  <td className="py-2 pr-3 font-medium text-slate-900">{p.product_name}</td>
                  <td className="py-2 pr-3 text-right font-mono tabular-nums">{formatInt(p.stock_on_hand)}</td>
                  <td className="py-2 pr-3 text-right font-mono tabular-nums">{formatInt(p.units_sold)}</td>
                  <td className="py-2 pr-3 text-right font-mono tabular-nums text-red-700">{formatInt(p.returned_units)}</td>
                  <td className="py-2 pr-3 text-right font-mono tabular-nums font-medium">{formatVnd(p.net_revenue)}</td>
                  <td className="py-2 text-right font-mono tabular-nums text-emerald-700">{formatVnd(p.gross_profit)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>
    </div>
  );
}
