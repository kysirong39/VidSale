import { useState, useEffect, useRef } from "react";
import {
  AlertTriangle,
  ArrowRight,
  BookOpen,
  Check,
  ChevronDown,
  ChevronUp,
  ClipboardPaste,
  Edit3,
  Globe,
  ImagePlus,
  Link2,
  Loader2,
  Megaphone,
  Newspaper,
  Play,
  Plus,
  ShoppingBag,
  Sparkles,
  Star,
  ThumbsUp,
  X,
  Zap,
} from "lucide-react";
import type {
  AdTemplateHook,
  PrimaryVideoFormat,
  ProductInfo,
  ProductMediaItem,
  ScriptTone,
  SmartScanPreparedData,
  SourcePlatform,
  VideoStyleType,
  VoiceOption,
} from "../types";
import {
  AD_TEMPLATE_HOOKS,
  DEFAULT_SCANNED_PRODUCT,
  SOURCE_PLATFORMS,
  VIDEO_FORMATS,
  buildDefaultScenes,
  getVideoFormatSpec,
  isEditorialFormat,
  normalizeVideoDuration,
  normalizeVideoFormat,
} from "../data/mockData";
import {
  buildClientScannedProductAsync,
  detectSourcePlatform,
  postApiJson,
  searchProductImagesClient,
} from "../utils/clientApi";
import { ProductVisual } from "./VisualAsset";
import { useLanguage } from "../i18n/LanguageContext";
import {
  localizeFormat,
  localizePlatformLabel,
  localizePlatformShort,
  localizeTemplate,
  localizeVoice,
} from "../i18n/localizedLabels";

interface ProductInputProps {
  product: ProductInfo | null;
  activeFormat: VideoStyleType;
  activeDuration?: number;
  smartReadySummary: {
    style: VideoStyleType;
    tone: ScriptTone;
    avatarName: string;
    voice: VoiceOption;
    sceneCount: number;
    webPhotoCount: number;
    sourcePlatform?: SourcePlatform;
  } | null;
  onChangeProduct: (product: ProductInfo) => void;
  onSelectFormatHint?: (format: PrimaryVideoFormat) => void;
  onSmartScanComplete: (data: SmartScanPreparedData) => void;
  onNext: () => void;
  onJumpToStudio: () => void;
  onStartNewVideo?: () => void;
  onApplyTemplate: (template: AdTemplateHook) => void;
}

const SCAN_MESSAGES_VI = [
  "Đang nhận diện nguồn & trích xuất dữ liệu gốc...",
  "Đang tổng hợp hình ảnh chuẩn nét từ nguồn & Internet...",
  "Đang viết kịch bản chuyên sâu & chọn giọng đọc phù hợp...",
];

const SCAN_MESSAGES_EN = [
  "Detecting source & extracting original details...",
  "Gathering HD visuals from source & the web...",
  "Writing 60s+ script & matching the best AI voice...",
];

const GALLERY_ACCENTS = ["#7C3AED", "#EC4899", "#FACC15", "#22D3EE", "#A855F7", "#38BDF8"];

const FORMAT_ICONS: Record<PrimaryVideoFormat, typeof ShoppingBag> = {
  affiliate: ShoppingBag,
  review: ThumbsUp,
  sales: Megaphone,
  news: Newspaper,
  summary: BookOpen,
};

function getPlatformColorClass(platform: SourcePlatform): string {
  switch (platform) {
    case "shopee":
      return "text-orange-400";
    case "tiktok":
      return "text-pink-400";
    case "youtube":
      return "text-red-400";
    case "facebook":
      return "text-blue-400";
    case "web":
      return "text-emerald-400";
    default:
      return "text-zinc-400";
  }
}

export function ProductInput({
  product,
  activeFormat,
  activeDuration = 60,
  smartReadySummary,
  onChangeProduct,
  onSelectFormatHint,
  onSmartScanComplete,
  onNext,
  onJumpToStudio,
  onStartNewVideo,
  onApplyTemplate,
}: ProductInputProps) {
  const { lang, tr } = useLanguage();
  const scanMessages = lang === "en" ? SCAN_MESSAGES_EN : SCAN_MESSAGES_VI;
  const [linkInput, setLinkInput] = useState(product?.link || "");
  const [preferredFormat, setPreferredFormat] = useState<"auto" | PrimaryVideoFormat>("auto");
  const [isScanning, setIsScanning] = useState(false);
  const [scanStage, setScanStage] = useState(0);
  const [scanError, setScanError] = useState<string | null>(null);
  const [searchingImages, setSearchingImages] = useState(false);
  const [webSearchRound, setWebSearchRound] = useState(0);
  const [showDetailsEditor, setShowDetailsEditor] = useState(false);
  const [pasteHint, setPasteHint] = useState<string | null>(null);
  const imageUploadRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (product?.link) {
      setLinkInput(product.link);
    }
  }, [product?.id]);

  const handlePasteFromClipboard = async () => {
    try {
      if (navigator.clipboard && navigator.clipboard.readText) {
        const text = (await navigator.clipboard.readText()).trim();
        if (text) {
          setLinkInput(text.replace(/[\r\n]+/g, " "));
          setPasteHint(null);
          return;
        }
      }
      setPasteHint(tr("Nhấn giữ ô nhập để dán đường dẫn", "Long-press or Ctrl+V to paste"));
      window.setTimeout(() => setPasteHint(null), 2400);
    } catch {
      setPasteHint(tr("Nhấn giữ ô nhập hoặc Ctrl+V để dán", "Long-press or Ctrl+V to paste"));
      window.setTimeout(() => setPasteHint(null), 2400);
    }
  };

  const detectedPlatform = detectSourcePlatform(linkInput);
  const platformMeta = {
    label: localizePlatformLabel(detectedPlatform, lang),
    colorClass: getPlatformColorClass(detectedPlatform),
  };

  const effectiveFormat: PrimaryVideoFormat =
    preferredFormat !== "auto"
      ? preferredFormat
      : normalizeVideoFormat(product?.recommendedFormat || activeFormat);
  const effectiveIsEditorial = isEditorialFormat(effectiveFormat);
  const effectiveSpec = getVideoFormatSpec(effectiveFormat);
  const localizedEffectiveSpec = localizeFormat(effectiveSpec, lang);

  const handleScanSource = async (overrideInput?: string, overrideFormat?: "auto" | PrimaryVideoFormat) => {
    if (isScanning) return;
    setScanError(null);
    setIsScanning(true);
    setScanStage(0);

    const startTime = Date.now();
    const t1 = window.setTimeout(() => setScanStage(1), 900);
    const t2 = window.setTimeout(() => setScanStage(2), 1900);

    try {
      const trimmedLink = (overrideInput ?? linkInput).trim();
      const targetFormatHint = overrideFormat ?? preferredFormat;

      // If input is empty, prepare the default demo product + ready script immediately
      if (!trimmedLink) {
        await new Promise((resolve) => window.setTimeout(resolve, 1800));
        const demoProduct: ProductInfo = {
          ...DEFAULT_SCANNED_PRODUCT,
          images: DEFAULT_SCANNED_PRODUCT.images.map((img) => ({ ...img })),
          benefits: [...DEFAULT_SCANNED_PRODUCT.benefits] as [string, string, string],
        };
        const chosenFormat = targetFormatHint === "auto" ? "affiliate" : targetFormatHint;
        const spec = getVideoFormatSpec(chosenFormat);
        onSmartScanComplete({
          product: { ...demoProduct, recommendedFormat: chosenFormat },
          sourcePlatform: "shopee",
          recommendedStyle: chosenFormat,
          recommendedTone: spec.defaultTone,
          recommendedVoice: "Giọng Nữ Miền Bắc",
          recommendedAvatarName: "Linh Anh",
          scenes: buildDefaultScenes(demoProduct, "Giọng Nữ Miền Bắc", 60, chosenFormat),
          caption: `${demoProduct.name} đang ưu đãi chỉ ${demoProduct.price} (${demoProduct.soldCount} lượt bán · ${demoProduct.rating} sao)!\n- ${demoProduct.benefits[0]}\n- ${demoProduct.benefits[1]}\n- ${demoProduct.benefits[2]}\nBấm ngay giỏ hàng màu vàng góc trái kẻo hết ưu đãi nhé!`,
          hashtags: ["#vidsale", "#affiliate", "#review", "#shopee", "#xuhuong", "#kiemtienonline"],
        });
        return;
      }

      type ScanApiPayload = {
        link?: string;
        sourcePlatform?: SourcePlatform;
        sourceAuthor?: string;
        sourceExcerpt?: string;
        name?: string;
        price?: string;
        originalPrice?: string;
        soldCount?: string;
        rating?: string;
        reviewCount?: string;
        category?: string;
        artVariant?: ProductMediaItem["artVariant"];
        description?: string;
        benefits?: [string, string, string];
        imageLabels?: string[];
        verifiedImageUrls?: string[];
        recommendedStyle?: VideoStyleType;
        recommendedTone?: ScriptTone;
        recommendedVoice?: VoiceOption;
        recommendedAvatarName?: string;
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

      const safeScanDuration = normalizeVideoDuration(activeDuration);

      const apiRes = await postApiJson<ScanApiPayload>("/api/scan-product", {
        url: trimmedLink,
        preferredFormat: targetFormatHint,
        duration: safeScanDuration,
      });

      let data: ScanApiPayload;
      if (apiRes.ok && apiRes.data.name) {
        data = apiRes.data;
        const existingUrls = Array.isArray(data.verifiedImageUrls) ? data.verifiedImageUrls : [];
        const scannedEditorial = isEditorialFormat(data.recommendedStyle);
        if (existingUrls.length < 6 && data.name) {
          const clientTopUp = await searchProductImagesClient(
            data.name,
            6,
            0,
            existingUrls,
            scannedEditorial
          );
          data = { ...data, verifiedImageUrls: clientTopUp };
        }
      } else if (!apiRes.ok && apiRes.staticFallback) {
        data = await buildClientScannedProductAsync(trimmedLink, targetFormatHint, safeScanDuration);
      } else {
        const errMsg = !apiRes.ok ? apiRes.error : apiRes.data.error;
        throw new Error(errMsg || "Không thể trích xuất dữ liệu từ đường dẫn này.");
      }

      const resolvedName = (data.name || "").trim();
      if (!resolvedName) {
        throw new Error("Không thể trích xuất thông tin từ nguồn này.");
      }

      const elapsed = Date.now() - startTime;
      if (elapsed < 1600) {
        await new Promise((resolve) => window.setTimeout(resolve, 1600 - elapsed));
      }

      const recStyle = normalizeVideoFormat(data.recommendedStyle);
      const recSpec = getVideoFormatSpec(recStyle);
      const srcPlatform = data.sourcePlatform || detectSourcePlatform(trimmedLink);
      const variant: NonNullable<ProductMediaItem["artVariant"]> =
        data.artVariant || (recSpec.isEditorial ? (recStyle === "news" ? "news" : "summary") : "tech");

      const labels = data.imageLabels || [
        "Ảnh tiêu điểm chính",
        "Bối cảnh & chi tiết thực tế",
        "Điểm nhấn cốt lõi",
        "Góc nhìn bổ trợ",
        "Ảnh minh họa thêm",
        "Khung hình tổng kết",
      ];
      const webUrls = Array.isArray(data.verifiedImageUrls) ? data.verifiedImageUrls : [];

      const scannedImages: ProductMediaItem[] = labels.slice(0, 6).map((label, idx) => ({
        id: `scan-img-${Date.now()}-${idx}`,
        label,
        imageUrl: webUrls[idx] || (webUrls.length > 0 ? webUrls[idx % webUrls.length] : undefined),
        artVariant: idx === 4 && variant === "fashion" ? "colors" : variant,
        accentHex: GALLERY_ACCENTS[idx % GALLERY_ACCENTS.length],
        selected: idx < 6,
      }));

      const scannedProduct: ProductInfo = {
        id: `scanned-${Date.now()}`,
        link: data.link || trimmedLink,
        sourcePlatform: srcPlatform,
        sourceAuthor: data.sourceAuthor,
        sourceExcerpt: data.sourceExcerpt,
        recommendedFormat: recStyle,
        name: resolvedName,
        price: data.price || (recSpec.isEditorial ? recSpec.shortName : "149.000đ"),
        originalPrice: recSpec.isEditorial ? "" : data.originalPrice || "",
        soldCount: data.soldCount || (recSpec.isEditorial ? "Đang thịnh hành" : "1,5k"),
        rating: data.rating || "4.9",
        reviewCount: data.reviewCount || (recSpec.isEditorial ? "Mới cập nhật" : "380"),
        category: data.category || recSpec.shortName,
        description: data.description || "",
        benefits: data.benefits || [
          "Điểm nổi bật cốt lõi thu hút người xem ngay từ đầu",
          "Dữ kiện thực tế rõ ràng, trực quan và dễ hiểu",
          "Giá trị nổi bật giúp tăng tương tác và chuyển đổi",
        ],
        images: scannedImages,
      };

      const recVoice: VoiceOption = data.recommendedVoice || "Giọng Nữ Miền Bắc";
      const selectedPool = scannedImages.filter((i) => i.selected);
      const imagePool = selectedPool.length > 0 ? selectedPool : scannedImages;

      const preparedScenes =
        Array.isArray(data.scenes) && data.scenes.length > 0
          ? data.scenes.map((sc, idx) => ({
              id: `smart-scene-${Date.now()}-${idx}`,
              label: sc.label,
              timeRange: sc.timeRange,
              dialogue: sc.dialogue,
              visualNote: sc.visualNote,
              imageId: imagePool[idx % imagePool.length]?.id || scannedImages[0].id,
              voice: recVoice,
            }))
          : buildDefaultScenes(scannedProduct, recVoice, safeScanDuration, recStyle);

      onSmartScanComplete({
        product: scannedProduct,
        sourcePlatform: srcPlatform,
        recommendedStyle: recStyle,
        recommendedTone: data.recommendedTone || recSpec.defaultTone,
        recommendedVoice: recVoice,
        recommendedAvatarName: data.recommendedAvatarName || "Linh Anh",
        scenes: preparedScenes,
        caption:
          data.caption ||
          `${scannedProduct.name}\n- ${scannedProduct.benefits[0]}\n- ${scannedProduct.benefits[1]}\n- ${scannedProduct.benefits[2]}`,
        hashtags:
          Array.isArray(data.hashtags) && data.hashtags.length > 0
            ? data.hashtags
            : recSpec.isEditorial
              ? ["#vidsale", "#tintuc", "#tomtat", "#kienthuc", "#xuhuong", "#videoai"]
              : ["#vidsale", "#affiliate", "#review", "#shopee", "#xuhuong", "#banhang"],
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Đã có lỗi xảy ra khi quét dữ liệu từ nguồn này.";
      setScanError(msg);
    } finally {
      window.clearTimeout(t1);
      window.clearTimeout(t2);
      setIsScanning(false);
    }
  };

  const handleResearchWebImages = async () => {
    if (!product || !product.name.trim() || searchingImages) return;
    setSearchingImages(true);
    setScanError(null);
    const nextRound = webSearchRound + 1;
    setWebSearchRound(nextRound);
    const editorial = isEditorialFormat(product.recommendedFormat || activeFormat);
    try {
      const apiRes = await postApiJson<{ images?: string[]; error?: string }>(
        "/api/search-images",
        { query: product.name.trim(), isEditorial: editorial }
      );

      let urls: string[] = [];
      if (apiRes.ok && Array.isArray(apiRes.data.images) && apiRes.data.images.length > 0) {
        urls = apiRes.data.images;
      } else {
        urls = await searchProductImagesClient(product.name.trim(), 6, nextRound, [], editorial);
      }

      if (urls.length === 0) {
        setScanError(
          tr(
            "Không tìm thấy ảnh mới phù hợp từ Internet cho tiêu đề này. Bạn có thể tải ảnh từ máy.",
            "No new matching web photos found for this title. You can upload images from your device."
          )
        );
        return;
      }

      onChangeProduct({
        ...product,
        images: product.images.map((img, idx) => ({
          ...img,
          imageUrl: urls[idx] || (urls.length > 0 ? urls[idx % urls.length] : img.imageUrl),
          selected: true,
        })),
      });
    } catch (err: unknown) {
      setScanError(
        err instanceof Error ? err.message : tr("Lỗi tìm ảnh minh họa.", "Error searching for images.")
      );
    } finally {
      setSearchingImages(false);
    }
  };

  const handleManualEntry = () => {
    setScanError(null);
    const targetFmt: PrimaryVideoFormat =
      preferredFormat === "auto" ? normalizeVideoFormat(activeFormat) : preferredFormat;
    const isEd = isEditorialFormat(targetFmt);
    const manualProduct: ProductInfo = product
      ? { ...product, recommendedFormat: targetFmt }
      : {
          ...DEFAULT_SCANNED_PRODUCT,
          id: `manual-${Date.now()}`,
          link: linkInput.trim(),
          sourcePlatform: detectSourcePlatform(linkInput),
          recommendedFormat: targetFmt,
          name: "",
          price: isEd ? (targetFmt === "news" ? "Bản tin 60s" : "Tóm tắt 60s") : "",
          originalPrice: "",
          soldCount: isEd ? "Đang thịnh hành" : "1,2k",
          rating: "4.9",
          reviewCount: isEd ? "Mới cập nhật" : "320",
          description: "",
          benefits: ["", "", ""],
          images: DEFAULT_SCANNED_PRODUCT.images.map((img) => ({
            ...img,
            artVariant: isEd ? (targetFmt === "news" ? "news" : "summary") : img.artVariant,
            selected: true,
          })),
        };
    onSelectFormatHint?.(targetFmt);
    onChangeProduct(manualProduct);
    setShowDetailsEditor(true);
  };

  const handleUploadProductImages = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!product || files.length === 0) return;

    const uploadedItems: ProductMediaItem[] = files.map((file, idx) => ({
      id: `user-img-${Date.now()}-${idx}`,
      label: file.name.replace(/\.[^.]+$/, "").slice(0, 26) || `Ảnh tải lên ${idx + 1}`,
      imageUrl: URL.createObjectURL(file),
      artVariant: "tech",
      accentHex: "#FACC15",
      selected: true,
    }));

    onChangeProduct({
      ...product,
      images: [...uploadedItems, ...product.images].slice(0, 8),
    });
    e.target.value = "";
  };

  const toggleImageSelection = (imageId: string) => {
    if (!product) return;
    onChangeProduct({
      ...product,
      images: product.images.map((img) =>
        img.id === imageId ? { ...img, selected: !img.selected } : img
      ),
    });
  };

  const updateBenefit = (index: 0 | 1 | 2, value: string) => {
    if (!product) return;
    const nextBenefits = [...product.benefits] as [string, string, string];
    nextBenefits[index] = value;
    onChangeProduct({ ...product, benefits: nextBenefits });
  };

  const selectedImageCount = product ? product.images.filter((i) => i.selected).length : 0;
  const canContinue = Boolean(product && product.name.trim().length > 0 && selectedImageCount > 0);
  const summaryFormatSpec = smartReadySummary
    ? getVideoFormatSpec(smartReadySummary.style)
    : null;

  return (
    <div className="space-y-8">
      {/* Hero Multi-Source Input Area */}
      <section className="rounded-2xl border border-[#252530] bg-[#16161C] p-5 sm:p-7 lg:p-8">
        <div className="max-w-3xl">
          <p className="text-xs sm:text-sm font-semibold text-[#EC4899]">
            {tr("Bước 1 · Nhập link hoặc chủ đề", "Step 1 · Paste link or topic")}
          </p>
          <h1
            className="mt-1.5 text-2xl sm:text-3xl lg:text-[36px] font-extrabold tracking-tight text-white leading-[1.18]"
            style={{ textWrap: "balance" }}
          >
            {tr(
              "Dán link bất kỳ, VidSale dựng trọn bộ video 60s+",
              "Paste any link — VidSale builds your 60s+ video"
            )}
          </h1>
          <p className="mt-2 text-xs sm:text-sm text-zinc-400 leading-relaxed">
            {tr(
              "Hỗ trợ Shopee, TikTok, YouTube, Facebook và báo chí — tự lấy ảnh gốc, viết kịch bản, lồng tiếng & chạy phụ đề.",
              "Supports Shopee, TikTok, YouTube, Facebook & news — auto-extracts photos, writes scripts, adds voiceover & captions."
            )}
          </p>
        </div>

        {/* 1. Primary URL / Topic Input + Dominant CTA (Above the fold) */}
        <div className="mt-5 space-y-3">
          <div className="flex flex-col md:flex-row gap-2.5">
            <div className="relative flex-1">
              <Link2 className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 sm:h-5 sm:w-5 text-zinc-500" />
              <input
                type="text"
                value={linkInput}
                onChange={(e) => setLinkInput(e.target.value.replace(/[\r\n]+/g, " "))}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    handleScanSource();
                  }
                }}
                placeholder={tr(
                  "Dán link: shopee, tiktok, youtube, web, tin tức,...",
                  "Paste link: shopee, tiktok, youtube, web, news,..."
                )}
                className="h-12 sm:h-13 w-full rounded-xl border border-[#2F2F3E] bg-[#0F0F13] pl-10 sm:pl-11 pr-24 text-sm sm:text-base text-white placeholder:text-zinc-400 focus:border-[#7C3AED] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
              />
              <div className="absolute right-2 top-1/2 -translate-y-1/2 flex items-center gap-1.5">
                {linkInput.trim().length > 0 ? (
                  <>
                    <span
                      className={`hidden sm:inline text-[11px] font-semibold whitespace-nowrap ${platformMeta.colorClass}`}
                    >
                      {platformMeta.label}
                    </span>
                    <button
                      type="button"
                      onClick={() => setLinkInput("")}
                      aria-label={tr("Xóa link", "Clear link")}
                      className="flex h-7 w-7 items-center justify-center rounded-lg text-zinc-400 hover:bg-[#232332] hover:text-white transition-colors cursor-pointer"
                    >
                      <X className="h-4 w-4" />
                    </button>
                  </>
                ) : (
                  <button
                    type="button"
                    onClick={handlePasteFromClipboard}
                    className="inline-flex h-8 items-center gap-1 rounded-lg border border-[#2F2F40] bg-[#1A1A24] px-2.5 text-xs font-semibold text-zinc-300 hover:border-[#7C3AED] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                  >
                    <ClipboardPaste className="h-3.5 w-3.5 text-[#A78BFA]" />
                    <span>{tr("Dán", "Paste")}</span>
                  </button>
                )}
              </div>
            </div>

            <button
              type="button"
              onClick={() => handleScanSource()}
              disabled={isScanning}
              className="inline-flex h-12 sm:h-13 items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] px-6 text-sm sm:text-base font-bold text-white transition-all duration-150 hover:brightness-110 active:scale-[0.99] disabled:opacity-70 cursor-pointer whitespace-nowrap shrink-0"
            >
              {isScanning ? (
                <Loader2 className="h-4 w-4 sm:h-5 sm:w-5 animate-spin" />
              ) : (
                <Sparkles className="h-4 w-4 sm:h-5 sm:w-5" />
              )}
              <span>
                {isScanning
                  ? tr("Đang phân tích...", "Analyzing...")
                  : tr("Tạo Video AI", "Create AI Video")}
              </span>
            </button>
          </div>

          {pasteHint && (
            <p className="text-xs text-[#FACC15]">{pasteHint}</p>
          )}

          {/* 2. Single-Row Scrollable Format Selector */}
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2.5 pt-1">
            <div
              className="flex items-center gap-1 overflow-x-auto no-scrollbar rounded-xl border border-[#262634] bg-[#101016] p-1"
              role="radiogroup"
              aria-label={tr("Chọn định dạng video", "Select video format")}
            >
              <button
                type="button"
                role="radio"
                aria-checked={preferredFormat === "auto"}
                onClick={() => setPreferredFormat("auto")}
                className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                  preferredFormat === "auto"
                    ? "bg-[#7C3AED] text-white"
                    : "text-zinc-400 hover:text-white"
                }`}
              >
                <Sparkles className="h-3.5 w-3.5" />
                <span>{tr("Tự Động", "Auto")}</span>
              </button>

              {VIDEO_FORMATS.map((fmt) => {
                const Icon = FORMAT_ICONS[fmt.id];
                const active = preferredFormat === fmt.id;
                const enShort =
                  fmt.id === "affiliate"
                    ? "Affiliate"
                    : fmt.id === "review"
                      ? "Review"
                      : fmt.id === "sales"
                        ? "Sales"
                        : fmt.id === "news"
                          ? "News"
                          : "Summary";
                return (
                  <button
                    key={fmt.id}
                    type="button"
                    role="radio"
                    aria-checked={active}
                    onClick={() => {
                      setPreferredFormat(fmt.id);
                      onSelectFormatHint?.(fmt.id);
                    }}
                    className={`inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 cursor-pointer ${
                      active
                        ? "bg-[#232038] text-white ring-1 ring-[#7C3AED]"
                        : "text-zinc-400 hover:text-white"
                    }`}
                  >
                    <Icon className="h-3.5 w-3.5" style={{ color: active ? fmt.accentHex : undefined }} />
                    <span>{tr(fmt.shortName, enShort)}</span>
                  </button>
                );
              })}
            </div>

            <button
              type="button"
              onClick={handleManualEntry}
              disabled={isScanning}
              className="inline-flex items-center justify-center sm:justify-start gap-1.5 text-xs font-semibold text-zinc-400 hover:text-white transition-colors cursor-pointer whitespace-nowrap shrink-0 px-1 py-1"
            >
              <Edit3 className="h-3.5 w-3.5 text-[#A78BFA]" />
              <span>{tr("Hoặc tự nhập nội dung thủ công", "Or enter content manually")}</span>
            </button>
          </div>

          {/* 3. Quick-Try Platform Presets (Compact single line) */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-zinc-400 pt-0.5">
            <span className="text-zinc-500 font-medium">{tr("Thử nhanh:", "Try sample:")}</span>
            {SOURCE_PLATFORMS.map((src, idx) => (
              <span key={src.id} className="inline-flex items-center gap-2.5">
                <button
                  type="button"
                  disabled={isScanning}
                  onClick={() => {
                    setLinkInput(src.sampleUrl);
                    setPreferredFormat(src.sampleFormat);
                    onSelectFormatHint?.(src.sampleFormat);
                    handleScanSource(src.sampleUrl, src.sampleFormat);
                  }}
                  className="font-semibold text-zinc-300 hover:text-[#FACC15] transition-colors cursor-pointer disabled:opacity-50 whitespace-nowrap"
                >
                  {localizePlatformShort(src.shortLabel, src.id, lang)}
                </button>
                {idx < SOURCE_PLATFORMS.length - 1 && (
                  <span aria-hidden="true" className="text-zinc-700">·</span>
                )}
              </span>
            ))}
          </div>
        </div>

        {/* Scan Error Notice */}
        {scanError && !isScanning && (
          <div className="mt-5 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-xs text-red-200 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-red-300">
                {tr("Lưu ý khi phân tích nguồn", "Source analysis notice")}
              </p>
              <p className="mt-0.5 text-red-200/90">{scanError}</p>
            </div>
          </div>
        )}

        {/* Smart Scanning Progress */}
        {isScanning && (
          <div className="mt-6 rounded-xl border border-[#7C3AED]/40 bg-[#1B1729] p-5">
            <div className="flex items-center justify-between gap-4">
              <div className="flex items-center gap-3">
                <Loader2 className="h-5 w-5 animate-spin text-[#EC4899]" />
                <span className="text-base font-semibold text-white">
                  {scanMessages[scanStage]}
                </span>
              </div>
              <span className="font-mono text-xs tabular-nums text-zinc-400">
                {Math.min((scanStage + 1) * 33, 99)}%
              </span>
            </div>
            <div className="mt-3 h-2 w-full overflow-hidden rounded-full bg-[#2A2440]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] via-[#EC4899] to-[#FACC15] transition-all duration-700"
                style={{ width: `${(scanStage + 1) * 33}%` }}
              />
            </div>
            <div className="mt-3 flex flex-wrap gap-x-6 gap-y-1 text-xs text-zinc-400">
              {scanMessages.map((msg, idx) => (
                <span
                  key={msg}
                  className={idx <= scanStage ? "text-zinc-200 font-medium" : "text-zinc-600"}
                >
                  {idx < scanStage ? "✓ " : idx === scanStage ? "• " : ""}
                  {msg}
                </span>
              ))}
            </div>
          </div>
        )}

        {/* Scanned / Editable Content Card */}
        {product && !isScanning && (
          <div className="mt-8 border-t border-[#252530] pt-8 space-y-8">
            {/* Smart AI Ready Summary Bar */}
            {smartReadySummary && summaryFormatSpec && (
              <div className="rounded-2xl border border-[#7C3AED]/45 bg-[#1B162C] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-[#FACC15] flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>
                      {tr(
                        "VidSale đã chuẩn bị trọn bộ video sẵn sàng phát & tải xuống",
                        "VidSale has prepared your complete video ready to preview & download"
                      )}
                    </span>
                  </p>
                  <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed">
                    {tr("Định dạng:", "Format:")}{" "}
                    <strong className="text-white">
                      {localizeFormat(summaryFormatSpec, lang).name}
                    </strong>
                    {smartReadySummary.sourcePlatform && smartReadySummary.sourcePlatform !== "manual" && (
                      <>
                        {" · "}{tr("Nguồn:", "Source:")}{" "}
                        <strong className="text-white">
                          {localizePlatformLabel(smartReadySummary.sourcePlatform, lang)}
                        </strong>
                      </>
                    )}
                    {" · "}{tr("Ảnh chuẩn nét:", "HD photos:")}{" "}
                    <strong className="text-white tabular-nums">
                      {smartReadySummary.webPhotoCount} {tr("ảnh", "photos")}
                    </strong>
                    {" · "}{tr("MC & Giọng:", "Host & Voice:")}{" "}
                    <strong className="text-white">
                      {smartReadySummary.avatarName} ({localizeVoice(smartReadySummary.voice, lang)})
                    </strong>
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2.5 shrink-0">
                  <button
                    type="button"
                    onClick={onJumpToStudio}
                    className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-5 py-3 text-sm font-extrabold text-[#0F0F0F] hover:bg-[#FDE047] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap"
                  >
                    <Play className="h-4 w-4 fill-[#0F0F0F]" />
                    <span>{tr("Xem & Xuất Video Ngay", "Preview & Export Now")}</span>
                  </button>

                  {onStartNewVideo && (
                    <button
                      type="button"
                      onClick={onStartNewVideo}
                      className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#343448] bg-[#161622] px-4 py-3 text-xs sm:text-sm font-bold text-zinc-200 hover:border-[#7C3AED] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
                    >
                      <Plus className="h-4 w-4 text-[#FACC15] stroke-[2.5]" />
                      <span>{tr("Tạo Video Mới", "New Video")}</span>
                    </button>
                  )}
                </div>
              </div>
            )}

            {/* Summary Strip */}
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-white">
                  {product.name ||
                    (effectiveIsEditorial
                      ? tr("Tiêu đề nội dung của bạn", "Your Content Headline")
                      : tr("Thông tin sản phẩm của bạn", "Your Product Details"))}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-400">
                  <span className="font-semibold text-[#C4B5FD]">
                    {localizedEffectiveSpec.name}
                  </span>
                  {product.sourcePlatform && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className={getPlatformColorClass(product.sourcePlatform)}>
                        {localizePlatformLabel(product.sourcePlatform, lang)}
                      </span>
                    </>
                  )}
                  {!effectiveIsEditorial && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="font-mono font-bold text-[#FACC15] tabular-nums">
                        {product.price || tr("Chưa nhập giá", "No price set")}
                      </span>
                      {product.originalPrice && (
                        <span className="line-through text-zinc-500 font-mono tabular-nums">
                          {product.originalPrice}
                        </span>
                      )}
                      <span aria-hidden="true">·</span>
                      <span className="tabular-nums">
                        {tr("Đã bán", "Sold")} {product.soldCount}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span className="inline-flex items-center gap-1 tabular-nums text-zinc-200">
                        <Star className="h-3.5 w-3.5 fill-[#FACC15] text-[#FACC15]" />
                        {product.rating}
                      </span>
                    </>
                  )}
                  {effectiveIsEditorial && product.sourceAuthor && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-zinc-300">
                        {tr("Nguồn:", "Source:")} {product.sourceAuthor}
                      </span>
                    </>
                  )}
                </div>
              </div>
              <p className="text-xs text-zinc-400">
                {tr(
                  "Kiểm tra nhanh và sửa trực tiếp nội dung bên dưới nếu cần.",
                  "Review quickly and edit any details below if needed."
                )}
              </p>
            </div>

            {/* 6 Selectable Visuals + Internet Search & Local Upload */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    {effectiveIsEditorial
                      ? tr(
                          "Hình ảnh minh họa đưa vào video (tự lấy từ nguồn & Internet)",
                          "Visuals included in your video (from source & web)"
                        )
                      : tr(
                          "Ảnh sản phẩm đưa vào video (tự lấy từ link & Internet)",
                          "Product photos included in your video (from link & web)"
                        )}
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    {effectiveIsEditorial
                      ? tr(
                          "Chọn các khung hình sát nội dung nhất — bạn có thể tìm thêm ảnh trên Internet hoặc tải ảnh từ máy.",
                          "Select the most relevant frames — search the web for more or upload your own."
                        )
                      : tr(
                          "AI tự rà soát xóa logo shop bán hàng / nguồn web, giữ nguyên logo thương hiệu sản phẩm.",
                          "AI filters out seller watermarks while keeping original brand logos clean."
                        )}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2.5">
                  <button
                    type="button"
                    onClick={handleResearchWebImages}
                    disabled={searchingImages || !product.name.trim()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#323244] bg-[#1E1E28] px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-[#7C3AED] hover:text-white cursor-pointer disabled:opacity-50"
                  >
                    {searchingImages ? (
                      <Loader2 className="h-3.5 w-3.5 animate-spin text-[#7C3AED]" />
                    ) : (
                      <Globe className="h-3.5 w-3.5 text-[#7C3AED]" />
                    )}
                    <span>
                      {searchingImages
                        ? tr("Đang tìm ảnh...", "Searching...")
                        : tr("Tìm lại ảnh Internet", "Refresh Web Photos")}
                    </span>
                  </button>

                  <button
                    type="button"
                    onClick={() => imageUploadRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#323244] bg-[#1E1E28] px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-[#EC4899] hover:text-white cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-[#EC4899]" />
                    <span>{tr("Tải ảnh từ máy", "Upload Photos")}</span>
                  </button>
                  <input
                    ref={imageUploadRef}
                    type="file"
                    accept="image/*"
                    multiple
                    onChange={handleUploadProductImages}
                    className="hidden"
                  />
                  <span className="text-xs font-mono tabular-nums text-zinc-400">
                    {tr("Đã chọn", "Selected")} {selectedImageCount}/{product.images.length}
                  </span>
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
                {product.images.map((img) => (
                  <button
                    key={img.id}
                    type="button"
                    onClick={() => toggleImageSelection(img.id)}
                    className={`group relative overflow-hidden rounded-xl border-2 text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#FACC15] ${
                      img.selected
                        ? "border-[#7C3AED] ring-1 ring-[#7C3AED]/40"
                        : "border-[#262632] opacity-55 hover:opacity-85"
                    }`}
                  >
                    <div className="aspect-square w-full overflow-hidden bg-[#101016]">
                      <ProductVisual
                        imageUrl={img.imageUrl}
                        artVariant={img.artVariant}
                        accentHex={img.accentHex}
                        alt={img.label}
                        label={img.label}
                        fit="studio"
                        className="w-full h-full transition-transform duration-200 group-hover:scale-105"
                      />
                    </div>
                    <div className="bg-[#121217] px-2.5 py-2">
                      <p className="truncate text-xs font-medium text-zinc-200">{img.label}</p>
                    </div>
                    <span
                      className={`absolute top-2 right-2 flex h-6 w-6 items-center justify-center rounded-full border transition-colors ${
                        img.selected
                          ? "border-[#7C3AED] bg-[#7C3AED] text-white"
                          : "border-white/40 bg-black/60 text-transparent"
                      }`}
                    >
                      <Check className="h-3.5 w-3.5" />
                    </span>
                  </button>
                ))}
              </div>
            </div>

            {/* Collapsible Editable Details (Expanded for manual entry, compact toggle after AI scan) */}
            <div className="border-t border-[#23232E] pt-5">
              <button
                type="button"
                onClick={() => setShowDetailsEditor((v) => !v)}
                className="flex w-full items-center justify-between gap-3 rounded-xl border border-[#262634] bg-[#121218] px-4 py-3 text-left hover:border-[#3A3A50] transition-colors cursor-pointer"
              >
                <div className="min-w-0">
                  <span className="text-sm font-semibold text-white">
                    {tr(
                      "Chỉnh sửa tiêu đề, mô tả & 3 ý chính đưa vào kịch bản",
                      "Edit title, summary & 3 key points for the script"
                    )}
                  </span>
                  <p className="mt-0.5 text-xs text-zinc-400 truncate">
                    {showDetailsEditor
                      ? tr("Bấm để thu gọn phần chỉnh sửa chi tiết", "Click to collapse detailed editor")
                      : tr("AI đã điền sẵn đầy đủ dữ kiện — chỉ cần mở khi muốn tùy chỉnh thêm", "Auto-filled by AI — expand anytime to customize")}
                  </p>
                </div>
                <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[#1D1D28] text-zinc-300">
                  {showDetailsEditor ? <ChevronUp className="h-4 w-4" /> : <ChevronDown className="h-4 w-4" />}
                </span>
              </button>

              {showDetailsEditor && (
                <div className="mt-5 grid grid-cols-1 lg:grid-cols-2 gap-6">
                  <div className="space-y-4">
                    <div>
                      <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                        {effectiveIsEditorial
                          ? tr("Tiêu đề bản tin / Chủ đề tóm tắt", "Article / Summary Headline")
                          : tr("Tên sản phẩm", "Product Name")}
                      </label>
                      <input
                        type="text"
                        value={product.name}
                        onChange={(e) => onChangeProduct({ ...product, name: e.target.value })}
                        placeholder={
                          effectiveIsEditorial
                            ? tr("VD: AI Tạo Sinh Thay Đổi Ngành TMĐT Việt Nam 2026", "e.g. How Generative AI Transforms E-Commerce in 2026")
                            : tr("VD: Quần Ống Rộng Nữ Ống Suông Cạp Cao", "e.g. High-Waist Wide-Leg Trousers")
                        }
                        className="w-full rounded-xl border border-[#2C2C3A] bg-[#0F0F13] px-3.5 py-2.5 text-sm text-white focus:border-[#7C3AED] focus:outline-none"
                      />
                    </div>

                    {effectiveIsEditorial ? (
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                            {tr("Nguồn / Tác giả / Kênh", "Source / Author / Channel")}
                          </label>
                          <input
                            type="text"
                            value={product.sourceAuthor || ""}
                            onChange={(e) =>
                              onChangeProduct({ ...product, sourceAuthor: e.target.value })
                            }
                            placeholder={tr("VD: VnExpress, YouTube...", "e.g. TechCrunch, YouTube...")}
                            className="w-full rounded-xl border border-[#2C2C3A] bg-[#0F0F13] px-3.5 py-2.5 text-sm text-white focus:border-[#7C3AED] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                            {tr("Chuyên mục hiển thị", "Category")}
                          </label>
                          <input
                            type="text"
                            value={product.category || ""}
                            onChange={(e) =>
                              onChangeProduct({ ...product, category: e.target.value })
                            }
                            placeholder={tr("VD: Công nghệ, Kinh tế...", "e.g. Tech, Finance...")}
                            className="w-full rounded-xl border border-[#2C2C3A] bg-[#0F0F13] px-3.5 py-2.5 text-sm text-white focus:border-[#7C3AED] focus:outline-none"
                          />
                        </div>
                      </div>
                    ) : (
                      <div className="grid grid-cols-2 gap-3">
                        <div>
                          <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                            {tr("Giá bán ưu đãi", "Sale Price")}
                          </label>
                          <input
                            type="text"
                            value={product.price}
                            onChange={(e) => onChangeProduct({ ...product, price: e.target.value })}
                            placeholder="30.000đ"
                            className="w-full rounded-xl border border-[#2C2C3A] bg-[#0F0F13] px-3.5 py-2.5 text-sm font-mono tabular-nums text-white focus:border-[#7C3AED] focus:outline-none"
                          />
                        </div>
                        <div>
                          <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                            {tr("Giá gốc", "Original Price")}
                          </label>
                          <input
                            type="text"
                            value={product.originalPrice}
                            onChange={(e) =>
                              onChangeProduct({ ...product, originalPrice: e.target.value })
                            }
                            placeholder="89.000đ"
                            className="w-full rounded-xl border border-[#2C2C3A] bg-[#0F0F13] px-3.5 py-2.5 text-sm font-mono tabular-nums text-white focus:border-[#7C3AED] focus:outline-none"
                          />
                        </div>
                      </div>
                    )}

                    <div>
                      <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                        {effectiveIsEditorial
                          ? tr("Tóm tắt nội dung gốc / Bối cảnh bài viết", "Source Summary / Context")
                          : tr("Mô tả ngắn sản phẩm", "Short Product Description")}
                      </label>
                      <textarea
                        rows={3}
                        value={product.description}
                        onChange={(e) => onChangeProduct({ ...product, description: e.target.value })}
                        placeholder={
                          effectiveIsEditorial
                            ? tr("Dán đoạn bài viết, ghi chú tin tức hoặc tóm tắt video gốc vào đây...", "Paste article notes or summary context here...")
                            : tr("Mô tả chất liệu, công dụng nổi bật của sản phẩm...", "Describe materials and key selling points...")
                        }
                        className="w-full rounded-xl border border-[#2C2C3A] bg-[#0F0F13] px-3.5 py-2.5 text-sm text-white focus:border-[#7C3AED] focus:outline-none resize-none"
                      />
                    </div>
                  </div>

                  <div className="space-y-4">
                    <label className="block text-xs font-semibold text-zinc-300">
                      {effectiveIsEditorial
                        ? tr("3 dữ kiện / ý cốt lõi đưa vào kịch bản", "3 Core Facts / Takeaways")
                        : tr("3 lợi ích chính đưa vào kịch bản", "3 Key Product Benefits")}
                    </label>
                    {([0, 1, 2] as const).map((idx) => (
                      <div key={idx} className="flex items-start gap-2.5">
                        <span className="mt-2.5 flex h-6 w-6 shrink-0 items-center justify-center rounded-md bg-[#7C3AED]/20 font-mono text-xs font-bold text-[#C4B5FD]">
                          {idx + 1}
                        </span>
                        <input
                          type="text"
                          value={product.benefits[idx]}
                          onChange={(e) => updateBenefit(idx, e.target.value)}
                          placeholder={
                            effectiveIsEditorial
                              ? tr(`Ý cốt lõi / dữ kiện số ${idx + 1}...`, `Key point #${idx + 1}...`)
                              : tr(`Lợi ích chính thứ ${idx + 1}...`, `Benefit #${idx + 1}...`)
                          }
                          className="w-full rounded-xl border border-[#2C2C3A] bg-[#0F0F13] px-3.5 py-2.5 text-sm text-white focus:border-[#7C3AED] focus:outline-none"
                        />
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>
          </div>
        )}

        {/* Bottom Continue Bar */}
        <div className="mt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-t border-[#23232E] pt-6">
          <p className="text-xs text-zinc-400">
            {canContinue
              ? tr(
                  "Tùy chỉnh thêm định dạng, nhạc nền & giọng đọc ở Bước 2–3, hoặc vào thẳng Studio Bước 4 để xem & xuất video.",
                  "Customize format, music & voice in Steps 2–3, or jump straight to Studio Step 4 to preview & export."
                )
              : tr(
                  "Dán link: shopee, tiktok, youtube, web, tin tức,... hoặc tự nhập nội dung để bắt đầu.",
                  "Paste a link from Shopee, TikTok, YouTube, web, or news — or enter content manually to begin."
                )}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {canContinue && smartReadySummary && (
              <button
                type="button"
                onClick={onNext}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#323244] bg-[#1E1E28] px-5 py-3.5 text-sm font-semibold text-zinc-200 hover:border-[#7C3AED] hover:text-white cursor-pointer whitespace-nowrap"
              >
                <span>{tr("Tùy Chỉnh Bước 2–3", "Customize Steps 2–3")}</span>
              </button>
            )}

            <button
              type="button"
              disabled={!canContinue}
              onClick={smartReadySummary ? onJumpToStudio : onNext}
              className={`inline-flex items-center justify-center gap-2 rounded-xl px-7 py-3.5 text-sm font-bold transition-all duration-150 whitespace-nowrap ${
                canContinue
                  ? "bg-[#FACC15] text-[#0F0F0F] hover:bg-[#FDE047] cursor-pointer active:scale-[0.98]"
                  : "bg-[#242430] text-zinc-500 opacity-55 cursor-not-allowed"
              }`}
            >
              <span>
                {smartReadySummary
                  ? tr("Vào Studio Xem Video Ngay", "Open Video Studio Now")
                  : tr("Tiếp Tục", "Continue")}
              </span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 5 Expert Format Templates (1 per Format: Affiliate, News, Summary, Sales, Review) */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              {tr("Khung Kịch Bản Chuyên Gia Theo 5 Định Dạng", "Expert Script Templates Across 5 Formats")}
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              {tr(
                "Chọn nhanh 1 khung kịch bản chuẩn thực chiến — nạp thẳng vào Studio Bước 4 để chỉnh chữ và xuất video ngay.",
                "Pick a battle-tested script framework — loads straight into Studio Step 4 for editing & export."
              )}
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-6 gap-4">
          {AD_TEMPLATE_HOOKS.map((tpl, index) => {
            const locTpl = localizeTemplate(tpl, lang);
            return (
              <button
                key={tpl.id}
                type="button"
                onClick={() => onApplyTemplate(tpl)}
                className={`group flex flex-col justify-between rounded-2xl border border-[#252530] bg-[#16161C] p-5 text-left transition-all duration-150 hover:border-[#EC4899]/70 hover:bg-[#1B1924] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899] ${
                  index < 2 ? "lg:col-span-3" : "lg:col-span-2"
                }`}
              >
                <div>
                  <div className="flex items-center justify-between gap-2 text-xs text-zinc-400">
                    <span className="font-semibold text-[#EC4899] whitespace-nowrap">
                      0{index + 1}. {locTpl.tag}
                    </span>
                    <span className="truncate">{locTpl.title}</span>
                  </div>
                  <p className="mt-3 text-sm sm:text-base font-semibold leading-relaxed text-white">
                    “{locTpl.hookText}”
                  </p>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-[#252532] pt-3.5 text-xs font-semibold text-[#FACC15]">
                  <span className="inline-flex items-center gap-1.5">
                    <Zap className="h-3.5 w-3.5 fill-[#FACC15]" />
                    {tr("Dùng khung kịch bản này", "Use this template")}
                  </span>
                  <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-1" />
                </div>
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
