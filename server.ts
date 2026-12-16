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

interface GenerateScriptBody {
  productName: string;
  price: string;
  originalPrice?: string;
  soldCount: string;
  rating: string;
  reviewCount?: string;
  description?: string;
  benefits: string[];
  style?: "review" | "unbox";
  duration?: 30 | 45 | 60;
  tone?: string;
  avatarName?: string;
  voiceLabel?: string;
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

function decodeProductNameFromUrl(rawUrl: string): string | null {
  try {
    const parsed = new URL(rawUrl);
    const decodedPath = decodeURIComponent(parsed.pathname);
    // Shopee classic pattern: /Product-Name-Here-i.12345.67890
    const shopeeMatch = decodedPath.match(/^\/(.+?)-i\.\d+\.\d+\/?$/i);
    if (shopeeMatch && shopeeMatch[1]) {
      return shopeeMatch[1].replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
    }
    // Generic slug fallback (ignore pure IDs like /product/123/456)
    const segments = decodedPath.split("/").filter(Boolean);
    const meaningful = segments.find(
      (seg) => seg.length > 8 && !/^\d+$/.test(seg) && seg !== "product" && seg !== "view"
    );
    if (meaningful) {
      return meaningful
        .replace(/-i\.\d+\.\d+$/i, "")
        .replace(/[-_]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    }
    return null;
  } catch {
    return null;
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

async function extractImagesFromProductPage(rawUrl: string, limit = 6): Promise<string[]> {
  if (!isSafeExternalHttpsUrl(rawUrl)) return [];
  // Direct image link supplied by user
  if (/\.(jpe?g|png|webp|avif)(\?.*)?$/i.test(rawUrl)) {
    const ok = await verifyCrispImageUrl(rawUrl);
    return ok ? [rawUrl] : [];
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3800);
  try {
    const resp = await fetch(rawUrl, {
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
      },
    });
    if (!resp.ok) return [];
    const ct = (resp.headers.get("content-type") || "").toLowerCase();
    if (ct.startsWith("image/") && !ct.includes("svg")) {
      return [rawUrl];
    }
    if (!ct.includes("text/html")) return [];

    const html = (await resp.text()).slice(0, 450_000);
    const baseUrl = resp.url || rawUrl;
    const candidates: string[] = [];
    const seen = new Set<string>();

    const pushCandidate = (maybeUrl?: string | null) => {
      if (!maybeUrl) return;
      const cleaned = maybeUrl.trim().replace(/&amp;/g, "&");
      if (!cleaned || cleaned.startsWith("data:")) return;
      try {
        const abs = new URL(cleaned, baseUrl).href;
        const lower = abs.toLowerCase();
        if (
          !isSafeExternalHttpsUrl(abs) ||
          seen.has(abs) ||
          lower.endsWith(".svg") ||
          lower.endsWith(".gif") ||
          lower.includes("favicon") ||
          lower.includes("logo") ||
          lower.includes("avatar") ||
          lower.includes("sprite") ||
          lower.includes("placeholder") ||
          lower.includes("digicert")
        ) {
          return;
        }
        seen.add(abs);
        candidates.push(abs);
      } catch {
        // ignore invalid relative URL
      }
    };

    // 1. OpenGraph & Twitter meta images
    const metaMatches = [
      ...html.matchAll(
        /<meta[^>]+(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image)["'][^>]+content=["']([^"']+)["']/gi
      ),
      ...html.matchAll(
        /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image)["']/gi
      ),
    ];
    for (const m of metaMatches) pushCandidate(m[1]);

    // 2. JSON-LD Product schema images
    const ldBlocks = [
      ...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi),
    ];
    for (const block of ldBlocks) {
      try {
        const parsed = JSON.parse(block[1].trim());
        const nodes = Array.isArray(parsed) ? parsed : [parsed];
        for (const node of nodes) {
          const imgField = node?.image || node?.images;
          if (typeof imgField === "string") pushCandidate(imgField);
          else if (Array.isArray(imgField)) {
            for (const entry of imgField) {
              if (typeof entry === "string") pushCandidate(entry);
              else if (entry && typeof entry.url === "string") pushCandidate(entry.url);
            }
          } else if (imgField && typeof imgField.url === "string") {
            pushCandidate(imgField.url);
          }
        }
      } catch {
        // ignore malformed JSON-LD
      }
    }

    // 3. High-res product <img> tags
    const imgTags = [
      ...html.matchAll(/<img[^>]+(?:data-src|data-lazy-src|src)=["'](https?:\/\/[^"']+)["']/gi),
    ];
    for (const m of imgTags) {
      pushCandidate(m[1]);
      if (candidates.length >= 14) break;
    }

    if (candidates.length === 0) return [];

    const checks = await Promise.all(
      candidates.slice(0, 12).map(async (url) => ({
        url,
        ok: await verifyCrispImageUrl(url),
      }))
    );
    return checks
      .filter((c) => c.ok)
      .map((c) => c.url)
      .slice(0, limit);
  } catch {
    return [];
  } finally {
    clearTimeout(timer);
  }
}

async function searchProductImagesOnWeb(productQuery: string, limit = 6): Promise<string[]> {
  const cleanQuery = productQuery.trim();
  if (!cleanQuery) return [];

  const verifiedRaw: string[] = [];
  const seenRaw = new Set<string>();

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 5500);
  try {
    // Search exact product name on Bing Images without wallpaper-only filter so real 800x800+ e-commerce photos rank first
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
      // Extract high-res murl candidates from Bing image results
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

  // Top up with crisp 800x800 Bing CDN product images if HTML search yielded fewer than `limit`
  if (verifiedRaw.length < limit) {
    const angles = ["", "ảnh thật", "chính hãng", "review", "cận cảnh", "thực tế", "chi tiết", "shopee"];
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

  return verifiedRaw
    .slice(0, limit)
    .map(
      (u) =>
        `/api/image-proxy?url=${encodeURIComponent(u)}&clean=1&product=${encodeURIComponent(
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

  // On-demand internet product image search when user updates product name
  app.post("/api/search-images", async (req: Request, res: Response) => {
    try {
      const { query } = req.body as { query?: string };
      if (!query?.trim()) {
        res.status(400).json({ error: "Vui lòng nhập tên sản phẩm để tìm ảnh." });
        return;
      }
      const images = await searchProductImagesOnWeb(query.trim(), 6);
      res.json({ images });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Lỗi tìm ảnh sản phẩm.";
      res.status(500).json({ error: message });
    }
  });

  // Smart All-in-One AI Product Scanner:
  // 1) Decodes Shopee/TikTok Shop URL
  // 2) Searches verified crisp product photos on the internet in parallel
  // 3) Generates accurate product details + recommended style/avatar/voice + ready 4-scene script + caption!
  app.post("/api/scan-product", async (req: Request, res: Response) => {
    try {
      const { url } = req.body as { url?: string };
      const trimmedUrl = url?.trim() || "";
      if (!trimmedUrl) {
        res.status(400).json({ error: "Vui lòng dán đường dẫn sản phẩm Shopee hoặc TikTok Shop." });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: "Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.",
        });
        return;
      }

      const resolvedUrl = await resolveShortUrl(trimmedUrl);
      const decodedTitle = decodeProductNameFromUrl(resolvedUrl) || decodeProductNameFromUrl(trimmedUrl);

      // Extract real photos directly from the supplied URL + search Internet in parallel!
      const directPageImagesPromise = extractImagesFromProductPage(resolvedUrl, 6);
      const earlyImageSearchPromise = decodedTitle
        ? searchProductImagesOnWeb(decodedTitle, 6)
        : Promise.resolve<string[]>([]);

      const prompt = [
        `Hãy phân tích chính xác sản phẩm thương mại điện tử Việt Nam từ đường dẫn sau và chuẩn bị trọn bộ dữ liệu tạo video Affiliate 30 giây sẵn sàng để người dùng duyệt ngay:`,
        `URL: ${resolvedUrl}`,
        decodedTitle ? `Tên sản phẩm trích từ đường dẫn: "${decodedTitle}"` : "",
        `Yêu cầu trả về chính xác đúng sản phẩm này (TUYỆT ĐỐI KHÔNG đổi sang sản phẩm khác):`,
        `1. Thông tin sản phẩm thực tế tại thị trường Việt Nam: tên chuẩn, giá bán (VNĐ), giá gốc, lượt đã bán ước lượng, điểm sao, số đánh giá, danh mục, mô tả ngắn gọn 2 câu, và 3 lợi ích bán hàng sát thực tế.`,
        `2. Gợi ý cấu hình video phù hợp nhất với ngành hàng sản phẩm:`,
        `   - recommendedStyle: "review" hoặc "unbox"`,
        `   - recommendedTone: "Hài Hước" hoặc "Chân Thật - Gần Gũi" hoặc "Sang Trọng - Chuyên Nghiệp"`,
        `   - recommendedVoice: "Giọng Nữ Miền Bắc" | "Giọng Nữ Miền Nam" | "Giọng Nam Miền Bắc" | "Giọng Nam Miền Nam"`,
        `   - recommendedAvatarName: chọn 1 trong 6 MC phù hợp nhất: "Linh Anh", "Minh Anh", "Thảo Nguyên", "Quốc Bảo", "Đức Huy", "Phương Chi"`,
        `3. Kịch bản video 30 giây gồm ĐÚNG 4 cảnh (Cảnh 1 0-3s HOOK, Cảnh 2 3-10s VẤN ĐỀ, Cảnh 3 10-25s GIẢI PHÁP + 3 LỢI ÍCH, Cảnh 4 25-30s CTA kêu gọi bấm giỏ hàng góc trái), lời thoại tiếng Việt gần gũi tự nhiên, không nói quá công dụng.`,
        `4. 6 nhãn ngắn mô tả 6 góc ảnh sản phẩm phù hợp với kịch bản, kèm caption đăng TikTok/Shopee Video và hashtags (có #vidsale #affiliate #review #shopee #xuhuong #kiemtienonline).`,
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
        // Attempt 1: Gemini 4 Hydrogen structured JSON (bounded to 5.5s for snappy UX)
        const primaryCall = ai.interactions.create({
          model: "gemini-4-hydrogen",
          input: prompt,
          system_instruction:
            "Bạn là chuyên gia phân tích sản phẩm và biên kịch Affiliate TikTok Shop / Shopee hàng đầu Việt Nam. Trả về đúng JSON schema, thông tin trung thực theo đúng sản phẩm được gửi.",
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
          setTimeout(() => reject(new Error("SCAN_TIMEOUT")), 5500);
        });
        interaction = await Promise.race([primaryCall, timeoutErr]);
      } catch (primaryErr: unknown) {
        if (!isRetryableModelError(primaryErr)) throw primaryErr;

        // Attempt 2: Fast, high-availability Gemini 3.5 Flash Lite structured JSON
        interaction = await ai.interactions.create({
          model: "gemini-3.5-flash-lite",
          input: prompt,
          system_instruction:
            "Bạn là chuyên gia phân tích sản phẩm và biên kịch Affiliate TikTok Shop / Shopee hàng đầu Việt Nam. Trả về đúng JSON schema, thông tin trung thực theo đúng sản phẩm được gửi.",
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
        res.status(502).json({ error: "AI không trả về dữ liệu sản phẩm. Vui lòng thử lại." });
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

      const finalName = parsed.name?.trim() || decodedTitle || "Sản phẩm Shopee";

      // Merge images extracted directly from the supplied URL + Internet search photos (up to 6 crisp photos)
      const [directRawImages, earlyWebImages] = await Promise.all([
        directPageImagesPromise,
        earlyImageSearchPromise,
      ]);
      const proxiedDirectImages = directRawImages.map(
        (u) =>
          `/api/image-proxy?url=${encodeURIComponent(u)}&clean=1&product=${encodeURIComponent(
            finalName
          )}`
      );
      let webImages = earlyWebImages;
      if (proxiedDirectImages.length + webImages.length < 6 && finalName) {
        webImages = await searchProductImagesOnWeb(finalName, 6);
      }
      const verifiedImageUrls = Array.from(
        new Set([...proxiedDirectImages, ...webImages])
      ).slice(0, 6);

      const allowedVariants = new Set(["sports", "tech", "fashion", "home", "beauty", "baby"]);
      const artVariant =
        parsed.artVariant && allowedVariants.has(parsed.artVariant) ? parsed.artVariant : "tech";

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
      ]);
      const recommendedTone =
        parsed.recommendedTone && allowedTones.has(parsed.recommendedTone)
          ? parsed.recommendedTone
          : "Chân Thật - Gần Gũi";

      const recommendedStyle = parsed.recommendedStyle === "unbox" ? "unbox" : "review";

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
        link: trimmedUrl,
        name: finalName,
        price: parsed.price?.trim() || "149.000đ",
        originalPrice: parsed.originalPrice?.trim() || "",
        soldCount: parsed.soldCount?.trim() || "1,5k",
        rating: parsed.rating?.trim() || "4.9",
        reviewCount: parsed.reviewCount?.trim() || "420",
        category: parsed.category?.trim() || "Phụ Kiện",
        artVariant,
        description: parsed.description?.trim() || "",
        benefits: [
          benefits[0] || "Thiết kế tiện lợi, chất liệu bền đẹp sử dụng hằng ngày",
          benefits[1] || "Hoàn thiện chắc chắn, mang lại trải nghiệm thoải mái",
          benefits[2] || "Mức giá hợp lý, dễ chốt đơn trên Shopee & TikTok Shop",
        ],
        imageLabels: [
          imageLabels[0] || "Góc ảnh tổng thể sản phẩm",
          imageLabels[1] || "Cận cảnh chất liệu & chi tiết",
          imageLabels[2] || "Trải nghiệm sử dụng thực tế",
          imageLabels[3] || "Tính năng nổi bật chính",
          imageLabels[4] || "Kích thước & khả năng tương thích",
          imageLabels[5] || "Đóng gói & phụ kiện đi kèm",
        ],
        verifiedImageUrls,
        recommendedStyle,
        recommendedTone,
        recommendedVoice,
        recommendedAvatarName: parsed.recommendedAvatarName?.trim() || "Linh Anh",
        scenes: normalizedScenes,
        caption: parsed.caption?.trim() || "",
        hashtags:
          Array.isArray(parsed.hashtags) && parsed.hashtags.length > 0
            ? parsed.hashtags
            : ["#vidsale", "#affiliate", "#review", "#shopee", "#xuhuong", "#kiemtienonline"],
        sources: [],
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Không thể quét sản phẩm từ link này.";
      console.error("[/api/scan-product] Error:", error);
      res.status(500).json({ error: `Lỗi quét link sản phẩm: ${message}` });
    }
  });

  // Generate structured 4-scene VidSale affiliate script via Gemini Interactions API
  app.post("/api/generate-script", async (req: Request, res: Response) => {
    try {
      const body = req.body as GenerateScriptBody;
      if (!body || !body.productName?.trim()) {
        res.status(400).json({ error: "Vui lòng cung cấp tên sản phẩm để tạo kịch bản." });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: "Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.",
        });
        return;
      }

      const duration = body.duration === 45 || body.duration === 60 ? body.duration : 30;
      const [t1, t2, t3, t4] = getTimeRanges(duration);
      const benefitsText = (body.benefits || [])
        .filter((b) => b.trim().length > 0)
        .join("; ");
      const styleLabel =
        body.style === "unbox"
          ? "Mở hộp (Unbox): cầm sản phẩm trên tay, quay cận cảnh bao bì và chất liệu thực tế"
          : "Review Thật: đóng vai người đã mua và sử dụng thực tế, chia sẻ chân thật, dễ ra đơn";
      const toneLabel = body.tone || "Chân Thật - Gần Gũi";

      const prompt = [
        `Bạn là chuyên gia viết kịch bản Affiliate. Viết kịch bản video ${duration} giây cho sản phẩm ${body.productName}, giá ${body.price || "ưu đãi"}, đã bán ${body.soldCount || "nhiều lượt"}, đánh giá ${body.rating || "4.8"} sao, 3 lợi ích: ${benefitsText || "chất lượng tốt, giá hợp lý, dễ sử dụng"}.`,
        `Cấu trúc bắt buộc 4 cảnh: Cảnh 1 (${t1}) HOOK + Cảnh 2 (${t2}) VẤN ĐỀ + Cảnh 3 (${t3}) GIẢI PHÁP & 3 LỢI ÍCH (có nhắc khéo số đã bán ${body.soldCount} và đánh giá ${body.rating} sao) + Cảnh 4 (${t4}) CTA kêu gọi bấm vào giỏ hàng màu vàng góc trái màn hình.`,
        `Phong cách video: ${styleLabel}.`,
        `Tông giọng kịch bản: ${toneLabel}.`,
        body.description ? `Mô tả thêm về sản phẩm: ${body.description}.` : "",
        `Văn phong gần gũi, tiếng Việt tự nhiên như TikToker Việt Nam thật sự nói chuyện, ngắn gọn dễ đọc thành tiếng, không nói quá công dụng, không vi phạm chính sách sàn.`,
        `Ngoài 4 cảnh kịch bản, hãy viết thêm 1 caption đăng TikTok/Shopee Video hấp dẫn gồm tiêu đề + 3 lợi ích + CTA ngắn, và danh sách hashtag có chứa #vidsale #affiliate #review #shopee #xuhuong #kiemtienonline.`,
      ]
        .filter(Boolean)
        .join("\n");

      const scriptSchema = {
        type: "object",
        properties: {
          scenes: {
            type: "array",
            description: "Danh sách đúng 4 cảnh theo cấu trúc Hook, Vấn đề, Giải pháp + 3 lợi ích, CTA",
            items: {
              type: "object",
              properties: {
                label: {
                  type: "string",
                  description: "Tên cảnh ngắn gọn, ví dụ: HOOK, VẤN ĐỀ, GIẢI PHÁP + 3 LỢI ÍCH, CTA",
                },
                timeRange: {
                  type: "string",
                  description: "Khoảng thời gian cảnh, ví dụ: 0-3s",
                },
                dialogue: {
                  type: "string",
                  description: "Lời thoại tiếng Việt đọc lên trong cảnh này",
                },
                visualNote: {
                  type: "string",
                  description: "Gợi ý góc quay hoặc hành động minh họa ngắn gọn",
                },
              },
              required: ["label", "timeRange", "dialogue", "visualNote"],
            },
          },
          caption: {
            type: "string",
            description: "Caption đăng video gồm tiêu đề, 3 lợi ích chính và lời kêu gọi bấm giỏ hàng",
          },
          hashtags: {
            type: "array",
            items: { type: "string" },
            description: "Danh sách hashtag bắt đầu bằng #",
          },
        },
        required: ["scenes", "caption", "hashtags"],
      };

      const scriptSystemInstruction =
        "Bạn là chuyên gia sáng tạo nội dung TikTok Shop & Shopee Video Affiliate hàng đầu Việt Nam. Luôn trả về đúng định dạng JSON theo schema yêu cầu, lời thoại tiếng Việt tự nhiên, chân thật, đúng thời lượng từng cảnh, không phóng đại công dụng.";

      let interaction;
      try {
        interaction = await ai.interactions.create({
          model: "gemini-4-hydrogen",
          input: prompt,
          system_instruction: scriptSystemInstruction,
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
      } catch (primaryErr: unknown) {
        const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        const retryable =
          msg.includes("429") ||
          msg.includes("503") ||
          msg.includes("RESOURCE_EXHAUSTED") ||
          msg.includes("UNAVAILABLE") ||
          msg.includes("quota") ||
          msg.includes("high demand");
        if (!retryable) throw primaryErr;

        interaction = await ai.interactions.create({
          model: "gemini-3.5-flash-lite",
          input: prompt,
          system_instruction: scriptSystemInstruction,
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

      const parsed = JSON.parse(rawText) as {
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
            : ["#vidsale", "#affiliate", "#review", "#shopee", "#xuhuong", "#kiemtienonline"],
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

      // Attempt 1: Gemini 3.8 Flash Lite TTS (only if not in 429 cooldown and bounded to 4.5s)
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
            setTimeout(() => reject(new Error("TTS_TIMEOUT")), 4500);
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
            // Pause Gemini TTS retries for 15 minutes when free-tier quota or upstream stall occurs
            geminiTtsCooldownUntil = Date.now() + 15 * 60 * 1000;
          }
          console.warn("[/api/tts] Gemini TTS unavailable, switching to fast Vietnamese fallback:", msg);
        }
      }

      // Attempt 2: Ultra-fast Vietnamese MP3 synthesis fallback (~0.2s) so preview & video export always have crisp voice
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
