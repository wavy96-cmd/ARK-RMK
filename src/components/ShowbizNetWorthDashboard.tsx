import React, { useMemo, useRef, useState } from 'react';
import {
  ArrowDownRight,
  ArrowUpRight,
  Award,
  Briefcase,
  Coins,
  Gem,
  Sparkles,
  TrendingDown,
  TrendingUp,
  Wallet,
} from 'lucide-react';
import type {
  ArkState,
  ShowbizEconomyState,
  ShowbizPhoneState,
} from '../types/ark';
import { formatUsd, formatVndApprox } from '../utils/showbizEconomy';
import {
  computeShowbizAssetAllocation,
  evaluateShowbizWealthRank,
  getResolvedNetWorthSeries,
  type AssetBucketKey,
  type NetWorthTimeRange,
  type ResolvedNetWorthPoint,
} from '../utils/showbizNetWorthEngine';

interface ShowbizNetWorthDashboardProps {
  state: ArkState;
  phone: ShowbizPhoneState;
  economy: ShowbizEconomyState;
  mcName: string;
  onOpenStocks?: () => void;
  onJumpToSubView?: (subView: 'wardrobe' | 'realestate' | 'garage' | 'equipment') => void;
}

interface SvgPoint {
  x: number;
  y: number;
  data: ResolvedNetWorthPoint;
}

/**
 * Tạo đường cong mượt nhẹ (Catmull-Rom -> Cubic Bézier) cho biểu đồ SVG thuần,
 * chống vượt biên trên/dưới (monotone clamp) và không cần thư viện ngoài.
 */
function buildSmoothLinePath(points: SvgPoint[], minY: number, maxY: number): string {
  if (points.length === 0) return '';
  if (points.length === 1) {
    return `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;
  }

  const clampY = (v: number) => Math.max(minY, Math.min(maxY, v));
  let d = `M ${points[0].x.toFixed(1)} ${points[0].y.toFixed(1)}`;

  for (let i = 0; i < points.length - 1; i += 1) {
    const p0 = points[Math.max(0, i - 1)];
    const p1 = points[i];
    const p2 = points[i + 1];
    const p3 = points[Math.min(points.length - 1, i + 2)];

    const cp1x = p1.x + (p2.x - p0.x) / 6;
    const cp1y = clampY(p1.y + (p2.y - p0.y) / 6);
    const cp2x = p2.x - (p3.x - p1.x) / 6;
    const cp2y = clampY(p2.y - (p3.y - p1.y) / 6);

    d += ` C ${cp1x.toFixed(1)} ${cp1y.toFixed(1)}, ${cp2x.toFixed(1)} ${cp2y.toFixed(1)}, ${p2.x.toFixed(1)} ${p2.y.toFixed(1)}`;
  }
  return d;
}

function formatAxisUsd(value: number): string {
  const abs = Math.abs(value);
  if (abs >= 1_000_000_000) return `$${(value / 1_000_000_000).toFixed(1)}B`;
  if (abs >= 1_000_000) return `$${(value / 1_000_000).toFixed(1)}M`;
  if (abs >= 1_000) return `$${(value / 1_000).toFixed(abs >= 100_000 ? 0 : 1)}K`;
  return `$${Math.round(value)}`;
}

const BUCKET_ICONS: Record<AssetBucketKey, React.ReactNode> = {
  cash: <Wallet className="h-3.5 w-3.5 shrink-0 text-emerald-300" />,
  crypto: <Coins className="h-3.5 w-3.5 shrink-0 text-sky-300" />,
  companyEquity: <Briefcase className="h-3.5 w-3.5 shrink-0 text-indigo-300" />,
  lifestyleAssets: <Gem className="h-3.5 w-3.5 shrink-0 text-amber-300" />,
};

export const ShowbizNetWorthDashboard: React.FC<ShowbizNetWorthDashboardProps> = React.memo(
  ({
    state,
    phone,
    economy,
    mcName,
    onOpenStocks,
    onJumpToSubView,
  }) => {
    const [range, setRange] = useState<NetWorthTimeRange>('7d');
    const [selectedIndex, setSelectedIndex] = useState<number | null>(null);
    const svgRef = useRef<SVGSVGElement | null>(null);

    const allocation = useMemo(
      () => computeShowbizAssetAllocation(economy),
      [economy],
    );

    const series = useMemo(
      () => getResolvedNetWorthSeries(state, economy, phone, range),
      [state, economy, phone, range],
    );

    const wealthRank = useMemo(
      () => evaluateShowbizWealthRank(allocation, economy, mcName),
      [allocation, economy, mcName],
    );

    // Ensure selectedIndex stays within bounds when switching range
    const activeIdx =
      selectedIndex !== null && selectedIndex >= 0 && selectedIndex < series.length
        ? selectedIndex
        : Math.max(0, series.length - 1);
    const activePoint = series[activeIdx] || null;
    const isInspectingPast =
      selectedIndex !== null && selectedIndex < series.length - 1;

    // Period growth summary
    const firstPoint = series[0];
    const lastPoint = series[series.length - 1];
    const periodDeltaUsd =
      firstPoint && lastPoint
        ? Number((lastPoint.totalNetWorthUsd - firstPoint.totalNetWorthUsd).toFixed(2))
        : 0;
    const periodDeltaPct =
      firstPoint && firstPoint.totalNetWorthUsd > 0
        ? Number(((periodDeltaUsd / firstPoint.totalNetWorthUsd) * 100).toFixed(1))
        : 0;
    const isPositiveTrend = periodDeltaUsd >= 0;

    // Pure SVG Geometry (360 x 154 responsive viewBox)
    const SVG_W = 360;
    const SVG_H = 154;
    const PAD_L = 46;
    const PAD_R = 12;
    const PAD_T = 14;
    const PAD_B = 24;
    const PLOT_W = SVG_W - PAD_L - PAD_R;
    const PLOT_H = SVG_H - PAD_T - PAD_B;

    const chartGeometry = useMemo(() => {
      if (series.length === 0) {
        return {
          points: [] as SvgPoint[],
          linePath: '',
          areaPath: '',
          yTicks: [] as Array<{ y: number; label: string }>,
          xTickIndices: [] as number[],
        };
      }

      const values = series.map((p) => p.totalNetWorthUsd);
      const rawMin = Math.min(...values);
      const rawMax = Math.max(...values);
      const spread = rawMax - rawMin;

      // Buffer nhẹ 12% trên/dưới để đường biểu đồ luôn cân đối đẹp mắt
      const minVal =
        spread > 0
          ? Math.max(0, rawMin - spread * 0.14)
          : Math.max(0, rawMin * 0.85);
      const maxVal =
        spread > 0
          ? rawMax + spread * 0.14
          : Math.max(1000, rawMax * 1.15);
      const valSpan = Math.max(1, maxVal - minVal);

      const points: SvgPoint[] = series.map((item, idx) => {
        const x =
          series.length === 1
            ? PAD_L + PLOT_W / 2
            : PAD_L + (idx / (series.length - 1)) * PLOT_W;
        const normY = (item.totalNetWorthUsd - minVal) / valSpan;
        const y = PAD_T + PLOT_H - normY * PLOT_H;
        return { x, y, data: item };
      });

      const linePath = buildSmoothLinePath(points, PAD_T, PAD_T + PLOT_H);
      const bottomY = PAD_T + PLOT_H;
      const areaPath =
        points.length >= 2
          ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${bottomY.toFixed(1)} L ${points[0].x.toFixed(1)} ${bottomY.toFixed(1)} Z`
          : '';

      const yTicks = [0, 0.5, 1].map((t) => ({
        y: PAD_T + PLOT_H - t * PLOT_H,
        label: formatAxisUsd(minVal + t * valSpan),
      }));

      // Chọn tối đa 4 mốc ngày trục ngang không chồng chữ trên màn hình điện thoại
      const xTickIndices: number[] = [];
      if (series.length <= 4) {
        for (let i = 0; i < series.length; i += 1) xTickIndices.push(i);
      } else {
        const steps = 3;
        for (let s = 0; s <= steps; s += 1) {
          const idx = Math.round((s / steps) * (series.length - 1));
          if (!xTickIndices.includes(idx)) xTickIndices.push(idx);
        }
      }

      return { points, linePath, areaPath, yTicks, xTickIndices };
    }, [series]);

    const handlePointerInteract = (clientX: number) => {
      const svgEl = svgRef.current;
      if (!svgEl || chartGeometry.points.length === 0) return;
      const rect = svgEl.getBoundingClientRect();
      if (rect.width <= 0) return;
      const relX = ((clientX - rect.left) / rect.width) * SVG_W;

      let bestIdx = 0;
      let bestDist = Infinity;
      for (let i = 0; i < chartGeometry.points.length; i += 1) {
        const dist = Math.abs(chartGeometry.points[i].x - relX);
        if (dist < bestDist) {
          bestDist = dist;
          bestIdx = i;
        }
      }
      setSelectedIndex(bestIdx);
    };

    const strokeColor = isPositiveTrend ? '#34d399' : '#fb7185';
    const gradientId = isPositiveTrend
      ? 'showbizNetWorthAreaPos'
      : 'showbizNetWorthAreaNeg';

    const activeSvgPoint = chartGeometry.points[activeIdx] || null;

    const handleRangeChange = (nextRange: NetWorthTimeRange) => {
      setRange(nextRange);
      setSelectedIndex(null);
    };

    const handleBucketTap = (key: AssetBucketKey) => {
      if (key === 'crypto' || key === 'companyEquity') {
        onOpenStocks?.();
      } else if (key === 'lifestyleAssets') {
        onJumpToSubView?.('garage');
      }
    };

    return (
      <div className="space-y-3">
        {/* 1. BIỂU ĐỒ ĐƯỜNG TÀI SẢN RÒNG (PURE REACT SVG - 0MS RENDER) */}
        <section className="rounded-2xl bg-[#0b1222] p-3 ring-1 ring-inset ring-white/[0.07]">
          {/* Header: Total Net Worth + Range Selector */}
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="text-[10.5px] font-medium text-slate-400">
                Tổng tài sản ròng · {series.length} mốc ngày truyện
              </div>
              <div className="mt-0.5 flex flex-wrap items-baseline gap-2">
                <span className="text-lg font-bold tracking-tight text-white tabular-nums sm:text-xl">
                  {formatUsd(allocation.totalNetWorthUsd)}
                </span>
                <span
                  className={`inline-flex items-center gap-0.5 text-[11px] font-semibold tabular-nums ${
                    isPositiveTrend ? 'text-emerald-300' : 'text-rose-300'
                  }`}
                >
                  {isPositiveTrend ? (
                    <ArrowUpRight className="h-3.5 w-3.5 shrink-0" />
                  ) : (
                    <ArrowDownRight className="h-3.5 w-3.5 shrink-0" />
                  )}
                  <span>
                    {periodDeltaPct >= 0 ? '+' : ''}
                    {periodDeltaPct}% ({periodDeltaUsd >= 0 ? '+' : ''}
                    {formatUsd(periodDeltaUsd, { compact: true })})
                  </span>
                </span>
              </div>
              <div className="text-[10.5px] text-slate-400 tabular-nums">
                ≈ {formatVndApprox(allocation.totalNetWorthUsd)}
              </div>
            </div>

            {/* Interactive Timeframe Filter Controls */}
            <div
              role="group"
              aria-label="Chọn mốc thời gian biểu đồ"
              className="flex shrink-0 items-center gap-0.5 rounded-lg bg-[#070c18] p-0.5 ring-1 ring-inset ring-white/[0.06]"
            >
              {(
                [
                  { id: '7d', label: '7 ngày' },
                  { id: '30d', label: '30 ngày' },
                  { id: 'all', label: 'Tất cả' },
                ] as const
              ).map((opt) => {
                const active = range === opt.id;
                return (
                  <button
                    key={opt.id}
                    type="button"
                    onClick={() => handleRangeChange(opt.id)}
                    className={`min-h-[30px] rounded-md px-2 text-[10.5px] font-semibold whitespace-nowrap transition-colors ${
                      active
                        ? 'bg-emerald-500/20 text-emerald-100 ring-1 ring-inset ring-emerald-400/35'
                        : 'text-slate-400 hover:text-slate-200'
                    }`}
                  >
                    {opt.label}
                  </button>
                );
              })}
            </div>
          </div>

          {/* Interactive Compact Tooltip / Inspector Strip (Zero overflow on mobile!) */}
          {activePoint && (
            <div className="mt-2.5 rounded-xl bg-[#070c18] px-2.5 py-2 ring-1 ring-inset ring-white/[0.06]">
              <div className="flex flex-wrap items-center justify-between gap-1.5">
                <div className="flex flex-wrap items-center gap-1.5 text-[11px]">
                  <span className="font-semibold text-slate-200 tabular-nums">
                    {activePoint.dateLabel}
                  </span>
                  <span aria-hidden="true" className="text-slate-600">
                    ·
                  </span>
                  <span className="font-bold text-white tabular-nums">
                    {formatUsd(activePoint.totalNetWorthUsd, { compact: true })}
                  </span>
                  {activeIdx > 0 && (
                    <>
                      <span aria-hidden="true" className="text-slate-600">
                        ·
                      </span>
                      <span
                        className={`inline-flex items-center gap-0.5 font-semibold tabular-nums ${
                          activePoint.deltaFromPrevUsd >= 0
                            ? 'text-emerald-300'
                            : 'text-rose-300'
                        }`}
                      >
                        {activePoint.deltaFromPrevUsd >= 0 ? (
                          <TrendingUp className="h-3 w-3 shrink-0" />
                        ) : (
                          <TrendingDown className="h-3 w-3 shrink-0" />
                        )}
                        <span>
                          {activePoint.deltaFromPrevPct >= 0 ? '+' : ''}
                          {activePoint.deltaFromPrevPct}%
                        </span>
                      </span>
                    </>
                  )}
                </div>
                {isInspectingPast && (
                  <button
                    type="button"
                    onClick={() => setSelectedIndex(null)}
                    className="text-[10px] font-semibold text-sky-300 hover:text-sky-200 whitespace-nowrap"
                  >
                    Về hôm nay
                  </button>
                )}
              </div>
              <div className="mt-1 truncate text-[10.5px] text-slate-300">
                {activePoint.highlightEvent ? (
                  <>
                    <span className="text-slate-400">Sự kiện: </span>
                    <span className="font-medium text-amber-200/95">
                      {activePoint.highlightEvent}
                    </span>
                  </>
                ) : (
                  <span className="text-slate-400">
                    Chạm hoặc kéo trên đường biểu đồ để xem biến động từng ngày
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Pure React SVG Line / Area Chart */}
          <div className="mt-2 w-full overflow-hidden">
            <svg
              ref={svgRef}
              viewBox={`0 0 ${SVG_W} ${SVG_H}`}
              role="img"
              aria-label="Biểu đồ đường tăng trưởng tài sản ròng theo ngày truyện"
              className="block h-auto w-full cursor-crosshair select-none touch-pan-y"
              onPointerDown={(e) => handlePointerInteract(e.clientX)}
              onPointerMove={(e) => {
                if (e.pointerType === 'mouse' || e.buttons === 1) {
                  handlePointerInteract(e.clientX);
                }
              }}
              onClick={(e) => handlePointerInteract(e.clientX)}
            >
              <defs>
                <linearGradient id={gradientId} x1="0" y1="0" x2="0" y2="1">
                  <stop offset="0%" stopColor={strokeColor} stopOpacity="0.28" />
                  <stop offset="85%" stopColor={strokeColor} stopOpacity="0.03" />
                  <stop offset="100%" stopColor={strokeColor} stopOpacity="0" />
                </linearGradient>
              </defs>

              {/* Horizontal Gridlines & Y-Axis Labels */}
              {chartGeometry.yTicks.map((tick, idx) => (
                <g key={`ytick_${idx}`}>
                  <line
                    x1={PAD_L}
                    y1={tick.y}
                    x2={SVG_W - PAD_R}
                    y2={tick.y}
                    stroke="rgba(148,163,184,0.14)"
                    strokeWidth="1"
                    strokeDasharray="3 3"
                  />
                  <text
                    x={PAD_L - 6}
                    y={tick.y + 3}
                    textAnchor="end"
                    fill="#94a3b8"
                    fontSize="9.5"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {tick.label}
                  </text>
                </g>
              ))}

              {/* Area Fill */}
              {chartGeometry.areaPath && (
                <path d={chartGeometry.areaPath} fill={`url(#${gradientId})`} />
              )}

              {/* Smooth Net Worth Line */}
              {chartGeometry.linePath && (
                <path
                  d={chartGeometry.linePath}
                  fill="none"
                  stroke={strokeColor}
                  strokeWidth="2.2"
                  strokeLinecap="round"
                  strokeLinejoin="round"
                />
              )}

              {/* Active Vertical Crosshair */}
              {activeSvgPoint && (
                <line
                  x1={activeSvgPoint.x}
                  y1={PAD_T}
                  x2={activeSvgPoint.x}
                  y2={PAD_T + PLOT_H}
                  stroke="rgba(226,232,240,0.32)"
                  strokeWidth="1"
                  strokeDasharray="2 3"
                />
              )}

              {/* Subtle Markers for Notable Event Days */}
              {chartGeometry.points.map((pt, idx) => {
                const isActive = idx === activeIdx;
                const hasEvent = Boolean(pt.data.highlightEvent);
                if (!isActive && !hasEvent && series.length > 12) return null;
                return (
                  <g key={`pt_${pt.data.dayKey}_${idx}`}>
                    {isActive ? (
                      <>
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r="7"
                          fill={strokeColor}
                          fillOpacity="0.2"
                        />
                        <circle
                          cx={pt.x}
                          cy={pt.y}
                          r="3.8"
                          fill={strokeColor}
                          stroke="#0b1222"
                          strokeWidth="1.6"
                        />
                      </>
                    ) : (
                      <circle
                        cx={pt.x}
                        cy={pt.y}
                        r={hasEvent ? 2.4 : 1.8}
                        fill={hasEvent ? '#fbbf24' : strokeColor}
                        fillOpacity={hasEvent ? 0.9 : 0.6}
                      />
                    )}
                  </g>
                );
              })}

              {/* X-Axis Story Date Labels */}
              {chartGeometry.xTickIndices.map((ptIdx) => {
                const pt = chartGeometry.points[ptIdx];
                if (!pt) return null;
                const isFirst = ptIdx === 0;
                const isLast = ptIdx === chartGeometry.points.length - 1;
                return (
                  <text
                    key={`xtick_${ptIdx}`}
                    x={pt.x}
                    y={SVG_H - 6}
                    textAnchor={isFirst ? 'start' : isLast ? 'end' : 'middle'}
                    fill={ptIdx === activeIdx ? '#e2e8f0' : '#94a3b8'}
                    fontSize="9.5"
                    fontFamily="ui-monospace, SFMono-Regular, Menlo, monospace"
                  >
                    {pt.data.shortDateLabel}
                  </text>
                );
              })}
            </svg>
          </div>
        </section>

        {/* 2. PHÂN BỔ DANH MỤC TÀI SẢN (4 NHÓM CỐT LÕI) */}
        <section className="rounded-2xl bg-[#0b1222] p-3 ring-1 ring-inset ring-white/[0.07]">
          <div className="flex flex-wrap items-baseline justify-between gap-2">
            <h3 className="text-xs font-bold text-slate-100">
              Phân bổ danh mục tài sản
            </h3>
            <span className="text-[10.5px] text-slate-400">
              Nguồn dẫn đầu:{' '}
              <strong className="font-semibold text-slate-200">
                {allocation.topDriverLabel}
              </strong>
            </span>
          </div>

          {/* Stacked Horizontal Allocation Bar */}
          <div
            aria-label="Tỷ trọng phân bổ tài sản"
            className="mt-2.5 flex h-2.5 w-full overflow-hidden rounded-full bg-slate-800/90"
          >
            {allocation.buckets.map((bucket) => {
              if (bucket.valueUsd <= 0) return null;
              const widthPct = Math.max(3, bucket.sharePct);
              return (
                <div
                  key={bucket.key}
                  style={{ width: `${widthPct}%` }}
                  className={`${bucket.barClass} h-full border-r border-[#0b1222] last:border-r-0 transition-opacity`}
                  title={`${bucket.label}: ${formatUsd(bucket.valueUsd)} (${bucket.sharePct}%)`}
                />
              );
            })}
          </div>

          <p className="mt-2 text-[11px] leading-relaxed text-slate-300">
            {allocation.topDriverReason}
          </p>

          {/* 2x2 Clean Allocation Grid */}
          <div className="mt-2.5 grid grid-cols-2 gap-2">
            {allocation.buckets.map((bucket) => {
              const interactive =
                (bucket.key === 'crypto' || bucket.key === 'companyEquity')
                  ? Boolean(onOpenStocks)
                  : bucket.key === 'lifestyleAssets'
                    ? Boolean(onJumpToSubView)
                    : false;

              const content = (
                <>
                  <div className="flex items-center justify-between gap-1.5">
                    <div className="flex min-w-0 items-center gap-1.5">
                      {BUCKET_ICONS[bucket.key]}
                      <span className="truncate text-[11px] font-semibold text-slate-200">
                        {bucket.shortLabel}
                      </span>
                    </div>
                    <span className="shrink-0 text-[10.5px] font-bold text-slate-300 tabular-nums">
                      {bucket.sharePct}%
                    </span>
                  </div>
                  <div
                    className={`mt-1 truncate text-xs font-bold tabular-nums ${bucket.textClass}`}
                  >
                    {formatUsd(bucket.valueUsd, { compact: true })}
                  </div>
                  <div className="mt-0.5 truncate text-[10px] text-slate-400">
                    {bucket.detailNote}
                  </div>
                </>
              );

              if (interactive) {
                return (
                  <button
                    key={bucket.key}
                    type="button"
                    onClick={() => handleBucketTap(bucket.key)}
                    className="min-h-[68px] rounded-xl bg-[#070c18] p-2.5 text-left ring-1 ring-inset ring-white/[0.06] transition-colors hover:bg-[#0e172b] hover:ring-white/[0.14]"
                  >
                    {content}
                  </button>
                );
              }

              return (
                <div
                  key={bucket.key}
                  className="min-h-[68px] rounded-xl bg-[#070c18] p-2.5 ring-1 ring-inset ring-white/[0.06]"
                >
                  {content}
                </div>
              );
            })}
          </div>
        </section>

        {/* 3. VỊ THẾ TÀI SẢN SHOWBIZ (FORBES MINI) */}
        <section className="rounded-2xl bg-[#0b1222] p-3 ring-1 ring-inset ring-amber-400/20">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <div className="flex items-center gap-1.5 text-[10.5px] font-medium text-amber-200/80">
                <Award className="h-3.5 w-3.5 shrink-0 text-amber-300" />
                <span>Vị thế Tài sản Showbiz · Forbes Mini</span>
              </div>
              <h3 className="mt-0.5 text-sm font-bold text-white">
                {wealthRank.currentTier.title}
              </h3>
            </div>
            <div className="text-right text-[10.5px] text-slate-400 tabular-nums">
              Cấp {wealthRank.currentTier.rankIndex}/8
            </div>
          </div>

          {/* Progress to Next Tier */}
          {wealthRank.nextTier ? (
            <div className="mt-2.5">
              <div className="flex items-center justify-between gap-2 text-[10.5px]">
                <span className="truncate text-slate-300">
                  Mục tiêu kế tiếp:{' '}
                  <strong className="font-semibold text-amber-200">
                    {wealthRank.nextTier.title}
                  </strong>
                </span>
                <span className="shrink-0 font-semibold text-slate-200 tabular-nums">
                  {wealthRank.progressPct}%
                </span>
              </div>
              <div className="mt-1.5 h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                <div
                  style={{ width: `${wealthRank.progressPct}%` }}
                  className="h-full rounded-full bg-amber-400"
                />
              </div>
              <div className="mt-1 text-[10px] text-slate-400 tabular-nums">
                Cần thêm {formatUsd(wealthRank.remainingToNextUsd, { compact: true })} để chạm mốc{' '}
                {formatUsd(wealthRank.nextTier.minUsd, { compact: true })}
              </div>
            </div>
          ) : (
            <div className="mt-2 flex items-center gap-1.5 text-[11px] font-medium text-amber-200">
              <Sparkles className="h-3.5 w-3.5 shrink-0" />
              <span>Đã chạm đỉnh danh sách Tỷ phú Giải trí Toàn cầu.</span>
            </div>
          )}

          {/* 3-Row Forbes Mini Comparison Ladder */}
          <div className="mt-2.5 divide-y divide-white/[0.06] rounded-xl bg-[#070c18] ring-1 ring-inset ring-white/[0.06]">
            {wealthRank.ladder.map((row) => (
              <div
                key={row.id}
                className={`flex items-center justify-between gap-2 px-2.5 py-2 ${
                  row.isMc ? 'bg-amber-500/[0.09]' : ''
                }`}
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-1.5 text-[11px]">
                    <span
                      className={`truncate font-semibold ${
                        row.isMc ? 'text-amber-200' : 'text-slate-200'
                      }`}
                    >
                      {row.name}
                    </span>
                    <span aria-hidden="true" className="text-slate-600">
                      ·
                    </span>
                    <span className="shrink-0 text-[10px] text-slate-400">
                      {row.rankLabel}
                    </span>
                  </div>
                  <div className="truncate text-[10px] text-slate-400">
                    {row.role}
                  </div>
                </div>
                <div
                  className={`shrink-0 text-xs font-bold tabular-nums ${
                    row.isMc ? 'text-emerald-300' : 'text-slate-300'
                  }`}
                >
                  {formatUsd(row.netWorthUsd, { compact: true })}
                </div>
              </div>
            ))}
          </div>

          {/* Financial Analyst Note */}
          <p className="mt-2.5 text-[11px] leading-relaxed text-slate-300">
            <span className="font-semibold text-slate-200">
              Nhận định tài chính:{' '}
            </span>
            {wealthRank.analystNote}
          </p>
        </section>
      </div>
    );
  },
);

ShowbizNetWorthDashboard.displayName = 'ShowbizNetWorthDashboard';
