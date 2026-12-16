import type {
  AIAvatar,
  ProductInfo,
  ReadingSpeed,
  ScriptScene,
  VideoStyleConfig,
  VoiceOption,
} from "../types";
import {
  buildTimedSubtitleSegments,
  computeSyncedSpeechProgress,
  getActiveSubtitleState,
} from "./subtitleSync";
import { postApiJson } from "./clientApi";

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

function parseSceneFallbackSeconds(timeRange: string, fallback: number): number {
  const match = timeRange.match(/(\d+)\s*[-–]\s*(\d+)/);
  if (match) {
    const start = Number(match[1]);
    const end = Number(match[2]);
    if (end > start) return Math.min(18, Math.max(3, end - start));
  }
  return Math.max(4, fallback);
}

function loadImageElement(src?: string): Promise<HTMLImageElement | null> {
  if (!src) return Promise.resolve(null);
  return new Promise((resolve) => {
    const img = new Image();
    img.crossOrigin = "anonymous";
    const timer = window.setTimeout(() => resolve(null), 6000);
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
  let dataUrl = cachedAudioUrls?.get(cacheKey);

  if (!dataUrl) {
    const apiRes = await postApiJson<{
      audioBase64?: string;
      mimeType?: string;
    }>("/api/tts", {
      text,
      voiceLabel: sceneVoice,
      speed: readingSpeed,
    });
    if (!apiRes.ok || !apiRes.data.audioBase64) return null;
    dataUrl = `data:${apiRes.data.mimeType || "audio/mpeg"};base64,${apiRes.data.audioBase64}`;
    cachedAudioUrls?.set(cacheKey, dataUrl);
  }

  try {
    const rawResp = await fetch(dataUrl);
    const arrayBuffer = await rawResp.arrayBuffer();
    return await audioCtx.decodeAudioData(arrayBuffer.slice(0));
  } catch {
    return null;
  }
}

function pickSupportedRecorderMime(): { mimeType: string; ext: string } {
  const candidates = [
    { mimeType: "video/mp4;codecs=avc1.42E01E,mp4a.40.2", ext: "mp4" },
    { mimeType: "video/mp4", ext: "mp4" },
    { mimeType: "video/webm;codecs=vp9,opus", ext: "webm" },
    { mimeType: "video/webm;codecs=vp8,opus", ext: "webm" },
    { mimeType: "video/webm", ext: "webm" },
  ];
  if (typeof MediaRecorder === "undefined") {
    throw new Error("Trình duyệt không hỗ trợ xuất video trực tiếp (MediaRecorder).");
  }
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

  const { width, height } = getCanvasDimensions(styleConfig.aspectRatio);
  const { mimeType, ext } = pickSupportedRecorderMime();

  onProgress?.(5, "Đang chuẩn bị giọng đọc AI và hình ảnh sắc nét...");

  const AudioCtx =
    window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
  const audioCtx = new AudioCtx();
  if (audioCtx.state === "suspended") {
    await audioCtx.resume().catch(() => {});
  }

  const playbackRate =
    readingSpeed === "fast" ? 1.16 : readingSpeed === "slow" ? 0.92 : 1.04;

  // Prepare images & audio buffers for all scenes in parallel
  const avatarImgPromise = loadImageElement(avatar.imageUrl);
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
      const fallbackDur = parseSceneFallbackSeconds(
        scene.timeRange,
        Math.round(styleConfig.duration / Math.max(scenes.length, 1))
      );
      const speechDurationSec = audioBuffer
        ? Math.max(1.5, audioBuffer.duration / playbackRate)
        : fallbackDur;
      const durationSec = audioBuffer
        ? Math.max(2.0, speechDurationSec + 0.25)
        : fallbackDur;
      const subtitleSegments = buildTimedSubtitleSegments(
        scene.dialogue,
        width >= 1000 ? 42 : 30,
        width >= 1000 ? 8 : 6
      );

      return {
        scene,
        index: idx,
        imgObj,
        productImg,
        audioBuffer,
        speechDurationSec,
        durationSec,
        subtitleSegments,
      };
    })
  );

  const avatarImg = await avatarImgPromise;
  const totalDurationSec = preparedScenes.reduce((acc, s) => acc + s.durationSec, 0);

  onProgress?.(20, "Đang kết xuất video HD kèm giọng đọc...");

  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    await audioCtx.close().catch(() => {});
    throw new Error("Không thể khởi tạo bộ vẽ video Canvas 2D.");
  }

  const audioDest = audioCtx.createMediaStreamDestination();
  // Keep a silent keep-alive oscillator connected so MediaRecorder always has a valid audio clock even on static hosting
  const keepAliveOsc = audioCtx.createOscillator();
  const keepAliveGain = audioCtx.createGain();
  keepAliveGain.gain.value = 0;
  keepAliveOsc.connect(keepAliveGain);
  keepAliveGain.connect(audioDest);
  keepAliveOsc.start();

  const canvasStream = canvas.captureStream(30);
  const combinedStream = new MediaStream([
    ...canvasStream.getVideoTracks(),
    ...audioDest.stream.getAudioTracks(),
  ]);

  const chunks: Blob[] = [];
  const recorder = mimeType
    ? new MediaRecorder(combinedStream, {
        mimeType,
        videoBitsPerSecond: 4_000_000,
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

  // Draw one crisp frame for a given scene, visual progress (0..1), and speech progress (0..1)
  const drawFrame = (
    item: (typeof preparedScenes)[number],
    sceneProgress: number,
    speechProgress: number
  ) => {
    const { scene, index, productImg, imgObj } = item;

    // 1. Base background
    ctx.fillStyle = "#0B0B10";
    ctx.fillRect(0, 0, width, height);

    // 2. Ambient blurred backdrop from product image
    if (productImg) {
      ctx.save();
      ctx.filter = "blur(32px) brightness(0.42)";
      const scaleCover = Math.max(width / productImg.width, height / productImg.height) * 1.15;
      const bw = productImg.width * scaleCover;
      const bh = productImg.height * scaleCover;
      ctx.drawImage(productImg, (width - bw) / 2, (height - bh) / 2, bw, bh);
      ctx.restore();
    }

    // Gradient vignette for studio depth
    const grad = ctx.createLinearGradient(0, 0, 0, height);
    grad.addColorStop(0, "rgba(9, 9, 14, 0.82)");
    grad.addColorStop(0.45, "rgba(9, 9, 14, 0.25)");
    grad.addColorStop(1, "rgba(9, 9, 14, 0.92)");
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    const padX = Math.round(width * 0.055);
    const topY = Math.round(height * 0.04);

    // 3. Top Left Presenter Pill
    const pillH = 54;
    ctx.font = '700 22px "Be Vietnam Pro", system-ui, sans-serif';
    const nameWidth = ctx.measureText(avatar.name).width;
    const pillW = Math.min(width * 0.5, 68 + nameWidth + 28);

    ctx.save();
    drawRoundedRect(ctx, padX, topY, pillW, pillH, pillH / 2);
    ctx.fillStyle = "rgba(0, 0, 0, 0.62)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.16)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    // Circular avatar
    const avR = 20;
    const avCx = padX + 28;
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
      ctx.fillStyle = "#7C3AED";
      ctx.fillRect(avCx - avR, avCy - avR, avR * 2, avR * 2);
    }
    ctx.restore();

    ctx.fillStyle = "#FFFFFF";
    ctx.textBaseline = "middle";
    ctx.textAlign = "left";
    ctx.fillText(avatar.name, padX + 58, avCy + 1);
    ctx.restore();

    // 4. Optional Free Tier Watermark ("VidSale")
    if (!isPro) {
      const wmW = 128;
      const wmH = 40;
      const wmX = width - padX - wmW;
      const wmY = topY + 7;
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

    // 5. Center Framed Hero Product Card (uncropped studio fit + subtle Ken Burns zoom)
    const isPortrait = height >= width;
    const cardX = isPortrait ? padX : Math.round(width * 0.14);
    const cardW = width - cardX * 2;
    const cardY = topY + pillH + Math.round(height * 0.035);
    const subtitleAreaH = isPortrait ? Math.round(height * 0.16) : Math.round(height * 0.19);
    const cardH = Math.max(240, height - cardY - subtitleAreaH - 46);

    ctx.save();
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
    ctx.fillStyle = "#12121A";
    ctx.fill();
    ctx.clip();

    if (productImg) {
      // Soft ambient fill inside card
      ctx.save();
      ctx.filter = "blur(24px) brightness(0.55)";
      const coverScale = Math.max(cardW / productImg.width, cardH / productImg.height) * 1.12;
      const cw = productImg.width * coverScale;
      const ch = productImg.height * coverScale;
      ctx.drawImage(productImg, cardX + (cardW - cw) / 2, cardY + (cardH - ch) / 2, cw, ch);
      ctx.restore();

      // Razor-sharp uncropped foreground product with smooth Ken Burns zoom (1.0 -> 1.04)
      const zoom = 1 + 0.04 * sceneProgress;
      const containScale =
        Math.min((cardW * 0.94) / productImg.width, (cardH * 0.94) / productImg.height) * zoom;
      const fw = productImg.width * containScale;
      const fh = productImg.height * containScale;
      ctx.drawImage(productImg, cardX + (cardW - fw) / 2, cardY + (cardH - fh) / 2, fw, fh);
    } else {
      // Stylized gradient fallback card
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

    // Proof badges on Scene 3 (Rating/Sold) and Scene 4 (Price)
    if (index === 2) {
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
    } else if (index >= 3) {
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

    // Card subtle crisp border
    ctx.save();
    drawRoundedRect(ctx, cardX, cardY, cardW, cardH, 28);
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.restore();

    // 6. Scene Tag right under card
    const tagY = cardY + cardH + 28;
    ctx.font = '600 20px "Be Vietnam Pro", system-ui, sans-serif';
    ctx.textAlign = "center";
    ctx.textBaseline = "middle";
    ctx.fillStyle = "#C4B5FD";
    const sceneLabel = `${scene.timeRange} · ${imgObj?.label || scene.label}`;
    ctx.fillText(sceneLabel, width / 2, tagY, width - padX * 2);

    // 7. Lower-Third Single-Line Dynamic Subtitle Box (strictly 1 line, synced to real audio)
    const activeSub = getActiveSubtitleState(item.subtitleSegments, speechProgress, true);
    const subBoxX = padX;
    const subBoxW = width - padX * 2;
    const subBoxH = isPortrait ? 86 : 78;
    const subBoxY = height - subBoxH - 42;

    ctx.save();
    drawRoundedRect(ctx, subBoxX, subBoxY, subBoxW, subBoxH, 20);
    ctx.fillStyle = "rgba(0, 0, 0, 0.84)";
    ctx.fill();
    ctx.strokeStyle = "rgba(255, 255, 255, 0.14)";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    if (activeSub.segment && activeSub.segment.words.length > 0) {
      const fullLineText = activeSub.segment.text;
      const maxTextW = subBoxW - 44;
      let fontSize = isPortrait ? 32 : 30;
      ctx.font = `800 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
      // Auto-scale down cleanly if needed so text ALWAYS fits on 1 single crisp line without clipping
      while (fontSize > 20 && ctx.measureText(fullLineText).width > maxTextW) {
        fontSize -= 1;
        ctx.font = `800 ${fontSize}px "Be Vietnam Pro", system-ui, sans-serif`;
      }

      const lineW = ctx.measureText(fullLineText).width;
      let cursorX = subBoxX + (subBoxW - lineW) / 2;
      const cursorY = subBoxY + subBoxH / 2 + 1;
      ctx.textAlign = "left";
      ctx.textBaseline = "middle";

      for (let wi = 0; wi < activeSub.segment.words.length; wi++) {
        const word = activeSub.segment.words[wi].text;
        const isLit = wi < activeSub.litWordCount;
        ctx.fillStyle = isLit ? "#FACC15" : "rgba(255, 255, 255, 0.72)";
        ctx.fillText(word, cursorX, cursorY);
        cursorX += ctx.measureText(`${word} `).width;
      }
    }
    ctx.restore();

    // 8. Subtle Bottom Progress Line
    const barY = height - 16;
    ctx.fillStyle = "rgba(255, 255, 255, 0.16)";
    drawRoundedRect(ctx, padX, barY, width - padX * 2, 6, 3);
    ctx.fill();
  };

  // Start recording and play each scene's real voiceover synchronized into MediaRecorder
  recorder.start(250);

  let elapsedTotal = 0;
  for (let i = 0; i < preparedScenes.length; i++) {
    const item = preparedScenes[i];
    const sceneDurMs = item.durationSec * 1000;

    let audioSource: AudioBufferSourceNode | null = null;
    if (item.audioBuffer) {
      audioSource = audioCtx.createBufferSource();
      audioSource.buffer = item.audioBuffer;
      audioSource.playbackRate.value = playbackRate;
      audioSource.connect(audioDest);
      audioSource.start(audioCtx.currentTime + 0.02);
    }

    const startTime = performance.now();
    await new Promise<void>((resolve) => {
      const tick = () => {
        const now = performance.now();
        const elapsed = now - startTime;
        const localProgress = Math.min(1, elapsed / sceneDurMs);
        const speechProgress = computeSyncedSpeechProgress(
          elapsed / 1000,
          item.speechDurationSec
        );
        drawFrame(item, localProgress, speechProgress);

        // Draw overall progress fill on top of bar
        const totalRatio = Math.min(1, (elapsedTotal + (elapsed / 1000)) / totalDurationSec);
        const padX = Math.round(width * 0.055);
        const barY = height - 16;
        const progGrad = ctx.createLinearGradient(padX, barY, width - padX, barY);
        progGrad.addColorStop(0, "#7C3AED");
        progGrad.addColorStop(0.5, "#EC4899");
        progGrad.addColorStop(1, "#FACC15");
        ctx.fillStyle = progGrad;
        drawRoundedRect(ctx, padX, barY, Math.max(8, (width - padX * 2) * totalRatio), 6, 3);
        ctx.fill();

        const pct = Math.min(96, Math.round(20 + totalRatio * 76));
        onProgress?.(pct, `Đang xuất cảnh ${i + 1}/${preparedScenes.length} kèm giọng đọc...`);

        if (elapsed >= sceneDurMs) {
          resolve();
        } else {
          window.setTimeout(tick, 33);
        }
      };
      tick();
    });

    if (audioSource) {
      try {
        audioSource.stop();
      } catch {
        // already ended
      }
    }
    elapsedTotal += item.durationSec;
  }

  onProgress?.(98, "Đang đóng gói tệp video...");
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
  const fileName = `vidsale-${isPro ? "pro" : "free"}-${safeSlug || "affiliate-video"}.${ext}`;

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
