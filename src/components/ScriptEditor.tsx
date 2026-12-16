import { useState } from "react";
import {
  AlertTriangle,
  ArrowDown,
  ArrowLeft,
  ArrowUp,
  BookmarkCheck,
  Check,
  Copy,
  Crown,
  Download,
  GripVertical,
  Loader2,
  Plus,
  Share2,
  Sparkles,
  Trash2,
  Video,
  X,
} from "lucide-react";
import type {
  AIAvatar,
  ProductInfo,
  ScriptScene,
  VideoStyleConfig,
  VoiceOption,
} from "../types";
import { ProductVisual } from "./VisualAsset";

interface ScriptEditorProps {
  product: ProductInfo;
  scenes: ScriptScene[];
  activeSceneIndex: number;
  onSelectSceneIndex: (index: number) => void;
  onUpdateScenes: (scenes: ScriptScene[]) => void;
  caption: string;
  onChangeCaption: (caption: string) => void;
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
  isDownloadingVideo?: boolean;
  downloadProgressText?: string;
  onOpenShareModal: () => void;
  onGoToPricing: () => void;
  onBack: () => void;
  onStartNewVideo: () => void;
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
  voice,
  isPro,
  isGenerating,
  generationStageText,
  generationProgress,
  generationError,
  hasGeneratedVideo,
  onGenerateVideoAI,
  onSaveToMyVideos,
  onDownloadVideo,
  isDownloadingVideo = false,
  downloadProgressText = "",
  onOpenShareModal,
  onGoToPricing,
  onBack,
  onStartNewVideo,
}: ScriptEditorProps) {
  const [dragIndex, setDragIndex] = useState<number | null>(null);
  const [copiedCaption, setCopiedCaption] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [pickingImageForSceneId, setPickingImageForSceneId] = useState<string | null>(null);

  const selectedImages = product.images.filter((i) => i.selected);
  const availableImages = selectedImages.length > 0 ? selectedImages : product.images;

  const updateScene = (id: string, patch: Partial<ScriptScene>) => {
    onUpdateScenes(
      scenes.map((scene) => (scene.id === id ? { ...scene, ...patch } : scene))
    );
  };

  const deleteScene = (id: string) => {
    if (scenes.length <= 1) return;
    const next = scenes.filter((s) => s.id !== id);
    onUpdateScenes(next);
    if (activeSceneIndex >= next.length) {
      onSelectSceneIndex(Math.max(0, next.length - 1));
    }
  };

  const addScene = () => {
    const newScene: ScriptScene = {
      id: `scene-${Date.now()}`,
      label: `CẢNH ${scenes.length + 1}`,
      timeRange: "25-30s",
      dialogue: `Bổ sung thêm lý do nên mua ${product.name} ngay hôm nay nhé!`,
      visualNote: "Chuyển góc sản phẩm sắc nét",
      imageId: availableImages[scenes.length % availableImages.length]?.id || "img-1",
      voice,
    };
    const next = [...scenes, newScene];
    onUpdateScenes(next);
    onSelectSceneIndex(next.length - 1);
  };

  const moveScene = (fromIndex: number, toIndex: number) => {
    if (toIndex < 0 || toIndex >= scenes.length || fromIndex === toIndex) return;
    const next = [...scenes];
    const [moved] = next.splice(fromIndex, 1);
    next.splice(toIndex, 0, moved);
    onUpdateScenes(next);
    onSelectSceneIndex(toIndex);
  };

  const handleDragStart = (index: number) => {
    setDragIndex(index);
  };

  const handleDragOver = (e: React.DragEvent, index: number) => {
    e.preventDefault();
    if (dragIndex === null || dragIndex === index) return;
    moveScene(dragIndex, index);
    setDragIndex(index);
  };

  const handleCopyCaption = async () => {
    const fullText = `${caption.trim()}\n\n${hashtags.join(" ")}`;
    try {
      await navigator.clipboard.writeText(fullText);
    } catch {
      // Fallback textarea copy if clipboard API blocked inside iframe
      const el = document.createElement("textarea");
      el.value = fullText;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    setCopiedCaption(true);
    window.setTimeout(() => setCopiedCaption(false), 2200);
  };

  const handleSaveClick = () => {
    onSaveToMyVideos();
    setSavedNotice(true);
    window.setTimeout(() => setSavedNotice(false), 2500);
  };

  return (
    <div className="space-y-6">
      {/* Top Primary Action CTA */}
      <div className="rounded-2xl border border-[#262634] bg-[#16161C] p-5 sm:p-6 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <p className="text-xs font-semibold text-[#EC4899]">
              Bước 4 · Trình chỉnh sửa kịch bản & xuất video AI
            </p>
            <h1 className="mt-1 text-xl sm:text-2xl font-extrabold text-white">
              {product.name}
            </h1>
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={onBack}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#2D2D3B] bg-[#1D1D26] px-3 py-2 text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer whitespace-nowrap"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              <span>Đổi Nhân Vật</span>
            </button>
            <button
              type="button"
              onClick={onStartNewVideo}
              className="inline-flex items-center gap-1.5 rounded-lg border border-[#FACC15]/50 bg-[#FACC15]/15 px-3 py-2 text-xs font-bold text-[#FDE047] hover:bg-[#FACC15] hover:text-[#0F0F0F] transition-colors cursor-pointer whitespace-nowrap"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>Tạo Video Mới</span>
            </button>
          </div>
        </div>

        <button
          type="button"
          onClick={onGenerateVideoAI}
          disabled={isGenerating}
          className="w-full flex items-center justify-center gap-2.5 rounded-2xl bg-[#FACC15] px-6 py-4 text-base sm:text-lg font-extrabold text-[#0F0F0F] shadow-lg transition-all duration-150 hover:bg-[#FDE047] active:scale-[0.99] disabled:opacity-75 cursor-pointer"
        >
          {isGenerating ? (
            <Loader2 className="h-5 w-5 animate-spin" />
          ) : (
            <Sparkles className="h-5 w-5 fill-[#0F0F0F]" />
          )}
          <span>
            {isGenerating ? generationStageText : "TẠO VIDEO AI BẰNG VIDSALE"}
          </span>
        </button>

        {/* 5-Second Loading Animation */}
        {isGenerating && (
          <div className="rounded-xl border border-[#7C3AED]/45 bg-[#1B162C] p-4 space-y-2.5">
            <div className="flex items-center justify-between text-xs">
              <span className="font-semibold text-white">{generationStageText}</span>
              <span className="font-mono tabular-nums text-[#FACC15]">
                {generationProgress}%
              </span>
            </div>
            <div className="h-2 w-full overflow-hidden rounded-full bg-[#2A2442]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] via-[#EC4899] to-[#FACC15] transition-all duration-500"
                style={{ width: `${generationProgress}%` }}
              />
            </div>
          </div>
        )}

        {/* Real API Error Display (Never silently swallowed) */}
        {generationError && !isGenerating && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 p-3.5 text-xs text-red-200 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-red-300">Không thể tạo kịch bản từ Gemini AI</p>
              <p className="mt-0.5 text-red-200/90">{generationError}</p>
            </div>
          </div>
        )}

        {/* Yellow Disclaimer Warning */}
        <div className="rounded-xl border border-[#FACC15]/35 bg-[#FACC15]/10 px-4 py-3 text-xs text-[#FEF08A] flex items-start gap-2.5">
          <AlertTriangle className="h-4 w-4 text-[#FACC15] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            VidSale nhắc bạn: Hãy kiểm tra lại giá và thông tin sản phẩm trước khi đăng. AI có thể tạo thông tin chưa chính xác.
          </p>
        </div>
      </div>

      {/* Timeline Scenes Editor */}
      <div className="space-y-3">
        <div className="flex items-center justify-between">
          <div>
            <h2 className="text-base font-bold text-white">
              Timeline Kịch Bản ({scenes.length} cảnh)
            </h2>
            <p className="text-xs text-zinc-400">
              Sửa lời thoại trực tiếp, kéo thả đổi thứ tự cảnh — Preview bên phải tự cập nhật ngay.
            </p>
          </div>
          <button
            type="button"
            onClick={addScene}
            className="inline-flex items-center gap-1.5 rounded-xl border border-[#7C3AED]/60 bg-[#7C3AED]/15 px-3.5 py-2 text-xs font-semibold text-[#DDD6FE] hover:bg-[#7C3AED]/25 transition-colors cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-3.5 w-3.5" />
            <span>Thêm Cảnh</span>
          </button>
        </div>

        <div className="space-y-3">
          {scenes.map((scene, index) => {
            const isActive = index === activeSceneIndex;
            const imgObj =
              product.images.find((i) => i.id === scene.imageId) || availableImages[0];

            return (
              <div
                key={scene.id}
                draggable
                onDragStart={() => handleDragStart(index)}
                onDragOver={(e) => handleDragOver(e, index)}
                onDragEnd={() => setDragIndex(null)}
                onClick={() => onSelectSceneIndex(index)}
                className={`rounded-2xl border p-4 transition-colors cursor-pointer ${
                  scene.isUserRealClip
                    ? isActive
                      ? "border-[#FACC15] bg-[#221F14]"
                      : "border-[#FACC15]/50 bg-[#1B1913]"
                    : isActive
                      ? "border-[#7C3AED] bg-[#1C182B]"
                      : "border-[#262634] bg-[#16161C] hover:border-[#37374A]"
                }`}
              >
                <div className="flex items-start gap-3">
                  {/* Drag Handle & Reorder */}
                  <div className="flex flex-col items-center gap-1 pt-1 text-zinc-500">
                    <GripVertical className="h-4 w-4 cursor-grab active:cursor-grabbing" />
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveScene(index, index - 1);
                      }}
                      disabled={index === 0}
                      className="p-0.5 hover:text-white disabled:opacity-30 cursor-pointer"
                      aria-label="Chuyển cảnh lên"
                    >
                      <ArrowUp className="h-3.5 w-3.5" />
                    </button>
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        moveScene(index, index + 1);
                      }}
                      disabled={index === scenes.length - 1}
                      className="p-0.5 hover:text-white disabled:opacity-30 cursor-pointer"
                      aria-label="Chuyển cảnh xuống"
                    >
                      <ArrowDown className="h-3.5 w-3.5" />
                    </button>
                  </div>

                  {/* Scene Thumbnail / Real Video Preview */}
                  <div className="shrink-0">
                    <button
                      type="button"
                      onClick={(e) => {
                        e.stopPropagation();
                        if (!scene.isUserRealClip) {
                          setPickingImageForSceneId(
                            pickingImageForSceneId === scene.id ? null : scene.id
                          );
                        }
                      }}
                      title={
                        scene.isUserRealClip
                          ? "Clip thật bạn đã tải lên"
                          : "Bấm để đổi ảnh minh họa cho cảnh này"
                      }
                      className="relative h-24 w-[68px] overflow-hidden rounded-xl border border-[#323244] bg-[#0F0F13] cursor-pointer group"
                    >
                      {scene.isUserRealClip && scene.realClipUrl ? (
                        <video
                          src={scene.realClipUrl}
                          muted
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <ProductVisual
                          imageUrl={imgObj?.imageUrl}
                          artVariant={imgObj?.artVariant}
                          accentHex={imgObj?.accentHex}
                          alt={imgObj?.label || scene.label}
                          label={imgObj?.label}
                          className="h-full w-full"
                        />
                      )}
                      {!scene.isUserRealClip && (
                        <span className="absolute inset-x-0 bottom-0 bg-black/75 py-0.5 text-[10px] font-medium text-white text-center opacity-0 group-hover:opacity-100 transition-opacity">
                          Đổi ảnh
                        </span>
                      )}
                    </button>
                  </div>

                  {/* Scene Details & Direct Dialogue Textarea */}
                  <div className="min-w-0 flex-1 space-y-2">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <div className="flex flex-wrap items-center gap-2 text-xs">
                        <input
                          type="text"
                          value={scene.timeRange}
                          onChange={(e) => updateScene(scene.id, { timeRange: e.target.value })}
                          onClick={(e) => e.stopPropagation()}
                          aria-label="Thời gian cảnh"
                          className="w-16 rounded-md border border-[#2F2F3F] bg-[#0F0F13] px-2 py-0.5 font-mono text-xs tabular-nums text-[#FACC15] focus:border-[#7C3AED] focus:outline-none"
                        />
                        <span
                          className={`font-bold ${
                            scene.isUserRealClip ? "text-[#FACC15]" : "text-white"
                          }`}
                        >
                          {scene.isUserRealClip ? "Cảnh Thật - Của Bạn" : `Cảnh ${index + 1}: ${scene.label}`}
                        </span>
                        <span aria-hidden="true" className="text-zinc-600">·</span>
                        <span className="text-zinc-400">{scene.voice}</span>
                      </div>

                      <button
                        type="button"
                        onClick={(e) => {
                          e.stopPropagation();
                          deleteScene(scene.id);
                        }}
                        disabled={scenes.length <= 1}
                        className="rounded-lg p-1.5 text-zinc-500 hover:bg-red-500/15 hover:text-red-400 disabled:opacity-30 cursor-pointer"
                        aria-label="Xóa cảnh"
                      >
                        <Trash2 className="h-4 w-4" />
                      </button>
                    </div>

                    {scene.isUserRealClip && scene.realClipName && (
                      <div className="flex items-center gap-1.5 text-xs text-[#FDE047]">
                        <Video className="h-3.5 w-3.5" />
                        <span className="truncate">Tệp đã chèn: {scene.realClipName}</span>
                      </div>
                    )}

                    <textarea
                      rows={2}
                      value={scene.dialogue}
                      onChange={(e) => updateScene(scene.id, { dialogue: e.target.value })}
                      onClick={(e) => {
                        e.stopPropagation();
                        onSelectSceneIndex(index);
                      }}
                      placeholder="Nhập lời thoại cho cảnh này..."
                      className="w-full rounded-xl border border-[#2C2C3B] bg-[#0F0F14] px-3 py-2 text-sm leading-relaxed text-white placeholder:text-zinc-500 focus:border-[#7C3AED] focus:outline-none resize-none"
                    />

                    {scene.visualNote && (
                      <p className="text-xs text-zinc-400">
                        Gợi ý hình ảnh: {scene.visualNote}
                      </p>
                    )}

                    {/* Inline Scene Image Switcher */}
                    {pickingImageForSceneId === scene.id && (
                      <div
                        onClick={(e) => e.stopPropagation()}
                        className="mt-2 rounded-xl border border-[#323244] bg-[#101016] p-2.5"
                      >
                        <div className="flex items-center justify-between mb-2">
                          <span className="text-[11px] font-semibold text-zinc-300">
                            Chọn ảnh cho Cảnh {index + 1}
                          </span>
                          <button
                            type="button"
                            onClick={() => setPickingImageForSceneId(null)}
                            className="text-zinc-400 hover:text-white cursor-pointer"
                          >
                            <X className="h-3.5 w-3.5" />
                          </button>
                        </div>
                        <div className="grid grid-cols-6 gap-2">
                          {availableImages.map((img) => (
                            <button
                              key={img.id}
                              type="button"
                              onClick={() => {
                                updateScene(scene.id, { imageId: img.id });
                                setPickingImageForSceneId(null);
                              }}
                              className={`aspect-[3/4] overflow-hidden rounded-lg border-2 cursor-pointer ${
                                scene.imageId === img.id
                                  ? "border-[#EC4899]"
                                  : "border-transparent opacity-75 hover:opacity-100"
                              }`}
                            >
                              <ProductVisual
                                imageUrl={img.imageUrl}
                                artVariant={img.artVariant}
                                accentHex={img.accentHex}
                                alt={img.label}
                                className="h-full w-full"
                              />
                            </button>
                          ))}
                        </div>
                      </div>
                    )}
                  </div>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Auto Caption & Hashtag Box */}
      <div className="rounded-2xl border border-[#262634] bg-[#16161C] p-5 space-y-3">
        <div className="flex items-center justify-between gap-2">
          <h2 className="text-sm font-bold text-white">
            Caption & Hashtag Đăng TikTok / Shopee Video
          </h2>
          <span className="text-xs text-zinc-400">Chỉnh sửa trực tiếp</span>
        </div>

        <textarea
          rows={4}
          value={caption}
          onChange={(e) => onChangeCaption(e.target.value)}
          className="w-full rounded-xl border border-[#2C2C3B] bg-[#0F0F14] px-3.5 py-2.5 text-sm leading-relaxed text-zinc-100 focus:border-[#7C3AED] focus:outline-none resize-none"
        />

        <p className="text-xs font-medium text-[#C084FC] break-words">
          {hashtags.join(" ")}
        </p>
      </div>

      {/* Post-Creation Save / Share + Primary Download & Copy Buttons */}
      <div className="rounded-2xl border border-[#262634] bg-[#16161C] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[#252532] pb-4">
          <div className="text-xs text-zinc-300">
            {hasGeneratedVideo
              ? "Video AI đã sẵn sàng — bạn có thể lưu vào Video Của Tôi hoặc chia sẻ ngay."
              : "Lưu bản nháp vào Video Của Tôi hoặc bấm Tải Video Xuống bất kỳ lúc nào."}
          </div>
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={handleSaveClick}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2E2E3F] bg-[#1C1C26] px-3.5 py-2 text-xs font-semibold text-white hover:border-[#7C3AED] cursor-pointer whitespace-nowrap"
            >
              {savedNotice ? (
                <Check className="h-3.5 w-3.5 text-emerald-400" />
              ) : (
                <BookmarkCheck className="h-3.5 w-3.5 text-[#7C3AED]" />
              )}
              <span>{savedNotice ? "Đã Lưu Vào Video Của Tôi" : "Lưu Vào Video Của Tôi"}</span>
            </button>

            <button
              type="button"
              onClick={onOpenShareModal}
              className="inline-flex items-center gap-1.5 rounded-xl border border-[#2E2E3F] bg-[#1C1C26] px-3.5 py-2 text-xs font-semibold text-white hover:border-[#EC4899] cursor-pointer whitespace-nowrap"
            >
              <Share2 className="h-3.5 w-3.5 text-[#EC4899]" />
              <span>Chia Sẻ Lên Facebook / TikTok</span>
            </button>
          </div>
        </div>

        {/* 2 Big Bottom Action Buttons */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <button
            type="button"
            onClick={onDownloadVideo}
            disabled={isDownloadingVideo}
            className="flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] px-5 py-3.5 text-sm font-bold text-white hover:brightness-110 active:scale-[0.99] transition-all disabled:opacity-75 cursor-pointer"
          >
            {isDownloadingVideo ? (
              <Loader2 className="h-4 w-4 animate-spin shrink-0" />
            ) : (
              <Download className="h-4 w-4 shrink-0" />
            )}
            <span className="truncate">
              {isDownloadingVideo
                ? downloadProgressText || "Đang xuất video HD..."
                : isPro
                  ? "Tải Video Xuống HD (Không Logo)"
                  : "Tải Video Xuống HD (Logo VidSale)"}
            </span>
          </button>

          <button
            type="button"
            onClick={handleCopyCaption}
            className="flex items-center justify-center gap-2 rounded-xl border border-[#343446] bg-[#1D1D27] px-5 py-3.5 text-sm font-bold text-white hover:border-[#FACC15] transition-colors cursor-pointer"
          >
            {copiedCaption ? (
              <Check className="h-4 w-4 text-[#FACC15] shrink-0" />
            ) : (
              <Copy className="h-4 w-4 shrink-0" />
            )}
            <span className="truncate">
              {copiedCaption ? "Đã Sao Chép Caption + Hashtag!" : "Sao Chép Caption + Hashtag"}
            </span>
          </button>
        </div>

        {/* Clear Post-Creation Next Action: Create Brand New Video */}
        <button
          type="button"
          onClick={onStartNewVideo}
          className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#FACC15]/45 bg-[#FACC15]/12 px-5 py-3 text-sm font-extrabold text-[#FDE047] hover:bg-[#FACC15] hover:text-[#0F0F0F] transition-colors cursor-pointer"
        >
          <Plus className="h-4 w-4 stroke-[2.5]" />
          <span>Tạo Video Mới Cho Sản Phẩm Khác</span>
        </button>

        {!isPro && (
          <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-zinc-400 pt-1">
            <span>Bạn đang dùng gói Miễn Phí (tải xuống có logo VidSale).</span>
            <button
              type="button"
              onClick={onGoToPricing}
              className="inline-flex items-center gap-1 font-semibold text-[#FACC15] hover:underline cursor-pointer"
            >
              <Crown className="h-3.5 w-3.5" />
              <span>Nâng cấp Pro để tải xuống Không Logo</span>
            </button>
          </div>
        )}
      </div>
    </div>
  );
}
