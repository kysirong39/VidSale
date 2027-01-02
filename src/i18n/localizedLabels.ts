import type {
  AIAvatar,
  AdTemplateHook,
  IdeaCategory,
  IdeaProduct,
  PrimaryVideoFormat,
  SavedVideoStatus,
  ScriptTone,
  SourcePlatform,
  VideoFormatSpec,
  VoiceOption,
} from "../types";
import type { AppLanguage } from "./LanguageContext";

const FORMAT_EN: Record<
  PrimaryVideoFormat,
  {
    name: string;
    shortName: string;
    tagline: string;
    framework: string;
    bestFor: string;
  }
> = {
  affiliate: {
    name: "Affiliate Video",
    shortName: "Affiliate",
    tagline: "Built for Shopee & TikTok Shop cart conversions with a strong 3-second hook.",
    framework: "3s Hook → Pain Point → 3 Benefits + Social Proof → Cart CTA",
    bestFor: "Shopee, TikTok Shop, KOC links",
  },
  review: {
    name: "Review & Unboxing",
    shortName: "Review",
    tagline: "Hands-on testing with honest pros and buying notes that build viewer trust.",
    framework: "First Impression → Real Test → Key Pros & Who It Fits → Verdict",
    bestFor: "TikTok, YouTube Shorts, Reels",
  },
  sales: {
    name: "Sales / Marketing",
    shortName: "Sales",
    tagline: "PAS/AIDA framework targeting buyer needs, spotlighting offers and driving orders.",
    framework: "Pain Point → Consequences → Solution & Offer → Call to Action",
    bestFor: "Facebook Ads, Reels, E-commerce",
  },
  news: {
    name: "News / Briefing",
    shortName: "News",
    tagline: "Crisp 5W1H news brief format with TV-style breaking headline banners.",
    framework: "Breaking Focus → 5W1H Story → Real Impact → Takeaway & Discussion",
    bestFor: "News outlets, Facebook Watch, TikTok News",
  },
  summary: {
    name: "Content Summary",
    shortName: "Summary",
    tagline: "Distills long YouTube videos, blogs, or podcasts into 3–5 clear takeaways.",
    framework: "Main Thesis → 3 Core Lessons → Real Application → Save & Follow CTA",
    bestFor: "YouTube, Blogs, Books, Podcasts",
  },
};

export function localizeFormat(fmt: VideoFormatSpec, lang: AppLanguage) {
  if (lang === "vi") {
    return {
      name: fmt.name,
      shortName: fmt.shortName,
      tagline: fmt.tagline,
      framework: fmt.framework,
      bestFor: fmt.bestFor,
    };
  }
  return FORMAT_EN[fmt.id] || {
    name: fmt.name,
    shortName: fmt.shortName,
    tagline: fmt.tagline,
    framework: fmt.framework,
    bestFor: fmt.bestFor,
  };
}

export function localizePlatformLabel(platform: SourcePlatform, lang: AppLanguage): string {
  switch (platform) {
    case "shopee":
      return "Shopee";
    case "tiktok":
      return "TikTok";
    case "youtube":
      return "YouTube";
    case "facebook":
      return "Facebook";
    case "web":
      return lang === "en" ? "Web / News" : "Web / Báo chí";
    default:
      return lang === "en" ? "Direct Topic" : "Chủ đề trực tiếp";
  }
}

export function localizePlatformShort(
  shortLabel: string,
  platform: SourcePlatform,
  lang: AppLanguage
): string {
  if (lang === "vi") return shortLabel;
  if (platform === "web") return "Web / News";
  return shortLabel;
}

const VOICE_EN: Record<VoiceOption, string> = {
  "Giọng Nữ Miền Bắc": "Northern Female Voice",
  "Giọng Nữ Miền Nam": "Southern Female Voice",
  "Giọng Nam Miền Bắc": "Northern Male Voice",
  "Giọng Nam Miền Nam": "Southern Male Voice",
};

export function localizeVoice(voice: VoiceOption, lang: AppLanguage): string {
  return lang === "en" ? VOICE_EN[voice] || voice : voice;
}

const TONE_EN: Record<ScriptTone, { label: string; desc: string }> = {
  "Chân Thật - Gần Gũi": {
    label: "Authentic & Relatable",
    desc: "Natural, genuine sharing vibe",
  },
  "Bản Tin Chuyên Nghiệp": {
    label: "Broadcast News",
    desc: "Crisp, objective news anchor style",
  },
  "Chốt Sale Mạnh Mẽ": {
    label: "High-Converting Sales",
    desc: "Highlights offers & strong CTA",
  },
  "Kể Chuyện Cuốn Hút": {
    label: "Engaging Storytelling",
    desc: "Clear flow with memorable takeaways",
  },
  "Hài Hước": {
    label: "Witty & Fun",
    desc: "Trendy, lighthearted & viral-ready",
  },
  "Sang Trọng - Chuyên Nghiệp": {
    label: "Premium & Polished",
    desc: "Refined tone that elevates your brand",
  },
};

export function localizeTone(
  tone: ScriptTone,
  viDesc: string,
  lang: AppLanguage
): { label: string; desc: string } {
  if (lang === "vi") return { label: tone, desc: viDesc };
  return TONE_EN[tone] || { label: tone, desc: viDesc };
}

const STATUS_EN: Record<"Tất cả" | SavedVideoStatus, string> = {
  "Tất cả": "All",
  "Đã Tạo": "Created",
  "Đã Tải Xuống": "Downloaded",
  "Đã Đăng": "Published",
};

export function localizeStatus(status: "Tất cả" | SavedVideoStatus, lang: AppLanguage): string {
  return lang === "en" ? STATUS_EN[status] || status : status;
}

const CATEGORY_EN: Record<IdeaCategory, string> = {
  "Tất cả": "All",
  "Tin Tức": "News",
  "Tóm Tắt": "Summary",
  "Bán Hàng": "Sales",
  "Thời Trang": "Fashion",
  "Gia Dụng": "Home",
  "Làm Đẹp": "Beauty",
  "Điện Tử": "Electronics",
  "Mẹ & Bé": "Mom & Baby",
};

export function localizeCategory(category: IdeaCategory, lang: AppLanguage): string {
  return lang === "en" ? CATEGORY_EN[category] || category : category;
}

const TEMPLATE_EN: Record<string, { tag: string; title: string; hookText: string }> = {
  "tpl-affiliate-shock": {
    tag: "60s Affiliate Cart",
    title: "3s KOC Retention Hook (1 min)",
    hookText:
      "Don't order [Product Name] yet until you watch this 60-second honest hands-on review!",
  },
  "tpl-news-flash": {
    tag: "60s Deep-Dive News",
    title: "5W1H Breaking Brief (1 min)",
    hookText:
      "Breaking update: [Product Name] is sparking a major shift catching market attention in today's 60-second brief!",
  },
  "tpl-summary-yt": {
    tag: "60s Deep Summary",
    title: "YouTube / Blog Digest (1 min)",
    hookText:
      "Save 20 minutes of reading & watching: I distilled [Product Name] into the 3 highest-impact takeaways in 1 minute!",
  },
  "tpl-sales-pas": {
    tag: "60s PAS / AIDA Sales",
    title: "High-Conversion Closer (1 min)",
    hookText:
      "Still wasting time and money on the same problem? Watch this 1-minute breakdown of how [Product Name] solves it!",
  },
  "tpl-review-honest": {
    tag: "60s Honest Review",
    title: "Trust-Building Hands-On (1 min)",
    hookText:
      "7-day real test of [Product Name]: what genuinely impressed me and what to keep in mind before buying?",
  },
};

export function localizeTemplate(tpl: AdTemplateHook, lang: AppLanguage) {
  if (lang === "vi") {
    return { tag: tpl.tag, title: tpl.title, hookText: tpl.hookText };
  }
  return TEMPLATE_EN[tpl.id] || { tag: tpl.tag, title: tpl.title, hookText: tpl.hookText };
}

const AVATAR_DESC_EN: Record<string, string> = {
  "avatar-linh-anh": "Youthful & energetic",
  "avatar-minh-anh": "News anchor, polished",
  "avatar-thao-nguyen": "Relatable, honest reviews",
  "avatar-quoc-bao": "Sales closer, tech-savvy",
  "avatar-duc-huy": "Expert analyst, summaries",
  "avatar-phuong-chi": "Gen Z, trend-forward",
};

export function localizeAvatarDescription(avatar: AIAvatar, lang: AppLanguage): string {
  if (lang === "vi") return avatar.description;
  return AVATAR_DESC_EN[avatar.id] || avatar.description;
}

const IDEA_EN: Record<
  string,
  {
    name: string;
    price: string;
    commissionRate: string;
    commissionAmount: string;
    soldCount: string;
  }
> = {
  "idea-news-1": {
    name: "Generative AI Boom Across Vietnam E-Commerce in 2026",
    price: "60s News Brief",
    commissionRate: "High Viral",
    commissionAmount: "News Channel",
    soldCount: "128k reads",
  },
  "idea-summary-1": {
    name: "3 Core Rules to Hook Viewers in the First 3 Seconds on TikTok & YouTube",
    price: "60s Summary",
    commissionRate: "High Retention",
    commissionAmount: "Knowledge Channel",
    soldCount: "89k views",
  },
  "idea-sales-1": {
    name: "3-Step Brightening Skincare Set — At-Home Spa Routine",
    price: "299.000đ",
    commissionRate: "22%",
    commissionAmount: "65.780đ/order",
    soldCount: "34.2k",
  },
  "idea-1": {
    name: "Women's High-Waist Wide-Leg Tailored Trousers",
    price: "30.000đ",
    commissionRate: "15%",
    commissionAmount: "4.500đ/order",
    soldCount: "75.4k",
  },
  "idea-2": {
    name: "4.5L Mini Air Fryer with Clear Viewing Window",
    price: "499.000đ",
    commissionRate: "12%",
    commissionAmount: "59.880đ/order",
    soldCount: "28.6k",
  },
  "idea-3": {
    name: "Velvet Matte Lip Cream — Non-Drying MLBB Shades",
    price: "89.000đ",
    commissionRate: "18%",
    commissionAmount: "16.020đ/order",
    soldCount: "92.1k",
  },
  "idea-4": {
    name: "Noise-Canceling Bluetooth Earbuds — 30h Battery & LED Display",
    price: "159.000đ",
    commissionRate: "14%",
    commissionAmount: "22.260đ/order",
    soldCount: "41.8k",
  },
  "idea-5": {
    name: "6-in-1 Baby Bottle Warmer & Steam Sterilizer",
    price: "285.000đ",
    commissionRate: "13%",
    commissionAmount: "37.050đ/order",
    soldCount: "19.2k",
  },
  "idea-6": {
    name: "UPF50+ Full-Coverage Cooling UV Sun Jacket",
    price: "119.000đ",
    commissionRate: "16%",
    commissionAmount: "19.040đ/order",
    soldCount: "64.9k",
  },
  "idea-7": {
    name: "Self-Wringing 360° Smart Flat Floor Mop Set",
    price: "125.000đ",
    commissionRate: "15%",
    commissionAmount: "18.750đ/order",
    soldCount: "53.7k",
  },
  "idea-8": {
    name: "Gentle Brightening Vitamin C + Niacinamide Serum 30ml",
    price: "169.000đ",
    commissionRate: "20%",
    commissionAmount: "33.800đ/order",
    soldCount: "38.4k",
  },
  "idea-9": {
    name: "20,000mAh 22.5W Fast-Charge Power Bank with 4 Built-in Cables",
    price: "219.000đ",
    commissionRate: "14%",
    commissionAmount: "30.660đ/order",
    soldCount: "47.3k",
  },
};

export function localizeIdeaProduct(item: IdeaProduct, lang: AppLanguage) {
  if (lang === "vi") {
    return {
      name: item.name,
      price: item.price,
      commissionRate: item.commissionRate,
      commissionAmount: item.commissionAmount,
      soldCount: item.soldCount,
    };
  }
  return IDEA_EN[item.id] || {
    name: item.name,
    price: item.price,
    commissionRate: item.commissionRate,
    commissionAmount: item.commissionAmount,
    soldCount: item.soldCount,
  };
}

const DAY_EN: Record<string, string> = {
  T2: "Mon",
  T3: "Tue",
  T4: "Wed",
  T5: "Thu",
  T6: "Fri",
  T7: "Sat",
  CN: "Sun",
};

export function localizeDayLabel(day: string, lang: AppLanguage): string {
  return lang === "en" ? DAY_EN[day] || day : day;
}
