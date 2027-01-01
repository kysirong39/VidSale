import type {
  PrimaryVideoFormat,
  ProductMediaItem,
  ReadingSpeed,
  ScriptTone,
  SourcePlatform,
  VideoStyleType,
  VoiceOption,
} from "../types";
import {
  IMG_PANTS_DETAIL,
  IMG_PANTS_MAIN,
  IMG_PANTS_STREET,
  getSixSceneTimeRanges,
  normalizeVideoDuration,
  normalizeVideoFormat,
} from "../data/mockData";
import { normalizeVietnameseTtsText } from "./ttsPronunciation";

const API_BASE = (import.meta.env.VITE_API_BASE_URL || "").trim().replace(/\/+$/, "");

let detectedStaticHost = false;

export function isLikelyStaticHost(): boolean {
  if (detectedStaticHost) return true;
  if (API_BASE) return false;
  if (typeof window !== "undefined") {
    const host = window.location.hostname.toLowerCase();
    if (host.endsWith(".github.io") || host === "github.io") {
      return true;
    }
  }
  return false;
}

export function getApiUrl(path: string): string {
  const normalized = path.startsWith("/") ? path : `/${path}`;
  return API_BASE ? `${API_BASE}${normalized}` : normalized;
}

export type ApiCallResult<T> =
  | { ok: true; data: T; staticFallback: false }
  | { ok: false; staticFallback: true; error?: string }
  | { ok: false; staticFallback: false; error: string };

/**
 * Safely calls a backend JSON POST endpoint.
 * On static hosts like GitHub Pages (where /api/* returns 404/405 HTML),
 * marks staticFallback=true cleanly instead of crashing on HTML JSON.parse.
 */
export async function postApiJson<T>(
  path: string,
  body: unknown,
  timeoutMs = 35000
): Promise<ApiCallResult<T>> {
  if (isLikelyStaticHost()) {
    return { ok: false, staticFallback: true };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);

  try {
    const res = await fetch(getApiUrl(path), {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
      signal: controller.signal,
    });

    const contentType = (res.headers.get("content-type") || "").toLowerCase();
    const isJson = contentType.includes("application/json");

    // Only lock static-host mode on definitive static host responses (404/405 non-JSON),
    // never on transient 502/503/504 gateway restarts!
    if ((res.status === 404 || res.status === 405) && !isJson) {
      detectedStaticHost = true;
      return { ok: false, staticFallback: true };
    }

    if (!isJson) {
      return {
        ok: false,
        staticFallback: true,
        error: `Máy chủ tạm gián đoạn (${res.status}).`,
      };
    }

    const data = (await res.json()) as T & { error?: string };
    if (!res.ok) {
      return {
        ok: false,
        staticFallback: false,
        error: data?.error || `Máy chủ trả về lỗi (${res.status}).`,
      };
    }

    return { ok: true, data, staticFallback: false };
  } catch (err: unknown) {
    if (err instanceof DOMException && err.name === "AbortError") {
      return { ok: false, staticFallback: false, error: "Hết thời gian chờ phản hồi từ máy chủ." };
    }
    return { ok: false, staticFallback: true };
  } finally {
    window.clearTimeout(timer);
  }
}

/* -------------------------------------------------------------------------- */
/* Multi-Platform Source Detection (Shopee, TikTok, YouTube, Facebook, Web)   */
/* -------------------------------------------------------------------------- */

export function detectSourcePlatform(input: string): SourcePlatform {
  const trimmed = input.trim();
  if (!trimmed) return "manual";

  const hasUrlShape =
    /^https?:\/\//i.test(trimmed) ||
    /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$)/i.test(trimmed);

  if (!hasUrlShape) return "manual";

  try {
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const host = new URL(normalized).hostname.toLowerCase();

    if (host.includes("shopee.") || host.includes("shp.ee")) return "shopee";
    if (host.includes("tiktok.com") || host.includes("tiktokv.com")) return "tiktok";
    if (host.includes("youtube.com") || host.includes("youtu.be")) return "youtube";
    if (
      host.includes("facebook.com") ||
      host.includes("fb.watch") ||
      host.includes("fb.com") ||
      host.includes("m.facebook.com")
    ) {
      return "facebook";
    }
    return "web";
  } catch {
    return "manual";
  }
}

export function extractYouTubeVideoId(rawUrl: string): string | null {
  try {
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const u = new URL(normalized);
    const host = u.hostname.toLowerCase();
    if (host.includes("youtu.be")) {
      const id = u.pathname.split("/").filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{8,15}$/.test(id) ? id : null;
    }
    if (host.includes("youtube.com")) {
      const vParam = u.searchParams.get("v");
      if (vParam && /^[a-zA-Z0-9_-]{8,15}$/.test(vParam)) return vParam;
      const parts = u.pathname.split("/").filter(Boolean);
      const markerIdx = parts.findIndex((p) => ["shorts", "embed", "live", "v"].includes(p));
      if (markerIdx !== -1 && parts[markerIdx + 1]) {
        const candidate = parts[markerIdx + 1];
        return /^[a-zA-Z0-9_-]{8,15}$/.test(candidate) ? candidate : null;
      }
    }
  } catch {
    // ignore
  }
  return null;
}

const NEWS_HOST_PATTERNS = [
  "vnexpress",
  "tuoitre",
  "thanhnien",
  "dantri",
  "vietnamnet",
  "cafef",
  "cafebiz",
  "genk",
  "kenh14",
  "baomoi",
  "znews",
  "zingnews",
  "tinhte",
  "vtv.vn",
  "vov.vn",
  "nguoiduatin",
  "laodong",
  "bbc.",
  "reuters.",
  "cnn.",
  "techcrunch",
  "theverge",
  "bloomberg",
];

export function recommendFormatForSource(
  platform: SourcePlatform,
  url: string,
  title = ""
): PrimaryVideoFormat {
  const lowerUrl = url.toLowerCase();
  const lowerTitle = title.toLowerCase();

  if (platform === "shopee") return "affiliate";
  if (platform === "youtube") {
    if (/(review|đánh giá|mở hộp|unbox|trên tay)/i.test(lowerTitle)) return "review";
    if (/(tin tức|thời sự|bản tin|nóng|cập nhật)/i.test(lowerTitle)) return "news";
    return "summary";
  }
  if (platform === "tiktok") {
    if (/(shop|mua|deal|sale|giỏ hàng|affiliate)/i.test(`${lowerUrl} ${lowerTitle}`)) return "affiliate";
    if (/(tin|nóng|drama|bản tin)/i.test(lowerTitle)) return "news";
    return "review";
  }
  if (platform === "facebook") {
    if (/(tin|báo|thời sự|cập nhật)/i.test(lowerTitle)) return "news";
    if (/(review|đánh giá)/i.test(lowerTitle)) return "review";
    return "sales";
  }
  if (platform === "web") {
    if (NEWS_HOST_PATTERNS.some((p) => lowerUrl.includes(p))) return "news";
    if (/(lazada|tiki|sendo|hasaki|cellphones|thegioididong|fptshop|dienmayxanh)/i.test(lowerUrl)) {
      return "affiliate";
    }
    if (/(tin tức|bản tin|thời sự|công bố|ra mắt|chính thức)/i.test(lowerTitle)) return "news";
    return "summary";
  }

  // Manual text input
  if (/(tin nóng|bản tin|thời sự|sự kiện|cập nhật)/i.test(lowerTitle)) return "news";
  if (/(tóm tắt|bài học|sách|podcast|hướng dẫn|nguyên tắc)/i.test(lowerTitle)) return "summary";
  if (/(review|đánh giá|mở hộp|trên tay)/i.test(lowerTitle)) return "review";
  if (/(bán hàng|ưu đãi|combo|khuyến mãi|chốt đơn)/i.test(lowerTitle)) return "sales";
  return "affiliate";
}

function decodeTitleFromUrl(rawUrl: string): string | null {
  try {
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const parsed = new URL(normalized);
    const decodedPath = decodeURIComponent(parsed.pathname);

    // Shopee classic pattern: /Product-Name-Here-i.12345.67890
    const shopeeMatch = decodedPath.match(/^\/(.+?)-i\.\d+\.\d+\/?$/i);
    if (shopeeMatch && shopeeMatch[1]) {
      return shopeeMatch[1].replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
    }

    const segments = decodedPath.split("/").filter(Boolean);
    const ignored = new Set([
      "product",
      "products",
      "view",
      "item",
      "shop",
      "watch",
      "shorts",
      "video",
      "videos",
      "reel",
      "reels",
      "posts",
      "story",
      "p",
      "t",
    ]);

    // Prefer the longest human-readable slug segment (works great for Vietnamese news/blogs & e-commerce)
    const candidates = segments
      .filter((seg) => seg.length > 6 && !/^\d+$/.test(seg) && !ignored.has(seg.toLowerCase()) && !seg.startsWith("@"))
      .sort((a, b) => b.length - a.length);

    if (candidates[0]) {
      const cleaned = candidates[0]
        .replace(/\.(html?|php|aspx?|chn|ldo|vnn|tpo|gpo)$/i, "")
        .replace(/-i\.\d+\.\d+$/i, "")
        .replace(/-\d{5,}$/i, "")
        .replace(/-p\d+$/i, "")
        .replace(/[-_]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
      if (cleaned.length >= 4) return cleaned;
    }
  } catch {
    const trimmed = rawUrl.trim();
    if (trimmed.length >= 4 && !trimmed.includes("://")) {
      return trimmed;
    }
  }
  return null;
}

interface ContentProfile {
  category: string;
  artVariant: NonNullable<ProductMediaItem["artVariant"]>;
  price: string;
  originalPrice: string;
  soldCount: string;
  rating: string;
  reviewCount: string;
  recommendedStyle: PrimaryVideoFormat;
  recommendedTone: ScriptTone;
  recommendedVoice: VoiceOption;
  recommendedAvatarName: string;
  benefits: [string, string, string];
  imageLabels: string[];
  bundledUrls?: string[];
}

function classifyContentProfile(
  name: string,
  format: PrimaryVideoFormat
): ContentProfile {
  const lower = name.toLowerCase();

  if (format === "news") {
    return {
      category: "Tin Tức & Xu Hướng",
      artVariant: "news",
      price: "Bản tin nhanh",
      originalPrice: "",
      soldCount: "Đang thịnh hành",
      rating: "4.9",
      reviewCount: "Tin mới",
      recommendedStyle: "news",
      recommendedTone: "Bản Tin Chuyên Nghiệp",
      recommendedVoice: "Giọng Nữ Miền Bắc",
      recommendedAvatarName: "Minh Anh",
      benefits: [
        "Diễn biến chính thức vừa được công bố đang nhận được lượng quan tâm lớn",
        "Tác động trực tiếp đến thói quen, chi phí hoặc quyết định của người dùng",
        "Xu hướng dự báo tiếp tục lan rộng mạnh trong thời gian tới",
      ],
      imageLabels: [
        "Ảnh tiêu điểm bản tin",
        "Bối cảnh sự kiện chính",
        "Dữ kiện & con số nổi bật",
        "Góc nhìn tác động thực tế",
        "Phản ứng từ cộng đồng",
        "Tổng kết điểm tin",
      ],
    };
  }

  if (format === "summary") {
    return {
      category: "Kiến Thức & Tóm Tắt",
      artVariant: "summary",
      price: "Tóm tắt cốt lõi",
      originalPrice: "",
      soldCount: "3 ý trọng tâm",
      rating: "4.9",
      reviewCount: "Dễ nhớ",
      recommendedStyle: "summary",
      recommendedTone: "Kể Chuyện Cuốn Hút",
      recommendedVoice: "Giọng Nam Miền Nam",
      recommendedAvatarName: "Đức Huy",
      benefits: [
        "Nắm trọn luận điểm cốt lõi chỉ trong vài chục giây thay vì xem dài",
        "Tách rõ 3 bài học thực tiễn có thể áp dụng ngay vào công việc & đời sống",
        "Loại bỏ chi tiết rườm rà, giữ lại đúng các điểm tạo ra kết quả thật",
      ],
      imageLabels: [
        "Ảnh chủ đề chính",
        "Minh họa ý cốt lõi 1",
        "Minh họa ý cốt lõi 2",
        "Bài học đắt giá nhất",
        "Ví dụ áp dụng thực tế",
        "Màn hình tổng kết",
      ],
    };
  }

  if (/(quần|áo|váy|đầm|jeans|hoodie|khoác|giày|dép|thời trang)/i.test(lower)) {
    const isPants = /quần|ống rộng|ống suông/i.test(lower);
    return {
      category: "Thời Trang",
      artVariant: "fashion",
      price: isPants ? "30.000đ" : "129.000đ",
      originalPrice: isPants ? "89.000đ" : "249.000đ",
      soldCount: "48,6k",
      rating: "4.8",
      reviewCount: "9,4k",
      recommendedStyle: format,
      recommendedTone: format === "sales" ? "Chốt Sale Mạnh Mẽ" : "Chân Thật - Gần Gũi",
      recommendedVoice: "Giọng Nữ Miền Bắc",
      recommendedAvatarName: "Linh Anh",
      benefits: [
        "Form dáng chuẩn gọn tôn dáng, dễ phối đồ đi học hay đi làm đều đẹp",
        "Chất liệu mềm thoáng mát, đường may chắc chắn không xù sau khi giặt",
        "Giá đang ưu đãi cực mềm, tỷ lệ khách mua lại rất cao",
      ],
      imageLabels: [
        "Dáng mặc tổng thể",
        "Cận cảnh chất liệu & đường may",
        "Phối đồ thực tế ngoài trời",
        "Chi tiết thiết kế nổi bật",
        "Bảng màu dễ chọn",
        "Đóng gói cẩn thận",
      ],
      bundledUrls: isPants ? [IMG_PANTS_MAIN, IMG_PANTS_DETAIL, IMG_PANTS_STREET] : undefined,
    };
  }

  if (/(son|kem|serum|sữa rửa mặt|chống nắng|mỹ phẩm|nước hoa|phấn|mask|mặt nạ|da)/i.test(lower)) {
    return {
      category: "Làm Đẹp",
      artVariant: "beauty",
      price: "119.000đ",
      originalPrice: "215.000đ",
      soldCount: "36,2k",
      rating: "4.9",
      reviewCount: "8,1k",
      recommendedStyle: format,
      recommendedTone: format === "sales" ? "Chốt Sale Mạnh Mẽ" : "Chân Thật - Gần Gũi",
      recommendedVoice: "Giọng Nữ Miền Nam",
      recommendedAvatarName: "Thảo Nguyên",
      benefits: [
        "Kết cấu mỏng mịn tự nhiên, dễ dùng hằng ngày không gây khó chịu",
        "Hiệu quả rõ rệt ngay từ những lần đầu trải nghiệm",
        "Thiết kế nhỏ gọn sang xịn, giá ưu đãi dễ chốt đơn",
      ],
      imageLabels: [
        "Tổng thể bao bì sản phẩm",
        "Cận cảnh kết cấu thực tế",
        "Trải nghiệm sử dụng trực tiếp",
        "Thành phần & điểm nổi bật",
        "Kích thước gọn mang theo",
        "Hộp đóng gói chính hãng",
      ],
    };
  }

  if (/(tai nghe|sạc|cáp|loa|đồng hồ|điện thoại|chuột|bàn phím|bluetooth|camera|led|pin|armband|chạy bộ|túi đeo|laptop|iphone|samsung)/i.test(lower)) {
    const isSport = /(chạy bộ|armband|túi đeo|thể thao|goodfit|gym)/i.test(lower);
    return {
      category: isSport ? "Phụ Kiện Thể Thao" : "Điện Tử & Công Nghệ",
      artVariant: isSport ? "sports" : "tech",
      price: isSport ? "139.000đ" : "189.000đ",
      originalPrice: isSport ? "245.000đ" : "350.000đ",
      soldCount: "24,5k",
      rating: "4.9",
      reviewCount: "5,3k",
      recommendedStyle: format,
      recommendedTone: format === "sales" ? "Chốt Sale Mạnh Mẽ" : "Sang Trọng - Chuyên Nghiệp",
      recommendedVoice: "Giọng Nam Miền Bắc",
      recommendedAvatarName: "Quốc Bảo",
      benefits: isSport
        ? [
            "Ôm sát chắc chắn không rung lắc khi chạy bộ, đạp xe hay tập gym",
            "Chất liệu kháng nước mồ hôi thoáng khí, cảm ứng màn hình mượt nhạy",
            "Thiết kế gọn nhẹ có ngăn đựng chìa khóa/thẻ cực tiện lợi mỗi ngày",
          ]
        : [
            "Thiết kế hiện đại hoàn thiện chắc chắn, kết nối và sử dụng siêu nhanh",
            "Hiệu năng ổn định bền bỉ, đáp ứng trọn vẹn nhu cầu làm việc & giải trí",
            "Mức giá ưu đãi kèm bảo hành rõ ràng, cực đáng tiền trong phân khúc",
          ],
      imageLabels: [
        "Góc chụp chính diện sắc nét",
        "Cận cảnh chất liệu & hoàn thiện",
        "Trải nghiệm sử dụng thực tế",
        "Tính năng nổi bật nhất",
        "Kích thước & phụ kiện đi kèm",
        "Mở hộp thực tế",
      ],
    };
  }

  if (/(nồi|chảo|lau nhà|máy xay|bếp|gia dụng|bình giữ nhiệt|kệ|đèn|quạt|hút bụi)/i.test(lower)) {
    return {
      category: "Gia Dụng",
      artVariant: "home",
      price: "249.000đ",
      originalPrice: "450.000đ",
      soldCount: "31,8k",
      rating: "4.9",
      reviewCount: "6,7k",
      recommendedStyle: format,
      recommendedTone: format === "sales" ? "Chốt Sale Mạnh Mẽ" : "Chân Thật - Gần Gũi",
      recommendedVoice: "Giọng Nữ Miền Bắc",
      recommendedAvatarName: "Minh Anh",
      benefits: [
        "Tiết kiệm tối đa thời gian việc nhà, thao tác đơn giản ai cũng dùng được",
        "Chất liệu dày dặn an toàn, dễ vệ sinh lau chùi sau khi sử dụng",
        "Thiết kế gọn đẹp hiện đại, giúp căn nhà ngăn nắp tiện nghi hơn hẳn",
      ],
      imageLabels: [
        "Tổng thể sản phẩm trong nhà",
        "Cận cảnh chất liệu bền bỉ",
        "Thao tác sử dụng thực tế",
        "Công năng nổi bật nhất",
        "So sánh kích thước gọn gàng",
        "Đóng gói bảo vệ kỹ càng",
      ],
    };
  }

  if (/(bé|sữa|tã|bỉm|gối|mẹ|sơ sinh|bình sữa)/i.test(lower)) {
    return {
      category: "Mẹ & Bé",
      artVariant: "baby",
      price: "225.000đ",
      originalPrice: "390.000đ",
      soldCount: "18,9k",
      rating: "4.9",
      reviewCount: "4,1k",
      recommendedStyle: format,
      recommendedTone: "Chân Thật - Gần Gũi",
      recommendedVoice: "Giọng Nữ Miền Nam",
      recommendedAvatarName: "Thảo Nguyên",
      benefits: [
        "Chất liệu an toàn dịu nhẹ, được nhiều mẹ bỉm đánh giá cao khi dùng cho bé",
        "Thiết kế thông minh hỗ trợ chăm bé nhàn tay hơn hẳn mỗi ngày",
        "Dễ vệ sinh bảo quản, giá sale tiết kiệm cho gia đình",
      ],
      imageLabels: [
        "Ảnh tổng thể sản phẩm",
        "Cận cảnh chất liệu an toàn",
        "Thực tế sử dụng hằng ngày",
        "Điểm tiện lợi nổi bật",
        "Phân loại kích thước",
        "Hộp đóng gói chỉn chu",
      ],
    };
  }

  return {
    category: format === "sales" ? "Sản Phẩm & Dịch Vụ" : "Phụ Kiện & Tiện Ích",
    artVariant: "tech",
    price: "149.000đ",
    originalPrice: "269.000đ",
    soldCount: "19,4k",
    rating: "4.8",
    reviewCount: "3,9k",
    recommendedStyle: format,
    recommendedTone: format === "sales" ? "Chốt Sale Mạnh Mẽ" : "Chân Thật - Gần Gũi",
    recommendedVoice: "Giọng Nữ Miền Bắc",
    recommendedAvatarName: "Linh Anh",
    benefits: [
      "Thiết kế tinh gọn hiện đại, hoàn thiện chắc chắn dùng bền lâu",
      "Giải quyết nhanh nhu cầu sử dụng hằng ngày cực kỳ tiện lợi",
      "Đang có mức giá ưu đãi tốt cùng hàng nghìn đánh giá tích cực",
    ],
    imageLabels: [
      "Ảnh chính diện sản phẩm",
      "Cận cảnh chi tiết hoàn thiện",
      "Trải nghiệm sử dụng thực tế",
      "Điểm nổi bật đáng tiền",
      "Kích thước & phiên bản",
      "Đóng gói thực tế",
    ],
  };
}

export interface ClientScriptParams {
  productName: string;
  price: string;
  originalPrice?: string;
  soldCount?: string;
  rating?: string;
  description?: string;
  sourcePlatform?: SourcePlatform;
  sourceAuthor?: string;
  benefits: string[];
  style?: VideoStyleType;
  duration?: number;
  tone?: string;
  variationSeed?: number;
}

export interface ClientScriptResponse {
  scenes: Array<{
    label: string;
    timeRange: string;
    dialogue: string;
    visualNote: string;
  }>;
  caption: string;
  hashtags: string[];
}

export function buildClientGeneratedScript(params: ClientScriptParams): ClientScriptResponse {
  const duration = normalizeVideoDuration(params.duration);
  const ranges = getSixSceneTimeRanges(duration);

  const name = params.productName.trim() || "Chủ đề nổi bật hôm nay";
  const price = params.price.trim() || "149.000đ";
  const sold = params.soldCount || "15,2k";
  const rating = params.rating || "4.9";
  const desc = params.description?.trim() || "";
  const b1 = params.benefits[0]?.trim() || "Điểm nổi bật đầu tiên rất đáng chú ý";
  const b2 = params.benefits[1]?.trim() || "Yếu tố quan trọng tạo nên sự khác biệt rõ rệt";
  const b3 = params.benefits[2]?.trim() || "Giá trị thực tế dễ áp dụng và tối ưu chi phí";

  const format = normalizeVideoFormat(params.style);
  const tone = params.tone || "Chân Thật - Gần Gũi";
  const seed = params.variationSeed ?? Math.floor(Math.random() * 3);
  const extraDepth =
    duration >= 75
      ? " Nhờ vậy người xem có thêm dữ kiện rõ ràng để nhìn nhận toàn diện hơn và chủ động đưa ra lựa chọn phù hợp nhất cho mình."
      : "";

  /* ----------------------------- 1. NEWS FORMAT ----------------------------- */
  if (format === "news") {
    const newsHooks = [
      `Tin nóng vừa ghi nhận: ${name} đang trở thành tâm điểm chú ý trên mạng xã hội và giới chuyên môn trong bản tin ${duration} giây ngay sau đây!`,
      `Điểm tin chuyên sâu ${duration} giây: điều gì đang thực sự diễn ra đằng sau câu chuyện ${name}?`,
      `Thông tin mới nhất về ${name} đang khiến cộng đồng đặc biệt quan tâm với nhiều bước ngoặt đáng chú ý ngay lúc này!`,
    ];
    const factsLine =
      (desc
        ? `${desc.slice(0, 190).replace(/[.,;]+$/, "")}. `
        : `Theo các nguồn ghi nhận mới nhất, ${name} đang có bước chuyển đáng kể với nhiều dữ kiện quan trọng cần nắm rõ. `) +
      `Sự việc nhanh chóng tạo ra làn sóng theo dõi mạnh mẽ từ giới quan sát cũng như người dùng trong nước.${extraDepth}`;
    const point1Line = `Đi sâu vào dữ kiện đầu tiên: ${b1}. Đây được xem là nguyên nhân trực tiếp lý giải vì sao diễn biến lần này lại thu hút sự chú ý lớn và tạo tác động nhanh đến vậy.`;
    const point2Line = `Chưa dừng lại ở đó, một chi tiết rất đáng chú ý khác là ${b2}. Các động thái liên tiếp cho thấy xu hướng này đang lan rộng thay vì chỉ là câu chuyện đơn lẻ.${extraDepth}`;
    const impactLine = `Về tác động thực tế thời gian tới, ${b3}. Giới chuyên gia nhận định đây là tín hiệu quan trọng mở ra nhiều cơ hội mới nhưng cũng đòi hỏi sự thích ứng nhanh chóng.`;
    const outroLine = `Bạn đánh giá thế nào về diễn biến này? Hãy để lại bình luận phía dưới và bấm theo dõi kênh để cập nhật bản tin chuyên sâu mỗi ngày!`;

    return {
      scenes: [
        {
          label: "TIÊU ĐIỂM NÓNG",
          timeRange: ranges[0],
          dialogue: newsHooks[seed % newsHooks.length],
          visualNote: "Ảnh tiêu điểm sắc nét cùng thanh bản tin thời sự",
        },
        {
          label: "DIỄN BIẾN 5W1H",
          timeRange: ranges[1],
          dialogue: factsLine,
          visualNote: "Khung ảnh bối cảnh sự việc, chuyển động mượt mà",
        },
        {
          label: "PHÂN TÍCH ĐIỂM CHÍNH 1",
          timeRange: ranges[2],
          dialogue: point1Line,
          visualNote: "Minh họa dữ kiện trọng tâm số 1 kèm phụ đề bản tin",
        },
        {
          label: "PHÂN TÍCH ĐIỂM CHÍNH 2",
          timeRange: ranges[3],
          dialogue: point2Line,
          visualNote: "Chuyển cảnh ảnh minh họa diễn biến thứ 2 trên thị trường",
        },
        {
          label: "TÁC ĐỘNG & XU HƯỚNG",
          timeRange: ranges[4],
          dialogue: impactLine,
          visualNote: "Bức tranh tác động thực tế và xu hướng sắp tới",
        },
        {
          label: "GÓC NHÌN & BÌNH LUẬN",
          timeRange: ranges[5],
          dialogue: outroLine,
          visualNote: "Màn hình kết bản tin kêu gọi bình luận thảo luận",
        },
      ],
      caption: `Điểm tin chuyên sâu ${duration}s: ${name}\n- ${b1}\n- ${b2}\n- ${b3}\nBạn nghĩ sao về diễn biến này? Bình luận ngay bên dưới nhé!`,
      hashtags: ["#vidsale", "#tintuc", "#diemtin", "#xuhuong", "#capnhat", "#tinnhanh"],
    };
  }

  /* --------------------------- 2. SUMMARY FORMAT ---------------------------- */
  if (format === "summary") {
    const sumHooks = [
      `Tiết kiệm ngay 20 phút đọc và xem: đây là bản tóm tắt đầy đủ về ${name} gói gọn trong đúng ${duration} giây!`,
      `Mình đã chắt lọc trọn bộ nội dung ${name} thành 3 bài học đắt giá nhất giúp bạn nắm trọn trong ${duration} giây!`,
      `Không cần mất hàng giờ tìm hiểu dàn trải — nắm ngay toàn bộ tinh túy của ${name} trong 1 phút cực dễ nhớ nhé!`,
    ];
    const contextLine =
      (desc
        ? `${desc.slice(0, 180).replace(/[.,;]+$/, "")}. `
        : `Chủ đề ${name} có rất nhiều góc nhìn đáng giá, nhưng phần lớn người xem lại dễ bỏ sót những nguyên tắc cốt lõi nhất. `) +
      `${
        params.sourceAuthor
          ? `Nội dung dưới đây được hệ thống hóa ngắn gọn từ chia sẻ của ${params.sourceAuthor}.`
          : "Hãy cùng điểm qua từng ý quan trọng theo trình tự dễ áp dụng nhất ngay sau đây."
      }${extraDepth}`;
    const point1Line = `Ý cốt lõi đầu tiên bạn cần ghi nhớ thật kỹ: ${b1}. Đây chính là nền tảng giúp bạn hiểu đúng bản chất vấn đề ngay từ bước đầu mà không bị lan man.`;
    const point2Line = `Chuyển sang bài học quan trọng thứ hai: ${b2}. Khi biết cách triển khai đều đặn từng bước nhỏ như vậy, kết quả thực tế sẽ rõ rệt hơn rất nhiều.${extraDepth}`;
    const point3Line = `Và điểm đắt giá nhất nằm ở ý thứ ba: ${b3}. Đây là mảnh ghép quyết định giúp bạn biến kiến thức thành lợi thế thực tế bền vững.`;
    const sumOutro = `Bấm lưu ngay video ${duration} giây này để xem lại khi cần, và bình luận chủ đề hoặc đường link tiếp theo bạn muốn mình tóm tắt nhé!`;

    return {
      scenes: [
        {
          label: "LUẬN ĐIỂM CHÍNH",
          timeRange: ranges[0],
          dialogue: sumHooks[seed % sumHooks.length],
          visualNote: "Mở đầu mạnh với ảnh chủ đề và chỉ mục 6 phần tóm tắt",
        },
        {
          label: "BỐI CẢNH & VẤN ĐỀ",
          timeRange: ranges[1],
          dialogue: contextLine,
          visualNote: "Ảnh bối cảnh trực quan giúp người xem vào mạch ngay",
        },
        {
          label: "Ý CỐT LÕI 1",
          timeRange: ranges[2],
          dialogue: point1Line,
          visualNote: "Ảnh minh họa rõ ràng cho ý cốt lõi số 1",
        },
        {
          label: "Ý CỐT LÕI 2",
          timeRange: ranges[3],
          dialogue: point2Line,
          visualNote: "Chuyển cảnh mượt minh họa ý cốt lõi số 2",
        },
        {
          label: "Ý CỐT LÕI 3 ĐẮT GIÁ",
          timeRange: ranges[4],
          dialogue: point3Line,
          visualNote: "Khung hình nhấn mạnh bài học số 3 quan trọng nhất",
        },
        {
          label: "ỨNG DỤNG & LƯU LẠI",
          timeRange: ranges[5],
          dialogue: sumOutro,
          visualNote: "Tổng kết gọn gàng kèm lời nhắc lưu & theo dõi",
        },
      ],
      caption: `Tóm tắt chuyên sâu ${duration}s: ${name}\n1. ${b1}\n2. ${b2}\n3. ${b3}\nLưu ngay video để xem lại khi cần nhé!`,
      hashtags: ["#vidsale", "#tomtat", "#kienthuc", "#hocnhanh", "#baihoc", "#xuhuong"],
    };
  }

  /* ---------------------------- 3. SALES FORMAT ----------------------------- */
  if (format === "sales") {
    const salesHooks = [
      `Đừng tốn thêm tiền mua đồ kém chất lượng nữa — dành đúng ${duration} giây xem ${name} giải quyết gọn vấn đề của bạn ra sao!`,
      `Tại sao hơn ${sold} khách hàng đã chuyển sang dùng ${name} ngay từ lần đầu trải nghiệm? Xem hết 1 phút này bạn sẽ rõ ngay!`,
      `Tìm giải pháp vừa hiệu quả lâu dài vừa tiết kiệm chi phí? Đây là lý do ${name} đang cháy hàng với giá chỉ ${price}!`,
    ];
    const painLine = `Nhiều khách hàng từng chia sẻ rằng họ đã thử đủ loại giải pháp giá rẻ đại trà nhưng chỉ dùng ít hôm đã xuống cấp, vừa mất thêm tiền thay mới vừa gây bất tiện trong sinh hoạt hằng ngày.${extraDepth}`;
    const diffLine = `Khác hoàn toàn với những lựa chọn trôi nổi đó, ${name} được tối ưu từ những chi tiết nhỏ nhất để mang lại hiệu quả rõ rệt ngay từ lần dùng đầu tiên: ${b1}.`;
    const featureLine = `Chưa dừng lại ở đó, sản phẩm còn ghi điểm lớn nhờ ${b2}; đồng thời ${b3}. Chỉ cần đầu tư một lần nhưng dùng bền bỉ suốt thời gian dài.${extraDepth}`;
    const proofLine = `Minh chứng rõ ràng nhất chính là hơn ${sold} lượt đặt mua cùng mức đánh giá ${rating} sao từ khách hàng thực tế, đi kèm cam kết kiểm tra hàng minh bạch nên bạn hoàn toàn yên tâm.`;
    const closeLine = `Ưu đãi đặc biệt hôm nay chỉ còn ${price}, số lượng suất giảm giá có hạn. Nhắn tin ngay hoặc bấm đặt hàng bên dưới để giữ mức giá tốt nhất nhé!`;

    return {
      scenes: [
        {
          label: "NỖI ĐAU KHÁCH HÀNG",
          timeRange: ranges[0],
          dialogue: salesHooks[seed % salesHooks.length],
          visualNote: "Mở đầu đánh trúng nhu cầu, ảnh sản phẩm sắc nét nổi bật",
        },
        {
          label: "HỆ QUẢ & NHU CẦU",
          timeRange: ranges[1],
          dialogue: painLine,
          visualNote: "Khung ảnh cận cảnh nhấn mạnh lý do cần giải pháp tốt hơn",
        },
        {
          label: "GIẢI PHÁP KHÁC BIỆT",
          timeRange: ranges[2],
          dialogue: diffLine,
          visualNote: "Cận cảnh công năng và điểm khác biệt của sản phẩm",
        },
        {
          label: "CHI TIẾT CÔNG NĂNG",
          timeRange: ranges[3],
          dialogue: featureLine,
          visualNote: "Trình diễn cận cảnh 2 ưu điểm thiết thực khi dùng hằng ngày",
        },
        {
          label: "BẰNG CHỨNG & CAM KẾT",
          timeRange: ranges[4],
          dialogue: proofLine,
          visualNote: "Hiển thị số lượt bán & điểm đánh giá uy tín",
        },
        {
          label: "ƯU ĐÃI & CHỐT ĐƠN",
          timeRange: ranges[5],
          dialogue: closeLine,
          visualNote: "Thẻ giá ưu đãi nổi bật thúc đẩy chốt đơn ngay",
        },
      ],
      caption: `${name} — Ưu đãi đặc biệt chỉ ${price}!\n- ${b1}\n- ${b2}\n- ${b3}\nHơn ${sold} khách tin dùng (${rating} sao). Nhắn tin hoặc bấm đặt hàng ngay hôm nay!`,
      hashtags: ["#vidsale", "#banhang", "#marketing", "#uudai", "#dealhot", "#xuhuong"],
    };
  }

  /* ---------------------------- 4. REVIEW FORMAT ---------------------------- */
  if (format === "review") {
    const reviewHooks = tone.includes("Hài")
      ? [
          `Ủa sao bây giờ mình mới chịu đặt thử ${name} giá ${price} về review chi tiết trong ${duration} giây cho mọi người vậy trời!`,
          `Đặt ${name} về test thật suốt cả tuần cho mọi người khỏi bị hố — và kết quả sau 1 phút đánh giá bất ngờ thật sự!`,
          `Review không che em ${name} giá ${price} trong ${duration} giây: đáng tiền thật hay chỉ làm màu?`,
        ]
      : [
          `Review thật lòng ${name} trong ${duration} giây sau khi cầm thực tế trên tay: liệu có đáng mua với giá ${price}?`,
          `Mở hộp và kiểm chứng chi tiết ${name} đang đạt ${rating} sao từ hơn ${sold} lượt mua trên sàn!`,
          `Ai đang phân vân ${name} thì dành đúng ${duration} giây xem hết bài đánh giá thực tế này trước khi chốt nhé!`,
        ];

    const buildLine = `Ấn tượng đầu tiên ngay khi mở hộp và kiểm tra kỹ là độ hoàn thiện rất chỉn chu so với tầm giá: ${b1}. Tổng thể cầm chắc tay và sắc nét hơn hẳn kỳ vọng ban đầu.${extraDepth}`;
    const testLine = `Khi đưa vào sử dụng thực tế mỗi ngày, điểm khiến mình hài lòng nhất chính là sự ổn định và tiện lợi: ${b2}. Mọi thao tác đều gọn gàng, mượt mà và đúng công năng công bố.`;
    const prosLine = `Một điểm sáng vượt trội nữa giúp ${name} ăn điểm trong phân khúc là ${b3}. Dùng liên tục cả tuần vẫn giữ phong độ rất ổn, không hề bị cảm giác nhanh xuống cấp.${extraDepth}`;
    const adviceLine = `Hiện sản phẩm đã đạt hơn ${sold} lượt mua với ${rating} sao đánh giá tích cực. Lưu ý nhỏ là bạn nhớ xem kỹ phân loại phù hợp nhu cầu để nhận về dùng ưng ý nhất nhé.`;
    const verdictLine = `Tổng thể mình chấm cực xứng đáng trải nghiệm ở mức giá ${price}. Mình để sẵn thông tin tham khảo chính hãng ngay bên dưới cho bạn nào đang tìm hiểu thêm nhé!`;

    return {
      scenes: [
        {
          label: "MỞ HỘP & ẤN TƯỢNG",
          timeRange: ranges[0],
          dialogue: reviewHooks[seed % reviewHooks.length],
          visualNote: "Cận cảnh mở hộp sản phẩm với chuyển động mượt",
        },
        {
          label: "THIẾT KẾ & HOÀN THIỆN",
          timeRange: ranges[1],
          dialogue: buildLine,
          visualNote: "Soi chi tiết chất liệu và độ hoàn thiện thực tế",
        },
        {
          label: "TEST THỰC TẾ",
          timeRange: ranges[2],
          dialogue: testLine,
          visualNote: "Trình diễn trải nghiệm sử dụng trực tiếp hằng ngày",
        },
        {
          label: "ĐIỂM SÁNG VƯỢT TRỘI",
          timeRange: ranges[3],
          dialogue: prosLine,
          visualNote: "Góc cận cảnh làm nổi bật ưu điểm đáng tiền nhất",
        },
        {
          label: "AI NÊN MUA & LƯU Ý",
          timeRange: ranges[4],
          dialogue: adviceLine,
          visualNote: "Hiển thị điểm đánh giá cao kèm lưu ý chân thật",
        },
        {
          label: "CHẤM ĐIỂM & KẾT LUẬN",
          timeRange: ranges[5],
          dialogue: verdictLine,
          visualNote: "Tổng kết mức giá và lời khuyên chân thành",
        },
      ],
      caption: `Review thật lòng ${duration}s ${name} (giá ${price} · ${rating} sao)\n- ${b1}\n- ${b2}\n- ${b3}\nXem chi tiết sản phẩm ngay bên dưới nhé!`,
      hashtags: ["#vidsale", "#review", "#mohop", "#danhgiathat", "#xuhuong", "#shopping"],
    };
  }

  /* -------------------------- 5. AFFILIATE FORMAT --------------------------- */
  const affHooks = tone.includes("Hài")
    ? [
        `Ủa sao bây giờ mình mới biết tới em ${name} giá chỉ ${price} này vậy trời — xem hết ${duration} giây kẻo tiếc nha!`,
        `Cảnh báo đừng bấm vào giỏ hàng nếu bạn chưa xem xong ${duration} giây review thật em ${name} siêu cuốn này nhé!`,
        `Tưởng đặt mua cho vui ai ngờ em ${name} giá ${price} này dùng đỉnh hơn mong đợi luôn, để mình soi kỹ từng điểm nha!`,
      ]
    : tone.includes("Sang")
      ? [
          `Lựa chọn thông minh trong tầm giá ${price}: vì sao ${name} bán hơn ${sold} lượt? Xem trọn ${duration} giây đánh giá chi tiết!`,
          `Đánh giá chi tiết ${name} đạt ${rating} sao trong ${duration} giây: có xứng đáng chốt ngay hôm nay?`,
          `3 lý do thực tế khiến ${name} liên tục đứng top bán chạy với mức giá ưu đãi chỉ ${price}.`,
        ]
      : [
          `Đừng vội mua ${name} nếu bạn chưa xem hết ${duration} giây review thật từ trải nghiệm trên tay này nhé!`,
          `Săn được em ${name} giá chỉ ${price} mà bán hơn ${sold} lượt trên sàn rồi mọi người ơi — cùng mình kiểm chứng chi tiết nha!`,
          `Ai đang tìm ${name} vừa đẹp vừa tiết kiệm thì dừng lại đúng ${duration} giây xem kỹ 3 điểm ăn tiền này nhé!`,
        ];

  const problemLine = tone.includes("Hài")
    ? `Hồi trước mua mấy món giá rẻ online mình cũng hay bị hố, dùng hai hôm là chán nên lần này trước khi gắn giỏ hàng cho mọi người mình phải đặt về soi kỹ từng đường nét.${extraDepth}`
    : `Trước đây nhiều bạn rất ngại đặt hàng online vì sợ nhận về không đúng ảnh quảng cáo, chất liệu kém dùng vài hôm đã hỏng nên mình đã kiểm tra thật kỹ từng chi tiết trước khi chia sẻ.${extraDepth}`;

  const benefit1Line = `Bất ngờ đầu tiên ngay khi cầm ${name} trên tay chính là ${b1}. Khi đưa vào sử dụng thực tế mỗi ngày cảm nhận rõ sự chỉn chu và tiện lợi vượt xa tầm giá.`;
  const benefit2Line = `Điểm thứ hai khiến mình đánh giá rất cao nằm ở độ hoàn thiện và trải nghiệm lâu dài: ${b2}. Dùng thường xuyên vẫn giữ được vẻ đẹp gọn gàng và cực kỳ bền bỉ.${extraDepth}`;
  const benefit3Line = `Và yếu tố chốt hạ thuyết phục nhất chính là ${b3}. Không lạ gì khi sản phẩm đã đạt hơn ${sold} lượt bán cùng mức đánh giá ${rating} sao cực kỳ uy tín từ khách mua thật!`;
  const ctaLine = `Hiện gian hàng đang chạy giá sale chỉ còn ${price}, số lượng mã giảm giá có hạn trong hôm nay. Bạn bấm ngay giỏ hàng màu vàng góc trái màn hình để chốt kẻo hết ưu đãi nhé!`;

  return {
    scenes: [
      {
        label: "HOOK GIỮ CHÂN",
        timeRange: ranges[0],
        dialogue: affHooks[seed % affHooks.length],
        visualNote: "Cận cảnh sản phẩm chuyển động zoom nhẹ giữ chân người xem",
      },
      {
        label: "NỖI LO MUA ONLINE",
        timeRange: ranges[1],
        dialogue: problemLine,
        visualNote: "Cận cảnh chi tiết chất liệu và độ hoàn thiện thực tế",
      },
      {
        label: "LỢI ÍCH 1 · TRẢI NGHIỆM THẬT",
        timeRange: ranges[2],
        dialogue: benefit1Line,
        visualNote: "Trình diễn điểm mạnh đầu tiên rõ nét khi sử dụng",
      },
      {
        label: "LỢI ÍCH 2 · CHI TIẾT ĐÁNG TIỀN",
        timeRange: ranges[3],
        dialogue: benefit2Line,
        visualNote: "Góc ảnh cận cảnh khoe chất liệu và độ bền thực tế",
      },
      {
        label: "LỢI ÍCH 3 + SOCIAL PROOF",
        timeRange: ranges[4],
        dialogue: benefit3Line,
        visualNote: "Hiển thị lợi ích thứ 3 kèm số liệu đã bán & điểm đánh giá sao",
      },
      {
        label: "CTA GIỎ HÀNG VÀNG",
        timeRange: ranges[5],
        dialogue: ctaLine,
        visualNote: "Hiển thị giá sale nổi bật kèm kêu gọi bấm giỏ hàng góc trái",
      },
    ],
    caption: `${name} đang ưu đãi chỉ ${price} (${sold} lượt bán · ${rating} sao)!\n- ${b1}\n- ${b2}\n- ${b3}\nBấm ngay giỏ hàng màu vàng góc trái màn hình để chốt kẻo hết ưu đãi nhé!`,
    hashtags: ["#vidsale", "#affiliate", "#review", "#shopee", "#tiktokshop", "#xuhuong"],
  };
}

export interface ClientScanResult {
  link: string;
  sourcePlatform: SourcePlatform;
  sourceAuthor?: string;
  name: string;
  price: string;
  originalPrice: string;
  soldCount: string;
  rating: string;
  reviewCount: string;
  category: string;
  artVariant: NonNullable<ProductMediaItem["artVariant"]>;
  description: string;
  benefits: [string, string, string];
  imageLabels: string[];
  verifiedImageUrls: string[];
  recommendedStyle: PrimaryVideoFormat;
  recommendedTone: ScriptTone;
  recommendedVoice: VoiceOption;
  recommendedAvatarName: string;
  scenes: ClientScriptResponse["scenes"];
  caption: string;
  hashtags: string[];
}

function isDirectImageUrl(rawUrl: string): boolean {
  try {
    const u = new URL(/^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`);
    return /\.(jpe?g|png|webp|avif)(\?.*)?$/i.test(u.pathname);
  } catch {
    return false;
  }
}

function isGenericWallTitle(title?: string | null): boolean {
  if (!title) return true;
  const lower = title.toLowerCase().trim();
  return (
    lower.length < 4 ||
    lower.includes("login required") ||
    lower.includes("đăng nhập") ||
    lower.includes("log in") ||
    lower.includes("just a moment") ||
    lower.includes("access denied") ||
    lower.includes("shopee việt nam | hot deals") ||
    lower.includes("shopee việt nam | mua và bán") ||
    lower === "shopee" ||
    lower === "tiktok" ||
    lower === "tiktok shop" ||
    lower === "facebook" ||
    lower === "youtube"
  );
}

/**
 * Extracts YouTube title, channel author, and real HD video frames directly in browser (zero API key!)
 */
async function extractYouTubeInfoClient(rawUrl: string): Promise<{
  title?: string;
  author?: string;
  imageUrls: string[];
}> {
  const videoId = extractYouTubeVideoId(rawUrl);
  const imageUrls = videoId
    ? [
        `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
        `https://i.ytimg.com/vi/${videoId}/sddefault.jpg`,
        `https://i.ytimg.com/vi/${videoId}/1.jpg`,
        `https://i.ytimg.com/vi/${videoId}/2.jpg`,
        `https://i.ytimg.com/vi/${videoId}/3.jpg`,
      ]
    : [];

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 3800);
  try {
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const resp = await fetch(
      `https://www.youtube.com/oembed?url=${encodeURIComponent(normalized)}&format=json`,
      { signal: controller.signal }
    );
    if (!resp.ok) return { imageUrls };
    const json = (await resp.json()) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
    };
    const mergedImgs = Array.from(
      new Set([...(json.thumbnail_url ? [json.thumbnail_url] : []), ...imageUrls])
    );
    return {
      title: !isGenericWallTitle(json.title) ? json.title?.trim() : undefined,
      author: json.author_name?.trim(),
      imageUrls: mergedImgs,
    };
  } catch {
    return { imageUrls };
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Extracts TikTok video caption, creator name, and cover photo via public TikTok oEmbed API.
 */
async function extractTikTokInfoClient(rawUrl: string): Promise<{
  title?: string;
  author?: string;
  imageUrls: string[];
}> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 3800);
  try {
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const resp = await fetch(
      `https://www.tiktok.com/oembed?url=${encodeURIComponent(normalized)}`,
      { signal: controller.signal }
    );
    if (!resp.ok) return { imageUrls: [] };
    const json = (await resp.json()) as {
      title?: string;
      author_name?: string;
      thumbnail_url?: string;
    };
    const imageUrls =
      json.thumbnail_url && /^https:\/\//i.test(json.thumbnail_url) ? [json.thumbnail_url] : [];
    return {
      title: !isGenericWallTitle(json.title) ? json.title?.trim() : undefined,
      author: json.author_name?.trim(),
      imageUrls,
    };
  } catch {
    return { imageUrls: [] };
  } finally {
    window.clearTimeout(timer);
  }
}

const VIETNAMESE_DIACRITIC_RE =
  /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i;

const COMMON_VI_SLUG_REPLACEMENTS: Array<[RegExp, string]> = [
  [/\blan dau tien\b/gi, "Lần đầu tiên"],
  [/\bdoanh nghiep\b/gi, "doanh nghiệp"],
  [/\bviet nam\b/gi, "Việt Nam"],
  [/\bdoanh thu\b/gi, "doanh thu"],
  [/\btrieu ty dong\b/gi, "triệu tỷ đồng"],
  [/\bnghin ty dong\b/gi, "nghìn tỷ đồng"],
  [/\bty dong\b/gi, "tỷ đồng"],
  [/\btrieu dong\b/gi, "triệu đồng"],
  [/\bmoi ngay\b/gi, "mỗi ngày"],
  [/\blai gan\b/gi, "lãi gần"],
  [/\bdat doanh thu\b/gi, "đạt doanh thu"],
  [/\bdat muc\b/gi, "đạt mức"],
  [/\bloi nhuan\b/gi, "lợi nhuận"],
  [/\btap doan\b/gi, "tập đoàn"],
  [/\bngan sach\b/gi, "ngân sách"],
  [/\bnha nuoc\b/gi, "nhà nước"],
  [/\bthi truong\b/gi, "thị trường"],
  [/\bchung khoan\b/gi, "chứng khoán"],
  [/\bkinh te\b/gi, "kinh tế"],
  [/\bcong nghe\b/gi, "công nghệ"],
  [/\bsan pham\b/gi, "sản phẩm"],
  [/\bkhach hang\b/gi, "khách hàng"],
  [/\bnguoi dung\b/gi, "người dùng"],
  [/\btang truong\b/gi, "tăng trưởng"],
  [/\bvuot moc\b/gi, "vượt mốc"],
  [/\bchinh thuc\b/gi, "chính thức"],
  [/\bmoi nhat\b/gi, "mới nhất"],
  [/\bhom nay\b/gi, "hôm nay"],
  [/\bxu huong\b/gi, "xu hướng"],
  [/\bthong tin\b/gi, "thông tin"],
  [/\bhuong dan\b/gi, "hướng dẫn"],
  [/\btom tat\b/gi, "tóm tắt"],
  [/\bdanh gia\b/gi, "đánh giá"],
  [/\bkhuyen mai\b/gi, "khuyến mãi"],
  [/\bgia re\b/gi, "giá rẻ"],
  [/\bchinh hang\b/gi, "chính hãng"],
  [/\bcao cap\b/gi, "cao cấp"],
];

function polishUnaccentedVietnameseSlug(rawText: string): string {
  if (!rawText || VIETNAMESE_DIACRITIC_RE.test(rawText)) return rawText;
  let out = rawText;
  for (const [pattern, replacement] of COMMON_VI_SLUG_REPLACEMENTS) {
    out = out.replace(pattern, replacement);
  }
  return out.charAt(0).toUpperCase() + out.slice(1);
}

async function queryMicrolinkOnce(
  targetUrl: string,
  timeoutMs: number
): Promise<{
  title?: string;
  description?: string;
  author?: string;
  imageUrls: string[];
}> {
  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), timeoutMs);
  try {
    const resp = await fetch(
      `https://api.microlink.io/?url=${encodeURIComponent(targetUrl)}`,
      { signal: controller.signal }
    );
    if (!resp.ok) return { imageUrls: [] };
    const json = (await resp.json()) as {
      status?: string;
      data?: {
        title?: string | null;
        description?: string | null;
        publisher?: string | null;
        author?: string | null;
        image?: { url?: string | null; type?: string | null } | null;
      };
    };
    if (json.status !== "success" || !json.data) return { imageUrls: [] };

    const imageUrls: string[] = [];
    const imgUrl = json.data.image?.url;
    const imgType = (json.data.image?.type || "").toLowerCase();
    if (
      imgUrl &&
      /^https:\/\//i.test(imgUrl) &&
      imgType !== "svg" &&
      !imgUrl.toLowerCase().includes(".svg") &&
      !imgUrl.toLowerCase().includes("favicon")
    ) {
      imageUrls.push(imgUrl);
    }

    const cleanTitle = !isGenericWallTitle(json.data.title)
      ? (json.data.title || "").trim()
      : undefined;
    const cleanDesc =
      json.data.description && !isGenericWallTitle(json.data.description)
        ? json.data.description.trim()
        : undefined;
    const author = (json.data.publisher || json.data.author || "").trim() || undefined;

    return {
      title: cleanTitle,
      description: cleanDesc,
      author,
      imageUrls,
    };
  } catch {
    return { imageUrls: [] };
  } finally {
    window.clearTimeout(timer);
  }
}

/**
 * Extracts real og:image / title / description / publisher from Facebook, Web articles, or E-commerce URLs
 * using CORS-friendly Microlink API with desktop-URL retry (works natively on static GitHub Pages).
 */
async function extractFromSuppliedUrlClient(rawUrl: string): Promise<{
  title?: string;
  description?: string;
  author?: string;
  imageUrls: string[];
}> {
  const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  if (isDirectImageUrl(normalized)) {
    return { imageUrls: [normalized] };
  }

  if (!/^https?:\/\/[^/\s]+\.[^/\s]+/i.test(normalized)) {
    return { imageUrls: [] };
  }

  // Try canonical desktop URL in parallel if user pasted a mobile subdomain (e.g. m.cafef.vn -> cafef.vn)
  const desktopVariant = normalized.replace(/^(https?:\/\/)m\./i, "$1");
  const primaryRes = await queryMicrolinkOnce(normalized, 9500);
  if (primaryRes.title || primaryRes.imageUrls.length > 0) {
    return primaryRes;
  }
  if (desktopVariant !== normalized) {
    return await queryMicrolinkOnce(desktopVariant, 8000);
  }
  return primaryRes;
}

const COMMERCIAL_SEARCH_ANGLES = [
  "",
  "ảnh thật",
  "chính hãng",
  "review",
  "cận cảnh",
  "thực tế",
  "chi tiết",
  "màu sắc",
  "sử dụng",
  "product",
];

const EDITORIAL_SEARCH_ANGLES = [
  "",
  "tin tức",
  "minh họa",
  "công nghệ",
  "xu hướng",
  "hiện đại",
  "editorial",
  "news",
  "infographic",
  "scene",
];

/**
 * Searches real crisp 800x800 visuals directly from the browser (works on GitHub Pages!)
 * using CORS-enabled Bing image CDN with byte-fingerprint deduplication.
 */
export async function searchProductImagesClient(
  productQuery: string,
  limit = 6,
  seedOffset = 0,
  priorityUrls: string[] = [],
  isEditorial = false
): Promise<string[]> {
  const cleanQuery = productQuery.trim();
  const results: string[] = [];
  const seenUrls = new Set<string>();
  const seenFingerprints = new Set<string>();

  for (const pUrl of priorityUrls) {
    if (pUrl && !seenUrls.has(pUrl)) {
      seenUrls.add(pUrl);
      results.push(pUrl);
      if (results.length >= limit) return results;
    }
  }

  if (!cleanQuery) return results;

  const anglePool = isEditorial ? EDITORIAL_SEARCH_ANGLES : COMMERCIAL_SEARCH_ANGLES;
  const totalAngles = anglePool.length;
  const candidateQueries: string[] = [];
  const seenQuery = new Set<string>();
  const pushQ = (q: string) => {
    const c = q.replace(/[?!.,;:()[\]"]+/g, " ").replace(/\s+/g, " ").trim();
    if (!c || seenQuery.has(c.toLowerCase())) return;
    seenQuery.add(c.toLowerCase());
    candidateQueries.push(c);
  };

  // Extract named Vietnamese banks / brands / companies first so multi-entity news headlines get spot-on photos!
  const isBankTopic =
    /(ngân hàng|bank|vietcombank|techcombank|hdbank|vpbank|vietinbank|bidv|agribank|sacombank|acb|tpbank|shb|vib|ocb|msb|\bmb\b)/i.test(
      cleanQuery
    );
  const entities = cleanQuery.match(
    /\b(?:Techcombank|Vietcombank|VietinBank|HDBank|VPBank|MBBank|MB\s*Bank|MB|Agribank|Sacombank|BIDV|ACB|TPBank|LPBank|SHB|VIB|OCB|MSB|SeABank|Eximbank|Petrovietnam|Vingroup|VinFast|Viettel|FPT|VNPT|Shopee|TikTok|YouTube|Samsung|Apple|iPhone|Tesla|OpenAI|Nvidia|Google)\b/gi
  );
  if (entities) {
    for (const rawEnt of entities) {
      const ent = rawEnt.trim();
      if (/^mb$/i.test(ent) && isBankTopic) {
        pushQ("MB Bank ngân hàng trụ sở");
      } else if (isBankTopic) {
        pushQ(`${ent} ngân hàng trụ sở`);
      } else {
        pushQ(`${ent} Việt Nam`);
      }
    }
  }
  if (isBankTopic) {
    pushQ("ngân hàng Việt Nam trụ sở tài chính");
    pushQ("giao dịch ngân hàng số Việt Nam");
  }

  const conciseCore = cleanQuery
    .replace(/^(vì sao|tại sao|lần đầu tiên|bất ngờ|chấn động|nóng|tin nhanh|điểm tin)\s+/i, "")
    .replace(/[?!.,;:()[\]"]+/g, " ")
    .replace(/\s+/g, " ")
    .trim()
    .split(" ")
    .slice(0, 6)
    .join(" ");

  for (let i = 0; i < 10 && candidateQueries.length < 10; i++) {
    const angle = anglePool[(i + seedOffset * 3) % totalAngles];
    pushQ(angle ? `${conciseCore || cleanQuery} ${angle}` : conciseCore || cleanQuery);
  }

  const verified = await Promise.all(
    candidateQueries.map(async (q, idx) => {
      const url = `https://tse${(idx % 4) + 1}.mm.bing.net/th?q=${encodeURIComponent(
        q
      )}&w=800&h=800&c=7&rs=1&p=0`;
      const controller = new AbortController();
      const timer = window.setTimeout(() => controller.abort(), 4200);
      try {
        const resp = await fetch(url, { signal: controller.signal });
        if (!resp.ok) return null;
        const ct = (resp.headers.get("content-type") || "").toLowerCase();
        if (!ct.startsWith("image/") || ct.includes("svg")) return null;
        const buf = await resp.arrayBuffer();
        if (buf.byteLength < 5000) return null;
        const bytes = new Uint8Array(buf);
        const fingerprint = `${bytes.length}-${bytes[120] || 0}-${bytes[512] || 0}-${
          bytes[Math.min(bytes.length - 1, 1400)] || 0
        }`;
        return { url, fingerprint };
      } catch {
        return null;
      } finally {
        window.clearTimeout(timer);
      }
    })
  );

  for (const item of verified) {
    if (!item) continue;
    if (seenFingerprints.has(item.fingerprint) || seenUrls.has(item.url)) continue;
    seenFingerprints.add(item.fingerprint);
    seenUrls.add(item.url);
    results.push(item.url);
    if (results.length >= limit) break;
  }

  if (results.length === 0) {
    for (let i = 0; i < Math.min(limit, candidateQueries.length); i++) {
      results.push(
        `https://tse${(i % 4) + 1}.mm.bing.net/th?q=${encodeURIComponent(
          candidateQueries[i]
        )}&w=800&h=800&c=7&rs=1&p=0`
      );
    }
  }

  return results.slice(0, limit);
}

export async function buildClientScannedProductAsync(
  rawUrl: string,
  preferredFormat?: PrimaryVideoFormat | "auto"
): Promise<ClientScanResult> {
  const sourcePlatform = detectSourcePlatform(rawUrl);
  const urlDecodedName = decodeTitleFromUrl(rawUrl);

  // Run platform-specific metadata extractor in parallel!
  const platformExtractPromise =
    sourcePlatform === "youtube"
      ? extractYouTubeInfoClient(rawUrl)
      : sourcePlatform === "tiktok"
        ? extractTikTokInfoClient(rawUrl)
        : Promise.resolve<{ title?: string; author?: string; imageUrls: string[] }>({
            imageUrls: [],
          });

  const microlinkPromise =
    sourcePlatform === "manual"
      ? Promise.resolve<{ title?: string; description?: string; author?: string; imageUrls: string[] }>({
          imageUrls: [],
        })
      : extractFromSuppliedUrlClient(rawUrl);

  const [platformMeta, linkMeta] = await Promise.all([platformExtractPromise, microlinkPromise]);

  const rawResolvedName =
    platformMeta.title ||
    linkMeta.title ||
    (urlDecodedName ? polishUnaccentedVietnameseSlug(urlDecodedName) : undefined) ||
    (sourcePlatform === "youtube"
      ? "Tóm Tắt Video YouTube Nổi Bật"
      : sourcePlatform === "tiktok"
        ? "Video Xu Hướng TikTok"
        : sourcePlatform === "facebook"
          ? "Nội Dung Nổi Bật Facebook"
          : sourcePlatform === "web"
            ? "Tin Tức & Bài Viết Nổi Bật"
            : "Sản Phẩm Hot Trend");

  const resolvedName = rawResolvedName
    .replace(
      /\s*[|\-–]\s*(Shopee|TikTok|Lazada|Tiki|YouTube|Facebook|VnExpress|Tuổi Trẻ|Thanh Niên|Dân Trí|CafeF|CafeBiz|Kenh14|Soha|VietnamNet|ZNews).*$/i,
      ""
    )
    .trim();

  const resolvedFormat: PrimaryVideoFormat =
    preferredFormat && preferredFormat !== "auto"
      ? preferredFormat
      : recommendFormatForSource(sourcePlatform, rawUrl, resolvedName);

  const isEditorial = resolvedFormat === "news" || resolvedFormat === "summary";
  const profile = classifyContentProfile(resolvedName, resolvedFormat);
  const sourceAuthor =
    platformMeta.author ||
    linkMeta.author ||
    (sourcePlatform === "shopee"
      ? "Shopee"
      : sourcePlatform === "tiktok"
        ? "TikTok"
        : sourcePlatform === "youtube"
          ? "YouTube"
          : sourcePlatform === "facebook"
            ? "Facebook"
            : undefined);

  const directImages = Array.from(
    new Set([...platformMeta.imageUrls, ...linkMeta.imageUrls, ...(profile.bundledUrls || [])])
  );

  const verifiedImageUrls = await searchProductImagesClient(
    resolvedName,
    6,
    0,
    directImages,
    isEditorial
  );

  const cleanDesc =
    linkMeta.description ||
    (isEditorial
      ? `${resolvedName} — tổng hợp các dữ kiện quan trọng và góc nhìn nổi bật nhất từ ${
          sourceAuthor || "nguồn gốc"
        }.`
      : `${resolvedName} thuộc nhóm ${profile.category.toLowerCase()} đang được quan tâm với ${profile.soldCount} lượt bán và ${profile.rating} sao đánh giá.`);

  // Weave real extracted article sentences into editorial takeaways when available
  const extractedBenefits: [string, string, string] =
    isEditorial && linkMeta.description && linkMeta.description.length > 24
      ? [
          linkMeta.description.split(/[.;]/)[0]?.trim() || profile.benefits[0],
          linkMeta.description.split(/[.;]/)[1]?.trim() ||
            `Diễn biến đáng chú ý được ghi nhận từ ${sourceAuthor || "bản tin gốc"}`,
          profile.benefits[2],
        ]
      : profile.benefits;

  const script = buildClientGeneratedScript({
    productName: resolvedName,
    price: profile.price,
    originalPrice: profile.originalPrice,
    soldCount: profile.soldCount,
    rating: profile.rating,
    description: cleanDesc,
    sourcePlatform,
    sourceAuthor,
    benefits: extractedBenefits,
    style: resolvedFormat,
    duration: 60,
    tone: profile.recommendedTone,
    variationSeed: 0,
  });

  return {
    link: rawUrl,
    sourcePlatform,
    sourceAuthor,
    name: resolvedName,
    price: profile.price,
    originalPrice: profile.originalPrice,
    soldCount: profile.soldCount,
    rating: profile.rating,
    reviewCount: profile.reviewCount,
    category: profile.category,
    artVariant: profile.artVariant,
    description: cleanDesc,
    benefits: extractedBenefits,
    imageLabels: profile.imageLabels,
    verifiedImageUrls,
    recommendedStyle: resolvedFormat,
    recommendedTone: profile.recommendedTone,
    recommendedVoice: profile.recommendedVoice,
    recommendedAvatarName: profile.recommendedAvatarName,
    scenes: script.scenes,
    caption: script.caption,
    hashtags: script.hashtags,
  };
}

function splitVietnameseTtsChunksClient(input: string, maxLen = 175): string[] {
  const cleaned = input.replace(/\s+/g, " ").trim();
  if (!cleaned) return [];

  const rawParts = cleaned
    .split(/(?<=[.!?;,\n])\s+/)
    .map((p) => p.trim())
    .filter(Boolean);

  const chunks: string[] = [];
  let current = "";

  for (const part of rawParts) {
    if (part.length > maxLen) {
      if (current) {
        chunks.push(current);
        current = "";
      }
      const words = part.split(" ");
      let buf = "";
      for (const w of words) {
        if ((buf + " " + w).trim().length > maxLen) {
          if (buf) chunks.push(buf);
          buf = w;
        } else {
          buf = (buf + " " + w).trim();
        }
      }
      if (buf) chunks.push(buf);
    } else if ((current + " " + part).trim().length > maxLen) {
      if (current) chunks.push(current);
      current = part;
    } else {
      current = (current + " " + part).trim();
    }
  }
  if (current) chunks.push(current);
  return chunks;
}

function base64ToUint8Array(base64: string): Uint8Array {
  const binary = window.atob(base64);
  const len = binary.length;
  const bytes = new Uint8Array(len);
  for (let i = 0; i < len; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

function uint8ArrayToBase64(bytes: Uint8Array): string {
  let binary = "";
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    const slice = bytes.subarray(i, i + chunkSize);
    binary += String.fromCharCode(...slice);
  }
  return window.btoa(binary);
}

/**
 * Synthesizes real Vietnamese MP3 voiceover directly in the browser (CORS-enabled)
 * so BOTH live preview AND downloaded HD videos have crisp Vietnamese speech even on static GitHub Pages!
 */
export async function synthesizeVietnameseTtsClient(
  text: string,
  voiceLabel: VoiceOption
): Promise<{ audioBase64: string; mimeType: string; chunkByteArrays: Uint8Array[] } | null> {
  const spokenText = normalizeVietnameseTtsText(text);
  const chunks = splitVietnameseTtsChunksClient(spokenText, 175);
  if (chunks.length === 0) return null;

  const voiceCode = voiceLabel.includes("Nam") ? "BV075_streaming" : "BV074_streaming";
  const chunkByteArrays: Uint8Array[] = [];

  for (const chunk of chunks) {
    const controller = new AbortController();
    const timer = window.setTimeout(() => controller.abort(), 8500);
    try {
      const resp = await fetch("https://ottsy.weilbyte.dev/api/generation", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          text: chunk,
          voice: voiceCode,
        }),
        signal: controller.signal,
      });
      if (!resp.ok) return null;
      const json = (await resp.json()) as { success?: boolean; data?: string | null };
      if (!json.success || !json.data) return null;
      const bytes = base64ToUint8Array(json.data);
      if (bytes.byteLength < 256) return null;
      chunkByteArrays.push(bytes);
    } catch {
      return null;
    } finally {
      window.clearTimeout(timer);
    }
  }

  if (chunkByteArrays.length === 0) return null;

  const totalBytes = chunkByteArrays.reduce((sum, arr) => sum + arr.byteLength, 0);
  const merged = new Uint8Array(totalBytes);
  let offset = 0;
  for (const arr of chunkByteArrays) {
    merged.set(arr, offset);
    offset += arr.byteLength;
  }

  return {
    audioBase64: uint8ArrayToBase64(merged),
    mimeType: "audio/mpeg",
    chunkByteArrays,
  };
}

/**
 * Browser Web Speech API helper for Vietnamese playback fallback when offline.
 */
export function speakWithBrowserSpeech(
  text: string,
  voiceLabel: VoiceOption,
  speed: ReadingSpeed,
  callbacks?: { onEnd?: () => void; onError?: () => void }
): boolean {
  if (typeof window === "undefined" || !("speechSynthesis" in window) || !text.trim()) {
    return false;
  }
  try {
    window.speechSynthesis.cancel();
    const utter = new SpeechSynthesisUtterance(normalizeVietnameseTtsText(text));
    utter.lang = "vi-VN";
    utter.rate = speed === "fast" ? 1.15 : speed === "slow" ? 0.9 : 1.02;
    utter.pitch = voiceLabel.includes("Nam") ? 0.9 : 1.08;

    const voices = window.speechSynthesis.getVoices();
    const viVoice =
      voices.find((v) => v.lang.toLowerCase().startsWith("vi")) ||
      voices.find((v) => v.name.toLowerCase().includes("viet"));
    if (viVoice) utter.voice = viVoice;

    utter.onend = () => callbacks?.onEnd?.();
    utter.onerror = () => callbacks?.onError?.();
    window.speechSynthesis.speak(utter);
    return true;
  } catch {
    return false;
  }
}
