import { useState, type ChangeEvent } from 'react';
import { Upload, RotateCcw, Download } from 'lucide-react';
import type { DataQualityCheck, DatasetBundle, FactInvoice } from '../types/bi';
import { downloadCsv, formatInt, formatVnd } from '../utils/format';

interface DataCenterViewProps {
  dataset: DatasetBundle;
  filteredInvoices: FactInvoice[];
  qualityChecks: DataQualityCheck[];
  uploadMessage: string | null;
  uploadError: string | null;
  onUploadFiles: (files: FileList) => void;
  onRestoreDefault: () => void;
}

type PreviewTableKey = 'invoices' | 'orders' | 'products' | 'customers';

export function DataCenterView({
  dataset,
  filteredInvoices,
  qualityChecks,
  uploadMessage,
  uploadError,
  onUploadFiles,
  onRestoreDefault,
}: DataCenterViewProps) {
  const [previewTable, setPreviewTable] = useState<PreviewTableKey>('invoices');

  const handleFileChange = (e: ChangeEvent<HTMLInputElement>) => {
    if (e.target.files && e.target.files.length > 0) {
      onUploadFiles(e.target.files);
      e.target.value = '';
    }
  };

  return (
    <div className="space-y-6">
      {/* Upload & Dataset Source Panel */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <h2 className="text-base font-semibold text-slate-900">
              Nạp Dữ liệu & Kiểm định Chuẩn hóa
            </h2>
            <p className="text-xs text-slate-500 mt-1">
              Nguồn hiện tại: <span className="font-medium text-slate-700">{dataset.sourceLabel}</span> ·{' '}
              {formatInt(dataset.customers.length)} khách hàng · {formatInt(dataset.products.length)} SKU ·{' '}
              {formatInt(dataset.orders.length)} đơn hàng · {formatInt(dataset.invoices.length)} hóa đơn
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-2.5">
            <label className="inline-flex items-center gap-2 px-4 py-2 text-xs font-medium bg-blue-600 text-white rounded-lg hover:bg-blue-700 cursor-pointer transition-colors whitespace-nowrap">
              <Upload className="w-3.5 h-3.5" aria-hidden="true" />
              Tải lên CSV / Excel (.xlsx)
              <input
                type="file"
                multiple
                accept=".csv,.xlsx,.xls"
                onChange={handleFileChange}
                className="sr-only"
              />
            </label>
            <button
              type="button"
              onClick={onRestoreDefault}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium bg-white text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50 transition-colors whitespace-nowrap"
            >
              <RotateCcw className="w-3.5 h-3.5" aria-hidden="true" />
              Khôi phục dữ liệu gốc
            </button>
          </div>
        </div>

        {uploadMessage && (
          <div className="mt-4 px-4 py-2.5 rounded-lg bg-emerald-50 border border-emerald-200 text-xs text-emerald-800">
            {uploadMessage}
          </div>
        )}
        {uploadError && (
          <div className="mt-4 px-4 py-2.5 rounded-lg bg-red-50 border border-red-200 text-xs text-red-800">
            {uploadError}
          </div>
        )}
      </section>

      {/* Automated Data Quality Audit */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="mb-4">
          <h2 className="text-base font-semibold text-slate-900">
            Kiểm định Chất lượng & Đối soát Dữ liệu Tự động
          </h2>
          <p className="text-xs text-slate-500 mt-0.5">
            Kiểm tra trực tiếp trên các bảng đang nạp mà không tự ý sửa đổi dữ liệu gốc
          </p>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full text-left border-collapse text-xs">
            <thead>
              <tr className="border-b border-slate-200 text-slate-500">
                <th className="py-2.5 pr-4">Hạng mục kiểm tra</th>
                <th className="py-2.5 pr-4">Nhóm</th>
                <th className="py-2.5 pr-4">Trạng thái</th>
                <th className="py-2.5 pr-4">Kết quả đo</th>
                <th className="py-2.5">Diễn giải chi tiết</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-slate-100">
              {qualityChecks.map((chk) => {
                const statusClass =
                  chk.status === 'PASS'
                    ? 'text-emerald-700 font-semibold'
                    : chk.status === 'WARN'
                      ? 'text-amber-700 font-semibold'
                      : 'text-blue-700 font-semibold';
                return (
                  <tr key={chk.checkName} className="hover:bg-slate-50/80">
                    <td className="py-2.5 pr-4 font-medium text-slate-900">{chk.checkName}</td>
                    <td className="py-2.5 pr-4 text-slate-600">{chk.category}</td>
                    <td className={`py-2.5 pr-4 font-mono ${statusClass}`}>{chk.status}</td>
                    <td className="py-2.5 pr-4 font-mono tabular-nums text-slate-800">
                      {chk.metricValue}
                    </td>
                    <td className="py-2.5 text-slate-600">{chk.detail}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </section>

      {/* Interactive Table Preview & Filtered CSV Export */}
      <section className="bg-white border border-slate-200 rounded-xl p-5">
        <div className="flex flex-wrap items-center justify-between gap-4 mb-4">
          <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg">
            {(
              [
                ['invoices', `Hóa đơn đã lọc (${filteredInvoices.length})`],
                ['orders', `Đơn hàng (${dataset.orders.length})`],
                ['products', `Sản phẩm (${dataset.products.length})`],
                ['customers', `Khách hàng (${dataset.customers.length})`],
              ] as [PreviewTableKey, string][]
            ).map(([key, label]) => (
              <button
                key={key}
                type="button"
                onClick={() => setPreviewTable(key)}
                className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  previewTable === key
                    ? 'bg-white text-slate-900 shadow-xs'
                    : 'text-slate-600 hover:text-slate-900'
                }`}
              >
                {label}
              </button>
            ))}
          </div>

          <button
            type="button"
            onClick={() =>
              downloadCsv(
                'form_studio_hoa_don_da_loc.csv',
                filteredInvoices.map((i) => ({ ...i }))
              )
            }
            disabled={filteredInvoices.length === 0}
            className="inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium bg-slate-900 text-white rounded-lg hover:bg-slate-800 disabled:opacity-40 whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" aria-hidden="true" />
            Tải CSV Hóa đơn đã lọc
          </button>
        </div>

        <div className="overflow-x-auto">
          {previewTable === 'invoices' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Mã HĐ</th>
                  <th className="py-2 pr-3">Thời gian</th>
                  <th className="py-2 pr-3">Kênh bán</th>
                  <th className="py-2 pr-3">Nhân viên</th>
                  <th className="py-2 pr-3">Khách hàng</th>
                  <th className="py-2 pr-3">Trạng thái</th>
                  <th className="py-2 text-right">Tổng tiền</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {filteredInvoices.slice(0, 25).map((inv) => (
                  <tr key={inv.invoice_code} className="hover:bg-slate-50/80">
                    <td className="py-2 pr-3 font-mono text-slate-800">{inv.invoice_code}</td>
                    <td className="py-2 pr-3 font-mono tabular-nums text-slate-600">{inv.invoice_time}</td>
                    <td className="py-2 pr-3 text-slate-800">{inv.sales_channel}</td>
                    <td className="py-2 pr-3 text-slate-700">{inv.seller}</td>
                    <td className="py-2 pr-3 font-mono text-slate-600">{inv.customer_code}</td>
                    <td
                      className={`py-2 pr-3 font-mono font-medium ${
                        inv.is_returned === 1 ? 'text-red-700' : 'text-emerald-700'
                      }`}
                    >
                      {inv.order_status}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatVnd(inv.total_amount)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {previewTable === 'orders' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Mã đơn</th>
                  <th className="py-2 pr-3">Thời gian</th>
                  <th className="py-2 pr-3">Kênh bán</th>
                  <th className="py-2 pr-3">Trạng thái</th>
                  <th className="py-2 pr-3">Mã hóa đơn</th>
                  <th className="py-2 text-right">Khách phải trả</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.orders.slice(0, 25).map((o) => (
                  <tr key={o.order_code} className="hover:bg-slate-50/80">
                    <td className="py-2 pr-3 font-mono text-slate-800">{o.order_code}</td>
                    <td className="py-2 pr-3 font-mono tabular-nums text-slate-600">{o.order_time}</td>
                    <td className="py-2 pr-3 text-slate-800">{o.sales_channel}</td>
                    <td className="py-2 pr-3 text-slate-700">{o.status}</td>
                    <td className="py-2 pr-3 font-mono text-slate-600">
                      {o.invoice_code || <span className="text-amber-700">TRỐNG</span>}
                    </td>
                    <td className="py-2 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatVnd(o.amount_due)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {previewTable === 'products' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Mã SKU</th>
                  <th className="py-2 pr-3">Tên sản phẩm</th>
                  <th className="py-2 pr-3">Nhóm hàng</th>
                  <th className="py-2 pr-3 text-right">Giá bán</th>
                  <th className="py-2 pr-3 text-right">Giá vốn</th>
                  <th className="py-2 text-right">Tồn kho</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.products.map((p) => (
                  <tr key={p.product_code} className="hover:bg-slate-50/80">
                    <td className="py-2 pr-3 font-mono text-slate-700">{p.product_code}</td>
                    <td className="py-2 pr-3 font-medium text-slate-900">{p.product_name}</td>
                    <td className="py-2 pr-3 text-slate-600">{p.category_path}</td>
                    <td className="py-2 pr-3 text-right font-mono tabular-nums">{formatVnd(p.sale_price)}</td>
                    <td className="py-2 pr-3 text-right font-mono tabular-nums text-slate-600">{formatVnd(p.cost_price)}</td>
                    <td className="py-2 text-right font-mono tabular-nums">{formatInt(p.stock_on_hand)}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}

          {previewTable === 'customers' && (
            <table className="w-full text-left border-collapse text-xs">
              <thead>
                <tr className="border-b border-slate-200 text-slate-500">
                  <th className="py-2 pr-3">Mã KH</th>
                  <th className="py-2 pr-3">Họ tên</th>
                  <th className="py-2 pr-3">Khu vực</th>
                  <th className="py-2 pr-3">Giao dịch cuối</th>
                  <th className="py-2 text-right">Tổng mua (Sổ cái)</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-100">
                {dataset.customers.slice(0, 25).map((c) => (
                  <tr key={c.customer_code} className="hover:bg-slate-50/80">
                    <td className="py-2 pr-3 font-mono text-slate-600">{c.customer_code}</td>
                    <td className="py-2 pr-3 font-medium text-slate-900">{c.customer_name}</td>
                    <td className="py-2 pr-3 text-slate-700">{c.area}</td>
                    <td className="py-2 pr-3 font-mono tabular-nums text-slate-600">{c.last_transaction_date}</td>
                    <td className="py-2 text-right font-mono tabular-nums font-medium text-slate-900">
                      {formatVnd(c.total_sales)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          )}
        </div>
      </section>
    </div>
  );
}
