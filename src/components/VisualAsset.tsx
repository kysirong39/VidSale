import { useEffect, useState } from "react";
import type { AIAvatar, ProductMediaItem } from "../types";
import { useLanguage } from "../i18n/LanguageContext";

interface ProductVisualProps {
  imageUrl?: string;
  artVariant?: ProductMediaItem["artVariant"];
  accentHex?: string;
  alt: string;
  label?: string;
  fit?: "cover" | "contain" | "studio" | "smart";
  /** Expected container aspect ratio (width/height) used by fit="smart" to decide seamless cover vs centered contain */
  stageAspect?: number;
  className?: string;
}

export function ProductVisual({
  imageUrl,
  artVariant = "fashion",
  accentHex = "#7C3AED",
  alt,
  label,
  fit = "cover",
  stageAspect = 1.2,
  className = "w-full h-full",
}: ProductVisualProps) {
  const { tr } = useLanguage();
  const [imgFailed, setImgFailed] = useState(false);
  const [naturalRatio, setNaturalRatio] = useState<number | null>(null);

  useEffect(() => {
    setImgFailed(false);
    setNaturalRatio(null);
  }, [imageUrl]);

  if (imageUrl && !imgFailed) {
    if (fit === "smart") {
      // If image aspect is within 1.65x of stage aspect, use dead-center full-bleed cover (100% full fit, zero empty bars!).
      // Only switch to centered contain with dark blurred frame for extreme panoramic or ultra-tall photos so content is never clipped.
      const ratioMismatch =
        naturalRatio && stageAspect > 0
          ? Math.max(naturalRatio / stageAspect, stageAspect / naturalRatio)
          : 1;
      const useFullBleedCover = ratioMismatch <= 1.65;

      return (
        <div className={`${className} relative overflow-hidden bg-[#0D0D14] flex items-center justify-center`}>
          {!useFullBleedCover && (
            <>
              <img
                src={imageUrl}
                alt=""
                aria-hidden="true"
                referrerPolicy="no-referrer"
                className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center scale-110 blur-xl opacity-40"
              />
              <div className="pointer-events-none absolute inset-0 bg-[#09090F]/55" />
            </>
          )}
          <img
            src={imageUrl}
            alt={alt}
            referrerPolicy="no-referrer"
            onLoad={(e) => {
              const el = e.currentTarget;
              if (el.naturalWidth > 0 && el.naturalHeight > 0) {
                setNaturalRatio(el.naturalWidth / el.naturalHeight);
              }
            }}
            onError={() => setImgFailed(true)}
            className={
              useFullBleedCover
                ? "relative z-10 h-full w-full object-cover object-center"
                : "relative z-10 max-h-full max-w-full object-contain object-center drop-shadow-[0_12px_28px_rgba(0,0,0,0.65)]"
            }
          />
        </div>
      );
    }

    if (fit === "studio") {
      return (
        <div className={`${className} relative overflow-hidden bg-[#0B0B10] flex items-center justify-center`}>
          <img
            src={imageUrl}
            alt=""
            aria-hidden="true"
            referrerPolicy="no-referrer"
            className="pointer-events-none absolute inset-0 h-full w-full object-cover object-center scale-110 blur-xl opacity-35"
          />
          <div className="pointer-events-none absolute inset-0 bg-gradient-to-b from-[#0A0A0F]/55 via-transparent to-[#0A0A0F]/80" />
          <img
            src={imageUrl}
            alt={alt}
            referrerPolicy="no-referrer"
            onError={() => setImgFailed(true)}
            className="relative z-10 h-full w-full object-cover object-center"
          />
        </div>
      );
    }

    return (
      <img
        src={imageUrl}
        alt={alt}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${className} ${fit === "contain" ? "object-contain object-center bg-[#111118]" : "object-cover object-center"}`}
      />
    );
  }

  // Bespoke studio visual canvas for secondary product slots & resilient fallback
  const palettes: Record<
    NonNullable<ProductMediaItem["artVariant"]>,
    { bg1: string; bg2: string; stroke: string; tag: string }
  > = {
    fabric: { bg1: "#241938", bg2: "#12101B", stroke: "#C084FC", tag: tr("Chất vải tuyết mưa", "Premium Fabric") },
    waistband: { bg1: "#2A1830", bg2: "#131018", stroke: "#F472B6", tag: tr("Form cạp cao 2 khuy", "High-Waist Fit") },
    colors: { bg1: "#1D1B30", bg2: "#101018", stroke: "#FACC15", tag: tr("4 Màu Hot Trend", "4 Trending Shades") },
    fashion: { bg1: "#261A3E", bg2: "#12111C", stroke: "#A855F7", tag: tr("Thời Trang", "Fashion") },
    home: { bg1: "#291E14", bg2: "#141210", stroke: "#F59E0B", tag: tr("Gia Dụng", "Home & Living") },
    baby: { bg1: "#2E1924", bg2: "#151015", stroke: "#FB7185", tag: tr("Mẹ & Bé", "Mom & Baby") },
    beauty: { bg1: "#33162A", bg2: "#140F16", stroke: "#EC4899", tag: tr("Làm Đẹp", "Beauty") },
    tech: { bg1: "#122136", bg2: "#0D121D", stroke: "#38BDF8", tag: tr("Điện Tử", "Electronics") },
    sports: { bg1: "#122A2E", bg2: "#0D1418", stroke: "#22D3EE", tag: tr("Thể Thao & Phụ Kiện", "Sports & Gear") },
    news: { bg1: "#11243C", bg2: "#0B111C", stroke: "#38BDF8", tag: tr("Bản Tin Thời Sự", "Breaking News") },
    summary: { bg1: "#102C26", bg2: "#0B1513", stroke: "#10B981", tag: tr("Tóm Tắt Kiến Thức", "Knowledge Summary") },
  };

  const p = palettes[artVariant] || palettes.fashion;

  return (
    <div
      className={`${className} relative overflow-hidden flex flex-col items-center justify-center p-4 select-none`}
      style={{
        background: `radial-gradient(circle at 25% 20%, ${p.bg1}, ${p.bg2} 75%)`,
      }}
      role="img"
      aria-label={alt}
    >
      <svg viewBox="0 0 180 180" className="w-24 h-24 opacity-95 drop-shadow-lg" fill="none">
        <defs>
          <linearGradient id={`grad-${artVariant}`} x1="0" y1="0" x2="180" y2="180" gradientUnits="userSpaceOnUse">
            <stop offset="0%" stopColor={accentHex || p.stroke} stopOpacity="0.95" />
            <stop offset="100%" stopColor="#EC4899" stopOpacity="0.6" />
          </linearGradient>
        </defs>
        <circle cx="90" cy="90" r="68" stroke={p.stroke} strokeOpacity="0.22" strokeWidth="1.5" strokeDasharray="4 4" />
        {artVariant === "news" && (
          <g>
            <rect x="42" y="48" width="96" height="84" rx="14" fill="#0F172A" stroke={p.stroke} strokeWidth="3" />
            <rect x="52" y="58" width="44" height="14" rx="4" fill="#EF4444" />
            <line x1="104" y1="65" x2="128" y2="65" stroke="#FACC15" strokeWidth="3" strokeLinecap="round" />
            <rect x="52" y="80" width="76" height="10" rx="3" fill="#FFFFFF" fillOpacity="0.85" />
            <rect x="52" y="96" width="60" height="8" rx="3" fill="#FFFFFF" fillOpacity="0.45" />
            <rect x="52" y="110" width="68" height="8" rx="3" fill={p.stroke} fillOpacity="0.55" />
          </g>
        )}
        {artVariant === "summary" && (
          <g>
            <rect x="46" y="44" width="88" height="92" rx="14" fill="#0F1E1A" stroke={p.stroke} strokeWidth="3" />
            <circle cx="62" cy="68" r="5" fill="#FACC15" />
            <line x1="74" y1="68" x2="120" y2="68" stroke="#FFFFFF" strokeOpacity="0.88" strokeWidth="4" strokeLinecap="round" />
            <circle cx="62" cy="90" r="5" fill={p.stroke} />
            <line x1="74" y1="90" x2="116" y2="90" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="4" strokeLinecap="round" />
            <circle cx="62" cy="112" r="5" fill="#EC4899" />
            <line x1="74" y1="112" x2="112" y2="112" stroke="#FFFFFF" strokeOpacity="0.7" strokeWidth="4" strokeLinecap="round" />
          </g>
        )}
        {artVariant === "sports" && (
          <g>
            {/* Running Armband Strap */}
            <path d="M28 84 H152 V106 H28 Z" rx="6" fill={p.stroke} fillOpacity="0.18" stroke={p.stroke} strokeWidth="2.5" />
            {/* Phone Pouch Body */}
            <rect x="60" y="38" width="60" height="106" rx="14" fill="#0F172A" stroke={`url(#grad-${artVariant})`} strokeWidth="3.5" />
            {/* Transparent Touch Screen Window */}
            <rect x="68" y="50" width="44" height="76" rx="8" fill={p.stroke} fillOpacity="0.16" stroke="#FFFFFF" strokeOpacity="0.45" strokeWidth="1.5" />
            {/* Pace & Heartbeat Running Icon */}
            <path d="M74 90 H82 L87 76 L93 102 L98 86 L106 86" stroke="#FACC15" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="90" cy="134" r="3" fill="#EC4899" />
          </g>
        )}
        {artVariant === "colors" && (
          <g>
            <circle cx="62" cy="76" r="22" fill="#18181B" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="2" />
            <circle cx="118" cy="76" r="22" fill="#E7D8C9" stroke="#FFFFFF" strokeOpacity="0.4" strokeWidth="2" />
            <circle cx="62" cy="118" r="22" fill="#6B5B53" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="2" />
            <circle cx="118" cy="118" r="22" fill="#3B4D6B" stroke="#FFFFFF" strokeOpacity="0.35" strokeWidth="2" />
          </g>
        )}
        {artVariant === "fabric" && (
          <g>
            <path d="M35 128 C55 62, 78 130, 96 64 C112 22, 132 124, 150 56" stroke={`url(#grad-${artVariant})`} strokeWidth="8" strokeLinecap="round" />
            <path d="M35 104 C55 42, 78 108, 96 46 C112 10, 132 100, 150 38" stroke="#FFFFFF" strokeOpacity="0.25" strokeWidth="3" strokeLinecap="round" />
            <path d="M38 144 H142" stroke={p.stroke} strokeOpacity="0.4" strokeWidth="2" strokeLinecap="round" />
          </g>
        )}
        {artVariant === "waistband" && (
          <g>
            <path d="M55 46 H125 L136 142 H98 L90 88 L82 142 H44 L55 46 Z" fill={p.stroke} fillOpacity="0.18" stroke={`url(#grad-${artVariant})`} strokeWidth="3.5" strokeLinejoin="round" />
            <line x1="53" y1="62" x2="127" y2="62" stroke="#FACC15" strokeWidth="2.5" />
            <circle cx="85" cy="54" r="3" fill="#FACC15" />
            <circle cx="95" cy="54" r="3" fill="#FACC15" />
          </g>
        )}
        {artVariant === "fashion" && (
          <g>
            <path d="M62 42 L90 54 L118 42 L134 68 L116 78 L112 142 H68 L64 78 L46 68 L62 42 Z" fill={p.stroke} fillOpacity="0.2" stroke={`url(#grad-${artVariant})`} strokeWidth="3.5" strokeLinejoin="round" />
            <path d="M78 48 Q90 64 102 48" stroke="#FACC15" strokeWidth="2.5" fill="none" />
          </g>
        )}
        {artVariant === "home" && (
          <g>
            <rect x="48" y="48" width="84" height="86" rx="16" fill={p.stroke} fillOpacity="0.18" stroke={p.stroke} strokeWidth="3.5" />
            <rect x="60" y="76" width="60" height="40" rx="8" fill="#0F0F0F" fillOpacity="0.65" stroke="#FACC15" strokeWidth="2" />
            <circle cx="72" cy="62" r="4" fill="#FACC15" />
            <circle cx="90" cy="62" r="4" fill="#FFFFFF" fillOpacity="0.6" />
            <circle cx="108" cy="62" r="4" fill="#EC4899" />
          </g>
        )}
        {artVariant === "beauty" && (
          <g>
            <rect x="72" y="84" width="36" height="58" rx="6" fill={p.stroke} fillOpacity="0.24" stroke={p.stroke} strokeWidth="3.5" />
            <rect x="78" y="64" width="24" height="20" rx="2" fill="#FACC15" fillOpacity="0.8" />
            <path d="M81 64 L81 42 C81 36, 99 30, 99 44 L99 64 Z" fill="#EC4899" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="2" />
          </g>
        )}
        {artVariant === "tech" && (
          <g>
            <rect x="46" y="54" width="88" height="72" rx="22" fill={p.stroke} fillOpacity="0.18" stroke={p.stroke} strokeWidth="3.5" />
            <rect x="66" y="72" width="48" height="26" rx="6" fill="#0F172A" stroke="#38BDF8" strokeWidth="2" />
            <text x="90" y="89" textAnchor="middle" fill="#FACC15" fontSize="13" fontWeight="700" fontFamily="monospace">100%</text>
            <circle cx="90" cy="112" r="4" fill="#EC4899" />
          </g>
        )}
        {artVariant === "baby" && (
          <g>
            <path d="M68 62 H112 L116 132 C116 138 110 144 102 144 H78 C70 144 64 138 64 132 L68 62 Z" fill={p.stroke} fillOpacity="0.2" stroke={p.stroke} strokeWidth="3.5" />
            <path d="M78 62 V50 C78 40 102 40 102 50 V62" stroke="#FACC15" strokeWidth="3" />
            <line x1="76" y1="90" x2="94" y2="90" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="76" y1="106" x2="100" y2="106" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="2.5" strokeLinecap="round" />
            <line x1="76" y1="122" x2="90" y2="122" stroke="#FFFFFF" strokeOpacity="0.5" strokeWidth="2.5" strokeLinecap="round" />
          </g>
        )}
      </svg>
      <span className="mt-2 text-xs font-medium text-white/85 text-center line-clamp-1">
        {label || p.tag}
      </span>
    </div>
  );
}

interface AvatarVisualProps {
  avatar: AIAvatar;
  className?: string;
}

export function AvatarVisual({ avatar, className = "w-full h-full" }: AvatarVisualProps) {
  const { tr } = useLanguage();
  const [imgFailed, setImgFailed] = useState(false);

  if (avatar.imageUrl && !imgFailed) {
    return (
      <img
        src={avatar.imageUrl}
        alt={tr(`Nhân vật AI ${avatar.name}`, `AI host ${avatar.name}`)}
        referrerPolicy="no-referrer"
        onError={() => setImgFailed(true)}
        className={`${className} object-cover`}
      />
    );
  }

  const style = avatar.artStyle || {
    bgFrom: "#3B1D5A",
    bgTo: "#14111E",
    skin: "#F4CBB2",
    hair: "#211B24",
    outfit: avatar.gender === "Nam" ? "#7C3AED" : "#EC4899",
    accent: "#FACC15",
  };

  return (
    <div
      className={`${className} relative overflow-hidden flex items-end justify-center select-none`}
      style={{
        background: `linear-gradient(155deg, ${style.bgFrom}, ${style.bgTo})`,
      }}
      role="img"
      aria-label={tr(`Nhân vật AI ${avatar.name}`, `AI host ${avatar.name}`)}
    >
      <svg viewBox="0 0 160 160" className="w-full h-full" fill="none">
        <circle cx="128" cy="30" r="24" fill={style.accent} fillOpacity="0.16" />
        <circle cx="28" cy="126" r="28" fill={style.outfit} fillOpacity="0.18" />
        {/* Hair Back (Female) */}
        {avatar.gender === "Nữ" && (
          <path
            d="M44 74 C44 40, 116 40, 116 74 L120 116 C120 124, 40 124, 40 116 Z"
            fill={style.hair}
          />
        )}
        {/* Shoulders / Outfit */}
        <path
          d="M26 160 C32 122, 54 114, 80 114 C106 114, 128 122, 134 160 Z"
          fill={style.outfit}
        />
        <path d="M66 114 L80 134 L94 114" fill="#FFFFFF" fillOpacity="0.88" />
        {/* Neck */}
        <rect x="70" y="96" width="20" height="22" rx="8" fill={style.skin} />
        {/* Head */}
        <ellipse cx="80" cy="74" rx="28" ry="32" fill={style.skin} />
        {/* Hair Front */}
        {avatar.gender === "Nam" ? (
          <path
            d="M52 70 C50 44, 68 34, 84 36 C102 38, 112 50, 108 70 C104 58, 92 52, 76 54 C64 55, 56 62, 52 70 Z"
            fill={style.hair}
          />
        ) : (
          <path
            d="M50 72 C52 40, 108 40, 110 72 C102 56, 90 50, 74 52 C62 54, 55 62, 50 72 Z"
            fill={style.hair}
          />
        )}
        {/* Eyes & Warm Smile */}
        <circle cx="69" cy="74" r="2.7" fill="#18181B" />
        <circle cx="91" cy="74" r="2.7" fill="#18181B" />
        <path
          d="M71 87 Q80 94 89 87"
          stroke="#7C2D12"
          strokeWidth="2.5"
          strokeLinecap="round"
          fill="none"
        />
      </svg>
    </div>
  );
}
