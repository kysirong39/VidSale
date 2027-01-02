import { useEffect, useState } from "react";
import { Check, Copy, Share2, X } from "lucide-react";
import type {
  AIAvatar,
  AdTemplateHook,
  AppTab,
  AvatarVoiceConfig,
  DashboardDayMetric,
  IdeaProduct,
  PrimaryVideoFormat,
  ProductInfo,
  SavedVideo,
  SavedVideoStatus,
  ScriptScene,
  SmartScanPreparedData,
  SourcePlatform,
  VideoStyleConfig,
  VoiceOption,
  WizardStep,
} from "./types";
import {
  DEFAULT_SCANNED_PRODUCT,
  INITIAL_AVATARS,
  INITIAL_DASHBOARD_METRICS,
  INITIAL_SAVED_VIDEOS,
  buildDefaultScenes,
  getVideoFormatSpec,
  isEditorialFormat,
  normalizeVideoDuration,
} from "./data/mockData";
import { buildClientGeneratedScript, postApiJson } from "./utils/clientApi";
import { Header } from "./components/Header";
import { ProductInput } from "./components/ProductInput";
import { StyleSelector } from "./components/StyleSelector";
import { AvatarSelector } from "./components/AvatarSelector";
import { ScriptEditor } from "./components/ScriptEditor";
import { VideoPreview } from "./components/VideoPreview";
import { IdeaLibrary } from "./components/IdeaLibrary";
import { MyVideos } from "./components/MyVideos";
import { Dashboard } from "./components/Dashboard";
import { Pricing } from "./components/Pricing";
import { AuthModal } from "./components/AuthModal";
import { exportAffiliateVideo } from "./utils/videoExporter";
import { useLanguage } from "./i18n/LanguageContext";
import {
  localizeFormat,
  localizeIdeaProduct,
  localizeTemplate,
  localizeVoice,
} from "./i18n/localizedLabels";
import { useAuth } from "./context/AuthContext";

const STORAGE_VIDEOS_KEY = "wecan_saved_videos_v1";
const STORAGE_METRICS_KEY = "wecan_dashboard_metrics_v1";
const STORAGE_PRO_KEY = "wecan_is_pro_v1";

const DEFAULT_HASHTAGS = [
  "#vidsale",
  "#affiliate",
  "#review",
  "#shopee",
  "#xuhuong",
  "#kiemtienonline",
];

function formatNowVi(): string {
  const now = new Date();
  const dd = String(now.getDate()).padStart(2, "0");
  const mm = String(now.getMonth() + 1).padStart(2, "0");
  const yyyy = now.getFullYear();
  const hh = String(now.getHours()).padStart(2, "0");
  const min = String(now.getMinutes()).padStart(2, "0");
  return `${dd}/${mm}/${yyyy} · ${hh}:${min}`;
}

function buildCaptionForProduct(product: ProductInfo, style?: VideoStyleConfig["style"]): string {
  const validBenefits = product.benefits.filter((b) => b.trim());
  const bulletLines = validBenefits.map((b) => `- ${b}`).join("\n");
  if (isEditorialFormat(style || product.recommendedFormat)) {
    return `${product.name}\n${bulletLines}\nBạn nghĩ sao về chủ đề này? Bình luận phía dưới và theo dõi kênh nhé!`;
  }
  return `${product.name} đang ưu đãi chỉ ${product.price} (${product.soldCount} lượt bán · ${product.rating} sao)!\n${bulletLines}\nBấm ngay giỏ hàng màu vàng góc trái màn hình để chốt trước khi hết ưu đãi nhé!`;
}

export default function App() {
  const { lang, tr } = useLanguage();
  const { syncVideoToCloud, deleteVideoFromCloud } = useAuth();
  const [authModalOpen, setAuthModalOpen] = useState(false);

  const wizardSteps: Array<{ step: WizardStep; label: string; shortLabel: string }> = [
    { step: 1, label: tr("Nguồn & Nội Dung", "Source & Content"), shortLabel: tr("Nguồn", "Source") },
    { step: 2, label: tr("Định Dạng", "Format"), shortLabel: tr("Kiểu", "Format") },
    { step: 3, label: tr("MC & Giọng Đọc", "Host & Voice"), shortLabel: tr("Giọng", "Voice") },
    { step: 4, label: tr("Studio & Xuất", "Studio & Export"), shortLabel: tr("Studio", "Studio") },
  ];

  const [activeTab, setActiveTab] = useState<AppTab>("create");
  const [wizardStep, setWizardStep] = useState<WizardStep>(1);
  const [newProjectKey, setNewProjectKey] = useState(0);

  // Core studio creation state
  const [product, setProduct] = useState<ProductInfo | null>(null);
  const [styleConfig, setStyleConfig] = useState<VideoStyleConfig>({
    style: "affiliate",
    duration: 60,
    aspectRatio: "9:16",
    tone: "Chân Thật - Gần Gũi",
    bgmMood: "upbeat",
    captionStyle: "highlight",
  });
  const [avatars, setAvatars] = useState<AIAvatar[]>(INITIAL_AVATARS);
  const [avatarConfig, setAvatarConfig] = useState<AvatarVoiceConfig>({
    avatarId: INITIAL_AVATARS[0].id,
    voice: INITIAL_AVATARS[0].voice,
    speed: "normal",
  });

  const [scenes, setScenes] = useState<ScriptScene[]>(() =>
    buildDefaultScenes(DEFAULT_SCANNED_PRODUCT, INITIAL_AVATARS[0].voice, 60, "affiliate")
  );
  const [activeSceneIndex, setActiveSceneIndex] = useState(0);
  const [caption, setCaption] = useState(() =>
    buildCaptionForProduct(DEFAULT_SCANNED_PRODUCT, "affiliate")
  );
  const [hashtags, setHashtags] = useState<string[]>(DEFAULT_HASHTAGS);

  // AI video generation loading state
  const [isGenerating, setIsGenerating] = useState(false);
  const [generationStageText, setGenerationStageText] = useState("");
  const [generationProgress, setGenerationProgress] = useState(0);
  const [generationError, setGenerationError] = useState<string | null>(null);
  const [hasGeneratedVideo, setHasGeneratedVideo] = useState(false);
  const [generationVersion, setGenerationVersion] = useState(0);
  const [currentSavedId, setCurrentSavedId] = useState<string | null>(null);
  const [smartReadySummary, setSmartReadySummary] = useState<{
    style: VideoStyleConfig["style"];
    tone: VideoStyleConfig["tone"];
    avatarName: string;
    voice: VoiceOption;
    sceneCount: number;
    webPhotoCount: number;
    sourcePlatform?: SourcePlatform;
  } | null>(null);

  // Persistent localStorage state
  const [savedVideos, setSavedVideos] = useState<SavedVideo[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_VIDEOS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as SavedVideo[];
        if (Array.isArray(parsed)) {
          return parsed.map((v) => ({
            ...v,
            duration: normalizeVideoDuration(v.duration),
          }));
        }
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_SAVED_VIDEOS;
  });

  const [dashboardMetrics, setDashboardMetrics] = useState<DashboardDayMetric[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_METRICS_KEY);
      if (raw) {
        const parsed = JSON.parse(raw) as DashboardDayMetric[];
        if (Array.isArray(parsed) && parsed.length > 0) return parsed;
      }
    } catch {
      // ignore storage errors
    }
    return INITIAL_DASHBOARD_METRICS;
  });

  const [isPro, setIsPro] = useState<boolean>(() => {
    try {
      return localStorage.getItem(STORAGE_PRO_KEY) === "true";
    } catch {
      return false;
    }
  });

  // Share modal & subtle toast
  const [shareModalOpen, setShareModalOpen] = useState(false);
  const [copiedShareLink, setCopiedShareLink] = useState(false);
  const [toastMessage, setToastMessage] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_VIDEOS_KEY, JSON.stringify(savedVideos));
    } catch {
      // ignore quota errors
    }
  }, [savedVideos]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_METRICS_KEY, JSON.stringify(dashboardMetrics));
    } catch {
      // ignore quota errors
    }
  }, [dashboardMetrics]);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_PRO_KEY, String(isPro));
    } catch {
      // ignore
    }
  }, [isPro]);

  const showToast = (msg: string) => {
    setToastMessage(msg);
    window.setTimeout(() => {
      setToastMessage((curr) => (curr === msg ? null : curr));
    }, 3200);
  };

  const activeProduct = product || DEFAULT_SCANNED_PRODUCT;
  const activeAvatar =
    avatars.find((a) => a.id === avatarConfig.avatarId) || avatars[0];

  const handleStartFreeVideo = () => {
    // Auto-save finished video into "Video Của Tôi" before resetting so user never loses work
    if (product && hasGeneratedVideo && !currentSavedId && scenes.length > 0) {
      upsertCurrentVideo("Đã Tạo");
    }
    setProduct(null);
    setSmartReadySummary(null);
    setHasGeneratedVideo(false);
    setCurrentSavedId(null);
    setGenerationError(null);
    setActiveSceneIndex(0);
    setScenes([]);
    setCaption("");
    setHashtags(DEFAULT_HASHTAGS);
    setNewProjectKey((k) => k + 1);
    setActiveTab("create");
    setWizardStep(1);
    showToast(
      tr(
        "Sẵn sàng tạo video mới — dán link: shopee, tiktok, youtube, web, tin tức,... ngay nhé!",
        "Ready for a new video — paste a link from Shopee, TikTok, YouTube, web, or news!"
      )
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleStep2Next = () => {
    setWizardStep(3);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleStep3Next = () => {
    const prod = product || DEFAULT_SCANNED_PRODUCT;
    setScenes((prev) => {
      if (prev.length === 0 || !hasGeneratedVideo) {
        return buildDefaultScenes(prod, avatarConfig.voice, styleConfig.duration, styleConfig.style);
      }
      return prev.map((s) => ({ ...s, voice: avatarConfig.voice }));
    });
    setCaption(buildCaptionForProduct(prod, styleConfig.style));
    setActiveSceneIndex(0);
    setWizardStep(4);
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Smart All-in-One AI Scan completion: auto-fills content, format, caption style, BGM, avatar, voice & 6-scene (>=60s) script
  const handleSmartScanComplete = (prepared: SmartScanPreparedData) => {
    const matchedAvatar =
      avatars.find(
        (a) => a.name.toLowerCase() === prepared.recommendedAvatarName.toLowerCase()
      ) ||
      avatars.find((a) => a.voice === prepared.recommendedVoice) ||
      avatars[0];

    const fmtSpec = getVideoFormatSpec(prepared.recommendedStyle);

    setProduct(prepared.product);
    setStyleConfig((prev) => ({
      ...prev,
      style: prepared.recommendedStyle,
      duration: normalizeVideoDuration(prev.duration),
      tone: prepared.recommendedTone,
      bgmMood: fmtSpec.defaultBgm,
      captionStyle: fmtSpec.defaultCaptionStyle,
    }));
    setAvatarConfig((prev) => ({
      ...prev,
      avatarId: matchedAvatar.id,
      voice: prepared.recommendedVoice,
    }));
    setScenes(prepared.scenes);
    setCaption(prepared.caption);
    setHashtags(prepared.hashtags);
    setActiveSceneIndex(0);
    setHasGeneratedVideo(true);
    setCurrentSavedId(null);
    setGenerationVersion((v) => v + 1);

    const webPhotoCount = prepared.product.images.filter((i) => Boolean(i.imageUrl)).length;
    setSmartReadySummary({
      style: prepared.recommendedStyle,
      tone: prepared.recommendedTone,
      avatarName: matchedAvatar.name,
      voice: prepared.recommendedVoice,
      sceneCount: prepared.scenes.length,
      webPhotoCount,
      sourcePlatform: prepared.sourcePlatform,
    });

    const locFmtName = localizeFormat(fmtSpec, lang).name;
    showToast(
      tr(
        `Đã tạo xong bộ ${locFmtName} cho "${prepared.product.name}" cùng ${webPhotoCount} ảnh chuẩn nét!`,
        `Prepared ${locFmtName} for "${prepared.product.name}" with ${webPhotoCount} HD photos!`
      )
    );
  };

  const handleSelectFormatHint = (fmt: PrimaryVideoFormat) => {
    const spec = getVideoFormatSpec(fmt);
    setStyleConfig((prev) => ({
      ...prev,
      style: fmt,
      tone: spec.defaultTone,
      bgmMood: spec.defaultBgm,
      captionStyle: spec.defaultCaptionStyle,
    }));
  };

  // Apply one of the 5 multi-format templates directly into Step 4 editor
  const handleApplyTemplate = (template: AdTemplateHook) => {
    const targetProduct = product || DEFAULT_SCANNED_PRODUCT;
    if (!product) {
      setProduct({ ...DEFAULT_SCANNED_PRODUCT, recommendedFormat: template.format });
    }
    const fmtSpec = getVideoFormatSpec(template.format);
    setStyleConfig((prev) => ({
      ...prev,
      style: template.format,
      tone: fmtSpec.defaultTone,
      bgmMood: fmtSpec.defaultBgm,
      captionStyle: fmtSpec.defaultCaptionStyle,
    }));

    const selectedImgs = targetProduct.images.filter((i) => i.selected);
    const pool = selectedImgs.length > 0 ? selectedImgs : targetProduct.images;

    const mappedScenes: ScriptScene[] = template.scenes.map((sc, idx) => ({
      id: `tpl-scene-${Date.now()}-${idx}`,
      label: sc.label,
      timeRange: sc.timeRange,
      dialogue: sc.dialogue.replace(/\[Tên sản phẩm\]/g, targetProduct.name),
      visualNote: sc.visualNote,
      imageId: pool[idx % pool.length]?.id || "img-1",
      voice: avatarConfig.voice,
    }));

    setScenes(mappedScenes);
    setCaption(template.caption.replace(/\[Tên sản phẩm\]/g, targetProduct.name));
    setHashtags(
      fmtSpec.isEditorial
        ? ["#vidsale", "#tintuc", "#tomtat", "#kienthuc", "#xuhuong", "#videoai"]
        : DEFAULT_HASHTAGS
    );
    setActiveSceneIndex(0);
    setHasGeneratedVideo(false);
    setCurrentSavedId(null);
    setActiveTab("create");
    setWizardStep(4);
    const locTag = localizeTemplate(template, lang).tag;
    showToast(
      tr(
        `Đã nạp khung "${locTag}" vào trình chỉnh sửa!`,
        `Loaded "${locTag}" template into the Studio editor!`
      )
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Use a trending idea/product from IdeaLibrary -> jump to Step 1 pre-filled
  const handleUseIdeaProduct = (idea: IdeaProduct) => {
    const targetFormat = idea.format || "affiliate";
    const fmtSpec = getVideoFormatSpec(targetFormat);
    const newProduct: ProductInfo = {
      id: `idea-prod-${idea.id}-${Date.now()}`,
      link: idea.link,
      sourcePlatform: idea.sourcePlatform || "shopee",
      recommendedFormat: targetFormat,
      name: idea.name,
      price: idea.price,
      originalPrice: idea.originalPrice,
      soldCount: idea.soldCount,
      rating: idea.rating,
      reviewCount: idea.reviewCount,
      description: idea.description,
      benefits: [...idea.benefits] as [string, string, string],
      category: idea.category,
      commission: `${idea.commissionRate} (${idea.commissionAmount})`,
      images: [
        {
          id: "img-idea-1",
          label: `Ảnh chính · ${idea.category}`,
          imageUrl: idea.imageUrl,
          artVariant: idea.artVariant,
          accentHex: idea.accentHex,
          selected: true,
        },
        {
          id: "img-idea-2",
          label: "Cận cảnh chi tiết",
          imageUrl: idea.category === "Thời Trang" ? DEFAULT_SCANNED_PRODUCT.images[1].imageUrl : undefined,
          artVariant: idea.artVariant,
          accentHex: "#EC4899",
          selected: true,
        },
        {
          id: "img-idea-3",
          label: "Bối cảnh thực tế",
          imageUrl: idea.category === "Thời Trang" ? DEFAULT_SCANNED_PRODUCT.images[2].imageUrl : undefined,
          artVariant: idea.artVariant,
          accentHex: "#FACC15",
          selected: true,
        },
        {
          id: "img-idea-4",
          label: "Điểm nhấn cốt lõi",
          artVariant: fmtSpec.isEditorial ? idea.artVariant : "fabric",
          accentHex: "#A855F7",
          selected: true,
        },
        {
          id: "img-idea-5",
          label: "Góc nhìn bổ trợ",
          artVariant: fmtSpec.isEditorial ? idea.artVariant : "colors",
          accentHex: "#EC4899",
          selected: false,
        },
        {
          id: "img-idea-6",
          label: "Tổng kết khung hình",
          artVariant: idea.artVariant,
          accentHex: "#38BDF8",
          selected: false,
        },
      ],
    };

    setProduct(newProduct);
    setStyleConfig((prev) => ({
      ...prev,
      style: targetFormat,
      tone: fmtSpec.defaultTone,
      bgmMood: fmtSpec.defaultBgm,
      captionStyle: fmtSpec.defaultCaptionStyle,
    }));
    setHasGeneratedVideo(false);
    setCurrentSavedId(null);
    setSmartReadySummary(null);
    setActiveTab("create");
    setWizardStep(1);
    const locIdeaName = localizeIdeaProduct(idea, lang).name;
    const locShortFmt = localizeFormat(fmtSpec, lang).shortName;
    showToast(
      tr(
        `Đã nạp sẵn ý tưởng "${locIdeaName}" (${locShortFmt}) vào Bước 1!`,
        `Loaded "${locIdeaName}" (${locShortFmt}) into Step 1!`
      )
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  // Call Gemini API + run smooth 5-second staged animation
  const handleGenerateVideoAI = async () => {
    if (isGenerating) return;
    const prod = product || DEFAULT_SCANNED_PRODUCT;
    setIsGenerating(true);
    setGenerationError(null);
    setGenerationStageText(tr("VidSale đang viết kịch bản...", "VidSale is writing your script..."));
    setGenerationProgress(18);

    const startTime = Date.now();
    const timer1 = window.setTimeout(() => {
      setGenerationStageText(tr("VidSale đang tạo giọng đọc...", "VidSale is generating voiceover..."));
      setGenerationProgress(52);
    }, 1500);
    const timer2 = window.setTimeout(() => {
      setGenerationStageText(tr("VidSale đang ghép ảnh thành video...", "VidSale is assembling scenes into video..."));
      setGenerationProgress(82);
    }, 3200);

    try {
      type GenerateApiPayload = {
        scenes?: Array<{
          label: string;
          timeRange: string;
          dialogue: string;
          visualNote: string;
        }>;
        caption?: string;
        hashtags?: string[];
        error?: string;
      };

      const apiRes = await postApiJson<GenerateApiPayload>("/api/generate-script", {
        productName: prod.name,
        price: prod.price,
        originalPrice: prod.originalPrice,
        soldCount: prod.soldCount,
        rating: prod.rating,
        reviewCount: prod.reviewCount,
        description: prod.description,
        sourceExcerpt: prod.sourceExcerpt,
        sourcePlatform: prod.sourcePlatform,
        sourceAuthor: prod.sourceAuthor,
        benefits: prod.benefits,
        style: styleConfig.style,
        duration: styleConfig.duration,
        tone: styleConfig.tone,
        avatarName: activeAvatar.name,
        voiceLabel: avatarConfig.voice,
        variationSeed: generationVersion + 1,
        previousHook: scenes[0]?.dialogue?.trim() || undefined,
      });

      let data: GenerateApiPayload;
      if (apiRes.ok && apiRes.data.scenes && apiRes.data.scenes.length > 0) {
        data = apiRes.data;
      } else if (!apiRes.ok && apiRes.staticFallback) {
        data = buildClientGeneratedScript({
          productName: prod.name,
          price: prod.price,
          originalPrice: prod.originalPrice,
          soldCount: prod.soldCount,
          rating: prod.rating,
          description: prod.description,
          sourcePlatform: prod.sourcePlatform,
          sourceAuthor: prod.sourceAuthor,
          benefits: prod.benefits,
          style: styleConfig.style,
          duration: styleConfig.duration,
          tone: styleConfig.tone,
          variationSeed: generationVersion + 1,
        });
      } else {
        const errMsg = !apiRes.ok
          ? apiRes.error
          : apiRes.data.error;
        throw new Error(errMsg || "Không nhận được kịch bản từ máy chủ AI.");
      }

      const generatedScenes = data.scenes || [];
      if (generatedScenes.length === 0) {
        throw new Error("Không nhận được kịch bản từ máy chủ AI.");
      }

      // Ensure the user enjoys the smooth staged generation experience
      const elapsed = Date.now() - startTime;
      const targetMs = apiRes.staticFallback ? 2400 : 4800;
      const remaining = Math.max(0, targetMs - elapsed);
      if (remaining > 0) {
        await new Promise((resolve) => window.setTimeout(resolve, remaining));
      }

      setGenerationStageText(tr("Hoàn tất!", "Done!"));
      setGenerationProgress(100);

      const selectedImgs = prod.images.filter((i) => i.selected);
      const pool = selectedImgs.length > 0 ? selectedImgs : prod.images;

      // Preserve any uploaded user real clip if present
      const existingRealClip = scenes.find((s) => s.isUserRealClip);

      const nextScenes: ScriptScene[] = generatedScenes.map((sc, idx) => ({
        id: `ai-scene-${Date.now()}-${idx}`,
        label: sc.label,
        timeRange: sc.timeRange,
        dialogue: sc.dialogue,
        visualNote: sc.visualNote,
        imageId: pool[idx % pool.length]?.id || "img-1",
        voice: avatarConfig.voice,
      }));

      if (existingRealClip) {
        nextScenes.splice(Math.min(2, nextScenes.length), 0, existingRealClip);
      }

      setScenes(nextScenes);
      if (data.caption) setCaption(data.caption);
      if (data.hashtags && data.hashtags.length > 0) {
        setHashtags(data.hashtags);
      }
      setActiveSceneIndex(0);
      setHasGeneratedVideo(true);
      setGenerationVersion((v) => v + 1);

      await new Promise((resolve) => window.setTimeout(resolve, 450));
      showToast(
        tr(
          "VidSale đã tạo xong kịch bản & giọng đọc — bấm Phát Video để xem & nghe ngay!",
          "Script & AI voiceover ready — click Play Video to preview now!"
        )
      );
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Đã xảy ra lỗi khi gọi Gemini API.";
      setGenerationError(msg);
    } finally {
      window.clearTimeout(timer1);
      window.clearTimeout(timer2);
      setIsGenerating(false);
    }
  };

  // Insert user's real 5-10s video clip into Scene 3 position
  const handleUploadRealClip = (file: File) => {
    const clipUrl = URL.createObjectURL(file);
    const realScene: ScriptScene = {
      id: `real-clip-${Date.now()}`,
      label: "Cảnh Thật - Của Bạn",
      timeRange: "12-18s",
      dialogue: `Cận cảnh mình cầm thực tế ${activeProduct.name} trên tay, chất liệu sắc nét đúng như mô tả nhé!`,
      visualNote: "Video thật quay tay cầm sản phẩm giúp tăng độ tin cậy, tránh đánh dấu 100% AI",
      imageId: activeProduct.images[0]?.id || "img-1",
      voice: avatarConfig.voice,
      isUserRealClip: true,
      realClipUrl: clipUrl,
      realClipName: file.name,
    };

    setScenes((prev) => {
      const withoutOldReal = prev.filter((s) => !s.isUserRealClip);
      const insertAt = Math.min(2, withoutOldReal.length);
      const next = [...withoutOldReal];
      next.splice(insertAt, 0, realScene);
      return next;
    });
    setActiveSceneIndex(Math.min(2, scenes.length));
    showToast(
      tr(
        `Đã chèn "${file.name}" vào Cảnh 3 (Cảnh Thật - Của Bạn)!`,
        `Inserted "${file.name}" into Scene 3 (Your Real Clip)!`
      )
    );
  };

  const handleChangeVoiceInStep4 = (nextVoice: VoiceOption) => {
    const targetGender = nextVoice.includes("Nam") ? "Nam" : "Nữ";
    const matchedAvatar =
      avatars.find((a) => a.voice === nextVoice) ||
      avatars.find((a) => a.gender === targetGender);

    setAvatarConfig((prev) => {
      const currentAv = avatars.find((a) => a.id === prev.avatarId);
      const shouldSwitchAvatar = Boolean(matchedAvatar && currentAv?.gender !== targetGender);
      return {
        ...prev,
        voice: nextVoice,
        avatarId: shouldSwitchAvatar && matchedAvatar ? matchedAvatar.id : prev.avatarId,
      };
    });
    setScenes((prev) => prev.map((s) => ({ ...s, voice: nextVoice })));
    const locVoice = localizeVoice(nextVoice, lang);
    showToast(
      tr(
        `Đã cập nhật sang ${locVoice} — đang phát thử trên video!`,
        `Switched to ${locVoice} — previewing on video now!`
      )
    );
  };

  // Persist current video into My Videos (LocalStorage)
  const upsertCurrentVideo = (status: SavedVideoStatus): SavedVideo => {
    const prod = product || DEFAULT_SCANNED_PRODUCT;
    const thumb = prod.images.find((i) => i.selected) || prod.images[0];
    const id = currentSavedId || `vid-${Date.now()}`;

    const record: SavedVideo = {
      id,
      productName: prod.name,
      price: prod.price,
      thumbnailUrl: thumb?.imageUrl,
      thumbnailVariant: thumb?.artVariant || "fashion",
      createdAt: formatNowVi(),
      status,
      style: styleConfig.style,
      duration: styleConfig.duration,
      aspectRatio: styleConfig.aspectRatio,
      tone: styleConfig.tone,
      bgmMood: styleConfig.bgmMood,
      captionStyle: styleConfig.captionStyle,
      avatarName: activeAvatar.name,
      voice: avatarConfig.voice,
      scenes: scenes.map((s) => ({
        ...s,
        // Don't persist transient blob URLs into localStorage
        realClipUrl: undefined,
      })),
      caption,
      hashtags,
      productSnapshot: prod,
    };

    setCurrentSavedId(id);
    setSavedVideos((prev) => {
      const exists = prev.some((v) => v.id === id);
      if (exists) {
        return prev.map((v) => (v.id === id ? record : v));
      }
      return [record, ...prev];
    });
    void syncVideoToCloud(record);
    return record;
  };

  const handleSaveToMyVideos = () => {
    upsertCurrentVideo("Đã Tạo");
    showToast(tr("Đã lưu video vào mục Video Của Tôi!", "Saved video to My Videos!"));
  };

  const [isDownloadingVideo, setIsDownloadingVideo] = useState(false);
  const [downloadProgressText, setDownloadProgressText] = useState("");

  const handleVideoDownloadedNotice = (fileName: string) => {
    upsertCurrentVideo("Đã Tải Xuống");
    showToast(
      tr(
        `Đã tải xuống video MP4 HD (${fileName}) và lưu vào Video Của Tôi!`,
        `Downloaded HD MP4 video (${fileName}) and saved to My Videos!`
      )
    );
  };

  const handleDownloadVideo = async () => {
    if (isDownloadingVideo) return;
    const prod = product || DEFAULT_SCANNED_PRODUCT;
    setIsDownloadingVideo(true);
    setDownloadProgressText(
      tr("Đang chuẩn bị giọng đọc & ảnh...", "Preparing voiceover & visuals...")
    );
    try {
      const result = await exportAffiliateVideo({
        product: prod,
        scenes,
        avatar: activeAvatar,
        voice: avatarConfig.voice,
        readingSpeed: avatarConfig.speed,
        styleConfig,
        isPro,
        onProgress: (pct, text) => {
          setDownloadProgressText(`${text} (${pct}%)`);
        },
      });
      handleVideoDownloadedNotice(result.fileName);
    } catch (err: unknown) {
      const msg =
        err instanceof Error
          ? err.message
          : tr("Không thể xuất tệp video trực tiếp.", "Could not export video file directly.");
      showToast(tr(`Lỗi xuất video: ${msg}`, `Video export error: ${msg}`));
    } finally {
      setIsDownloadingVideo(false);
      setDownloadProgressText("");
    }
  };

  const handleCreateSimilar = (video: SavedVideo) => {
    setProduct(video.productSnapshot || DEFAULT_SCANNED_PRODUCT);
    setStyleConfig({
      style: video.style,
      duration: normalizeVideoDuration(video.duration),
      aspectRatio: video.aspectRatio,
      tone: video.tone,
      bgmMood: video.bgmMood ?? "upbeat",
      captionStyle: video.captionStyle ?? "highlight",
    });
    setScenes(video.scenes);
    setCaption(video.caption);
    setHashtags(video.hashtags);
    setCurrentSavedId(null);
    setHasGeneratedVideo(true);
    setActiveTab("create");
    setWizardStep(4);
    showToast(
      tr(
        `Đã mở bản sao từ "${video.productName}" để bạn chỉnh sửa!`,
        `Opened a copy of "${video.productName}" for editing!`
      )
    );
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const handleCopyShareLink = async () => {
    const shareUrl = `https://vidsale.vn/share/${currentSavedId || "demo-video"}?ref=affiliate`;
    try {
      await navigator.clipboard.writeText(shareUrl);
    } catch {
      const el = document.createElement("textarea");
      el.value = shareUrl;
      document.body.appendChild(el);
      el.select();
      document.execCommand("copy");
      document.body.removeChild(el);
    }
    upsertCurrentVideo("Đã Đăng");
    setCopiedShareLink(true);
    window.setTimeout(() => setCopiedShareLink(false), 2200);
  };

  const canJumpToStep = (target: WizardStep) => {
    if (target === 1) return true;
    return Boolean(product && product.name.trim().length > 0);
  };

  return (
    <div className="min-h-screen flex flex-col bg-[#0F0F0F] text-white">
      <Header
        activeTab={activeTab}
        onSelectTab={(tab) => {
          setActiveTab(tab);
          window.scrollTo({ top: 0, behavior: "smooth" });
        }}
        onStartFreeVideo={handleStartFreeVideo}
        onOpenAuthModal={() => setAuthModalOpen(true)}
        isPro={isPro}
        savedCount={savedVideos.length}
      />

      <main className="flex-1 mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8 py-5 sm:py-7">
        {activeTab === "create" && (
          <div className="space-y-5 sm:space-y-6">
            {/* Compact Single-Row 4-Step Progress Bar */}
            <nav
              aria-label={tr("Tiến trình tạo video 4 bước", "4-step video creation flow")}
              className="rounded-xl border border-[#242430] bg-[#14141A] p-1.5"
            >
              <ol className="grid grid-cols-4 gap-1 sm:gap-1.5">
                {wizardSteps.map((item) => {
                  const isCurrent = wizardStep === item.step;
                  const isDone = wizardStep > item.step;
                  const enabled = canJumpToStep(item.step);
                  return (
                    <li key={item.step}>
                      <button
                        type="button"
                        disabled={!enabled}
                        onClick={() => {
                          if (!enabled) return;
                          if (item.step === 4) {
                            handleStep3Next();
                          } else {
                            setWizardStep(item.step);
                          }
                        }}
                        className={`flex w-full items-center justify-center sm:justify-start gap-1.5 sm:gap-2.5 rounded-lg px-2 sm:px-3 py-2 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap ${
                          isCurrent
                            ? "bg-gradient-to-r from-[#7C3AED] to-[#EC4899] text-white"
                            : isDone
                              ? "bg-[#1F1B30] text-zinc-100 hover:bg-[#27213B] cursor-pointer"
                              : enabled
                                ? "text-zinc-400 hover:bg-[#1C1C25] hover:text-white cursor-pointer"
                                : "text-zinc-600 cursor-not-allowed"
                        }`}
                      >
                        <span
                          className={`flex h-5 w-5 sm:h-6 sm:w-6 shrink-0 items-center justify-center rounded-full font-mono text-[11px] sm:text-xs font-bold tabular-nums ${
                            isCurrent
                              ? "bg-black/25 text-white"
                              : isDone
                                ? "bg-[#7C3AED] text-white"
                                : "bg-[#232330] text-zinc-400"
                          }`}
                        >
                          {isDone ? <Check className="h-3 w-3 sm:h-3.5 sm:w-3.5" /> : item.step}
                        </span>
                        <span className="hidden md:inline truncate">{item.label}</span>
                        <span className="md:hidden truncate">{item.shortLabel}</span>
                      </button>
                    </li>
                  );
                })}
              </ol>
            </nav>

            {/* Step Views */}
            {wizardStep === 1 && (
              <ProductInput
                key={newProjectKey}
                product={product}
                activeFormat={styleConfig.style}
                activeDuration={styleConfig.duration}
                smartReadySummary={smartReadySummary}
                onChangeProduct={(nextProduct) => {
                  if (nextProduct.id !== product?.id) {
                    setHasGeneratedVideo(false);
                    setCurrentSavedId(null);
                    setSmartReadySummary(null);
                  }
                  setProduct(nextProduct);
                }}
                onSelectFormatHint={handleSelectFormatHint}
                onSmartScanComplete={handleSmartScanComplete}
                onNext={() => {
                  setWizardStep(2);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                onJumpToStudio={() => {
                  setActiveSceneIndex(0);
                  setWizardStep(4);
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                onStartNewVideo={handleStartFreeVideo}
                onApplyTemplate={handleApplyTemplate}
              />
            )}

            {wizardStep === 2 && (
              <StyleSelector
                config={styleConfig}
                onChange={setStyleConfig}
                onBack={() => setWizardStep(1)}
                onNext={handleStep2Next}
              />
            )}

            {wizardStep === 3 && (
              <AvatarSelector
                avatars={avatars}
                config={avatarConfig}
                onChange={setAvatarConfig}
                onAddAvatar={(newAv) => {
                  setAvatars((prev) => [...prev, newAv]);
                  showToast(
                    tr(
                      `Đã thêm nhân vật AI "${newAv.name}"!`,
                      `Added custom AI host "${newAv.name}"!`
                    )
                  );
                }}
                onBack={() => setWizardStep(2)}
                onNext={handleStep3Next}
              />
            )}

            {wizardStep === 4 && (
              <div className="flex flex-col lg:flex-row items-start gap-6 lg:gap-7">
                {/* Preview First on Mobile, Sticky Right Column on Desktop */}
                <div className="order-1 lg:order-2 w-full lg:w-[43%] lg:sticky lg:top-20">
                  <VideoPreview
                    product={activeProduct}
                    scenes={scenes}
                    activeSceneIndex={activeSceneIndex}
                    onSelectSceneIndex={setActiveSceneIndex}
                    avatar={activeAvatar}
                    voice={avatarConfig.voice}
                    readingSpeed={avatarConfig.speed}
                    styleConfig={styleConfig}
                    isPro={isPro}
                    generationVersion={generationVersion}
                    onRegenerateScript={handleGenerateVideoAI}
                    isGenerating={isGenerating}
                    onChangeVoice={handleChangeVoiceInStep4}
                    onUploadRealClip={handleUploadRealClip}
                    onOpenShareModal={() => setShareModalOpen(true)}
                    onVideoDownloaded={handleVideoDownloadedNotice}
                    onStartNewVideo={handleStartFreeVideo}
                  />
                </div>

                {/* Script & Caption Workspace: Below Preview on Mobile, Left Column on Desktop */}
                <div className="order-2 lg:order-1 w-full lg:w-[57%]">
                  <ScriptEditor
                    product={activeProduct}
                    scenes={scenes}
                    activeSceneIndex={activeSceneIndex}
                    onSelectSceneIndex={setActiveSceneIndex}
                    onUpdateScenes={setScenes}
                    caption={caption}
                    onChangeCaption={setCaption}
                    hashtags={hashtags}
                    avatar={activeAvatar}
                    voice={avatarConfig.voice}
                    styleConfig={styleConfig}
                    isPro={isPro}
                    isGenerating={isGenerating}
                    generationStageText={generationStageText}
                    generationProgress={generationProgress}
                    generationError={generationError}
                    hasGeneratedVideo={hasGeneratedVideo}
                    onGenerateVideoAI={handleGenerateVideoAI}
                    onSaveToMyVideos={handleSaveToMyVideos}
                    onDownloadVideo={handleDownloadVideo}
                    isDownloadingVideo={isDownloadingVideo}
                    downloadProgressText={downloadProgressText}
                    onOpenShareModal={() => setShareModalOpen(true)}
                    onGoToPricing={() => setActiveTab("pricing")}
                    onBack={() => setWizardStep(3)}
                    onStartNewVideo={handleStartFreeVideo}
                  />
                </div>
              </div>
            )}
          </div>
        )}

        {activeTab === "ideas" && (
          <IdeaLibrary onUseProduct={handleUseIdeaProduct} />
        )}

        {activeTab === "my-videos" && (
          <MyVideos
            videos={savedVideos}
            avatars={avatars}
            isPro={isPro}
            onCreateSimilar={handleCreateSimilar}
            onUpdateStatus={(id, status) =>
              setSavedVideos((prev) =>
                prev.map((v) => (v.id === id ? { ...v, status } : v))
              )
            }
            onDeleteVideo={(id) => {
              setSavedVideos((prev) => prev.filter((v) => v.id !== id));
              void deleteVideoFromCloud(id);
              showToast(tr("Đã xóa video khỏi danh sách.", "Removed video from your library."));
            }}
            onCreateNew={handleStartFreeVideo}
          />
        )}

        {activeTab === "dashboard" && (
          <Dashboard
            metrics={dashboardMetrics}
            savedVideosCount={savedVideos.length}
            onUpdateMetrics={(next) => {
              setDashboardMetrics(next);
              showToast(tr("Đã cập nhật số liệu Dashboard thực tế!", "Updated Dashboard metrics!"));
            }}
          />
        )}

        {activeTab === "pricing" && (
          <Pricing
            isPro={isPro}
            onActivatePro={() => {
              setIsPro(true);
              showToast(
                tr(
                  "Chào mừng bạn đến với VidSale Pro! Đã mở khóa tải xuống Không Logo.",
                  "Welcome to VidSale Pro! Watermark-free HD export unlocked."
                )
              );
            }}
            onDowngradeFree={() => {
              setIsPro(false);
              showToast(tr("Đã chuyển về chế độ gói Miễn Phí.", "Switched back to the Free plan."));
            }}
          />
        )}
      </main>

      {/* Footer */}
      <footer className="mt-14 border-t border-[#22222C] bg-[#0B0B0D]">
        <div className="mx-auto flex max-w-7xl flex-col sm:flex-row items-center justify-between gap-3 px-4 sm:px-6 lg:px-8 py-6 text-xs text-zinc-400">
          <p className="font-medium text-zinc-300">
            {tr(
              "VidSale — Studio Video Đa Định Dạng | Tin tức · Tóm tắt · Bán hàng · Review · Affiliate",
              "VidSale — Multi-Format AI Video Studio | News · Summary · Sales · Review · Affiliate"
            )}
          </p>
          <p className="text-zinc-500">
            {tr(
              "Hỗ trợ nguồn Shopee, TikTok, YouTube, Facebook & Web · Xuất video MP4 HD kèm giọng đọc & phụ đề",
              "Supports Shopee, TikTok, YouTube, Facebook & Web · Export HD MP4 with voiceover & synced captions"
            )}
          </p>
        </div>
      </footer>

      {/* Gmail / Facebook Authentication Modal */}
      <AuthModal
        open={authModalOpen}
        onClose={() => setAuthModalOpen(false)}
        onSuccessToast={showToast}
      />

      {/* Share to Facebook / TikTok Popup Modal */}
      {shareModalOpen && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/80 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
        >
          <div className="w-full max-w-md rounded-2xl border border-[#2F2F3F] bg-[#16161E] p-6 space-y-5">
            <div className="flex items-center justify-between border-b border-[#252532] pb-4">
              <div className="flex items-center gap-2">
                <Share2 className="h-5 w-5 text-[#EC4899]" />
                <h2 className="text-base font-bold text-white">
                  {tr("Chia Sẻ Lên Facebook / TikTok", "Share to Facebook / TikTok")}
                </h2>
              </div>
              <button
                type="button"
                onClick={() => setShareModalOpen(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:text-white cursor-pointer"
                aria-label={tr("Đóng", "Close")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="space-y-3">
              <p className="text-xs text-zinc-400 leading-relaxed">
                {tr(
                  "Sao chép đường dẫn chia sẻ nhanh cho video",
                  "Copy quick share link for"
                )}{" "}
                <strong className="text-white">{activeProduct.name}</strong>{" "}
                {tr(
                  "để đăng lên TikTok, Reels hoặc Facebook.",
                  "to publish on TikTok, Reels, or Facebook."
                )}
              </p>

              <div className="flex items-center gap-2">
                <input
                  type="text"
                  readOnly
                  value={`https://vidsale.vn/share/${currentSavedId || "demo-video"}?ref=affiliate`}
                  className="flex-1 rounded-xl border border-[#2E2E3F] bg-[#0F0F14] px-3 py-2.5 text-xs font-mono text-zinc-200 focus:outline-none"
                />
                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex items-center gap-1.5 rounded-xl bg-[#FACC15] px-4 py-2.5 text-xs font-bold text-[#0F0F0F] hover:bg-[#FDE047] cursor-pointer whitespace-nowrap"
                >
                  {copiedShareLink ? (
                    <Check className="h-3.5 w-3.5" />
                  ) : (
                    <Copy className="h-3.5 w-3.5" />
                  )}
                  <span>
                    {copiedShareLink
                      ? tr("Đã Copy", "Copied")
                      : tr("Copy Link", "Copy Link")}
                  </span>
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-2">
              <button
                type="button"
                onClick={() => setShareModalOpen(false)}
                className="rounded-xl border border-[#2F2F3E] px-4 py-2 text-xs font-semibold text-zinc-300 hover:text-white cursor-pointer"
              >
                {tr("Đóng", "Close")}
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Toast Notification */}
      {toastMessage && (
        <div
          role="status"
          aria-live="polite"
          className="fixed bottom-5 right-5 z-50 max-w-sm rounded-xl border border-[#7C3AED]/60 bg-[#1B172A] px-4 py-3 text-sm font-medium text-white shadow-2xl"
        >
          {toastMessage}
        </div>
      )}
    </div>
  );
}
