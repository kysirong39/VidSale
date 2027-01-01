import { Muxer, ArrayBufferTarget } from "mp4-muxer";
import type {
  AIAvatar,
  ProductInfo,
  ReadingSpeed,
  ScriptScene,
  VideoStyleConfig,
  VoiceOption,
} from "../types";
import {
  getVideoFormatSpec,
  isEditorialFormat,
  normalizeVideoFormat,
} from "../data/mockData";
import {
  buildTimedSubtitleSegments,
  computeSyncedSpeechProgress,
  getActiveSubtitleState,
} from "./subtitleSync";
import { scheduleOfflineProceduralBgm, startProceduralBgm } from "./bgmSynth";
import { postApiJson, synthesizeVietnameseTtsClient } from "./clientApi";

export interface ExportVideoParams {
  product: ProductInfo;
  scenes: ScriptScene[];
  avatar: AIAvatar;
  voice: VoiceOption;
  readingSpeed?: ReadingSpeed;
  styleConfig: VideoStyleConfig;
  isPro: boolean;
  cachedAudioUrls?: Map<string, string>;
  onProgress?: (pct: number, statusText: string) => void;
}

export interface ExportVideoResult {
  fileName: string;
  mimeType: string;
  sizeBytes: number;
}

function getCanvasDimensions(aspectRatio: VideoStyleConfig["aspectRatio"]): {
  width: number;
  height: number;
} {
  // All dimensions are multiples of 16 for universal H.264 hardware encoder compatibility
  if (aspectRatio === "1:1") return { width: 720, height: 720 };
  if (aspectRatio === "16:9") return { width: 1280, height: 720 };
  return { width: 720, height: 1280 };
}

function parseSceneTargetSeconds(timeRange: string, fallback: number): number {
  const match = timeRange.match(/(\d+)\s*[-–]\s*(\d+)/);
  if (match) {
    const start = Number(match[1]);
    const end = Number(match[2]);
    if (end > start) return Math.max(3, end - start);
  }
  return Math.max(4, fallback);
}

function loadImageElement(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 6500);
    img.onload = () => {
      window.clearTimeout(timer);
      resolve(img);
    };
    img.onerror = () => {
      window.clearTimeout(timer);
      resolve(null);
    };
    img.src = src;
  });
}

function createBlurredBackdropCanvas(
  img: HTMLImageElement,
  targetW: number,
  targetH: number,
  darkenAlpha: number
): HTMLCanvasElement {
  const tiny = document.createElement("canvas");
  tiny.width = 48;
  tiny.height = Math.max(27, Math.round((48 * targetH) / targetW));
  const tCtx = tiny.getContext("2d");
  if (tCtx) {
    tCtx.imageSmoothingEnabled = true;
    tCtx.imageSmoothingQuality = "high";
    const scaleCover = Math.max(tiny.width / img.width, tiny.height / img.height) * 1.15;
    const dw = img.width * scaleCover;
    const dh = img.height * scaleCover;
    tCtx.drawImage(img, (tiny.width - dw) / 2, (tiny.height - dh) / 2, dw, dh);
  }

  const out = document.createElement("canvas");
  out.width = targetW;
  out.height = targetH;
  const oCtx = out.getContext("2d");
  if (oCtx) {
    oCtx.imageSmoothingEnabled = true;
    oCtx.imageSmoothingQuality = "high";
    oCtx.drawImage(tiny, 0, 0, targetW, targetH);
    oCtx.fillStyle = `rgba(9, 9, 14, ${darkenAlpha})`;
    oCtx.fillRect(0, 0, targetW, targetH);
  }
  return out;
}

function drawRoundedRect(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  w: number,
  h: number,
  r: number
) {
  const radius = Math.min(r, w / 2, h / 2);
  ctx.beginPath();
  ctx.moveTo(x + radius, y);
  ctx.arcTo(x + w, y, x + w, y + h, radius);
  ctx.arcTo(x + w, y + h, x, y + h, radius);
  ctx.arcTo(x, y + h, x, y, radius);
  ctx.arcTo(x, y, x + w, y, radius);
  ctx.closePath();
}

function fitEllipsisText(
  ctx: CanvasRenderingContext2D,
  text: string,
  maxWidth: number
): string {
  if (ctx.measureText(text).width <= maxWidth) return text;
  let trimmed = text;
  while (trimmed.length > 4 && ctx.measureText(`${trimmed}…`).width > maxWidth) {
    trimmed = trimmed.slice(0, -1);
  }
  return `${trimmed.trimEnd()}…`;
}

function concatAudioBuffers(audioCtx: AudioContext, buffers: AudioBuffer[]): AudioBuffer | null {
  if (buffers.length === 0) return null;
  if (buffers.length === 1) return buffers[0];

  const sampleRate = buffers[0].sampleRate;
  const numChannels = Math.max(...buffers.map((b) => b.numberOfChannels));
  const totalLength = buffers.reduce((sum, b) => sum + b.length, 0);
  const combined = audioCtx.createBuffer(numChannels, totalLength, sampleRate);

  for (let ch = 0; ch < numChannels; ch++) {
    const outData = combined.getChannelData(ch);
    let offset = 0;
    for (const buf of buffers) {
      const srcCh = buf.getChannelData(Math.min(ch, buf.numberOfChannels - 1));
      outData.set(srcCh, offset);
      offset += buf.length;
    }
  }
  return combined;
}

async function decodeDataUrlToAudioBuffer(
  dataUrl: string,
  audioCtx: AudioContext
): Promise<AudioBuffer | null> {
  try {
    const rawResp = await fetch(dataUrl);
    const arrayBuffer = await rawResp.arrayBuffer();
    if (arrayBuffer.byteLength < 128) return null;
    return await audioCtx.decodeAudioData(arrayBuffer.slice(0));
  } catch {
    return null;
  }
}

async function fetchSceneAudioBuffer(
  scene: ScriptScene,
  defaultVoice: VoiceOption,
  readingSpeed: ReadingSpeed,
  audioCtx: AudioContext,
  cachedAudioUrls?: Map<string, string>
): Promise<AudioBuffer | null> {
  const text = scene.dialogue.trim();
  if (!text) return null;

  const sceneVoice = scene.voice || defaultVoice;
  const cacheKey = `${text}|${sceneVoice}|${readingSpeed}`;
  const cachedDataUrl = cachedAudioUrls?.get(cacheKey);
  if (cachedDataUrl) {
    const decoded = await decodeDataUrlToAudioBuffer(cachedDataUrl, audioCtx);
    if (decoded) return decoded;
  }

  const apiRes = await postApiJson<{
    audioBase64?: string;
    mimeType?: string;
  }>("/api/tts", {
    text,
    voiceLabel: sceneVoice,
    speed: readingSpeed,
  });

  if (apiRes.ok && apiRes.data.audioBase64) {
    const dataUrl = `data:${apiRes.data.mimeType || "audio/mpeg"};base64,${apiRes.data.audioBase64}`;
    cachedAudioUrls?.set(cacheKey, dataUrl);
    const decoded = await decodeDataUrlToAudioBuffer(dataUrl, audioCtx);
    if (decoded) return decoded;
  }

  const clientTts = await synthesizeVietnameseTtsClient(text, sceneVoice);
  if (clientTts) {
    const dataUrl = `data:${clientTts.mimeType};base64,${clientTts.audioBase64}`;
    cachedAudioUrls?.set(cacheKey, dataUrl);

    const decodedChunks: AudioBuffer[] = [];
    for (const chunkBytes of clientTts.chunkByteArrays) {
      try {
        const copy = chunkBytes.buffer.slice(
          chunkBytes.byteOffset,
          chunkBytes.byteOffset + chunkBytes.byteLength
        ) as ArrayBuffer;
        const buf = await audioCtx.decodeAudioData(copy);
        if (buf && buf.duration > 0.05) {
          decodedChunks.push(buf);
        }
      } catch {
        // skip corrupted chunk
      }
    }
    const merged = concatAudioBuffers(audioCtx, decodedChunks);
    if (merged) return merged;

    return await decodeDataUrlToAudioBuffer(dataUrl, audioCtx);
  }

  return null;
}

/**
 * Probes WebCodecs H.264 (AVC) + AAC support for fast offline fast-start MP4 generation.
 */
async function probeWebCodecsMp4Config(width: number, height: number, fps: number): Promise<{
  videoConfig: VideoEncoderConfig;
  audioConfig: AudioEncoderConfig | null;
} | null> {
  if (
    typeof VideoEncoder === "undefined" ||
    typeof VideoFrame === "undefined"
  ) {
    return null;
  }

  const videoCodecs = [
    "avc1.42001f", // H.264 Baseline L3.1 (universal Android/iOS/Windows/Mac/TikTok)
    "avc1.42E01E", // H.264 Constrained Baseline
    "avc1.4d0028", // H.264 Main L4.0
    "avc1.640028", // H.264 High L4.0
  ];

  let videoConfig: VideoEncoderConfig | null = null;
  for (const codec of videoCodecs) {
    for (const accel of ["prefer-hardware", "no-preference"] as const) {
      const candidate: VideoEncoderConfig = {
        codec,
        width,
        height,
        bitrate: width > height ? 3_600_000 : 2_800_000,
        framerate: fps,
        hardwareAcceleration: accel,
      };
      try {
        const support = await VideoEncoder.isConfigSupported(candidate);
        if (support.supported && support.config) {
          videoConfig = candidate;
          break;
        }
      } catch {
        // try next codec
      }
    }
    if (videoConfig) break;
  }

  if (!videoConfig) return null;

  let audioConfig: AudioEncoderConfig | null = null;
  if (typeof AudioEncoder !== "undefined" && typeof AudioData !== "undefined") {
    for (const sampleRate of [48000, 44100]) {
      const candidate: AudioEncoderConfig = {
        codec: "mp4a.40.2", // AAC-LC
        sampleRate,
        numberOfChannels: 2,
        bitrate: 128_000,
      };
      try {
        const support = await AudioEncoder.isConfigSupported(candidate);
        if (support.supported) {
          audioConfig = candidate;
          break;
        }
      } catch {
        // try next sampleRate
      }
    }
  }

  return { videoConfig, audioConfig };
}

/**
 * Fallback MediaRecorder MIME selector — prioritizes MP4 first so mobile players
 * report exact duration and open natively, falling back to WebM with EBML duration patching.
 */
function pickFallbackRecorderMime(): { mimeType: string; ext: string } {
  if (typeof MediaRecorder === "undefined") {
    throw new Error("Trình duyệt không hỗ trợ xuất video trực tiếp.");
  }
  const candidates = [
    { mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", ext: "mp4" },
    { mimeType: "video/mp4;codecs=avc1,mp4a.40.2", ext: "mp4" },
    { mimeType: "video/mp4", ext: "mp4" },
    { mimeType: "video/webm;codecs=vp8,opus", ext: "webm" },
    { mimeType: "video/webm;codecs=vp9,opus", ext: "webm" },
    { mimeType: "video/webm", ext: "webm" },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: "", ext: "webm" };
}

/**
 * Injects an exact EBML Duration element into a MediaRecorder WebM Blob
 * so players (Android Gallery, VLC, Chrome, Windows Media Player) never show 0:00.
 */
async function patchWebmDuration(blob: Blob, durationMs: number): Promise<Blob> {
  try {
    const buf = await blob.arrayBuffer();
    const bytes = new Uint8Array(buf);
    if (bytes.length < 64 || !Number.isFinite(durationMs) || durationMs <= 0) {
      return blob;
    }

    // Locate WebM Info element (0x15 0x49 0xA9 0x66) in the first 4KB header
    const searchLimit = Math.min(bytes.length - 16, 4096);
    let infoIdx = -1;
    for (let i = 0; i < searchLimit; i++) {
      if (
        bytes[i] === 0x15 &&
        bytes[i + 1] === 0x49 &&
        bytes[i + 2] === 0xa9 &&
        bytes[i + 3] === 0x66
      ) {
        infoIdx = i;
        break;
      }
    }
    if (infoIdx < 0) return blob;

    // Parse Info VINT size
    const sizePos = infoIdx + 4;
    const firstByte = bytes[sizePos];
    let vintLen = 1;
    let mask = 0x80;
    while (vintLen <= 8 && (firstByte & mask) === 0) {
      mask >>= 1;
      vintLen++;
    }
    if (vintLen > 8) return blob;

    let infoSize = firstByte & (mask - 1);
    for (let k = 1; k < vintLen; k++) {
      infoSize = infoSize * 256 + bytes[sizePos + k];
    }
    const infoBodyStart = sizePos + vintLen;
    const infoBodyEnd = Math.min(bytes.length, infoBodyStart + infoSize);

    // Check if Duration (0x44 0x89) already exists inside Info
    for (let i = infoBodyStart; i < infoBodyEnd - 10; i++) {
      if (bytes[i] === 0x44 && bytes[i + 1] === 0x89) {
        const lenByte = bytes[i + 2];
        const dataLen = lenByte & 0x7f;
        const dv = new DataView(buf);
        if (dataLen === 8) {
          dv.setFloat64(i + 3, durationMs, false);
          return new Blob([bytes], { type: blob.type || "video/webm" });
        }
        if (dataLen === 4) {
          dv.setFloat32(i + 3, durationMs, false);
          return new Blob([bytes], { type: blob.type || "video/webm" });
        }
      }
    }

    // Build Duration element: ID 0x44 0x89, VINT size 0x88 (8 bytes), IEEE-754 float64
    const durElem = new Uint8Array(11);
    durElem[0] = 0x44;
    durElem[1] = 0x89;
    durElem[2] = 0x88;
    new DataView(durElem.buffer).setFloat64(3, durationMs, false);

    // Only patch safely if new infoSize fits within the existing VINT width
    const newInfoSize = infoSize + durElem.length;
    const maxForVint = Math.pow(2, 7 * vintLen) - 2;
    if (newInfoSize > maxForVint) return blob;

    const patched = new Uint8Array(bytes.length + durElem.length);
    patched.set(bytes.subarray(0, infoBodyEnd), 0);
    patched.set(durElem, infoBodyEnd);
    patched.set(bytes.subarray(infoBodyEnd), infoBodyEnd + durElem.length);

    // Update Info VINT size in-place
    let rem = newInfoSize;
    for (let k = vintLen - 1; k >= 1; k--) {
      patched[sizePos + k] = rem & 0xff;
      rem = Math.floor(rem / 256);
    }
    patched[sizePos] = (firstByte & (0xff ^ (mask - 1))) | (rem & (mask - 1));

    return new Blob([patched], { type: blob.type || "video/webm" });
  } catch {
    return blob;
  }
}

export async function exportAffiliateVideo({
  product,
  scenes,
  avatar,
  voice,
  readingSpeed = "normal",
  styleConfig,
  isPro,
  cachedAudioUrls,
  onProgress,
}: ExportVideoParams): Promise<ExportVideoResult> {
  if (scenes.length === 0) {
    throw new Error("Chưa có cảnh kịch bản nào để xuất video.");
  }

  const formatId = normalizeVideoFormat(styleConfig.style);
  const formatSpec = getVideoFormatSpec(formatId);
  const isEditorial = isEditorialFormat(formatId);
  const captionStyle = styleConfig.captionStyle || formatSpec.defaultCaptionStyle || "highlight";
  const bgmMood = styleConfig.bgmMood ?? formatSpec.defaultBgm ?? "none";

  const { width, height } = getCanvasDimensions(styleConfig.aspectRatio);

  onProgress?.(5, "Đang chuẩn bị giọng đọc AI, nhạc nền và hình ảnh...");

  if (typeof document !== "undefined" && document.fonts?.ready) {
    await Promise.race([
      document.fonts.ready,
      new Promise((resolve) => window.setTimeout(resolve, 1500)),
    ]).catch(() => {});
  }

  const AudioCtx =
    window.AudioContext ||
    (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  if (audioCtx.state === "suspended") {
    await audioCtx.resume().catch(() => {});
  }

  const playbackRate =
    readingSpeed === "fast" ? 1.1 : readingSpeed === "slow" ? 0.88 : 0.98;

  const isPortrait = height > width;
  const isLandscape = width > height;
  const padX = Math.round(width * 0.05);
  const topY = Math.round(height * 0.042);
  const pillH = isLandscape ? 48 : 54;
  const subBoxH = isPortrait ? 156 : isLandscape ? 116 : 128;
  const subBoxY = height - subBoxH - (isLandscape ? 28 : 42);

  const cardX = isPortrait ? padX : isLandscape ? Math.round(width * 0.11) : padX;
  const cardW = width - cardX * 2;
  const availTop = topY + pillH + Math.round(height * (isLandscape ? 0.022 : 0.03));
  const availH = Math.max(240, subBoxY - availTop - 26);
  const desiredCardH = isPortrait
    ? Math.min(availH, Math.round(cardW * 0.86))
    : isLandscape
      ? availH
      : Math.min(availH, Math.round(cardW * 0.72));
  const cardH = Math.max(240, desiredCardH);
  const cardY = availTop + Math.round((availH - cardH) / 2);

  const avatarImgPromise = loadImageElement(avatar.imageUrl);
  const minTotalRequiredSec = Math.max(60, styleConfig.duration || 60);
  const fallbackSceneSec = Math.max(
    8,
    Math.round(minTotalRequiredSec / Math.max(scenes.length, 1))
  );

  const preparedScenes = await Promise.all(
    scenes.map(async (scene, idx) => {
      const imgObj =
        product.images.find((i) => i.id === scene.imageId) ||
        product.images.find((i) => i.selected) ||
        product.images[0];
      const [productImg, audioBuffer] = await Promise.all([
        loadImageElement(imgObj?.imageUrl),
        fetchSceneAudioBuffer(scene, voice, readingSpeed, audioCtx, cachedAudioUrls),
      ]);

      const bgBackdrop = productImg
        ? createBlurredBackdropCanvas(productImg, width, height, 0.52)
        : null;
      const cardBackdrop = productImg
        ? createBlurredBackdropCanvas(productImg, cardW, cardH, 0.36)
        : null;

      const targetSceneSec = parseSceneTargetSeconds(scene.timeRange, fallbackSceneSec);
      const speechDurationSec = audioBuffer
        ? Math.max(1.2, audioBuffer.duration / playbackRate)
        : targetSceneSec;
      const durationSec = Math.max(targetSceneSec, speechDurationSec + 0.35);

      const subtitleSegments = buildTimedSubtitleSegments(
        scene.dialogue,
        width >= 1000 ? 78 : 56,
        width >= 1000 ? 14 : 11
      );

      return {
        scene,
        index: idx,
        imgObj,
        productImg,
        bgBackdrop,
        cardBackdrop,
        audioBuffer,
        speechDurationSec,
        durationSec,
        subtitleSegments,
      };
    })
  );

  // Guarantee minimum 60s+ total duration
  const rawTotalSec = preparedScenes.reduce((acc, s) => acc + s.durationSec, 0);
  if (rawTotalSec > 0 && rawTotalSec < minTotalRequiredSec) {
    const scaleFactor = minTotalRequiredSec / rawTotalSec;
    for (const item of preparedScenes) {
      item.durationSec = Math.max(item.speechDurationSec + 0.35, item.durationSec * scaleFactor);
    }
  }

  const avatarImg = await avatarImgPromise;
  const totalDurationSec = preparedScenes.reduce((acc, s) => acc + s.durationSec, 0);

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) {
    await audioCtx.close().catch(() => {});
    throw new Error("Không thể khởi tạo bộ vẽ video Canvas 2D.");
  }

  const hasMeaningfulPrice =
    !isEditorial &&
    Boolean(product.price) &&
    !/miễn phí|không áp dụng|n\/a/i.test(product.price);

  const hasMeaningfulRating =
    !isEditorial &&
    Boolean(product.rating) &&
    product.soldCount !== "N/A";

  const newsKickerLabel = product.sourceAuthor || product.category || "Điểm Tin Hôm Nay";

  const drawFrame = (
    item: (typeof preparedScenes)[number],
    sceneProgress: number,
    speechProgress: number,
    totalRatio: number
  ) => {
    const { index, productImg, bgBackdrop, cardBackdrop, imgObj } = item;

    // 1. Base background + fast pre-blurred ambient backdrop
    ctx.fillStyle = "#0B0B10";
    ctx.fillRect(0, 0, width, height);
    if (bgBackdrop) {
      ctx.drawImage(bgBackdrop, 0, 0, width, height);
    }

    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, "rgba(9, 9, 14, 0.78)");
    grad.addColorStop(0.45, "rgba(9, 9, 14, 0.18)");
    grad.addColorStop(1, "rgba(9, 9, 14, 0.88)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // 2. Top Left Presenter Pill
    ctx.font = `700 ${isLandscape ? 20 : 22}px "Be Vietnam Pro", system-ui, sans-serif`;
    const nameWidth = ctx.measureText(avatar.name).width;
    const pillW = Math.min(width * 0.52, 66 + nameWidth + 26);

    ctx.save();
    drawRoundedRect(ctx, padX, topY, pillW, pillH, pillH / 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.62)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const avR = isLandscape ? 18 : 20;
    const avCx = padX + avR + 8;
    const avCy = topY + pillH / 2;
    ctx.save();
    ctx.beginPath();
    ctx.arc(avCx, avCy, avR, 0, Math.PI * 2);
    ctx.closePath();
    ctx.clip();
    if (avatarImg) {
      const avScale = Math.max((avR * 2) / avatarImg.width, (avR * 2) / avatarImg.height);
      const aw = avatarImg.width * avScale;
      const ah = avatarImg.height * avScale;
      ctx.drawImage(avatarImg, avCx - aw / 2, avCy - ah / 2, aw, ah);
    } else {
      ctx.fillStyle = formatSpec.accentHex;
      ctx.fillRect(avCx - avR, avCy - avR, avR * 2, avR * 2);
    }
    ctx.restore();

    ctx.fillStyle = "#FFFFFF";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(avatar.name, padX + avR * 2 + 16, avCy + 1);
    ctx.restore();

    // 3. Optional Free Tier Watermark ("VidSale")
    if (!isPro) {
      ctx.save();
      ctx.font = '800 18px "Be Vietnam Pro", system-ui, sans-serif';
      const labelLeft = "Vid";
      const labelRight = "Sale";
      const totalWmTextW = ctx.measureText(labelLeft + labelRight).width;
      const wmW = Math.round(totalWmTextW + 28);
      const wmH = 40;
      const wmX = width - padX - wmW;
      const wmY = topY + Math.round((pillH - wmH) / 2);
      drawRoundedRect(ctx, wmX, wmY, wmW, wmH, 10);
      ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
      ctx.fill();
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.fillStyle = "#A78BFA";
      ctx.fillText(labelLeft, wmX + 14, wmY + wmH / 2 + 1);
      const leftW = ctx.measureText(labelLeft).width;
      ctx.fillStyle = "#F472B6";
      ctx.fillText(labelRight, wmX + 14 + leftW, wmY + wmH / 2 + 1);
      ctx.restore();
    }

    // 4. Center Framed Hero Card (dead-center smart fit, zero crop misalignment)
    ctx.save();
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 26);
    ctx.fillStyle = "#12121A";
    ctx.fill();
    ctx.clip();

    const sceneFadeIn = Math.min(1, sceneProgress / 0.06);
    ctx.globalAlpha = 0.72 + 0.28 * sceneFadeIn;

    if (productImg) {
      const imgRatio = productImg.width / Math.max(1, productImg.height);
      const boxRatio = cardW / Math.max(1, cardH);
      const ratioMismatch = Math.max(imgRatio / boxRatio, boxRatio / imgRatio);
      const useFullBleedCover = ratioMismatch <= 1.65;
      const zoom = 1 + 0.022 * sceneProgress;

      if (useFullBleedCover) {
        const coverScale = Math.max(cardW / productImg.width, cardH / productImg.height) * zoom;
        const fw = productImg.width * coverScale;
        const fh = productImg.height * coverScale;
        ctx.drawImage(
          productImg,
          cardX + (cardW - fw) / 2,
          cardY + (cardH - fh) / 2,
          fw,
          fh
        );
      } else {
        if (cardBackdrop) {
          ctx.drawImage(cardBackdrop, cardX, cardY, cardW, cardH);
        }
        const containScale = Math.min(cardW / productImg.width, cardH / productImg.height) * zoom;
        const fw = productImg.width * containScale;
        const fh = productImg.height * containScale;
        ctx.drawImage(
          productImg,
          cardX + (cardW - fw) / 2,
          cardY + (cardH - fh) / 2,
          fw,
          fh
        );
      }
    } else {
      const fallbackGrad = ctx.createLinearGradient(cardX, cardY, cardX + cardW, cardY + cardH);
      fallbackGrad.addColorStop(0, "#1D1633");
      fallbackGrad.addColorStop(1, "#2A152E");
      ctx.fillStyle = fallbackGrad;
      ctx.fillRect(cardX, cardY, cardW, cardH);
      ctx.fillStyle = "#FFFFFF";
      ctx.font = '700 28px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(imgObj?.label || product.name, cardX + cardW / 2, cardY + cardH / 2, cardW - 48);
    }
    ctx.globalAlpha = 1;

    if (formatId === "news") {
      ctx.font = '800 18px "Be Vietnam Pro", system-ui, sans-serif';
      const kickerText = fitEllipsisText(
        ctx,
        `● TIN NHANH · ${newsKickerLabel}`,
        cardW - 60
      );
      const bw = ctx.measureText(kickerText).width + 32;
      drawRoundedRect(ctx, cardX + 20, cardY + 20, bw, 40, 10);
      ctx.fillStyle = "rgba(220, 38, 38, 0.94)";
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(kickerText, cardX + 36, cardY + 41);

      if (index === 0 || index === preparedScenes.length - 1) {
        const chH = 66;
        const chGrad = ctx.createLinearGradient(0, cardY + cardH - chH - 20, 0, cardY + cardH);
        chGrad.addColorStop(0, "rgba(0, 0, 0, 0)");
        chGrad.addColorStop(1, "rgba(0, 0, 0, 0.88)");
        ctx.fillStyle = chGrad;
        ctx.fillRect(cardX, cardY + cardH - chH - 20, cardW, chH + 20);

        ctx.font = '700 22px "Be Vietnam Pro", system-ui, sans-serif';
        const headline = fitEllipsisText(ctx, product.name, cardW - 44);
        ctx.fillStyle = "#FFFFFF";
        ctx.textAlign = "left";
        ctx.textBaseline = "middle";
        ctx.fillText(headline, cardX + 22, cardY + cardH - 26);
      }
    } else if (formatId === "summary") {
      const badgeText = `TÓM TẮT · Ý ${index + 1}/${preparedScenes.length}`;
      ctx.font = '800 19px "Be Vietnam Pro", system-ui, sans-serif';
      const bw = ctx.measureText(badgeText).width + 34;
      drawRoundedRect(ctx, cardX + 20, cardY + 20, bw, 42, 11);
      ctx.fillStyle = "rgba(5, 150, 105, 0.92)";
      ctx.fill();
      ctx.fillStyle = "#FFFFFF";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(badgeText, cardX + 37, cardY + 42);
    } else if (!isEditorial && index === Math.max(2, preparedScenes.length - 2) && hasMeaningfulRating) {
      const badgeText = `★ ${product.rating} · Đã bán ${product.soldCount}`;
      ctx.font = '700 22px "Be Vietnam Pro", system-ui, sans-serif';
      const bw = ctx.measureText(badgeText).width + 36;
      drawRoundedRect(ctx, cardX + 20, cardY + 20, bw, 46, 14);
      ctx.fillStyle = "rgba(0, 0, 0, 0.78)";
      ctx.fill();
      ctx.fillStyle = "#FACC15";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(badgeText, cardX + 38, cardY + 44);
    } else if (!isEditorial && index === preparedScenes.length - 1 && hasMeaningfulPrice) {
      const priceText = product.price;
      ctx.font = '800 26px "JetBrains Mono", monospace';
      const bw = ctx.measureText(priceText).width + 40;
      drawRoundedRect(ctx, cardX + 20, cardY + 20, bw, 50, 14);
      ctx.fillStyle = "#FACC15";
      ctx.fill();
      ctx.fillStyle = "#0F0F0F";
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.fillText(priceText, cardX + 40, cardY + 46);
    }
    ctx.restore();

    ctx.save();
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 26);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // 5. Lower-Third 2-Line Dynamic Script Subtitle
    const activeSub = getActiveSubtitleState(item.subtitleSegments, speechProgress, true);
    const subBoxX = padX;
    const subBoxW = width - padX * 2;

    ctx.save();
    if (captionStyle === "broadcast") {
      drawRoundedRect(ctx, subBoxX, subBoxY, subBoxW, subBoxH, 16);
      ctx.fillStyle = "rgba(9, 13, 24, 0.92)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      ctx.fillStyle = formatSpec.accentHex;
      drawRoundedRect(ctx, subBoxX, subBoxY, 10, subBoxH, 4);
      ctx.fill();
    } else if (captionStyle === "minimal") {
      drawRoundedRect(ctx, subBoxX, subBoxY, subBoxW, subBoxH, 20);
      ctx.fillStyle = "rgba(8, 8, 14, 0.72)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.12)";
      ctx.lineWidth = 1;
      ctx.stroke();
    } else {
      drawRoundedRect(ctx, subBoxX, subBoxY, subBoxW, subBoxH, 22);
      ctx.fillStyle = "rgba(8, 8, 14, 0.88)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    if (activeSub.segment && activeSub.segment.words.length > 0) {
      const seg = activeSub.segment;
      const lines = seg.lines.length > 0 ? seg.lines : [seg.words.map((_, wi) => wi)];
      const lineStrings = lines.map((indices) =>
        indices.map((wi) => seg.words[wi]?.text || "").join(" ")
      );
      const maxTextW = subBoxW - (captionStyle === "broadcast" ? 64 : 48);
      let fontSize = isPortrait ? 31 : isLandscape ? 29 : 28;
      ctx.font = `800 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;

      while (
        fontSize > 18 &&
        lineStrings.some((ls) => ctx.measureText(ls).width > maxTextW)
      ) {
        fontSize -= 1;
        ctx.font = `800 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
      }

      const lineHeight = Math.round(fontSize * 1.42);
      const totalBlockH = lines.length * lineHeight;
      const firstLineY = subBoxY + (subBoxH - totalBlockH) / 2 + lineHeight / 2;

      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = 4.5;
      ctx.strokeStyle = "rgba(0, 0, 0, 0.92)";

      for (let li = 0; li < lines.length; li++) {
        const wordIndices = lines[li];
        const lineText = lineStrings[li];
        const lineW = ctx.measureText(lineText).width;
        let cursorX = subBoxX + (subBoxW - lineW) / 2;
        const cursorY = firstLineY + li * lineHeight;

        for (let pos = 0; pos < wordIndices.length; pos++) {
          const wi = wordIndices[pos];
          const word = seg.words[wi]?.text || "";
          const isActiveWord = wi === activeSub.activeWordIndex;
          const isLit = wi < activeSub.litWordCount;
          ctx.strokeText(word, cursorX, cursorY);
          ctx.fillStyle =
            captionStyle === "broadcast"
              ? isActiveWord
                ? "#FACC15"
                : isLit
                  ? "#FFFFFF"
                  : "rgba(212, 212, 216, 0.78)"
              : isLit
                ? "#FACC15"
                : "rgba(255, 255, 255, 0.88)";
          ctx.fillText(word, cursorX, cursorY);
          cursorX += ctx.measureText(pos < wordIndices.length - 1 ? `${word} ` : word).width;
        }
      }
    }
    ctx.restore();

    // 6. Subtle Bottom Progress Line
    const barY = height - 15;
    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    drawRoundedRect(ctx, padX, barY, width - padX * 2, 6, 3);
    ctx.fill();

    const progGrad = ctx.createLinearGradient(padX, barY, width - padX, barY);
    progGrad.addColorStop(0, formatSpec.accentHex);
    progGrad.addColorStop(0.55, "#EC4899");
    progGrad.addColorStop(1, "#FACC15");
    ctx.fillStyle = progGrad;
    drawRoundedRect(ctx, padX, barY, Math.max(8, (width - padX * 2) * totalRatio), 6, 3);
    ctx.fill();
  };

  // =========================================================================
  // ENGINE 1 (PRIMARY): Offline WebCodecs (H.264 + AAC) + mp4-muxer
  // Fast-start MP4 with exact moov duration atom — 100% playable on Android,
  // iOS, Windows, Mac, TikTok & Facebook, renders 60s video in ~8-12 seconds!
  // =========================================================================
  const fps = 25;
  let outputBlob: Blob | null = null;
  let ext = "mp4";
  let finalMime = "video/mp4";

  const webCodecsSupport = await probeWebCodecsMp4Config(width, height, fps);

  if (webCodecsSupport) {
    try {
      onProgress?.(18, "Đang trộn giọng đọc AI & nhạc nền chất lượng cao...");

      const { videoConfig, audioConfig } = webCodecsSupport;
      const muxerTarget = new ArrayBufferTarget();
      const muxer = new Muxer({
        target: muxerTarget,
        video: {
          codec: "avc",
          width,
          height,
        },
        audio: audioConfig
          ? {
              codec: "aac",
              numberOfChannels: audioConfig.numberOfChannels,
              sampleRate: audioConfig.sampleRate,
            }
          : undefined,
        fastStart: "in-memory",
        firstTimestampBehavior: "offset",
      });

      let encoderError: Error | null = null;

      // 1. Offline Audio Mix & AAC Encode
      if (audioConfig) {
        const sampleRate = audioConfig.sampleRate;
        const totalSamples = Math.max(sampleRate, Math.ceil(totalDurationSec * sampleRate));
        const offlineCtx = new OfflineAudioContext(2, totalSamples, sampleRate);

        const voiceMaster = offlineCtx.createGain();
        voiceMaster.gain.value = 1.0;
        voiceMaster.connect(offlineCtx.destination);

        let sceneCursorSec = 0;
        for (const item of preparedScenes) {
          if (item.audioBuffer) {
            const src = offlineCtx.createBufferSource();
            src.buffer = item.audioBuffer;
            src.playbackRate.value = playbackRate;
            src.connect(voiceMaster);
            src.start(sceneCursorSec);
          }
          sceneCursorSec += item.durationSec;
        }

        scheduleOfflineProceduralBgm(
          offlineCtx,
          offlineCtx.destination,
          bgmMood,
          totalDurationSec,
          0.075
        );

        const mixedAudio = await offlineCtx.startRendering();

        const audioEncoder = new AudioEncoder({
          output: (chunk, meta) => muxer.addAudioChunk(chunk, meta),
          error: (err) => {
            encoderError = err instanceof Error ? err : new Error(String(err));
          },
        });
        audioEncoder.configure(audioConfig);

        const ch0 = mixedAudio.getChannelData(0);
        const ch1 = mixedAudio.numberOfChannels > 1 ? mixedAudio.getChannelData(1) : ch0;
        const chunkFrames = 1024;

        for (let offset = 0; offset < mixedAudio.length; offset += chunkFrames) {
          if (encoderError) throw encoderError;
          const count = Math.min(chunkFrames, mixedAudio.length - offset);
          const planar = new Float32Array(count * 2);
          planar.set(ch0.subarray(offset, offset + count), 0);
          planar.set(ch1.subarray(offset, offset + count), count);

          const audioData = new AudioData({
            format: "f32-planar",
            sampleRate,
            numberOfFrames: count,
            numberOfChannels: 2,
            timestamp: Math.round((offset / sampleRate) * 1_000_000),
            data: planar,
          });
          audioEncoder.encode(audioData);
          audioData.close();

          if (audioEncoder.encodeQueueSize > 16) {
            await new Promise((r) => window.setTimeout(r, 4));
          }
        }
        await audioEncoder.flush();
        audioEncoder.close();
      }

      if (encoderError) throw encoderError;

      // 2. Offline Video Frame Render & H.264 Encode
      onProgress?.(28, "Đang dựng video MP4 HD kèm phụ đề chạy chữ...");

      const videoEncoder = new VideoEncoder({
        output: (chunk, meta) => muxer.addVideoChunk(chunk, meta),
        error: (err) => {
          encoderError = err instanceof Error ? err : new Error(String(err));
        },
      });
      videoEncoder.configure(videoConfig);

      // Build scene timeline table
      const sceneRanges: Array<{
        item: (typeof preparedScenes)[number];
        startSec: number;
        endSec: number;
      }> = [];
      let cursor = 0;
      for (const item of preparedScenes) {
        sceneRanges.push({ item, startSec: cursor, endSec: cursor + item.durationSec });
        cursor += item.durationSec;
      }

      const totalFrames = Math.max(fps, Math.ceil(totalDurationSec * fps));
      const frameDurationUs = Math.round(1_000_000 / fps);
      let activeRangeIdx = 0;

      for (let f = 0; f < totalFrames; f++) {
        if (encoderError) throw encoderError;

        const tSec = f / fps;
        while (
          activeRangeIdx < sceneRanges.length - 1 &&
          tSec >= sceneRanges[activeRangeIdx].endSec
        ) {
          activeRangeIdx++;
        }

        const range = sceneRanges[activeRangeIdx];
        const localSec = Math.max(0, tSec - range.startSec);
        const localProgress = Math.min(1, localSec / Math.max(0.1, range.item.durationSec));
        const speechProgress = computeSyncedSpeechProgress(
          localSec,
          range.item.speechDurationSec
        );
        const totalRatio = Math.min(1, tSec / Math.max(0.1, totalDurationSec));

        drawFrame(range.item, localProgress, speechProgress, totalRatio);

        const frame = new VideoFrame(canvas, {
          timestamp: Math.round((f * 1_000_000) / fps),
          duration: frameDurationUs,
        });
        const isKeyFrame = f % (fps * 2) === 0;
        videoEncoder.encode(frame, { keyFrame: isKeyFrame });
        frame.close();

        if (videoEncoder.encodeQueueSize > 8) {
          await new Promise((r) => window.setTimeout(r, 8));
        } else if (f % 12 === 0) {
          const pct = Math.min(96, Math.round(28 + (f / totalFrames) * 68));
          onProgress?.(
            pct,
            `Đang dựng MP4 HD · cảnh ${activeRangeIdx + 1}/${preparedScenes.length} (${Math.round(tSec)}s/${Math.round(totalDurationSec)}s)...`
          );
          await new Promise((r) => window.setTimeout(r, 0));
        }
      }

      onProgress?.(97, "Đang đóng gói tệp MP4 chuẩn phát mọi thiết bị...");
      await videoEncoder.flush();
      videoEncoder.close();
      if (encoderError) throw encoderError;

      muxer.finalize();
      const candidateBlob = new Blob([muxerTarget.buffer], { type: "video/mp4" });
      if (candidateBlob.size > 20_000) {
        outputBlob = candidateBlob;
        ext = "mp4";
        finalMime = "video/mp4";
      }
    } catch {
      // Automatically fall through to Engine 2 (MediaRecorder + EBML duration patcher)
      outputBlob = null;
    }
  }

  // =========================================================================
  // ENGINE 2 (FALLBACK): MP4-first MediaRecorder + WebM EBML Duration Patcher
  // =========================================================================
  if (!outputBlob) {
    const picked = pickFallbackRecorderMime();
    ext = picked.ext;
    finalMime = picked.mimeType || (ext === "mp4" ? "video/mp4" : "video/webm");

    onProgress?.(18, "Đang ghi hình HD kèm giọng đọc & phụ đề chạy chữ...");

    const audioDest = audioCtx.createMediaStreamDestination();
    const voiceMasterGain = audioCtx.createGain();
    voiceMasterGain.gain.value = 1.0;
    voiceMasterGain.connect(audioDest);

    const keepAliveOsc = audioCtx.createOscillator();
    const keepAliveGain = audioCtx.createGain();
    keepAliveOsc.frequency.value = 440;
    keepAliveGain.gain.value = 0.00001;
    keepAliveOsc.connect(keepAliveGain);
    keepAliveGain.connect(audioDest);
    keepAliveOsc.start();

    const bgmHandle = startProceduralBgm(audioCtx, audioDest, bgmMood, 0.075);

    const canvasStream = canvas.captureStream(25);
    const combinedStream = new MediaStream([
      ...canvasStream.getVideoTracks(),
      ...audioDest.stream.getAudioTracks(),
    ]);

    const chunks: Blob[] = [];
    const recorder = picked.mimeType
      ? new MediaRecorder(combinedStream, {
          mimeType: picked.mimeType,
          videoBitsPerSecond: isLandscape ? 3_800_000 : 3_000_000,
          audioBitsPerSecond: 128_000,
        })
      : new MediaRecorder(combinedStream);

    recorder.ondataavailable = (ev) => {
      if (ev.data && ev.data.size > 0) chunks.push(ev.data);
    };

    const recorderStopped = new Promise<void>((resolve, reject) => {
      recorder.onstop = () => resolve();
      recorder.onerror = () => reject(new Error("Lỗi khi ghi luồng video."));
    });

    drawFrame(preparedScenes[0], 0, 0, 0);
    recorder.start(500);

    let elapsedTotal = 0;
    for (let i = 0; i < preparedScenes.length; i++) {
      const item = preparedScenes[i];
      const sceneDurMs = item.durationSec * 1000;

      let audioSource: AudioBufferSourceNode | null = null;
      const audioStartCtxTime = audioCtx.currentTime + 0.03;
      if (item.audioBuffer) {
        audioSource = audioCtx.createBufferSource();
        audioSource.buffer = item.audioBuffer;
        audioSource.playbackRate.value = playbackRate;
        audioSource.connect(voiceMasterGain);
        audioSource.start(audioStartCtxTime);
      }

      const startTime = performance.now();
      await new Promise<void>((resolve) => {
        const renderStep = () => {
          const elapsedMs = performance.now() - startTime;
          const localProgress = Math.min(1, elapsedMs / sceneDurMs);

          const spokenElapsedSec = item.audioBuffer
            ? Math.max(0, audioCtx.currentTime - audioStartCtxTime)
            : elapsedMs / 1000;
          const speechProgress = computeSyncedSpeechProgress(
            spokenElapsedSec,
            item.speechDurationSec
          );

          const totalRatio = Math.min(1, (elapsedTotal + elapsedMs / 1000) / totalDurationSec);
          drawFrame(item, localProgress, speechProgress, totalRatio);

          const pct = Math.min(96, Math.round(18 + totalRatio * 78));
          onProgress?.(
            pct,
            `Đang xuất cảnh ${i + 1}/${preparedScenes.length} (${Math.round(elapsedTotal + elapsedMs / 1000)}s/${Math.round(totalDurationSec)}s)...`
          );

          if (elapsedMs >= sceneDurMs) {
            resolve();
          } else {
            window.setTimeout(renderStep, 40);
          }
        };
        renderStep();
      });

      if (audioSource) {
        try {
          audioSource.stop();
        } catch {
          // ended naturally
        }
      }
      elapsedTotal += item.durationSec;
    }

    drawFrame(preparedScenes[preparedScenes.length - 1], 1, 1, 1);
    await new Promise((resolve) => window.setTimeout(resolve, 250));

    onProgress?.(98, "Đang đóng gói & ghi thời lượng tệp video...");
    bgmHandle.stop();
    try {
      keepAliveOsc.stop();
    } catch {
      // ignore
    }
    try {
      if (recorder.state === "recording") {
        recorder.requestData();
      }
    } catch {
      // ignore
    }
    recorder.stop();
    await recorderStopped;

    let rawBlob = new Blob(chunks, { type: finalMime });
    if (ext === "webm") {
      rawBlob = await patchWebmDuration(rawBlob, totalDurationSec * 1000);
    }
    outputBlob = rawBlob;
  }

  await audioCtx.close().catch(() => {});

  if (!outputBlob || outputBlob.size < 4096) {
    throw new Error("Tệp video tạo ra bị rỗng. Vui lòng thử lại trên Chrome/Safari phiên bản mới.");
  }

  const safeSlug = product.name
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/(^-|-$)/g, "")
    .slice(0, 36);
  const fileName = `vidsale-${formatId}-${isPro ? "pro" : "free"}-${safeSlug || "video"}.${ext}`;

  const downloadUrl = URL.createObjectURL(outputBlob);
  const a = document.createElement("a");
  a.href = downloadUrl;
  a.download = fileName;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  // Keep Blob URL alive for 60s so mobile Android Chrome Download Manager completes writing 100% of the file
  window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 60_000);

  onProgress?.(100, "Tải video hoàn tất!");
  return {
    fileName,
    mimeType: outputBlob.type || finalMime,
    sizeBytes: outputBlob.size,
  };
}
