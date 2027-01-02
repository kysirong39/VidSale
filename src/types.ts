export type AppTab = "create" | "ideas" | "my-videos" | "dashboard" | "pricing";

export type WizardStep = 1 | 2 | 3 | 4;

export type SourcePlatform = "shopee" | "tiktok" | "youtube" | "facebook" | "web" | "manual";

export interface ProductMediaItem {
  id: string;
  label: string;
  imageUrl?: string;
  artVariant?:
    | "fabric"
    | "waistband"
    | "colors"
    | "fashion"
    | "home"
    | "baby"
    | "beauty"
    | "tech"
    | "sports"
    | "news"
    | "summary";
  accentHex?: string;
  selected: boolean;
}

export interface ProductInfo {
  id: string;
  link: string;
  name: string;
  price: string;
  originalPrice: string;
  soldCount: string;
  rating: string;
  reviewCount: string;
  description: string;
  benefits: [string, string, string];
  images: ProductMediaItem[];
  category?: string;
  commission?: string;
  sourcePlatform?: SourcePlatform;
  sourceAuthor?: string;
  sourceExcerpt?: string;
  recommendedFormat?: VideoStyleType;
  callToAction?: string;
  sources?: Array<{ url: string; title?: string }>;
}

/**
 * 5 core multi-purpose video formats + legacy "unbox" preserved for saved videos.
 */
export type VideoStyleType = "affiliate" | "review" | "sales" | "news" | "summary" | "unbox";

export type PrimaryVideoFormat = "affiliate" | "review" | "sales" | "news" | "summary";

export type VideoDuration = 60 | 75 | 90;
export type VideoAspectRatio = "9:16" | "1:1" | "16:9";

export type ScriptTone =
  | "Hài Hước"
  | "Chân Thật - Gần Gũi"
  | "Sang Trọng - Chuyên Nghiệp"
  | "Bản Tin Chuyên Nghiệp"
  | "Chốt Sale Mạnh Mẽ"
  | "Kể Chuyện Cuốn Hút";

export type BgmMood = "none" | "upbeat" | "news" | "chill";
export type CaptionStyle = "highlight" | "broadcast" | "minimal";

export interface VideoStyleConfig {
  style: VideoStyleType;
  duration: VideoDuration;
  aspectRatio: VideoAspectRatio;
  tone: ScriptTone;
  bgmMood?: BgmMood;
  captionStyle?: CaptionStyle;
}

export interface VideoFormatSpec {
  id: PrimaryVideoFormat;
  name: string;
  shortName: string;
  tagline: string;
  framework: string;
  structureSteps: string[];
  bestFor: string;
  isEditorial: boolean;
  defaultTone: ScriptTone;
  defaultBgm: BgmMood;
  defaultCaptionStyle: CaptionStyle;
  defaultAspectRatio: VideoAspectRatio;
  accentHex: string;
}

export type VoiceOption =
  | "Giọng Nữ Miền Bắc"
  | "Giọng Nữ Miền Nam"
  | "Giọng Nam Miền Bắc"
  | "Giọng Nam Miền Nam";

export type ReadingSpeed = "slow" | "normal" | "fast";

export interface AIAvatar {
  id: string;
  name: string;
  age: number;
  gender: "Nữ" | "Nam";
  description: string;
  voice: VoiceOption;
  imageUrl?: string;
  artStyle?: {
    bgFrom: string;
    bgTo: string;
    skin: string;
    hair: string;
    outfit: string;
    accent: string;
  };
  customDetails?: {
    hairStyle: string;
    outfit: string;
    expression: string;
    vibe: string;
  };
  isCustom?: boolean;
}

export interface AvatarVoiceConfig {
  avatarId: string;
  voice: VoiceOption;
  speed: ReadingSpeed;
}

export interface ScriptScene {
  id: string;
  label: string;
  timeRange: string;
  dialogue: string;
  visualNote: string;
  imageId: string;
  voice: VoiceOption;
  isUserRealClip?: boolean;
  realClipUrl?: string;
  realClipName?: string;
}

export interface SmartScanPreparedData {
  product: ProductInfo;
  sourcePlatform: SourcePlatform;
  recommendedStyle: VideoStyleType;
  recommendedTone: ScriptTone;
  recommendedVoice: VoiceOption;
  recommendedAvatarName: string;
  scenes: ScriptScene[];
  caption: string;
  hashtags: string[];
}

export type SavedVideoStatus = "Đã Tạo" | "Đã Tải Xuống" | "Đã Đăng";

export interface SavedVideo {
  id: string;
  productName: string;
  price: string;
  thumbnailUrl?: string;
  thumbnailVariant?: ProductMediaItem["artVariant"];
  createdAt: string;
  status: SavedVideoStatus;
  style: VideoStyleType;
  duration: VideoDuration;
  aspectRatio: VideoAspectRatio;
  tone: ScriptTone;
  bgmMood?: BgmMood;
  captionStyle?: CaptionStyle;
  avatarName: string;
  voice: VoiceOption;
  scenes: ScriptScene[];
  caption: string;
  hashtags: string[];
  productSnapshot: ProductInfo;
}

export type IdeaCategory =
  | "Tất cả"
  | "Tin Tức"
  | "Tóm Tắt"
  | "Bán Hàng"
  | "Gia Dụng"
  | "Thời Trang"
  | "Mẹ & Bé"
  | "Làm Đẹp"
  | "Điện Tử";

export interface IdeaProduct {
  id: string;
  name: string;
  category: Exclude<IdeaCategory, "Tất cả">;
  format?: PrimaryVideoFormat;
  sourcePlatform?: SourcePlatform;
  price: string;
  originalPrice: string;
  commissionRate: string;
  commissionAmount: string;
  soldCount: string;
  rating: string;
  reviewCount: string;
  description: string;
  benefits: [string, string, string];
  imageUrl?: string;
  artVariant: NonNullable<ProductMediaItem["artVariant"]>;
  accentHex: string;
  link: string;
}

export interface AdTemplateHook {
  id: string;
  format: PrimaryVideoFormat;
  tag: string;
  title: string;
  hookText: string;
  scenes: Array<{
    label: string;
    timeRange: string;
    dialogue: string;
    visualNote: string;
  }>;
  caption: string;
}

export interface DashboardDayMetric {
  day: string;
  dateLabel: string;
  videos: number;
  views: number;
  orders: number;
  commission: number;
}
