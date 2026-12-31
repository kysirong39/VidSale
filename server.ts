import express from "express";
import type { Request, Response } from "express";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { cleanInternetProductImage, getCachedCleanedImage } from "./server/imageCleaner.ts";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { "User-Agent": "aistudio-build" },
  },
});

// Dedicated v1beta client for Gemini TTS models
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: { "User-Agent": "aistudio-build" },
  },
});

type ServerVideoStyle = "affiliate" | "review" | "sales" | "news" | "summary" | "unbox";
type ServerSourcePlatform = "shopee" | "tiktok" | "youtube" | "facebook" | "web" | "manual";

interface GenerateScriptBody {
  productName: string;
  price?: string;
  originalPrice?: string;
  soldCount?: string;
  rating?: string;
  reviewCount?: string;
  description?: string;
  sourcePlatform?: ServerSourcePlatform;
  sourceAuthor?: string;
  benefits: string[];
  style?: ServerVideoStyle;
  duration?: 30 | 45 | 60;
  tone?: string;
  avatarName?: string;
  voiceLabel?: string;
  variationSeed?: number;
  previousHook?: string;
}

function getTimeRanges(duration: number): [string, string, string, string] {
  if (duration === 45) return ["0-4s", "4-14s", "14-37s", "37-45s"];
  if (duration === 60) return ["0-5s", "5-18s", "18-50s", "50-60s"];
  return ["0-3s", "3-10s", "10-25s", "25-30s"];
}

function mapVoiceToGeminiSpeaker(voiceLabel: string): { voice: string; style: string } {
  switch (voiceLabel) {
    case "Giọng Nữ Miền Bắc":
      return {
        voice: "Kore",
        style: "Natural, warm Northern Vietnamese young female TikTok reviewer, energetic and clear",
      };
    case "Giọng Nữ Miền Nam":
      return {
        voice: "Zephyr",
        style: "Friendly, relatable Southern Vietnamese female affiliate creator, expressive and genuine",
      };
    case "Giọng Nam Miền Bắc":
      return {
        voice: "Fenrir",
        style: "Confident, crisp Northern Vietnamese male product reviewer, persuasive and trustworthy",
      };
    case "Giọng Nam Miền Nam":
      return {
        voice: "Puck",
        style: "Approachable, knowledgeable Southern Vietnamese male host, conversational and clear",
      };
    default:
      return {
        voice: "Kore",
        style: "Natural Vietnamese affiliate product reviewer, clear and engaging",
      };
  }
}

function detectServerSourcePlatform(input: string): ServerSourcePlatform {
  const trimmed = input.trim();
  if (!trimmed) return "manual";
  const hasUrlShape =
    /^https?:\/\//i.test(trimmed) || /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$)/i.test(trimmed);
  if (!hasUrlShape) return "manual";
  try {
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const host = new URL(normalized).hostname.toLowerCase();
    if (host.includes("shopee.") || host.includes("shp.ee")) return "shopee";
    if (host.includes("tiktok.com") || host.includes("tiktokv.com")) return "tiktok";
    if (host.includes("youtube.com") || host.includes("youtu.be")) return "youtube";
    if (host.includes("facebook.com") || host.includes("fb.watch") || host.includes("fb.com")) {
      return "facebook";
    }
    return "web";
  } catch {
    return "manual";
  }
}

function extractYouTubeVideoIdServer(rawUrl: string): string | null {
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
      const idx = parts.findIndex((p) => ["shorts", "embed", "live", "v"].includes(p));
      if (idx !== -1 && parts[idx + 1] && /^[a-zA-Z0-9_-]{8,15}$/.test(parts[idx + 1])) {
        return parts[idx + 1];
      }
    }
  } catch {
    // ignore
  }
  return null;
}

const SERVER_NEWS_HOSTS = [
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
  "bbc.",
  "reuters.",
  "cnn.",
  "techcrunch",
  "theverge",
];

function recommendServerFormat(
  platform: ServerSourcePlatform,
  url: string,
  title = ""
): "affiliate" | "review" | "sales" | "news" | "summary" {
  const lu = url.toLowerCase();
  const lt = title.toLowerCase();
  if (platform === "shopee") return "affiliate";
  if (platform === "youtube") {
    if (/(review|đánh giá|mở hộp|unbox|trên tay)/i.test(lt)) return "review";
    if (/(tin tức|thời sự|bản tin|nóng)/i.test(lt)) return "news";
    return "summary";
  }
  if (platform === "tiktok") {
    if (/(shop|mua|deal|sale|giỏ hàng|affiliate)/i.test(`${lu} ${lt}`)) return "affiliate";
    if (/(tin|nóng|bản tin)/i.test(lt)) return "news";
    return "review";
  }
  if (platform === "facebook") {
    if (/(tin|báo|thời sự|cập nhật)/i.test(lt)) return "news";
    if (/(review|đánh giá)/i.test(lt)) return "review";
    return "sales";
  }
  if (platform === "web") {
    if (SERVER_NEWS_HOSTS.some((h) => lu.includes(h))) return "news";
    if (/(lazada|tiki|sendo|hasaki|cellphones|thegioididong|fptshop)/i.test(lu)) return "affiliate";
    if (/(tin tức|bản tin|thời sự|ra mắt|công bố)/i.test(lt)) return "news";
    return "summary";
  }
  if (/(tin nóng|bản tin|thời sự|sự kiện)/i.test(lt)) return "news";
  if (/(tóm tắt|bài học|sách|podcast|hướng dẫn)/i.test(lt)) return "summary";
  if (/(review|đánh giá|mở hộp)/i.test(lt)) return "review";
  if (/(bán hàng|ưu đãi|combo|khuyến mãi)/i.test(lt)) return "sales";
  return "affiliate";
}

function getFormatInstructionBlock(
  style: ServerVideoStyle | undefined,
  duration: number,
  ranges: [string, string, string, string]
): { formatKey: "affiliate" | "review" | "sales" | "news" | "summary"; frameworkGuide: string; systemRole: string } {
  const [t1, t2, t3, t4] = ranges;
  const normalized = !style || style === "unbox" ? "review" : style;

  if (normalized === "news") {
    return {
      formatKey: "news",
      systemRole:
        "Bạn là biên tập viên bản tin ngắn chuyên nghiệp (chuẩn truyền hình số & TikTok News Việt Nam). Luôn trả về đúng JSON schema, thông tin khách quan, sắc gọn, dễ đọc thành tiếng.",
      frameworkGuide: [
        `Định dạng: VIDEO TIN TỨC / ĐIỂM TIN NHANH (${duration} giây).`,
        `Cấu trúc bắt buộc 4 cảnh chuẩn báo chí 5W1H:`,
        `- Cảnh 1 (${t1}) TIÊU ĐIỂM NÓNG: Mở đầu ngắn gọn bằng sự kiện hoặc con số đáng chú ý nhất.`,
        `- Cảnh 2 (${t2}) DIỄN BIẾN 5W1H: Nêu rõ Ai / Cái gì / Ở đâu / Khi nào / Diễn biến chính một cách mạch lạc.`,
        `- Cảnh 3 (${t3}) TÁC ĐỘNG & BỐI CẢNH: Phân tích 2–3 tác động thực tế đến người xem hoặc thị trường.`,
        `- Cảnh 4 (${t4}) GÓC NHÌN & BÌNH LUẬN: Kết gọn và đặt câu hỏi mở mời người xem bình luận & theo dõi kênh (TUYỆT ĐỐI KHÔNG nhắc giỏ hàng mua sắm).`,
      ].join("\n"),
    };
  }

  if (normalized === "summary") {
    return {
      formatKey: "summary",
      systemRole:
        "Bạn là chuyên gia tóm tắt kiến thức, video YouTube, sách và bài phân tích dài thành video ngắn cô đọng, dễ nhớ, giữ chân người xem cao. Trả về đúng JSON schema.",
      frameworkGuide: [
        `Định dạng: VIDEO TÓM TẮT NỘI DUNG / KIẾN THỨC (${duration} giây).`,
        `Cấu trúc bắt buộc 4 cảnh cô đọng giá trị:`,
        `- Cảnh 1 (${t1}) LUẬN ĐIỂM CHÍNH: Hứa hẹn giá trị tiết kiệm thời gian và nêu chủ đề cốt lõi.`,
        `- Cảnh 2 (${t2}) Ý CỐT LÕI 1: Trình bày luận điểm/bài học nền tảng đầu tiên thật rõ ràng.`,
        `- Cảnh 3 (${t3}) Ý CỐT LÕI 2 & 3: Chắt lọc 2 ý quan trọng nhất kèm ví dụ hoặc ứng dụng thực tế.`,
        `- Cảnh 4 (${t4}) ỨNG DỤNG & LƯU LẠI: Tổng kết hành động ngay và kêu gọi lưu video / theo dõi kênh (TUYỆT ĐỐI KHÔNG nhắc giỏ hàng mua sắm).`,
      ].join("\n"),
    };
  }

  if (normalized === "sales") {
    return {
      formatKey: "sales",
      systemRole:
        "Bạn là chuyên gia Copywriting & Video Marketing chuyển đổi cao (AIDA / PAS) cho Facebook Reels, TikTok Ads và Website tại Việt Nam. Trả về đúng JSON schema, thuyết phục nhưng trung thực.",
      frameworkGuide: [
        `Định dạng: VIDEO BÁN HÀNG / MARKETING CHUYỂN ĐỔI (${duration} giây).`,
        `Cấu trúc bắt buộc 4 cảnh chuẩn PAS/AIDA:`,
        `- Cảnh 1 (${t1}) NỖI ĐAU KHÁCH HÀNG: Gọi tên thẳng vấn đề hoặc mong muốn cấp thiết của khách hàng.`,
        `- Cảnh 2 (${t2}) GIẢI PHÁP KHÁC BIỆT: Giới thiệu sản phẩm/dịch vụ và điểm nổi bật khác hẳn lựa chọn đại trà.`,
        `- Cảnh 3 (${t3}) ƯU ĐÃI & CAM KẾT: Nêu 2–3 lợi ích thực tế + bằng chứng khách hàng hài lòng / cam kết chất lượng.`,
        `- Cảnh 4 (${t4}) CHỐT ĐƠN NGAY: Nhấn mạnh mức giá ưu đãi và kêu gọi nhắn tin hoặc bấm đặt hàng ngay hôm nay.`,
      ].join("\n"),
    };
  }

  if (normalized === "review") {
    return {
      formatKey: "review",
      systemRole:
        "Bạn là KOC / Reviewer công tâm giàu kinh nghiệm tại Việt Nam, nổi tiếng với phong cách review mở hộp chân thật, phân tích ưu điểm và đối tượng phù hợp. Trả về đúng JSON schema.",
      frameworkGuide: [
        `Định dạng: VIDEO REVIEW & MỞ HỘP SẢN PHẨM THỰC TẾ (${duration} giây).`,
        `Cấu trúc bắt buộc 4 cảnh review có tâm:`,
        `- Cảnh 1 (${t1}) MỞ HỘP & ẤN TƯỢNG: Câu mở đầu gây tò mò sau khi trải nghiệm trực tiếp trên tay.`,
        `- Cảnh 2 (${t2}) TEST THỰC TẾ: Mô tả cảm nhận thực tế về chất liệu, thiết kế hoặc hiệu năng ngay khi dùng.`,
        `- Cảnh 3 (${t3}) ƯU ĐIỂM & AI NÊN MUA: Nêu 3 điểm sáng thực tế kèm 1 lưu ý nhỏ chân thật giúp tăng độ tin cậy.`,
        `- Cảnh 4 (${t4}) KẾT LUẬN MUA: Chấm điểm/tổng kết tầm giá và gợi ý nơi xem chi tiết cho người cần.`,
      ].join("\n"),
    };
  }

  return {
    formatKey: "affiliate",
    systemRole:
      "Bạn là chuyên gia sáng tạo nội dung TikTok Shop & Shopee Video Affiliate hàng đầu Việt Nam. Luôn trả về đúng JSON schema, lời thoại tiếng Việt tự nhiên, chân thật, đúng thời lượng từng cảnh, không phóng đại công dụng.",
    frameworkGuide: [
      `Định dạng: VIDEO AFFILIATE GẮN GIỎ HÀNG (${duration} giây).`,
      `Cấu trúc bắt buộc 4 cảnh tối ưu chốt đơn Affiliate:`,
      `- Cảnh 1 (${t1}) HOOK: Mở đầu 3 giây giữ chân người lướt cực mạnh.`,
      `- Cảnh 2 (${t2}) VẤN ĐỀ: Nêu nỗi lo phổ biến khi mua sắm online để đồng cảm.`,
      `- Cảnh 3 (${t3}) 3 LỢI ÍCH + BẰNG CHỨNG: Trình bày 3 lợi ích cốt lõi kết hợp khéo lượt bán & điểm đánh giá sao.`,
      `- Cảnh 4 (${t4}) CTA GIỎ HÀNG: Kêu gọi bấm ngay vào giỏ hàng màu vàng góc trái màn hình kẻo hết ưu đãi.`,
    ].join("\n"),
  };
}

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
    ]);
    const segments = decodedPath
      .split("/")
      .filter((seg) => seg.length > 6 && !/^\d+$/.test(seg) && !ignored.has(seg.toLowerCase()) && !seg.startsWith("@"))
      .sort((a, b) => b.length - a.length);
    if (segments[0]) {
      return segments[0]
        .replace(/\.(html?|php|aspx?|chn|ldo|vnn|tpo|gpo)$/i, "")
        .replace(/-i\.\d+\.\d+$/i, "")
        .replace(/-\d{5,}$/i, "")
        .replace(/[-_]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    }
    return null;
  } catch {
    const trimmed = rawUrl.trim();
    return trimmed.length >= 4 && !trimmed.includes("://") ? trimmed : null;
  }
}

async function resolveShortUrl(rawUrl: string): Promise<string> {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    const isShortener =
      host.includes("shp.ee") ||
      host.includes("s.shopee") ||
      host.includes("vt.tiktok") ||
      host.includes("vm.tiktok");
    if (!isShortener) return rawUrl;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    try {
      const resp = await fetch(rawUrl, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; VidSaleBot/1.0)",
        },
      });
      return resp.url || rawUrl;
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return rawUrl;
  }
}

function extractJsonObject(rawText: string): string {
  const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  const firstBrace = rawText.indexOf("{");
  const lastBrace = rawText.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return rawText.slice(firstBrace, lastBrace + 1);
  }
  return rawText.trim();
}

function isSafeExternalHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    // Block localhost, loopback, link-local, and private RFC1918 IP ranges (SSRF guard)
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host === "::1" ||
      host.startsWith("[") ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^0\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function verifyCrispImageUrl(url: string): Promise<boolean> {
  if (!isSafeExternalHttpsUrl(url)) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  const headers = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    Accept: "image/avif,image/webp,image/apng,image/jpeg,image/png,*/*;q=0.8",
  };
  const isValidImageResponse = (resp: globalThis.Response): boolean => {
    if (!resp.ok && resp.status !== 206) return false;
    const ct = (resp.headers.get("content-type") || "").toLowerCase();
    if (!ct.startsWith("image/") || ct.includes("svg") || ct.includes("gif") || ct.includes("x-icon")) {
      return false;
    }
    // Check total byte size from Content-Range (for 206) or Content-Length
    const contentRange = resp.headers.get("content-range") || "";
    const rangeTotalMatch = contentRange.match(/\/(\d+)$/);
    const totalBytes = rangeTotalMatch
      ? Number(rangeTotalMatch[1])
      : Number(resp.headers.get("content-length") || "0");
    // Filter out tiny blurry thumbnails/icons when total size is known
    if (totalBytes > 0 && totalBytes < 12000) return false;
    return true;
  };

  try {
    const headResp = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
      headers,
    });
    if (isValidImageResponse(headResp)) return true;

    // Some e-commerce CDNs disallow HEAD (405/403); fallback to lightweight 1KB Range GET
    if (headResp.status === 405 || headResp.status === 403 || headResp.status === 400) {
      const getResp = await fetch(url, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: { ...headers, Range: "bytes=0-1023" },
      });
      const ok = isValidImageResponse(getResp);
      await getResp.body?.cancel().catch(() => {});
      return ok;
    }
    return false;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

interface ExtractedPageMeta {
  title?: string;
  description?: string;
  author?: string;
  excerpt?: string;
  images: string[];
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function extractOEmbedMeta(
  platform: ServerSourcePlatform,
  rawUrl: string
): Promise<ExtractedPageMeta> {
  if (platform === "youtube") {
    const videoId = extractYouTubeVideoIdServer(rawUrl);
    const ytFrames = videoId
      ? [
          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          `https://i.ytimg.com/vi/${videoId}/sddefault.jpg`,
          `https://i.ytimg.com/vi/${videoId}/1.jpg`,
          `https://i.ytimg.com/vi/${videoId}/2.jpg`,
          `https://i.ytimg.com/vi/${videoId}/3.jpg`,
        ]
      : [];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const resp = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(rawUrl)}&format=json`,
        { signal: controller.signal }
      );
      if (resp.ok) {
        const data = (await resp.json()) as {
          title?: string;
          author_name?: string;
          thumbnail_url?: string;
        };
        const images = Array.from(
          new Set([...(data.thumbnail_url ? [data.thumbnail_url] : []), ...ytFrames])
        );
        return {
          title: data.title?.trim(),
          author: data.author_name?.trim(),
          images,
        };
      }
    } catch {
      // keep direct ytimg frames
    } finally {
      clearTimeout(timer);
    }
    return { images: ytFrames };
  }

  if (platform === "tiktok") {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const resp = await fetch(
        `https://www.tiktok.com/oembed?url=${encodeURIComponent(rawUrl)}`,
        { signal: controller.signal }
      );
      if (resp.ok) {
        const data = (await resp.json()) as {
          title?: string;
          author_name?: string;
          thumbnail_url?: string;
        };
        return {
          title: data.title?.trim(),
          author: data.author_name?.trim(),
          images:
            data.thumbnail_url && isSafeExternalHttpsUrl(data.thumbnail_url)
              ? [data.thumbnail_url]
              : [],
        };
      }
    } catch {
      // fall through
    } finally {
      clearTimeout(timer);
    }
  }

  return { images: [] };
}

async function extractPageContentAndImages(
  rawUrl: string,
  limit = 6
): Promise<ExtractedPageMeta> {
  if (!isSafeExternalHttpsUrl(rawUrl)) return { images: [] };
  if (/\.(jpe?g|png|webp|avif)(\?.*)?$/i.test(rawUrl)) {
    const ok = await verifyCrispImageUrl(rawUrl);
    return { images: ok ? [rawUrl] : [] };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const resp = await fetch(rawUrl, {
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
      },
    });
    if (!resp.ok) return { images: [] };
    const ct = (resp.headers.get("content-type") || "").toLowerCase();
    if (ct.startsWith("image/") && !ct.includes("svg")) {
      return { images: [rawUrl] };
    }
    if (!ct.includes("text/html")) return { images: [] };

    const html = (await resp.text()).slice(0, 500_000);
    const baseUrl = resp.url || rawUrl;
    const candidates: string[] = [];
    const seenUrls = new Set<string>();
    const seenBaseNames = new Set<string>();

    const getMetaContent = (pattern: RegExp): string | undefined => {
      const m = html.match(pattern);
      return m && m[1] ? decodeHtmlEntities(m[1]) : undefined;
    };

    const ogTitle =
      getMetaContent(/<meta[^>]+(?:property|name)=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
      getMetaContent(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:title["']/i) ||
      getMetaContent(/<title[^>]*>([^<]+)<\/title>/i);

    const ogDesc =
      getMetaContent(
        /<meta[^>]+(?:property|name)=["'](?:og:description|description)["'][^>]+content=["']([^"']+)["']/i
      ) ||
      getMetaContent(
        /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:description|description)["']/i
      );

    const siteName =
      getMetaContent(/<meta[^>]+(?:property|name)=["']og:site_name["'][^>]+content=["']([^"']+)["']/i) ||
      getMetaContent(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:site_name["']/i);

    // Extract clean readable paragraphs for News / Summary / Web articles
    const pMatches = [...html.matchAll(/<p\b[^>]*>([\s\S]*?)<\/p>/gi)]
      .map((m) => decodeHtmlEntities(m[1].replace(/<[^>]+>/g, " ")))
      .filter((t) => t.length >= 45 && !/cookie|đăng nhập|copyright|bản quyền/i.test(t))
      .slice(0, 8);
    const excerpt = pMatches.join(" ").slice(0, 1200) || undefined;

    const getImageDedupKey = (urlStr: string): string => {
      try {
        const u = new URL(urlStr);
        // Deduplicate CafeF/VCCorp resized variants (e.g. /thumb_w/640/.../image10-xxx.png vs /.../image10-xxx.png)
        const fileName = u.pathname.split("/").pop()?.toLowerCase() || "";
        return fileName.length >= 10 ? `${u.hostname.toLowerCase()}/${fileName}` : urlStr;
      } catch {
        return urlStr;
      }
    };

    const pushCandidate = (maybeUrl?: string | null, isPrimaryMeta = false) => {
      if (!maybeUrl) return;
      const cleaned = maybeUrl.trim().replace(/&amp;/g, "&");
      if (!cleaned || cleaned.startsWith("data:")) return;
      try {
        const abs = new URL(cleaned, baseUrl).href;
        const lower = abs.toLowerCase();
        const dedupKey = getImageDedupKey(abs);
        if (
          !isSafeExternalHttpsUrl(abs) ||
          seenUrls.has(abs) ||
          seenBaseNames.has(dedupKey) ||
          lower.endsWith(".svg") ||
          lower.endsWith(".gif") ||
          lower.includes("favicon") ||
          lower.includes("sprite") ||
          lower.includes("placeholder") ||
          lower.includes("digicert") ||
          lower.includes("web_images/") ||
          lower.includes("logo.") ||
          lower.includes("-logo") ||
          lower.includes("_logo") ||
          lower.includes("/logo/") ||
          lower.includes("gravatar") ||
          lower.includes("/user-avatar") ||
          lower.includes("/avatars/")
        ) {
          return;
        }
        // Reject tiny sidebar/related-post thumbnails (keep hero og:image and full-size article photos)
        if (
          !isPrimaryMeta &&
          (/\/zoom\/[12]\d\d_/i.test(lower) ||
            /\/thumb_w\/[123]\d\d\//i.test(lower) ||
            lower.includes("thumb-noi-dau") ||
            lower.includes("icon-") ||
            lower.includes("/icons/"))
        ) {
          return;
        }
        seenUrls.add(abs);
        seenBaseNames.add(dedupKey);
        candidates.push(abs);
      } catch {
        // ignore invalid relative URL
      }
    };

    // 1. Primary Hero Images (og:image / twitter:image — Vietnamese news sites like CafeF often name these avatar179864...jpg!)
    const metaMatches = [
      ...html.matchAll(
        /<meta[^>]+(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image)["'][^>]+content=["']([^"']+)["']/gi
      ),
      ...html.matchAll(
        /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image)["']/gi
      ),
    ];
    for (const m of metaMatches) pushCandidate(m[1], true);

    // 2. JSON-LD article body & structured images
    const ldBlocks = [
      ...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi),
    ];
    let ldArticleText = "";
    for (const block of ldBlocks) {
      try {
        const parsed = JSON.parse(block[1].trim());
        const nodes = Array.isArray(parsed) ? parsed : [parsed];
        for (const node of nodes) {
          if (typeof node?.articleBody === "string" && !ldArticleText) {
            ldArticleText = node.articleBody.slice(0, 1200);
          }
          const imgField = node?.image || node?.images;
          if (typeof imgField === "string") pushCandidate(imgField, true);
          else if (Array.isArray(imgField)) {
            for (const entry of imgField) {
              if (typeof entry === "string") pushCandidate(entry, true);
              else if (entry && typeof entry.url === "string") pushCandidate(entry.url, true);
            }
          } else if (imgField && typeof imgField.url === "string") {
            pushCandidate(imgField.url, true);
          }
        }
      } catch {
        // ignore malformed JSON-LD
      }
    }

    // 3. Prioritize full-res editorial images (data-original / data-src / src) from main article container first
    const extractImgsFromHtmlChunk = (chunk: string) => {
      const tagMatches = [...chunk.matchAll(/<img\b[^>]*>/gi)];
      for (const m of tagMatches) {
        const tag = m[0];
        const origMatch = tag.match(/\bdata-original=["'](https?:\/\/[^"']+)["']/i);
        const lazyMatch = tag.match(/\b(?:data-src|data-lazy-src)=["'](https?:\/\/[^"']+)["']/i);
        const srcMatch = tag.match(/\bsrc=["'](https?:\/\/[^"']+)["']/i);
        const bestUrl = origMatch?.[1] || lazyMatch?.[1] || srcMatch?.[1];
        if (bestUrl) {
          pushCandidate(bestUrl, false);
          if (candidates.length >= 14) break;
        }
      }
    };

    const articleContainerMatch =
      html.match(/<(?:div|article|section)[^>]+(?:class|id)=["'][^"']*(?:detail-content|contentdetail|fck_detail|singular-content|article-body|maincontent|entry-content)[^"']*["'][^>]*>([\s\S]{300,120000})/i) ||
      html.match(/<article\b[^>]*>([\s\S]{300,120000})<\/article>/i);

    if (articleContainerMatch?.[1]) {
      extractImgsFromHtmlChunk(articleContainerMatch[1]);
    }
    if (candidates.length < 8) {
      extractImgsFromHtmlChunk(html);
    }

    const checks = await Promise.all(
      candidates.slice(0, 12).map(async (url) => ({
        url,
        ok: await verifyCrispImageUrl(url),
      }))
    );

    return {
      title: ogTitle,
      description: ogDesc,
      author: siteName,
      excerpt: ldArticleText || excerpt,
      images: checks
        .filter((c) => c.ok)
        .map((c) => c.url)
        .slice(0, limit),
    };
  } catch {
    return { images: [] };
  } finally {
    clearTimeout(timer);
  }
}

async function searchProductImagesOnWeb(
  productQuery: string,
  limit = 6,
  isEditorial = false
): Promise<string[]> {
  const cleanQuery = productQuery.trim();
  if (!cleanQuery) return [];

  const verifiedRaw: string[] = [];
  const seenRaw = new Set<string>();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    const searchUrl = `https://www.bing.com/images/search?q=${encodeURIComponent(
      cleanQuery
    )}&form=HDRSC2&first=1`;

    const resp = await fetch(searchUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
      },
    });
    if (resp.ok) {
      const html = await resp.text();
      const rawMatches = [...html.matchAll(/murl&quot;:&quot;(https:\/\/[^&]+?)&quot;/g)].map(
        (m) => m[1].replace(/&amp;/g, "&")
      );

      const uniqueCandidates: string[] = [];
      const seen = new Set<string>();
      for (const candidate of rawMatches) {
        if (seen.has(candidate)) continue;
        if (!isSafeExternalHttpsUrl(candidate)) continue;
        const lower = candidate.toLowerCase();
        if (
          lower.endsWith(".gif") ||
          lower.includes(".gif?") ||
          lower.includes("shutterstock") ||
          lower.includes("gettyimages") ||
          lower.includes("istockphoto") ||
          lower.includes("alamy") ||
          lower.includes("logo") ||
          lower.includes("favicon")
        ) {
          continue;
        }
        seen.add(candidate);
        uniqueCandidates.push(candidate);
        if (uniqueCandidates.length >= 16) break;
      }

      const checks = await Promise.all(
        uniqueCandidates.map(async (url) => ({
          url,
          ok: await verifyCrispImageUrl(url),
        }))
      );
      for (const c of checks) {
        if (c.ok && !seenRaw.has(c.url)) {
          seenRaw.add(c.url);
          verifiedRaw.push(c.url);
        }
      }
    }
  } catch {
    // Fall through to Bing CDN top-up below
  } finally {
    clearTimeout(timer);
  }

  if (verifiedRaw.length < limit) {
    const angles = isEditorial
      ? ["", "tin tức", "minh họa", "xu hướng", "hiện đại", "news", "editorial"]
      : ["", "ảnh thật", "chính hãng", "review", "cận cảnh", "thực tế", "chi tiết", "shopee"];
    const topUpChecks = await Promise.all(
      angles.map(async (suffix, idx) => {
        const q = suffix ? `${cleanQuery} ${suffix}` : cleanQuery;
        const url = `https://tse${(idx % 4) + 1}.mm.bing.net/th?q=${encodeURIComponent(
          q
        )}&w=800&h=800&c=7&rs=1&p=0`;
        const ok = await verifyCrispImageUrl(url);
        return ok ? url : null;
      })
    );
    for (const u of topUpChecks) {
      if (u && !seenRaw.has(u)) {
        seenRaw.add(u);
        verifiedRaw.push(u);
        if (verifiedRaw.length >= limit) break;
      }
    }
  }

  const cleanFlag = isEditorial ? "0" : "1";
  return verifiedRaw
    .slice(0, limit)
    .map(
      (u) =>
        `/api/image-proxy?url=${encodeURIComponent(u)}&clean=${cleanFlag}&product=${encodeURIComponent(
          cleanQuery
        )}`
    );
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  // Allow cross-origin calls from GitHub Pages or custom frontends when VITE_API_BASE_URL is configured
  app.use("/api", (req: Request, res: Response, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  // Health check
  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ status: "ok" });
  });

  // Safe image proxy with automatic AI seller/source-logo removal (strictly preserves product brand logo)
  app.get("/api/image-proxy", async (req: Request, res: Response) => {
    try {
      const target = typeof req.query.url === "string" ? req.query.url : "";
      if (!target || !isSafeExternalHttpsUrl(target)) {
        res.status(400).send("Invalid image URL");
        return;
      }

      const shouldClean = req.query.clean !== "0";
      const productHint = typeof req.query.product === "string" ? req.query.product.slice(0, 140) : "";

      // Instant RAM cache hit (<2ms, zero upstream fetch!)
      if (shouldClean) {
        const cachedClean = getCachedCleanedImage(target, productHint);
        if (cachedClean) {
          res.setHeader("Content-Type", cachedClean.contentType);
          res.setHeader("Cache-Control", "public, max-age=86400");
          res.setHeader("X-VidSale-Logo-Cleaned", cachedClean.wasCleaned ? "1" : "0");
          res.setHeader("X-VidSale-Removed-Count", String(cachedClean.removedCount));
          if (cachedClean.preservedBrand) {
            res.setHeader(
              "X-VidSale-Preserved-Brand",
              encodeURIComponent(cachedClean.preservedBrand)
            );
          }
          res.send(cachedClean.buffer);
          return;
        }
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      try {
        const upstream = await fetch(target, {
          redirect: "follow",
          signal: controller.signal,
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
          },
        });

        if (!upstream.ok) {
          res.status(502).send("Upstream image unavailable");
          return;
        }

        const contentType = (upstream.headers.get("content-type") || "").toLowerCase();
        if (!contentType.startsWith("image/") || contentType.includes("svg")) {
          res.status(415).send("Not a raster image");
          return;
        }

        const arrayBuf = await upstream.arrayBuffer();
        if (arrayBuf.byteLength > 8 * 1024 * 1024) {
          res.status(413).send("Image too large");
          return;
        }

        const rawBuffer = Buffer.from(arrayBuf);

        if (shouldClean) {
          const cleaned = await cleanInternetProductImage({
            ai,
            sourceUrl: target,
            rawBuffer,
            originalContentType: contentType,
            productName: productHint,
          });
          res.setHeader("Content-Type", cleaned.contentType);
          res.setHeader("Cache-Control", "public, max-age=86400");
          res.setHeader("X-VidSale-Logo-Cleaned", cleaned.wasCleaned ? "1" : "0");
          res.setHeader("X-VidSale-Removed-Count", String(cleaned.removedCount));
          if (cleaned.preservedBrand) {
            res.setHeader(
              "X-VidSale-Preserved-Brand",
              encodeURIComponent(cleaned.preservedBrand)
            );
          }
          res.send(cleaned.buffer);
          return;
        }

        res.setHeader("Content-Type", contentType);
        res.setHeader("Cache-Control", "public, max-age=86400");
        res.send(rawBuffer);
      } finally {
        clearTimeout(timer);
      }
    } catch {
      res.status(502).send("Image proxy error");
    }
  });

  // On-demand internet image search when user updates title/topic
  app.post("/api/search-images", async (req: Request, res: Response) => {
    try {
      const { query, isEditorial } = req.body as { query?: string; isEditorial?: boolean };
      if (!query?.trim()) {
        res.status(400).json({ error: "Vui lòng nhập tên sản phẩm hoặc chủ đề để tìm ảnh." });
        return;
      }
      const images = await searchProductImagesOnWeb(query.trim(), 6, Boolean(isEditorial));
      res.json({ images });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Lỗi tìm ảnh từ Internet.";
      res.status(500).json({ error: message });
    }
  });

  // Smart All-in-One Multi-Source AI Scanner:
  // Supports Shopee, TikTok, YouTube, Facebook, Web/News articles, and direct topic/text input
  // Supports 5 video formats: affiliate, review, sales, news, summary
  app.post("/api/scan-product", async (req: Request, res: Response) => {
    try {
      const { url, preferredFormat } = req.body as {
        url?: string;
        preferredFormat?: "auto" | ServerVideoStyle;
      };
      const trimmedInput = url?.trim() || "";
      if (!trimmedInput) {
        res.status(400).json({
          error: "Vui lòng dán link Shopee, TikTok, YouTube, Facebook, trang web hoặc nhập chủ đề.",
        });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: "Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.",
        });
        return;
      }

      const initialPlatform = detectServerSourcePlatform(trimmedInput);
      const isHttpUrl = initialPlatform !== "manual";
      const normalizedUrl = isHttpUrl
        ? /^https?:\/\//i.test(trimmedInput)
          ? trimmedInput
          : `https://${trimmedInput}`
        : trimmedInput;

      const resolvedUrl = isHttpUrl ? await resolveShortUrl(normalizedUrl) : trimmedInput;
      const sourcePlatform = detectServerSourcePlatform(resolvedUrl);
      const decodedTitle =
        decodeProductNameFromUrl(resolvedUrl) || decodeProductNameFromUrl(trimmedInput);

      // Extract real metadata + images from oEmbed (YouTube/TikTok) and HTML (Web/Facebook/Shopee) in parallel
      const [oembedMeta, pageMeta] = isHttpUrl
        ? await Promise.all([
            extractOEmbedMeta(sourcePlatform, resolvedUrl),
            extractPageContentAndImages(resolvedUrl, 6),
          ])
        : [{ images: [] }, { images: [] }];

      const bestExtractedTitle = (
        oembedMeta.title ||
        pageMeta.title ||
        decodedTitle ||
        trimmedInput
      )
        .replace(
          /\s*[|\-–]\s*(Shopee|TikTok|Lazada|Tiki|YouTube|Facebook|VnExpress|Tuổi Trẻ|Thanh Niên|Dân Trí|CafeF|CafeBiz|Kenh14|Soha|VietnamNet|ZNews).*$/i,
          ""
        )
        .trim();

      const targetFormat: "affiliate" | "review" | "sales" | "news" | "summary" =
        preferredFormat && preferredFormat !== "auto"
          ? preferredFormat === "unbox"
            ? "review"
            : preferredFormat
          : recommendServerFormat(sourcePlatform, resolvedUrl, bestExtractedTitle);

      const isEditorial = targetFormat === "news" || targetFormat === "summary";
      const { frameworkGuide, systemRole } = getFormatInstructionBlock(
        targetFormat,
        30,
        getTimeRanges(30)
      );

      const directImgCount = oembedMeta.images.length + pageMeta.images.length;
      const earlyImageSearchPromise =
        bestExtractedTitle && directImgCount < 4
          ? searchProductImagesOnWeb(bestExtractedTitle, Math.max(2, 6 - directImgCount), isEditorial)
          : Promise.resolve<string[]>([]);

      const prompt = [
        `Hãy phân tích chính xác nội dung từ nguồn đa nền tảng (${sourcePlatform.toUpperCase()}) và tạo trọn bộ dữ liệu sản xuất video ngắn 30 giây chuyên nghiệp:`,
        `Đầu vào gốc: ${resolvedUrl}`,
        bestExtractedTitle ? `Tiêu đề / Chủ đề trích xuất: "${bestExtractedTitle}"` : "",
        oembedMeta.author || pageMeta.author
          ? `Tác giả / Nguồn / Kênh: ${oembedMeta.author || pageMeta.author}`
          : "",
        pageMeta.description ? `Mô tả nguồn: ${pageMeta.description}` : "",
        pageMeta.excerpt ? `Trích đoạn nội dung thực tế từ trang: ${pageMeta.excerpt}` : "",
        frameworkGuide,
        `QUY TẮC BẮT BUỘC VỀ NGÔN NGỮ: 100% tiêu đề (name), mô tả (description), 3 ý chính (benefits), lời thoại (dialogue) và caption PHẢI VIẾT BẰNG TIẾNG VIỆT CÓ DẤU ĐẦY ĐỦ, chuẩn chính tả. TUYỆT ĐỐI không được để tiếng Việt không dấu ngay cả khi đường dẫn URL không có dấu.`,
        `Yêu cầu dữ liệu JSON trả về (TUYỆT ĐỐI bám sát đúng chủ đề/sản phẩm được gửi):`,
        isEditorial
          ? `1. Thông tin nội dung: name (tiêu đề bản tin/tóm tắt cuốn hút có dấu đầy đủ), price (nhãn ngắn như "Bản tin 30s" hoặc "Tóm tắt 3 ý"), originalPrice (để trống ""), soldCount (ví dụ "Đang thịnh hành" hoặc "3 ý cốt lõi"), rating ("4.9"), reviewCount ("Cập nhật mới"), category (chủ đề), artVariant ("news" hoặc "summary"), description (tóm tắt bối cảnh 2 câu sắc nét), benefits (ĐÚNG 3 dữ kiện hoặc 3 ý cốt lõi quan trọng nhất).`
          : `1. Thông tin sản phẩm: name (tên chuẩn có dấu đầy đủ), price (giá VNĐ), originalPrice (giá gốc), soldCount, rating, reviewCount, category, artVariant ("fashion"|"beauty"|"tech"|"home"|"baby"|"sports"), description (2 câu sát thực tế), benefits (ĐÚNG 3 lợi ích bán hàng mạnh nhất).`,
        `2. Gợi ý cấu hình video tối ưu:`,
        `   - recommendedStyle: "${targetFormat}"`,
        `   - recommendedTone: chọn 1 trong: "Chân Thật - Gần Gũi" | "Bản Tin Chuyên Nghiệp" | "Hài Hước" | "Sang Trọng - Chuyên Nghiệp" | "Chốt Sale Mạnh Mẽ" | "Kể Chuyện Cuốn Hút"`,
        `   - recommendedVoice: "Giọng Nữ Miền Bắc" | "Giọng Nữ Miền Nam" | "Giọng Nam Miền Bắc" | "Giọng Nam Miền Nam"`,
        `   - recommendedAvatarName: chọn 1 trong 6 MC: "Linh Anh", "Minh Anh", "Thảo Nguyên", "Quốc Bảo", "Đức Huy", "Phương Chi"`,
        `3. Kịch bản ĐÚNG 4 cảnh theo đúng khung cấu trúc ở trên, lời thoại tiếng Việt có dấu tự nhiên, nhịp đọc mượt 30 giây, không lặp câu.`,
        `4. 6 nhãn ngắn mô tả 6 hình ảnh minh họa phù hợp từng cảnh, kèm caption đăng mạng xã hội và 6 hashtags phù hợp định dạng.`,
      ]
        .filter(Boolean)
        .join("\n");

      const smartScanSchema = {
        type: "object",
        properties: {
          name: { type: "string" },
          price: { type: "string" },
          originalPrice: { type: "string" },
          soldCount: { type: "string" },
          rating: { type: "string" },
          reviewCount: { type: "string" },
          category: { type: "string" },
          artVariant: { type: "string" },
          description: { type: "string" },
          benefits: { type: "array", items: { type: "string" } },
          imageLabels: { type: "array", items: { type: "string" } },
          recommendedStyle: { type: "string" },
          recommendedTone: { type: "string" },
          recommendedVoice: { type: "string" },
          recommendedAvatarName: { type: "string" },
          scenes: {
            type: "array",
            items: {
              type: "object",
              properties: {
                label: { type: "string" },
                timeRange: { type: "string" },
                dialogue: { type: "string" },
                visualNote: { type: "string" },
              },
              required: ["label", "timeRange", "dialogue", "visualNote"],
            },
          },
          caption: { type: "string" },
          hashtags: { type: "array", items: { type: "string" } },
        },
        required: [
          "name",
          "price",
          "originalPrice",
          "soldCount",
          "rating",
          "reviewCount",
          "category",
          "artVariant",
          "description",
          "benefits",
          "imageLabels",
          "recommendedStyle",
          "recommendedTone",
          "recommendedVoice",
          "recommendedAvatarName",
          "scenes",
          "caption",
          "hashtags",
        ],
      };

      const isRetryableModelError = (err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        return (
          msg.includes("429") ||
          msg.includes("503") ||
          msg.includes("RESOURCE_EXHAUSTED") ||
          msg.includes("UNAVAILABLE") ||
          msg.includes("quota") ||
          msg.includes("high demand") ||
          msg.includes("SCAN_TIMEOUT")
        );
      };

      let interaction;
      try {
        const primaryCall = ai.interactions.create({
          model: "gemini-helium",
          input: prompt,
          system_instruction: systemRole,
          generation_config: {
            thinking_level: "low",
          },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: smartScanSchema,
          },
          store: false,
        });
        const timeoutErr = new Promise<never>((_resolve, reject) => {
          setTimeout(() => reject(new Error("SCAN_TIMEOUT")), 8500);
        });
        interaction = await Promise.race([primaryCall, timeoutErr]);
      } catch (primaryErr: unknown) {
        if (!isRetryableModelError(primaryErr)) throw primaryErr;

        interaction = await ai.interactions.create({
          model: "gemini-3.5-flash-lite",
          input: prompt,
          system_instruction: systemRole,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: smartScanSchema,
          },
          store: false,
        });
      }

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "AI không trả về dữ liệu nội dung. Vui lòng thử lại." });
        return;
      }

      const jsonStr = extractJsonObject(rawText);
      const parsed = JSON.parse(jsonStr) as {
        name?: string;
        price?: string;
        originalPrice?: string;
        soldCount?: string;
        rating?: string;
        reviewCount?: string;
        category?: string;
        artVariant?: string;
        description?: string;
        benefits?: string[];
        imageLabels?: string[];
        recommendedStyle?: string;
        recommendedTone?: string;
        recommendedVoice?: string;
        recommendedAvatarName?: string;
        scenes?: Array<{
          label: string;
          timeRange: string;
          dialogue: string;
          visualNote: string;
        }>;
        caption?: string;
        hashtags?: string[];
      };

      const finalName = parsed.name?.trim() || bestExtractedTitle || "Nội dung nổi bật";

      const directRawImages = Array.from(
        new Set([...oembedMeta.images, ...pageMeta.images])
      );
      const cleanFlag = isEditorial ? "0" : "1";
      const proxiedDirectImages = directRawImages.map((u) =>
        u.startsWith("https://i.ytimg.com/")
          ? u
          : `/api/image-proxy?url=${encodeURIComponent(u)}&clean=${cleanFlag}&product=${encodeURIComponent(
              finalName
            )}`
      );

      let webImages = await earlyImageSearchPromise;
      if (proxiedDirectImages.length + webImages.length < 4 && finalName) {
        const extra = await searchProductImagesOnWeb(
          finalName,
          Math.max(2, 6 - proxiedDirectImages.length),
          isEditorial
        );
        webImages = [...webImages, ...extra];
      }
      const verifiedImageUrls = Array.from(
        new Set([...proxiedDirectImages, ...webImages])
      ).slice(0, 6);

      const allowedVariants = new Set([
        "sports",
        "tech",
        "fashion",
        "home",
        "beauty",
        "baby",
        "news",
        "summary",
      ]);
      const artVariant =
        parsed.artVariant && allowedVariants.has(parsed.artVariant)
          ? parsed.artVariant
          : isEditorial
            ? targetFormat
            : "tech";

      const allowedVoices = new Set([
        "Giọng Nữ Miền Bắc",
        "Giọng Nữ Miền Nam",
        "Giọng Nam Miền Bắc",
        "Giọng Nam Miền Nam",
      ]);
      const recommendedVoice =
        parsed.recommendedVoice && allowedVoices.has(parsed.recommendedVoice)
          ? parsed.recommendedVoice
          : "Giọng Nữ Miền Bắc";

      const allowedTones = new Set([
        "Hài Hước",
        "Chân Thật - Gần Gũi",
        "Sang Trọng - Chuyên Nghiệp",
        "Bản Tin Chuyên Nghiệp",
        "Chốt Sale Mạnh Mẽ",
        "Kể Chuyện Cuốn Hút",
      ]);
      const recommendedTone =
        parsed.recommendedTone && allowedTones.has(parsed.recommendedTone)
          ? parsed.recommendedTone
          : targetFormat === "news"
            ? "Bản Tin Chuyên Nghiệp"
            : targetFormat === "summary"
              ? "Kể Chuyện Cuốn Hút"
              : targetFormat === "sales"
                ? "Chốt Sale Mạnh Mẽ"
                : "Chân Thật - Gần Gũi";

      const benefits = Array.isArray(parsed.benefits) ? parsed.benefits : [];
      const imageLabels = Array.isArray(parsed.imageLabels) ? parsed.imageLabels : [];
      const defaultRanges = ["0-3s", "3-10s", "10-25s", "25-30s"];
      const normalizedScenes = (Array.isArray(parsed.scenes) ? parsed.scenes : [])
        .slice(0, 6)
        .map((sc, idx) => ({
          label: sc.label || `Cảnh ${idx + 1}`,
          timeRange: sc.timeRange || defaultRanges[idx] || "25-30s",
          dialogue: sc.dialogue || "",
          visualNote: sc.visualNote || "",
        }));

      res.json({
        link: trimmedInput,
        sourcePlatform,
        sourceAuthor: oembedMeta.author || pageMeta.author || undefined,
        name: finalName,
        price:
          parsed.price?.trim() ||
          (targetFormat === "news"
            ? "Bản tin nhanh"
            : targetFormat === "summary"
              ? "Tóm tắt cốt lõi"
              : "149.000đ"),
        originalPrice: isEditorial ? "" : parsed.originalPrice?.trim() || "",
        soldCount: parsed.soldCount?.trim() || (isEditorial ? "Đang thịnh hành" : "1,5k"),
        rating: parsed.rating?.trim() || "4.9",
        reviewCount: parsed.reviewCount?.trim() || (isEditorial ? "Mới nhất" : "420"),
        category:
          parsed.category?.trim() ||
          (targetFormat === "news"
            ? "Tin Tức"
            : targetFormat === "summary"
              ? "Tóm Tắt Kiến Thức"
              : "Sản Phẩm"),
        artVariant,
        description: parsed.description?.trim() || pageMeta.description || "",
        benefits: [
          benefits[0] || "Điểm nổi bật cốt lõi thu hút người xem ngay từ đầu",
          benefits[1] || "Dữ kiện và giá trị thực tế rõ ràng, dễ hiểu",
          benefits[2] || "Kết luận đáng nhớ giúp tăng tương tác và chuyển đổi",
        ],
        imageLabels: [
          imageLabels[0] || "Ảnh tiêu điểm chính",
          imageLabels[1] || "Bối cảnh & chi tiết thực tế",
          imageLabels[2] || "Điểm nhấn cốt lõi",
          imageLabels[3] || "Góc nhìn bổ trợ",
          imageLabels[4] || "Ảnh minh họa thêm",
          imageLabels[5] || "Khung hình kết thúc",
        ],
        verifiedImageUrls,
        recommendedStyle: targetFormat,
        recommendedTone,
        recommendedVoice,
        recommendedAvatarName: parsed.recommendedAvatarName?.trim() || "Linh Anh",
        scenes: normalizedScenes,
        caption: parsed.caption?.trim() || "",
        hashtags:
          Array.isArray(parsed.hashtags) && parsed.hashtags.length > 0
            ? parsed.hashtags
            : isEditorial
              ? ["#vidsale", "#tintuc", "#tomtat", "#kienthuc", "#xuhuong", "#videoai"]
              : ["#vidsale", "#affiliate", "#review", "#shopee", "#xuhuong", "#banhang"],
        sources: [],
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Không thể quét dữ liệu từ nguồn này.";
      console.error("[/api/scan-product] Error:", error);
      res.status(500).json({ error: `Lỗi quét nguồn nội dung: ${message}` });
    }
  });

  // Generate structured 4-scene multi-format script via Gemini Interactions API
  app.post("/api/generate-script", async (req: Request, res: Response) => {
    try {
      const body = req.body as GenerateScriptBody;
      if (!body || !body.productName?.trim()) {
        res.status(400).json({ error: "Vui lòng cung cấp tiêu đề hoặc tên sản phẩm để tạo kịch bản." });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: "Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.",
        });
        return;
      }

      const duration = body.duration === 45 || body.duration === 60 ? body.duration : 30;
      const ranges = getTimeRanges(duration);
      const [t1, t2, t3, t4] = ranges;
      const benefitsText = (body.benefits || [])
        .filter((b) => b.trim().length > 0)
        .join("; ");

      const { formatKey, frameworkGuide, systemRole } = getFormatInstructionBlock(
        body.style,
        duration,
        ranges
      );
      const isEditorial = formatKey === "news" || formatKey === "summary";
      const toneLabel = body.tone || "Chân Thật - Gần Gũi";

      const prompt = [
        frameworkGuide,
        `Chủ đề / Sản phẩm: ${body.productName}.`,
        body.sourcePlatform ? `Nguồn nội dung: ${body.sourcePlatform.toUpperCase()}${body.sourceAuthor ? ` (${body.sourceAuthor})` : ""}.` : "",
        !isEditorial && body.price
          ? `Giá ưu đãi: ${body.price}${body.originalPrice ? ` (Giá gốc: ${body.originalPrice})` : ""}, đã bán ${body.soldCount || "nhiều lượt"}, đánh giá ${body.rating || "4.9"} sao.`
          : "",
        `3 ý cốt lõi / lợi ích chính cần đưa vào kịch bản: ${benefitsText || "giá trị rõ ràng, dễ hiểu, đáng chú ý"}.`,
        body.description ? `Bối cảnh / mô tả chi tiết: ${body.description}.` : "",
        `Tông giọng kịch bản: ${toneLabel}.`,
        body.previousHook
          ? `YÊU CẦU LÀM MỚI KỊCH BẢN (phiên bản #${body.variationSeed || 2}): Hãy viết một góc tiếp cận MỚI HẲN và câu mở đầu (Hook) HOÀN TOÀN KHÁC với câu cũ này: "${body.previousHook.slice(
              0,
              140
            )}". Thay đổi cách dẫn dắt, từ ngữ và nhịp câu để người xem thấy rõ sự khác biệt.`
          : "",
        `Yêu cầu chất lượng biên kịch:`,
        `- Viết lời thoại tiếng Việt tự nhiên, nhịp câu sắc gọn để đọc thành tiếng thật hay, khớp hoàn hảo thời lượng ${duration} giây (~${Math.round(duration * 2.8)}–${Math.round(duration * 3.3)} từ tổng cộng).`,
        `- Không viết ký hiệu kỹ thuật thừa trong lời thoại (không ghi [nhạc], [cười], hay số cảnh bên trong dialogue).`,
        `- Kèm 1 caption hấp dẫn phù hợp định dạng và 6 hashtags tiếng Việt liên quan.`,
      ]
        .filter(Boolean)
        .join("\n");

      const scriptSchema = {
        type: "object",
        properties: {
          scenes: {
            type: "array",
            description: "Danh sách đúng 4 cảnh theo cấu trúc của định dạng video",
            items: {
              type: "object",
              properties: {
                label: { type: "string" },
                timeRange: { type: "string" },
                dialogue: { type: "string" },
                visualNote: { type: "string" },
              },
              required: ["label", "timeRange", "dialogue", "visualNote"],
            },
          },
          caption: { type: "string" },
          hashtags: {
            type: "array",
            items: { type: "string" },
          },
        },
        required: ["scenes", "caption", "hashtags"],
      };

      let interaction;
      try {
        const primaryCall = ai.interactions.create({
          model: "gemini-helium",
          input: prompt,
          system_instruction: systemRole,
          generation_config: {
            thinking_level: "low",
          },
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: scriptSchema,
          },
        });
        const timeoutErr = new Promise<never>((_resolve, reject) => {
          setTimeout(() => reject(new Error("SCRIPT_TIMEOUT")), 9000);
        });
        interaction = await Promise.race([primaryCall, timeoutErr]);
      } catch (primaryErr: unknown) {
        const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        const retryable =
          msg.includes("429") ||
          msg.includes("503") ||
          msg.includes("RESOURCE_EXHAUSTED") ||
          msg.includes("UNAVAILABLE") ||
          msg.includes("quota") ||
          msg.includes("high demand") ||
          msg.includes("SCRIPT_TIMEOUT") ||
          msg.includes("404");
        if (!retryable) throw primaryErr;

        interaction = await ai.interactions.create({
          model: "gemini-3.5-flash-lite",
          input: prompt,
          system_instruction: systemRole,
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: scriptSchema,
          },
        });
      }

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "Gemini không trả về nội dung kịch bản. Vui lòng thử lại." });
        return;
      }

      const parsed = JSON.parse(extractJsonObject(rawText)) as {
        scenes: Array<{
          label: string;
          timeRange: string;
          dialogue: string;
          visualNote: string;
        }>;
        caption: string;
        hashtags: string[];
      };

      const defaultRanges = [t1, t2, t3, t4];
      const normalizedScenes = (parsed.scenes || []).slice(0, 6).map((scene, index) => ({
        label: scene.label || `Cảnh ${index + 1}`,
        timeRange: scene.timeRange || defaultRanges[index] || `${index * 5}-${(index + 1) * 5}s`,
        dialogue: scene.dialogue || "",
        visualNote: scene.visualNote || "",
      }));

      res.json({
        scenes: normalizedScenes,
        caption: parsed.caption || "",
        hashtags:
          Array.isArray(parsed.hashtags) && parsed.hashtags.length > 0
            ? parsed.hashtags
            : isEditorial
              ? ["#vidsale", "#tintuc", "#tomtat", "#kienthuc", "#xuhuong", "#videoai"]
              : ["#vidsale", "#affiliate", "#review", "#shopee", "#xuhuong", "#banhang"],
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Không thể kết nối tới Gemini API.";
      console.error("[/api/generate-script] Error:", error);
      res.status(500).json({ error: `Lỗi tạo kịch bản AI: ${message}` });
    }
  });

  // In-memory TTS cache + Gemini TTS 429 cooldown tracker so playback never stalls
  const ttsCache = new Map<string, { audioBase64: string; mimeType: string; provider: string }>();
  let geminiTtsCooldownUntil = 0;

  const splitVietnameseTtsChunks = (input: string, maxLen = 170): string[] => {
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
    return chunks.slice(0, 6);
  };

  const synthesizeVietnameseMp3Fallback = async (
    text: string
  ): Promise<{ audioBase64: string; mimeType: string }> => {
    const chunks = splitVietnameseTtsChunks(text, 170);
    if (chunks.length === 0) {
      throw new Error("Không có nội dung để tổng hợp giọng đọc.");
    }
    const buffers = await Promise.all(
      chunks.map(async (chunk) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        try {
          const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=vi&q=${encodeURIComponent(
            chunk
          )}`;
          const resp = await fetch(url, {
            signal: controller.signal,
            headers: {
              "User-Agent":
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            },
          });
          if (!resp.ok) {
            throw new Error(`HTTP ${resp.status}`);
          }
          const arr = await resp.arrayBuffer();
          return Buffer.from(arr);
        } finally {
          clearTimeout(timer);
        }
      })
    );
    const merged = Buffer.concat(buffers);
    if (merged.byteLength < 100) {
      throw new Error("Dữ liệu âm thanh trả về rỗng.");
    }
    return {
      audioBase64: merged.toString("base64"),
      mimeType: "audio/mpeg",
    };
  };

  // Synthesize Vietnamese voiceover via Gemini 3.8 Flash Lite TTS with automatic fast Vietnamese MP3 fallback
  app.post("/api/tts", async (req: Request, res: Response) => {
    try {
      const { text, voiceLabel, speed } = req.body as {
        text?: string;
        voiceLabel?: string;
        speed?: "slow" | "normal" | "fast";
      };

      const trimmedText = text?.trim().slice(0, 480) || "";
      if (!trimmedText) {
        res.status(400).json({ error: "Thiếu nội dung lời thoại để đọc thử." });
        return;
      }

      const safeVoiceLabel = voiceLabel || "Giọng Nữ Miền Bắc";
      const safeSpeed = speed || "normal";
      const cacheKey = `${trimmedText}|${safeVoiceLabel}|${safeSpeed}`;

      const cached = ttsCache.get(cacheKey);
      if (cached) {
        res.json(cached);
        return;
      }

      const saveCache = (entry: { audioBase64: string; mimeType: string; provider: string }) => {
        if (ttsCache.size >= 120) {
          const firstKey = ttsCache.keys().next().value;
          if (firstKey) ttsCache.delete(firstKey);
        }
        ttsCache.set(cacheKey, entry);
      };

      // Attempt 1: Gemini 3.8 Flash Lite TTS (only if not in 429 cooldown and bounded to 8.5s)
      if (process.env.GEMINI_API_KEY && Date.now() >= geminiTtsCooldownUntil) {
        try {
          const { voice, style } = mapVoiceToGeminiSpeaker(safeVoiceLabel);
          const paceInstruction =
            safeSpeed === "fast"
              ? "Speak at a brisk, lively TikTok pace."
              : safeSpeed === "slow"
                ? "Speak at a calm, unhurried, clear pace."
                : "Speak at a natural conversational pace.";

          const geminiPromise = audioAi.interactions.create({
            model: "gemini-3.8-flash-lite-tts",
            input: [
              {
                type: "text",
                text: trimmedText,
                annotations: [
                  {
                    type: "speech_metadata",
                    style: `${style}. ${paceInstruction}`,
                  },
                ],
              },
            ],
            response_format: { type: "audio" },
            generation_config: {
              speech_config: [
                {
                  language: "vi-VN",
                  voice,
                },
              ],
            },
            store: false,
          });

          const timeoutErr = new Promise<never>((_resolve, reject) => {
            setTimeout(() => reject(new Error("TTS_TIMEOUT")), 3500);
          });

          const interaction = await Promise.race([geminiPromise, timeoutErr]);
          const audio = interaction.output_audio;
          if (audio?.data) {
            const payload = {
              audioBase64: audio.data,
              mimeType: audio.mime_type || "audio/wav",
              provider: "gemini-tts",
            };
            saveCache(payload);
            res.json(payload);
            return;
          }
        } catch (geminiErr: unknown) {
          const msg = geminiErr instanceof Error ? geminiErr.message : String(geminiErr);
          if (
            msg.includes("429") ||
            msg.includes("Rate limit") ||
            msg.includes("RESOURCE_EXHAUSTED") ||
            msg.includes("quota") ||
            msg.includes("TTS_TIMEOUT")
          ) {
            // Brief 3-minute cooldown on quota exhaustion or stall so preview voice switching stays instant (~1s)
            geminiTtsCooldownUntil = Date.now() + 3 * 60 * 1000;
          }
          console.warn("[/api/tts] Gemini TTS unavailable, trying neural Vietnamese voice:", msg);
        }
      }

      // Attempt 2: Voice-aware Vietnamese Neural TTS (distinct Male BV075 vs Female BV074 voices!)
      try {
        const chunks = splitVietnameseTtsChunks(trimmedText, 175);
        const neuralVoiceCode = safeVoiceLabel.includes("Nam")
          ? "BV075_streaming"
          : "BV074_streaming";
        const chunkBuffers: Buffer[] = [];
        for (const chunk of chunks) {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 6500);
          try {
            const resp = await fetch("https://ottsy.weilbyte.dev/api/generation", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ text: chunk, voice: neuralVoiceCode }),
              signal: controller.signal,
            });
            if (!resp.ok) throw new Error(`Neural TTS HTTP ${resp.status}`);
            const json = (await resp.json()) as { success?: boolean; data?: string | null };
            if (!json.success || !json.data) throw new Error("Empty neural TTS payload");
            const buf = Buffer.from(json.data, "base64");
            if (buf.byteLength < 256) throw new Error("Tiny neural TTS payload");
            chunkBuffers.push(buf);
          } finally {
            clearTimeout(timer);
          }
        }
        if (chunkBuffers.length > 0) {
          const payload = {
            audioBase64: Buffer.concat(chunkBuffers).toString("base64"),
            mimeType: "audio/mpeg",
            provider: safeVoiceLabel.includes("Nam") ? "neural-vi-male" : "neural-vi-female",
          };
          saveCache(payload);
          res.json(payload);
          return;
        }
      } catch (neuralErr: unknown) {
        const msg = neuralErr instanceof Error ? neuralErr.message : String(neuralErr);
        console.warn("[/api/tts] Neural fallback failed, switching to standard MP3:", msg);
      }

      // Attempt 3: Ultra-fast Vietnamese MP3 safety net (~0.2s)
      const fallbackAudio = await synthesizeVietnameseMp3Fallback(trimmedText);
      const payload = {
        ...fallbackAudio,
        provider: "vidsale-vi-tts",
      };
      saveCache(payload);
      res.json(payload);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Lỗi tạo giọng đọc AI.";
      console.error("[/api/tts] Error:", error);
      res.status(500).json({ error: `Lỗi giọng đọc AI: ${message}` });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*splat}", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`VidSale server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
