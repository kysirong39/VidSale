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
  const [copiedCaption, setCopiedCaption] = useState(false);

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
    <div className="space-y-6">
      {/* Top Action Card: Generate AI Script & Video */}
      <section className="rounded-2xl border border-[#262634] bg-[#16161C] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-start justify-between gap-4">
          <div>
            <p className="text-xs font-semibold text-[#EC4899]">
              Bước 4 · Biên tập kịch bản & Xuất bản HD
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-extrabold text-white">
              {product.name}
            </h1>
            <p className="mt-1 text-xs text-zinc-400 tabular-nums">
              {formatSpec.name} · {styleConfig.duration}s · {styleConfig.aspectRatio} ·{" "}
              {styleConfig.tone} · MC {avatar.name} · Ước tính đọc ~{totalEstSeconds}s
            </p>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2E2E3D] bg-[#1B1B24] px-3 py-2 text-xs font-semibold text-zinc-300 hover:border-[#7C3AED] hover:text-white cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Bước 3</span>
            </button>

            <button
              type="button"
              onClick={onStartNewVideo}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#FACC15]/50 bg-[#FACC15]/12 px-3.5 py-2 text-xs font-bold text-[#FDE047] hover:bg-[#FACC15] hover:text-[#0F0F0F] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>Tạo Video Mới</span>
            </button>
          </div>
        </div>

        {/* Main Generate AI Button */}
        <button
          type="button"
          onClick={onGenerateVideoAI}
          disabled={isGenerating}
          className="w-full inline-flex items-center justify-center gap-2.5 rounded-xl bg-gradient-to-r from-[#7C3AED] via-[#B8329F] to-[#EC4899] px-6 py-4 text-base font-extrabold text-white shadow-lg shadow-[#7C3AED]/20 transition-all hover:brightness-110 active:scale-[0.99] disabled:opacity-75 cursor-pointer"
        >
          {isGenerating ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Sparkles className="h-5 w-5" />
          )}
          <span>
            {isGenerating
              ? generationStageText
              : hasGeneratedVideo
                ? `Viết Lại Kịch Bản ${formatSpec.shortName} Bằng AI`
                : `Tạo Kịch Bản ${formatSpec.shortName} Bằng AI`}
          </span>
        </button>

        {/* Generation Staged Progress Bar */}
        {isGenerating && (
          <div className="rounded-xl border border-[#7C3AED]/40 bg-[#1B172B] p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs font-semibold">
              <span className="text-zinc-200">{generationStageText}</span>
              <span className="font-mono tabular-nums text-[#FACC15]">{generationProgress}%</span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#2B2444]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] via-[#EC4899] to-[#FACC15] transition-all duration-500"
                style={{ width: `${generationProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Real API Error Notice */}
        {generationError && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3.5 text-xs text-red-200 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-red-300">Không thể gọi AI tạo kịch bản</p>
              <p className="mt-0.5 text-red-200/90">{generationError}</p>
            </div>
          </div>
        )}
      </section>

      {/* Scene Cards List */}
      <section className="space-y-3.5">
        <div className="flex items-center justify-between">
          <h2 className="text-sm font-bold text-white">
            Kịch bản chi tiết ({scenes.length} cảnh · {formatSpec.shortName})
          </h2>
          <span className="text-xs text-zinc-400">
            Sửa lời thoại là phụ đề & giọng đọc tự khớp theo ngay
          </span>
        </div>

        <div className="space-y-3.5">
          {scenes.map((scene, idx) => {
            const isActive = idx === activeSceneIndex;
            const linkedImg =
              availableImages.find((i) => i.id === scene.imageId) || availableImages[0];
            const pace = estimateSpeakingSeconds(scene.dialogue);

            return (
              <div
                key={scene.id}
                onClick={() => onSelectSceneIndex(idx)}
                className={`rounded-2xl border p-4 sm:p-5 transition-colors cursor-pointer space-y-3.5 ${
                  isActive
                    ? "border-[#7C3AED] bg-[#1B1728]"
                    : "border-[#252532] bg-[#16161C] hover:border-[#37374B]"
                }`}
              >
                {/* Scene Header */}
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <span className="font-mono text-xs font-bold text-[#FACC15] tabular-nums">
                      {scene.timeRange}
                    </span>
                    <span className="text-sm font-bold text-white">
                      Cảnh {idx + 1}: {scene.label}
                    </span>
                    {scene.isUserRealClip && (
                      <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-400">
                        <Video className="h-3.5 w-3.5" />
                        Clip thật của bạn
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-2.5" onClick={(e) => e.stopPropagation()}>
                    <span className="font-mono text-[11px] tabular-nums text-zinc-400">
                      {pace.words} từ · ~{pace.seconds}s
                    </span>
                    <select
                      aria-label={`Giọng đọc cho cảnh ${idx + 1}`}
                      value={scene.voice || voice}
                      onChange={(e) =>
                        updateScene(idx, { voice: e.target.value as VoiceOption })
                      }
                      className="rounded-lg border border-[#303042] bg-[#101016] px-2.5 py-1 text-xs text-zinc-200 focus:border-[#7C3AED] focus:outline-none cursor-pointer"
                    >
                      {VOICE_OPTIONS.map((v) => (
                        <option key={v} value={v}>
                          {v}
                        </option>
                      ))}
                    </select>
                  </div>
                </div>

                {/* Editable Dialogue + Linked Image */}
                <div className="flex flex-col sm:flex-row gap-3.5">
                  <div className="flex-1 space-y-2">
                    <textarea
                      rows={3}
                      value={scene.dialogue}
                      onClick={(e) => e.stopPropagation()}
                      onFocus={() => onSelectSceneIndex(idx)}
                      onChange={(e) => updateScene(idx, { dialogue: e.target.value })}
                      className="w-full rounded-xl border border-[#2C2C3C] bg-[#0F0F14] px-3.5 py-2.5 text-sm leading-relaxed text-white focus:border-[#7C3AED] focus:outline-none resize-none"
                    />
                    <p className="text-xs text-zinc-400">
                      Gợi ý khung hình: <span className="text-zinc-300">{scene.visualNote}</span>
                    </p>
                  </div>

                  {/* Scene Visual Thumbnail + Switcher */}
                  <div
                    className="sm:w-28 shrink-0 space-y-1.5"
                    onClick={(e) => e.stopPropagation()}
                  >
                    <div className="aspect-square w-full overflow-hidden rounded-xl border border-[#2E2E3F] bg-[#0F0F14]">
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
                        aria-label={`Đổi ảnh cho cảnh ${idx + 1}`}
                        value={scene.imageId}
                        onChange={(e) => updateScene(idx, { imageId: e.target.value })}
                        className="w-full rounded-lg border border-[#2C2C3E] bg-[#101016] px-1.5 py-1 text-[11px] text-zinc-300 focus:border-[#7C3AED] focus:outline-none cursor-pointer"
                      >
                        {availableImages.map((img, i) => (
                          <option key={img.id} value={img.id}>
                            Ảnh {i + 1}: {img.label.slice(0, 14)}
                          </option>
                        ))}
                      </select>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Auto-generated Caption & Hashtags */}
      <section className="rounded-2xl border border-[#252532] bg-[#16161C] p-5 space-y-3.5">
        <div className="flex items-center justify-between gap-3">
          <div>
            <h2 className="text-sm font-bold text-white">
              {editorial
                ? "Caption & Hashtag đăng TikTok / Facebook / YouTube Shorts"
                : "Caption & Hashtag đăng TikTok / Shopee / Reels"}
            </h2>
            <p className="text-xs text-zinc-400">
              AI viết sẵn tối ưu giữ chân & tương tác — bấm 1 lần để sao chép toàn bộ.
            </p>
          </div>
          <button
            type="button"
            onClick={handleCopyCaption}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#323244] bg-[#1E1E28] px-3.5 py-2 text-xs font-semibold text-white hover:border-[#7C3AED] cursor-pointer whitespace-nowrap"
          >
            {copiedCaption ? (
              <Check className="h-3.5 w-3.5 text-emerald-400" />
            ) : (
              <Copy className="h-3.5 w-3.5" />
            )}
            <span>{copiedCaption ? "Đã Copy!" : "Copy Caption"}</span>
          </button>
        </div>

        <textarea
          rows={4}
          value={caption}
          onChange={(e) => onChangeCaption(e.target.value)}
          className="w-full rounded-xl border border-[#2C2C3C] bg-[#0F0F14] px-3.5 py-2.5 text-sm leading-relaxed text-zinc-100 focus:border-[#7C3AED] focus:outline-none resize-none"
        />

        <div className="flex flex-wrap gap-x-2.5 gap-y-1 text-xs font-medium text-[#C084FC]">
          {hashtags.map((tag) => (
            <span key={tag}>{tag}</span>
          ))}
        </div>
      </section>

      {/* Export & Save Actions */}
      <section className="rounded-2xl border border-[#262634] bg-[#16161C] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white">Xuất Bản & Lưu Video</h2>
          <span className="text-xs text-zinc-400">
            {isPro ? "Gói Pro · Xuất HD không logo" : "Gói Miễn Phí · Kèm chữ ký nhỏ VidSale"}
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onDownloadVideo}
            disabled={isDownloadingVideo || scenes.length === 0}
            className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-4 py-3 text-sm font-extrabold text-[#0F0F0F] hover:bg-[#FDE047] active:scale-[0.98] transition-all cursor-pointer disabled:opacity-70"
          >
            {isDownloadingVideo ? (
              <Loader2 className="h-4 w-4 animate-spin" />
            ) : (
              <Download className="h-4 w-4" />
            )}
            <span className="truncate">
              {isDownloadingVideo
                ? downloadProgressText || "Đang xuất video HD..."
                : isPro
                  ? "Tải Video HD (Không Logo)"
                  : "Tải Video HD (Có Logo)"}
            </span>
          </button>

          {!isPro ? (
            <button
              type="button"
              onClick={onGoToPricing}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#7C3AED] bg-[#7C3AED]/15 px-4 py-3 text-sm font-bold text-[#DDD6FE] hover:bg-[#7C3AED]/25 transition-colors cursor-pointer"
            >
              <Crown className="h-4 w-4 text-[#FACC15]" />
              <span>Tải Không Logo — Nâng Cấp Pro</span>
            </button>
          ) : (
            <button
              type="button"
              onClick={onOpenShareModal}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#EC4899]/60 bg-[#EC4899]/15 px-4 py-3 text-sm font-bold text-white hover:bg-[#EC4899]/25 transition-colors cursor-pointer"
            >
              <Share2 className="h-4 w-4" />
              <span>Chia Sẻ Facebook / TikTok</span>
            </button>
          )}
        </div>

        <div className="flex flex-wrap items-center gap-3">
          {!isPro && (
            <button
              type="button"
              onClick={onOpenShareModal}
              className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-[#2F2F40] bg-[#1B1B24] px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:border-[#EC4899] hover:text-white cursor-pointer whitespace-nowrap"
            >
              <Share2 className="h-4 w-4 text-[#EC4899]" />
              <span>Chia Sẻ Facebook / TikTok</span>
            </button>
          )}

          <button
            type="button"
            onClick={onSaveToMyVideos}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-[#2F2F40] bg-[#1B1B24] px-4 py-2.5 text-xs font-semibold text-zinc-200 hover:border-[#7C3AED] hover:text-white cursor-pointer whitespace-nowrap"
          >
            <BookmarkCheck className="h-4 w-4 text-[#7C3AED]" />
            <span>Lưu Vào Video Của Tôi</span>
          </button>

          <button
            type="button"
            onClick={onStartNewVideo}
            className="flex-1 inline-flex items-center justify-center gap-2 rounded-xl border border-[#FACC15]/45 bg-[#FACC15]/10 px-4 py-2.5 text-xs font-bold text-[#FDE047] hover:bg-[#FACC15] hover:text-[#0F0F0F] transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4 stroke-[2.5]" />
            <span>Tạo Video Mới</span>
          </button>
        </div>
      </section>
    </div>
  );
}
