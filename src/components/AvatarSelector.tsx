import { useRef, useState } from "react";
import {
  ArrowLeft,
  ArrowRight,
  Check,
  Loader2,
  Plus,
  Volume2,
  VolumeX,
  X,
} from "lucide-react";
import type {
  AIAvatar,
  AvatarVoiceConfig,
  ReadingSpeed,
  VoiceOption,
} from "../types";
import {
  postApiJson,
  speakWithBrowserSpeech,
  synthesizeVietnameseTtsClient,
} from "../utils/clientApi";
import { AvatarVisual } from "./VisualAsset";
import { useLanguage } from "../i18n/LanguageContext";
import { localizeAvatarDescription, localizeVoice } from "../i18n/localizedLabels";

interface AvatarSelectorProps {
  avatars: AIAvatar[];
  config: AvatarVoiceConfig;
  onChange: (next: AvatarVoiceConfig) => void;
  onAddAvatar: (avatar: AIAvatar) => void;
  onBack: () => void;
  onNext: () => void;
}

const VOICE_OPTIONS: VoiceOption[] = [
  "Giọng Nữ Miền Bắc",
  "Giọng Nữ Miền Nam",
  "Giọng Nam Miền Bắc",
  "Giọng Nam Miền Nam",
];

const SPEEDS: Array<{ id: ReadingSpeed; label: string }> = [
  { id: "slow", label: "Chậm" },
  { id: "normal", label: "Bình Thường" },
  { id: "fast", label: "Nhanh" },
];

export function AvatarSelector({
  avatars,
  config,
  onChange,
  onAddAvatar,
  onBack,
  onNext,
}: AvatarSelectorProps) {
  const { lang, tr } = useLanguage();
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [testingVoice, setTestingVoice] = useState(false);
  const [isPlayingSample, setIsPlayingSample] = useState(false);
  const [voiceError, setVoiceError] = useState<string | null>(null);
  const audioRef = useRef<HTMLAudioElement | null>(null);

  // Custom avatar form state
  const [customName, setCustomName] = useState("");
  const [customAge, setCustomAge] = useState("25");
  const [customGender, setCustomGender] = useState<"Nữ" | "Nam">("Nữ");
  const [customHair, setCustomHair] = useState("");
  const [customOutfit, setCustomOutfit] = useState("");
  const [customExpression, setCustomExpression] = useState("");
  const [customVibe, setCustomVibe] = useState("");

  const handleSelectAvatar = (avatar: AIAvatar) => {
    onChange({
      ...config,
      avatarId: avatar.id,
      voice: avatar.voice,
    });
  };

  const handleTestVoice = async () => {
    if (isPlayingSample) {
      if (audioRef.current) {
        audioRef.current.pause();
        audioRef.current.currentTime = 0;
      }
      if (typeof window !== "undefined" && "speechSynthesis" in window) {
        window.speechSynthesis.cancel();
      }
      setIsPlayingSample(false);
      return;
    }

    setVoiceError(null);
    setTestingVoice(true);
    try {
      const selectedAvatar = avatars.find((a) => a.id === config.avatarId);
      const sampleText = `Xin chào, mình là ${selectedAvatar?.name || "VidSale"}. Hôm nay mình sẽ review nhanh một món đồ đang cực hot trên Shopee, bấm giỏ hàng góc trái để xem ưu đãi nhé!`;

      const apiRes = await postApiJson<{
        audioBase64?: string;
        mimeType?: string;
        error?: string;
      }>("/api/tts", {
        text: sampleText,
        voiceLabel: config.voice,
        speed: config.speed,
      });

      let playableDataUrl: string | null = null;
      if (apiRes.ok && apiRes.data.audioBase64) {
        playableDataUrl = `data:${apiRes.data.mimeType || "audio/mpeg"};base64,${apiRes.data.audioBase64}`;
      } else {
        const clientTts = await synthesizeVietnameseTtsClient(sampleText, config.voice);
        if (clientTts?.audioBase64) {
          playableDataUrl = `data:${clientTts.mimeType};base64,${clientTts.audioBase64}`;
        }
      }

      if (playableDataUrl) {
        const audio = new Audio(playableDataUrl);
        audio.volume = 1;
        audio.playbackRate =
          config.speed === "fast" ? 1.15 : config.speed === "slow" ? 0.92 : 1.03;
        audioRef.current = audio;
        audio.onended = () => setIsPlayingSample(false);
        audio.onerror = () => {
          setIsPlayingSample(false);
          setVoiceError(
            tr("Trình duyệt không thể phát tệp âm thanh mẫu.", "Browser could not play sample audio.")
          );
        };
        setIsPlayingSample(true);
        await audio.play();
        return;
      }

      // Offline fallback: browser Vietnamese Web Speech API
      const spoken = speakWithBrowserSpeech(sampleText, config.voice, config.speed, {
        onEnd: () => setIsPlayingSample(false),
        onError: () => setIsPlayingSample(false),
      });
      if (spoken) {
        setIsPlayingSample(true);
      } else {
        const errMsg = !apiRes.ok ? apiRes.error : apiRes.data.error;
        throw new Error(
          errMsg ||
            tr(
              "Trình duyệt chưa hỗ trợ giọng đọc trực tiếp.",
              "Browser does not support direct speech synthesis."
            )
        );
      }
    } catch (err: unknown) {
      const message =
        err instanceof Error ? err.message : tr("Lỗi nghe thử giọng đọc.", "Voice preview failed.");
      setVoiceError(message);
      setIsPlayingSample(false);
    } finally {
      setTestingVoice(false);
    }
  };

  const handleCreateCustomAvatar = (e: React.FormEvent) => {
    e.preventDefault();
    if (!customName.trim()) return;
    const defaultVoice: VoiceOption =
      customGender === "Nữ" ? "Giọng Nữ Miền Bắc" : "Giọng Nam Miền Bắc";
    const resolvedVibe =
      customVibe.trim() || tr("Review gần gũi, dễ chốt đơn", "Relatable, conversion-focused");
    const resolvedExpression =
      customExpression.trim() || tr("Tươi tắn, tự tin", "Warm & confident");
    const newAvatar: AIAvatar = {
      id: `custom-${Date.now()}`,
      name: customName.trim(),
      age: Math.max(18, Math.min(60, Number(customAge) || 25)),
      gender: customGender,
      description: `${resolvedVibe} · ${resolvedExpression}`,
      voice: defaultVoice,
      isCustom: true,
      artStyle: {
        bgFrom: customGender === "Nữ" ? "#4A1D56" : "#1C2942",
        bgTo: "#13111C",
        skin: "#F4CBB2",
        hair: "#1F1A22",
        outfit: customGender === "Nữ" ? "#EC4899" : "#7C3AED",
        accent: "#FACC15",
      },
      customDetails: {
        hairStyle: customHair,
        outfit: customOutfit,
        expression: customExpression,
        vibe: customVibe,
      },
    };
    onAddAvatar(newAvatar);
    onChange({
      ...config,
      avatarId: newAvatar.id,
      voice: newAvatar.voice,
    });
    setCustomName("");
    setShowCreateModal(false);
  };

  return (
    <section className="rounded-2xl border border-[#252530] bg-[#16161C] p-5 sm:p-7 lg:p-8 space-y-7">
      <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4">
        <div>
          <p className="text-xs sm:text-sm font-semibold text-[#EC4899]">
            {tr("Bước 3 · MC AI & giọng đọc", "Step 3 · AI presenter & voice")}
          </p>
          <h1
            className="mt-1.5 text-2xl sm:text-3xl font-extrabold text-white"
            style={{ textWrap: "balance" }}
          >
            {tr("Chọn người dẫn chuyện cho video của bạn", "Pick the AI host for your video")}
          </h1>
        </div>

        <button
          type="button"
          onClick={() => setShowCreateModal(true)}
          className="inline-flex items-center justify-center gap-2 rounded-xl border border-[#7C3AED] bg-[#7C3AED]/15 px-4 py-2 text-xs sm:text-sm font-semibold text-[#DDD6FE] hover:bg-[#7C3AED]/25 transition-colors cursor-pointer whitespace-nowrap shrink-0"
        >
          <Plus className="h-4 w-4" />
          <span>{tr("Tạo MC Riêng", "Create Custom Host")}</span>
        </button>
      </div>

      {/* 6+ AI Avatars Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3.5">
        {avatars.map((avatar) => {
          const isSelected = config.avatarId === avatar.id;
          return (
            <button
              key={avatar.id}
              type="button"
              onClick={() => handleSelectAvatar(avatar)}
              className={`group relative flex items-center gap-3.5 rounded-xl border-2 p-3.5 text-left transition-all duration-150 cursor-pointer focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#7C3AED] ${
                isSelected
                  ? "border-[#7C3AED] bg-[#1D1830]"
                  : "border-[#262634] bg-[#121217] hover:border-[#3A3A4E]"
              }`}
            >
              <div className="h-16 w-16 shrink-0 overflow-hidden rounded-xl border border-[#2D2D3D]">
                <AvatarVisual avatar={avatar} className="h-full w-full" />
              </div>

              <div className="min-w-0 flex-1 pr-6">
                <div className="flex items-center gap-2">
                  <h2 className="truncate text-sm sm:text-base font-bold text-white">
                    {avatar.name}
                  </h2>
                  <span className="text-xs text-zinc-400 tabular-nums shrink-0">
                    {avatar.age} {tr("tuổi", "y/o")}
                  </span>
                </div>
                <p className="mt-0.5 text-xs text-zinc-400 line-clamp-1">
                  {localizeAvatarDescription(avatar, lang)}
                </p>
                <p className="mt-1.5 text-xs font-medium text-[#EC4899] truncate">
                  {localizeVoice(avatar.voice, lang)}
                </p>
              </div>

              <span
                className={`absolute top-3 right-3 flex h-5 w-5 items-center justify-center rounded-full border transition-colors ${
                  isSelected
                    ? "border-[#7C3AED] bg-[#7C3AED] text-white"
                    : "border-[#38384A] text-transparent"
                }`}
              >
                <Check className="h-3 w-3" />
              </span>
            </button>
          );
        })}
      </div>

      {/* Instant 1-Click Voice Grid + Preview + Speed */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 border-t border-[#252532] pt-6">
        <div className="lg:col-span-7 space-y-2.5">
          <div className="flex items-center justify-between gap-2">
            <label className="text-sm font-semibold text-white">
              {tr("Giọng Đọc AI", "AI Voiceover")}
            </label>
            <button
              type="button"
              onClick={handleTestVoice}
              disabled={testingVoice}
              className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[#EC4899]/60 bg-[#EC4899]/15 px-3 py-1.5 text-xs font-semibold text-[#FBCFE8] hover:bg-[#EC4899]/25 transition-colors cursor-pointer whitespace-nowrap disabled:opacity-60"
            >
              {testingVoice ? (
                <Loader2 className="h-3.5 w-3.5 animate-spin" />
              ) : isPlayingSample ? (
                <VolumeX className="h-3.5 w-3.5" />
              ) : (
                <Volume2 className="h-3.5 w-3.5" />
              )}
              <span>
                {testingVoice
                  ? tr("Đang tạo mẫu...", "Loading...")
                  : isPlayingSample
                    ? tr("Dừng Nghe", "Stop")
                    : tr("Nghe Thử Giọng", "Preview Voice")}
              </span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {VOICE_OPTIONS.map((v) => {
              const active = config.voice === v;
              return (
                <button
                  key={v}
                  type="button"
                  onClick={() => onChange({ ...config, voice: v })}
                  className={`rounded-xl border px-3.5 py-2.5 text-left text-xs sm:text-sm font-semibold transition-colors cursor-pointer ${
                    active
                      ? "border-[#7C3AED] bg-[#7C3AED]/18 text-white"
                      : "border-[#282836] bg-[#111117] text-zinc-400 hover:border-[#3D3D52] hover:text-white"
                  }`}
                >
                  {localizeVoice(v, lang)}
                </button>
              );
            })}
          </div>
          {voiceError && (
            <p className="text-xs text-amber-400">{voiceError}</p>
          )}
        </div>

        <div className="lg:col-span-5 space-y-2.5">
          <label className="block text-sm font-semibold text-white">
            {tr("Tốc Độ Đọc", "Reading Speed")}
          </label>
          <div className="flex items-center gap-1.5 rounded-xl bg-[#101014] p-1.5 border border-[#242430]">
            {SPEEDS.map((sp) => {
              const active = config.speed === sp.id;
              return (
                <button
                  key={sp.id}
                  type="button"
                  onClick={() => onChange({ ...config, speed: sp.id })}
                  className={`flex-1 rounded-lg py-2.5 text-xs sm:text-sm font-semibold transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? "bg-[#7C3AED] text-white"
                      : "text-zinc-400 hover:text-white"
                  }`}
                >
                  {sp.id === "slow"
                    ? tr("Chậm", "Slow")
                    : sp.id === "fast"
                      ? tr("Nhanh", "Fast")
                      : tr("Bình Thường", "Normal")}
                </button>
              );
            })}
          </div>
        </div>
      </div>

      {/* Footer Nav Buttons */}
      <div className="flex items-center justify-between gap-4 border-t border-[#252532] pt-5">
        <button
          type="button"
          onClick={onBack}
          className="inline-flex items-center gap-2 rounded-xl border border-[#2F2F3E] bg-[#1B1B24] px-4 sm:px-5 py-2.5 text-sm font-semibold text-zinc-300 hover:text-white cursor-pointer whitespace-nowrap"
        >
          <ArrowLeft className="h-4 w-4" />
          <span>{tr("Quay Lại", "Back")}</span>
        </button>

        <button
          type="button"
          onClick={onNext}
          className="inline-flex items-center gap-2 rounded-xl bg-[#FACC15] px-5 sm:px-7 py-2.5 sm:py-3 text-sm font-bold text-[#0F0F0F] hover:bg-[#FDE047] cursor-pointer whitespace-nowrap active:scale-[0.98]"
        >
          <span>{tr("Vào Studio & Xuất Video", "Open Studio & Export")}</span>
          <ArrowRight className="h-4 w-4" />
        </button>
      </div>

      {/* Custom Avatar Popup Modal */}
      {showCreateModal && (
        <div
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4 backdrop-blur-sm"
          role="dialog"
          aria-modal="true"
          aria-labelledby="create-avatar-title"
        >
          <div className="w-full max-w-lg rounded-2xl border border-[#2E2E3D] bg-[#16161E] p-6 shadow-2xl">
            <div className="flex items-center justify-between border-b border-[#252532] pb-4">
              <h2 id="create-avatar-title" className="text-lg font-bold text-white">
                {tr("Tạo Nhân Vật AI Riêng Của Bạn", "Create Your Custom AI Host")}
              </h2>
              <button
                type="button"
                onClick={() => setShowCreateModal(false)}
                className="rounded-lg p-1.5 text-zinc-400 hover:bg-[#23232F] hover:text-white cursor-pointer"
                aria-label={tr("Đóng", "Close")}
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <form onSubmit={handleCreateCustomAvatar} className="mt-5 space-y-4">
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
                <div className="sm:col-span-2">
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    {tr("Tên nhân vật", "Host Name")}
                  </label>
                  <input
                    type="text"
                    required
                    value={customName}
                    onChange={(e) => setCustomName(e.target.value)}
                    placeholder={tr("VD: Gia Hân, Hoàng Nam...", "e.g. Sophia, Liam...")}
                    className="w-full rounded-xl border border-[#2F2F3E] bg-[#0F0F13] px-3.5 py-2.5 text-sm text-white focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    {tr("Tuổi", "Age")}
                  </label>
                  <input
                    type="number"
                    min={18}
                    max={60}
                    value={customAge}
                    onChange={(e) => setCustomAge(e.target.value)}
                    className="w-full rounded-xl border border-[#2F2F3E] bg-[#0F0F13] px-3.5 py-2.5 text-sm font-mono tabular-nums text-white focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    {tr("Giới tính", "Gender")}
                  </label>
                  <select
                    value={customGender}
                    onChange={(e) => setCustomGender(e.target.value as "Nữ" | "Nam")}
                    className="w-full rounded-xl border border-[#2F2F3E] bg-[#0F0F13] px-3.5 py-2.5 text-sm text-white focus:border-[#7C3AED] focus:outline-none"
                  >
                    <option value="Nữ">{tr("Nữ", "Female")}</option>
                    <option value="Nam">{tr("Nam", "Male")}</option>
                  </select>
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    {tr("Kiểu tóc", "Hairstyle")}
                  </label>
                  <input
                    type="text"
                    value={customHair}
                    onChange={(e) => setCustomHair(e.target.value)}
                    placeholder={tr("Tóc bob ngang vai", "Shoulder-length bob")}
                    className="w-full rounded-xl border border-[#2F2F3E] bg-[#0F0F13] px-3.5 py-2.5 text-sm text-white focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    {tr("Trang phục", "Outfit")}
                  </label>
                  <input
                    type="text"
                    value={customOutfit}
                    onChange={(e) => setCustomOutfit(e.target.value)}
                    placeholder={tr("Áo blazer năng động", "Smart casual blazer")}
                    className="w-full rounded-xl border border-[#2F2F3E] bg-[#0F0F13] px-3.5 py-2.5 text-sm text-white focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>
                <div>
                  <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                    {tr("Biểu cảm", "Expression")}
                  </label>
                  <input
                    type="text"
                    value={customExpression}
                    onChange={(e) => setCustomExpression(e.target.value)}
                    placeholder={tr("Tươi tắn, tự tin", "Warm & confident")}
                    className="w-full rounded-xl border border-[#2F2F3E] bg-[#0F0F13] px-3.5 py-2.5 text-sm text-white focus:border-[#7C3AED] focus:outline-none"
                  />
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-zinc-300 mb-1.5">
                  {tr("Phong cách", "Hosting Style")}
                </label>
                <input
                  type="text"
                  value={customVibe}
                  onChange={(e) => setCustomVibe(e.target.value)}
                  placeholder={tr("Review gần gũi, dễ chốt đơn", "Relatable, conversion-focused")}
                  className="w-full rounded-xl border border-[#2F2F3E] bg-[#0F0F13] px-3.5 py-2.5 text-sm text-white focus:border-[#7C3AED] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#252532]">
                <button
                  type="button"
                  onClick={() => setShowCreateModal(false)}
                  className="rounded-xl border border-[#2F2F3E] px-4 py-2.5 text-sm font-medium text-zinc-300 hover:text-white cursor-pointer"
                >
                  {tr("Hủy", "Cancel")}
                </button>
                <button
                  type="submit"
                  className="rounded-xl bg-gradient-to-r from-[#7C3AED] to-[#EC4899] px-5 py-2.5 text-sm font-bold text-white hover:brightness-110 cursor-pointer"
                >
                  {tr("Lưu Nhân Vật", "Save Host")}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </section>
  );
}
