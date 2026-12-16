import { useState, useEffect, useRef } from "react";
import {
  AlertTriangle,
  ArrowRight,
  Check,
  Edit3,
  Globe,
  ImagePlus,
  Link2,
  Loader2,
  Play,
  Sparkles,
  Star,
  Zap,
} from "lucide-react";
import type {
  AdTemplateHook,
  ProductInfo,
  ProductMediaItem,
  ScriptTone,
  SmartScanPreparedData,
  VideoStyleType,
  VoiceOption,
} from "../types";
import { AD_TEMPLATE_HOOKS, DEFAULT_SCANNED_PRODUCT, buildDefaultScenes } from "../data/mockData";
import {
  buildClientScannedProductAsync,
  postApiJson,
  searchProductImagesClient,
} from "../utils/clientApi";
import { ProductVisual } from "./VisualAsset";

interface ProductInputProps {
  product: ProductInfo | null;
  smartReadySummary: {
    style: VideoStyleType;
    tone: ScriptTone;
    avatarName: string;
    voice: VoiceOption;
    sceneCount: number;
    webPhotoCount: number;
  } | null;
  onChangeProduct: (product: ProductInfo) => void;
  onSmartScanComplete: (data: SmartScanPreparedData) => void;
  onNext: () => void;
  onJumpToStudio: () => void;
  onApplyTemplate: (template: AdTemplateHook) => void;
}

const SCAN_MESSAGES = [
  "Đang quét link & phân tích thông tin sản phẩm...",
  "Đang tìm ảnh chuẩn nét trên Internet...",
  "Đang tự động viết kịch bản & chọn giọng đọc AI phù hợp...",
];

const GALLERY_ACCENTS = ["#7C3AED", "#EC4899", "#FACC15", "#22D3EE", "#A855F7", "#38BDF8"];

export function ProductInput({
  product,
  smartReadySummary,
  onChangeProduct,
  onSmartScanComplete,
  onNext,
  onJumpToStudio,
  onApplyTemplate,
}: ProductInputProps) {
  const [linkInput, setLinkInput] = useState(product?.link || "");
  const [isScanning, setIsScanning] = useState(false);
  const [scanStage, setScanStage] = useState(0);
  const [scanError, setScanError] = useState<string | null>(null);
  const [searchingImages, setSearchingImages] = useState(false);
  const [webSearchRound, setWebSearchRound] = useState(0);
  const imageUploadRef = useRef<HTMLInputElement | null>(null);

  useEffect(() => {
    if (product?.link) {
      setLinkInput(product.link);
    }
  }, [product?.id]);

  const handleScanProduct = async () => {
    if (isScanning) return;
    setScanError(null);
    setIsScanning(true);
    setScanStage(0);

    const startTime = Date.now();
    const t1 = window.setTimeout(() => setScanStage(1), 900);
    const t2 = window.setTimeout(() => setScanStage(2), 1900);

    try {
      const trimmedLink = linkInput.trim();

      // If input is empty, prepare the default demo product + ready script immediately
      if (!trimmedLink) {
        await new Promise((resolve) => window.setTimeout(resolve, 2600));
        const demoProduct: ProductInfo = {
          ...DEFAULT_SCANNED_PRODUCT,
          images: DEFAULT_SCANNED_PRODUCT.images.map((img) => ({ ...img })),
          benefits: [...DEFAULT_SCANNED_PRODUCT.benefits] as [string, string, string],
        };
        onSmartScanComplete({
          product: demoProduct,
          recommendedStyle: "review",
          recommendedTone: "Chân Thật - Gần Gũi",
          recommendedVoice: "Giọng Nữ Miền Bắc",
          recommendedAvatarName: "Linh Anh",
          scenes: buildDefaultScenes(demoProduct, "Giọng Nữ Miền Bắc", 30),
          caption: `${demoProduct.name} đang ưu đãi chỉ ${demoProduct.price} (${demoProduct.soldCount} lượt bán · ${demoProduct.rating} sao)!\n- ${demoProduct.benefits[0]}\n- ${demoProduct.benefits[1]}\n- ${demoProduct.benefits[2]}\nBấm ngay giỏ hàng màu vàng góc trái kẻo hết ưu đãi nhé!`,
          hashtags: ["#vidsale", "#affiliate", "#review", "#shopee", "#xuhuong", "#kiemtienonline"],
        });
        return;
      }

      // Smart All-in-One AI Scan: calls backend when available, falls back seamlessly on GitHub Pages static hosting
      type ScanApiPayload = {
        link?: string;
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

      const apiRes = await postApiJson<ScanApiPayload>("/api/scan-product", {
        url: trimmedLink,
      });

      let data: ScanApiPayload;
      if (apiRes.ok && apiRes.data.name) {
        data = apiRes.data;
        // If backend returned fewer than 4 real images, automatically top up via browser Internet search!
        const existingUrls = Array.isArray(data.verifiedImageUrls) ? data.verifiedImageUrls : [];
        if (existingUrls.length < 4 && data.name) {
          const clientTopUp = await searchProductImagesClient(data.name, 6, 0, existingUrls);
          data = { ...data, verifiedImageUrls: clientTopUp };
        }
      } else if (!apiRes.ok && apiRes.staticFallback) {
        data = await buildClientScannedProductAsync(trimmedLink);
      } else {
        const errMsg = !apiRes.ok ? apiRes.error : apiRes.data.error;
        throw new Error(errMsg || "Không thể quét thông tin từ đường dẫn này.");
      }

      const resolvedName = (data.name || "").trim();
      if (!resolvedName) {
        throw new Error("Không thể quét thông tin từ đường dẫn này.");
      }

      const elapsed = Date.now() - startTime;
      if (elapsed < 1800) {
        await new Promise((resolve) => window.setTimeout(resolve, 1800 - elapsed));
      }

      const variant: NonNullable<ProductMediaItem["artVariant"]> = data.artVariant || "tech";
      const labels = data.imageLabels || [
        "Ảnh tổng thể sản phẩm",
        "Cận cảnh chất liệu & chi tiết",
        "Trải nghiệm sử dụng thực tế",
        "Tính năng nổi bật",
        "Màu sắc & kích thước",
        "Đóng gói thực tế",
      ];
      const webUrls = Array.isArray(data.verifiedImageUrls) ? data.verifiedImageUrls : [];

      const scannedImages: ProductMediaItem[] = labels.slice(0, 6).map((label, idx) => ({
        id: `scan-img-${Date.now()}-${idx}`,
        label,
        imageUrl: webUrls[idx] || undefined,
        artVariant: idx === 4 && variant === "fashion" ? "colors" : variant,
        accentHex: GALLERY_ACCENTS[idx % GALLERY_ACCENTS.length],
        selected: idx < 5 || Boolean(webUrls[idx]),
      }));

      const scannedProduct: ProductInfo = {
        id: `scanned-${Date.now()}`,
        link: data.link || trimmedLink,
        name: resolvedName,
        price: data.price || "149.000đ",
        originalPrice: data.originalPrice || "",
        soldCount: data.soldCount || "1,5k",
        rating: data.rating || "4.9",
        reviewCount: data.reviewCount || "380",
        category: data.category || "Phụ Kiện",
        description: data.description || "",
        benefits: data.benefits || [
          "Chất lượng bền đẹp, thiết kế tối ưu trải nghiệm thực tế",
          "Tiện dụng trong sinh hoạt và sử dụng hằng ngày",
          "Mức giá ưu đãi dễ chốt đơn trên Shopee & TikTok Shop",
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
          : buildDefaultScenes(scannedProduct, recVoice, 30);

      onSmartScanComplete({
        product: scannedProduct,
        recommendedStyle: data.recommendedStyle || "review",
        recommendedTone: data.recommendedTone || "Chân Thật - Gần Gũi",
        recommendedVoice: recVoice,
        recommendedAvatarName: data.recommendedAvatarName || "Linh Anh",
        scenes: preparedScenes,
        caption:
          data.caption ||
          `${scannedProduct.name} giá chỉ ${scannedProduct.price}!\n- ${scannedProduct.benefits[0]}\n- ${scannedProduct.benefits[1]}\n- ${scannedProduct.benefits[2]}\nBấm ngay giỏ hàng góc trái kẻo hết ưu đãi!`,
        hashtags:
          Array.isArray(data.hashtags) && data.hashtags.length > 0
            ? data.hashtags
            : ["#vidsale", "#affiliate", "#review", "#shopee", "#xuhuong", "#kiemtienonline"],
      });
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Đã có lỗi xảy ra khi quét link sản phẩm.";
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
    try {
      const apiRes = await postApiJson<{ images?: string[]; error?: string }>(
        "/api/search-images",
        { query: product.name.trim() }
      );

      let urls: string[] = [];
      if (apiRes.ok && Array.isArray(apiRes.data.images) && apiRes.data.images.length > 0) {
        urls = apiRes.data.images;
      } else {
        // Static GitHub Pages OR empty backend result -> fetch crisp real product images directly from Internet
        urls = await searchProductImagesClient(product.name.trim(), 6, nextRound);
      }

      if (urls.length === 0) {
        setScanError("Không tìm thấy ảnh mới phù hợp từ Internet cho tên sản phẩm này. Bạn có thể tải ảnh thật từ máy.");
        return;
      }

      onChangeProduct({
        ...product,
        images: product.images.map((img, idx) => ({
          ...img,
          imageUrl: urls[idx] || img.imageUrl,
          selected: idx < urls.length ? true : img.selected,
        })),
      });
    } catch (err: unknown) {
      setScanError(err instanceof Error ? err.message : "Lỗi tìm ảnh sản phẩm.");
    } finally {
      setSearchingImages(false);
    }
  };

  const handleManualEntry = () => {
    setScanError(null);
    const manualProduct: ProductInfo = product
      ? { ...product }
      : {
          ...DEFAULT_SCANNED_PRODUCT,
          id: `manual-${Date.now()}`,
          link: linkInput.trim(),
          name: "",
          price: "",
          originalPrice: "",
          soldCount: "1,2k",
          rating: "4.9",
          reviewCount: "320",
          description: "",
          benefits: ["", "", ""],
          images: DEFAULT_SCANNED_PRODUCT.images.map((img, i) => ({
            ...img,
            selected: i < 4,
          })),
        };
    onChangeProduct(manualProduct);
  };

  const handleUploadProductImages = (e: React.ChangeEvent<HTMLInputElement>) => {
    const files = Array.from(e.target.files || []);
    if (!product || files.length === 0) return;

    const uploadedItems: ProductMediaItem[] = files.map((file, idx) => ({
      id: `user-img-${Date.now()}-${idx}`,
      label: file.name.replace(/\.[^.]+$/, "").slice(0, 26) || `Ảnh thật ${idx + 1}`,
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

  return (
    <div className="space-y-10">
      {/* Hero Input Area */}
      <section className="rounded-2xl border border-[#252530] bg-[#16161C] p-6 sm:p-8 lg:p-10">
        <div className="max-w-3xl">
          <p className="text-sm font-semibold text-[#EC4899]">
            Bước 1 · Bắt đầu với sản phẩm của bạn
          </p>
          <h1
            className="mt-2 text-3xl sm:text-4xl lg:text-[42px] font-extrabold tracking-tight text-white leading-[1.15]"
            style={{ textWrap: "balance" }}
          >
            Dán link sản phẩm, VidSale lo phần còn lại
          </h1>
          <p className="mt-3 text-base text-zinc-400">
            Ai cũng có thể làm Affiliate - Không cần lộ mặt, không cần biết edit. Quét 1 lần: AI tự tìm ảnh chuẩn nét, viết sẵn kịch bản 4 cảnh và chọn giọng đọc phù hợp để bạn duyệt ngay.
          </p>
        </div>

        {/* Link Input & Action Buttons */}
        <div className="mt-7 space-y-4">
          <div className="relative">
            <Link2 className="pointer-events-none absolute left-4 top-1/2 -translate-y-1/2 h-5 w-5 text-zinc-500" />
            <input
              type="url"
              value={linkInput}
              onChange={(e) => setLinkInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === "Enter") {
                  e.preventDefault();
                  handleScanProduct();
                }
              }}
              placeholder="Dán link Shopee / TikTok Shop vào đây... VD: https://shopee.vn/..."
              className="w-full rounded-xl border border-[#2F2F3E] bg-[#0F0F13] py-4 pl-12 pr-4 text-base text-white placeholder:text-zinc-500 focus:border-[#7C3AED] focus:outline-none focus:ring-2 focus:ring-[#7C3AED]/30"
            />
          </div>

          <div className="flex flex-wrap items-center gap-3">
            <button
              type="button"
              onClick={handleScanProduct}
              disabled={isScanning}
              className="inline-flex items-center justify-center gap-2 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] px-6 py-3.5 text-sm sm:text-base font-bold text-white transition-all duration-150 hover:brightness-110 active:scale-[0.99] disabled:opacity-70 cursor-pointer whitespace-nowrap"
            >
              {isScanning ? (
                <Loader2 className="h-5 w-5 animate-spin" />
              ) : (
                <Sparkles className="h-5 w-5" />
              )}
              <span>{isScanning ? "AI đang quét & chuẩn bị video..." : "Quét Sản Phẩm Bằng AI"}</span>
            </button>

            <button
              type="button"
              onClick={handleManualEntry}
              disabled={isScanning}
              className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#323242] bg-[#1E1E26] px-5 py-3.5 text-sm sm:text-base font-semibold text-zinc-200 transition-colors hover:border-[#7C3AED] hover:text-white cursor-pointer whitespace-nowrap"
            >
              <Edit3 className="h-4 w-4" />
              <span>Nhập Tay Thông Tin</span>
            </button>
          </div>
        </div>

        {/* Scan Error Notice */}
        {scanError && !isScanning && (
          <div className="mt-5 rounded-xl border border-red-500/40 bg-red-500/10 p-4 text-xs text-red-200 flex items-start gap-2.5">
            <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
            <div>
              <p className="font-semibold text-red-300">Lưu ý khi quét sản phẩm</p>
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
                  {SCAN_MESSAGES[scanStage]}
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
              {SCAN_MESSAGES.map((msg, idx) => (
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

        {/* Scanned / Editable Product Card */}
        {product && !isScanning && (
          <div className="mt-8 border-t border-[#252530] pt-8 space-y-8">
            {/* Smart AI Ready Summary Bar */}
            {smartReadySummary && (
              <div className="rounded-2xl border border-[#7C3AED]/45 bg-[#1B162C] p-4 sm:p-5 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="space-y-1">
                  <p className="text-xs font-bold text-[#FACC15] flex items-center gap-1.5">
                    <Sparkles className="h-3.5 w-3.5" />
                    <span>VidSale AI đã xử lý sẵn trọn bộ video cho sản phẩm này</span>
                  </p>
                  <p className="text-xs sm:text-sm text-zinc-200 leading-relaxed">
                    Ảnh chuẩn Internet: <strong className="text-white">{smartReadySummary.webPhotoCount} ảnh</strong>
                    {" · "}Kịch bản: <strong className="text-white">{smartReadySummary.sceneCount} cảnh</strong>
                    {" · "}Phong cách: <strong className="text-white">{smartReadySummary.style === "unbox" ? "Mở Hộp (Unbox)" : "Review Thật"}</strong>
                    {" · "}MC & Giọng đọc: <strong className="text-white">{smartReadySummary.avatarName} ({smartReadySummary.voice})</strong>
                  </p>
                </div>

                <button
                  type="button"
                  onClick={onJumpToStudio}
                  className="inline-flex items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-5 py-3 text-sm font-extrabold text-[#0F0F0F] hover:bg-[#FDE047] active:scale-[0.98] transition-all cursor-pointer whitespace-nowrap shrink-0"
                >
                  <Play className="h-4 w-4 fill-[#0F0F0F]" />
                  <span>Xem & Chỉnh Sửa Video Ngay</span>
                </button>
              </div>
            )}

            {/* Summary Strip */}
            <div className="flex flex-wrap items-baseline justify-between gap-4">
              <div>
                <h2 className="text-xl font-bold text-white">
                  {product.name || "Thông tin sản phẩm của bạn"}
                </h2>
                <div className="mt-1.5 flex flex-wrap items-center gap-x-3 gap-y-1 text-sm text-zinc-400">
                  <span className="font-mono font-bold text-[#FACC15] tabular-nums">
                    {product.price || "Chưa nhập giá"}
                  </span>
                  {product.originalPrice && (
                    <span className="line-through text-zinc-500 font-mono tabular-nums">
                      {product.originalPrice}
                    </span>
                  )}
                  <span aria-hidden="true">·</span>
                  <span className="tabular-nums">Đã bán {product.soldCount}</span>
                  <span aria-hidden="true">·</span>
                  <span className="inline-flex items-center gap-1 tabular-nums text-zinc-200">
                    <Star className="h-3.5 w-3.5 fill-[#FACC15] text-[#FACC15]" />
                    {product.rating} sao ({product.reviewCount} đánh giá)
                  </span>
                  {product.category && (
                    <>
                      <span aria-hidden="true">·</span>
                      <span className="text-zinc-300">{product.category}</span>
                    </>
                  )}
                </div>
              </div>
              <p className="text-xs text-zinc-400">
                Kiểm tra nhanh và sửa trực tiếp nếu muốn thay đổi thông tin.
              </p>
            </div>

            {/* 6 Selectable Product Photos + Search Internet & Upload Real Photos */}
            <div>
              <div className="flex flex-wrap items-center justify-between gap-3 mb-3">
                <div>
                  <h3 className="text-sm font-semibold text-white">
                    Ảnh sản phẩm đưa vào video (tự động tìm ảnh chuẩn nét trên Internet)
                  </h3>
                  <p className="mt-0.5 text-xs text-zinc-400">
                    AI tự động rà soát và xóa logo shop bán hàng / nguồn web, giữ nguyên logo thương hiệu trên sản phẩm.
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
                    <span>{searchingImages ? "Đang tìm ảnh..." : "Tìm lại ảnh Internet"}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => imageUploadRef.current?.click()}
                    className="inline-flex items-center gap-1.5 rounded-lg border border-[#323244] bg-[#1E1E28] px-3 py-1.5 text-xs font-semibold text-zinc-200 hover:border-[#EC4899] hover:text-white cursor-pointer"
                  >
                    <ImagePlus className="h-3.5 w-3.5 text-[#EC4899]" />
                    <span>Tải ảnh từ máy</span>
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
                    Đã chọn {selectedImageCount}/{product.images.length}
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

            {/* Editable Fields Grid */}
            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
              <div className="space-y-4">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Tên sản phẩm
                  </label>
                  <input
                    type="text"
                    value={product.name}
                    onChange={(e) => onChangeProduct({ ...product, name: e.target.value })}
                    placeholder="VD: Quần Ống Rộng Nữ Ống Suông Cạp Cao"
                    className="w-full rounded-xl border border-[#2C2C3A] bg-[#0F0F13] px-3.5 py-2.5 text-sm text-white focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                      Giá bán ưu đãi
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
                      Giá gốc
                    </label>
                    <input
                      type="text"
                      value={product.originalPrice}
                      onChange={(e) => onChangeProduct({ ...product, originalPrice: e.target.value })}
                      placeholder="89.000đ"
                      className="w-full rounded-xl border border-[#2C2C3A] bg-[#0F0F13] px-3.5 py-2.5 text-sm font-mono tabular-nums text-white focus:border-[#7C3AED] focus:outline-none"
                    />
                  </div>
                </div>

                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    Mô tả ngắn
                  </label>
                  <textarea
                    rows={3}
                    value={product.description}
                    onChange={(e) => onChangeProduct({ ...product, description: e.target.value })}
                    placeholder="Mô tả chất liệu, công dụng nổi bật của sản phẩm..."
                    className="w-full rounded-xl border border-[#2C2C3A] bg-[#0F0F13] px-3.5 py-2.5 text-sm text-white focus:border-[#7C3AED] focus:outline-none resize-none"
                  />
                </div>
              </div>

              <div className="space-y-4">
                <label className="block text-xs font-semibold text-zinc-300">
                  3 lợi ích chính đưa vào kịch bản (AI tự điền, bạn có thể sửa)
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
                      placeholder={`Lợi ích chính thứ ${idx + 1}...`}
                      className="w-full rounded-xl border border-[#2C2C3A] bg-[#0F0F13] px-3.5 py-2.5 text-sm text-white focus:border-[#7C3AED] focus:outline-none"
                    />
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}

        {/* Bottom Continue Bar */}
        <div className="mt-8 flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-t border-[#23232E] pt-6">
          <p className="text-xs text-zinc-400">
            {canContinue
              ? "Bạn có thể tùy chỉnh thêm Phong Cách / Giọng Đọc ở Bước 2–3, hoặc vào thẳng Studio Bước 4 để xem & xuất video ngay."
              : "Hãy quét link sản phẩm hoặc nhập tay tên sản phẩm và chọn ít nhất 1 ảnh để tiếp tục."}
          </p>
          <div className="flex flex-wrap items-center gap-3">
            {canContinue && smartReadySummary && (
              <button
                type="button"
                onClick={onNext}
                className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#323244] bg-[#1E1E28] px-5 py-3.5 text-sm font-semibold text-zinc-200 hover:border-[#7C3AED] hover:text-white cursor-pointer whitespace-nowrap"
              >
                <span>Tùy Chỉnh Bước 2–3</span>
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
              <span>{smartReadySummary ? "Vào Studio Xem Video Ngay" : "Tiếp Tục"}</span>
              <ArrowRight className="h-4 w-4" />
            </button>
          </div>
        </div>
      </section>

      {/* 5 Ready-to-use Ad Video Templates */}
      <section className="space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-2">
          <div>
            <h2 className="text-xl sm:text-2xl font-bold text-white">
              Mẫu Video Quảng Cáo Có Sẵn
            </h2>
            <p className="mt-1 text-sm text-zinc-400">
              Chọn 1 trong 5 mẫu kịch bản mở đầu thu hút nhất — tự điền thẳng vào trình chỉnh sửa để bạn đổi tên sản phẩm là đăng ngay.
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {AD_TEMPLATE_HOOKS.map((tpl, index) => (
            <button
              key={tpl.id}
              type="button"
              onClick={() => onApplyTemplate(tpl)}
              className="group flex flex-col justify-between rounded-2xl border border-[#252530] bg-[#16161C] p-5 text-left transition-all duration-150 hover:border-[#EC4899]/70 hover:bg-[#1B1924] cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#EC4899]"
            >
              <div>
                <div className="flex items-center justify-between text-xs text-zinc-400">
                  <span className="font-semibold text-[#EC4899]">
                    0{index + 1}. {tpl.tag}
                  </span>
                  <span>{tpl.title}</span>
                </div>
                <p className="mt-3 text-base font-semibold leading-relaxed text-white">
                  “{tpl.hookText}”
                </p>
              </div>

              <div className="mt-5 flex items-center justify-between border-t border-[#252532] pt-3.5 text-xs font-semibold text-[#FACC15]">
                <span className="inline-flex items-center gap-1.5">
                  <Zap className="h-3.5 w-3.5 fill-[#FACC15]" />
                  Dùng mẫu kịch bản này
                </span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform duration-150 group-hover:translate-x-1" />
              </div>
            </button>
          ))}
        </div>
      </section>
    </div>
  );
}
