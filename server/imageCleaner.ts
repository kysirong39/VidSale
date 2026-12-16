import { GoogleGenAI } from "@google/genai";
import sharp from "sharp";

interface SellerOverlayBox {
  box_2d: [number, number, number, number]; // [ymin, xmin, ymax, xmax] normalized 0..1000
  kind: "seller_logo" | "website_url" | "hotline" | "marketplace_badge" | "promo_banner";
  label?: string;
  isEdgeStrip?: boolean;
}

interface VisionDetectionResult {
  sellerOverlays: SellerOverlayBox[];
  preservedProductBrand?: string;
  hasHeavyCenterWatermark?: boolean;
}

export interface CleanedImageResult {
  buffer: Buffer;
  contentType: string;
  removedCount: number;
  removedLabels: string[];
  preservedBrand: string;
  wasCleaned: boolean;
}

// In-memory LRU cache so cleaned images serve in <2ms on replay & HD video export
const cleanedImageCache = new Map<string, CleanedImageResult>();
const inflightCleanRequests = new Map<string, Promise<CleanedImageResult>>();
const MAX_CACHE_ENTRIES = 80;

export function getCachedCleanedImage(
  sourceUrl: string,
  productName = ""
): CleanedImageResult | undefined {
  const cacheKey = `${sourceUrl}|${productName.trim().toLowerCase()}`;
  return cleanedImageCache.get(cacheKey);
}

// Concurrency limiter so parallel gallery image loads don't burst Gemini rate limits
let activeVisionJobs = 0;
const MAX_CONCURRENT_VISION = 3;
const visionQueue: Array<() => void> = [];

async function withVisionSlot<T>(fn: () => Promise<T>): Promise<T> {
  if (activeVisionJobs >= MAX_CONCURRENT_VISION) {
    await new Promise<void>((resolve) => visionQueue.push(resolve));
  }
  activeVisionJobs++;
  try {
    return await fn();
  } finally {
    activeVisionJobs--;
    const next = visionQueue.shift();
    if (next) next();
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

async function detectSellerOverlaysWithGemini(
  ai: GoogleGenAI,
  thumbBuffer: Buffer,
  sourceHost: string,
  productName: string
): Promise<VisionDetectionResult> {
  const base64Thumb = thumbBuffer.toString("base64");

  const prompt = [
    `Analyze this e-commerce product image downloaded from "${sourceHost}"${
      productName ? ` for product: "${productName}"` : ""
    }.`,
    `Your job is to locate ONLY third-party seller / retailer / source-website logos, watermarks, contact bars, and marketplace promo badges that MUST BE REMOVED, while STRICTLY PRESERVING the product's own brand logo.`,
    ``,
    `INCLUDE in sellerOverlays (MUST REMOVE):`,
    `1. Third-party seller, shop, distributor, reseller, or store logos/watermarks stamped on the image (e.g., "Cát Minh Medical", "Y Tế Lộc", "Xuân Vũ Audio", "Chiaki", "Minh Tuấn", shop emblems, retailer names that are NOT the product's own brand).`,
    `2. Website URLs, domain names (.vn, .com, www., shopee.vn), hotline phone numbers (09..., 1900..., Zalo), social handles, or store contact strips (even if the URL mentions the brand, remove the URL/hotline text itself).`,
    `3. Marketplace frames, corner stickers, warranty/trust badges, or promotional banners (Shopee, Shopee Mall, Lazada, Tiki, FREESHIP, HOÀN XU, "BẢO HÀNH THEO NSX", "SẢN PHẨM CHÍNH HÃNG", "1 ĐỔI 1", "GIẢM GIÁ", "QUÀ TẶNG").`,
    ``,
    `DO NOT INCLUDE in sellerOverlays (MUST KEEP 100% UNTOUCHED):`,
    `1. The product's own official brand logo / wordmark — BOTH when printed/stitched/embossed physically ON the product AND when shown as a clean standalone product brand logo without any shop/website/hotline info (for example, for product "${
      productName || "the product"
    }", do NOT remove the product's own brand mark such as "GOODFIT", "Marshall", "Sony", "Nike", etc.).`,
    `2. Any part of the product body or model wearing/holding the product.`,
    ``,
    `Return exact tight bounding boxes [ymin, xmin, ymax, xmax] scaled 0 to 1000. If the image has NO seller/reseller/source-website logos or promo badges, return an empty sellerOverlays array [].`,
  ].join("\n");

  const schema = {
    type: "object",
    properties: {
      sellerOverlays: {
        type: "array",
        description:
          "Bounding boxes of third-party seller/shop/source logos, website URLs, hotlines, or marketplace promo badges to erase. NEVER include the product's own brand logo.",
        items: {
          type: "object",
          properties: {
            box_2d: {
              type: "array",
              items: { type: "integer" },
              description: "[ymin, xmin, ymax, xmax] normalized 0 to 1000",
            },
            kind: {
              type: "string",
              enum: [
                "seller_logo",
                "website_url",
                "hotline",
                "marketplace_badge",
                "promo_banner",
              ],
            },
            label: { type: "string" },
            isEdgeStrip: {
              type: "boolean",
              description: "True only if it is a full-width top or bottom border strip",
            },
          },
          required: ["box_2d", "kind"],
        },
      },
      preservedProductBrand: {
        type: "string",
        description: "The product brand name kept intact, if visible",
      },
      hasHeavyCenterWatermark: { type: "boolean" },
    },
    required: ["sellerOverlays"],
  };

  const inputBlocks = [
    {
      type: "image" as const,
      mime_type: "image/jpeg",
      data: base64Thumb,
    },
    {
      type: "text" as const,
      text: prompt,
    },
  ];

  const isRetryable = (err: unknown) => {
    const msg = err instanceof Error ? err.message : String(err);
    return (
      msg.includes("429") ||
      msg.includes("503") ||
      msg.includes("RESOURCE_EXHAUSTED") ||
      msg.includes("UNAVAILABLE") ||
      msg.includes("quota") ||
      msg.includes("high demand") ||
      msg.includes("VISION_TIMEOUT")
    );
  };

  let interaction;
  try {
    // Use Gemini 3.5 Flash Lite first for ~1.5s vision bounding-box detection
    const primary = ai.interactions.create({
      model: "gemini-3.5-flash-lite",
      input: inputBlocks,
      system_instruction:
        "You are a precision e-commerce visual QA detector. Detect ONLY third-party seller/reseller/source logos, website URLs, hotlines, and marketplace promo badges. NEVER mark the product's own brand logo.",
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema,
      },
      store: false,
    });
    const timeout = new Promise<never>((_resolve, reject) => {
      setTimeout(() => reject(new Error("VISION_TIMEOUT")), 6500);
    });
    interaction = await Promise.race([primary, timeout]);
  } catch (err: unknown) {
    if (!isRetryable(err)) throw err;
    interaction = await ai.interactions.create({
      model: "gemini-4-hydrogen",
      input: inputBlocks,
      system_instruction:
        "You are a precision e-commerce visual QA detector. Detect ONLY third-party seller/reseller/source logos, website URLs, hotlines, and marketplace promo badges. NEVER mark the product's own brand logo.",
      generation_config: {
        thinking_level: "low",
      },
      response_format: {
        type: "text",
        mime_type: "application/json",
        schema,
      },
      store: false,
    });
  }

  const rawText = interaction.output_text?.trim();
  if (!rawText) return { sellerOverlays: [] };

  const parsed = JSON.parse(extractJsonObject(rawText)) as Partial<VisionDetectionResult>;
  const validOverlays = Array.isArray(parsed.sellerOverlays)
    ? parsed.sellerOverlays.filter(
        (item): item is SellerOverlayBox =>
          Array.isArray(item?.box_2d) &&
          item.box_2d.length === 4 &&
          item.box_2d.every((n) => typeof n === "number" && Number.isFinite(n))
      )
    : [];

  return {
    sellerOverlays: validOverlays,
    preservedProductBrand: parsed.preservedProductBrand || "",
    hasHeavyCenterWatermark: Boolean(parsed.hasHeavyCenterWatermark),
  };
}

interface PixelRect {
  x1: number;
  y1: number;
  x2: number;
  y2: number;
}

/**
 * Cleanly inpaints masked seller-logo regions on a raw RGB buffer using
 * 4-directional inverse-distance boundary initialization + Gauss-Seidel harmonic diffusion.
 * Preserves 100% of pixels outside the seller-logo boxes (zero loss of product sharpness or brand logo).
 */
function inpaintMaskedRectsRgb(
  data: Uint8Array,
  width: number,
  height: number,
  rects: PixelRect[]
): void {
  if (rects.length === 0) return;

  const totalPixels = width * height;
  const mask = new Uint8Array(totalPixels);
  let minMaskX = width;
  let minMaskY = height;
  let maxMaskX = 0;
  let maxMaskY = 0;

  for (const r of rects) {
    const x1 = Math.max(0, Math.min(width - 1, r.x1));
    const y1 = Math.max(0, Math.min(height - 1, r.y1));
    const x2 = Math.max(0, Math.min(width - 1, r.x2));
    const y2 = Math.max(0, Math.min(height - 1, r.y2));
    if (x2 <= x1 || y2 <= y1) continue;

    if (x1 < minMaskX) minMaskX = x1;
    if (y1 < minMaskY) minMaskY = y1;
    if (x2 > maxMaskX) maxMaskX = x2;
    if (y2 > maxMaskY) maxMaskY = y2;

    for (let y = y1; y <= y2; y++) {
      const rowOffset = y * width;
      for (let x = x1; x <= x2; x++) {
        mask[rowOffset + x] = 1;
      }
    }
  }

  if (maxMaskX <= minMaskX || maxMaskY <= minMaskY) return;

  // Step 1: Collect clean boundary pixels for each individual rect and initialize masked pixels
  // via inverse-distance weighted interpolation from nearest unmasked pixels in 4 cardinal directions.
  const maskedIndices: number[] = [];

  for (const r of rects) {
    const x1 = Math.max(0, Math.min(width - 1, r.x1));
    const y1 = Math.max(0, Math.min(height - 1, r.y1));
    const x2 = Math.max(0, Math.min(width - 1, r.x2));
    const y2 = Math.max(0, Math.min(height - 1, r.y2));
    if (x2 <= x1 || y2 <= y1) continue;

    // Sample clean perimeter color fallback (for corners where only 2 sides have clean borders)
    let fallbackR = 0;
    let fallbackG = 0;
    let fallbackB = 0;
    let fallbackCount = 0;

    const sampleClean = (sx: number, sy: number) => {
      if (sx < 0 || sx >= width || sy < 0 || sy >= height) return;
      const idx = sy * width + sx;
      if (mask[idx] === 1) return;
      const off = idx * 3;
      fallbackR += data[off];
      fallbackG += data[off + 1];
      fallbackB += data[off + 2];
      fallbackCount++;
    };

    for (let x = x1; x <= x2; x += 2) {
      sampleClean(x, y1 - 2);
      sampleClean(x, y2 + 2);
    }
    for (let y = y1; y <= y2; y += 2) {
      sampleClean(x1 - 2, y);
      sampleClean(x2 + 2, y);
    }

    const avgR = fallbackCount > 0 ? fallbackR / fallbackCount : 245;
    const avgG = fallbackCount > 0 ? fallbackG / fallbackCount : 245;
    const avgB = fallbackCount > 0 ? fallbackB / fallbackCount : 245;

    for (let y = y1; y <= y2; y++) {
      for (let x = x1; x <= x2; x++) {
        const idx = y * width + x;
        if (mask[idx] !== 1) continue;
        maskedIndices.push(idx);

        // Find nearest clean boundary pixels on left, right, top, bottom
        let wr = 0;
        let wg = 0;
        let wb = 0;
        let wSum = 0;

        const addNeighbor = (nx: number, ny: number, dist: number) => {
          if (nx < 0 || nx >= width || ny < 0 || ny >= height) return;
          const nIdx = ny * width + nx;
          if (mask[nIdx] === 1) return;
          const weight = 1 / Math.max(1, dist * dist);
          const nOff = nIdx * 3;
          wr += data[nOff] * weight;
          wg += data[nOff + 1] * weight;
          wb += data[nOff + 2] * weight;
          wSum += weight;
        };

        // Top clean border
        if (y1 - 1 >= 0) addNeighbor(x, y1 - 1, y - (y1 - 1));
        // Bottom clean border
        if (y2 + 1 < height) addNeighbor(x, y2 + 1, y2 + 1 - y);
        // Left clean border
        if (x1 - 1 >= 0) addNeighbor(x1 - 1, y, x - (x1 - 1));
        // Right clean border
        if (x2 + 1 < width) addNeighbor(x2 + 1, y, x2 + 1 - x);

        const off = idx * 3;
        if (wSum > 0) {
          data[off] = Math.round(wr / wSum);
          data[off + 1] = Math.round(wg / wSum);
          data[off + 2] = Math.round(wb / wSum);
        } else {
          data[off] = Math.round(avgR);
          data[off + 1] = Math.round(avgG);
          data[off + 2] = Math.round(avgB);
        }
      }
    }
  }

  // Step 2: Run 20 passes of Gauss-Seidel harmonic diffusion ONLY on masked pixels
  // for seamless, invisible transitions with zero rectangular artifacts
  const uniqueMasked = Array.from(new Set(maskedIndices));
  const iterations = 20;
  for (let iter = 0; iter < iterations; iter++) {
    for (let i = 0; i < uniqueMasked.length; i++) {
      const idx = uniqueMasked[i];
      const y = Math.floor(idx / width);
      const x = idx - y * width;

      let rSum = 0;
      let gSum = 0;
      let bSum = 0;
      let count = 0;

      if (x > 0) {
        const o = (idx - 1) * 3;
        rSum += data[o];
        gSum += data[o + 1];
        bSum += data[o + 2];
        count++;
      }
      if (x < width - 1) {
        const o = (idx + 1) * 3;
        rSum += data[o];
        gSum += data[o + 1];
        bSum += data[o + 2];
        count++;
      }
      if (y > 0) {
        const o = (idx - width) * 3;
        rSum += data[o];
        gSum += data[o + 1];
        bSum += data[o + 2];
        count++;
      }
      if (y < height - 1) {
        const o = (idx + width) * 3;
        rSum += data[o];
        gSum += data[o + 1];
        bSum += data[o + 2];
        count++;
      }

      if (count > 0) {
        const o = idx * 3;
        data[o] = Math.round(rSum / count);
        data[o + 1] = Math.round(gSum / count);
        data[o + 2] = Math.round(bSum / count);
      }
    }
  }
}

export async function cleanInternetProductImage(params: {
  ai: GoogleGenAI;
  sourceUrl: string;
  rawBuffer: Buffer;
  originalContentType: string;
  productName?: string;
}): Promise<CleanedImageResult> {
  const { ai, sourceUrl, rawBuffer, originalContentType, productName = "" } = params;
  const cacheKey = `${sourceUrl}|${productName.trim().toLowerCase()}`;

  const cached = cleanedImageCache.get(cacheKey);
  if (cached) return cached;

  const inflight = inflightCleanRequests.get(cacheKey);
  if (inflight) return inflight;

  const job = (async (): Promise<CleanedImageResult> => {
    const passthrough: CleanedImageResult = {
      buffer: rawBuffer,
      contentType: originalContentType || "image/jpeg",
      removedCount: 0,
      removedLabels: [],
      preservedBrand: "",
      wasCleaned: false,
    };

    if (!process.env.GEMINI_API_KEY) {
      return passthrough;
    }

    let sourceHost = "";
    try {
      sourceHost = new URL(sourceUrl).hostname;
    } catch {
      sourceHost = "internet";
    }

    try {
      // Inspect full image metadata and build fast 640px JPEG thumbnail for Gemini Vision
      const baseSharp = sharp(rawBuffer).rotate();
      const meta = await baseSharp.metadata();
      const width = meta.width || 0;
      const height = meta.height || 0;
      if (width < 80 || height < 80) {
        return passthrough;
      }

      const thumbBuffer = await baseSharp
        .clone()
        .resize({ width: 640, height: 640, fit: "inside", withoutEnlargement: true })
        .jpeg({ quality: 78 })
        .toBuffer();

      const detection = await withVisionSlot(() =>
        detectSellerOverlaysWithGemini(ai, thumbBuffer, sourceHost, productName)
      );

      if (!detection.sellerOverlays || detection.sellerOverlays.length === 0) {
        return {
          ...passthrough,
          preservedBrand: detection.preservedProductBrand || "",
          wasCleaned: true,
        };
      }

      // Separate full-width top/bottom promo edge strips vs localized corner/floating seller logos
      let cropTop = 0;
      let cropBottom = 0;
      const inpaintRects: PixelRect[] = [];
      const removedLabels: string[] = [];

      const padPx = Math.max(6, Math.round(Math.min(width, height) * 0.012));

      for (const overlay of detection.sellerOverlays) {
        const [ny1, nx1, ny2, nx2] = overlay.box_2d;
        const clampedY1 = Math.max(0, Math.min(1000, ny1));
        const clampedX1 = Math.max(0, Math.min(1000, nx1));
        const clampedY2 = Math.max(0, Math.min(1000, ny2));
        const clampedX2 = Math.max(0, Math.min(1000, nx2));

        const boxWFrac = (clampedX2 - clampedX1) / 1000;
        const boxHFrac = (clampedY2 - clampedY1) / 1000;
        const areaFrac = boxWFrac * boxHFrac;

        // Safety guard: skip invalid boxes or huge boxes (>42% of entire photo) that could harm the product
        if (boxWFrac <= 0.01 || boxHFrac <= 0.01 || areaFrac > 0.42) {
          continue;
        }

        const px1 = Math.max(0, Math.floor((clampedX1 / 1000) * width) - padPx);
        const py1 = Math.max(0, Math.floor((clampedY1 / 1000) * height) - padPx);
        const px2 = Math.min(width - 1, Math.ceil((clampedX2 / 1000) * width) + padPx);
        const py2 = Math.min(height - 1, Math.ceil((clampedY2 / 1000) * height) + padPx);

        const isFullWidthStrip =
          (overlay.isEdgeStrip || overlay.kind === "promo_banner") &&
          boxWFrac >= 0.8 &&
          boxHFrac <= 0.16;

        if (isFullWidthStrip && clampedY1 <= 20) {
          cropTop = Math.max(cropTop, Math.min(Math.round(height * 0.18), py2 + 2));
          removedLabels.push(overlay.label || overlay.kind);
        } else if (isFullWidthStrip && clampedY2 >= 980) {
          cropBottom = Math.max(
            cropBottom,
            Math.min(Math.round(height * 0.18), height - py1 + 2)
          );
          removedLabels.push(overlay.label || overlay.kind);
        } else {
          inpaintRects.push({ x1: px1, y1: py1, x2: px2, y2: py2 });
          removedLabels.push(overlay.label || overlay.kind);
        }
      }

      if (removedLabels.length === 0) {
        return {
          ...passthrough,
          preservedBrand: detection.preservedProductBrand || "",
          wasCleaned: true,
        };
      }

      // Decode full-resolution RGB buffer for lossless pixel-level inpainting
      const { data, info } = await baseSharp
        .clone()
        .removeAlpha()
        .raw()
        .toBuffer({ resolveWithObject: true });

      const rgbBytes = new Uint8Array(data.buffer, data.byteOffset, data.byteLength);

      if (inpaintRects.length > 0) {
        inpaintMaskedRectsRgb(rgbBytes, info.width, info.height, inpaintRects);
      }

      let outPipeline = sharp(Buffer.from(rgbBytes), {
        raw: {
          width: info.width,
          height: info.height,
          channels: 3,
        },
      });

      // Apply clean top/bottom promo-strip crop if detected
      const safeCropH = info.height - cropTop - cropBottom;
      if ((cropTop > 0 || cropBottom > 0) && safeCropH >= Math.round(info.height * 0.65)) {
        outPipeline = outPipeline.extract({
          left: 0,
          top: cropTop,
          width: info.width,
          height: safeCropH,
        });
      }

      const cleanedBuffer = await outPipeline
        .jpeg({ quality: 92, mozjpeg: true })
        .toBuffer();

      return {
        buffer: cleanedBuffer,
        contentType: "image/jpeg",
        removedCount: removedLabels.length,
        removedLabels,
        preservedBrand: detection.preservedProductBrand || "",
        wasCleaned: true,
      };
    } catch (err: unknown) {
      console.warn(
        `[imageCleaner] Falling back to original image for ${sourceHost}:`,
        err instanceof Error ? err.message : String(err)
      );
      return passthrough;
    }
  })();

  inflightCleanRequests.set(cacheKey, job);
  try {
    const result = await job;
    if (result.wasCleaned) {
      if (cleanedImageCache.size >= MAX_CACHE_ENTRIES) {
        const firstKey = cleanedImageCache.keys().next().value;
        if (firstKey) cleanedImageCache.delete(firstKey);
      }
      cleanedImageCache.set(cacheKey, result);
    }
    return result;
  } finally {
    inflightCleanRequests.delete(cacheKey);
  }
}
