import { useState } from "react";
import { Edit3, Eye, Film, ShoppingBag, Wallet, X } from "lucide-react";
import type { DashboardDayMetric } from "../types";
import { useLanguage } from "../i18n/LanguageContext";
import { localizeDayLabel } from "../i18n/localizedLabels";

interface DashboardProps {
  metrics: DashboardDayMetric[];
  savedVideosCount: number;
  onUpdateMetrics: (next: DashboardDayMetric[]) => void;
}

type ChartMetricKey = "commission" | "views" | "orders";

const CHART_LABELS: Record<
  ChartMetricKey,
  { unitVi: string; unitEn: string; color: string }
> = {
  commission: { unitVi: "đ", unitEn: "VND", color: "#FACC15" },
  views: { unitVi: "lượt xem", unitEn: "views", color: "#EC4899" },
  orders: { unitVi: "đơn", unitEn: "orders", color: "#7C3AED" },
};

function formatVnd(amount: number): string {
  return `${amount.toLocaleString("vi-VN")}đ`;
}

export function Dashboard({
  metrics,
  savedVideosCount,
  onUpdateMetrics,
}: DashboardProps) {
  const { lang, tr } = useLanguage();
  const [chartKey, setChartKey] = useState<ChartMetricKey>("commission");
  const [hoveredIdx, setHoveredIdx] = useState<number | null>(metrics.length - 1);
  const [showEditModal, setShowEditModal] = useState(false);
  const [draftMetrics, setDraftMetrics] = useState<DashboardDayMetric[]>(metrics);

  const totalVideos = Math.max(
    savedVideosCount,
    metrics.reduce((sum, d) => sum + d.videos, 0)
  );
  const totalViews = metrics.reduce((sum, d) => sum + d.views, 0);
  const totalOrders = metrics.reduce((sum, d) => sum + d.orders, 0);
  const totalCommission = metrics.reduce((sum, d) => sum + d.commission, 0);

  // SVG Line Chart geometry
  const width = 760;
  const height = 270;
  const padLeft = 58;
  const padRight = 24;
  const padTop = 22;
  const padBottom = 38;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const values = metrics.map((d) => d[chartKey]);
  const maxVal = Math.max(...values, 10);
  const niceMax = Math.ceil((maxVal * 1.15) / 10) * 10;

  const points = metrics.map((d, i) => {
    const x =
      padLeft + (metrics.length > 1 ? (i / (metrics.length - 1)) * plotW : plotW / 2);
    const y = padTop + plotH - (d[chartKey] / niceMax) * plotH;
    return { x, y, item: d };
  });

  const linePath = points
    .map((p, i) => `${i === 0 ? "M" : "L"} ${p.x.toFixed(1)} ${p.y.toFixed(1)}`)
    .join(" ");

  const areaPath =
    points.length > 0
      ? `${linePath} L ${points[points.length - 1].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} L ${points[0].x.toFixed(1)} ${(padTop + plotH).toFixed(1)} Z`
      : "";

  const activeColor = CHART_LABELS[chartKey].color;

  const openEditor = () => {
    setDraftMetrics(metrics.map((m) => ({ ...m })));
    setShowEditModal(true);
  };

  const updateDraftDay = (
    idx: number,
    field: "videos" | "views" | "orders" | "commission",
    raw: string
  ) => {
    const num = Math.max(0, Number(raw.replace(/[^\d]/g, "")) || 0);
    setDraftMetrics((prev) =>
      prev.map((row, i) => (i === idx ? { ...row, [field]: num } : row))
    );
  };

  const handleSaveMetrics = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateMetrics(draftMetrics);
    setShowEditModal(false);
  };

  const activePoint = hoveredIdx !== null ? points[hoveredIdx] : points[points.length - 1];

  return (
    <div className="space-y-8">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#EC4899]">
            {tr("Báo Cáo Hiệu Quả Affiliate", "Affiliate Performance Analytics")}
          </p>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-white">
            {tr("Dashboard 7 Ngày Gần Nhất", "Last 7 Days Dashboard")}
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            {tr(
              "Theo dõi video đã tạo, lượt xem và hoa hồng ước tính. Bạn có thể nhập tay số liệu thật từ Shopee / TikTok Seller bất kỳ lúc nào.",
              "Track created videos, views, and estimated commission. You can enter real Shopee / TikTok Seller metrics anytime."
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={openEditor}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#7C3AED] bg-[#7C3AED]/15 px-4 py-2.5 text-sm font-semibold text-[#DDD6FE] hover:bg-[#7C3AED]/25 cursor-pointer whitespace-nowrap shrink-0"
        >
          <Edit3 className="h-4 w-4" />
          <span>{tr("Nhập Tay Số Liệu Thật", "Enter Real Metrics")}</span>
        </button>
      </div>

      {/* 4 KPI Cards */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <div className="rounded-2xl border border-[#252532] bg-[#16161C] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
            <span>{tr("Tổng số video đã tạo", "Total videos created")}</span>
            <Film className="h-4 w-4 text-[#7C3AED]" />
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-white tabular-nums">
            {totalVideos}
          </p>
          <p className="mt-1.5 text-xs text-zinc-400">
            {tr("Trong 7 ngày gần nhất", "In the last 7 days")}
          </p>
        </div>

        <div className="rounded-2xl border border-[#252532] bg-[#16161C] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
            <span>{tr("Tổng lượt xem ước tính", "Estimated total views")}</span>
            <Eye className="h-4 w-4 text-[#EC4899]" />
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-white tabular-nums">
            {totalViews.toLocaleString("vi-VN")}
          </p>
          <p className="mt-1.5 text-xs text-zinc-400">
            {tr("Trung bình", "Avg.")} {Math.round(totalViews / 7).toLocaleString("vi-VN")} {tr("lượt/ngày", "views/day")}
          </p>
        </div>

        <div className="rounded-2xl border border-[#252532] bg-[#16161C] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
            <span>{tr("Tổng đơn hàng ước tính", "Estimated total orders")}</span>
            <ShoppingBag className="h-4 w-4 text-[#A78BFA]" />
          </div>
          <p className="mt-3 font-mono text-3xl font-bold text-white tabular-nums">
            {totalOrders.toLocaleString("vi-VN")}
          </p>
          <p className="mt-1.5 text-xs text-zinc-400">
            {tr("Tỷ lệ chuyển đổi", "Conversion rate")} {totalViews > 0 ? ((totalOrders / totalViews) * 100).toFixed(2) : "0"}%
          </p>
        </div>

        <div className="rounded-2xl border border-[#252532] bg-[#16161C] p-5">
          <div className="flex items-center justify-between text-xs font-medium text-zinc-400">
            <span>{tr("Tổng hoa hồng ước tính", "Estimated commission")}</span>
            <Wallet className="h-4 w-4 text-[#FACC15]" />
          </div>
          <p className="mt-3 font-mono text-2xl sm:text-3xl font-bold text-[#FACC15] tabular-nums">
            {formatVnd(totalCommission)}
          </p>
          <p className="mt-1.5 text-xs text-zinc-400">
            {tr("Bấm “Nhập Tay Số Liệu Thật” để cập nhật", "Click “Enter Real Metrics” to update")}
          </p>
        </div>
      </div>

      {/* 7-Day Interactive Line Chart */}
      <section className="rounded-2xl border border-[#252532] bg-[#16161C] p-5 sm:p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div>
            <h2 className="text-base font-bold text-white">
              {tr("Biểu đồ tăng trưởng 7 ngày gần nhất", "7-Day Growth Chart")}
            </h2>
            {activePoint && (
              <p className="mt-1 text-xs text-zinc-400 tabular-nums">
                {tr("Ngày", "Day")} {localizeDayLabel(activePoint.item.day, lang)} ({activePoint.item.dateLabel}):{" "}
                <strong className="text-white font-mono">
                  {chartKey === "commission"
                    ? formatVnd(activePoint.item.commission)
                    : `${activePoint.item[chartKey].toLocaleString("vi-VN")} ${tr(
                        CHART_LABELS[chartKey].unitVi,
                        CHART_LABELS[chartKey].unitEn
                      )}`}
                </strong>
                {" · "}
                {activePoint.item.videos} {tr("video", "videos")}
              </p>
            )}
          </div>

          <div className="flex items-center gap-1 rounded-xl border border-[#262634] bg-[#101016] p-1">
            {(["commission", "views", "orders"] as ChartMetricKey[]).map((k) => (
              <button
                key={k}
                type="button"
                onClick={() => setChartKey(k)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                  chartKey === k
                    ? "bg-[#7C3AED] text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                {k === "commission"
                  ? tr("Hoa hồng", "Commission")
                  : k === "views"
                    ? tr("Lượt xem", "Views")
                    : tr("Đơn hàng", "Orders")}
              </button>
            ))}
          </div>
        </div>

        <div className="w-full overflow-x-auto">
          <svg
            viewBox={`0 0 ${width} ${height}`}
            className="w-full min-w-[560px] h-auto"
            role="img"
            aria-label={tr("Biểu đồ đường 7 ngày gần nhất", "Last 7 days line chart")}
          >
            <defs>
              <linearGradient id="wecanChartFill" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor={activeColor} stopOpacity="0.32" />
                <stop offset="100%" stopColor={activeColor} stopOpacity="0.0" />
              </linearGradient>
            </defs>

            {/* Horizontal Gridlines */}
            {[0, 0.25, 0.5, 0.75, 1].map((ratio) => {
              const y = padTop + plotH - ratio * plotH;
              const val = Math.round(niceMax * ratio);
              const label =
                chartKey === "commission"
                  ? val >= 1000000
                    ? `${(val / 1000000).toFixed(1)}${tr("tr", "M")}`
                    : `${Math.round(val / 1000)}k`
                  : val >= 1000
                    ? `${(val / 1000).toFixed(0)}k`
                    : `${val}`;

              return (
                <g key={ratio}>
                  <line
                    x1={padLeft}
                    y1={y}
                    x2={width - padRight}
                    y2={y}
                    stroke="#252532"
                    strokeDasharray="4 4"
                  />
                  <text
                    x={padLeft - 10}
                    y={y + 4}
                    textAnchor="end"
                    fill="#71717A"
                    fontSize="11"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    {label}
                  </text>
                </g>
              );
            })}

            {/* Area & Line */}
            <path d={areaPath} fill="url(#wecanChartFill)" />
            <path
              d={linePath}
              fill="none"
              stroke={activeColor}
              strokeWidth="3"
              strokeLinecap="round"
              strokeLinejoin="round"
            />

            {/* Points & X-axis labels */}
            {points.map((pt, i) => {
              const isHovered = hoveredIdx === i;
              return (
                <g
                  key={pt.item.day}
                  onMouseEnter={() => setHoveredIdx(i)}
                  className="cursor-pointer"
                >
                  <circle
                    cx={pt.x}
                    cy={pt.y}
                    r={isHovered ? 7 : 4.5}
                    fill="#0F0F0F"
                    stroke={activeColor}
                    strokeWidth={isHovered ? 3.5 : 2.5}
                  />
                  <text
                    x={pt.x}
                    y={height - 12}
                    textAnchor="middle"
                    fill={isHovered ? "#FFFFFF" : "#A1A1AA"}
                    fontSize="11.5"
                    fontWeight={isHovered ? "700" : "500"}
                  >
                    {localizeDayLabel(pt.item.day, lang)} · {pt.item.dateLabel}
                  </text>
                </g>
              );
            })}
          </svg>
        </div>
      </section>

      {/* Daily Data Breakdown Table */}
      <section className="rounded-2xl border border-[#252532] bg-[#16161C] overflow-hidden">
        <div className="flex items-center justify-between px-5 py-4 border-b border-[#252532]">
          <h2 className="text-sm font-bold text-white">
            {tr("Chi tiết số liệu theo ngày", "Daily Metrics Breakdown")}
          </h2>
          <button
            type="button"
            onClick={openEditor}
            className="text-xs font-semibold text-[#C084FC] hover:text-white cursor-pointer"
          >
            {tr("Chỉnh sửa bảng số liệu", "Edit table")}
          </button>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#252532] text-left text-xs text-zinc-400">
                <th className="px-5 py-3 font-semibold">{tr("Ngày", "Day")}</th>
                <th className="px-5 py-3 font-semibold text-right">{tr("Số Video", "Videos")}</th>
                <th className="px-5 py-3 font-semibold text-right">{tr("Lượt Xem", "Views")}</th>
                <th className="px-5 py-3 font-semibold text-right">{tr("Đơn Hàng", "Orders")}</th>
                <th className="px-5 py-3 font-semibold text-right">{tr("Hoa Hồng", "Commission")}</th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#20202C]">
              {metrics.map((row) => (
                <tr key={row.dateLabel} className="hover:bg-[#1B1B24]">
                  <td className="px-5 py-3 font-medium text-white whitespace-nowrap">
                    {localizeDayLabel(row.day, lang)} ({row.dateLabel})
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-zinc-300">
                    {row.videos}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-zinc-300">
                    {row.views.toLocaleString("vi-VN")}
                  </td>
                  <td className="px-5 py-3 text-right font-mono tabular-nums text-zinc-300">
                    {row.orders.toLocaleString("vi-VN")}
                  </td>
                  <td className="px-5 py-3 text-right font-mono font-semibold tabular-nums text-[#FACC15]">
                    {formatVnd(row.commission)}
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Manual Real Metrics Modal */}
      {showEditModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-2xl max-h-[88vh] overflow-y-auto rounded-2xl border border-[#2F2F3F] bg-[#16161E] p-6">
            <div className="flex items-center justify-between border-b border-[#252532] pb-4">
              <div>
                <h2 className="text-lg font-bold text-white">
                  {tr("Nhập Tay Số Liệu Affiliate Thực Tế", "Enter Real Affiliate Metrics")}
                </h2>
                <p className="text-xs text-zinc-400">
                  {tr(
                    "Cập nhật lượt xem, đơn hàng và hoa hồng thực tế từ Shopee / TikTok Shop của bạn.",
                    "Update actual views, orders, and commission from your Shopee or TikTok Shop dashboard."
                  )}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowEditModal(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-[#232330] hover:text-white cursor-pointer"
                aria-label={tr("Đóng", "Close")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleSaveMetrics} className="mt-5 space-y-4">
              <div className="space-y-2.5">
                <div className="grid grid-cols-5 gap-2 text-xs font-semibold text-zinc-400 px-1">
                  <span>{tr("Ngày", "Day")}</span>
                  <span>{tr("Video", "Videos")}</span>
                  <span>{tr("Lượt xem", "Views")}</span>
                  <span>{tr("Đơn hàng", "Orders")}</span>
                  <span>{tr("Hoa hồng (đ)", "Comm. (VND)")}</span>
                </div>
                {draftMetrics.map((row, idx) => (
                  <div key={row.dateLabel} className="grid grid-cols-5 gap-2 items-center">
                    <span className="text-xs font-semibold text-white">
                      {localizeDayLabel(row.day, lang)} ({row.dateLabel})
                    </span>
                    <input
                      type="number"
                      min={0}
                      value={row.videos}
                      onChange={(e) => updateDraftDay(idx, "videos", e.target.value)}
                      className="rounded-lg border border-[#2C2C3B] bg-[#0F0F14] px-2.5 py-2 text-xs font-mono tabular-nums text-white focus:border-[#7C3AED] focus:outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      value={row.views}
                      onChange={(e) => updateDraftDay(idx, "views", e.target.value)}
                      className="rounded-lg border border-[#2C2C3B] bg-[#0F0F14] px-2.5 py-2 text-xs font-mono tabular-nums text-white focus:border-[#7C3AED] focus:outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      value={row.orders}
                      onChange={(e) => updateDraftDay(idx, "orders", e.target.value)}
                      className="rounded-lg border border-[#2C2C3B] bg-[#0F0F14] px-2.5 py-2 text-xs font-mono tabular-nums text-white focus:border-[#7C3AED] focus:outline-none"
                    />
                    <input
                      type="number"
                      min={0}
                      step={1000}
                      value={row.commission}
                      onChange={(e) => updateDraftDay(idx, "commission", e.target.value)}
                      className="rounded-lg border border-[#2C2C3B] bg-[#0F0F14] px-2.5 py-2 text-xs font-mono tabular-nums text-white focus:border-[#7C3AED] focus:outline-none"
                    />
                  </div>
                ))}
              </div>

              <div className="flex items-center justify-end gap-3 border-t border-[#252532] pt-4">
                <button
                  type="button"
                  onClick={() => setShowEditModal(false)}
                  className="rounded-xl border border-[#2F2F3E] px-4 py-2 text-sm font-medium text-zinc-300 hover:text-white cursor-pointer"
                >
                  {tr("Hủy", "Cancel")}
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-[#FACC15] px-5 py-2 text-sm font-bold text-[#0F0F0F] hover:bg-[#FDE047] cursor-pointer"
                >
                  {tr("Lưu Số Liệu Thật", "Save Real Metrics")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
