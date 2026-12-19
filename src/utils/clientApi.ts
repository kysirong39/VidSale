import type {
  ProductMediaItem,
  ReadingSpeed,
  ScriptTone,
  VideoStyleType,
  VoiceOption,
} from "../types";
import { IMG_PANTS_DETAIL, IMG_PANTS_MAIN, IMG_PANTS_STREET } from "../data/mockData";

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
  timeoutMs = 20000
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

    // Static hosts (GitHub Pages / Netlify / Vercel static) return 404 or 405 HTML for /api/*
    if ((res.status === 404 || res.status === 405) && !isJson) {
      detectedStaticHost = true;
      return { ok: false, staticFallback: true };
    }

    if (!isJson) {
      if (!res.ok) {
        detectedStaticHost = true;
        return { ok: false, staticFallback: true };
      }
      return { ok: false, staticFallback: true };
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
/* Client-side smart Shopee / TikTok Shop link parser & script fallback       */
/* -------------------------------------------------------------------------- */

function decodeProductNameFromUrl(rawUrl: string): string | null {
  try {
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const parsed = new URL(normalized);
    const decodedPath = decodeURIComponent(parsed.pathname);

    // Shopee classic pattern: /Product-Name-Here-i.12345.67890
    const shopeeMatch = decodedPath.match(/^\/(.+?)-i\.\d+\.\d+\/?$/i);
    if (shopeeMatch && shopeeMatch[1]) {
      return shopeeMatch[1].replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
    }

    // Generic slug fallback (TikTok Shop / Lazada / Tiki)
    const segments = decodedPath.split("/").filter(Boolean);
    const meaningful = segments.find(
      (seg) =>
        seg.length > 8 &&
        !/^\d+$/.test(seg) &&
        !["product", "view", "item", "products", "shop"].includes(seg.toLowerCase())
    );
    if (meaningful) {
      return meaningful
        .replace(/\.html?$/i, "")
        .replace(/-i\.\d+\.\d+$/i, "")
        .replace(/-p\d+$/i, "")
        .replace(/[-_]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    }
  } catch {
    // User may have pasted a plain product name instead of a URL
    const trimmed = rawUrl.trim();
    if (trimmed.length >= 4 && !trimmed.includes("://")) {
      return trimmed;
    }
  }
  return null;
}

interface CategoryProfile {
  category: string;
  artVariant: NonNullable<ProductMediaItem["artVariant"]>;
  price: string;
  originalPrice: string;
  soldCount: string;
  rating: string;
  reviewCount: string;
  recommendedStyle: VideoStyleType;
  recommendedTone: ScriptTone;
  recommendedVoice: VoiceOption;
  recommendedAvatarName: string;
  benefits: [string, string, string];
  imageLabels: string[];
  bundledUrls?: string[];
}

function classifyProductProfile(name: string): CategoryProfile {
  const lower = name.toLowerCase();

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
      recommendedStyle: "review",
      recommendedTone: "Chân Thật - Gần Gũi",
      recommendedVoice: "Giọng Nữ Miền Bắc",
      recommendedAvatarName: "Linh Anh",
      benefits: [
        "Form dáng chuẩn gọn tôn dáng, dễ phối đồ đi học hay đi làm đều đẹp",
        "Chất liệu mềm thoáng mát, đường may chắc chắn không xù sau khi giặt",
        "Giá đang ưu đãi cực mềm trên sàn, tỷ lệ khách mua lại rất cao",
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

  if (/(son|kem|serum|sữa rửa mặt|chống nắng|mỹ phẩm|nước hoa|phấn|mask|mặt nạ)/i.test(lower)) {
    return {
      category: "Làm Đẹp",
      artVariant: "beauty",
      price: "119.000đ",
      originalPrice: "215.000đ",
      soldCount: "36,2k",
      rating: "4.9",
      reviewCount: "8,1k",
      recommendedStyle: "review",
      recommendedTone: "Chân Thật - Gần Gũi",
      recommendedVoice: "Giọng Nữ Miền Nam",
      recommendedAvatarName: "Thảo Nguyên",
      benefits: [
        "Kết cấu mỏng mịn tự nhiên, dễ dùng hằng ngày không gây khó chịu",
        "Lên màu / hiệu quả rõ rệt ngay từ những lần đầu trải nghiệm",
        "Thiết kế nhỏ gọn sang xịn, giá ưu đãi dễ chốt đơn làm đẹp",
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

  if (/(tai nghe|sạc|cáp|loa|đồng hồ|điện thoại|chuột|bàn phím|bluetooth|camera|led|pin|armband|chạy bộ|túi đeo)/i.test(lower)) {
    const isSport = /(chạy bộ|armband|túi đeo|thể thao|goodfit|gym)/i.test(lower);
    return {
      category: isSport ? "Phụ Kiện Thể Thao" : "Điện Tử & Phụ Kiện",
      artVariant: "tech",
      price: isSport ? "139.000đ" : "189.000đ",
      originalPrice: isSport ? "245.000đ" : "350.000đ",
      soldCount: "24,5k",
      rating: "4.9",
      reviewCount: "5,3k",
      recommendedStyle: "unbox",
      recommendedTone: "Sang Trọng - Chuyên Nghiệp",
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
            "Mức giá sale sâu kèm bảo hành rõ ràng, cực đáng tiền trong phân khúc",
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
      recommendedStyle: "unbox",
      recommendedTone: "Chân Thật - Gần Gũi",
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
      recommendedStyle: "review",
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
    category: "Phụ Kiện & Tiện Ích",
    artVariant: "tech",
    price: "149.000đ",
    originalPrice: "269.000đ",
    soldCount: "19,4k",
    rating: "4.8",
    reviewCount: "3,9k",
    recommendedStyle: "review",
    recommendedTone: "Chân Thật - Gần Gũi",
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
  benefits: string[];
  style?: VideoStyleType;
  duration?: 30 | 45 | 60;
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
  const duration = params.duration || 30;
  const ranges =
    duration === 45
      ? ["0-4s", "4-14s", "14-37s", "37-45s"]
      : duration === 60
        ? ["0-5s", "5-18s", "18-50s", "50-60s"]
        : ["0-3s", "3-10s", "10-25s", "25-30s"];

  const name = params.productName.trim() || "Sản phẩm hot trend";
  const price = params.price.trim() || "149.000đ";
  const sold = params.soldCount || "15,2k";
  const rating = params.rating || "4.9";
  const b1 = params.benefits[0]?.trim() || "Thiết kế chuẩn đẹp dùng cực sướng";
  const b2 = params.benefits[1]?.trim() || "Chất liệu bền bỉ hoàn thiện chỉn chu";
  const b3 = params.benefits[2]?.trim() || `Giá ưu đãi chỉ ${price} siêu tiết kiệm`;

  const isUnbox = params.style === "unbox";
  const tone = params.tone || "Chân Thật - Gần Gũi";
  const seed = params.variationSeed ?? Math.floor(Math.random() * 3);

  const hooks = isUnbox
    ? [
        `Mở hộp ngay em ${name} đang làm mưa làm gió với giá chỉ ${price}!`,
        `Đặt thử ${name} giá ${price} về bóc hộp xem có xịn như lời đồn không nhé!`,
        `Vừa nhận hàng là phải mở hộp ngay ${name}, nhìn thực tế bất ngờ thật sự!`,
      ]
    : tone.includes("Hài")
      ? [
          `Ủa sao bây giờ mình mới biết tới em ${name} giá chỉ ${price} này vậy trời!`,
          `Cảnh báo đừng mua ${name} nếu bạn không muốn nghiện dùng mỗi ngày nha!`,
          `Tưởng mua cho vui ai ngờ em ${name} này đỉnh hơn mong đợi luôn á!`,
        ]
      : tone.includes("Sang")
        ? [
            `Đánh giá chi tiết ${name}: lựa chọn thông minh trong tầm giá ${price}.`,
            `Vì sao hơn ${sold} khách hàng chấm ${rating} sao cho ${name}? Xem ngay 30 giây này.`,
            `Trải nghiệm thực tế ${name} sau thời gian sử dụng: có xứng đáng xuống tiền?`,
          ]
        : [
            `Đừng mua ${name} nếu bạn chưa xem hết đánh giá thật trong 30 giây này!`,
            `Review thật lòng em ${name} giá ${price} đang bán hơn ${sold} lượt trên sàn!`,
            `Ai đang tìm ${name} ngon bổ rẻ thì dừng lại 30 giây xem ngay nha!`,
          ];

  const problemLine = isUnbox
    ? `Lúc đặt online mình cũng hơi lăn tăn sợ nhận về hàng mỏng nhẹ, khác ảnh quảng cáo nên phải quay cận cảnh bóc hộp kiểm tra ngay.`
    : tone.includes("Hài")
      ? `Hồi trước mua mấy món rẻ rẻ toàn bị hố, dùng được hai hôm là chán nên lần này mình soi cực kỹ trước khi giới thiệu cho mọi người.`
      : `Trước đây nhiều bạn hay ngại mua online vì sợ chất lượng không đúng mô tả, dùng nhanh xuống cấp mà lại tốn tiền.`;

  const solutionLine = `Nhưng cầm thực tế ${name} trên tay thì bất ngờ thật sự: ${b1}; ${b2}; đặc biệt ${b3}. Không lạ gì khi sản phẩm đã bán hơn ${sold} lượt với ${rating} sao đánh giá!`;

  const ctaLine = `Hiện giá đang ưu đãi chỉ còn ${price}, số lượng mã giảm giá có hạn. Bấm ngay giỏ hàng màu vàng góc trái màn hình để chốt trước khi hết ưu đãi nhé!`;

  return {
    scenes: [
      {
        label: "HOOK",
        timeRange: ranges[0],
        dialogue: hooks[seed % hooks.length],
        visualNote: isUnbox
          ? "Mở hộp nhanh tay cầm sản phẩm, phụ đề vàng nổi bật"
          : "Cận cảnh sản phẩm chuyển động zoom nhẹ giữ chân 3 giây đầu",
      },
      {
        label: "VẤN ĐỀ",
        timeRange: ranges[1],
        dialogue: problemLine,
        visualNote: "Cận cảnh chi tiết chất liệu và độ hoàn thiện thực tế",
      },
      {
        label: "GIẢI PHÁP + 3 LỢI ÍCH",
        timeRange: ranges[2],
        dialogue: solutionLine,
        visualNote: "Trình diễn lần lượt 3 điểm mạnh kèm số liệu đã bán & đánh giá",
      },
      {
        label: "CTA",
        timeRange: ranges[3],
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
  recommendedStyle: VideoStyleType;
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
  const lower = title.toLowerCase();
  return (
    title.trim().length < 4 ||
    lower.includes("login required") ||
    lower.includes("đăng nhập") ||
    lower.includes("just a moment") ||
    lower.includes("access denied") ||
    lower.includes("shopee việt nam | hot deals") ||
    lower.includes("shopee việt nam | mua và bán") ||
    lower === "shopee" ||
    lower === "tiktok" ||
    lower === "tiktok shop"
  );
}

/**
 * Extracts real og:image / title / description directly from a supplied product link
 * using CORS-friendly Microlink API (works natively on static GitHub Pages).
 */
async function extractFromSuppliedUrlClient(rawUrl: string): Promise<{
  title?: string;
  description?: string;
  imageUrls: string[];
}> {
  const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
  if (isDirectImageUrl(normalized)) {
    return { imageUrls: [normalized] };
  }

  // Only attempt metadata fetch for real http(s) URLs with a domain
  if (!/^https?:\/\/[^/\s]+\.[^/\s]+/i.test(normalized)) {
    return { imageUrls: [] };
  }

  const controller = new AbortController();
  const timer = window.setTimeout(() => controller.abort(), 3800);
  try {
    const resp = await fetch(
      `https://api.microlink.io/?url=${encodeURIComponent(normalized)}`,
      { signal: controller.signal }
    );
    if (!resp.ok) return { imageUrls: [] };
    const json = (await resp.json()) as {
      status?: string;
      data?: {
        title?: string | null;
        description?: string | null;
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

    return {
      title: cleanTitle,
      description: cleanDesc,
      imageUrls,
    };
  } catch {
    return { imageUrls: [] };
  } finally {
    window.clearTimeout(timer);
  }
}

const CLIENT_SEARCH_ANGLES = [
  "",
  "ảnh thật",
  "chính hãng",
  "review",
  "cận cảnh",
  "thực tế",
  "chi tiết",
  "màu sắc",
  "sử dụng",
  "shopee",
  "mở hộp",
  "product",
];

/**
 * Searches real crisp 800x800 product photos directly from the browser (works on GitHub Pages!)
 * using CORS-enabled Bing image CDN with byte-fingerprint deduplication.
 */
export async function searchProductImagesClient(
  productQuery: string,
  limit = 6,
  seedOffset = 0,
  priorityUrls: string[] = []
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

  // Pick 10 varied angle queries rotated by seedOffset so clicking "Tìm lại ảnh Internet" yields fresh photos
  const totalAngles = CLIENT_SEARCH_ANGLES.length;
  const candidateQueries: string[] = [];
  for (let i = 0; i < 10; i++) {
    const angle = CLIENT_SEARCH_ANGLES[(i + seedOffset * 3) % totalAngles];
    candidateQueries.push(angle ? `${cleanQuery} ${angle}` : cleanQuery);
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

  // Fallback: even if CORS fetch timed out under strict networks, direct <img> URLs still load cleanly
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

export async function buildClientScannedProductAsync(rawUrl: string): Promise<ClientScanResult> {
  const urlDecodedName = decodeProductNameFromUrl(rawUrl);

  // Run direct link metadata extraction and early internet photo search in parallel
  const linkMetaPromise = extractFromSuppliedUrlClient(rawUrl);
  const earlyImagesPromise = urlDecodedName
    ? searchProductImagesClient(urlDecodedName, 6, 0)
    : Promise.resolve<string[]>([]);

  const [linkMeta, earlyImages] = await Promise.all([linkMetaPromise, earlyImagesPromise]);

  const resolvedName = (
    urlDecodedName ||
    linkMeta.title ||
    "Sản Phẩm Hot Trend Shopee"
  )
    .replace(/\s*[|\-–]\s*(Shopee|TikTok|Lazada|Tiki).*$/i, "")
    .trim();

  const profile = classifyProductProfile(resolvedName);

  // Merge direct photos from the supplied URL + crisp Internet search photos (up to 6 unique images)
  let verifiedImageUrls: string[] = [];
  if (earlyImages.length > 0 || linkMeta.imageUrls.length > 0) {
    const merged = [...linkMeta.imageUrls, ...earlyImages];
    const dedup = Array.from(new Set(merged)).slice(0, 6);
    if (dedup.length >= 4) {
      verifiedImageUrls = dedup;
    } else {
      verifiedImageUrls = await searchProductImagesClient(resolvedName, 6, 0, dedup);
    }
  } else {
    verifiedImageUrls = await searchProductImagesClient(
      resolvedName,
      6,
      0,
      profile.bundledUrls || []
    );
  }

  const script = buildClientGeneratedScript({
    productName: resolvedName,
    price: profile.price,
    originalPrice: profile.originalPrice,
    soldCount: profile.soldCount,
    rating: profile.rating,
    benefits: profile.benefits,
    style: profile.recommendedStyle,
    duration: 30,
    tone: profile.recommendedTone,
    variationSeed: 0,
  });

  return {
    link: rawUrl,
    name: resolvedName,
    price: profile.price,
    originalPrice: profile.originalPrice,
    soldCount: profile.soldCount,
    rating: profile.rating,
    reviewCount: profile.reviewCount,
    category: profile.category,
    artVariant: profile.artVariant,
    description:
      linkMeta.description ||
      `${resolvedName} thuộc nhóm ${profile.category.toLowerCase()} đang bán chạy với ${profile.soldCount} lượt bán và ${profile.rating} sao đánh giá.`,
    benefits: profile.benefits,
    imageLabels: profile.imageLabels,
    verifiedImageUrls,
    recommendedStyle: profile.recommendedStyle,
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
  const chunks = splitVietnameseTtsChunksClient(text, 175);
  if (chunks.length === 0) return null;

  // TikTok Vietnamese neural voices: BV074_streaming (Female), BV075_streaming (Male)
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
    const utter = new SpeechSynthesisUtterance(text);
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
