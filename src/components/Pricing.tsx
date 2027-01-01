import { useState } from "react";
import { Check, Crown, Minus, X, Zap } from "lucide-react";
import { useLanguage } from "../i18n/LanguageContext";

interface PricingProps {
  isPro: boolean;
  onActivatePro: () => void;
  onDowngradeFree: () => void;
}

export function Pricing({
  isPro,
  onActivatePro,
  onDowngradeFree,
}: PricingProps) {
  const { tr } = useLanguage();
  const [showCheckoutModal, setShowCheckoutModal] = useState(false);

  const comparisonRows = [
    {
      feature: tr("Số lượng video tạo mỗi ngày", "Daily video creations"),
      freeValue: tr("3 video / ngày", "3 videos / day"),
      proValue: tr("Không giới hạn video", "Unlimited videos"),
    },
    {
      feature: tr("Logo VidSale trên video xuất ra", "Watermark on exported videos"),
      freeValue: tr("Có logo nhỏ ở góc", "Small corner watermark"),
      proValue: tr("Xóa logo hoàn toàn", "100% watermark-free"),
    },
    {
      feature: tr("Nhân vật AI dẫn chuyện", "AI presenter avatars"),
      freeValue: tr("6 nhân vật AI có sẵn", "6 built-in AI avatars"),
      proValue: tr("Tạo nhân vật riêng không giới hạn", "Unlimited custom avatars"),
    },
    {
      feature: tr("Tốc độ tạo kịch bản & giọng đọc", "Script & voiceover speed"),
      freeValue: tr("Hàng đợi tiêu chuẩn", "Standard queue"),
      proValue: tr("Ưu tiên xử lý nhanh", "Priority fast rendering"),
    },
    {
      feature: tr("Chèn cảnh thật của bạn (chống gậy AI)", "Insert your own real video clip"),
      freeValue: tr("Có hỗ trợ", "Supported"),
      proValue: tr("Có hỗ trợ chất lượng HD", "Supported in HD"),
    },
  ];

  return (
    <div className="space-y-10">
      <div className="max-w-2xl">
        <p className="text-sm font-semibold text-[#EC4899]">
          {tr("Bảng Giá VidSale", "VidSale Pricing")}
        </p>
        <h1
          className="mt-1.5 text-3xl sm:text-4xl font-extrabold text-white"
          style={{ textWrap: "balance" }}
        >
          {tr(
            "Bắt đầu miễn phí, nâng cấp Pro khi kênh bắt đầu ra đơn",
            "Start for free, upgrade to Pro as your channel scales"
          )}
        </h1>
        <p className="mt-2.5 text-sm sm:text-base text-zinc-400">
          {tr(
            "Chỉ cần 1–2 video lên xu hướng là đủ hoàn vốn gói Pro cả tháng. Không ràng buộc, hủy bất kỳ lúc nào.",
            "Just 1–2 viral videos pay for the entire month. No lock-in, cancel anytime."
          )}
        </p>
      </div>

      {/* 2 Plan Cards */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        {/* Free Plan */}
        <div className="flex flex-col justify-between rounded-2xl border border-[#262634] bg-[#16161C] p-7">
          <div>
            <p className="text-xs font-semibold text-zinc-400">
              {tr("Dành cho người mới làm quen", "Great for getting started")}
            </p>
            <h2 className="mt-1 text-2xl font-extrabold text-white">
              {tr("Miễn Phí", "Free")}
            </h2>
            <div className="mt-4 flex items-baseline gap-1.5">
              <span className="font-mono text-4xl font-extrabold text-white tabular-nums">
                {tr("0đ", "$0")}
              </span>
              <span className="text-sm text-zinc-400">{tr("/ mãi mãi", "/ forever")}</span>
            </div>

            <ul className="mt-6 space-y-3 border-t border-[#252532] pt-6 text-sm text-zinc-300">
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-zinc-400 shrink-0" />
                <span>{tr("3 video / ngày", "3 videos / day")}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-zinc-400 shrink-0" />
                <span>{tr("Có logo VidSale ở góc video", "Small corner VidSale watermark")}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-zinc-400 shrink-0" />
                <span>{tr("Đủ 6 nhân vật AI & 4 giọng đọc Bắc - Nam", "6 AI avatars & 4 studio voices")}</span>
              </li>
              <li className="flex items-center gap-2.5 text-zinc-500">
                <Minus className="h-4 w-4 shrink-0" />
                <span>{tr("Không ưu tiên hàng đợi xử lý nhanh", "Standard processing queue")}</span>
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
                {tr("Chuyển về gói Miễn Phí (Thử nghiệm)", "Switch to Free Plan")}
              </button>
            ) : (
              <div className="w-full rounded-xl border border-[#2F2F3E] bg-[#111116] px-5 py-3.5 text-center text-sm font-semibold text-zinc-400">
                {tr("Gói Hiện Tại Của Bạn", "Your Current Plan")}
              </div>
            )}
          </div>
        </div>

        {/* Pro Plan */}
        <div className="flex flex-col justify-between rounded-2xl border-2 border-[#7C3AED] bg-gradient-to-b from-[#1F1733] to-[#16161E] p-7">
          <div>
            <div className="flex items-center justify-between gap-2">
              <p className="text-xs font-semibold text-[#FACC15]">
                {tr("Dành cho nhà sáng tạo & bán hàng ra đơn đều", "For active creators & high-converting sellers")}
              </p>
              <Crown className="h-5 w-5 fill-[#FACC15] text-[#FACC15]" />
            </div>
            <h2 className="mt-1 text-2xl font-extrabold text-white">
              {tr("VidSale Pro", "VidSale Pro")}
            </h2>
            <div className="mt-4 flex items-baseline gap-1.5">
              <span className="font-mono text-4xl font-extrabold text-[#FACC15] tabular-nums">
                {tr("199.000đ", "$7.99")}
              </span>
              <span className="text-sm text-zinc-300">{tr("/ tháng", "/ month")}</span>
            </div>

            <ul className="mt-6 space-y-3 border-t border-[#32294D] pt-6 text-sm text-white">
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-[#FACC15] shrink-0" />
                <span className="font-medium">{tr("Không giới hạn video tạo mỗi ngày", "Unlimited daily video exports")}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-[#FACC15] shrink-0" />
                <span className="font-medium">{tr("Xóa logo sạch đẹp chuẩn kênh chính chủ", "Clean watermark-free MP4 exports")}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-[#FACC15] shrink-0" />
                <span className="font-medium">{tr("Tạo nhân vật AI riêng không giới hạn", "Unlimited custom AI presenters")}</span>
              </li>
              <li className="flex items-center gap-2.5">
                <Check className="h-4 w-4 text-[#FACC15] shrink-0" />
                <span className="font-medium">{tr("Ưu tiên xử lý nhanh kịch bản & giọng đọc AI", "Priority AI script & voice generation")}</span>
              </li>
            </ul>
          </div>

          <div className="mt-8">
            {isPro ? (
              <div className="w-full rounded-xl bg-emerald-500/15 border border-emerald-500/40 px-5 py-3.5 text-center text-sm font-bold text-emerald-300">
                ✓ {tr("Đang kích hoạt gói Pro", "Pro Plan Active")}
              </div>
            ) : (
              <button
                type="button"
                onClick={() => setShowCheckoutModal(true)}
                className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-5 py-3.5 text-base font-extrabold text-[#0F0F0F] hover:bg-[#FDE047] active:scale-[0.99] transition-all cursor-pointer"
              >
                <Zap className="h-5 w-5 fill-[#0F0F0F]" />
                <span>{tr("Nâng Cấp Ngay", "Upgrade Now")}</span>
              </button>
            )}
          </div>
        </div>
      </div>

      {/* Concrete Comparison Table */}
      <section className="rounded-2xl border border-[#252532] bg-[#16161C] overflow-hidden">
        <div className="px-6 py-4 border-b border-[#252532]">
          <h2 className="text-base font-bold text-white">
            {tr("So sánh chi tiết 2 gói", "Compare Plans")}
          </h2>
        </div>
        <div className="overflow-x-auto">
          <table className="w-full text-sm">
            <thead>
              <tr className="border-b border-[#252532] text-left text-xs text-zinc-400">
                <th className="px-6 py-3.5 font-semibold">{tr("Tính năng", "Feature")}</th>
                <th className="px-6 py-3.5 font-semibold">{tr("Miễn Phí (0đ)", "Free ($0)")}</th>
                <th className="px-6 py-3.5 font-semibold text-[#FACC15]">
                  {tr("Pro (199.000đ/tháng)", "Pro ($7.99/mo)")}
                </th>
              </tr>
            </thead>
            <tbody className="divide-y divide-[#20202C]">
              {comparisonRows.map((row) => (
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
              <h2 className="text-lg font-bold text-white">
                {tr("Kích hoạt VidSale Pro", "Activate VidSale Pro")}
              </h2>
              <button
                type="button"
                onClick={() => setShowCheckoutModal(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:text-white cursor-pointer"
                aria-label={tr("Đóng", "Close")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3 text-sm text-zinc-300">
              <div className="flex items-center justify-between rounded-xl border border-[#2A2A38] bg-[#101016] px-4 py-3">
                <span>{tr("Gói Pro (1 tháng)", "Pro Plan (1 month)")}</span>
                <span className="font-mono font-bold text-[#FACC15] tabular-nums">
                  {tr("199.000đ", "$7.99")}
                </span>
              </div>
              <p className="text-xs text-zinc-400 leading-relaxed">
                {tr(
                  "Sau khi kích hoạt, logo sẽ tự động biến mất trên Preview Video và nút tải xuống sẽ mở khóa chế độ ",
                  "Once activated, the watermark disappears from Preview and unlocks "
                )}
                <strong className="text-white">
                  {tr("Tải Xuống Không Logo", "Watermark-Free HD Export")}
                </strong>
                .
              </p>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2">
              <button
                type="button"
                onClick={() => setShowCheckoutModal(false)}
                className="rounded-xl border border-[#2F2F3E] px-4 py-2.5 text-sm font-medium text-zinc-300 hover:text-white cursor-pointer"
              >
                {tr("Để Sau", "Later")}
              </button>
              <button
                type="button"
                onClick={() => {
                  onActivatePro();
                  setShowCheckoutModal(false);
                }}
                className="rounded-xl bg-[#FACC15] px-5 py-2.5 text-sm font-extrabold text-[#0F0F0F] hover:bg-[#FDE047] cursor-pointer"
              >
                {tr("Xác Nhận Nâng Cấp Pro", "Confirm Pro Upgrade")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
