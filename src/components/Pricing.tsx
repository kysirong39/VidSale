import { useState } from "react";
import { Check, Crown, Minus, X, Zap } from "lucide-react";

interface PricingProps {
  isPro: boolean;
  onActivatePro: () => void;
  onDowngradeFree: () => void;
}

const COMPARISON_ROWS: Array<{
  feature: string;
  freeValue: string;
  proValue: string;
}> = [
  {
    feature: "Số lượng video tạo mỗi ngày",
    freeValue: "3 video / ngày",
    proValue: "Không giới hạn video",
  },
  {
    feature: "Logo VidSale trên video xuất ra",
    freeValue: "Có logo VidSale",
    proValue: "Xóa logo VidSale hoàn toàn",
  },
  {
    feature: "Nhân vật AI dẫn chuyện",
    freeValue: "6 nhân vật AI có sẵn",
    proValue: "Tạo nhân vật riêng không giới hạn",
  },
  {
    feature: "Tốc độ tạo kịch bản & giọng đọc",
    freeValue: "Hàng đợi tiêu chuẩn",
    proValue: "Ưu tiên xử lý nhanh",
  },
  {
    feature: "Chèn cảnh thật của bạn (chống gậy AI)",
    freeValue: "Có hỗ trợ",
    proValue: "Có hỗ trợ chất lượng HD",
  },
];

export function Pricing({
  isPro,
  onActivatePro,
  onDowngradeFree,
}: PricingProps) {
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);

  return (
    <div className="space-y-10">
      <div className="max-w-2xl">
        <p className="text-sm font-semibold text-[#EC4899]">
          Bảng Giá VidSale
        </p>
        <h1
          className="mt-1.5 text-3xl sm:text-4xl font-extrabold text-white"
          style={{ textWrap: "balance" }}
        >
          Bắt đầu miễn phí, nâng cấp Pro khi kênh bắt đầu ra đơn
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-zinc-400">
          Chỉ cần 1–2 video lên xu hướng là đủ hoàn vốn gói Pro cả tháng. Không ràng buộc, hủy bất kỳ lúc nào.
        </p>
      </div>

      {/* 2 Plan Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Free Plan */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#262634] bg-[#16161C] p-7">
          <div>
            <p className="text-xs font-semibold text-zinc-400">Dành cho người mới làm quen</p>
            <h2 className="mt-1 text-2xl font-extrabold text-white">Miễn Phí</h2>
            <div className="mt-4 flex items-baseline gap-1.5">
              <span className="font-mono text-4xl font-extrabold text-white tabular-nums">
                0đ
              </span>
              <span className="text-sm text-zinc-400">/ mãi mãi</span>
            </div>

            <ul className="mt-6 space-y-3 border-t border-[#252532] pt-6 text-sm text-zinc-300">
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-zinc-400 shrink-0" />
                <span>3 video / ngày</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-zinc-400 shrink-0" />
                <span>Có logo VidSale ở góc video</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-zinc-400 shrink-0" />
                <span>Đủ 6 nhân vật AI & 4 giọng đọc Bắc - Nam</span>
              </li>
              <li className="flex items-center gap-2.5 text-zinc-500">
                <Minus className="h-4 w-4 shrink-0" />
                <span>Không ưu tiên hàng đợi xử lý nhanh</span>
              </li>
            </ul>
          </div>

          <div className="mt-8">
            {isPro ? (
              <button
                type="button"
                onClick={onDowngradeFree}
                className="w-full rounded-xl border border-[#323244] bg-[#1D1D26] px-5 py-3.5 text-sm font-semibold text-zinc-300 hover:text-white cursor-pointer"
              >
                Chuyển về gói Miễn Phí (Thử nghiệm)
              </button>
            ) : (
              <div className="w-full rounded-xl border border-[#2F2F3E] bg-[#111116] px-5 py-3.5 text-center text-sm font-semibold text-zinc-400">
                Gói Hiện Tại Của Bạn
              </div>
            )}
          </div>
        </div>

        {/* Pro Plan */}
        <div className="flex flex-col justify-between rounded-2xl border-2 border-[#7C3AED] bg-gradient-to-b from-[#1F1733] to-[#16161E] p-7">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#FACC15]">
                Dành cho nhà sáng tạo Affiliate ra đơn đều
              </p>
              <Crown className="h-5 w-5 fill-[#FACC15] text-[#FACC15]" />
            </div>
            <h2 className="mt-1 text-2xl font-extrabold text-white">VidSale Pro</h2>
            <div className="mt-4 flex items-baseline gap-1.5">
              <span className="font-mono text-4xl font-extrabold text-[#FACC15] tabular-nums">
                199.000đ
              </span>
              <span className="text-sm text-zinc-300">/ tháng</span>
            </div>

            <ul className="mt-6 space-y-3 border-t border-[#32294D] pt-6 text-sm text-white">
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-[#FACC15] shrink-0" />
                <span className="font-medium">Không giới hạn video tạo mỗi ngày</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-[#FACC15] shrink-0" />
                <span className="font-medium">Xóa logo VidSale sạch đẹp chuẩn kênh chính chủ</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-[#FACC15] shrink-0" />
                <span className="font-medium">Tạo nhân vật AI riêng không giới hạn</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-[#FACC15] shrink-0" />
                <span className="font-medium">Ưu tiên xử lý nhanh kịch bản & giọng đọc AI</span>
              </li>
            </ul>
          </div>

          <div className="mt-8">
            {isPro ? (
              <div className="w-full rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-5 py-3.5 text-center text-sm font-bold text-emerald-300">
                ✓ Đang kích hoạt gói VidSale Pro
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowCheckoutModal(true)}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-5 py-3.5 text-base font-extrabold text-[#0F0F0F] hover:bg-[#FDE047] active:scale-[0.99] transition-all cursor-pointer"
              >
                <Zap className="h-5 w-5 fill-[#0F0F0F]" />
                <span>Nâng Cấp Ngay</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Concrete Comparison Table */}
      <section className="rounded-2xl border border-[#252532] bg-[#16161C] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#252532]">
          <h2 className="text-base font-bold text-white">So sánh chi tiết 2 gói</h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#252532] text-left text-xs text-zinc-400">
                <th className="px-6 py-3.5 font-semibold">Tính năng</th>
                <th className="px-6 py-3.5 font-semibold">Miễn Phí (0đ)</th>
                <th className="px-6 py-3.5 font-semibold text-[#FACC15]">
                  Pro (199.000đ/tháng)
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#20202C]">
              {COMPARISON_ROWS.map((row) => (
                <tr key={row.feature} className="hover:bg-[#1B1B24]">
                  <td className="px-6 py-3.5 font-medium text-white">{row.feature}</td>
                  <td className="px-6 py-3.5 text-zinc-400">{row.freeValue}</td>
                  <td className="px-6 py-3.5 font-semibold text-zinc-100">{row.proValue}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </section>

      {/* Instant Pro Activation Modal */}
      {showCheckoutModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#2F2F3F] bg-[#16161E] p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#252532] pb-4">
              <h2 className="text-lg font-bold text-white">Kích hoạt VidSale Pro</h2>
              <button
                type="button"
                onClick={() => setShowCheckoutModal(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:text-white cursor-pointer"
                aria-label="Đóng"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm text-zinc-300">
              <div className="flex items-center justify-between rounded-xl border border-[#2A2A38] bg-[#101016] px-4 py-3">
                <span>Gói VidSale Pro (1 tháng)</span>
                <span className="font-mono font-bold text-[#FACC15] tabular-nums">
                  199.000đ
                </span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                Sau khi kích hoạt, logo VidSale sẽ tự động biến mất trên Preview Video và nút tải xuống sẽ mở khóa chế độ <strong className="text-white">Tải Xuống Không Logo</strong>.
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowCheckoutModal(false)}
                className="rounded-xl border border-[#2F2F3E] px-4 py-2.5 text-sm font-medium text-zinc-300 hover:text-white cursor-pointer"
              >
                Để Sau
              </button>
              <button
                type="button"
                onClick={() => {
                  onActivatePro();
                  setShowCheckoutModal(false);
                }}
                className="rounded-xl bg-[#FACC15] px-5 py-2.5 text-sm font-extrabold text-[#0F0F0F] hover:bg-[#FDE047] cursor-pointer"
              >
                Xác Nhận Nâng Cấp Pro
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
