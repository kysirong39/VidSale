import { ArrowLeft, ArrowRight, Check, Gift, Star } from "lucide-react";
import type {
  ScriptTone,
  VideoAspectRatio,
  VideoDuration,
  VideoStyleConfig,
  VideoStyleType,
} from "../types";

interface StyleSelectorProps {
  config: VideoStyleConfig;
  onChange: (next: VideoStyleConfig) => void;
  onBack: () => void;
  onNext: () => void;
}

const STYLE_CARDS: Array<{
  id: VideoStyleType;
  title: string;
  description: string;
  suggestedFor: string;
  icon: "star" | "gift";
}> = [
  {
    id: "review",
    title: "REVIEW THẬT",
    description: "AI đóng vai người đã dùng thật, khen chê chân thật, dễ ra đơn",
    suggestedFor: "Mỹ phẩm, Thời trang, Gia dụng",
    icon: "star",
  },
  {
    id: "unbox",
    title: "MỞ HỘP (UNBOX)",
    description: "Mở hộp, cầm sản phẩm trên tay, quay cận cảnh chất liệu",
    suggestedFor: "Điện tử, Phụ kiện",
    icon: "gift",
  },
];

const DURATIONS: VideoDuration[] = [30, 45, 60];

const ASPECT_RATIOS: Array<{ id: VideoAspectRatio; label: string; platform: string }> = [
  { id: "9:16", label: "9:16 Dọc", platform: "TikTok / Reels / Shorts" },
  { id: "1:1", label: "1:1 Vuông", platform: "Facebook" },
  { id: "16:9", label: "16:9 Ngang", platform: "YouTube" },
];

const TONES: ScriptTone[] = [
  "Hài Hước",
  "Chân Thật - Gần Gũi",
  "Sang Trọng - Chuyên Nghiệp",
];

export function StyleSelector({
  config,
  onChange,
  onBack,
  onNext,
}: StyleSelectorProps) {
  return (
    <section className="rounded-2xl border border-[#252530] bg-[#16161C] p-6 sm:p-8 lg:p-10 space-y-9">
      <div>
        <p className="text-sm font-semibold text-[#EC4899]">
          Bước 2 · Chọn phong cách video
        </p>
        <h1
          className="mt-2 text-2xl sm:text-3xl font-extrabold text-white"
          style={{ textWrap: "balance" }}
        >
          Bạn muốn video của bạn trông như thế nào?
        </h1>
      </div>

      {/* 2 Primary Style Cards */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
        {STYLE_CARDS.map((card) => {
          const isSelected = config.style === card.id;
          return (
            <button
              key={card.id}
              type="button"
              onClick={() => onChange({ ...config, style: card.id })}
              className={`relative flex flex-col justify-between rounded-2xl border-2 p-6 text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                isSelected
                  ? "border-[#7C3AED] bg-[#1D1830]"
                  : "border-[#272734] bg-[#121217] hover:border-[#3A3A4D]"
              }`}
            >
              <div className="flex items-start justify-between gap-4">
                <div
                  className={`flex h-12 w-12 items-center justify-center rounded-xl ${
                    isSelected
                      ? "bg-[#7C3AED] text-white"
                      : "bg-[#22222E] text-[#EC4899]"
                  }`}
                >
                  {card.icon === "star" ? (
                    <Star className="h-6 w-6 fill-current" />
                  ) : (
                    <Gift className="h-6 w-6" />
                  )}
                </div>
                <span
                  className={`flex h-7 w-7 items-center justify-center rounded-full border-2 transition-colors ${
                    isSelected
                      ? "border-[#7C3AED] bg-[#7C3AED] text-white"
                      : "border-[#38384A] text-transparent"
                  }`}
                >
                  <Check className="h-4 w-4" />
                </span>
              </div>

              <div className="mt-5">
                <h2 className="text-lg font-extrabold text-white">{card.title}</h2>
                <p className="mt-2 text-sm leading-relaxed text-zinc-300">
                  {card.description}
                </p>
              </div>

              <p className="mt-5 border-t border-[#2A2A38] pt-3.5 text-xs text-zinc-400">
                Gợi ý cho: <span className="text-zinc-200 font-medium">{card.suggestedFor}</span>
              </p>
            </button>
          );
        })}
      </div>

      {/* Duration, Aspect Ratio, Tone Controls */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-7 border-t border-[#252532] pt-7">
        {/* Duration */}
        <div>
          <label className="block text-sm font-semibold text-white mb-3">
            Chọn Thời Lượng
          </label>
          <div className="flex items-center gap-2 rounded-xl bg-[#101014] p-1.5 border border-[#242430]">
            {DURATIONS.map((sec) => {
              const active = config.duration === sec;
              return (
                <button
                  key={sec}
                  type="button"
                  onClick={() => onChange({ ...config, duration: sec })}
                  className={`flex-1 rounded-lg py-2.5 text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer tabular-nums ${
                    active
                      ? "bg-[#7C3AED] text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {sec} giây
                </button>
              );
            })}
          </div>
        </div>

        {/* Aspect Ratio */}
        <div>
          <label className="block text-sm font-semibold text-white mb-3">
            Chọn Khung Hình
          </label>
          <div className="space-y-2">
            {ASPECT_RATIOS.map((ratio) => {
              const active = config.aspectRatio === ratio.id;
              return (
                <button
                  key={ratio.id}
                  type="button"
                  onClick={() => onChange({ ...config, aspectRatio: ratio.id })}
                  className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm transition-colors cursor-pointer ${
                    active
                      ? "border-[#7C3AED] bg-[#1E1930] text-white"
                      : "border-[#252532] bg-[#111116] text-zinc-400 hover:border-[#3A3A4E] hover:text-zinc-200"
                  }`}
                >
                  <span className="font-semibold whitespace-nowrap">{ratio.label}</span>
                  <span className="text-xs text-zinc-400 truncate ml-2">{ratio.platform}</span>
                </button>
              );
            })}
          </div>
        </div>

        {/* Script Tone */}
        <div>
          <label className="block text-sm font-semibold text-white mb-3">
            Chọn Tông Giọng Kịch Bản
          </label>
          <div className="space-y-2">
            {TONES.map((tone) => {
              const active = config.tone === tone;
              return (
                <button
                  key={tone}
                  type="button"
                  onClick={() => onChange({ ...config, tone })}
                  className={`flex w-full items-center justify-between rounded-xl border px-3.5 py-2.5 text-sm font-medium transition-colors cursor-pointer ${
                    active
                      ? "border-[#EC4899] bg-[#281625] text-white"
                      : "border-[#252532] bg-[#111116] text-zinc-400 hover:border-[#3A3A4E] hover:text-zinc-200"
                  }`}
                >
                  <span className="truncate">{tone}</span>
                  {active && <Check className="h-4 w-4 shrink-0 text-[#EC4899]" />}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer Nav Buttons */}
      <div className="flex items-center justify-between gap-4 border-t border-[#252532] pt-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl border border-[#2F2F3E] bg-[#1B1B24] px-5 py-3 text-sm font-semibold text-zinc-300 hover:text-white cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Quay Lại</span>
        </button>

        <button
          type="button"
          onClick={onNext}
          className="inline-flex items-center gap-2 rounded-xl bg-[#FACC15] px-7 py-3 text-sm font-bold text-[#0F0F0F] hover:bg-[#FDE047] cursor-pointer whitespace-nowrap active:scale-[0.98]"
        >
          <span>Chọn Nhân Vật AI</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
