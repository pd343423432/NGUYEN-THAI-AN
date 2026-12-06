import type {
  AreaMetric,
  ChannelMetric,
  OrderReconciliationSummary,
  SellerMetric,
} from '../types/bi';
import { formatInt, formatPct, formatVnd } from '../utils/format';
import { HorizontalBarList } from './Charts';

interface SalesViewProps {
  channels: ChannelMetric[];
  areas: AreaMetric[];
  sellers: SellerMetric[];
  paymentMix: { method: string; amount: number; sharePct: number }[];
  reconciliation: OrderReconciliationSummary;
}

export function SalesView({
  channels,
  areas,
  sellers,
  paymentMix,
  reconciliation,
}: SalesViewProps) {
  return (
    <div className="space-y-6">
      {/* Channel Matrix */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">Hiệu quả Kinh doanh theo Kênh bán</h2>
          <p className="text-xs text-slate-500 mt-0.5">
            So sánh sản lượng hóa đơn, tỷ lệ hoàn trả, giá trị đơn trung bình (AOV) và lợi nhuận gộp giữa các kênh
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-medium text-slate-500">
                <th className="py-2.5 pr-4">Kênh bán</th>
                <th className="py-2.5 pr-4 text-right">Hóa đơn</th>
                <th className="py-2.5 pr-4 text-right">Đơn hoàn</th>
                <th className="py-2.5 pr-4 text-right">Tỷ lệ hoàn</th>
                <th className="py-2.5 pr-4 text-right">GMV</th>
                <th className="py-2.5 pr-4 text-right">Doanh thu thuần</th>
                <th className="py-2.5 pr-4 text-right">AOV</th>
                <th className="py-2.5 text-right">Lợi nhuận gộp</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {channels.map((c) => {
                const rateClass =
                  c.returnRatePct >= 18
                    ? 'text-red-700 font-semibold'
                    : c.returnRatePct >= 12
                      ? 'text-amber-700 font-medium'
                      : 'text-emerald-700 font-medium';
                return (
                  <tr key={c.channel} className="hover:bg-slate-50/80 transition-colors">
                    <td className="py-2.5 pr-4 font-medium text-slate-900">{c.channel}</td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-700">
                      {formatInt(c.totalInvoices)}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-700">
                      {formatInt(c.returnedInvoices)}
                    </td>
                    <td className={`py-2.5 pr-4 text-right font-mono tabular-nums ${rateClass}`}>
                      {formatPct(c.returnRatePct)}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-600">
                      {formatVnd(c.gmv)}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatVnd(c.netRevenue)}
                    </td>
                    <td className="py-2.5 pr-4 text-right font-mono tabular-nums text-slate-700">
                      {formatVnd(c.aov)}
                    </td>
                    <td className="py-2.5 text-right font-mono tabular-nums text-emerald-700 font-medium">
                      {formatVnd(c.grossProfit)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Geography & Payment Mix */}
      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">Nhu cầu theo Khu vực (Tỉnh/Thành)</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Doanh thu thuần và tỷ lệ hoàn phân bổ theo khu vực đăng ký của khách hàng
            </p>
          </div>
          <HorizontalBarList
            items={areas.map((a) => ({
              label: a.area,
              value: a.netRevenue,
              secondaryText: `${a.activeBuyers}/${a.registeredCustomers} mua · ${formatPct(a.returnRatePct)} hoàn`,
              colorClass: 'bg-slate-800',
            }))}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5 flex flex-col justify-between gap-6">
          <div>
            <div className="mb-4">
              <h2 className="text-base font-semibold text-slate-900">Cơ cấu Phương thức Thanh toán</h2>
              <p className="text-xs text-slate-500 mt-0.5">
                Đối soát chính xác trên các hóa đơn thành công (Chuyển khoản, Tiền mặt, Thẻ)
              </p>
            </div>
            <HorizontalBarList
              items={paymentMix.map((p) => ({
                label: p.method,
                value: p.amount,
                secondaryText: formatPct(p.sharePct),
                colorClass: 'bg-blue-600',
              }))}
            />
          </div>

          <div className="pt-4 border-t border-slate-100">
            <h3 className="text-sm font-semibold text-slate-900 mb-3">Hiệu suất Nhân viên & Chi nhánh</h3>
            <div className="overflow-x-auto">
              <table className="w-full text-left border-collapse text-xs">
                <thead>
                  <tr className="border-b border-slate-200 text-slate-500">
                    <th className="py-2 pr-3">Nhân viên</th>
                    <th className="py-2 pr-3">Chi nhánh / Kênh</th>
                    <th className="py-2 pr-3 text-right">Đơn thành công</th>
                    <th className="py-2 pr-3 text-right">Tỷ lệ hoàn</th>
                    <th className="py-2 text-right">Doanh thu thuần</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-slate-100">
                  {sellers.map((s) => (
                    <tr key={s.seller}>
                      <td className="py-2 pr-3 font-medium text-slate-900">{s.seller}</td>
                      <td className="py-2 pr-3 text-slate-500">{s.branchWorking}</td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums">{s.completedInvoices}</td>
                      <td className="py-2 pr-3 text-right font-mono tabular-nums">{formatPct(s.returnRatePct)}</td>
                      <td className="py-2 text-right font-mono tabular-nums font-medium text-slate-900">
                        {formatVnd(s.netRevenue)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </div>
        </div>
      </section>

      {/* Order-to-Invoice Operational Reconciliation */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-baseline justify-between gap-4 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Đối soát Vận hành Đơn đặt hàng & Hóa đơn
            </h2>
            <p className="text-xs text-slate-500 mt-0.5">
              So sánh trạng thái trong bảng FACT_ORDERS với hóa đơn thực xuất trong FACT_INVOICES
            </p>
          </div>
          <div className="text-xs font-mono tabular-nums text-amber-700 font-medium">
            {formatInt(reconciliation.completedWithoutInvoice)} đơn hoàn thành chưa xuất hóa đơn ·{' '}
            {formatVnd(reconciliation.uninvoicedCompletedValue)} giá trị chưa ghi nhận
          </div>
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 mb-5 py-3 border-y border-slate-100 text-sm">
          <div>
            <div className="text-xs text-slate-500">Tổng đơn đặt hàng</div>
            <div className="text-lg font-mono tabular-nums font-semibold text-slate-900 mt-0.5">
              {formatInt(reconciliation.totalOrders)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Hoàn thành + Đã xuất HĐ</div>
            <div className="text-lg font-mono tabular-nums font-semibold text-emerald-700 mt-0.5">
              {formatInt(reconciliation.completedWithInvoice)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Hoàn thành (Chưa có HĐ)</div>
            <div className="text-lg font-mono tabular-nums font-semibold text-amber-700 mt-0.5">
              {formatInt(reconciliation.completedWithoutInvoice)}
            </div>
          </div>
          <div>
            <div className="text-xs text-slate-500">Đã hủy / Đang xử lý</div>
            <div className="text-lg font-mono tabular-nums font-semibold text-slate-700 mt-0.5">
              {formatInt(reconciliation.cancelledOrders)} / {formatInt(reconciliation.inProgressOrders)}
            </div>
          </div>
        </div>

        {reconciliation.uninvoicedOrders.length > 0 && (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-4">Mã đơn</th>
                  <th className="py-2 pr-4">Thời gian đặt</th>
                  <th className="py-2 pr-4">Kênh bán</th>
                  <th className="py-2 pr-4">Nhân viên</th>
                  <th className="py-2 pr-4">Trạng thái đối soát</th>
                  <th className="py-2 text-right">Giá trị đơn</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {reconciliation.uninvoicedOrders.slice(0, 8).map((o) => (
                  <tr key={o.order_code} className="hover:bg-slate-50/80">
                    <td className="py-2 pr-4 font-mono text-slate-800">{o.order_code}</td>
                    <td className="py-2 pr-4 font-mono tabular-nums text-slate-600">{o.order_time}</td>
                    <td className="py-2 pr-4 text-slate-700">{o.sales_channel}</td>
                    <td className="py-2 pr-4 text-slate-700">{o.seller}</td>
                    <td className="py-2 pr-4 text-amber-700 font-medium">{o.status} (Thiếu hóa đơn)</td>
                    <td className="py-2 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatVnd(o.amount_due)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
