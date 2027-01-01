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
import { startProceduralBgm } from "./bgmSynth";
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
  if (aspectRatio === "1:1") return { width: 720, height: 720 };
  if (aspectRatio === "16:9") return { width: 1280, height: 720 };
  return { width: 720, height: 1280 };
}

/**
 * Parses the exact scene duration from timeRange (e.g. "10-25s" -> 15s, "18-50s" -> 32s)
 * without artificially capping 45s/60s scenes.
 */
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

/**
 * Pre-renders a smooth ambient blurred backdrop ONCE per scene using a tiny
 * downscaled offscreen canvas (hardware bilinear blur in <1ms instead of 250ms/frame ctx.filter!).
 */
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

  // Attempt 1: Server TTS endpoint (when running with Express backend)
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

  // Attempt 2: Direct browser Vietnamese neural TTS (works natively on static GitHub Pages!)
  const clientTts = await synthesizeVietnameseTtsClient(text, sceneVoice);
  if (clientTts) {
    const dataUrl = `data:${clientTts.mimeType};base64,${clientTts.audioBase64}`;
    cachedAudioUrls?.set(cacheKey, dataUrl);

    // Decode each chunk independently and join PCM cleanly (zero MP3 stitch dropouts!)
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
        // skip corrupted chunk if any
      }
    }
    const merged = concatAudioBuffers(audioCtx, decodedChunks);
    if (merged) return merged;

    return await decodeDataUrlToAudioBuffer(dataUrl, audioCtx);
  }

  return null;
}

/**
 * Picks the most reliable MediaRecorder container with working WebAudio muxing.
 * WebM (VP8/VP9 + Opus) is rock-solid on Chrome/Edge/Firefox/Android; MP4 is used on Safari/iOS.
 */
function pickSupportedRecorderMime(): { mimeType: string; ext: string } {
  if (typeof MediaRecorder === "undefined") {
    throw new Error("Trình duyệt không hỗ trợ xuất video trực tiếp (MediaRecorder).");
  }
  const candidates = [
    { mimeType: "video/webm;codecs=vp8,opus", ext: "webm" },
    { mimeType: "video/webm;codecs=vp9,opus", ext: "webm" },
    { mimeType: "video/webm", ext: "webm" },
    { mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", ext: "mp4" },
    { mimeType: "video/mp4", ext: "mp4" },
  ];
  for (const c of candidates) {
    if (MediaRecorder.isTypeSupported(c.mimeType)) {
      return c;
    }
  }
  return { mimeType: "", ext: "webm" };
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
  const { mimeType, ext } = pickSupportedRecorderMime();

  onProgress?.(5, "Đang chuẩn bị giọng đọc AI tiếng Việt, nhạc nền và hình ảnh...");

  // Ensure Be Vietnam Pro webfont is loaded before rendering subtitles onto Canvas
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
    readingSpeed === "fast" ? 1.15 : readingSpeed === "slow" ? 0.92 : 1.03;

  const isPortrait = height > width;
  const isLandscape = width > height;
  const padX = Math.round(width * 0.055);
  const topY = Math.round(height * 0.04);
  const pillH = isLandscape ? 48 : 54;
  const cardX = isPortrait ? padX : isLandscape ? Math.round(width * 0.13) : padX;
  const cardW = width - cardX * 2;
  const cardY = topY + pillH + Math.round(height * (isLandscape ? 0.025 : 0.032));
  const subBoxH = isPortrait ? 92 : 78;
  const subBoxY = height - subBoxH - (isLandscape ? 28 : 36);
  const cardH = Math.max(240, subBoxY - cardY - 22);

  // Prepare images, pre-blurred backdrops, and REAL voiceover AudioBuffers for all scenes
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

      // Pre-compute fast blurred studio backdrops ONCE (eliminates mobile 250ms/frame GPU lag!)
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
      // Guarantee exported video matches at least the full target duration shown in the app
      // AND never cuts off longer voiceover sentences!
      const durationSec = Math.max(targetSceneSec, speechDurationSec + 0.35);

      const subtitleSegments = buildTimedSubtitleSegments(
        scene.dialogue,
        width >= 1000 ? 40 : 28,
        width >= 1000 ? 8 : 6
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

  // Enforce strict minimum 60s (1 minute+) exported video duration even for legacy/shortened scripts
  const rawTotalSec = preparedScenes.reduce((acc, s) => acc + s.durationSec, 0);
  if (rawTotalSec > 0 && rawTotalSec < minTotalRequiredSec) {
    const scaleFactor = minTotalRequiredSec / rawTotalSec;
    for (const item of preparedScenes) {
      item.durationSec = Math.max(item.speechDurationSec + 0.35, item.durationSec * scaleFactor);
    }
  }

  const avatarImg = await avatarImgPromise;
  const totalDurationSec = preparedScenes.reduce((acc, s) => acc + s.durationSec, 0);

  onProgress?.(18, "Đang ghi hình HD kèm giọng đọc & phụ đề chạy chữ...");

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d", { alpha: false });
  if (!ctx) {
    await audioCtx.close().catch(() => {});
    throw new Error("Không thể khởi tạo bộ vẽ video Canvas 2D.");
  }

  // Audio master bus -> MediaStreamDestination (voiceover at 1.0 + soft ducked BGM + keep-alive)
  const audioDest = audioCtx.createMediaStreamDestination();
  const voiceMasterGain = audioCtx.createGain();
  voiceMasterGain.gain.value = 1.0;
  voiceMasterGain.connect(audioDest);

  const keepAliveOsc = audioCtx.createOscillator();
  const keepAliveGain = audioCtx.createGain();
  keepAliveOsc.frequency.value = 440;
  keepAliveGain.gain.value = 0.00001; // inaudible non-zero PCM signal keeps audio track active continuously
  keepAliveOsc.connect(keepAliveGain);
  keepAliveGain.connect(audioDest);
  keepAliveOsc.start();

  // Start subtle procedural background music bed if enabled
  const bgmHandle = startProceduralBgm(audioCtx, audioDest, bgmMood, 0.075);

  const canvasStream = canvas.captureStream(30);
  const videoTrack = canvasStream.getVideoTracks()[0] as MediaStreamTrack & {
    requestFrame?: () => void;
  };
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...audioDest.stream.getAudioTracks(),
  ]);

  const chunks: Blob[] = [];
  const recorder = mimeType
    ? new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: isLandscape ? 4_200_000 : 3_500_000,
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

  const hasMeaningfulPrice =
    !isEditorial &&
    Boolean(product.price) &&
    !/miễn phí|không áp dụng|n\/a/i.test(product.price);

  const hasMeaningfulRating =
    !isEditorial &&
    Boolean(product.rating) &&
    product.soldCount !== "N/A";

  const newsKickerLabel = product.sourceAuthor || product.category || "Điểm Tin Hôm Nay";

  // Draw one razor-sharp frame for a given scene, visual progress (0..1), speech progress (0..1), and overall progress (0..1)
  const drawFrame = (
    item: (typeof preparedScenes)[number],
    sceneProgress: number,
    speechProgress: number,
    totalRatio: number
  ) => {
    const { index, productImg, bgBackdrop, cardBackdrop, imgObj } = item;

    // 1. Base background + fast pre-blurred ambient backdrop (0.2ms!)
    ctx.fillStyle = "#0B0B10";
    ctx.fillRect(0, 0, width, height);
    if (bgBackdrop) {
      ctx.drawImage(bgBackdrop, 0, 0, width, height);
    }

    // Studio depth vignette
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
      const wmW = 128;
      const wmH = 40;
      const wmX = width - padX - wmW;
      const wmY = topY + Math.round((pillH - wmH) / 2);
      ctx.save();
      drawRoundedRect(ctx, wmX, wmY, wmW, wmH, 10);
      ctx.fillStyle = "rgba(0, 0, 0, 0.65)";
      ctx.fill();
      ctx.font = '800 22px "Be Vietnam Pro", system-ui, sans-serif';
      ctx.textBaseline = "middle";
      ctx.textAlign = "left";
      ctx.fillStyle = "#A78BFA";
      ctx.fillText("Vid", wmX + 16, wmY + wmH / 2 + 1);
      const vidW = ctx.measureText("Vid").width;
      ctx.fillStyle = "#F472B6";
      ctx.fillText("Sale", wmX + 16 + vidW, wmY + wmH / 2 + 1);
      ctx.restore();
    }

    // 4. Center Framed Hero Card (clean uncropped studio fit + alternating Ken Burns + subtle fade-in)
    ctx.save();
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 26);
    ctx.fillStyle = "#12121A";
    ctx.fill();
    ctx.clip();

    const sceneFadeIn = Math.min(1, sceneProgress / 0.06);
    ctx.globalAlpha = 0.72 + 0.28 * sceneFadeIn;

    if (productImg) {
      if (cardBackdrop) {
        ctx.drawImage(cardBackdrop, cardX, cardY, cardW, cardH);
      }
      // Alternating smooth Ken Burns zoom & slight horizontal drift
      const zoom = index % 2 === 0 ? 1 + 0.05 * sceneProgress : 1.05 - 0.05 * sceneProgress;
      const panX = index % 2 === 0 ? (sceneProgress - 0.5) * 14 : (0.5 - sceneProgress) * 14;
      const containScale =
        Math.min((cardW * 0.94) / productImg.width, (cardH * 0.94) / productImg.height) * zoom;
      const fw = productImg.width * containScale;
      const fh = productImg.height * containScale;
      ctx.drawImage(
        productImg,
        cardX + (cardW - fw) / 2 + panX,
        cardY + (cardH - fh) / 2,
        fw,
        fh
      );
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

    // FORMAT-AWARE HERO CARD OVERLAYS (Zero internal scene labels!)
    if (formatId === "news") {
      // Crisp Crimson Broadcast Kicker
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

      // Headline Chyron at bottom of hero card on opening and closing scenes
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

    // Card crisp border
    ctx.save();
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 26);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // 5. Lower-Third Single-Line Dynamic Script Subtitle (3 Styles: highlight, broadcast, minimal)
    const activeSub = getActiveSubtitleState(item.subtitleSegments, speechProgress, true);
    const subBoxX = padX;
    const subBoxW = width - padX * 2;

    ctx.save();
    if (captionStyle === "broadcast") {
      drawRoundedRect(ctx, subBoxX, subBoxY, subBoxW, subBoxH, 14);
      ctx.fillStyle = "rgba(11, 15, 26, 0.92)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
      // Left format accent bar
      ctx.fillStyle = formatSpec.accentHex;
      drawRoundedRect(ctx, subBoxX, subBoxY, 10, subBoxH, 4);
      ctx.fill();
    } else if (captionStyle === "highlight") {
      drawRoundedRect(ctx, subBoxX, subBoxY, subBoxW, subBoxH, 22);
      ctx.fillStyle = "rgba(8, 8, 14, 0.88)";
      ctx.fill();
      ctx.strokeStyle = "rgba(255, 255, 255, 0.18)";
      ctx.lineWidth = 1.5;
      ctx.stroke();
    }

    if (activeSub.segment && activeSub.segment.words.length > 0) {
      const fullLineText = activeSub.segment.text;
      const maxTextW = subBoxW - (captionStyle === "broadcast" ? 56 : 44);
      let fontSize = isPortrait ? 33 : 30;
      ctx.font = `800 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
      // Auto-scale cleanly so every spoken phrase ALWAYS fits on 1 crisp line without clipping
      while (fontSize > 19 && ctx.measureText(fullLineText).width > maxTextW) {
        fontSize -= 1;
        ctx.font = `800 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
      }

      const lineW = ctx.measureText(fullLineText).width;
      let cursorX = subBoxX + (subBoxW - lineW) / 2;
      const cursorY = subBoxY + subBoxH / 2 + 1;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";
      ctx.lineJoin = "round";
      ctx.lineWidth = captionStyle === "minimal" ? 6 : 4;
      ctx.strokeStyle = "rgba(0, 0, 0, 0.9)";

      for (let wi = 0; wi < activeSub.segment.words.length; wi++) {
        const word = activeSub.segment.words[wi].text;
        const isLit = wi < activeSub.litWordCount;
        ctx.strokeText(word, cursorX, cursorY);
        ctx.fillStyle =
          captionStyle === "broadcast"
            ? isLit
              ? "#FFFFFF"
              : "rgba(212, 212, 216, 0.78)"
            : isLit
              ? "#FACC15"
              : "rgba(255, 255, 255, 0.86)";
        ctx.fillText(word, cursorX, cursorY);
        cursorX += ctx.measureText(`${word} `).width;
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

  // Paint initial frame 0 before starting recorder so MediaRecorder never starts with a black frame
  drawFrame(preparedScenes[0], 0, 0, 0);
  videoTrack?.requestFrame?.();

  // Start recording with 200ms timeslice so chunks flush continuously across the full video length
  recorder.start(200);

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

        // Lock running subtitles to the exact WebAudio playback clock when voiceover is playing
        const spokenElapsedSec = item.audioBuffer
          ? Math.max(0, audioCtx.currentTime - audioStartCtxTime)
          : elapsedMs / 1000;
        const speechProgress = computeSyncedSpeechProgress(
          spokenElapsedSec,
          item.speechDurationSec
        );

        const totalRatio = Math.min(1, (elapsedTotal + elapsedMs / 1000) / totalDurationSec);
        drawFrame(item, localProgress, speechProgress, totalRatio);
        videoTrack?.requestFrame?.();

        const pct = Math.min(96, Math.round(18 + totalRatio * 78));
        onProgress?.(
          pct,
          `Đang xuất cảnh ${i + 1}/${preparedScenes.length} (${Math.round(elapsedTotal + elapsedMs / 1000)}s/${Math.round(totalDurationSec)}s)...`
        );

        if (elapsedMs >= sceneDurMs) {
          resolve();
        } else {
          window.setTimeout(renderStep, 33);
        }
      };
      renderStep();
    });

    if (audioSource) {
      try {
        audioSource.stop();
      } catch {
        // already ended naturally
      }
    }
    elapsedTotal += item.durationSec;
  }

  // Flush final completed frame briefly before stopping recorder so trailing audio/video never clips
  drawFrame(preparedScenes[preparedScenes.length - 1], 1, 1, 1);
  videoTrack?.requestFrame?.();
  await new Promise((resolve) => window.setTimeout(resolve, 220));

  onProgress?.(98, "Đang đóng gói tệp video...");
  bgmHandle.stop();
  try {
    keepAliveOsc.stop();
  } catch {
    // ignore
  }
  recorder.stop();
  await recorderStopped;
  await audioCtx.close().catch(() => {});

  const outputBlob = new Blob(chunks, { type: mimeType || "video/webm" });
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
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  window.setTimeout(() => URL.revokeObjectURL(downloadUrl), 4000);

  onProgress?.(100, "Tải video hoàn tất!");
  return {
    fileName,
    mimeType: outputBlob.type || "video/webm",
    sizeBytes: outputBlob.size,
  };
}
