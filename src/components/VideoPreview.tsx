import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import {
  AlertTriangle,
  BookOpen,
  Download,
  Heart,
  Loader2,
  MessageCircle,
  Mic,
  Music,
  Newspaper,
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
  getVideoFormatSpec,
  isEditorialFormat,
  normalizeVideoFormat,
} from "../data/mockData";
import {
  buildTimedSubtitleSegments,
  computeSyncedSpeechProgress,
  getActiveSubtitleState,
} from "../utils/subtitleSync";
import { exportAffiliateVideo } from "../utils/videoExporter";
import { startProceduralBgm, type BgmHandle } from "../utils/bgmSynth";
import {
  postApiJson,
  speakWithBrowserSpeech,
  synthesizeVietnameseTtsClient,
} from "../utils/clientApi";
import { AvatarVisual, ProductVisual } from "./VisualAsset";
import { useLanguage } from "../i18n/LanguageContext";
import { localizeFormat, localizeVoice } from "../i18n/localizedLabels";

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
  const { lang, tr } = useLanguage();
  const [isPlaying, setIsPlaying] = useState(false);
  const [isMuted, setIsMuted] = useState(false);
  const [isLoadingAudio, setIsLoadingAudio] = useState(false);
  const [audioError, setAudioError] = useState<string | null>(null);
  const [sceneProgress, setSceneProgress] = useState(0); // 0..1 within current scene
  const [speechProgress, setSpeechProgress] = useState(0); // 0..1 speech-trimmed sync for 1-line captions
  const [previewMode, setPreviewMode] = useState<"clean" | "tiktok-ui">("clean");
  const [liked, setLiked] = useState(false);
  const [showVoicePicker, setShowVoicePicker] = useState(false);
  const [isExportingVideo, setIsExportingVideo] = useState(false);
  const [exportProgress, setExportProgress] = useState(0);
  const [exportStatusText, setExportStatusText] = useState("");
  const [exportError, setExportError] = useState<string | null>(null);
  const [refreshNotice, setRefreshNotice] = useState<string | null>(null);
  const [replayTick, setReplayTick] = useState(0);

  const fileInputRef = useRef<HTMLInputElement | null>(null);
  const videoElRef = useRef<HTMLVideoElement | null>(null);
  const audioElRef = useRef<HTMLAudioElement | null>(null);
  const audioCacheRef = useRef<Map<string, string>>(new Map());
  const inflightTtsRef = useRef<Map<string, Promise<string>>>(new Map());
  const playTokenRef = useRef(0);
  const fallbackTimerRef = useRef<number | null>(null);
  const rafRef = useRef<number | null>(null);
  const bgmCtxRef = useRef<AudioContext | null>(null);
  const bgmHandleRef = useRef<BgmHandle | null>(null);
  const autoPlayAfterRegenRef = useRef(false);
  const refreshNoticeTimerRef = useRef<number | null>(null);
  const prevGenerationVersionRef = useRef(generationVersion);

  const flashRefreshNotice = useCallback((msg: string) => {
    setRefreshNotice(msg);
    if (refreshNoticeTimerRef.current !== null) {
      window.clearTimeout(refreshNoticeTimerRef.current);
    }
    refreshNoticeTimerRef.current = window.setTimeout(() => {
      setRefreshNotice((curr) => (curr === msg ? null : curr));
    }, 3200);
  }, []);

  const formatId = normalizeVideoFormat(styleConfig.style);
  const formatSpec = getVideoFormatSpec(formatId);
  const isEditorial = isEditorialFormat(formatId);
  const captionStyle = styleConfig.captionStyle || formatSpec.defaultCaptionStyle || "highlight";
  const bgmMood = styleConfig.bgmMood ?? formatSpec.defaultBgm ?? "none";

  const isPortrait = styleConfig.aspectRatio === "9:16";
  const isSquare = styleConfig.aspectRatio === "1:1";
  const isLandscape = styleConfig.aspectRatio === "16:9";
  const isTikTokSim = isPortrait && previewMode === "tiktok-ui";

  const safeIndex = Math.min(activeSceneIndex, Math.max(scenes.length - 1, 0));
  const currentScene = scenes[safeIndex] || scenes[0];

  const [measuredAudioDurs, setMeasuredAudioDurs] = useState<Record<string, number>>({});
  const sceneHoldTimerRef = useRef<number | null>(null);

  const sceneDurations = useMemo(() => {
    const minTotalSec = Math.max(60, styleConfig.duration || 60);
    const raw = scenes.map((s) => {
      const parsed = parseSceneDurationSeconds(
        s.timeRange,
        Math.max(10, Math.round(minTotalSec / Math.max(scenes.length, 1)))
      );
      const measured = measuredAudioDurs[s.id];
      return measured && Number.isFinite(measured) ? Math.max(parsed, Math.ceil(measured)) : parsed;
    });
    const sum = raw.reduce((acc, d) => acc + d, 0);
    if (sum > 0 && sum < minTotalSec) {
      const scale = minTotalSec / sum;
      return raw.map((d) => Math.max(6, Math.round(d * scale)));
    }
    return raw;
  }, [scenes, styleConfig.duration, measuredAudioDurs]);

  const totalDuration = useMemo(
    () => Math.max(sceneDurations.reduce((acc, d) => acc + d, 0), 60),
    [sceneDurations]
  );

  const elapsedSec = useMemo(() => {
    const before = sceneDurations.slice(0, safeIndex).reduce((a, b) => a + b, 0);
    const currentDur = sceneDurations[safeIndex] || 10;
    return Math.min(totalDuration, before + sceneProgress * currentDur);
  }, [sceneDurations, safeIndex, sceneProgress, totalDuration]);

  const stopBgm = useCallback(() => {
    if (bgmHandleRef.current) {
      bgmHandleRef.current.stop();
      bgmHandleRef.current = null;
    }
  }, []);

  const clearFallbackTimer = useCallback(() => {
    if (fallbackTimerRef.current !== null) {
      window.clearInterval(fallbackTimerRef.current);
      fallbackTimerRef.current = null;
    }
    if (sceneHoldTimerRef.current !== null) {
      window.clearTimeout(sceneHoldTimerRef.current);
      sceneHoldTimerRef.current = null;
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

  // Manage subtle procedural WebAudio BGM bed continuously across scenes while playing
  useEffect(() => {
    stopBgm();
    if (!isPlaying || isMuted || bgmMood === "none") {
      return;
    }
    try {
      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!bgmCtxRef.current || bgmCtxRef.current.state === "closed") {
        bgmCtxRef.current = new AudioCtx();
      }
      const ctx = bgmCtxRef.current;
      if (ctx.state === "suspended") {
        ctx.resume().catch(() => {});
      }
      bgmHandleRef.current = startProceduralBgm(ctx, ctx.destination, bgmMood, 0.065);
    } catch {
      // ignore if WebAudio is blocked
    }
    return () => {
      stopBgm();
    };
  }, [isPlaying, isMuted, bgmMood, stopBgm]);

  // Fetch & cache real Vietnamese voiceover WAV/MP3 from backend or client TTS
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
        const apiRes = await postApiJson<{
          audioBase64?: string;
          mimeType?: string;
          error?: string;
        }>("/api/tts", {
          text,
          voiceLabel: sceneVoice,
          speed: readingSpeed,
        });
        if (apiRes.ok && apiRes.data.audioBase64) {
          const dataUrl = `data:${apiRes.data.mimeType || "audio/wav"};base64,${apiRes.data.audioBase64}`;
          audioCacheRef.current.set(cacheKey, dataUrl);
          return dataUrl;
        }

        // Static GitHub Pages or backend TTS fallback: synthesize real Vietnamese MP3 directly in browser
        const clientTts = await synthesizeVietnameseTtsClient(text, sceneVoice);
        if (clientTts?.audioBase64) {
          const dataUrl = `data:${clientTts.mimeType};base64,${clientTts.audioBase64}`;
          audioCacheRef.current.set(cacheKey, dataUrl);
          return dataUrl;
        }

        const errMsg = !apiRes.ok ? apiRes.error : apiRes.data.error;
        throw new Error(
          apiRes.staticFallback
            ? "STATIC_HOST"
            : errMsg || "Không thể tạo giọng đọc AI cho cảnh này."
        );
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

  // Stop playback cleanly whenever a new script is actively generating
  useEffect(() => {
    if (isGenerating) {
      if (isPlaying) {
        autoPlayAfterRegenRef.current = true;
      }
      stopAudio();
      stopBgm();
      setIsPlaying(false);
    }
  }, [isGenerating]);

  // Refresh preview & auto-replay cleanly when AI scan or script regeneration finishes
  useEffect(() => {
    const versionChanged = generationVersion !== prevGenerationVersionRef.current;
    prevGenerationVersionRef.current = generationVersion;
    if (generationVersion > 0 && versionChanged && scenes[0]?.dialogue?.trim()) {
      stopAudio();
      stopBgm();
      setSceneProgress(0);
      setSpeechProgress(0);
      setAudioError(null);
      onSelectSceneIndex(0);
      fetchSceneAudioUrl(scenes[0]).catch(() => {});

      if (autoPlayAfterRegenRef.current) {
        autoPlayAfterRegenRef.current = false;
        flashRefreshNotice(
          tr(
            "Đã cập nhật kịch bản mới — đang phát từ Cảnh 1",
            "Script updated — playing from Scene 1"
          )
        );
        setIsMuted(false);
        setIsPlaying(true);
        setReplayTick((t) => t + 1);
      } else {
        setIsPlaying(false);
        flashRefreshNotice(tr("Đã cập nhật kịch bản mới", "New script applied"));
      }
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

  // Drive playback for active scene (real Vietnamese TTS audio + smooth visual timer when muted)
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
      readingSpeed === "fast" ? 1.1 : readingSpeed === "slow" ? 0.88 : 0.98;

    const speakWithBrowserFallback = (text: string, durSec: number) => {
      speakWithBrowserSpeech(text, currentScene.voice || voice, readingSpeed);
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

        const targetSceneSec = sceneDurations[safeIndex] || 10;
        const sceneStartWallMs = Date.now();
        let recordedDuration = false;

        const syncFromAudio = () => {
          if (playTokenRef.current !== token) return;
          if (audio.duration && Number.isFinite(audio.duration) && audio.duration > 0) {
            const realAudioSec = audio.duration / playbackRate;
            if (!recordedDuration) {
              recordedDuration = true;
              setMeasuredAudioDurs((prev) =>
                prev[currentScene.id] === realAudioSec
                  ? prev
                  : { ...prev, [currentScene.id]: realAudioSec }
              );
            }
            const effectiveSceneSec = Math.max(targetSceneSec, realAudioSec);
            const realElapsedSec = audio.currentTime / playbackRate;
            setSceneProgress(Math.min(1, realElapsedSec / effectiveSceneSec));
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
          setSpeechProgress(1);
          const elapsedWallSec = (Date.now() - sceneStartWallMs) / 1000;
          const remainingSec = Math.min(2.2, Math.max(0, targetSceneSec - elapsedWallSec));
          if (remainingSec > 0.15) {
            // Smoothly hold final subtitle/frame briefly if TTS ended slightly ahead of scene target
            const holdStartMs = Date.now();
            const holdTotalMs = remainingSec * 1000;
            const startProg = Math.min(0.95, elapsedWallSec / Math.max(1, targetSceneSec));
            fallbackTimerRef.current = window.setInterval(() => {
              if (playTokenRef.current !== token) return;
              const hp = Math.min(1, (Date.now() - holdStartMs) / holdTotalMs);
              setSceneProgress(startProg + (1 - startProg) * hp);
              if (hp >= 1) {
                clearFallbackTimer();
                advanceFromScene(safeIndex);
              }
            }, 45);
          } else {
            clearFallbackTimer();
            advanceFromScene(safeIndex);
          }
        };

        audio.onerror = () => {
          if (playTokenRef.current !== token) return;
          setIsLoadingAudio(false);
          speakWithBrowserFallback(currentScene.dialogue, sceneDurations[safeIndex] || 10);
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
        if (msg && msg !== "STATIC_HOST" && !msg.toLowerCase().includes("abort")) {
          setAudioError(
            tr(
              "Đang phát bằng giọng đọc dự phòng trên trình duyệt.",
              "Playing with browser fallback voice."
            )
          );
        }
        speakWithBrowserFallback(currentScene.dialogue, sceneDurations[safeIndex] || 5);
      }
    };

    runAudioScene();

    return () => {
      stopAudio();
    };
  }, [
    isPlaying,
    safeIndex,
    currentScene?.id,
    currentScene?.dialogue,
    currentScene?.voice,
    voice,
    isMuted,
    readingSpeed,
    replayTick,
  ]);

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
      stopBgm();
      if (bgmCtxRef.current && bgmCtxRef.current.state !== "closed") {
        bgmCtxRef.current.close().catch(() => {});
      }
    };
  }, [stopAudio, stopBgm]);

  // Unlock browser media playback + WebAudio BGM synchronously on user click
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

      const AudioCtx =
        window.AudioContext ||
        (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext;
      if (!bgmCtxRef.current || bgmCtxRef.current.state === "closed") {
        bgmCtxRef.current = new AudioCtx();
      }
      if (bgmCtxRef.current.state === "suspended") {
        bgmCtxRef.current.resume().catch(() => {});
      }
    } catch {
      // ignore unlock errors
    }
  };

  const handleExportDownloadVideo = async () => {
    if (isExportingVideo) return;
    setIsPlaying(false);
    stopAudio();
    stopBgm();
    setExportError(null);
    setIsExportingVideo(true);
    setExportProgress(5);
    setExportStatusText(
      tr(
        "Đang chuẩn bị giọng đọc AI, nhạc nền và hình ảnh...",
        "Preparing AI voiceover, music & visuals..."
      )
    );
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
        err instanceof Error
          ? err.message
          : tr(
              "Không thể xuất tệp video trên trình duyệt này.",
              "Could not export video on this browser."
            );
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
    setReplayTick((t) => t + 1);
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
    const total = Math.max(0, Math.floor(s));
    const mins = Math.floor(total / 60);
    const secs = total % 60;
    return `${mins}:${secs < 10 ? "0" : ""}${secs}`;
  };

  const subtitleMaxChars = isLandscape ? 82 : isSquare ? 62 : isTikTokSim ? 44 : 56;
  const subtitleMaxWords = isLandscape ? 15 : isSquare ? 12 : isTikTokSim ? 9 : 11;

  const subtitleSegments = useMemo(
    () =>
      buildTimedSubtitleSegments(
        currentScene?.dialogue || "",
        subtitleMaxChars,
        subtitleMaxWords
      ),
    [currentScene?.dialogue, subtitleMaxChars, subtitleMaxWords]
  );

  const activeSubtitle = useMemo(
    () => getActiveSubtitleState(subtitleSegments, speechProgress, isPlaying),
    [subtitleSegments, speechProgress, isPlaying]
  );

  const longestSubLineLen = useMemo(() => {
    if (!activeSubtitle.segment) return 0;
    return activeSubtitle.segment.lines.reduce((max, wordIndices) => {
      const len = wordIndices.map((idx) => activeSubtitle.segment!.words[idx]?.text || "").join(" ").length;
      return Math.max(max, len);
    }, 0);
  }, [activeSubtitle.segment]);

  const subtitleFontClass = isLandscape
    ? longestSubLineLen > 38
      ? "text-[13px]"
      : "text-[14px]"
    : longestSubLineLen > 30
      ? "text-[11.5px]"
      : longestSubLineLen > 22
        ? "text-[12.5px]"
        : "text-[13.5px]";

  // Dynamic container sizing for 9:16, 1:1, and 16:9
  const frameOuterWidthClass = isLandscape
    ? "max-w-[490px] rounded-[22px]"
    : isSquare
      ? "max-w-[384px] rounded-[26px]"
      : "max-w-[332px] rounded-[30px]";

  const frameAspectClass = isLandscape
    ? "aspect-video rounded-[16px]"
    : isSquare
      ? "aspect-square rounded-[20px]"
      : "aspect-[9/16] rounded-[22px]";

  const controlsMaxWidthClass = isLandscape
    ? "max-w-[490px]"
    : isSquare
      ? "max-w-[384px]"
      : "max-w-[332px]";

  // Dead-center, ultra-subtle uniform zoom (never off-center, never over-zoomed!)
  const kenBurnsTransform = isPlaying ? "scale(1.02)" : "scale(1)";
  const heroStageAspect = isLandscape ? 1.77 : isSquare ? 1.33 : 1.2;

  const hasMeaningfulPrice =
    !isEditorial &&
    Boolean(product.price) &&
    !/miễn phí|không áp dụng|n\/a/i.test(product.price);

  const hasMeaningfulRating =
    !isEditorial &&
    Boolean(product.rating) &&
    product.soldCount !== "N/A";

  const newsKickerLabel =
    product.sourceAuthor || product.category || tr("Điểm Tin Hôm Nay", "Today's Brief");

  return (
    <div className={`${compact ? "" : "lg:sticky lg:top-20"} space-y-3.5`}>
      {/* Header + Clean Export vs TikTok Safe-Zone Toggle */}
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h2 className="text-sm font-bold text-white">
            {tr("Preview Video Trực Tiếp", "Live Video Preview")}
          </h2>
          <p className="text-xs text-zinc-400">
            {isTikTokSim
              ? tr(
                  "Đang mô phỏng giao diện TikTok (nút tim/share không dính vào file video)",
                  "Simulating TikTok UI (overlay buttons are excluded from exported MP4)"
                )
              : `${localizeFormat(formatSpec, lang).shortName} · ${styleConfig.aspectRatio} · ${localizeVoice(voice, lang)}${
                  bgmMood !== "none" ? tr(" · Nhạc nền", " · BGM") : ""
                }`}
          </p>
        </div>

        {isPortrait && (
          <div className="flex items-center gap-1 rounded-lg border border-[#262634] bg-[#14141A] p-0.5 text-[11px]">
            <button
              type="button"
              onClick={() => setPreviewMode("clean")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                !isTikTokSim ? "bg-[#7C3AED] text-white" : "text-zinc-400 hover:text-white"
              }`}
            >
              <Video className="h-3 w-3" />
              <span>{tr("Video Sạch", "Clean Video")}</span>
            </button>
            <button
              type="button"
              onClick={() => setPreviewMode("tiktok-ui")}
              className={`inline-flex items-center gap-1 rounded-md px-2 py-1 font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                isTikTokSim ? "bg-[#EC4899] text-white" : "text-zinc-400 hover:text-white"
              }`}
            >
              <Smartphone className="h-3 w-3" />
              <span>{tr("Mô phỏng TikTok", "TikTok Mockup")}</span>
            </button>
          </div>
        )}
      </div>

      {/* Responsive Aspect Ratio Studio Video Frame (9:16, 1:1, 16:9) */}
      <div
        className={`mx-auto w-full ${frameOuterWidthClass} border-[5px] border-[#252532] bg-[#070709] p-2 shadow-2xl`}
      >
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
          aria-label={
            isPlaying
              ? tr("Bấm để tạm dừng video", "Click to pause video")
              : tr("Bấm để phát video kèm giọng đọc AI", "Click to play video with AI voiceover")
          }
          className={`relative ${frameAspectClass} w-full overflow-hidden bg-[#0B0B10] select-none cursor-pointer group flex flex-col`}
        >
          {/* Ambient Background Layer */}
          {!currentScene?.isUserRealClip && currentImage?.imageUrl && (
            <img
              src={currentImage.imageUrl}
              alt=""
              aria-hidden="true"
              referrerPolicy="no-referrer"
              className="pointer-events-none absolute inset-0 h-full w-full object-cover scale-125 blur-2xl opacity-30"
            />
          )}
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#09090E]/85 via-[#09090E]/30 to-[#09090E]/95" />

          {/* TOP SAFE ZONE (Subtle AI presenter + optional Free watermark) */}
          <div
            className={`relative z-20 flex items-center justify-between gap-2 px-3 ${
              isLandscape ? "pt-2.5" : "pt-3.5"
            }`}
          >
            <div className="flex items-center gap-2 rounded-full bg-black/55 pr-2.5 pl-1 py-1 backdrop-blur-md border border-white/10">
              <div
                className={`h-6 w-6 overflow-hidden rounded-full border shrink-0 ${
                  isPlaying && !isMuted ? "border-[#FACC15]" : "border-white/30"
                }`}
              >
                <AvatarVisual avatar={avatar} className="h-full w-full" />
              </div>
              <span className="text-[11px] font-semibold text-white truncate max-w-[110px]">
                {avatar.name}
              </span>
              {isPlaying && !isMuted && !isLoadingAudio && (
                <span className="flex items-end gap-0.5 h-2.5" aria-label={tr("Đang nói", "Speaking")}>
                  <span className="w-0.5 h-full bg-[#FACC15] rounded-full origin-bottom animate-eq-1" />
                  <span className="w-0.5 h-full bg-[#EC4899] rounded-full origin-bottom animate-eq-2" />
                  <span className="w-0.5 h-full bg-[#FACC15] rounded-full origin-bottom animate-eq-3" />
                </span>
              )}
              {isLoadingAudio && (
                <Loader2 className="h-3 w-3 animate-spin text-[#FACC15] shrink-0" />
              )}
            </div>

            <div className="flex items-center gap-1.5">
              {bgmMood !== "none" && isPlaying && !isMuted && (
                <span
                  className="inline-flex items-center gap-1 rounded-md bg-black/55 px-1.5 py-1 text-[10px] text-zinc-300 backdrop-blur-sm border border-white/10"
                  title={tr("Nhạc nền đang bật", "Background music active")}
                >
                  <Music className="h-2.5 w-2.5 text-[#A78BFA]" />
                </span>
              )}
              {!isPro && (
                <div className="flex items-center gap-0.5 rounded-md bg-black/60 px-2 py-1 text-[10px] font-extrabold tracking-tight backdrop-blur-sm">
                  <span className="text-[#A78BFA]">Vid</span>
                  <span className="text-[#F472B6]">Sale</span>
                  <Zap className="h-2.5 w-2.5 ml-0.5 fill-[#FACC15] text-[#FACC15]" />
                </div>
              )}
            </div>
          </div>

          {/* CENTER HERO MEDIA STAGE (Dead-center, full-fit balanced frame — zero misalignment, zero over-zoom) */}
          <div
            className={`relative z-10 flex-1 flex flex-col items-center justify-center min-h-0 ${
              isLandscape ? "px-6 py-1.5" : "px-3 py-2"
            }`}
          >
            <div
              className={`relative w-full overflow-hidden rounded-2xl border border-white/14 bg-[#0E0E15] shadow-[0_18px_40px_rgba(0,0,0,0.65)] ${
                isPortrait
                  ? "aspect-[6/5] max-h-[290px]"
                  : isSquare
                    ? "aspect-[4/3] max-h-[235px]"
                    : "h-full"
              }`}
            >
              {currentScene?.isUserRealClip && currentScene.realClipUrl ? (
                <video
                  ref={videoElRef}
                  src={currentScene.realClipUrl}
                  muted
                  loop
                  playsInline
                  className="h-full w-full object-cover object-center"
                />
              ) : (
                <div
                  key={`${currentScene?.id}-${isPlaying ? "play" : "idle"}`}
                  className="h-full w-full origin-center transition-transform duration-[6000ms] ease-out"
                  style={{ transform: kenBurnsTransform }}
                >
                  <ProductVisual
                    imageUrl={currentImage?.imageUrl}
                    artVariant={currentImage?.artVariant}
                    accentHex={currentImage?.accentHex}
                    alt={currentImage?.label || product.name}
                    label={currentImage?.label}
                    fit="smart"
                    stageAspect={heroStageAspect}
                    className="h-full w-full"
                  />
                </div>
              )}

              {/* FORMAT-AWARE STAGE OVERLAYS (Zero internal scene labels!) */}
              {formatId === "news" && (
                <>
                  <div className="pointer-events-none absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-md bg-red-600/95 px-2 py-1 text-[10px] font-extrabold uppercase tracking-wide text-white shadow-md">
                    <span className="h-1.5 w-1.5 rounded-full bg-white animate-pulse" />
                    <span>{tr("TIN NHANH", "BREAKING")}</span>
                    <span aria-hidden="true" className="opacity-65">·</span>
                    <span className="max-w-[115px] truncate font-semibold normal-case">
                      {newsKickerLabel}
                    </span>
                  </div>
                  {(safeIndex === 0 || safeIndex === scenes.length - 1) && (
                    <div className="pointer-events-none absolute inset-x-0 bottom-0 bg-gradient-to-t from-black/90 via-black/70 to-transparent px-3 pt-5 pb-2">
                      <p className="text-[11px] font-bold text-white leading-snug line-clamp-1">
                        {product.name}
                      </p>
                    </div>
                  )}
                </>
              )}

              {formatId === "summary" && (
                <div className="pointer-events-none absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-md bg-emerald-600/90 px-2.5 py-1 text-[10px] font-extrabold text-white backdrop-blur-md shadow-md">
                  <BookOpen className="h-3 w-3 shrink-0" />
                  <span>{tr("TÓM TẮT", "SUMMARY")}</span>
                  <span aria-hidden="true" className="opacity-70">·</span>
                  <span className="tabular-nums">
                    {safeIndex + 1}/{scenes.length}
                  </span>
                </div>
              )}

              {!isEditorial && safeIndex === Math.max(2, scenes.length - 2) && hasMeaningfulRating && (
                <div className="pointer-events-none absolute top-2.5 left-2.5 inline-flex items-center gap-1.5 rounded-lg bg-black/75 px-2.5 py-1 text-[11px] text-white backdrop-blur-md border border-white/10">
                  <Star className="h-3 w-3 fill-[#FACC15] text-[#FACC15]" />
                  <span className="font-bold text-[#FACC15] tabular-nums">{product.rating}</span>
                  <span aria-hidden="true" className="text-zinc-500">·</span>
                  <span className="tabular-nums">
                    {tr("Đã bán", "Sold")} {product.soldCount}
                  </span>
                </div>
              )}

              {!isEditorial && safeIndex === scenes.length - 1 && hasMeaningfulPrice && (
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
          </div>

          {/* LOWER-THIRD 2-LINE LIVE SCRIPT SUBTITLE (Synced word-by-word with voiceover, zero clipping) */}
          <div
            className={`relative z-20 px-3 ${
              isTikTokSim ? "pr-14 pb-24" : isLandscape ? "pb-3.5" : "pb-5"
            }`}
          >
            <div
              className={
                captionStyle === "broadcast"
                  ? "flex flex-col items-center justify-center rounded-xl bg-[#090D18]/92 border-l-4 px-3 py-2.5 backdrop-blur-md border border-white/15 shadow-xl min-h-[56px]"
                  : captionStyle === "minimal"
                    ? "flex flex-col items-center justify-center rounded-xl bg-black/70 px-3 py-2 backdrop-blur-md border border-white/10 shadow-lg min-h-[52px]"
                    : "flex flex-col items-center justify-center rounded-xl bg-black/86 px-3 py-2.5 backdrop-blur-md border border-white/15 shadow-xl min-h-[58px]"
              }
              style={
                captionStyle === "broadcast"
                  ? { borderLeftColor: formatSpec.accentHex }
                  : undefined
              }
            >
              {activeSubtitle.segment ? (
                <div
                  key={`${currentScene?.id}-seg-${activeSubtitle.segmentIndex}`}
                  className="w-full space-y-0.5 text-center"
                >
                  {activeSubtitle.segment.lines.map((wordIndices, lineIdx) => (
                    <p
                      key={lineIdx}
                      className={`${subtitleFontClass} font-extrabold leading-[1.32] text-center tracking-[-0.01em] [text-shadow:0_1px_6px_rgba(0,0,0,0.95)]`}
                    >
                      {wordIndices.map((wIdx, posInLine) => {
                        const word = activeSubtitle.segment!.words[wIdx];
                        if (!word) return null;
                        const isActiveWord = isPlaying && wIdx === activeSubtitle.activeWordIndex;
                        const isLit = wIdx < activeSubtitle.litWordCount;
                        const colorClass =
                          captionStyle === "broadcast"
                            ? isActiveWord
                              ? "text-[#FACC15]"
                              : isLit
                                ? "text-white"
                                : "text-zinc-300/75"
                            : isLit
                              ? "text-[#FACC15]"
                              : "text-white/85";
                        return (
                          <span
                            key={`${wIdx}-${word.text}`}
                            className={`${colorClass} transition-colors duration-75`}
                          >
                            {word.text}
                            {posInLine < wordIndices.length - 1 ? " " : ""}
                          </span>
                        );
                      })}
                    </p>
                  ))}
                </div>
              ) : (
                <p className="text-[12px] font-bold leading-snug text-center text-[#FACC15]">
                  {tr(
                    "Nhập lời thoại để xem phụ đề chạy theo giọng đọc...",
                    "Enter script lines to preview synced captions..."
                  )}
                </p>
              )}
            </div>
          </div>

          {/* OPTIONAL TIKTOK MOBILE UI SIMULATION OVERLAY (9:16 only) */}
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
                {!isEditorial ? (
                  <div className="animate-wecan-cart inline-flex max-w-full items-center gap-2 rounded-lg bg-[#FACC15] px-2.5 py-1.5 text-[#0F0F0F] shadow-lg">
                    <ShoppingBag className="h-3.5 w-3.5 shrink-0 fill-[#0F0F0F] text-[#FACC15]" />
                    <div className="min-w-0">
                      <p className="truncate text-[10px] font-extrabold leading-tight">
                        {product.name}
                      </p>
                      <p className="font-mono text-[10px] font-bold tabular-nums leading-tight">
                        {product.price} · {tr("Giỏ hàng TikTok", "TikTok Shop")}
                      </p>
                    </div>
                  </div>
                ) : (
                  <div className="inline-flex max-w-full items-center gap-2 rounded-lg bg-black/75 border border-white/15 px-2.5 py-1.5 text-white backdrop-blur-md">
                    {formatId === "news" ? (
                      <Newspaper className="h-3.5 w-3.5 shrink-0 text-red-400" />
                    ) : (
                      <BookOpen className="h-3.5 w-3.5 shrink-0 text-emerald-400" />
                    )}
                    <p className="truncate text-[10px] font-bold leading-tight">
                      {product.name}
                    </p>
                  </div>
                )}
                <p className="text-[11px] font-bold text-white">@vidsale.vn</p>
              </div>
            </>
          )}

          {/* Brief Update Confirmation Banner (after voice change or script regeneration) */}
          {refreshNotice && !isGenerating && (
            <div className="pointer-events-none absolute top-14 left-1/2 -translate-x-1/2 z-40 max-w-[90%] rounded-full border border-emerald-400/40 bg-emerald-950/90 px-3 py-1 text-[11px] font-semibold text-emerald-200 backdrop-blur-md shadow-lg truncate">
              {refreshNotice}
            </div>
          )}

          {/* Full-Stage Regenerating Overlay (Visible right inside video on mobile & desktop!) */}
          {isGenerating && (
            <div className="absolute inset-0 z-40 flex flex-col items-center justify-center gap-3 bg-black/78 backdrop-blur-sm px-6 text-center">
              <div className="flex h-12 w-12 items-center justify-center rounded-full border border-[#7C3AED]/50 bg-[#7C3AED]/20">
                <Loader2 className="h-6 w-6 animate-spin text-[#FACC15]" />
              </div>
              <div className="space-y-1">
                <p className="text-xs font-extrabold text-white">
                  {tr("Đang tạo lại kịch bản mới...", "Generating new script...")}
                </p>
                <p className="text-[11px] text-zinc-300">
                  {tr(
                    "Video sẽ tự động làm mới & phát lại ngay khi hoàn tất",
                    "Video will automatically refresh & replay once ready"
                  )}
                </p>
              </div>
            </div>
          )}

          {/* Center Play / Loading Overlay */}
          {!isGenerating && (
            <div
              className={`pointer-events-none absolute left-1/2 top-[43%] -translate-x-1/2 -translate-y-1/2 z-30 flex flex-col items-center gap-2 transition-opacity duration-200 ${
                isPlaying && !isLoadingAudio ? "opacity-0 group-hover:opacity-100" : "opacity-100"
              }`}
            >
              <div className="flex h-14 w-14 items-center justify-center rounded-full bg-black/70 text-white backdrop-blur-md border border-white/20 shadow-xl">
                {isLoadingAudio ? (
                  <Loader2 className="h-6 w-6 animate-spin text-[#FACC15]" />
                ) : isPlaying ? (
                  <Pause className="h-6 w-6 fill-white" />
                ) : (
                  <Play className="h-6 w-6 fill-[#FACC15] text-[#FACC15] ml-0.5" />
                )}
              </div>
              {!isPlaying && !isLoadingAudio && (
                <span className="rounded-md bg-black/80 px-2.5 py-1 text-[11px] font-semibold text-white backdrop-blur-sm">
                  {tr("Bấm để xem & nghe giọng AI", "Tap to preview with AI voice")}
                </span>
              )}
              {isLoadingAudio && (
                <span className="rounded-md bg-black/80 px-2.5 py-1 text-[11px] font-semibold text-[#FACC15] backdrop-blur-sm">
                  {tr("Đang tải", "Loading")} {localizeVoice(voice, lang)}...
                </span>
              )}
            </div>
          )}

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

      {/* Transport Controls + Prominent Download & Create New CTA */}
      <div className={`mx-auto ${controlsMaxWidthClass} space-y-2`}>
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
              <span>{isPlaying ? tr("Tạm Dừng", "Pause") : tr("Phát Video", "Play Video")}</span>
            </button>

            <button
              type="button"
              onClick={handleRestart}
              disabled={isExportingVideo}
              title={tr("Phát lại từ đầu", "Restart from beginning")}
              aria-label={tr("Phát lại từ đầu", "Restart from beginning")}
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
              aria-label={isMuted ? tr("Bật tiếng", "Unmute") : tr("Tắt tiếng", "Mute")}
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

        <button
          type="button"
          onClick={handleExportDownloadVideo}
          disabled={isExportingVideo || scenes.length === 0}
          className="w-full flex items-center justify-center gap-2 rounded-xl bg-[#FACC15] px-4 py-3 text-sm font-extrabold text-[#0F0F0F] shadow-lg shadow-[#FACC15]/15 hover:bg-[#FDE047] active:scale-[0.99] transition-all disabled:opacity-75 cursor-pointer whitespace-nowrap"
        >
          {isExportingVideo ? (
            <Loader2 className="h-4 w-4 animate-spin shrink-0" />
          ) : (
            <Download className="h-4 w-4 shrink-0 stroke-[2.5]" />
          )}
          <span className="truncate">
            {isExportingVideo
              ? `${tr("Đang xuất MP4", "Exporting MP4")} ${exportProgress}%`
              : isPro
                ? `${tr("Tải Video MP4 HD (Không Logo)", "Download HD MP4 (No Watermark)")}`
                : `${tr("Tải Video MP4 HD", "Download HD MP4")} (${styleConfig.aspectRatio})`}
          </span>
        </button>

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

        {!compact && onStartNewVideo && (
          <button
            type="button"
            onClick={() => {
              stopAudio();
              stopBgm();
              setIsPlaying(false);
              onStartNewVideo();
            }}
            disabled={isExportingVideo}
            className="w-full flex items-center justify-center gap-2 rounded-xl border border-[#343448] bg-[#181822] px-4 py-2.5 text-xs sm:text-sm font-bold text-white hover:border-[#7C3AED] hover:bg-[#221D36] active:scale-[0.99] transition-all disabled:opacity-60 cursor-pointer whitespace-nowrap"
          >
            <Plus className="h-4 w-4 text-[#FACC15] stroke-[2.5] shrink-0" />
            <span>{tr("Tạo Video Mới Khác", "Create Another New Video")}</span>
          </button>
        )}
      </div>

      {/* Audio Error Notice */}
      {audioError && (
        <div
          className={`mx-auto ${controlsMaxWidthClass} rounded-xl border border-amber-500/40 bg-amber-500/10 px-3 py-2 text-xs text-amber-200 flex items-start gap-2`}
        >
          <AlertTriangle className="h-4 w-4 text-amber-400 shrink-0 mt-0.5" />
          <span>{audioError}</span>
        </div>
      )}

      {/* Quick Scene Jump Strip */}
      <div className={`mx-auto ${controlsMaxWidthClass} flex items-center gap-1.5 overflow-x-auto no-scrollbar pb-0.5`}>
        {scenes.map((scene, idx) => (
          <button
            key={scene.id}
            type="button"
            onClick={() => jumpToScene(idx)}
            className={`rounded-lg px-2.5 py-1 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap shrink-0 ${
              idx === safeIndex
                ? "bg-[#7C3AED] text-white"
                : "bg-[#191922] text-zinc-400 hover:text-white"
            }`}
          >
            {scene.isUserRealClip ? tr("Cảnh Thật", "Clip") : `C${idx + 1}`}
          </button>
        ))}
      </div>

      {/* Quick Studio Tools Under Preview */}
      {!compact && (
        <div className={`mx-auto ${controlsMaxWidthClass} space-y-2.5`}>
          <div className="grid grid-cols-3 gap-1.5">
            {onChangeVoice && (
              <button
                type="button"
                onClick={() => setShowVoicePicker((v) => !v)}
                className={`inline-flex items-center justify-center gap-1.5 rounded-xl border px-2.5 py-2 text-xs font-semibold transition-colors cursor-pointer whitespace-nowrap ${
                  showVoicePicker
                    ? "border-[#EC4899] bg-[#EC4899]/15 text-white"
                    : "border-[#2D2D3B] bg-[#181820] text-zinc-200 hover:border-[#EC4899] hover:text-white"
                }`}
              >
                <Mic className="h-3.5 w-3.5 shrink-0" />
                <span className="truncate">{tr("Đổi Giọng", "Voice")}</span>
              </button>
            )}

            {onUploadRealClip && (
              <button
                type="button"
                onClick={() => fileInputRef.current?.click()}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2D2D3B] bg-[#181820] px-2.5 py-2 text-xs font-semibold text-zinc-200 hover:border-[#FACC15] hover:text-white transition-colors cursor-pointer whitespace-nowrap"
              >
                <Upload className="h-3.5 w-3.5 shrink-0 text-[#FACC15]" />
                <span className="truncate">
                  {isEditorial
                    ? tr("Chèn Clip", "B-Roll")
                    : tr("Cảnh Thật", "Real Clip")}
                </span>
              </button>
            )}

            {onRegenerateScript && (
              <button
                type="button"
                onClick={() => {
                  unlockAudioElement();
                  autoPlayAfterRegenRef.current = true;
                  stopAudio();
                  stopBgm();
                  setIsPlaying(false);
                  onRegenerateScript();
                }}
                disabled={isGenerating}
                className="inline-flex items-center justify-center gap-1.5 rounded-xl border border-[#2D2D3B] bg-[#181820] px-2.5 py-2 text-xs font-semibold text-zinc-200 hover:border-[#7C3AED] hover:text-white transition-colors cursor-pointer disabled:opacity-55 whitespace-nowrap"
              >
                <RefreshCw className={`h-3.5 w-3.5 shrink-0 ${isGenerating ? "animate-spin" : ""}`} />
                <span className="truncate">
                  {isGenerating
                    ? tr("Đang tạo...", "Working...")
                    : tr("Tạo Lại", "Regen")}
                </span>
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
            <div className="rounded-xl border border-[#2D2D3D] bg-[#16161E] p-3 space-y-2">
              <div className="flex items-center justify-between text-xs">
                <span className="font-semibold text-white">
                  {tr("Đổi giọng đọc toàn bộ video", "Change voice for entire video")}
                </span>
                <span className="text-[#EC4899] truncate ml-2">{localizeVoice(voice, lang)}</span>
              </div>
              <div className="grid grid-cols-2 gap-1.5">
                {VOICE_LIST.map((v) => {
                  const voiceLabel = localizeVoice(v, lang);
                  return (
                    <button
                      key={v}
                      type="button"
                      onClick={() => {
                        unlockAudioElement();
                        stopAudio();
                        setSceneProgress(0);
                        setSpeechProgress(0);
                        setAudioError(null);
                        onChangeVoice(v);
                        setShowVoicePicker(false);
                        flashRefreshNotice(tr(`Đang phát: ${voiceLabel}`, `Now playing: ${voiceLabel}`));
                        setIsMuted(false);
                        setIsPlaying(true);
                        setReplayTick((t) => t + 1);
                      }}
                      className={`rounded-lg border px-2.5 py-2 text-xs font-medium text-left transition-colors cursor-pointer ${
                        voice === v
                          ? "border-[#7C3AED] bg-[#7C3AED]/20 text-white"
                          : "border-[#262634] bg-[#101016] text-zinc-400 hover:text-white"
                      }`}
                    >
                      {voiceLabel}
                    </button>
                  );
                })}
              </div>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
