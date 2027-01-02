import { useState } from "react";
import {
  AlertTriangle,
  ArrowLeft,
  BookmarkCheck,
  Check,
  Copy,
  Crown,
  Download,
  Loader2,
  Plus,
  Share2,
  Sparkles,
  Video,
} from "lucide-react";
import type {
  AIAvatar,
  ProductInfo,
  ScriptScene,
  VideoStyleConfig,
  VoiceOption,
} from "../types";
import { getVideoFormatSpec, isEditorialFormat } from "../data/mockData";
import { ProductVisual } from "./VisualAsset";
import { useLanguage } from "../i18n/LanguageContext";
import { localizeFormat, localizeVoice } from "../i18n/localizedLabels";

interface ScriptEditorProps {
  product: ProductInfo;
  scenes: ScriptScene[];
  activeSceneIndex: number;
  onSelectSceneIndex: (index: number) => void;
  onUpdateScenes: (scenes: ScriptScene[]) => void;
  caption: string;
  onChangeCaption: (val: string) => void;
  hashtags: string[];
  avatar: AIAvatar;
  voice: VoiceOption;
  styleConfig: VideoStyleConfig;
  isPro: boolean;
  isGenerating: boolean;
  generationStageText: string;
  generationProgress: number;
  generationError: string | null;
  hasGeneratedVideo: boolean;
  onGenerateVideoAI: () => void;
  onSaveToMyVideos: () => void;
  onDownloadVideo: () => void;
  isDownloadingVideo: boolean;
  downloadProgressText: string;
  onOpenShareModal: () => void;
  onGoToPricing: () => void;
  onBack: () => void;
  onStartNewVideo: () => void;
}

const VOICE_OPTIONS: VoiceOption[] = [
  "Giọng Nữ Miền Bắc",
  "Giọng Nữ Miền Nam",
  "Giọng Nam Miền Bắc",
  "Giọng Nam Miền Nam",
];

function estimateSpeakingSeconds(text: string): { words: number; seconds: number } {
  const words = text.trim().split(/\s+/).filter(Boolean).length;
  // Vietnamese short-form voiceover averages ~3.1 words/second
  const seconds = Math.max(1, Math.round(words / 3.1));
  return { words, seconds };
}

export function ScriptEditor({
  product,
  scenes,
  activeSceneIndex,
  onSelectSceneIndex,
  onUpdateScenes,
  caption,
  onChangeCaption,
  hashtags,
  avatar,
  voice,
  styleConfig,
  isPro,
  isGenerating,
  generationStageText,
  generationProgress,
  generationError,
  hasGeneratedVideo,
  onGenerateVideoAI,
  onSaveToMyVideos,
  onDownloadVideo,
  isDownloadingVideo,
  downloadProgressText,
  onOpenShareModal,
  onGoToPricing,
  onBack,
  onStartNewVideo,
}: ScriptEditorProps) {
  const { lang, tr } = useLanguage();
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [activeEditorTab, setActiveEditorTab] = useState<"scenes" | "caption">("scenes");

  const selectedImages = product.images.filter((i) => i.selected);
  const availableImages = selectedImages.length > 0 ? selectedImages : product.images;
  const formatSpec = getVideoFormatSpec(styleConfig.style);
  const editorial = isEditorialFormat(styleConfig.style);

  const totalEstSeconds = scenes.reduce(
    (sum, sc) => sum + estimateSpeakingSeconds(sc.dialogue).seconds,
    0
  );

  const updateScene = (index: number, patch: Partial<ScriptScene>) => {
    onUpdateScenes(scenes.map((sc, i) => (i === index ? { ...sc, ...patch } : sc)));
  };

  const handleCopyCaption = async () => {
    const fullText = `${caption}\n\n${hashtags.join(" ")}`;
    try {
      await navigator.clipboard.writeText(fullText);
    } catch {
      const textarea = document.createElement("textarea");
      textarea.value = fullText;
      document.body.appendChild(textarea);
      textarea.select();
      document.execCommand("copy");
      document.body.removeChild(textarea);
    }
    setCopiedCaption(true);
    window.setTimeout(() => setCopiedCaption(false), 2000);
  };

  return (
    <div className="space-y-5">
      {/* Compact Studio Project Header & Unified Action Bar */}
      <section className="rounded-2xl border border-[#262634] bg-[#16161C] p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div className="min-w-0 flex-1">
            <p className="text-xs font-semibold text-[#EC4899]">
              {tr("Bước 4 · Studio Biên Tập Kịch Bản", "Step 4 · Script & Caption Studio")}
            </p>
            <h1 className="mt-1 text-lg sm:text-xl font-extrabold text-white leading-snug line-clamp-2">
              {product.name}
            </h1>
            <p className="mt-1 text-xs text-zinc-400 tabular-nums">
              {localizeFormat(formatSpec, lang).shortName} · {styleConfig.duration}s · {styleConfig.aspectRatio} ·{" "}
              {avatar.name} · {tr("Đọc ~", "Speech ~")}{totalEstSeconds}s
            </p>
          </div>

          <button
            type="button"
            onClick={onBack}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[#2E2E3D] bg-[#1B1B24] px-3 py-1.5 text-xs font-semibold text-zinc-300 hover:border-[#7C3AED] hover:text-white cursor-pointer whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>{tr("Đổi MC / Kiểu", "Host & Style")}</span>
          </button>
        </div>

        {/* Unified Action Row: Regenerate AI + Save + Share + Upgrade */}
        <div className="flex flex-wrap items-center gap-2 pt-1 border-t border-[#232330]">
          <button
            type="button"
            onClick={onGenerateVideoAI}
            disabled={isGenerating}
            className="flex-1 min-w-[190px] inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] px-4 py-2.5 text-xs sm:text-sm font-bold text-white transition-all hover:brightness-110 active:scale-[0.99] disabled:opacity-75 cursor-pointer whitespace-nowrap"
          >
            {isGenerating ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Sparkles className="h-4 w-4" />
            )}
            <span>
              {isGenerating
                ? generationStageText
                : hasGeneratedVideo
                  ? tr("Viết Lại Kịch Bản AI", "Regenerate Script")
                  : tr("Tạo Kịch Bản AI", "Generate Script")}
            </span>
          </button>

          <button
            type="button"
            onClick={onSaveToMyVideos}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2F2F40] bg-[#1B1B24] px-3.5 py-2.5 text-xs font-semibold text-zinc-200 hover:border-[#7C3AED] hover:text-white cursor-pointer whitespace-nowrap"
          >
            <BookmarkCheck className="h-3.5 w-3.5 text-[#A78BFA]" />
            <span>{tr("Lưu", "Save")}</span>
          </button>

          <button
            type="button"
            onClick={onOpenShareModal}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2F2F40] bg-[#1B1B24] px-3.5 py-2.5 text-xs font-semibold text-zinc-200 hover:border-[#EC4899] hover:text-white cursor-pointer whitespace-nowrap"
          >
            <Share2 className="h-3.5 w-3.5 text-[#EC4899]" />
            <span>{tr("Chia Sẻ", "Share")}</span>
          </button>

          <button
            type="button"
            onClick={onStartNewVideo}
            className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#FACC15]/40 bg-[#FACC15]/10 px-3.5 py-2.5 text-xs font-bold text-[#FDE047] hover:bg-[#FACC15]/20 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5 stroke-[2.5] text-[#FACC15]" />
            <span>{tr("Tạo Video Mới", "New Video")}</span>
          </button>

          {!isPro && (
            <button
              type="button"
              onClick={onGoToPricing}
              title={tr("Xóa logo VidSale khi tải video", "Remove VidSale watermark on export")}
              className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#7C3AED]/45 bg-[#7C3AED]/12 px-3 py-2.5 text-xs font-bold text-[#DDD6FE] hover:bg-[#7C3AED]/22 transition-colors cursor-pointer whitespace-nowrap"
            >
              <Crown className="h-3.5 w-3.5 text-[#FACC15]" />
              <span>{tr("Xóa Logo", "No Watermark")}</span>
            </button>
          )}
        </div>

        {/* Generation Staged Progress Bar */}
        {isGenerating && (
          <div className="rounded-xl border border-[#7C3AED]/40 bg-[#1B172B] p-3.5 space-y-2">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-zinc-200">{generationStageText}</span>
              <span className="font-mono tabular-nums text-[#FACC15]">{generationProgress}%</span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#2B2444]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] via-[#EC4899] to-[#FACC15] transition-all duration-500"
                style={{ width: `${generationProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Real API Error Notice */}
        {generationError && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3 text-xs text-red-200 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-red-300">
                {tr("Không thể gọi AI tạo kịch bản", "Unable to generate AI script")}
              </p>
              <p className="mt-0.5 text-red-200/90">{generationError}</p>
            </div>
          </div>
        )}
      </section>

      {/* Clean Tab Switcher: Scenes vs Caption & Hashtags */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div
          className="inline-flex items-center gap-1 rounded-xl border border-[#262634] bg-[#14141A] p-1"
          role="tablist"
          aria-label={tr("Chuyển vùng chỉnh sửa", "Editor sections")}
        >
          <button
            type="button"
            role="tab"
            aria-selected={activeEditorTab === "scenes"}
            onClick={() => setActiveEditorTab("scenes")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              activeEditorTab === "scenes"
                ? "bg-[#7C3AED] text-white"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            {tr(`Kịch Bản (${scenes.length} cảnh)`, `Script (${scenes.length} scenes)`)}
          </button>
          <button
            type="button"
            role="tab"
            aria-selected={activeEditorTab === "caption"}
            onClick={() => setActiveEditorTab("caption")}
            className={`rounded-lg px-3.5 py-1.5 text-xs font-bold transition-colors cursor-pointer whitespace-nowrap ${
              activeEditorTab === "caption"
                ? "bg-[#7C3AED] text-white"
                : "text-zinc-400 hover:text-white"
            }`}
          >
            {tr("Caption & Hashtag", "Caption & Hashtags")}
          </button>
        </div>

        <span className="text-xs text-zinc-500">
          {activeEditorTab === "scenes"
            ? tr("Sửa chữ là phụ đề & giọng đọc tự khớp ngay", "Edits sync live with captions & voice")
            : tr("Bấm 1 lần để sao chép đăng ngay", "1-click copy for instant posting")}
        </span>
      </div>

      {/* Tab 1: Scene-by-Scene Script Editor */}
      {activeEditorTab === "scenes" && (
        <section className="space-y-3">
          {scenes.map((scene, idx) => {
            const isActive = idx === activeSceneIndex;
            const linkedImg =
              availableImages.find((i) => i.id === scene.imageId) || availableImages[0];
            const pace = estimateSpeakingSeconds(scene.dialogue);

            return (
              <div
                key={scene.id}
                onClick={() => onSelectSceneIndex(idx)}
                className={`rounded-2xl border p-4 transition-colors cursor-pointer space-y-3 ${
                  isActive
                    ? "border-[#7C3AED] bg-[#1B1728]"
                    : "border-[#252532] bg-[#16161C] hover:border-[#37374B]"
                }`}
              >
                {/* Scene Header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <span className="font-mono text-xs font-bold text-[#FACC15] tabular-nums">
                      {scene.timeRange}
                    </span>
                    <span className="text-sm font-bold text-white">
                      {tr("Cảnh", "Scene")} {idx + 1}: {scene.label}
                    </span>
                    {scene.isUserRealClip && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                        <Video className="h-3.5 w-3.5" />
                        {tr("Clip thật", "Real clip")}
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2" onClick={(e) => e.stopPropagation()}>
                    <span className="font-mono text-[11px] tabular-nums text-zinc-400">
                      {pace.words} {tr("từ", "w")} · ~{pace.seconds}s
                    </span>
                    <select
                      aria-label={tr(`Giọng đọc cho cảnh ${idx + 1}`, `Voice for scene ${idx + 1}`)}
                      value={scene.voice || voice}
                      onChange={(e) =>
                        updateScene(idx, { voice: e.target.value as VoiceOption })
                      }
                      className="rounded-lg border border-[#303042] bg-[#101016] px-2 py-1 text-xs text-zinc-200 focus:border-[#7C3AED] focus:outline-none cursor-pointer"
                    >
                      {VOICE_OPTIONS.map((v) => (
                        <option key={v} value={v}>
                          {localizeVoice(v, lang)}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Editable Dialogue + Linked Image */}
                <div className="flex flex-col sm:flex-row gap-3">
                  <div className="flex-1 space-y-1.5">
                    <textarea
                      rows={3}
                      value={scene.dialogue}
                      onClick={(e) => e.stopPropagation()}
                      onFocus={() => onSelectSceneIndex(idx)}
                      onChange={(e) => updateScene(idx, { dialogue: e.target.value })}
                      className="w-full rounded-xl border border-[#2C2C3C] bg-[#0F0F14] px-3 py-2 text-sm leading-relaxed text-white focus:border-[#7C3AED] focus:outline-none resize-none"
                    />
                    <p className="text-xs text-zinc-500">
                      {tr("Gợi ý hình:", "Visual:")}{" "}
                      <span className="text-zinc-400">{scene.visualNote}</span>
                    </p>
                  </div>

                  {/* Scene Visual Thumbnail + Switcher */}
                  <div
                    className="flex sm:flex-col items-center sm:items-stretch gap-2 sm:w-24 shrink-0"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="h-16 w-16 sm:h-auto sm:w-full sm:aspect-square overflow-hidden rounded-xl border border-[#2E2E3F] bg-[#0F0F14] shrink-0">
                      {scene.isUserRealClip && scene.realClipUrl ? (
                        <video
                          src={scene.realClipUrl}
                          muted
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ProductVisual
                          imageUrl={linkedImg?.imageUrl}
                          artVariant={linkedImg?.artVariant}
                          accentHex={linkedImg?.accentHex}
                          alt={linkedImg?.label || product.name}
                          label={linkedImg?.label}
                          className="h-full w-full"
                        />
                      )}
                    </div>
                    {!scene.isUserRealClip && (
                      <select
                        aria-label={tr(`Đổi ảnh cho cảnh ${idx + 1}`, `Change image for scene ${idx + 1}`)}
                        value={scene.imageId}
                        onChange={(e) => updateScene(idx, { imageId: e.target.value })}
                        className="flex-1 sm:flex-none sm:w-full rounded-lg border border-[#2C2C3E] bg-[#101016] px-1.5 py-1 text-[11px] text-zinc-300 focus:border-[#7C3AED] focus:outline-none cursor-pointer"
                      >
                        {availableImages.map((img, i) => (
                          <option key={img.id} value={img.id}>
                            {tr("Ảnh", "Photo")} {i + 1}: {img.label.slice(0, 12)}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </section>
      )}

      {/* Tab 2: Caption & Hashtags */}
      {activeEditorTab === "caption" && (
        <section className="rounded-2xl border border-[#252532] bg-[#16161C] p-5 space-y-4">
          <div className="flex items-center justify-between gap-3">
            <div>
              <h2 className="text-sm font-bold text-white">
                {editorial
                  ? tr("Caption & Hashtag đăng TikTok / Facebook / YouTube Shorts", "Caption & Hashtags for TikTok / Facebook / Shorts")
                  : tr("Caption & Hashtag đăng TikTok / Shopee / Reels", "Caption & Hashtags for TikTok / Shopee / Reels")}
              </h2>
              <p className="mt-0.5 text-xs text-zinc-400">
                {tr(
                  "AI viết sẵn tối ưu giữ chân & tương tác — bấm 1 lần để sao chép toàn bộ.",
                  "Pre-written for retention & engagement — copy everything in 1 click."
                )}
              </p>
            </div>
            <button
              type="button"
              onClick={handleCopyCaption}
              className="inline-flex items-center gap-1.5 rounded-xl bg-[#FACC15] px-3.5 py-2 text-xs font-extrabold text-[#0F0F0F] hover:bg-[#FDE047] cursor-pointer whitespace-nowrap shrink-0"
            >
              {copiedCaption ? (
                <Check className="h-3.5 w-3.5" />
              ) : (
                <Copy className="h-3.5 w-3.5" />
              )}
              <span>{copiedCaption ? tr("Đã Copy!", "Copied!") : tr("Copy Toàn Bộ", "Copy All")}</span>
            </button>
          </div>

          <textarea
            rows={6}
            value={caption}
            onChange={(e) => onChangeCaption(e.target.value)}
            className="w-full rounded-xl border border-[#2C2C3C] bg-[#0F0F14] px-3.5 py-3 text-sm leading-relaxed text-zinc-100 focus:border-[#7C3AED] focus:outline-none resize-none"
          />

          <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-xs font-medium text-[#C084FC]">
            {hashtags.map((tag) => (
              <span key={tag}>{tag}</span>
            ))}
          </div>

          {/* Quick Download / Save footer inside Caption tab for convenience */}
          <div className="flex flex-wrap items-center justify-between gap-3 border-t border-[#252532] pt-4">
            <span className="text-xs text-zinc-400">
              {isPro
                ? tr("Gói Pro · Xuất MP4 HD không logo", "Pro Plan · Watermark-free HD MP4")
                : tr("Gói Miễn Phí · Kèm chữ ký nhỏ VidSale", "Free Plan · Small VidSale watermark")}
            </span>
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={onDownloadVideo}
                disabled={isDownloadingVideo || scenes.length === 0}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#7C3AED]/60 bg-[#7C3AED]/15 px-3.5 py-2 text-xs font-bold text-white hover:bg-[#7C3AED]/25 cursor-pointer disabled:opacity-60 whitespace-nowrap"
              >
                {isDownloadingVideo ? (
                  <Loader2 className="h-3.5 w-3.5 animate-spin" />
                ) : (
                  <Download className="h-3.5 w-3.5" />
                )}
                <span>
                  {isDownloadingVideo
                    ? downloadProgressText || tr("Đang xuất...", "Exporting...")
                    : tr("Tải Video MP4 HD", "Download HD MP4")}
                </span>
              </button>
              <button
                type="button"
                onClick={onStartNewVideo}
                className="inline-flex items-center gap-1.5 rounded-xl border border-[#2F2F40] bg-[#1B1B24] px-3.5 py-2 text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer whitespace-nowrap"
              >
                <Plus className="h-3.5 w-3.5" />
                <span>{tr("Video Mới", "New Video")}</span>
              </button>
            </div>
          </div>
        </section>
      )}
    </div>
  );
}
