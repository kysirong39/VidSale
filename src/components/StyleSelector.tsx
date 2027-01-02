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
import { useLanguage } from "../i18n/LanguageContext";
import { localizeFormat, localizeTone } from "../i18n/localizedLabels";

interface StyleSelectorProps {
  config: VideoStyleConfig;
  onChange: (next: VideoStyleConfig) => void;
  onBack: () => void;
  onNext: () => void;
}

const DURATIONS: Array<{ value: VideoDuration; hintVi: string; hintEn: string }> = [
  { value: 60, hintVi: "Chuẩn tối thiểu · đủ ý & cuốn hút", hintEn: "Standard · concise & engaging" },
  { value: 75, hintVi: "Phân tích sâu · tăng thời gian xem", hintEn: "Deeper dive · boosts watch time" },
  { value: 90, hintVi: "Toàn diện · điểm tin & review sâu", hintEn: "Full breakdown · news & reviews" },
];

const RATIOS: Array<{ value: VideoAspectRatio; labelVi: string; labelEn: string; subtitle: string }> = [
  { value: "9:16", labelVi: "9:16 Dọc", labelEn: "9:16 Portrait", subtitle: "TikTok · Reels · Shorts" },
  { value: "1:1", labelVi: "1:1 Vuông", labelEn: "1:1 Square", subtitle: "Facebook · Shopee Feed" },
  { value: "16:9", labelVi: "16:9 Ngang", labelEn: "16:9 Wide", subtitle: "YouTube · Website · TV" },
];

const TONES: Array<{ value: ScriptTone; desc: string }> = [
  { value: "Chân Thật - Gần Gũi", desc: "Tự nhiên như chia sẻ thật" },
  { value: "Bản Tin Chuyên Nghiệp", desc: "Sắc gọn, khách quan chuẩn BTV" },
  { value: "Chốt Sale Mạnh Mẽ", desc: "Nhấn ưu đãi & thúc đẩy hành động" },
  { value: "Kể Chuyện Cuốn Hút", desc: "Mạch lạc, dễ nhớ ý cốt lõi" },
  { value: "Hài Hước", desc: "Bắt trend, vui vẻ dễ viral" },
  { value: "Sang Trọng - Chuyên Nghiệp", desc: "Chỉnh chu, nâng tầm thương hiệu" },
];

const CAPTION_STYLES: Array<{
  value: CaptionStyle;
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
}> = [
  {
    value: "highlight",
    labelVi: "Nổi Bật (Karaoke)",
    labelEn: "Highlight (Karaoke)",
    descVi: "Chữ vàng sáng theo từng từ đọc",
    descEn: "Gold word-by-word synced highlight",
  },
  {
    value: "broadcast",
    labelVi: "Bản Tin Thời Sự",
    labelEn: "Broadcast News",
    descVi: "Thanh phụ đề chuẩn truyền hình",
    descEn: "Clean TV news lower-third banner",
  },
  {
    value: "minimal",
    labelVi: "Tối Giản Hiện Đại",
    labelEn: "Modern Minimal",
    descVi: "Sạch thoáng, tập trung vào hình ảnh",
    descEn: "Airy & crisp, keeps focus on visuals",
  },
];

const BGM_MOODS: Array<{
  value: BgmMood;
  labelVi: string;
  labelEn: string;
  descVi: string;
  descEn: string;
}> = [
  {
    value: "upbeat",
    labelVi: "Năng Động",
    labelEn: "Upbeat",
    descVi: "Nhịp tươi nhẹ · bán hàng & review",
    descEn: "Fresh energy · sales & reviews",
  },
  {
    value: "news",
    labelVi: "Bản Tin",
    labelEn: "Newsroom",
    descVi: "Nhịp nền thời sự · tin tức nhanh",
    descEn: "Broadcast pulse · breaking briefs",
  },
  {
    value: "chill",
    labelVi: "Thư Giãn",
    labelEn: "Chill Lo-Fi",
    descVi: "Êm dịu · tóm tắt & kiến thức",
    descEn: "Warm & smooth · summaries & tips",
  },
  {
    value: "none",
    labelVi: "Chỉ Giọng Đọc",
    labelEn: "Voice Only",
    descVi: "Tắt nhạc nền, giữ giọng đọc sạch",
    descEn: "No music bed, pure narration",
  },
];

const FORMAT_ICONS: Record<PrimaryVideoFormat, typeof ShoppingBag> = {
  affiliate: ShoppingBag,
  review: ThumbsUp,
  sales: Megaphone,
  news: Newspaper,
  summary: BookOpen,
};

export function StyleSelector({ config, onChange, onBack, onNext }: StyleSelectorProps) {
  const { lang, tr } = useLanguage();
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

  const activeFormatObj = VIDEO_FORMATS.find((f) => f.id === activeFormat) || VIDEO_FORMATS[0];

  return (
    <section className="rounded-2xl border border-[#252530] bg-[#16161C] p-5 sm:p-7 lg:p-8 space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
        <div>
          <p className="text-xs sm:text-sm font-semibold text-[#EC4899]">
            {tr("Bước 2 · Định dạng & cấu trúc video", "Step 2 · Format & video structure")}
          </p>
          <h1
            className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-white"
            style={{ textWrap: "balance" }}
          >
            {tr("Tùy chỉnh công thức video phù hợp mục tiêu kênh", "Customize your video formula for your channel")}
          </h1>
        </div>
        <span className="text-xs text-zinc-400 font-mono tabular-nums whitespace-nowrap">
          {localizeFormat(activeFormatObj, lang).shortName} · {config.duration}s · {config.aspectRatio}
        </span>
      </div>

      {/* 1. 5 Expert Video Format Cards — Balanced 5-column strip on lg+, zero orphan holes */}
      <div className="space-y-2.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-semibold text-zinc-200">
            {tr("1. Định dạng & khung kịch bản", "1. Video format & script framework")}
          </h2>
          <span className="text-xs text-zinc-500">
            {tr("5 định dạng chuyên sâu", "5 specialized formats")}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-5 gap-3">
          {VIDEO_FORMATS.map((fmt) => {
            const Icon = FORMAT_ICONS[fmt.id];
            const selected = activeFormat === fmt.id;
            const locFmt = localizeFormat(fmt, lang);
            return (
              <button
                key={fmt.id}
                type="button"
                onClick={() => handleSelectFormat(fmt.id)}
                className={`relative flex flex-col justify-between rounded-xl border-2 p-4 text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15] ${
                  selected
                    ? "border-[#7C3AED] bg-[#1E1930]"
                    : "border-[#262632] bg-[#111116] hover:border-[#3A3A4C]"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2">
                    <div
                      className="flex h-9 w-9 items-center justify-center rounded-lg bg-[#1F1F2B] shrink-0"
                      style={{ color: fmt.accentHex }}
                    >
                      <Icon className="h-4 w-4" />
                    </div>
                    {selected && (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#7C3AED] text-white shrink-0">
                        <Check className="h-3 w-3" />
                      </span>
                    )}
                  </div>

                  <h3 className="mt-3 text-sm font-bold text-white leading-snug">{locFmt.name}</h3>
                  <p className="mt-1 text-xs leading-relaxed text-zinc-400 line-clamp-2">
                    {locFmt.tagline}
                  </p>
                </div>

                <div className="mt-3 pt-2.5 border-t border-[#262636]">
                  <p className="text-[11px] text-zinc-400 line-clamp-2 leading-snug">
                    {locFmt.framework}
                  </p>
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 2 & 3. Duration & Aspect Ratio */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2 border-t border-[#23232E]">
        <div className="space-y-2.5">
          <h2 className="text-sm font-semibold text-zinc-200">
            {tr("2. Thời lượng video (tối thiểu 60s)", "2. Video duration (60s minimum)")}
          </h2>
          <div className="grid grid-cols-3 gap-2.5">
            {DURATIONS.map((item) => {
              const active = config.duration === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => onChange({ ...config, duration: item.value })}
                  className={`rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    active
                      ? "border-[#7C3AED] bg-[#7C3AED]/15 text-white"
                      : "border-[#282834] bg-[#111116] text-zinc-400 hover:border-[#3A3A4E] hover:text-zinc-200"
                  }`}
                >
                  <div className="font-mono text-sm sm:text-base font-bold tabular-nums">{item.value}s</div>
                  <div className="mt-0.5 text-[11px] text-zinc-400 leading-tight line-clamp-1">
                    {tr(item.hintVi, item.hintEn)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5">
          <h2 className="text-sm font-semibold text-zinc-200">
            {tr("3. Tỷ lệ khung hình", "3. Aspect ratio")}
          </h2>
          <div className="grid grid-cols-3 gap-2.5">
            {RATIOS.map((item) => {
              const active = config.aspectRatio === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => onChange({ ...config, aspectRatio: item.value })}
                  className={`rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    active
                      ? "border-[#EC4899] bg-[#EC4899]/15 text-white"
                      : "border-[#282834] bg-[#111116] text-zinc-400 hover:border-[#3A3A4E] hover:text-zinc-200"
                  }`}
                >
                  <div className="font-mono text-sm font-bold tabular-nums">
                    {tr(item.labelVi, item.labelEn)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-400 leading-tight line-clamp-1">{item.subtitle}</div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* 4. Script Tone */}
      <div className="space-y-2.5">
        <h2 className="text-sm font-semibold text-zinc-200">
          {tr("4. Tông giọng & phong cách kể chuyện", "4. Tone & storytelling style")}
        </h2>
        <div className="grid grid-cols-2 lg:grid-cols-3 gap-2.5">
          {TONES.map((item) => {
            const active = config.tone === item.value;
            const locTone = localizeTone(item.value, item.desc, lang);
            return (
              <button
                key={item.value}
                type="button"
                onClick={() => onChange({ ...config, tone: item.value })}
                className={`rounded-xl border px-3.5 py-2.5 text-left transition-colors cursor-pointer ${
                  active
                    ? "border-[#FACC15] bg-[#FACC15]/10 text-white"
                    : "border-[#282834] bg-[#111116] text-zinc-300 hover:border-[#3C3C50]"
                }`}
              >
                <div className="text-xs sm:text-sm font-bold">{locTone.label}</div>
                <div className="mt-0.5 text-[11px] sm:text-xs text-zinc-400 line-clamp-1">
                  {locTone.desc}
                </div>
              </button>
            );
          })}
        </div>
      </div>

      {/* 5 & 6. Caption Visual Style & Ambient Background Music Bed */}
      <div className="grid grid-cols-1 lg:grid-cols-2 gap-5 pt-2 border-t border-[#23232E]">
        <div className="space-y-2.5">
          <h2 className="text-sm font-semibold text-zinc-200 flex items-center gap-2">
            <Subtitles className="h-4 w-4 text-[#FACC15]" />
            <span>{tr("5. Kiểu phụ đề chạy chữ", "5. Synced caption style")}</span>
          </h2>
          <div className="grid grid-cols-3 gap-2">
            {CAPTION_STYLES.map((item) => {
              const active = currentCaptionStyle === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => onChange({ ...config, captionStyle: item.value })}
                  className={`rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    active
                      ? "border-[#7C3AED] bg-[#7C3AED]/15 text-white"
                      : "border-[#282834] bg-[#111116] text-zinc-300 hover:border-[#3C3C50]"
                  }`}
                >
                  <div className="text-xs font-bold leading-snug">
                    {tr(item.labelVi, item.labelEn)}
                  </div>
                  <div className="mt-0.5 text-[11px] text-zinc-400 leading-snug line-clamp-2">
                    {tr(item.descVi, item.descEn)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-2.5">
          <h2 className="text-sm font-semibold text-zinc-200 flex items-center gap-2">
            <Music className="h-4 w-4 text-[#EC4899]" />
            <span>
              {tr("6. Nhạc nền (tự giảm âm dưới giọng đọc)", "6. Background music (auto-ducked)")}
            </span>
          </h2>
          <div className="grid grid-cols-2 gap-2">
            {BGM_MOODS.map((item) => {
              const active = currentBgmMood === item.value;
              return (
                <button
                  key={item.value}
                  type="button"
                  onClick={() => onChange({ ...config, bgmMood: item.value })}
                  className={`rounded-xl border px-3 py-2.5 text-left transition-colors cursor-pointer ${
                    active
                      ? "border-[#EC4899] bg-[#EC4899]/15 text-white"
                      : "border-[#282834] bg-[#111116] text-zinc-300 hover:border-[#3C3C50]"
                  }`}
                >
                  <div className="text-xs font-bold">{tr(item.labelVi, item.labelEn)}</div>
                  <div className="mt-0.5 text-[11px] text-zinc-400 leading-snug line-clamp-1">
                    {tr(item.descVi, item.descEn)}
                  </div>
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Navigation Footer */}
      <div className="flex items-center justify-between gap-4 border-t border-[#23232E] pt-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl border border-[#2F2F3E] bg-[#1B1B24] px-4 sm:px-5 py-2.5 text-sm font-semibold text-zinc-200 hover:border-[#7C3AED] hover:text-white cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{tr("Quay Lại", "Back")}</span>
        </button>

        <button
          type="button"
          onClick={onNext}
          className="inline-flex items-center gap-2 rounded-xl bg-[#FACC15] px-5 sm:px-7 py-2.5 sm:py-3 text-sm font-bold text-[#0F0F0F] hover:bg-[#FDE047] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
        >
          <span>{tr("Chọn MC & Giọng Đọc", "Choose Avatar & Voice")}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>
    </section>
  );
}
