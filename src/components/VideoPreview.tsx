import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  Download,
  Film,
  Heart,
  Loader2,
  MessageCircle,
  Mic,
  Pause,
  Play,
  Plus,
  RefreshCw,
  RotateCcw,
  Share2,
  ShoppingBag,
  Smartphone,
  Star,
  Upload,
  Video,
  Volume2,
  VolumeX,
  Zap,
} from "lucide-react";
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
} from "../utils/subtitleSync";
import { exportAffiliateVideo } from "../utils/videoExporter";
import { AvatarVisual, ProductVisual } from "./VisualAsset";

interface VideoPreviewProps {
  product: ProductInfo;
  scenes: ScriptScene[];
  activeSceneIndex: number;
  onSelectSceneIndex: (index: number) => void;
  avatar: AIAvatar;
  voice: VoiceOption;
  readingSpeed?: ReadingSpeed;
  styleConfig: VideoStyleConfig;
  isPro: boolean;
  generationVersion?: number;
  compact?: boolean;
  onRegenerateScript?: () => void;
  isGenerating?: boolean;
  onChangeVoice?: (voice: VoiceOption) => void;
  onUploadRealClip?: (file: File) => void;
  onOpenShareModal?: () => void;
  onVideoDownloaded?: (fileName: string) => void;
  onStartNewVideo?: () => void;
}

const VOICE_LIST: VoiceOption[] = [
  "Giọng Nữ Miền Bắc",
  "Giọng Nữ Miền Nam",
  "Giọng Nam Miền Bắc",
  "Giọng Nam Miền Nam",
];

function parseSceneDurationSeconds(timeRange: string, fallback: number): number {
  const match = timeRange.match(/(\d+)\s*[-–]\s*(\d+)/);
  if (match) {
    const start = Number(match[1]);
    const end = Number(match[2]);
    if (end > start) return end - start;
  }
  return fallback;
}

export function VideoPreview({
  product,
  scenes,
  activeSceneIndex,
  onSelectSceneIndex,
  avatar,
  voice,
  readingSpeed = "normal",
  styleConfig,
  isPro,
  generationVersion = 0,
  compact = false,
  onRegenerateScript,
  isGenerating = false,
  onChangeVoice,
  onUploadRealClip,
  onOpenShareModal,
  onVideoDownloaded,
  onStartNewVideo,
}: VideoPreviewProps) {
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [sceneProgress, setSceneProgress] = useState(0); // 0..1 within current scene
  const [speechProgress, setSpeechProgress] = useState(0); // 0..1 speech-trimmed sync for 1-line captions
  // Default = CLEAN export video frame (no fake TikTok like/comment/share buttons inside video!)
  const [previewMode, setPreviewMode] = useState<"clean" | "tiktok-ui">("clean");
  const [liked, setLiked] = useState(false);
  const [showVoicePicker, setShowVoicePicker] = useState(false);
  const [isExportingVideo, setIsExportingVideo] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatusText, setExportStatusText] = useState("");
  const [exportError, setExportError] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const inflightTtsRef = useRef<Map<string, Promise<string>>>(new Map());
  const playTokenRef = useRef(0);
  const fallbackTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);

  const safeIndex = Math.min(activeSceneIndex, Math.max(scenes.length - 1, 0));
  const currentScene = scenes[safeIndex] || scenes[0];

  const sceneDurations = useMemo(
    () =>
      scenes.map((s) =>
        parseSceneDurationSeconds(
          s.timeRange,
          Math.max(4, Math.round(styleConfig.duration / Math.max(scenes.length, 1)))
        )
      ),
    [scenes, styleConfig.duration]
  );

  const totalDuration = useMemo(
    () => Math.max(sceneDurations.reduce((acc, d) => acc + d, 0), 1),
    [sceneDurations]
  );

  const elapsedSec = useMemo(() => {
    const before = sceneDurations.slice(0, safeIndex).reduce((a, b) => a + b, 0);
    const currentDur = sceneDurations[safeIndex] || 5;
    return Math.min(totalDuration, before + sceneProgress * currentDur);
  }, [sceneDurations, safeIndex, sceneProgress, totalDuration]);

  const clearFallbackTimer = useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      window.clearInterval(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (rafRef.current !== null) {
      window.cancelAnimationFrame(rafRef.current);
      rafRef.current = null;
    }
  }, []);

  const stopAudio = useCallback(() => {
    clearFallbackTimer();
    if (typeof window !== "undefined" && "speechSynthesis" in window) {
      try {
        window.speechSynthesis.cancel();
      } catch {
        // ignore speechSynthesis errors
      }
    }
    if (audioElRef.current) {
      audioElRef.current.onended = null;
      audioElRef.current.ontimeupdate = null;
      audioElRef.current.onerror = null;
      audioElRef.current.pause();
    }
  }, [clearFallbackTimer]);

  // Fetch & cache real Vietnamese voiceover WAV from Gemini TTS
  const fetchSceneAudioUrl = useCallback(
    async (scene: ScriptScene): Promise<string> => {
      const text = scene.dialogue.trim();
      const sceneVoice = scene.voice || voice;
      const cacheKey = `${text}|${sceneVoice}|${readingSpeed}`;

      const cached = audioCacheRef.current.get(cacheKey);
      if (cached) return cached;

      const inflight = inflightTtsRef.current.get(cacheKey);
      if (inflight) return inflight;

      const reqPromise = (async () => {
        const res = await fetch("/api/tts", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({
            text,
            voiceLabel: sceneVoice,
            speed: readingSpeed,
          }),
        });
        const data = (await res.json()) as {
          audioBase64?: string;
          mimeType?: string;
          error?: string;
        };
        if (!res.ok || !data.audioBase64) {
          throw new Error(data.error || "Không thể tạo giọng đọc AI cho cảnh này.");
        }
        const dataUrl = `data:${data.mimeType || "audio/wav"};base64,${data.audioBase64}`;
        audioCacheRef.current.set(cacheKey, dataUrl);
        return dataUrl;
      })();

      inflightTtsRef.current.set(cacheKey, reqPromise);
      try {
        return await reqPromise;
      } finally {
        inflightTtsRef.current.delete(cacheKey);
      }
    },
    [voice, readingSpeed]
  );

  // Prefetch Scene 1 audio right after AI scan / video generation finishes so Play starts immediately
  useEffect(() => {
    if (generationVersion > 0 && scenes[0]?.dialogue?.trim()) {
      stopAudio();
      setIsPlaying(false);
      setSceneProgress(0);
      setSpeechProgress(0);
      setAudioError(null);
      onSelectSceneIndex(0);
      fetchSceneAudioUrl(scenes[0]).catch(() => {});
    }
  }, [generationVersion]);

  const advanceFromScene = useCallback(
    (fromIndex: number) => {
      if (fromIndex + 1 < scenes.length) {
        setSceneProgress(0);
        setSpeechProgress(0);
        onSelectSceneIndex(fromIndex + 1);
      } else {
        setIsPlaying(false);
        setSceneProgress(0);
        setSpeechProgress(0);
        onSelectSceneIndex(0);
      }
    },
    [scenes.length, onSelectSceneIndex]
  );

  // Drive playback for active scene (real Gemini TTS audio + smooth visual timer when muted)
  useEffect(() => {
    if (!isPlaying || !currentScene) {
      stopAudio();
      setIsLoadingAudio(false);
      return;
    }

    const token = ++playTokenRef.current;
    clearFallbackTimer();
    setAudioError(null);

    const startSilentVisualTimer = (durSec: number) => {
      const startMs = Date.now() - sceneProgress * durSec * 1000;
      fallbackTimerRef.current = window.setInterval(() => {
        if (playTokenRef.current !== token) return;
        const pct = (Date.now() - startMs) / (durSec * 1000);
        if (pct >= 1) {
          clearFallbackTimer();
          advanceFromScene(safeIndex);
        } else {
          const clamped = Math.max(0, Math.min(1, pct));
          setSceneProgress(clamped);
          setSpeechProgress(clamped);
        }
      }, 45);
    };

    if (isMuted || !currentScene.dialogue.trim()) {
      setIsLoadingAudio(false);
      if (audioElRef.current) audioElRef.current.pause();
      startSilentVisualTimer(sceneDurations[safeIndex] || 5);
      return () => {
        stopAudio();
      };
    }

    const playbackRate =
      readingSpeed === "fast" ? 1.16 : readingSpeed === "slow" ? 0.92 : 1.04;

    const speakWithBrowserFallback = (text: string, durSec: number) => {
      if (typeof window !== "undefined" && "speechSynthesis" in window && text.trim()) {
        try {
          window.speechSynthesis.cancel();
          const utter = new SpeechSynthesisUtterance(text);
          utter.lang = "vi-VN";
          utter.rate = playbackRate;
          const voices = window.speechSynthesis.getVoices();
          const viVoice = voices.find((v) => v.lang.toLowerCase().startsWith("vi"));
          if (viVoice) utter.voice = viVoice;
          window.speechSynthesis.speak(utter);
        } catch {
          // ignore if speechSynthesis unavailable
        }
      }
      startSilentVisualTimer(durSec);
    };

    const runAudioScene = async () => {
      try {
        setIsLoadingAudio(true);
        const audioUrl = await fetchSceneAudioUrl(currentScene);
        if (playTokenRef.current !== token) return;

        // Prefetch next scene in background for gapless playback
        const nextScene = scenes[safeIndex + 1];
        if (nextScene?.dialogue?.trim()) {
          fetchSceneAudioUrl(nextScene).catch(() => {});
        }

        const audio = audioElRef.current || new Audio();
        audioElRef.current = audio;
        audio.pause();
        audio.src = audioUrl;
        audio.volume = 1;
        audio.muted = isMuted;
        audio.playbackRate = playbackRate;
        audio.currentTime = 0;
        setSceneProgress(0);
        setSpeechProgress(0);

        const syncFromAudio = () => {
          if (playTokenRef.current !== token) return;
          if (audio.duration && Number.isFinite(audio.duration) && audio.duration > 0) {
            setSceneProgress(Math.min(1, audio.currentTime / audio.duration));
            setSpeechProgress(computeSyncedSpeechProgress(audio.currentTime, audio.duration));
          }
        };

        const trackAudioProgress = () => {
          if (playTokenRef.current !== token) return;
          syncFromAudio();
          if (!audio.paused && !audio.ended) {
            rafRef.current = window.requestAnimationFrame(trackAudioProgress);
          }
        };

        audio.ontimeupdate = syncFromAudio;

        audio.onended = () => {
          if (playTokenRef.current !== token) return;
          clearFallbackTimer();
          advanceFromScene(safeIndex);
        };

        audio.onerror = () => {
          if (playTokenRef.current !== token) return;
          setIsLoadingAudio(false);
          speakWithBrowserFallback(currentScene.dialogue, sceneDurations[safeIndex] || 5);
        };

        setIsLoadingAudio(false);
        await audio.play();
        if (playTokenRef.current === token) {
          rafRef.current = window.requestAnimationFrame(trackAudioProgress);
        }
      } catch (err: unknown) {
        if (playTokenRef.current !== token) return;
        setIsLoadingAudio(false);
        const msg = err instanceof Error ? err.message : "";
        // If browser blocked autoplay or network had an issue, still play visual + browser speech
        if (msg && !msg.toLowerCase().includes("abort")) {
          setAudioError("Đang phát bằng giọng đọc dự phòng trên trình duyệt.");
        }
        speakWithBrowserFallback(currentScene.dialogue, sceneDurations[safeIndex] || 5);
      }
    };

    runAudioScene();

    return () => {
      stopAudio();
    };
  }, [isPlaying, safeIndex, currentScene?.id, currentScene?.dialogue, currentScene?.voice, isMuted, readingSpeed]);

  useEffect(() => {
    if (!videoElRef.current) return;
    if (isPlaying) {
      videoElRef.current.play().catch(() => {});
    } else {
      videoElRef.current.pause();
    }
  }, [isPlaying, currentScene?.id]);

  useEffect(() => {
    return () => {
      playTokenRef.current++;
      stopAudio();
    };
  }, [stopAudio]);

  // Unlock browser media playback synchronously on user click using a separate scratch Audio instance
  // (never touching audioElRef.current so it can never race with and pause the real voiceover!)
  const unlockAudioElement = () => {
    try {
      const scratch = new Audio(
        "data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA"
      );
      scratch.volume = 0;
      scratch.play().then(() => scratch.pause()).catch(() => {});
      if (!audioElRef.current) {
        audioElRef.current = new Audio();
      }
      audioElRef.current.muted = isMuted;
      audioElRef.current.volume = 1;
    } catch {
      // ignore unlock errors
    }
  };

  const handleExportDownloadVideo = async () => {
    if (isExportingVideo) return;
    setIsPlaying(false);
    stopAudio();
    setExportError(null);
    setIsExportingVideo(true);
    setExportProgress(5);
    setExportStatusText("Đang chuẩn bị giọng đọc AI và hình ảnh...");
    try {
      const result = await exportAffiliateVideo({
        product,
        scenes,
        avatar,
        voice,
        readingSpeed,
        styleConfig,
        isPro,
        cachedAudioUrls: audioCacheRef.current,
        onProgress: (pct, text) => {
          setExportProgress(pct);
          setExportStatusText(text);
        },
      });
      onVideoDownloaded?.(result.fileName);
    } catch (err: unknown) {
      const msg =
        err instanceof Error ? err.message : "Không thể xuất tệp video trên trình duyệt này.";
      setExportError(msg);
    } finally {
      window.setTimeout(() => {
        setIsExportingVideo(false);
      }, 900);
    }
  };

  const togglePlayPause = () => {
    setAudioError(null);
    if (!isPlaying) {
      unlockAudioElement();
      setIsPlaying(true);
    } else {
      setIsPlaying(false);
    }
  };

  const handleRestart = () => {
    stopAudio();
    setSceneProgress(0);
    setSpeechProgress(0);
    onSelectSceneIndex(0);
    setAudioError(null);
    unlockAudioElement();
    setIsPlaying(true);
  };

  const jumpToScene = (index: number) => {
    stopAudio();
    setSceneProgress(0);
    setSpeechProgress(0);
    onSelectSceneIndex(index);
  };

  const handleProgressClick = (e: React.MouseEvent<HTMLDivElement>) => {
    e.stopPropagation();
    const rect = e.currentTarget.getBoundingClientRect();
    const ratio = Math.max(0, Math.min(1, (e.clientX - rect.left) / rect.width));
    const targetSec = ratio * totalDuration;

    let cumulative = 0;
    for (let i = 0; i < sceneDurations.length; i++) {
      const segDur = sceneDurations[i] || 5;
      if (targetSec <= cumulative + segDur || i === sceneDurations.length - 1) {
        const localRatio = Math.max(0, Math.min(1, (targetSec - cumulative) / segDur));
        if (
          i === safeIndex &&
          audioElRef.current &&
          Number.isFinite(audioElRef.current.duration) &&
          audioElRef.current.duration > 0
        ) {
          audioElRef.current.currentTime = localRatio * audioElRef.current.duration;
          setSpeechProgress(
            computeSyncedSpeechProgress(audioElRef.current.currentTime, audioElRef.current.duration)
          );
        } else {
          setSpeechProgress(localRatio);
        }
        onSelectSceneIndex(i);
        setSceneProgress(localRatio);
        break;
      }
      cumulative += segDur;
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file && onUploadRealClip) {
      onUploadRealClip(file);
    }
    e.target.value = "";
  };

  const currentImage =
    product.images.find((img) => img.id === currentScene?.imageId) ||
    product.images.find((img) => img.selected) ||
    product.images[0];

  const progressPct = Math.min((elapsedSec / totalDuration) * 100, 100);

  const formatSec = (s: number) => {
    const sec = Math.floor(s);
    return `0:${sec < 10 ? "0" : ""}${sec}`;
  };

  const isTikTokSim = previewMode === "tiktok-ui";

  const subtitleSegments = useMemo(
    () =>
      buildTimedSubtitleSegments(
        currentScene?.dialogue || "",
        isTikTokSim ? 23 : 29,
        isTikTokSim ? 5 : 6
      ),
    [currentScene?.dialogue, isTikTokSim]
  );

  const activeSubtitle = useMemo(
    () => getActiveSubtitleState(subtitleSegments, speechProgress, isPlaying),
    [subtitleSegments, speechProgress, isPlaying]
  );

  const activeSegmentTextLen = activeSubtitle.segment?.text.length || 0;
  const subtitleFontClass =
    activeSegmentTextLen > 28
      ? "text-[11px]"
      : activeSegmentTextLen > 23
        ? "text-[12px]"
        : "text-[13px]";

  return (
    <div className={`${compact ? "" : "lg:sticky lg:top-20"} space-y-3.5`}>
      {/* Header + Clean Export vs TikTok Safe-Zone Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-white">Preview Video Trực Tiếp</h2>
          <p className="text-xs text-zinc-400">
            {isTikTokSim
              ? "Đang mô phỏng giao diện TikTok (nút tim/share không dính vào file video)"
              : `Video sạch ${styleConfig.aspectRatio} · Không chứa nút like/share/comment`}
          </p>
        </div>

        <div className="flex items-center gap-1 rounded-lg border border-[#262634] bg-[#14141A] p-0.5 text-[11px]">
          <button
            type="button"
            onClick={() => setPreviewMode("clean")}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              !isTikTokSim ? "bg-[#7C3AED] text-white" : "text-zinc-400 hover:text-white"
            }`}
          >
            <Video className="h-3 w-3" />
            <span>Video Sạch</span>
          </button>
          <button
            type="button"
            onClick={() => setPreviewMode("tiktok-ui")}
            className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              isTikTokSim ? "bg-[#EC4899] text-white" : "text-zinc-400 hover:text-white"
            }`}
          >
            <Smartphone className="h-3 w-3" />
            <span>Mô phỏng TikTok</span>
          </button>
        </div>
      </div>

      {/* 9:16 Studio Video Frame */}
      <div className="mx-auto w-full max-w-[332px] rounded-[30px] border-[5px] border-[#252532] bg-[#070709] p-2 shadow-2xl">
        <div
          onClick={togglePlayPause}
          role="button"
          tabIndex={0}
          onKeyDown={(e) => {
            if (e.key === " " || e.key === "Enter") {
              e.preventDefault();
              togglePlayPause();
            }
          }}
          aria-label={isPlaying ? "Bấm để tạm dừng video" : "Bấm để phát video kèm giọng đọc AI"}
          className="relative aspect-[9/16] w-full overflow-hidden rounded-[22px] bg-[#0B0B10] select-none cursor-pointer group flex flex-col"
        >
          {/* Ambient Background Layer (fills full 9:16 gracefully without distorting foreground product) */}
          {!currentScene?.isUserRealClip && currentImage?.imageUrl && (
            <img
              src={currentImage.imageUrl}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover scale-125 blur-2xl opacity-30"
            />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#09090E]/85 via-[#09090E]/35 to-[#09090E]/95" />

          {/* TOP SAFE ZONE (Header inside video: subtle AI presenter + optional Free watermark) */}
          <div className="relative z-20 flex items-center justify-between gap-2 px-3.5 pt-3.5">
            <div className="flex items-center gap-2 rounded-full bg-black/55 pr-2.5 pl-1 py-1 backdrop-blur-md border border-white/10">
              <div
                className={`h-6 w-6 overflow-hidden rounded-full border shrink-0 ${
                  isPlaying && !isMuted ? "border-[#FACC15]" : "border-white/30"
                }`}
              >
                <AvatarVisual avatar={avatar} className="h-full w-full" />
              </div>
              <span className="text-[11px] font-semibold text-white truncate max-w-[105px]">
                {avatar.name}
              </span>
              {isPlaying && !isMuted && !isLoadingAudio && (
                <span className="flex items-end gap-0.5 h-2.5" aria-label="Đang nói">
                  <span className="w-0.5 h-full bg-[#FACC15] rounded-full origin-bottom animate-eq-1" />
                  <span className="w-0.5 h-full bg-[#EC4899] rounded-full origin-bottom animate-eq-2" />
                  <span className="w-0.5 h-full bg-[#FACC15] rounded-full origin-bottom animate-eq-3" />
                </span>
              )}
              {isLoadingAudio && (
                <Loader2 className="h-3 w-3 animate-spin text-[#FACC15] shrink-0" />
              )}
            </div>

            {!isPro && (
              <div className="flex items-center gap-0.5 rounded-md bg-black/60 px-2 py-1 text-[10px] font-extrabold tracking-tight backdrop-blur-sm">
                <span className="text-[#A78BFA]">Vid</span>
                <span className="text-[#F472B6]">Sale</span>
                <Zap className="h-2.5 w-2.5 fill-[#FACC15] text-[#FACC15]" />
              </div>
            )}
          </div>

          {/* CENTER HERO MEDIA STAGE (Dedicated balanced product frame, razor-sharp, uncropped, zero subtitle overlap!) */}
          <div className="relative z-10 flex-1 flex flex-col items-center justify-center px-3.5 py-2.5 min-h-0">
            <div className="relative w-full h-full max-h-[300px] overflow-hidden rounded-2xl border border-white/12 bg-[#111118] shadow-[0_18px_40px_rgba(0,0,0,0.65)]">
              {currentScene?.isUserRealClip && currentScene.realClipUrl ? (
                <video
                  ref={videoElRef}
                  src={currentScene.realClipUrl}
                  muted
                  loop
                  playsInline
                  className="h-full w-full object-cover"
                />
              ) : (
                <div
                  key={`${currentScene?.id}-${isPlaying ? "play" : "idle"}`}
                  className="h-full w-full transition-transform duration-[4500ms] ease-out"
                  style={{
                    transform: isPlaying ? "scale(1.035)" : "scale(1)",
                  }}
                >
                  <ProductVisual
                    imageUrl={currentImage?.imageUrl}
                    artVariant={currentImage?.artVariant}
                    accentHex={currentImage?.accentHex}
                    alt={currentImage?.label || product.name}
                    label={currentImage?.label}
                    fit="studio"
                    className="h-full w-full"
                  />
                </div>
              )}

              {/* Subtle Price / Rating Proof Strip on Scene 3 & 4 (Clean commercial tag, never blocking product center) */}
              {safeIndex === 2 && (
                <div className="pointer-events-none absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-lg bg-black/75 px-2.5 py-1 text-[11px] text-white backdrop-blur-md border border-white/10">
                  <Star className="h-3 w-3 fill-[#FACC15] text-[#FACC15]" />
                  <span className="font-bold text-[#FACC15] tabular-nums">{product.rating}</span>
                  <span aria-hidden="true" className="text-zinc-500">·</span>
                  <span className="tabular-nums">Đã bán {product.soldCount}</span>
                </div>
              )}
              {safeIndex >= 3 && (
                <div className="pointer-events-none absolute top-2.5 left-2.5 inline-flex items-baseline gap-1.5 rounded-lg bg-[#FACC15] px-2.5 py-1 text-[#0F0F0F] shadow-md">
                  <span className="font-mono text-xs font-extrabold tabular-nums">
                    {product.price}
                  </span>
                  {product.originalPrice && (
                    <span className="font-mono text-[10px] line-through opacity-75 tabular-nums">
                      {product.originalPrice}
                    </span>
                  )}
                </div>
              )}
            </div>

            {/* Subtle Scene Caption Tag right under product card */}
            {currentScene && (
              <div className="mt-2 flex items-center justify-center gap-2 text-[10px] font-semibold text-zinc-300">
                <span className="font-mono tabular-nums text-[#C4B5FD]">
                  {currentScene.timeRange}
                </span>
                <span aria-hidden="true">·</span>
                <span className="truncate max-w-[200px]">
                  {currentScene.isUserRealClip
                    ? "Cảnh Thật - Của Bạn"
                    : currentImage?.label || currentScene.label}
                </span>
              </div>
            )}
          </div>

          {/* LOWER-THIRD SINGLE-LINE DYNAMIC SUBTITLE (Strictly 1 line per spoken phrase, synced with voice!) */}
          <div
            className={`relative z-20 px-3 ${
              isTikTokSim ? "pr-14 pb-24" : "pb-6"
            }`}
          >
            <div className="flex items-center justify-center rounded-xl bg-black/82 px-3 py-2.5 backdrop-blur-md border border-white/12 shadow-lg min-h-[42px] overflow-hidden">
              {activeSubtitle.segment ? (
                <p
                  key={`${currentScene?.id}-seg-${activeSubtitle.segmentIndex}`}
                  className={`${subtitleFontClass} font-extrabold leading-none text-center whitespace-nowrap truncate tracking-[-0.01em] drop-shadow`}
                >
                  {activeSubtitle.segment.words.map((word, wIdx) => (
                    <span
                      key={`${wIdx}-${word.text}`}
                      className={
                        wIdx < activeSubtitle.litWordCount
                          ? "text-[#FACC15]"
                          : "text-white/70"
                      }
                    >
                      {word.text}
                      {wIdx < activeSubtitle.segment!.words.length - 1 ? " " : ""}
                    </span>
                  ))}
                </p>
              ) : (
                <p className="text-[12px] font-bold leading-none text-center whitespace-nowrap truncate text-[#FACC15]">
                  Nhập lời thoại để xem phụ đề...
                </p>
              )}
            </div>
          </div>

          {/* OPTIONAL TIKTOK MOBILE UI SIMULATION OVERLAY (ONLY visible when user switches to "Mô phỏng TikTok") */}
          {isTikTokSim && (
            <>
              <div
                onClick={(e) => e.stopPropagation()}
                className="absolute right-2.5 bottom-20 z-30 flex flex-col items-center gap-3.5 text-white"
              >
                <div className="relative">
                  <div className="h-9 w-9 overflow-hidden rounded-full border-2 border-white">
                    <AvatarVisual avatar={avatar} className="h-full w-full" />
                  </div>
                  <span className="absolute -bottom-1.5 left-1/2 -translate-x-1/2 flex h-4 w-4 items-center justify-center rounded-full bg-[#EC4899] text-[10px] font-bold">
                    +
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setLiked((l) => !l)}
                  className="flex flex-col items-center gap-0.5 cursor-pointer"
                  aria-label="Mô phỏng nút tim TikTok"
                >
                  <Heart
                    className={`h-6 w-6 transition-transform active:scale-125 ${
                      liked ? "fill-[#EC4899] text-[#EC4899]" : "fill-white/90 text-white"
                    }`}
                  />
                  <span className="text-[10px] font-semibold tabular-nums">
                    {liked ? "18,5K" : "18,4K"}
                  </span>
                </button>

                <div className="flex flex-col items-center gap-0.5">
                  <MessageCircle className="h-6 w-6 fill-white/90 text-white" />
                  <span className="text-[10px] font-semibold tabular-nums">412</span>
                </div>

                {onOpenShareModal && (
                  <button
                    type="button"
                    onClick={onOpenShareModal}
                    className="flex flex-col items-center gap-0.5 cursor-pointer"
                    aria-label="Mô phỏng nút chia sẻ TikTok"
                  >
                    <Share2 className="h-6 w-6 text-white" />
                    <span className="text-[10px] font-semibold tabular-nums">1,2K</span>
                  </button>
                )}
              </div>

              <div className="pointer-events-none absolute left-3 right-14 bottom-4 z-30 space-y-1.5">
                <div className="animate-wecan-cart inline-flex max-w-full items-center gap-2 rounded-lg bg-[#FACC15] px-2.5 py-1.5 text-[#0F0F0F] shadow-lg">
                  <ShoppingBag className="h-3.5 w-3.5 shrink-0 fill-[#0F0F0F] text-[#FACC15]" />
                  <div className="min-w-0">
                    <p className="truncate text-[10px] font-extrabold leading-tight">
                      {product.name}
                    </p>
                    <p className="font-mono text-[10px] font-bold tabular-nums leading-tight">
                      {product.price} · Giỏ hàng TikTok
                    </p>
                  </div>
                </div>
                <p className="text-[11px] font-bold text-white">@vidsale.vn</p>
              </div>
            </>
          )}

          {/* Center Play / Loading Overlay */}
          <div
            className={`pointer-events-none absolute left-1/2 top-[43%] -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-2 transition-opacity duration-200 ${
              isPlaying && !isLoadingAudio ? "opacity-0 group-hover:opacity-100" : "opacity-100"
            }`}
          >
            <div className="flex h-15 w-15 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur-md border border-white/20 shadow-xl">
              {isLoadingAudio ? (
                <Loader2 className="h-7 w-7 animate-spin text-[#FACC15]" />
              ) : isPlaying ? (
                <Pause className="h-7 w-7 fill-white" />
              ) : (
                <Play className="h-7 w-7 fill-[#FACC15] text-[#FACC15] ml-1" />
              )}
            </div>
            {!isPlaying && !isLoadingAudio && (
              <span className="rounded-md bg-black/80 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                Bấm để xem & nghe giọng AI
              </span>
            )}
            {isLoadingAudio && (
              <span className="rounded-md bg-black/80 px-2.5 py-1 text-[11px] font-semibold text-[#FACC15] backdrop-blur-sm">
                Đang tải giọng đọc AI...
              </span>
            )}
          </div>

          {/* Interactive Progress Bar at Bottom Edge */}
          <div
            onClick={handleProgressClick}
            className="absolute left-3 right-3 bottom-1 z-30 py-1 cursor-pointer"
          >
            <div
              role="slider"
              aria-label="Thanh tiến trình video"
              aria-valuemin={0}
              aria-valuemax={totalDuration}
              aria-valuenow={Math.round(elapsedSec)}
              className="h-1.5 w-full overflow-hidden rounded-full bg-white/20"
            >
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] via-[#EC4899] to-[#FACC15] transition-all duration-100"
                style={{ width: `${progressPct}%` }}
              />
            </div>
          </div>
        </div>
      </div>

      {/* Explicit Video + Audio Transport Controls + Direct Download Button */}
      <div className="mx-auto max-w-[332px] space-y-2">
        <div className="flex items-center justify-between gap-2 rounded-xl border border-[#262634] bg-[#16161E] px-3 py-2">
          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={togglePlayPause}
              disabled={isExportingVideo}
              className="inline-flex items-center gap-1.5 rounded-lg bg-[#FACC15] px-3 py-1.5 text-xs font-extrabold text-[#0F0F0F] hover:bg-[#FDE047] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              {isPlaying ? (
                <Pause className="h-3.5 w-3.5 fill-[#0F0F0F]" />
              ) : (
                <Play className="h-3.5 w-3.5 fill-[#0F0F0F]" />
              )}
              <span>{isPlaying ? "Tạm Dừng" : "Phát Video"}</span>
            </button>

            <button
              type="button"
              onClick={handleRestart}
              disabled={isExportingVideo}
              title="Phát lại từ đầu"
              aria-label="Phát lại từ đầu"
              className="rounded-lg border border-[#2F2F3F] bg-[#1E1E28] p-1.5 text-zinc-300 hover:text-white disabled:opacity-50 cursor-pointer"
            >
              <RotateCcw className="h-3.5 w-3.5" />
            </button>
          </div>

          <div className="flex items-center gap-1.5">
            <span className="font-mono text-[11px] tabular-nums text-zinc-400">
              {formatSec(elapsedSec)}/{formatSec(totalDuration)}
            </span>
            <button
              type="button"
              onClick={() => setIsMuted((m) => !m)}
              aria-label={isMuted ? "Bật tiếng" : "Tắt tiếng"}
              className={`inline-flex items-center gap-1 rounded-lg border px-2 py-1.5 text-xs font-semibold cursor-pointer whitespace-nowrap ${
                isMuted
                  ? "border-zinc-700 bg-[#1B1B22] text-zinc-400"
                  : "border-[#7C3AED]/60 bg-[#7C3AED]/15 text-[#DDD6FE]"
              }`}
            >
              {isMuted ? <VolumeX className="h-3.5 w-3.5" /> : <Volume2 className="h-3.5 w-3.5" />}
            </button>
          </div>
        </div>

        {/* Dedicated Prominent Download Video CTA + Create New Video right under Video Result */}
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handleExportDownloadVideo}
            disabled={isExportingVideo || scenes.length === 0}
            className="flex-1 flex items-center justify-center gap-1.5 rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] px-3.5 py-2.5 text-xs font-extrabold text-white shadow-lg shadow-[#7C3AED]/20 hover:brightness-110 active:scale-[0.99] transition-all disabled:opacity-75 cursor-pointer whitespace-nowrap"
          >
            {isExportingVideo ? (
              <Loader2 className="h-4 w-4 animate-spin shrink-0" />
            ) : (
              <Download className="h-4 w-4 shrink-0" />
            )}
            <span className="truncate">
              {isExportingVideo
                ? `Đang xuất ${exportProgress}%`
                : isPro
                  ? "Tải Video HD (No Logo)"
                  : "Tải Video Xuống HD"}
            </span>
          </button>

          {onStartNewVideo && !compact && (
            <button
              type="button"
              onClick={onStartNewVideo}
              disabled={isExportingVideo}
              className="inline-flex items-center justify-center gap-1 rounded-xl border border-[#FACC15]/50 bg-[#FACC15]/15 px-3 py-2.5 text-xs font-extrabold text-[#FDE047] hover:bg-[#FACC15] hover:text-[#0F0F0F] transition-colors disabled:opacity-55 cursor-pointer whitespace-nowrap shrink-0"
            >
              <Plus className="h-3.5 w-3.5 stroke-[2.5]" />
              <span>Video Mới</span>
            </button>
          )}
        </div>

        {isExportingVideo && (
          <div className="rounded-xl border border-[#7C3AED]/40 bg-[#161326] px-3 py-2 space-y-1.5">
            <div className="flex items-center justify-between text-[11px]">
              <span className="text-zinc-200 truncate">{exportStatusText}</span>
              <span className="font-mono font-bold tabular-nums text-[#FACC15]">
                {exportProgress}%
              </span>
            </div>
            <div className="h-1.5 w-full overflow-hidden rounded-full bg-[#272242]">
              <div
                className="h-full rounded-full bg-gradient-to-r from-[#7C3AED] via-[#EC4899] to-[#FACC15] transition-all duration-200"
                style={{ width: `${exportProgress}%` }}
              />
            </div>
          </div>
        )}

        {exportError && (
          <div className="rounded-xl border border-red-500/40 bg-red-500/10 px-3 py-2 text-xs text-red-200 flex items-start gap-2">
            <AlertTriangle className="h-4 w-4 text-red-400 shrink-0 mt-0.5" />
            <span>{exportError}</span>
          </div>
        )}
      </div>

      {/* Audio Error Notice */}
      {audioError && (
        <div className="mx-auto max-w-[332px] rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 flex items-start gap-2">
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{audioError}</span>
        </div>
      )}

      {/* Quick Scene Jump Buttons */}
      <div className="flex flex-wrap items-center justify-center gap-1.5">
        {scenes.map((scene, idx) => (
          <button
            key={scene.id}
            type="button"
            onClick={() => jumpToScene(idx)}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
              idx === safeIndex
                ? "bg-[#7C3AED] text-white"
                : "bg-[#191922] text-zinc-400 hover:text-white"
            }`}
          >
            {scene.isUserRealClip ? "Cảnh Thật" : `C${idx + 1}: ${scene.label.split(" ")[0]}`}
          </button>
        ))}
      </div>

      {/* 3 Action Buttons Under Preview (Studio mode only) */}
      {!compact && (
        <>
          <div className="grid grid-cols-1 sm:grid-cols-3 lg:grid-cols-1 xl:grid-cols-3 gap-2">
            {onRegenerateScript && (
              <button
                type="button"
                onClick={onRegenerateScript}
                disabled={isGenerating}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2D2D3B] bg-[#181820] px-3 py-2.5 text-xs font-semibold text-zinc-200 hover:border-[#7C3AED] hover:text-white transition-colors cursor-pointer disabled:opacity-55 whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 ${isGenerating ? "animate-spin" : ""}`} />
                <span>Tạo Lại Kịch Bản</span>
              </button>
            )}

            {onChangeVoice && (
              <button
                type="button"
                onClick={() => setShowVoicePicker((v) => !v)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-3 py-2.5 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  showVoicePicker
                    ? "border-[#EC4899] bg-[#EC4899]/15 text-white"
                    : "border-[#2D2D3B] bg-[#181820] text-zinc-200 hover:border-[#EC4899] hover:text-white"
                }`}
              >
                <Mic className="h-3.5 w-3.5" />
                <span>Đổi Giọng Đọc</span>
              </button>
            )}

            {onUploadRealClip && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#FACC15]/40 bg-[#FACC15]/10 px-3 py-2.5 text-xs font-semibold text-[#FDE047] hover:bg-[#FACC15]/20 transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5" />
                <span>Thêm Cảnh Thật</span>
              </button>
            )}

            <input
              ref={fileInputRef}
              type="file"
              accept="video/*"
              onChange={handleFileChange}
              className="hidden"
            />
          </div>

          {showVoicePicker && onChangeVoice && (
            <div className="rounded-xl border border-[#2D2D3D] bg-[#16161E] p-3.5 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">Chọn giọng đọc cho toàn bộ video</span>
                <span className="text-[#EC4899]">{voice}</span>
              </div>
              <div className="grid grid-cols-2 gap-2">
                {VOICE_LIST.map((v) => (
                  <button
                    key={v}
                    type="button"
                    onClick={() => {
                      onChangeVoice(v);
                      setShowVoicePicker(false);
                    }}
                    className={`rounded-lg border px-2.5 py-2 text-xs font-medium text-left transition-colors cursor-pointer ${
                      voice === v
                        ? "border-[#7C3AED] bg-[#7C3AED]/20 text-white"
                        : "border-[#262634] bg-[#101016] text-zinc-400 hover:text-white"
                    }`}
                  >
                    {v}
                  </button>
                ))}
              </div>
            </div>
          )}

          <div className="rounded-xl border border-[#252532] bg-[#14141A] px-3.5 py-2.5 text-xs text-zinc-400 flex items-start gap-2.5">
            <Film className="h-4 w-4 text-[#7C3AED] shrink-0 mt-0.5" />
            <p className="leading-relaxed">
              Mẹo tránh bị bóp tương tác: Bấm <strong className="text-zinc-200">Thêm Cảnh Thật</strong> để tải clip 5–10 giây quay tay cầm sản phẩm chèn vào giữa Cảnh 3, giúp video tự nhiên hơn.
            </p>
          </div>
        </>
      )}
    </div>
  );
}
