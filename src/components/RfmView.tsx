import { useMemo, useState } from 'react';
import type { CustomerRfmRow, RfmSegmentName } from '../types/bi';
import { downloadCsv, formatInt, formatPct, formatVnd } from '../utils/format';
import { HorizontalBarList } from './Charts';
import { KpiCard } from './KpiCard';

interface RfmViewProps {
  rows: CustomerRfmRow[];
}

const SEGMENT_ORDER: RfmSegmentName[] = [
  'VIP / Champions',
  'Loyal Fans',
  'Potential / Newbies',
  'At-Risk',
  'Reseller Alert',
  'Return-Only',
  'Dormant / Never Ordered',
];

const SEGMENT_LABELS: Record<RfmSegmentName, string> = {
  'VIP / Champions': 'VIP / Khách hàng thân thiết',
  'Loyal Fans': 'Fan trung thành',
  'Potential / Newbies': 'Tiềm năng / Khách mới',
  'At-Risk': 'Có nguy cơ rời bỏ',
  'Reseller Alert': 'Cảnh báo Reseller / Gom hàng',
  'Return-Only': 'Chỉ phát sinh đơn hoàn',
  'Dormant / Never Ordered': 'Chưa từng đặt hàng',
};

export function RfmView({ rows }: RfmViewProps) {
  const [segmentFilter, setSegmentFilter] = useState<string>('ALL');
  const [earlyAccessOnly, setEarlyAccessOnly] = useState(false);
  const [customerSearch, setCustomerSearch] = useState('');

  const summary = useMemo(() => {
    const counts = new Map<RfmSegmentName, { count: number; revenue: number }>();
    for (const seg of SEGMENT_ORDER) counts.set(seg, { count: 0, revenue: 0 });
    for (const r of rows) {
      const cur = counts.get(r.segment) ?? { count: 0, revenue: 0 };
      cur.count += 1;
      cur.revenue += r.monetary;
      counts.set(r.segment, cur);
    }
    const activeCount = rows.filter((r) => r.frequency > 0).length;
    const repeatCount = rows.filter((r) => r.frequency >= 2).length;
    const earlyAccessCount = rows.filter((r) => r.earlyAccessEligible).length;
    const resellerCount = counts.get('Reseller Alert')?.count ?? 0;

    return {
      counts,
      activeCount,
      repeatRatePct: activeCount > 0 ? (repeatCount / activeCount) * 100 : 0,
      earlyAccessCount,
      resellerCount,
    };
  }, [rows]);

  const filteredRows = useMemo(() => {
    const q = customerSearch.trim().toLowerCase();
    return rows.filter((r) => {
      if (segmentFilter !== 'ALL' && r.segment !== segmentFilter) return false;
      if (earlyAccessOnly && !r.earlyAccessEligible) return false;
      if (q) {
        const hit =
          r.customer_code.toLowerCase().includes(q) ||
          r.customer_name.toLowerCase().includes(q) ||
          r.phone.toLowerCase().includes(q) ||
          r.area.toLowerCase().includes(q);
        if (!hit) return false;
      }
      return true;
    });
  }, [rows, segmentFilter, earlyAccessOnly, customerSearch]);

  const handleExportRfm = () => {
    downloadCsv(
      'form_studio_rfm_khach_hang.csv',
      filteredRows.map((r) => ({
        ma_khach_hang: r.customer_code,
        ten_khach_hang: r.customer_name,
        so_dien_thoai: r.phone,
        khu_vuc: r.area,
        phan_khuc: SEGMENT_LABELS[r.segment],
        du_dieu_kien_early_access: r.earlyAccessEligible ? 'Có' : 'Không',
        recency_ngay: r.recencyDays ?? '',
        frequency_don: r.frequency,
        monetary_vnd: r.monetary,
        so_don_hoan: r.returnedCount,
        ty_le_hoan_pct: r.returnRatePct.toFixed(1),
        diem_r: r.rScore,
        diem_f: r.fScore,
        diem_m: r.mScore,
        ly_do_reseller: r.resellerReason,
      }))
    );
  };

  return (
    <div className="space-y-6">
      <section className="grid grid-cols-1 sm:grid-cols-2 xl:grid-cols-4 gap-4">
        <KpiCard
          label="Khách hàng chi tiêu thực"
          value={formatInt(summary.activeCount)}
          subline={`Trong tổng số ${formatInt(rows.length)} hồ sơ ở bảng DIM_CUSTOMERS`}
        />
        <KpiCard
          label="Tỷ lệ mua lặp lại"
          value={formatPct(summary.repeatRatePct)}
          tone="positive"
          subline="Khách có từ 2 hóa đơn thành công trở lên"
        />
        <KpiCard
          label="Đủ điều kiện Early Access"
          value={formatInt(summary.earlyAccessCount)}
          tone="positive"
          subline="Nhóm VIP & Fan trung thành vượt qua bộ lọc Reseller"
        />
        <KpiCard
          label="Cảnh báo Reseller / Gom hàng"
          value={formatInt(summary.resellerCount)}
          tone={summary.resellerCount > 0 ? 'warning' : 'neutral'}
          subline="Gom nhiều áo Hoodie cùng đơn hoặc mua sỉ 0% phụ kiện"
        />
      </section>

      <section className="grid grid-cols-1 lg:grid-cols-2 gap-5">
        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">Số lượng Khách hàng theo Phân khúc</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Bao phủ 100% khách hàng đã đăng ký gồm cả nhóm chỉ hoàn đơn và chưa từng đặt hàng
            </p>
          </div>
          <HorizontalBarList
            formatValue={(v) => `${formatInt(v)} khách`}
            items={SEGMENT_ORDER.map((seg) => ({
              label: SEGMENT_LABELS[seg],
              value: summary.counts.get(seg)?.count ?? 0,
              colorClass:
                seg === 'VIP / Champions'
                  ? 'bg-emerald-600'
                  : seg === 'Reseller Alert'
                    ? 'bg-amber-500'
                    : seg === 'Dormant / Never Ordered' || seg === 'Return-Only'
                      ? 'bg-slate-400'
                      : 'bg-blue-600',
            }))}
          />
        </div>

        <div className="bg-white border border-slate-200 rounded-xl p-5">
          <div className="mb-4">
            <h2 className="text-base font-semibold text-slate-900">Doanh thu thuần theo Phân khúc RFM</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Tổng chi tiêu từ các hóa đơn thành công do từng nhóm khách đóng góp
            </p>
          </div>
          <HorizontalBarList
            items={SEGMENT_ORDER.filter((s) => (summary.counts.get(s)?.revenue ?? 0) > 0).map((seg) => ({
              label: SEGMENT_LABELS[seg],
              value: summary.counts.get(seg)?.revenue ?? 0,
              secondaryText: `${summary.counts.get(seg)?.count ?? 0} khách`,
              colorClass: seg === 'VIP / Champions' ? 'bg-emerald-600' : 'bg-blue-600',
            }))}
          />
        </div>
      </section>

      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">Danh bạ Khách hàng & Điểm RFM</h2>
            <p className="text-xs text-slate-500 mt-0.5">
              Đang hiển thị {formatInt(filteredRows.length)} / {formatInt(rows.length)} khách hàng
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <input
              type="search"
              value={customerSearch}
              onChange={(e) => setCustomerSearch(e.target.value)}
              placeholder="Tìm tên, mã KH, SĐT, khu vực..."
              aria-label="Tìm kiếm khách hàng"
              className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500 w-56"
            />
            <select
              aria-label="Lọc theo phân khúc RFM"
              value={segmentFilter}
              onChange={(e) => setSegmentFilter(e.target.value)}
              className="px-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:ring-2 focus:ring-blue-500"
            >
              <option value="ALL">Tất cả phân khúc</option>
              {SEGMENT_ORDER.map((seg) => (
                <option key={seg} value={seg}>
                  {SEGMENT_LABELS[seg]}
                </option>
              ))}
            </select>
            <button
              type="button"
              onClick={() => setEarlyAccessOnly((v) => !v)}
              className={`px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap ${
                earlyAccessOnly
                  ? 'bg-emerald-600 text-white border-emerald-600'
                  : 'bg-white text-slate-700 border-slate-300 hover:bg-slate-50'
              }`}
            >
              Chỉ lọc Early Access
            </button>
            <button
              type="button"
              onClick={handleExportRfm}
              disabled={filteredRows.length === 0}
              className="px-3 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
            >
              Xuất CSV ({formatInt(filteredRows.length)})
            </button>
          </div>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-3">Khách hàng</th>
                <th className="py-2.5 pr-3">Khu vực</th>
                <th className="py-2.5 pr-3">Phân khúc</th>
                <th className="py-2.5 pr-3 text-right">Recency</th>
                <th className="py-2.5 pr-3 text-right">Số đơn (F)</th>
                <th className="py-2.5 pr-3 text-right">Chi tiêu (M)</th>
                <th className="py-2.5 pr-3 text-right">Tỷ lệ hoàn</th>
                <th className="py-2.5 pr-3 text-right">Điểm RFM</th>
                <th className="py-2.5">Quyền lợi CRM / Cảnh báo</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {filteredRows.slice(0, 60).map((r) => {
                const segTone =
                  r.segment === 'VIP / Champions'
                    ? 'text-emerald-700 font-semibold'
                    : r.segment === 'Reseller Alert' || r.segment === 'At-Risk'
                      ? 'text-amber-700 font-semibold'
                      : r.segment === 'Return-Only'
                        ? 'text-red-700 font-medium'
                        : 'text-slate-700 font-medium';
                return (
                  <tr key={r.customer_code} className="hover:bg-slate-50/80">
                    <td className="py-2.5 pr-3">
                      <div className="font-medium text-slate-900">{r.customer_name}</div>
                      <div className="font-mono text-[11px] text-slate-400">
                        {r.customer_code} · {r.phone}
                      </div>
                    </td>
                    <td className="py-2.5 pr-3 text-slate-600">{r.area}</td>
                    <td className={`py-2.5 pr-3 ${segTone}`}>{SEGMENT_LABELS[r.segment]}</td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-700">
                      {r.recencyDays !== null ? `${r.recencyDays} ngày` : '—'}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-800">
                      {r.frequency}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatVnd(r.monetary)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-600">
                      {formatPct(r.returnRatePct, 0)}
                    </td>
                    <td className="py-2.5 pr-3 text-right font-mono tabular-nums text-slate-700">
                      {r.frequency > 0 ? `${r.rScore}-${r.fScore}-${r.mScore}` : '—'}
                    </td>
                    <td className="py-2.5 text-slate-600">
                      {r.resellerReason ? (
                        <span className="text-amber-700">{r.resellerReason}</span>
                      ) : r.earlyAccessEligible ? (
                        <span className="text-emerald-700 font-medium">Đủ điều kiện Early Access</span>
                      ) : (
                        <span className="text-slate-400">Tiêu chuẩn</span>
                      )}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
          {filteredRows.length === 0 && (
            <div className="py-10 text-center text-sm text-slate-500">
              Không tìm thấy khách hàng nào khớp với bộ lọc phân khúc hoặc từ khóa hiện tại.
            </div>
          )}
        </div>
      </section>
    </div>
  );
}
