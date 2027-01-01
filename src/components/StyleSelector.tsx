import {
  ArrowLeft,
  ArrowRight,
  BookOpen,
  Check,
  Megaphone,
  Music,
  Newspaper,
  ShoppingBag,
  Subtitles,
  ThumbsUp,
} from "lucide-react";
import type {
  BgmMood,
  CaptionStyle,
  PrimaryVideoFormat,
  ScriptTone,
  VideoAspectRatio,
  VideoDuration,
  VideoStyleConfig,
} from "../types";
import { VIDEO_FORMATS, normalizeVideoFormat } from "../data/mockData";

interface StyleSelectorProps {
  config: VideoStyleConfig;
  onChange: (next: VideoStyleConfig) => void;
  onBack: () => void;
  onNext: () => void;
}

const DURATIONS: Array<{ value: VideoDuration; label: string; hint: string }> = [
  { value: 60, label: "60 giây (1 phút)", hint: "Chuẩn tối thiểu · đủ ý & cuốn hút" },
  { value: 75, label: "75 giây (1p15)", hint: "Phân tích sâu · tăng thời gian xem" },
  { value: 90, label: "90 giây (1p30)", hint: "Toàn diện · điểm tin & review sâu" },
];

const RATIOS: Array<{ value: VideoAspectRatio; label: string; subtitle: string }> = [
  { value: "9:16", label: "9:16 Dọc", subtitle: "TikTok · Reels · Shorts" },
  { value: "1:1", label: "1:1 Vuông", subtitle: "Facebook · Shopee Feed" },
  { value: "16:9", label: "16:9 Ngang", subtitle: "YouTube · Website · TV" },
];

const TONES: Array<{ value: ScriptTone; desc: string }> = [
  { value: "Chân Thật - Gần Gũi", desc: "Tự nhiên như chia sẻ thật" },
  { value: "Bản Tin Chuyên Nghiệp", desc: "Sắc gọn, khách quan chuẩn BTV" },
  { value: "Chốt Sale Mạnh Mẽ", desc: "Nhấn ưu đãi & thúc đẩy hành động" },
  { value: "Kể Chuyện Cuốn Hút", desc: "Mạch lạc, dễ nhớ ý cốt lõi" },
  { value: "Hài Hước", desc: "Bắt trend, vui vẻ dễ viral" },
  { value: "Sang Trọng - Chuyên Nghiệp", desc: "Chỉnh chu, nâng tầm thương hiệu" },
];

const CAPTION_STYLES: Array<{ value: CaptionStyle; label: string; desc: string }> = [
  { value: "highlight", label: "Nổi Bật (Karaoke)", desc: "Chữ vàng sáng theo từng từ đọc" },
  { value: "broadcast", label: "Bản Tin Thời Sự", desc: "Thanh phụ đề chuẩn truyền hình" },
  { value: "minimal", label: "Tối Giản Hiện Đại", desc: "Sạch thoáng, tập trung vào hình ảnh" },
];

const BGM_MOODS: Array<{ value: BgmMood; label: string; desc: string }> = [
  { value: "upbeat", label: "Năng Động", desc: "Nhịp tươi nhẹ · bán hàng & review" },
  { value: "news", label: "Bản Tin", desc: "Nhịp nền thời sự · tin tức nhanh" },
  { value: "chill", label: "Thư Giãn", desc: "Êm dịu · tóm tắt & kiến thức" },
  { value: "none", label: "Chỉ Giọng Đọc", desc: "Tắt nhạc nền, giữ giọng đọc sạch" },
];

const FORMAT_ICONS: Record<PrimaryVideoFormat, typeof ShoppingBag> = {
  affiliate: ShoppingBag,
  review: ThumbsUp,
  sales: Megaphone,
  news: Newspaper,
  summary: BookOpen,
};

export function StyleSelector({ config, onChange, onBack, onNext }: StyleSelectorProps) {
  const activeFormat = normalizeVideoFormat(config.style);
  const currentCaptionStyle: CaptionStyle = config.captionStyle || "highlight";
  const currentBgmMood: BgmMood = config.bgmMood ?? "upbeat";

  const handleSelectFormat = (fmtId: PrimaryVideoFormat) => {
    const spec = VIDEO_FORMATS.find((f) => f.id === fmtId);
    onChange({
      ...config,
      style: fmtId,
      tone: spec?.defaultTone || config.tone,
      bgmMood: spec?.defaultBgm || config.bgmMood,
      captionStyle: spec?.defaultCaptionStyle || config.captionStyle,
    });
  };

  return (
    <section className="rounded-2xl border border-[#252530] bg-[#16161C] p-6 sm:p-8 lg:p-10 space-y-9">
      <div>
        <p className="text-sm font-semibold text-[#EC4899]">
          Bước 2 · Chọn định dạng, cấu trúc & chất lượng xuất bản
        </p>
        <h1
          className="mt-2 text-2xl sm:text-3xl font-extrabold text-white"
          style={{ textWrap: "balance" }}
        >
          Tùy chỉnh công thức video phù hợp mục tiêu kênh
        </h1>
        <p className="mt-2 text-sm text-zinc-400">
          Mỗi định dạng áp dụng khung biên tập, kiểu hiển thị khung hình và nhịp nhạc nền riêng biệt.
        </p>
      </div>

      {/* 5 Expert Video Format Cards */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-200">1. Định dạng & khung kịch bản</h2>
          <span className="text-xs text-zinc-500">5 định dạng chuyên sâu</span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {VIDEO_FORMATS.map((fmt) => {
            const Icon = FORMAT_ICONS[fmt.id];
            const selected = activeFormat === fmt.id;
            return (
              <button
                key={fmt.id}
                type="button"
                onClick={() => handleSelectFormat(fmt.id)}
                className={`relative flex flex-col justify-between rounded-2xl border-2 p-5 text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15] ${
                  selected
                    ? "border-[#7C3AED] bg-[#1E1930]"
                    : "border-[#262632] bg-[#111116] hover:border-[#3A3A4C]"
                }`}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div
                      className="flex h-10 w-10 items-center justify-center rounded-xl bg-[#1F1F2B] shrink-0"
                      style={{ color: fmt.accentHex }}
                    >
                      <Icon className="h-5 w-5" />
                    </div>
                    {selected && (
                      <span className="flex h-6 w-6 items-center justify-center rounded-full bg-[#7C3AED] text-white shrink-0">
                        <Check className="h-3.5 w-3.5" />
                      </span>
                    )}
                  </div>

                  <h3 className="mt-3.5 text-base font-bold text-white">{fmt.name}</h3>
                  <p className="mt-1.5 text-xs leading-relaxed text-zinc-400">{fmt.tagline}</p>
                </div>

                <div className="mt-4 pt-3 border-t border-[#262636] space-y-1">
                  <p className="text-[11px] font-medium text-zinc-300 leading-snug">
                    {fmt.framework}
                  </p>
                  <p className="text-[11px] text-zinc-500">Hợp nhất: {fmt.bestFor}</p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Duration & Aspect Ratio */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-zinc-200">2. Thời lượng video</h2>
          <div className="grid grid-cols-3 gap-3">
            {DURATIONS.map((item) => {
              const active = config.duration === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => onChange({ ...config, duration: item.value })}
                  className={`rounded-xl border px-3 py-3 text-left transition-colors cursor-pointer ${
                    active
                      ? "border-[#7C3AED] bg-[#7C3AED]/15 text-white"
                      : "border-[#282834] bg-[#111116] text-zinc-400 hover:border-[#3A3A4E] hover:text-zinc-200"
                  }`}
                >
                  <div className="font-mono text-base font-bold tabular-nums">{item.label}</div>
                  <div className="mt-0.5 text-[11px] text-zinc-400 leading-tight">{item.hint}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-zinc-200">3. Tỷ lệ khung hình</h2>
          <div className="grid grid-cols-3 gap-3">
            {RATIOS.map((item) => {
              const active = config.aspectRatio === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => onChange({ ...config, aspectRatio: item.value })}
                  className={`rounded-xl border px-3 py-3 text-left transition-colors cursor-pointer ${
                    active
                      ? "border-[#EC4899] bg-[#EC4899]/15 text-white"
                      : "border-[#282834] bg-[#111116] text-zinc-400 hover:border-[#3A3A4E] hover:text-zinc-200"
                  }`}
                >
                  <div className="font-mono text-sm font-bold tabular-nums">{item.label}</div>
                  <div className="mt-0.5 text-[11px] text-zinc-400 leading-tight">{item.subtitle}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Script Tone (6 Expert Tones) */}
      <div className="space-y-3">
        <h2 className="text-sm font-semibold text-zinc-200">4. Tông giọng & phong cách kể chuyện</h2>
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {TONES.map((item) => {
            const active = config.tone === item.value;
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => onChange({ ...config, tone: item.value })}
                className={`rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer ${
                  active
                    ? "border-[#FACC15] bg-[#FACC15]/10 text-white"
                    : "border-[#282834] bg-[#111116] text-zinc-300 hover:border-[#3C3C50]"
                }`}
              >
                <div className="text-sm font-bold">{item.value}</div>
                <div className="mt-0.5 text-xs text-zinc-400">{item.desc}</div>
              </button>
            );
          })}
        </div>
      </div>

      {/* Caption Visual Style & Ambient Background Music Bed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 pt-2 border-t border-[#23232E]">
        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-zinc-200 flex items-center gap-2">
            <Subtitles className="h-4 w-4 text-[#FACC15]" />
            <span>5. Kiểu phụ đề chạy chữ 1 dòng</span>
          </h2>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            {CAPTION_STYLES.map((item) => {
              const active = currentCaptionStyle === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => onChange({ ...config, captionStyle: item.value })}
                  className={`rounded-xl border px-3.5 py-3 text-left transition-colors cursor-pointer ${
                    active
                      ? "border-[#7C3AED] bg-[#7C3AED]/15 text-white"
                      : "border-[#282834] bg-[#111116] text-zinc-300 hover:border-[#3C3C50]"
                  }`}
                >
                  <div className="text-xs font-bold">{item.label}</div>
                  <div className="mt-0.5 text-[11px] text-zinc-400 leading-snug">{item.desc}</div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-3">
          <h2 className="text-sm font-semibold text-zinc-200 flex items-center gap-2">
            <Music className="h-4 w-4 text-[#EC4899]" />
            <span>6. Nhạc nền thông minh (tự giảm âm dưới giọng đọc)</span>
          </h2>
          <div className="grid grid-cols-2 gap-2.5">
            {BGM_MOODS.map((item) => {
              const active = currentBgmMood === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => onChange({ ...config, bgmMood: item.value })}
                  className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                    active
                      ? "border-[#EC4899] bg-[#EC4899]/15 text-white"
                      : "border-[#282834] bg-[#111116] text-zinc-300 hover:border-[#3C3C50]"
                  }`}
                >
                  <div className="text-xs font-bold">{item.label}</div>
                  <div className="mt-0.5 text-[11px] text-zinc-400 leading-snug">{item.desc}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Navigation Footer */}
      <div className="flex items-center justify-between gap-4 border-t border-[#23232E] pt-6">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl border border-[#2F2F3E] bg-[#1B1B24] px-5 py-3 text-sm font-semibold text-zinc-200 hover:border-[#7C3AED] hover:text-white cursor-pointer"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>Quay Lại</span>
        </button>

        <button
          type="button"
          onClick={onNext}
          className="inline-flex items-center gap-2 rounded-xl bg-[#FACC15] px-7 py-3 text-sm font-bold text-[#0F0F0F] hover:bg-[#FDE047] active:scale-[0.98] transition-all cursor-pointer"
        >
          <span>Chọn MC & Giọng Đọc</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
