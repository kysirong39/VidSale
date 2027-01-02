import { useState } from "react";
import {
  CopyPlus,
  Film,
  Play,
  Plus,
  Search,
  Trash2,
  X,
} from "lucide-react";
import type { AIAvatar, SavedVideo, SavedVideoStatus } from "../types";
import { INITIAL_AVATARS, getVideoFormatSpec } from "../data/mockData";
import { ProductVisual } from "./VisualAsset";
import { VideoPreview } from "./VideoPreview";
import { useLanguage } from "../i18n/LanguageContext";
import {
  localizeFormat,
  localizeStatus,
  localizeVoice,
} from "../i18n/localizedLabels";

interface MyVideosProps {
  videos: SavedVideo[];
  avatars: AIAvatar[];
  isPro: boolean;
  onCreateSimilar: (video: SavedVideo) => void;
  onUpdateStatus: (id: string, status: SavedVideoStatus) => void;
  onDeleteVideo: (id: string) => void;
  onCreateNew: () => void;
}

const STATUS_OPTIONS: SavedVideoStatus[] = ["Đã Tạo", "Đã Tải Xuống", "Đã Đăng"];

export function MyVideos({
  videos,
  avatars,
  isPro,
  onCreateSimilar,
  onUpdateStatus,
  onDeleteVideo,
  onCreateNew,
}: MyVideosProps) {
  const { lang, tr } = useLanguage();
  const [searchQuery, setSearchQuery] = useState("");
  const [statusFilter, setStatusFilter] = useState<"Tất cả" | SavedVideoStatus>("Tất cả");
  const [previewVideo, setPreviewVideo] = useState<SavedVideo | null>(null);
  const [modalSceneIdx, setModalSceneIdx] = useState(0);

  const filtered = videos.filter((v) => {
    const matchesSearch = v.productName
      .toLowerCase()
      .includes(searchQuery.trim().toLowerCase());
    const matchesStatus = statusFilter === "Tất cả" || v.status === statusFilter;
    return matchesSearch && matchesStatus;
  });

  const getStatusColor = (status: SavedVideoStatus) => {
    if (status === "Đã Đăng") return "text-emerald-400";
    if (status === "Đã Tải Xuống") return "text-[#FACC15]";
    return "text-[#C084FC]";
  };

  return (
    <div className="space-y-7">
      {/* Header */}
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-[#EC4899]">
            {tr("Kho Video Đa Định Dạng", "Multi-Format Video Vault")}
          </p>
          <h1 className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-white">
            {tr("Video Của Tôi", "My Videos")} ({videos.length})
          </h1>
          <p className="mt-1 text-sm text-zinc-400">
            {tr(
              "Tất cả video Tin tức, Tóm tắt, Bán hàng, Review và Affiliate của bạn được lưu tự động để xem lại hoặc nhân bản nhanh.",
              "All your News, Summary, Sales, Review, and Affiliate videos are auto-saved to replay or duplicate anytime."
            )}
          </p>
        </div>

        <button
          type="button"
          onClick={onCreateNew}
          className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-5 py-2.5 text-sm font-bold text-[#0F0F0F] hover:bg-[#FDE047] cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>{tr("Tạo Video Mới", "Create New Video")}</span>
        </button>
      </div>

      {/* Search & Status Filter */}
      <div className="flex flex-col md:flex-row items-stretch md:items-center justify-between gap-3">
        <div className="relative flex-1 max-w-md">
          <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-zinc-500" />
          <input
            type="search"
            value={searchQuery}
            onChange={(e) => setSearchQuery(e.target.value)}
            placeholder={tr("Tìm kiếm video theo tiêu đề hoặc tên sản phẩm...", "Search videos by title or product name...")}
            className="w-full rounded-xl border border-[#2A2A38] bg-[#14141A] py-2.5 pl-10 pr-4 text-sm text-white placeholder:text-zinc-500 focus:border-[#7C3AED] focus:outline-none"
          />
        </div>

        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-[#252532] bg-[#14141A] p-1">
          {(["Tất cả", ...STATUS_OPTIONS] as const).map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setStatusFilter(st)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                statusFilter === st
                  ? "bg-[#7C3AED] text-white"
                  : "text-zinc-400 hover:text-white"
              }`}
            >
              {localizeStatus(st, lang)}
            </button>
          ))}
        </div>
      </div>

      {/* Empty State */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-[#252532] bg-[#16161C] p-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-xl bg-[#22222F] text-[#7C3AED]">
            <Film className="h-6 w-6" />
          </div>
          <h2 className="mt-4 text-base font-bold text-white">
            {videos.length === 0
              ? tr("Bạn chưa có video nào được lưu", "No saved videos yet")
              : tr("Không tìm thấy video phù hợp", "No matching videos found")}
          </h2>
          <p className="mt-1 text-sm text-zinc-400">
            {videos.length === 0
              ? tr(
                  "Dán link: shopee, tiktok, youtube, web, tin tức,... để VidSale tạo video đầu tiên ngay.",
                  "Paste a link from Shopee, TikTok, YouTube, web, or news to create your first AI video."
                )
              : tr("Thử đổi từ khóa tìm kiếm hoặc chọn bộ lọc trạng thái khác.", "Try a different keyword or status filter.")}
          </p>
          <button
            type="button"
            onClick={onCreateNew}
            className="mt-5 inline-flex items-center gap-2 rounded-xl bg-[#FACC15] px-5 py-2.5 text-sm font-bold text-[#0F0F0F] hover:bg-[#FDE047] cursor-pointer"
          >
            <Plus className="h-4 w-4" />
            <span>{tr("Tạo Video Đầu Tiên", "Create First Video")}</span>
          </button>
        </div>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
          {filtered.map((video) => {
            const fmtSpec = getVideoFormatSpec(video.style);
            return (
              <article
                key={video.id}
                className="flex flex-col overflow-hidden rounded-2xl border border-[#252532] bg-[#16161C]"
              >
                <div className="relative aspect-[16/10] w-full overflow-hidden bg-[#101016]">
                  <ProductVisual
                    imageUrl={video.thumbnailUrl}
                    artVariant={video.thumbnailVariant || "fashion"}
                    alt={video.productName}
                    label={video.productName}
                    className="h-full w-full"
                  />
                  <div className="pointer-events-none absolute inset-0 bg-gradient-to-t from-black/80 via-transparent to-transparent" />
                  <div className="absolute bottom-3 left-3 right-3 flex items-center justify-between text-xs text-zinc-200">
                    <span className="font-mono tabular-nums">
                      {localizeFormat(fmtSpec, lang).shortName} · {video.duration}s · {video.aspectRatio}
                    </span>
                    <span className="font-semibold text-[#FACC15] font-mono tabular-nums">
                      {video.price}
                    </span>
                  </div>
                </div>

                <div className="flex flex-1 flex-col justify-between p-4 space-y-4">
                  <div>
                    <div className="flex items-center justify-between gap-2 text-xs">
                      <span className="text-zinc-400 tabular-nums">{video.createdAt}</span>
                      <select
                        value={video.status}
                        onChange={(e) =>
                          onUpdateStatus(video.id, e.target.value as SavedVideoStatus)
                        }
                        aria-label={tr(`Trạng thái video ${video.productName}`, `Status for ${video.productName}`)}
                        className={`rounded-md border border-[#2D2D3D] bg-[#111117] px-2 py-0.5 text-xs font-semibold focus:border-[#7C3AED] focus:outline-none cursor-pointer ${getStatusColor(
                          video.status
                        )}`}
                      >
                        {STATUS_OPTIONS.map((opt) => (
                          <option key={opt} value={opt} className="text-white bg-[#16161C]">
                            {localizeStatus(opt, lang)}
                          </option>
                        ))}
                      </select>
                    </div>

                    <h2 className="mt-2 text-base font-bold text-white line-clamp-2">
                      {video.productName}
                    </h2>
                    <p className="mt-1 text-xs text-zinc-400">
                      {tr("MC:", "Host:")} {video.avatarName} · {localizeVoice(video.voice, lang)}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 pt-3 border-t border-[#242430]">
                    <button
                      type="button"
                      onClick={() => {
                        setModalSceneIdx(0);
                        setPreviewVideo(video);
                      }}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#323244] bg-[#1E1E28] px-3 py-2 text-xs font-semibold text-white hover:border-[#7C3AED] cursor-pointer whitespace-nowrap"
                    >
                      <Play className="h-3.5 w-3.5 fill-white" />
                      <span>{tr("Xem Lại", "Preview")}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onCreateSimilar(video)}
                      className="flex-1 inline-flex items-center justify-center gap-1.5 rounded-xl bg-[#7C3AED] px-3 py-2 text-xs font-semibold text-white hover:bg-[#6D28D9] cursor-pointer whitespace-nowrap"
                    >
                      <CopyPlus className="h-3.5 w-3.5" />
                      <span>{tr("Tạo Tương Tự", "Duplicate")}</span>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteVideo(video.id)}
                      aria-label={tr("Xóa video", "Delete video")}
                      className="rounded-xl border border-[#2E2E3D] p-2 text-zinc-400 hover:border-red-500/50 hover:text-red-400 cursor-pointer"
                    >
                      <Trash2 className="h-4 w-4" />
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Video Replay Modal with Interactive Audio + Video Player */}
      {previewVideo && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/85 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-4xl max-h-[92vh] overflow-y-auto rounded-2xl border border-[#2F2F3F] bg-[#16161E] p-6 space-y-5">
            <div className="flex items-start justify-between gap-4 border-b border-[#252532] pb-4">
              <div>
                <p className="text-xs font-semibold text-[#EC4899]">
                  {localizeFormat(getVideoFormatSpec(previewVideo.style), lang).name} · {previewVideo.createdAt} ·{" "}
                  {localizeStatus(previewVideo.status, lang)}
                </p>
                <h2 className="mt-1 text-lg font-bold text-white">
                  {previewVideo.productName}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setPreviewVideo(null)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-[#232330] hover:text-white cursor-pointer"
                aria-label={tr("Đóng", "Close")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
              <div className="lg:col-span-5">
                <VideoPreview
                  product={previewVideo.productSnapshot}
                  scenes={previewVideo.scenes}
                  activeSceneIndex={modalSceneIdx}
                  onSelectSceneIndex={setModalSceneIdx}
                  avatar={
                    avatars.find((a) => a.name === previewVideo.avatarName) ||
                    INITIAL_AVATARS[0]
                  }
                  voice={previewVideo.voice}
                  styleConfig={{
                    style: previewVideo.style,
                    duration: previewVideo.duration,
                    aspectRatio: previewVideo.aspectRatio,
                    tone: previewVideo.tone,
                    bgmMood: previewVideo.bgmMood,
                    captionStyle: previewVideo.captionStyle,
                  }}
                  isPro={isPro}
                  compact
                />
              </div>

              <div className="lg:col-span-7 space-y-4">
                <div className="space-y-2.5">
                  <h3 className="text-sm font-bold text-white">
                    {tr("Kịch bản từng cảnh", "Scene-by-Scene Script")}
                  </h3>
                  {previewVideo.scenes.map((sc, i) => (
                    <button
                      key={sc.id}
                      type="button"
                      onClick={() => setModalSceneIdx(i)}
                      className={`w-full text-left rounded-xl border p-3.5 space-y-1 transition-colors cursor-pointer ${
                        modalSceneIdx === i
                          ? "border-[#7C3AED] bg-[#1D1830]"
                          : "border-[#262634] bg-[#101016] hover:border-[#37374B]"
                      }`}
                    >
                      <div className="flex items-center gap-2 text-xs">
                        <span className="font-mono text-[#FACC15] tabular-nums">
                          {sc.timeRange}
                        </span>
                        <span className="font-bold text-white">
                          {tr("Cảnh", "Scene")} {i + 1}: {sc.label}
                        </span>
                      </div>
                      <p className="text-sm text-zinc-200 leading-relaxed">{sc.dialogue}</p>
                    </button>
                  ))}
                </div>

                <div className="rounded-xl border border-[#262634] bg-[#101016] p-3.5 space-y-1.5">
                  <h3 className="text-xs font-bold text-zinc-300">
                    {tr("Caption & Hashtag", "Caption & Hashtags")}
                  </h3>
                  <p className="whitespace-pre-line text-xs text-zinc-300 leading-relaxed">
                    {previewVideo.caption}
                  </p>
                  <p className="text-xs text-[#C084FC]">
                    {previewVideo.hashtags.join(" ")}
                  </p>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end gap-3 pt-2 border-t border-[#252532]">
              <button
                type="button"
                onClick={() => setPreviewVideo(null)}
                className="rounded-xl border border-[#2F2F3E] px-4 py-2 text-sm font-semibold text-zinc-300 hover:text-white cursor-pointer"
              >
                {tr("Đóng", "Close")}
              </button>
              <button
                type="button"
                onClick={() => {
                  const target = previewVideo;
                  setPreviewVideo(null);
                  onCreateSimilar(target);
                }}
                className="rounded-xl bg-[#FACC15] px-5 py-2 text-sm font-bold text-[#0F0F0F] hover:bg-[#FDE047] cursor-pointer"
              >
                {tr("Mở Trong Trình Tạo Video", "Open in Video Studio")}
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
