import { useState } from 'react';
import type { MonthlyMetric } from '../types/bi';
import { formatCompactVnd, formatPct, formatVnd } from '../utils/format';

interface TrendChartProps {
  data: MonthlyMetric[];
}

export function MonthlyRevenueTrendChart({ data }: TrendChartProps) {
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(null);

  if (data.length === 0) {
    return (
      <div className="h-64 flex items-center justify-center text-sm text-slate-500">
        Không có dữ liệu giao dịch theo tháng khớp với bộ lọc hiện tại.
      </div>
    );
  }

  const width = 720;
  const height = 270;
  const padLeft = 58;
  const padRight = 46;
  const padTop = 20;
  const padBottom = 38;
  const innerW = width - padLeft - padRight;
  const innerH = height - padTop - padBottom;

  const maxRev = Math.max(...data.map((d) => d.gmv), 1);
  const maxRate = Math.max(...data.map((d) => d.returnRatePct), 25);
  const barSlot = innerW / data.length;
  const barWidth = Math.min(34, Math.max(12, barSlot * 0.56));

  const yRev = (val: number) => padTop + innerH - (val / maxRev) * innerH;
  const yRate = (pct: number) => padTop + innerH - (pct / maxRate) * innerH;

  const linePoints = data
    .map((d, idx) => {
      const cx = padLeft + idx * barSlot + barSlot / 2;
      const cy = yRate(d.returnRatePct);
      return `${cx.toFixed(1)},${cy.toFixed(1)}`;
    })
    .join(' ');

  const hovered = hoveredIdx !== null ? data[hoveredIdx] : null;

  return (
    <div className="relative">
      <div className="flex flex-wrap items-center justify-between gap-4 mb-3">
        <div className="flex items-center gap-5 text-xs text-slate-600">
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-blue-600 inline-block" aria-hidden="true" />
            Doanh thu thuần
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-3 h-3 rounded-xs bg-red-300 inline-block" aria-hidden="true" />
            Giá trị hoàn trả
          </span>
          <span className="inline-flex items-center gap-1.5">
            <span className="w-4 h-0.5 bg-amber-600 inline-block" aria-hidden="true" />
            Tỷ lệ hoàn (%)
          </span>
        </div>
        {hovered ? (
          <div className="text-xs font-mono tabular-nums text-slate-700">
            {hovered.month} · Thực nhận {formatVnd(hovered.netRevenue)} · Hoàn{' '}
            {formatVnd(hovered.returnedRevenue)} · Tỷ lệ {formatPct(hovered.returnRatePct)}
          </div>
        ) : (
          <div className="text-xs text-slate-400">Di chuột lên cột để xem chi tiết từng tháng</div>
        )}
      </div>

      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Biểu đồ Doanh thu thuần, Giá trị hoàn trả và Tỷ lệ hoàn theo tháng"
      >
        {[0, 0.25, 0.5, 0.75, 1].map((t) => {
          const val = maxRev * t;
          const y = yRev(val);
          return (
            <g key={t}>
              <line
                x1={padLeft}
                x2={width - padRight}
                y1={y}
                y2={y}
                stroke="#e2e8f0"
                strokeDasharray={t === 0 ? undefined : '3 3'}
              />
              <text
                x={padLeft - 8}
                y={y + 4}
                textAnchor="end"
                className="fill-slate-400 text-[10px] font-mono tabular-nums"
              >
                {formatCompactVnd(val).replace(' ₫', '')}
              </text>
            </g>
          );
        })}

        {[0, 0.5, 1].map((t) => {
          const pct = maxRate * t;
          const y = yRate(pct);
          return (
            <text
              key={t}
              x={width - padRight + 8}
              y={y + 4}
              textAnchor="start"
              className="fill-amber-700 text-[10px] font-mono tabular-nums"
            >
              {pct.toFixed(0)}%
            </text>
          );
        })}

        {data.map((d, idx) => {
          const cx = padLeft + idx * barSlot + barSlot / 2;
          const x = cx - barWidth / 2;
          const netH = (d.netRevenue / maxRev) * innerH;
          const retH = (d.returnedRevenue / maxRev) * innerH;
          const netY = padTop + innerH - netH;
          const retY = netY - retH;
          const isActive = hoveredIdx === idx;

          return (
            <g
              key={d.month}
              onMouseEnter={() => setHoveredIdx(idx)}
              onMouseLeave={() => setHoveredIdx(null)}
              className="cursor-pointer"
            >
              <rect
                x={padLeft + idx * barSlot}
                y={padTop}
                width={barSlot}
                height={innerH}
                fill={isActive ? 'rgba(37, 99, 235, 0.05)' : 'transparent'}
              />
              <rect
                x={x}
                y={netY}
                width={barWidth}
                height={Math.max(0, netH)}
                rx={2}
                fill={isActive ? '#1d4ed8' : '#2563eb'}
              />
              {retH > 0 && (
                <rect
                  x={x}
                  y={retY}
                  width={barWidth}
                  height={Math.max(0, retH)}
                  rx={2}
                  fill={isActive ? '#f87171' : '#fca5a5'}
                />
              )}
              <text
                x={cx}
                y={height - 14}
                textAnchor="middle"
                className="fill-slate-500 text-[10px] font-mono tabular-nums"
              >
                {d.month.slice(2)}
              </text>
            </g>
          );
        })}

        {data.length > 1 && (
          <polyline
            fill="none"
            stroke="#d97706"
            strokeWidth={2}
            points={linePoints}
          />
        )}

        {data.map((d, idx) => {
          const cx = padLeft + idx * barSlot + barSlot / 2;
          const cy = yRate(d.returnRatePct);
          return (
            <circle
              key={`pt-${d.month}`}
              cx={cx}
              cy={cy}
              r={hoveredIdx === idx ? 4.5 : 3}
              fill="#ffffff"
              stroke="#d97706"
              strokeWidth={2}
            />
          );
        })}
      </svg>
    </div>
  );
}

interface BarItem {
  label: string;
  value: number;
  secondaryText?: string;
  colorClass?: string;
}

export function HorizontalBarList({
  items,
  formatValue = formatVnd,
}: {
  items: BarItem[];
  formatValue?: (val: number) => string;
}) {
  const maxVal = Math.max(...items.map((i) => Math.abs(i.value)), 1);

  if (items.length === 0) {
    return <p className="text-sm text-slate-500 py-6">Chưa có dữ liệu phân tích.</p>;
  }

  return (
    <div className="space-y-3.5">
      {items.map((item) => {
        const pct = Math.min(100, Math.max(2, (Math.abs(item.value) / maxVal) * 100));
        return (
          <div key={item.label} className="space-y-1.5">
            <div className="flex items-baseline justify-between gap-3 text-sm">
              <span className="font-medium text-slate-800 truncate">{item.label}</span>
              <div className="flex items-baseline gap-2.5 shrink-0">
                {item.secondaryText && (
                  <span className="text-xs text-slate-500 font-mono tabular-nums">
                    {item.secondaryText}
                  </span>
                )}
                <span className="font-mono tabular-nums font-medium text-slate-900">
                  {formatValue(item.value)}
                </span>
              </div>
            </div>
            <div className="h-2 w-full bg-slate-100 rounded-full overflow-hidden">
              <div
                className={`h-full rounded-full ${item.colorClass ?? 'bg-blue-600'}`}
                style={{ width: `${pct}%` }}
              />
            </div>
          </div>
        );
      })}
    </div>
  );
}
