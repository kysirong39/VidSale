export type AppTab = "create" | "ideas" | "my-videos" | "dashboard" | "pricing";

export type WizardStep = 1 | 2 | 3 | 4;

export interface ProductMediaItem {
  id: string;
  label: string;
  imageUrl?: string;
  artVariant?: "fabric" | "waistband" | "colors" | "fashion" | "home" | "baby" | "beauty" | "tech" | "sports";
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
  sources?: Array<{ url: string; title?: string }>;
}

export type VideoStyleType = "review" | "unbox";
export type VideoDuration = 30 | 45 | 60;
export type VideoAspectRatio = "9:16" | "1:1" | "16:9";
export type ScriptTone = "Hài Hước" | "Chân Thật - Gần Gũi" | "Sang Trọng - Chuyên Nghiệp";

export interface VideoStyleConfig {
  style: VideoStyleType;
  duration: VideoDuration;
  aspectRatio: VideoAspectRatio;
  tone: ScriptTone;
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
  avatarName: string;
  voice: VoiceOption;
  scenes: ScriptScene[];
  caption: string;
  hashtags: string[];
  productSnapshot: ProductInfo;
}

export type IdeaCategory = "Tất cả" | "Gia Dụng" | "Thời Trang" | "Mẹ & Bé" | "Làm Đẹp" | "Điện Tử";

export interface IdeaProduct {
  id: string;
  name: string;
  category: Exclude<IdeaCategory, "Tất cả">;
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
