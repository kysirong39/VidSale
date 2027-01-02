import express from "express";
import type { Request, Response } from "express";
import path from "path";
import { fileURLToPath } from "url";
import dotenv from "dotenv";
import { GoogleGenAI } from "@google/genai";
import { cleanInternetProductImage, getCachedCleanedImage } from "./server/imageCleaner.ts";
import {
  normalizeTextForGeminiTts,
  normalizeVietnameseTtsText,
} from "./src/utils/ttsPronunciation.ts";
import {
  ensureAccentedVietnameseText,
  restoreVietnameseDiacritics,
} from "./src/utils/vietnameseText.ts";

dotenv.config();

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const PORT = Number(process.env.PORT) || 3000;
const isProd = process.env.NODE_ENV === "production";

const ai = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  httpOptions: {
    headers: { "User-Agent": "aistudio-build" },
  },
});

// Dedicated v1beta client for Gemini TTS models
const audioAi = new GoogleGenAI({
  apiKey: process.env.GEMINI_API_KEY,
  apiVersion: "v1beta",
  httpOptions: {
    headers: { "User-Agent": "aistudio-build" },
  },
});

type ServerVideoStyle = "affiliate" | "review" | "sales" | "news" | "summary" | "unbox";
type ServerSourcePlatform = "shopee" | "tiktok" | "youtube" | "facebook" | "web" | "manual";

interface GenerateScriptBody {
  productName: string;
  price?: string;
  originalPrice?: string;
  soldCount?: string;
  rating?: string;
  reviewCount?: string;
  description?: string;
  sourceExcerpt?: string;
  sourcePlatform?: ServerSourcePlatform;
  sourceAuthor?: string;
  benefits: string[];
  style?: ServerVideoStyle;
  duration?: number;
  tone?: string;
  avatarName?: string;
  voiceLabel?: string;
  variationSeed?: number;
  previousHook?: string;
}

function normalizeServerDuration(duration?: number): 60 | 75 | 90 {
  if (duration && duration >= 85) return 90;
  if (duration && duration >= 70) return 75;
  return 60;
}

function getTimeRanges(
  duration: number
): [string, string, string, string, string, string] {
  const safe = normalizeServerDuration(duration);
  if (safe === 90) return ["0-10s", "10-26s", "26-44s", "44-62s", "62-78s", "78-90s"];
  if (safe === 75) return ["0-8s", "8-22s", "22-37s", "37-52s", "52-65s", "65-75s"];
  return ["0-7s", "7-18s", "18-30s", "30-42s", "42-52s", "52-60s"];
}

function mapVoiceToGeminiSpeaker(voiceLabel: string): { voice: string; style: string } {
  switch (voiceLabel) {
    case "Giọng Nữ Miền Bắc":
      return {
        voice: "Kore",
        style: "Natural, warm Northern Vietnamese young female TikTok reviewer, energetic and clear",
      };
    case "Giọng Nữ Miền Nam":
      return {
        voice: "Zephyr",
        style: "Friendly, relatable Southern Vietnamese female affiliate creator, expressive and genuine",
      };
    case "Giọng Nam Miền Bắc":
      return {
        voice: "Fenrir",
        style: "Confident, crisp Northern Vietnamese male product reviewer, persuasive and trustworthy",
      };
    case "Giọng Nam Miền Nam":
      return {
        voice: "Puck",
        style: "Approachable, knowledgeable Southern Vietnamese male host, conversational and clear",
      };
    default:
      return {
        voice: "Kore",
        style: "Natural Vietnamese affiliate product reviewer, clear and engaging",
      };
  }
}

function detectServerSourcePlatform(input: string): ServerSourcePlatform {
  const trimmed = input.trim();
  if (!trimmed) return "manual";
  const hasUrlShape =
    /^https?:\/\//i.test(trimmed) || /^[a-z0-9-]+(\.[a-z0-9-]+)+(\/|$)/i.test(trimmed);
  if (!hasUrlShape) return "manual";
  try {
    const normalized = /^https?:\/\//i.test(trimmed) ? trimmed : `https://${trimmed}`;
    const host = new URL(normalized).hostname.toLowerCase();
    if (host.includes("shopee.") || host.includes("shp.ee")) return "shopee";
    if (host.includes("tiktok.com") || host.includes("tiktokv.com")) return "tiktok";
    if (host.includes("youtube.com") || host.includes("youtu.be")) return "youtube";
    if (host.includes("facebook.com") || host.includes("fb.watch") || host.includes("fb.com")) {
      return "facebook";
    }
    return "web";
  } catch {
    return "manual";
  }
}

function extractYouTubeVideoIdServer(rawUrl: string): string | null {
  try {
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const u = new URL(normalized);
    const host = u.hostname.toLowerCase();
    if (host.includes("youtu.be")) {
      const id = u.pathname.split("/").filter(Boolean)[0];
      return id && /^[a-zA-Z0-9_-]{8,15}$/.test(id) ? id : null;
    }
    if (host.includes("youtube.com")) {
      const vParam = u.searchParams.get("v");
      if (vParam && /^[a-zA-Z0-9_-]{8,15}$/.test(vParam)) return vParam;
      const parts = u.pathname.split("/").filter(Boolean);
      const idx = parts.findIndex((p) => ["shorts", "embed", "live", "v"].includes(p));
      if (idx !== -1 && parts[idx + 1] && /^[a-zA-Z0-9_-]{8,15}$/.test(parts[idx + 1])) {
        return parts[idx + 1];
      }
    }
  } catch {
    // ignore
  }
  return null;
}

const SERVER_NEWS_HOSTS = [
  "vnexpress",
  "tuoitre",
  "thanhnien",
  "dantri",
  "vietnamnet",
  "cafef",
  "cafebiz",
  "genk",
  "kenh14",
  "baomoi",
  "znews",
  "zingnews",
  "tinhte",
  "vtv.vn",
  "vov.vn",
  "bbc.",
  "reuters.",
  "cnn.",
  "techcrunch",
  "theverge",
];

function recommendServerFormat(
  platform: ServerSourcePlatform,
  url: string,
  title = ""
): "affiliate" | "review" | "sales" | "news" | "summary" {
  const lu = url.toLowerCase();
  const lt = title.toLowerCase();
  if (platform === "shopee") return "affiliate";
  if (platform === "youtube") {
    if (/(review|đánh giá|mở hộp|unbox|trên tay)/i.test(lt)) return "review";
    if (/(tin tức|thời sự|bản tin|nóng)/i.test(lt)) return "news";
    return "summary";
  }
  if (platform === "tiktok") {
    if (/(shop|mua|deal|sale|giỏ hàng|affiliate)/i.test(`${lu} ${lt}`)) return "affiliate";
    if (/(tin|nóng|bản tin)/i.test(lt)) return "news";
    return "review";
  }
  if (platform === "facebook") {
    if (/(tin|báo|thời sự|cập nhật)/i.test(lt)) return "news";
    if (/(review|đánh giá)/i.test(lt)) return "review";
    return "sales";
  }
  if (platform === "web") {
    if (SERVER_NEWS_HOSTS.some((h) => lu.includes(h))) return "news";
    if (/(lazada|tiki|sendo|hasaki|cellphones|thegioididong|fptshop)/i.test(lu)) return "affiliate";
    if (/(tin tức|bản tin|thời sự|ra mắt|công bố)/i.test(lt)) return "news";
    return "summary";
  }
  if (/(tin nóng|bản tin|thời sự|sự kiện)/i.test(lt)) return "news";
  if (/(tóm tắt|bài học|sách|podcast|hướng dẫn)/i.test(lt)) return "summary";
  if (/(review|đánh giá|mở hộp)/i.test(lt)) return "review";
  if (/(bán hàng|ưu đãi|combo|khuyến mãi)/i.test(lt)) return "sales";
  return "affiliate";
}

function getFormatInstructionBlock(
  style: ServerVideoStyle | undefined,
  duration: number,
  ranges: [string, string, string, string, string, string]
): { formatKey: "affiliate" | "review" | "sales" | "news" | "summary"; frameworkGuide: string; systemRole: string } {
  const [t1, t2, t3, t4, t5, t6] = ranges;
  const safeDur = normalizeServerDuration(duration);
  const normalized = !style || style === "unbox" ? "review" : style;
  const minSceneWords = Math.round((safeDur * 4.75) / 6);
  const maxSceneWords = Math.round((safeDur * 5.35) / 6);

  const universalCraftRules = [
    `NGUYÊN TẮC VÀNG GIỮ CHÂN NGƯỜI XEM & KÉO TƯƠNG TÁC (BẮT BUỘC TUÂN THỦ):`,
    `1. KHAI THÁC INSIGHT SÂU TỪ NGUỒN GỐC: Mọi cảnh PHẢI dựa vào dữ kiện thật, con số cụ thể, mốc thời gian, quy định, so sánh hoặc ví dụ rút trực tiếp từ bài viết/link gốc. Không bịa đặt, không nói chung chung cho đủ chữ.`,
    `2. CẤM LAN MAN & CẤM LIỆT KÊ MÁY MÓC: Tuyệt đối KHÔNG dùng câu mở sáo rỗng ("Xin chào các bạn", "Tin nóng vừa cập nhật", "Hôm nay mình sẽ chia sẻ"), KHÔNG dùng câu đệm vô nghĩa ("thu hút sự quan tâm lớn", "rất đáng chú ý", "mang lại nhiều giá trị", "được nhiều người đánh giá cao", "không thể bỏ qua"), và KHÔNG liệt kê kiểu đọc slide ("Điểm thứ nhất là... Điểm thứ hai là... Điểm thứ ba là...").`,
    `3. KỂ CHUYỆN CÓ MẠCH DẪN & CÚ BẺ LÁI: Mỗi cảnh chuyển tiếp tự nhiên sang cảnh sau bằng câu nối đời thường (ví dụ: "Nghe thì tưởng đơn giản, nhưng nhìn kỹ con số mới thấy bất ngờ...", "Điểm ít người để ý lại nằm ở chỗ...", "Vậy túi tiền của bạn bị tác động ra sao?"). Mỗi cảnh mang 1 thông tin/góc nhìn MỚI — tuyệt đối không lặp ý cảnh trước.`,
    `4. VĂN NÓI TIẾNG VIỆT TỰ NHIÊN CHO GIỌNG ĐỌC AI: Câu ngắn xen câu trung bình, dễ ngắt nghỉ, giàu nhịp điệu như người thật trò chuyện trước ống kính. Chỉ giữ tên riêng/thương hiệu hoặc thuật ngữ thật sự cần thiết; ưu tiên diễn đạt bằng từ tiếng Việt tự nhiên thay vì chèn từ tiếng Anh rườm rà.`,
  ].join("\n");

  if (normalized === "news") {
    return {
      formatKey: "news",
      systemRole:
        "Bạn là biên tập viên phân tích tin tức & kể chuyện số (video ngắn giữ chân cao trên TikTok/Reels/YouTube Shorts Việt Nam). Bạn biến bài báo dài thành bản tin 60s+ sắc bén, giàu con số và góc nhìn đánh thẳng vào quyền lợi người xem, KHÔNG lan man, KHÔNG liệt kê khô khan. Luôn trả về đúng JSON schema.",
      frameworkGuide: [
        `Định dạng: VIDEO TIN TỨC PHÂN TÍCH INSIGHT CHUYÊN SÂU (${safeDur} giây · tối thiểu 1 phút).`,
        universalCraftRules,
        `Cấu trúc kể chuyện ĐÚNG 6 cảnh giữ chân từ giây đầu đến giây cuối (mỗi cảnh ~${minSceneWords}–${maxSceneWords} từ tiếng Việt có dấu đầy đủ, 2–3 câu sắc gọn, không lặp ý):`,
        `- Cảnh 1 (${t1}) HOOK ĐÁNH THẲNG QUYỀN LỢI: Mở ngay lập tức bằng con số gây giật mình, quy định mới có hiệu lực ngay, hoặc nghịch lý lớn nhất rút từ bài gốc khiến người xem phải dừng lại xem tiếp.`,
        `- Cảnh 2 (${t2}) SỰ THẬT & DỮ KIỆN CỐT LÕI: Tóm nhanh bối cảnh thật (Ai làm gì, mốc thời gian, con số cụ thể trong bài gốc) để người xem nắm trọn cục diện trong 10 giây mà không cần đọc bài báo dài.`,
        `- Cảnh 3 (${t3}) GIẢI MÃ NGUYÊN NHÂN THẬT: Bóc tách TẠI SAO chuyện này xảy ra — động cơ thực sự của các doanh nghiệp, ngân hàng, cơ quan quản lý hoặc cơ chế vận hành đằng sau tin tức này.`,
        `- Cảnh 4 (${t4}) GÓC KHUẤT / CHI TIẾT ÍT AI ĐỂ Ý: Chỉ ra 1 bước ngoặt, ngoại lệ, rủi ro tiềm ẩn hoặc phép so sánh đối lập nằm sâu trong bài viết gốc (điểm neo giữ chân người xem qua mốc 30 giây!).`,
        `- Cảnh 5 (${t5}) TÁC ĐỘNG THẲNG TỚI NGƯỜI XEM: Dịch tin vĩ mô thành hệ quả trực tiếp cho người nghe: ảnh hưởng gì tới ví tiền, tài khoản, giao dịch, công việc hoặc lựa chọn sắp tới của chính họ?`,
        `- Cảnh 6 (${t6}) CHỐT GÓC NHÌN & CÂU HỎI KÉO BÌNH LUẬN: Đưa 1 nhận định dứt khoát và đặt 1 câu hỏi gợi tranh luận cụ thể (buộc người xem chọn quan điểm hoặc chia sẻ tình huống của họ) — TUYỆT ĐỐI KHÔNG nhắc giỏ hàng mua sắm.`,
      ].join("\n"),
    };
  }

  if (normalized === "summary") {
    return {
      formatKey: "summary",
      systemRole:
        "Bạn là biên kịch tóm tắt kiến thức, podcast, sách và bài phân tích dài thành video 60s+ giàu insight, sắc sảo và cực kỳ dễ nhớ cho khán giả Việt Nam. Tuyệt đối tránh liệt kê giáo điều hay nói chung chung. Luôn trả về đúng JSON schema.",
      frameworkGuide: [
        `Định dạng: VIDEO CHẮT LỌC INSIGHT & TÓM TẮT SÂU (${safeDur} giây · tối thiểu 1 phút).`,
        universalCraftRules,
        `Cấu trúc kể chuyện ĐÚNG 6 cảnh giàu chiều sâu (mỗi cảnh ~${minSceneWords}–${maxSceneWords} từ tiếng Việt có dấu đầy đủ):`,
        `- Cảnh 1 (${t1}) HOOK PHÁ VỠ ĐỊNH KIẾN: Mở ngay bằng 1 sự thật ngược đời, câu hỏi gai góc hoặc con số đắt giá nhất từ nội dung gốc khiến người xem nhận ra họ sắp tiết kiệm được rất nhiều thời gian/tiền bạc.`,
        `- Cảnh 2 (${t2}) VÌ SAO ĐA SỐ LÀM SAI: Chỉ thẳng cái bẫy hoặc hiểu lầm phổ biến nhất liên quan tới chủ đề này dựa trên bối cảnh từ nguồn gốc.`,
        `- Cảnh 3 (${t3}) INSIGHT CỐT LÕI SỐ 1: Giải thích nguyên lý/phát hiện quan trọng nhất của bài viết kèm ví dụ hoặc dữ kiện cụ thể để người xem gật gù "à thì ra là vậy".`,
        `- Cảnh 4 (${t4}) CÚ BẺ LÁI & SO SÁNH THỰC TẾ: Đào sang một góc nhìn ít ai nói tới, mặt trái cần tránh hoặc phép so sánh Trước–Sau rõ ràng rút từ tài liệu gốc.`,
        `- Cảnh 5 (${t5}) ÁP DỤNG NGAY TRONG 5 PHÚT: Biến kiến thức thành 1 bước hành động hoặc nguyên tắc quyết định cụ thể mà người xem áp dụng được ngay hôm nay.`,
        `- Cảnh 6 (${t6}) CÂU CHỐT ĐÁNG LƯU & THẢO LUẬN: Đúc kết 1 câu sắc gọn đáng lưu lại và hỏi trải nghiệm thật của người xem để kích thích lưu video & bình luận (TUYỆT ĐỐI KHÔNG nhắc giỏ hàng).`,
      ].join("\n"),
    };
  }

  if (normalized === "sales") {
    return {
      formatKey: "sales",
      systemRole:
        "Bạn là chuyên gia Copywriting & Video Marketing chuyển đổi cao (PAS / AIDA thực chiến) tại Việt Nam. Viết sắc bén, chạm đúng nỗi đau thật, chứng minh bằng thông số & tình huống đời thực, không quảng cáo sáo rỗng. Luôn trả về đúng JSON schema.",
      frameworkGuide: [
        `Định dạng: VIDEO BÁN HÀNG / MARKETING CHUYỂN ĐỔI (${safeDur} giây · tối thiểu 1 phút).`,
        universalCraftRules,
        `Cấu trúc thuyết phục ĐÚNG 6 cảnh (mỗi cảnh ~${minSceneWords}–${maxSceneWords} từ tiếng Việt có dấu đầy đủ):`,
        `- Cảnh 1 (${t1}) CHẠM ĐÚNG NỖI ĐAU CỤ THỂ: Mở ngay bằng 1 tình huống bực mình quen thuộc hằng ngày khiến đúng tệp khách hàng dừng lướt ngay lập tức.`,
        `- Cảnh 2 (${t2}) CÁI GIÁ PHẢI TRẢ NẾU CHỌN SAI: Chỉ rõ vì sao cách giải quyết cũ hoặc hàng đại trà khiến người dùng vừa tốn tiền vừa mất công.`,
        `- Cảnh 3 (${t3}) CƠ CHẾ GIẢI QUYẾT KHÁC BIỆT: Giới thiệu sản phẩm/dịch vụ kèm ĐÚNG cơ chế, chất liệu hoặc tính năng cụ thể từ nguồn giải quyết tận gốc vấn đề đó.`,
        `- Cảnh 4 (${t4}) TRẢI NGHIỆM THỰC & SO SÁNH GIÁ TRỊ: Mô tả cảnh dùng thực tế khác biệt rõ rệt thế nào so với lựa chọn cùng tầm giá — dùng chi tiết cụ thể, không liệt kê khô khan.`,
        `- Cảnh 5 (${t5}) BẰNG CHỨNG & XÓA NGHI NGỜ: Trả lời thẳng nỗi băn khoăn lớn nhất của khách mua kèm số lượt bán, điểm đánh giá sao và cam kết bảo hành/đổi trả rõ ràng.`,
        `- Cảnh 6 (${t6}) CHỐT ƯU ĐÃI & HÀNH ĐỘNG NGAY: Nhấn mức giá ưu đãi thực tế hôm nay và hướng dẫn ngắn gọn cách đặt hàng/nhắn tin ngay.`,
      ].join("\n"),
    };
  }

  if (normalized === "review") {
    return {
      formatKey: "review",
      systemRole:
        "Bạn là KOC / Reviewer công tâm giàu kinh nghiệm tại Việt Nam, được khán giả tin tưởng vì review thẳng thắn, soi đúng chi tiết đắt giá, dám nói cả điểm trừ nhỏ và chỉ rõ ai nên mua / ai không nên mua. Luôn trả về đúng JSON schema.",
      frameworkGuide: [
        `Định dạng: VIDEO REVIEW & TRẢI NGHIỆM CÔNG TÂM (${safeDur} giây · tối thiểu 1 phút).`,
        universalCraftRules,
        `Cấu trúc review giữ chân ĐÚNG 6 cảnh (mỗi cảnh ~${minSceneWords}–${maxSceneWords} từ tiếng Việt có dấu đầy đủ):`,
        `- Cảnh 1 (${t1}) HOOK KIỂM CHỨNG THẬT: Mở thẳng bằng câu hỏi hoặc kết luận bất ngờ sau khi tự tay trải nghiệm ("Có thật sự đáng tiền hay chỉ là lời đồn?").`,
        `- Cảnh 2 (${t2}) SOI CẬN CẢNH THỰC TẾ: Mô tả cảm giác cầm nắm, hoàn thiện, chất liệu hoặc thông số thật sự khác biệt ngay khi mở hộp.`,
        `- Cảnh 3 (${t3}) TEST TRONG TÌNH HUỐNG ĐỜI THỰC: Đưa sản phẩm vào bài kiểm tra thực tế sát nhu cầu người xem nhất để chứng minh hiệu quả thật.`,
        `- Cảnh 4 (${t4}) ĐIỂM ĂN TIỀN SO VỚI TẦM GIÁ: Phân tích 1–2 chi tiết khiến món này vượt trội hơn đối thủ cùng phân khúc (dẫn chứng cụ thể từ mô tả gốc).`,
        `- Cảnh 5 (${t5}) ĐIỂM TRỪ NHỎ & AI NÊN MUA: Nêu 1 lưu ý chân thật (ai hợp, ai KHÔNG nên mua) — chính sự thẳng thắn này giúp tăng niềm tin và kéo bình luận cực mạnh.`,
        `- Cảnh 6 (${t6}) CHẤM ĐIỂM & GỢI Ý CHỐT: Chấm điểm công tâm, nhắc lại mức giá/đánh giá thực tế và đặt câu hỏi để người xem bình luận trải nghiệm hoặc bấm xem chi tiết.`,
      ].join("\n"),
    };
  }

  return {
    formatKey: "affiliate",
    systemRole:
      "Bạn là nhà sáng tạo nội dung TikTok Shop & Shopee Video Affiliate triệu view tại Việt Nam. Phong cách nói chuyện tự nhiên như bạn bè mách thật, bám sát chi tiết sản phẩm, tạo tò mò cao và chốt đơn mượt mà, KHÔNG tâng bốc sáo rỗng. Luôn trả về đúng JSON schema.",
    frameworkGuide: [
      `Định dạng: VIDEO AFFILIATE GẮN GIỎ HÀNG CHUYỂN ĐỔI CAO (${safeDur} giây · tối thiểu 1 phút).`,
      universalCraftRules,
      `Cấu trúc giữ chân & chốt đơn ĐÚNG 6 cảnh (mỗi cảnh ~${minSceneWords}–${maxSceneWords} từ tiếng Việt có dấu đầy đủ):`,
      `- Cảnh 1 (${t1}) HOOK DỪNG LƯỚT 3 GIÂY: Mở bằng câu mách nước, nghịch lý giá trị hoặc cảnh báo hữu ích ("Đừng mua vội trước khi xem kỹ chi tiết này...") chạm đúng tâm lý người đang tìm mua.`,
      `- Cảnh 2 (${t2}) ĐỒNG CẢM NỖI SỢ MUA HỐ: Nói đúng nỗi lo hàng trên mạng khác ảnh thật, chất liệu kém nên mình đặt về kiểm tra kỹ trước khi giới thiệu.`,
      `- Cảnh 3 (${t3}) CHI TIẾT GÂY BẤT NGỜ NHẤT: Tập trung sâu vào 1 ưu điểm đắt giá nhất khi cầm và dùng thực tế (mô tả cụ thể, trực quan, không nói chung chung).`,
      `- Cảnh 4 (${t4}) DÙNG THỰC TẾ MỖI NGÀY: Nối tiếp tự nhiên sang trải nghiệm bền bỉ, tiện lợi trong tình huống cụ thể (đi làm, ở nhà, mang đi xa...) cùng điểm khác biệt rõ ràng.`,
      `- Cảnh 5 (${t5}) CHỨNG THỰC & LƯU Ý CHỌN ĐÚNG: Kết hợp khéo số lượt bán, điểm sao uy tín kèm mẹo chọn phiên bản/size/cách dùng phù hợp để người xem tin tuyệt đối.`,
      `- Cảnh 6 (${t6}) CHỐT DEAL GIỎ HÀNG VÀNG: Nhắc mức giá ưu đãi thực tế đang có và kêu gọi tự nhiên bấm giỏ hàng màu vàng góc trái trước khi hết mã giảm giá.`,
    ].join("\n"),
  };
}

function decodeProductNameFromUrl(rawUrl: string): string | null {
  try {
    const normalized = /^https?:\/\//i.test(rawUrl) ? rawUrl : `https://${rawUrl}`;
    const parsed = new URL(normalized);
    const decodedPath = decodeURIComponent(parsed.pathname);
    // Shopee classic pattern: /Product-Name-Here-i.12345.67890
    const shopeeMatch = decodedPath.match(/^\/(.+?)-i\.\d+\.\d+\/?$/i);
    if (shopeeMatch && shopeeMatch[1]) {
      return shopeeMatch[1].replace(/[-_]+/g, " ").replace(/\s+/g, " ").trim();
    }
    const ignored = new Set([
      "product",
      "products",
      "view",
      "item",
      "shop",
      "watch",
      "shorts",
      "video",
      "videos",
      "reel",
      "reels",
      "posts",
    ]);
    const segments = decodedPath
      .split("/")
      .filter((seg) => seg.length > 6 && !/^\d+$/.test(seg) && !ignored.has(seg.toLowerCase()) && !seg.startsWith("@"))
      .sort((a, b) => b.length - a.length);
    if (segments[0]) {
      return segments[0]
        .replace(/\.(html?|php|aspx?|chn|ldo|vnn|tpo|gpo)$/i, "")
        .replace(/-i\.\d+\.\d+$/i, "")
        .replace(/-\d{5,}$/i, "")
        .replace(/[-_]+/g, " ")
        .replace(/\s+/g, " ")
        .trim();
    }
    return null;
  } catch {
    const trimmed = rawUrl.trim();
    return trimmed.length >= 4 && !trimmed.includes("://") ? trimmed : null;
  }
}

async function resolveShortUrl(rawUrl: string): Promise<string> {
  try {
    const parsed = new URL(rawUrl);
    const host = parsed.hostname.toLowerCase();
    const isShortener =
      host.includes("shp.ee") ||
      host.includes("s.shopee") ||
      host.includes("vt.tiktok") ||
      host.includes("vm.tiktok");
    if (!isShortener) return rawUrl;

    const controller = new AbortController();
    const timeout = setTimeout(() => controller.abort(), 3000);
    try {
      const resp = await fetch(rawUrl, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: {
          "User-Agent": "Mozilla/5.0 (compatible; VidSaleBot/1.0)",
        },
      });
      return resp.url || rawUrl;
    } finally {
      clearTimeout(timeout);
    }
  } catch {
    return rawUrl;
  }
}

function extractJsonObject(rawText: string): string {
  const fenced = rawText.match(/```(?:json)?\s*([\s\S]*?)```/i);
  if (fenced && fenced[1]) return fenced[1].trim();
  const firstBrace = rawText.indexOf("{");
  const lastBrace = rawText.lastIndexOf("}");
  if (firstBrace !== -1 && lastBrace > firstBrace) {
    return rawText.slice(firstBrace, lastBrace + 1);
  }
  return rawText.trim();
}

function isSafeExternalHttpsUrl(rawUrl: string): boolean {
  try {
    const parsed = new URL(rawUrl);
    if (parsed.protocol !== "https:") return false;
    const host = parsed.hostname.toLowerCase();
    // Block localhost, loopback, link-local, and private RFC1918 IP ranges (SSRF guard)
    if (
      host === "localhost" ||
      host.endsWith(".local") ||
      host.endsWith(".internal") ||
      host === "::1" ||
      host.startsWith("[") ||
      /^127\./.test(host) ||
      /^10\./.test(host) ||
      /^0\./.test(host) ||
      /^169\.254\./.test(host) ||
      /^192\.168\./.test(host) ||
      /^172\.(1[6-9]|2\d|3[0-1])\./.test(host)
    ) {
      return false;
    }
    return true;
  } catch {
    return false;
  }
}

async function verifyCrispImageUrl(url: string): Promise<boolean> {
  if (!isSafeExternalHttpsUrl(url)) return false;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  const headers = {
    "User-Agent":
      "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    Accept: "image/avif,image/webp,image/apng,image/jpeg,image/png,*/*;q=0.8",
  };
  const isValidImageResponse = (resp: globalThis.Response): boolean => {
    if (!resp.ok && resp.status !== 206) return false;
    const ct = (resp.headers.get("content-type") || "").toLowerCase();
    if (!ct.startsWith("image/") || ct.includes("svg") || ct.includes("gif") || ct.includes("x-icon")) {
      return false;
    }
    // Check total byte size from Content-Range (for 206) or Content-Length
    const contentRange = resp.headers.get("content-range") || "";
    const rangeTotalMatch = contentRange.match(/\/(\d+)$/);
    const totalBytes = rangeTotalMatch
      ? Number(rangeTotalMatch[1])
      : Number(resp.headers.get("content-length") || "0");
    // Filter out tiny blurry thumbnails/icons when total size is known
    if (totalBytes > 0 && totalBytes < 12000) return false;
    return true;
  };

  try {
    const headResp = await fetch(url, {
      method: "HEAD",
      redirect: "follow",
      signal: controller.signal,
      headers,
    });
    if (isValidImageResponse(headResp)) return true;

    // Some e-commerce CDNs disallow HEAD (405/403); fallback to lightweight 1KB Range GET
    if (headResp.status === 405 || headResp.status === 403 || headResp.status === 400) {
      const getResp = await fetch(url, {
        method: "GET",
        redirect: "follow",
        signal: controller.signal,
        headers: { ...headers, Range: "bytes=0-1023" },
      });
      const ok = isValidImageResponse(getResp);
      await getResp.body?.cancel().catch(() => {});
      return ok;
    }
    return false;
  } catch {
    return false;
  } finally {
    clearTimeout(timer);
  }
}

interface ExtractedPageMeta {
  title?: string;
  description?: string;
  author?: string;
  excerpt?: string;
  keyFacts?: string[];
  priceHint?: string;
  images: string[];
}

function decodeHtmlEntities(str: string): string {
  return str
    .replace(/&amp;/g, "&")
    .replace(/&quot;/g, '"')
    .replace(/&#39;|&apos;/g, "'")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&nbsp;/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

async function extractOEmbedMeta(
  platform: ServerSourcePlatform,
  rawUrl: string
): Promise<ExtractedPageMeta> {
  if (platform === "youtube") {
    const videoId = extractYouTubeVideoIdServer(rawUrl);
    const ytFrames = videoId
      ? [
          `https://i.ytimg.com/vi/${videoId}/hqdefault.jpg`,
          `https://i.ytimg.com/vi/${videoId}/sddefault.jpg`,
          `https://i.ytimg.com/vi/${videoId}/1.jpg`,
          `https://i.ytimg.com/vi/${videoId}/2.jpg`,
          `https://i.ytimg.com/vi/${videoId}/3.jpg`,
        ]
      : [];
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const resp = await fetch(
        `https://www.youtube.com/oembed?url=${encodeURIComponent(rawUrl)}&format=json`,
        { signal: controller.signal }
      );
      if (resp.ok) {
        const data = (await resp.json()) as {
          title?: string;
          author_name?: string;
          thumbnail_url?: string;
        };
        const images = Array.from(
          new Set([...(data.thumbnail_url ? [data.thumbnail_url] : []), ...ytFrames])
        );
        return {
          title: data.title?.trim(),
          author: data.author_name?.trim(),
          images,
        };
      }
    } catch {
      // keep direct ytimg frames
    } finally {
      clearTimeout(timer);
    }
    return { images: ytFrames };
  }

  if (platform === "tiktok") {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 3500);
    try {
      const resp = await fetch(
        `https://www.tiktok.com/oembed?url=${encodeURIComponent(rawUrl)}`,
        { signal: controller.signal }
      );
      if (resp.ok) {
        const data = (await resp.json()) as {
          title?: string;
          author_name?: string;
          thumbnail_url?: string;
        };
        return {
          title: data.title?.trim(),
          author: data.author_name?.trim(),
          images:
            data.thumbnail_url && isSafeExternalHttpsUrl(data.thumbnail_url)
              ? [data.thumbnail_url]
              : [],
        };
      }
    } catch {
      // fall through
    } finally {
      clearTimeout(timer);
    }
  }

  return { images: [] };
}

async function extractPageContentAndImages(
  rawUrl: string,
  limit = 6
): Promise<ExtractedPageMeta> {
  if (!isSafeExternalHttpsUrl(rawUrl)) return { images: [] };
  if (/\.(jpe?g|png|webp|avif)(\?.*)?$/i.test(rawUrl)) {
    const ok = await verifyCrispImageUrl(rawUrl);
    return { images: ok ? [rawUrl] : [] };
  }

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 6000);
  try {
    const resp = await fetch(rawUrl, {
      redirect: "follow",
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        Accept: "text/html,application/xhtml+xml,application/xml;q=0.9,*/*;q=0.8",
        "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
      },
    });
    if (!resp.ok) return { images: [] };
    const ct = (resp.headers.get("content-type") || "").toLowerCase();
    if (ct.startsWith("image/") && !ct.includes("svg")) {
      return { images: [rawUrl] };
    }
    if (!ct.includes("text/html")) return { images: [] };

    const html = (await resp.text()).slice(0, 500_000);
    const baseUrl = resp.url || rawUrl;
    const candidates: string[] = [];
    const seenUrls = new Set<string>();
    const seenBaseNames = new Set<string>();

    const getMetaContent = (pattern: RegExp): string | undefined => {
      const m = html.match(pattern);
      return m && m[1] ? decodeHtmlEntities(m[1]) : undefined;
    };

    const ogTitle =
      getMetaContent(/<meta[^>]+(?:property|name)=["']og:title["'][^>]+content=["']([^"']+)["']/i) ||
      getMetaContent(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:title["']/i) ||
      getMetaContent(/<title[^>]*>([^<]+)<\/title>/i);

    const ogDesc =
      getMetaContent(
        /<meta[^>]+(?:property|name)=["'](?:og:description|description)["'][^>]+content=["']([^"']+)["']/i
      ) ||
      getMetaContent(
        /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:description|description)["']/i
      );

    const siteName =
      getMetaContent(/<meta[^>]+(?:property|name)=["']og:site_name["'][^>]+content=["']([^"']+)["']/i) ||
      getMetaContent(/<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["']og:site_name["']/i);

    // Helper to extract rich, clean article/product text in reading order (subheadings + paragraphs + bullets)
    const boilerplatePattern =
      /cookie|đăng nhập|đăng ký nhận tin|copyright|bản quyền|tòa soạn|hotline|liên hệ quảng cáo|xem thêm:|tin liên quan|đọc thêm:|theo dõi chúng tôi|chia sẻ bài viết|bình luận của bạn|từ khóa:/i;

    const extractStructuredReadableText = (sourceHtml: string): string => {
      const stripped = sourceHtml
        .replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi, " ")
        .replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi, " ")
        .replace(/<noscript\b[^>]*>[\s\S]*?<\/noscript>/gi, " ")
        .replace(/<(?:nav|header|footer|aside|form|iframe)\b[^>]*>[\s\S]*?<\/(?:nav|header|footer|aside|form|iframe)>/gi, " ");

      const blocks: string[] = [];
      const seenBlocks = new Set<string>();
      const tagRegex = /<(h2|h3|p|li|blockquote)\b[^>]*>([\s\S]*?)<\/\1>/gi;
      let match: RegExpExecArray | null;
      while ((match = tagRegex.exec(stripped)) !== null) {
        const tag = match[1].toLowerCase();
        const cleaned = decodeHtmlEntities(match[2].replace(/<[^>]+>/g, " "));
        const minLen = tag === "h2" || tag === "h3" ? 14 : tag === "li" ? 24 : 32;
        if (cleaned.length < minLen || cleaned.length > 900) continue;
        if (boilerplatePattern.test(cleaned)) continue;
        const normKey = cleaned.toLowerCase().slice(0, 72);
        if (seenBlocks.has(normKey)) continue;
        seenBlocks.add(normKey);
        if (tag === "h2" || tag === "h3") {
          blocks.push(`[Mục] ${cleaned}`);
        } else if (tag === "li") {
          blocks.push(`• ${cleaned}`);
        } else {
          blocks.push(cleaned);
        }
        if (blocks.length >= 34) break;
      }
      return blocks.join("\n").slice(0, 4800).trim();
    };

    const articleContainerMatch =
      html.match(
        /<(?:div|article|section)[^>]+(?:class|id)=["'][^"']*(?:detail-content|contentdetail|fck_detail|singular-content|article-body|maincontent|entry-content|post-content|article-content|news-content)[^"']*["'][^>]*>([\s\S]{300,180000})/i
      ) || html.match(/<article\b[^>]*>([\s\S]{300,180000})<\/article>/i);

    const containerExcerpt = articleContainerMatch?.[1]
      ? extractStructuredReadableText(articleContainerMatch[1])
      : "";
    const fullPageExcerpt =
      containerExcerpt.length >= 450 ? containerExcerpt : extractStructuredReadableText(html);

    const getImageDedupKey = (urlStr: string): string => {
      try {
        const u = new URL(urlStr);
        // Deduplicate CafeF/VCCorp resized variants (e.g. /thumb_w/640/.../image10-xxx.png vs /.../image10-xxx.png)
        const fileName = u.pathname.split("/").pop()?.toLowerCase() || "";
        return fileName.length >= 10 ? `${u.hostname.toLowerCase()}/${fileName}` : urlStr;
      } catch {
        return urlStr;
      }
    };

    const pushCandidate = (maybeUrl?: string | null, isPrimaryMeta = false) => {
      if (!maybeUrl) return;
      const cleaned = maybeUrl.trim().replace(/&amp;/g, "&");
      if (!cleaned || cleaned.startsWith("data:")) return;
      try {
        const abs = new URL(cleaned, baseUrl).href;
        const lower = abs.toLowerCase();
        const dedupKey = getImageDedupKey(abs);
        if (
          !isSafeExternalHttpsUrl(abs) ||
          seenUrls.has(abs) ||
          seenBaseNames.has(dedupKey) ||
          lower.endsWith(".svg") ||
          lower.endsWith(".gif") ||
          lower.includes("favicon") ||
          lower.includes("sprite") ||
          lower.includes("placeholder") ||
          lower.includes("digicert") ||
          lower.includes("web_images/") ||
          lower.includes("logo.") ||
          lower.includes("-logo") ||
          lower.includes("_logo") ||
          lower.includes("/logo/") ||
          lower.includes("gravatar") ||
          lower.includes("/user-avatar") ||
          lower.includes("/avatars/")
        ) {
          return;
        }
        // Reject tiny sidebar/related-post thumbnails (keep hero og:image and full-size article photos)
        if (
          !isPrimaryMeta &&
          (/\/zoom\/[12]\d\d_/i.test(lower) ||
            /\/thumb_w\/[123]\d\d\//i.test(lower) ||
            lower.includes("thumb-noi-dau") ||
            lower.includes("icon-") ||
            lower.includes("/icons/"))
        ) {
          return;
        }
        seenUrls.add(abs);
        seenBaseNames.add(dedupKey);
        candidates.push(abs);
      } catch {
        // ignore invalid relative URL
      }
    };

    // 1. Primary Hero Images (og:image / twitter:image — Vietnamese news sites like CafeF often name these avatar179864...jpg!)
    const metaMatches = [
      ...html.matchAll(
        /<meta[^>]+(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image)["'][^>]+content=["']([^"']+)["']/gi
      ),
      ...html.matchAll(
        /<meta[^>]+content=["']([^"']+)["'][^>]+(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image)["']/gi
      ),
    ];
    for (const m of metaMatches) pushCandidate(m[1], true);

    // 2. JSON-LD article body, product price/offer metadata & structured images
    const ldBlocks = [
      ...html.matchAll(/<script[^>]+type=["']application\/ld\+json["'][^>]*>([\s\S]*?)<\/script>/gi),
    ];
    let ldArticleText = "";
    let priceHint: string | undefined;
    for (const block of ldBlocks) {
      try {
        const parsed = JSON.parse(block[1].trim());
        const nodes = Array.isArray(parsed)
          ? parsed
          : Array.isArray(parsed?.["@graph"])
            ? parsed["@graph"]
            : [parsed];
        for (const node of nodes) {
          if (typeof node?.articleBody === "string" && node.articleBody.length > ldArticleText.length) {
            ldArticleText = decodeHtmlEntities(node.articleBody).slice(0, 4800);
          }
          const offers = Array.isArray(node?.offers) ? node.offers[0] : node?.offers;
          if (!priceHint && offers && (offers.price || offers.lowPrice)) {
            const rawPrice = String(offers.price || offers.lowPrice).trim();
            const currency = String(offers.priceCurrency || "").trim();
            if (rawPrice) priceHint = currency ? `${rawPrice} ${currency}` : rawPrice;
          }
          const imgField = node?.image || node?.images;
          if (typeof imgField === "string") pushCandidate(imgField, true);
          else if (Array.isArray(imgField)) {
            for (const entry of imgField) {
              if (typeof entry === "string") pushCandidate(entry, true);
              else if (entry && typeof entry.url === "string") pushCandidate(entry.url, true);
            }
          } else if (imgField && typeof imgField.url === "string") {
            pushCandidate(imgField.url, true);
          }
        }
      } catch {
        // ignore malformed JSON-LD
      }
    }

    // Prefer whichever extracted body is richer (structured HTML article body vs JSON-LD articleBody)
    const combinedExcerpt =
      fullPageExcerpt.length >= ldArticleText.length
        ? fullPageExcerpt
        : ldArticleText || fullPageExcerpt || undefined;

    // Extract high-signal sentences containing concrete numbers, percentages, currencies, dates, or quotes
    const keyFacts: string[] = [];
    if (combinedExcerpt) {
      const candidateSentences = combinedExcerpt
        .split(/(?<=[.!?])\s+|\n+/)
        .map((s) => s.replace(/^\[Mục\]\s*|^•\s*/, "").trim())
        .filter((s) => s.length >= 35 && s.length <= 280);
      const seenFacts = new Set<string>();
      for (const s of candidateSentences) {
        const hasSignal =
          /\d+(?:[.,]\d+)?\s*(?:%|tỷ|triệu|nghìn|tỉ|đồng|vnđ|usd|năm|tháng|ngày|giờ|lần|điểm|ngân hàng|nhà đầu tư|tài khoản)/i.test(
            s
          ) ||
          /[“"][^“"]{15,}[”"]/.test(s) ||
          /(?:từ ngày|có hiệu lực|quy định mới|bắt buộc|chính thức|đạt mốc|tăng|giảm|so với)/i.test(s);
        if (!hasSignal) continue;
        const k = s.toLowerCase().slice(0, 60);
        if (seenFacts.has(k)) continue;
        seenFacts.add(k);
        keyFacts.push(s);
        if (keyFacts.length >= 8) break;
      }
    }

    // 3. Prioritize full-res editorial images (data-original / data-src / src) from main article container first
    const extractImgsFromHtmlChunk = (chunk: string) => {
      const tagMatches = [...chunk.matchAll(/<img\b[^>]*>/gi)];
      for (const m of tagMatches) {
        const tag = m[0];
        const origMatch = tag.match(/\bdata-original=["'](https?:\/\/[^"']+)["']/i);
        const lazyMatch = tag.match(/\b(?:data-src|data-lazy-src)=["'](https?:\/\/[^"']+)["']/i);
        const srcMatch = tag.match(/\bsrc=["'](https?:\/\/[^"']+)["']/i);
        const bestUrl = origMatch?.[1] || lazyMatch?.[1] || srcMatch?.[1];
        if (bestUrl) {
          pushCandidate(bestUrl, false);
          if (candidates.length >= 14) break;
        }
      }
    };

    if (articleContainerMatch?.[1]) {
      extractImgsFromHtmlChunk(articleContainerMatch[1]);
    }
    if (candidates.length < 8) {
      extractImgsFromHtmlChunk(html);
    }

    const checks = await Promise.all(
      candidates.slice(0, 12).map(async (url) => ({
        url,
        ok: await verifyCrispImageUrl(url),
      }))
    );

    return {
      title: ogTitle,
      description: ogDesc,
      author: siteName,
      excerpt: combinedExcerpt,
      keyFacts: keyFacts.length > 0 ? keyFacts : undefined,
      priceHint,
      images: checks
        .filter((c) => c.ok)
        .map((c) => c.url)
        .slice(0, limit),
    };
  } catch {
    return { images: [] };
  } finally {
    clearTimeout(timer);
  }
}

function buildSmartVisualQueries(
  rawQuery: string,
  isEditorial: boolean,
  extraLabels: string[] = []
): string[] {
  const queries: string[] = [];
  const seen = new Set<string>();
  const pushQuery = (q: string) => {
    const cleaned = q.replace(/[?!.,;:()[\]"]+/g, " ").replace(/\s+/g, " ").trim();
    if (!cleaned || cleaned.length < 3) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    queries.push(cleaned);
  };

  const lowerRaw = rawQuery.toLowerCase();
  const isBankTopic =
    /(ngân hàng|bank|vietcombank|techcombank|hdbank|vpbank|vietinbank|bidv|agribank|sacombank|acb|tpbank|shb|vib|ocb|msb|\bmb\b)/i.test(
      rawQuery
    );

  // 1. Named brands / banks / proper entities directly in the headline (gives spot-on editorial photos!)
  const knownEntities = rawQuery.match(
    /\b(?:Techcombank|Vietcombank|VietinBank|HDBank|VPBank|MBBank|MB\s*Bank|MB|Agribank|Sacombank|BIDV|ACB|TPBank|LPBank|SHB|VIB|OCB|MSB|SeABank|Eximbank|Petrovietnam|Vingroup|VinFast|Viettel|FPT|VNPT|Shopee|TikTok|YouTube|Samsung|Apple|iPhone|Tesla|OpenAI|Nvidia|Google)\b/gi
  );
  if (knownEntities) {
    for (const rawEnt of knownEntities) {
      const ent = rawEnt.trim();
      if (/^mb$/i.test(ent) && isBankTopic) {
        pushQuery("MB Bank ngân hàng trụ sở");
      } else if (isBankTopic) {
        pushQuery(`${ent} ngân hàng trụ sở`);
      } else {
        pushQuery(`${ent} Việt Nam`);
      }
    }
  }

  // 2. Concise Gemini scene labels if provided (filtered away from generic labels)
  for (const label of extraLabels) {
    const trimmed = label.trim();
    if (
      trimmed.length >= 4 &&
      trimmed.length <= 55 &&
      !/^(ảnh tiêu điểm|bối cảnh|điểm nhấn|góc nhìn|ảnh minh họa|khung hình|bình luận)/i.test(trimmed)
    ) {
      pushQuery(trimmed);
    }
  }

  // 3. Concise core phrase (never send a 100-char sentence to Bing image search!)
  const stripped = rawQuery
    .replace(/^(vì sao|tại sao|lần đầu tiên|bất ngờ|chấn động|nóng|tin nhanh|điểm tin)\s+/i, "")
    .replace(/[?!.,;:()[\]"]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
  const shortCore = stripped.split(" ").slice(0, 6).join(" ");

  if (isBankTopic) {
    pushQuery("ngân hàng Việt Nam trụ sở tài chính");
    pushQuery("giao dịch ngân hàng số Việt Nam");
  }

  if (shortCore) {
    pushQuery(shortCore);
    const suffixes = isEditorial
      ? ["Việt Nam", "kinh tế tài chính", "tin tức"]
      : ["ảnh thật", "chính hãng", "review", "cận cảnh", "thực tế"];
    for (const s of suffixes) {
      pushQuery(`${shortCore} ${s}`);
    }
  }

  return queries.slice(0, 12);
}

async function fetchBingCdnVisualsFast(
  queries: string[],
  limit: number,
  isEditorial: boolean,
  productHint: string
): Promise<string[]> {
  if (queries.length === 0 || limit <= 0) return [];

  const verified = await Promise.all(
    queries.slice(0, 10).map(async (q, idx) => {
      const dims = isEditorial ? "w=960&h=720" : "w=800&h=800";
      const url = `https://tse${(idx % 4) + 1}.mm.bing.net/th?q=${encodeURIComponent(
        q
      )}&${dims}&c=7&rs=1&p=0`;
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 3200);
      try {
        const resp = await fetch(url, {
          signal: controller.signal,
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
          },
        });
        if (!resp.ok) return null;
        const ct = (resp.headers.get("content-type") || "").toLowerCase();
        if (!ct.startsWith("image/") || ct.includes("svg")) return null;
        const buf = await resp.arrayBuffer();
        if (buf.byteLength < 6000) return null;
        const bytes = new Uint8Array(buf);
        const fingerprint = `${bytes.length}-${bytes[120] || 0}-${bytes[512] || 0}-${
          bytes[Math.min(bytes.length - 1, 1400)] || 0
        }`;
        return { url, fingerprint };
      } catch {
        return null;
      } finally {
        clearTimeout(timer);
      }
    })
  );

  const cleanFlag = isEditorial ? "0" : "1";
  const out: string[] = [];
  const seenFp = new Set<string>();
  const seenUrl = new Set<string>();
  for (const item of verified) {
    if (!item || seenFp.has(item.fingerprint) || seenUrl.has(item.url)) continue;
    seenFp.add(item.fingerprint);
    seenUrl.add(item.url);
    out.push(
      `/api/image-proxy?url=${encodeURIComponent(item.url)}&clean=${cleanFlag}&product=${encodeURIComponent(
        productHint
      )}`
    );
    if (out.length >= limit) break;
  }
  return out;
}

async function searchProductImagesOnWeb(
  productQuery: string,
  limit = 6,
  isEditorial = false,
  extraLabels: string[] = []
): Promise<string[]> {
  const cleanQuery = productQuery.trim();
  if (!cleanQuery) return [];

  const smartQueries = buildSmartVisualQueries(cleanQuery, isEditorial, extraLabels);

  // For editorial/news articles, fast parallel entity-driven Bing CDN search is both 5x faster
  // and vastly more accurate than scraping Bing HTML with a 90-character headline!
  if (isEditorial) {
    return await fetchBingCdnVisualsFast(smartQueries, limit, true, cleanQuery);
  }

  const verifiedRaw: string[] = [];
  const seenRaw = new Set<string>();
  const primarySearchTerm = smartQueries[0] || cleanQuery;

  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);
  try {
    const searchUrl = `https://www.bing.com/images/search?q=${encodeURIComponent(
      primarySearchTerm
    )}&form=HDRSC2&first=1`;

    const resp = await fetch(searchUrl, {
      signal: controller.signal,
      headers: {
        "User-Agent":
          "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        "Accept-Language": "vi-VN,vi;q=0.9,en;q=0.8",
      },
    });
    if (resp.ok) {
      const html = await resp.text();
      const rawMatches = [...html.matchAll(/murl&quot;:&quot;(https:\/\/[^&]+?)&quot;/g)].map(
        (m) => m[1].replace(/&amp;/g, "&")
      );

      const uniqueCandidates: string[] = [];
      const seen = new Set<string>();
      for (const candidate of rawMatches) {
        if (seen.has(candidate)) continue;
        if (!isSafeExternalHttpsUrl(candidate)) continue;
        const lower = candidate.toLowerCase();
        if (
          lower.endsWith(".gif") ||
          lower.includes(".gif?") ||
          lower.includes("shutterstock") ||
          lower.includes("gettyimages") ||
          lower.includes("istockphoto") ||
          lower.includes("alamy") ||
          lower.includes("logo") ||
          lower.includes("favicon")
        ) {
          continue;
        }
        seen.add(candidate);
        uniqueCandidates.push(candidate);
        if (uniqueCandidates.length >= 12) break;
      }

      const checks = await Promise.all(
        uniqueCandidates.map(async (url) => ({
          url,
          ok: await verifyCrispImageUrl(url),
        }))
      );
      for (const c of checks) {
        if (c.ok && !seenRaw.has(c.url)) {
          seenRaw.add(c.url);
          verifiedRaw.push(c.url);
        }
      }
    }
  } catch {
    // Fall through to Bing CDN top-up below
  } finally {
    clearTimeout(timer);
  }

  const proxiedHtml = verifiedRaw
    .slice(0, limit)
    .map(
      (u) =>
        `/api/image-proxy?url=${encodeURIComponent(u)}&clean=1&product=${encodeURIComponent(
          cleanQuery
        )}`
    );

  if (proxiedHtml.length < limit) {
    const topUp = await fetchBingCdnVisualsFast(
      smartQueries,
      limit - proxiedHtml.length,
      false,
      cleanQuery
    );
    return Array.from(new Set([...proxiedHtml, ...topUp])).slice(0, limit);
  }

  return proxiedHtml;
}

async function createServer() {
  const app = express();
  app.use(express.json({ limit: "2mb" }));

  // Allow cross-origin calls from GitHub Pages or custom frontends when VITE_API_BASE_URL is configured
  app.use("/api", (req: Request, res: Response, next) => {
    res.setHeader("Access-Control-Allow-Origin", "*");
    res.setHeader("Access-Control-Allow-Methods", "GET,POST,OPTIONS");
    res.setHeader("Access-Control-Allow-Headers", "Content-Type, Authorization");
    if (req.method === "OPTIONS") {
      res.status(204).end();
      return;
    }
    next();
  });

  // Health check
  app.get("/api/health", (_req: Request, res: Response) => {
    res.json({ status: "ok" });
  });

  // Safe image proxy with automatic AI seller/source-logo removal (strictly preserves product brand logo)
  app.get("/api/image-proxy", async (req: Request, res: Response) => {
    try {
      const target = typeof req.query.url === "string" ? req.query.url : "";
      if (!target || !isSafeExternalHttpsUrl(target)) {
        res.status(400).send("Invalid image URL");
        return;
      }

      const shouldClean = req.query.clean !== "0";
      const productHint = typeof req.query.product === "string" ? req.query.product.slice(0, 140) : "";

      // Instant RAM cache hit (<2ms, zero upstream fetch!)
      if (shouldClean) {
        const cachedClean = getCachedCleanedImage(target, productHint);
        if (cachedClean) {
          res.setHeader("Content-Type", cachedClean.contentType);
          res.setHeader("Cache-Control", "public, max-age=86400");
          res.setHeader("X-VidSale-Logo-Cleaned", cachedClean.wasCleaned ? "1" : "0");
          res.setHeader("X-VidSale-Removed-Count", String(cachedClean.removedCount));
          if (cachedClean.preservedBrand) {
            res.setHeader(
              "X-VidSale-Preserved-Brand",
              encodeURIComponent(cachedClean.preservedBrand)
            );
          }
          res.send(cachedClean.buffer);
          return;
        }
      }

      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 7000);
      try {
        const upstream = await fetch(target, {
          redirect: "follow",
          signal: controller.signal,
          headers: {
            "User-Agent":
              "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            Accept: "image/avif,image/webp,image/apng,image/*,*/*;q=0.8",
          },
        });

        if (!upstream.ok) {
          res.status(502).send("Upstream image unavailable");
          return;
        }

        const contentType = (upstream.headers.get("content-type") || "").toLowerCase();
        if (!contentType.startsWith("image/") || contentType.includes("svg")) {
          res.status(415).send("Not a raster image");
          return;
        }

        const arrayBuf = await upstream.arrayBuffer();
        if (arrayBuf.byteLength > 8 * 1024 * 1024) {
          res.status(413).send("Image too large");
          return;
        }

        const rawBuffer = Buffer.from(arrayBuf);

        if (shouldClean) {
          const cleaned = await cleanInternetProductImage({
            ai,
            sourceUrl: target,
            rawBuffer,
            originalContentType: contentType,
            productName: productHint,
          });
          res.setHeader("Content-Type", cleaned.contentType);
          res.setHeader("Cache-Control", "public, max-age=86400");
          res.setHeader("X-VidSale-Logo-Cleaned", cleaned.wasCleaned ? "1" : "0");
          res.setHeader("X-VidSale-Removed-Count", String(cleaned.removedCount));
          if (cleaned.preservedBrand) {
            res.setHeader(
              "X-VidSale-Preserved-Brand",
              encodeURIComponent(cleaned.preservedBrand)
            );
          }
          res.send(cleaned.buffer);
          return;
        }

        res.setHeader("Content-Type", contentType);
        res.setHeader("Cache-Control", "public, max-age=86400");
        res.send(rawBuffer);
      } finally {
        clearTimeout(timer);
      }
    } catch {
      res.status(502).send("Image proxy error");
    }
  });

  // On-demand internet image search when user updates title/topic
  app.post("/api/search-images", async (req: Request, res: Response) => {
    try {
      const { query, isEditorial } = req.body as { query?: string; isEditorial?: boolean };
      if (!query?.trim()) {
        res.status(400).json({ error: "Vui lòng nhập tên sản phẩm hoặc chủ đề để tìm ảnh." });
        return;
      }
      const images = await searchProductImagesOnWeb(query.trim(), 6, Boolean(isEditorial));
      res.json({ images });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Lỗi tìm ảnh từ Internet.";
      res.status(500).json({ error: message });
    }
  });

  // Smart All-in-One Multi-Source AI Scanner:
  // Supports Shopee, TikTok, YouTube, Facebook, Web/News articles, and direct topic/text input
  // Supports 5 video formats: affiliate, review, sales, news, summary
  app.post("/api/scan-product", async (req: Request, res: Response) => {
    try {
      const { url, preferredFormat } = req.body as {
        url?: string;
        preferredFormat?: "auto" | ServerVideoStyle;
      };
      const trimmedInput = url?.trim() || "";
      if (!trimmedInput) {
        res.status(400).json({
          error: "Vui lòng dán link Shopee, TikTok, YouTube, Facebook, trang web hoặc nhập chủ đề.",
        });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: "Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.",
        });
        return;
      }

      const initialPlatform = detectServerSourcePlatform(trimmedInput);
      const isHttpUrl = initialPlatform !== "manual";
      const normalizedUrl = isHttpUrl
        ? /^https?:\/\//i.test(trimmedInput)
          ? trimmedInput
          : `https://${trimmedInput}`
        : trimmedInput;

      const resolvedUrl = isHttpUrl ? await resolveShortUrl(normalizedUrl) : trimmedInput;
      const sourcePlatform = detectServerSourcePlatform(resolvedUrl);
      const decodedTitle =
        decodeProductNameFromUrl(resolvedUrl) || decodeProductNameFromUrl(trimmedInput);

      // Extract real metadata + images from oEmbed (YouTube/TikTok) and HTML (Web/Facebook/Shopee) in parallel
      const desktopFallbackUrl = resolvedUrl.replace(/^(https?:\/\/)m\./i, "$1");
      const [oembedMeta, rawPageMeta] = isHttpUrl
        ? await Promise.all([
            extractOEmbedMeta(sourcePlatform, resolvedUrl),
            extractPageContentAndImages(resolvedUrl, 6),
          ])
        : [{ images: [] }, { images: [] }];

      const pageMeta =
        !rawPageMeta.title && desktopFallbackUrl !== resolvedUrl
          ? await extractPageContentAndImages(desktopFallbackUrl, 6)
          : rawPageMeta;

      const rawBestTitle = (
        oembedMeta.title ||
        pageMeta.title ||
        (decodedTitle ? restoreVietnameseDiacritics(decodedTitle) : "") ||
        trimmedInput
      )
        .replace(
          /\s*[|\-–]\s*(Shopee|TikTok|Lazada|Tiki|YouTube|Facebook|VnExpress|Tuổi Trẻ|Thanh Niên|Dân Trí|CafeF|CafeBiz|Kenh14|Soha|VietnamNet|ZNews).*$/i,
          ""
        )
        .trim();

      const bestExtractedTitle = restoreVietnameseDiacritics(rawBestTitle);

      const targetFormat: "affiliate" | "review" | "sales" | "news" | "summary" =
        preferredFormat && preferredFormat !== "auto"
          ? preferredFormat === "unbox"
            ? "review"
            : preferredFormat
          : recommendServerFormat(sourcePlatform, resolvedUrl, bestExtractedTitle);

      const isEditorial = targetFormat === "news" || targetFormat === "summary";
      const scanDuration = normalizeServerDuration(
        typeof req.body?.duration === "number" ? req.body.duration : 60
      );
      const scanRanges = getTimeRanges(scanDuration);
      const { frameworkGuide, systemRole } = getFormatInstructionBlock(
        targetFormat,
        scanDuration,
        scanRanges
      );

      const directImgCount = oembedMeta.images.length + pageMeta.images.length;
      const earlyImageSearchPromise =
        bestExtractedTitle && directImgCount < 4
          ? searchProductImagesOnWeb(bestExtractedTitle, Math.max(2, 6 - directImgCount), isEditorial)
          : Promise.resolve<string[]>([]);

      const prompt = [
        `Hãy phân tích chuyên sâu và khai thác INSIGHT ĐẮT GIÁ NHẤT từ nguồn đa nền tảng (${sourcePlatform.toUpperCase()}) để tạo trọn bộ dữ liệu sản xuất video thời lượng tối thiểu ${scanDuration} giây (hơn 1 phút) có khả năng giữ chân người xem và kéo tương tác thực sự:`,
        `Đầu vào gốc: ${resolvedUrl}`,
        bestExtractedTitle ? `Tiêu đề / Chủ đề trích xuất: "${bestExtractedTitle}"` : "",
        oembedMeta.author || pageMeta.author
          ? `Tác giả / Nguồn / Kênh: ${oembedMeta.author || pageMeta.author}`
          : "",
        pageMeta.priceHint ? `Mức giá phát hiện từ trang gốc: ${pageMeta.priceHint}` : "",
        pageMeta.description ? `Tóm tắt mở đầu nguồn gốc: ${pageMeta.description}` : "",
        pageMeta.keyFacts && pageMeta.keyFacts.length > 0
          ? `CÁC DỮ KIỆN & CON SỐ ĐẮT GIÁ TRÍCH TỪ BÀI GỐC (ưu tiên khai thác trực tiếp vào lời thoại):\n${pageMeta.keyFacts
              .map((f, i) => `${i + 1}. ${f}`)
              .join("\n")}`
          : "",
        pageMeta.excerpt
          ? `NỘI DUNG CHI TIẾT TỪ LINK GỐC (hãy đào sâu góc nhìn, nguyên nhân, chi tiết ẩn và tác động tới người xem từ đây — KHÔNG tóm tắt hời hợt):\n"""\n${pageMeta.excerpt}\n"""`
          : "",
        frameworkGuide,
        `QUY TẮC BẮT BUỘC VỀ NGÔN NGỮ & CHẤT LƯỢNG LỜI THOẠI:`,
        `- 100% tiêu đề (name), mô tả (description), 3 ý chính (benefits), lời thoại (dialogue) và caption PHẢI viết bằng TIẾNG VIỆT CÓ DẤU ĐẦY ĐỦ, chuẩn chính tả. TUYỆT ĐỐI không để tiếng Việt không dấu.`,
        `- Ưu tiên từ ngữ tiếng Việt tự nhiên, sắc gọn, giàu sức gợi; hạn chế tối đa chèn từ tiếng Anh không cần thiết (chỉ giữ tên riêng/thương hiệu hoặc thuật ngữ người xem thực sự quen dùng).`,
        `- Mỗi cảnh phải mang ít nhất 1 dữ kiện, con số, cơ chế hoặc góc nhìn mới từ link gốc — TUYỆT ĐỐI không lan man, không lặp ý và không liệt kê kiểu "Thứ nhất... Thứ hai... Thứ ba...".`,
        `Yêu cầu dữ liệu JSON trả về (TUYỆT ĐỐI bám sát đúng chủ đề/sản phẩm được gửi):`,
        isEditorial
          ? `1. Thông tin nội dung: name (tiêu đề cuốn hút, rõ giá trị, có dấu đầy đủ), price (nhãn ngắn như "Bản tin ${scanDuration}s" hoặc "Tóm tắt ${scanDuration}s"), originalPrice (để trống ""), soldCount (ví dụ "Đang thịnh hành" hoặc "Insight cốt lõi"), rating ("4.9"), reviewCount ("Cập nhật mới"), category (chủ đề), artVariant ("news" hoặc "summary"), description (tóm tắt 2 câu đi thẳng vào trọng tâm và hệ quả chính), benefits (ĐÚNG 3 insight/dữ kiện sắc nét có số liệu hoặc tác động cụ thể từ bài gốc — không viết câu chung chung).`
          : `1. Thông tin sản phẩm: name (tên chuẩn có dấu đầy đủ), price (giá VNĐ), originalPrice (giá gốc), soldCount, rating, reviewCount, category, artVariant ("fashion"|"beauty"|"tech"|"home"|"baby"|"sports"), description (2 câu sát thực tế, có thông số/công dụng cụ thể), benefits (ĐÚNG 3 điểm ăn tiền thực tế nhất).`,
        `2. Gợi ý cấu hình video tối ưu:`,
        `   - recommendedStyle: "${targetFormat}"`,
        `   - recommendedTone: chọn 1 trong: "Chân Thật - Gần Gũi" | "Bản Tin Chuyên Nghiệp" | "Hài Hước" | "Sang Trọng - Chuyên Nghiệp" | "Chốt Sale Mạnh Mẽ" | "Kể Chuyện Cuốn Hút"`,
        `   - recommendedVoice: "Giọng Nữ Miền Bắc" | "Giọng Nữ Miền Nam" | "Giọng Nam Miền Bắc" | "Giọng Nam Miền Nam"`,
        `   - recommendedAvatarName: chọn 1 trong 6 MC: "Linh Anh", "Minh Anh", "Thảo Nguyên", "Quốc Bảo", "Đức Huy", "Phương Chi"`,
        `3. Kịch bản ĐÚNG 6 cảnh khớp chính xác các mốc thời gian [${scanRanges.join(", ")}], tổng lời thoại BẮT BUỘC ĐẠT ${Math.round(
          scanDuration * 4.75
        )}–${Math.round(
          scanDuration * 5.35
        )} từ tiếng Việt có dấu đầy đủ (mỗi cảnh khoảng ${Math.round(
          (scanDuration * 4.75) / 6
        )}–${Math.round(
          (scanDuration * 5.35) / 6
        )} từ, 2–3 câu giàu thông tin, có nhịp kể chuyện cuốn hút) để khi đọc thành tiếng video dài trọn vẹn HƠN 1 PHÚT (${scanDuration}s+).`,
        `4. 6 nhãn ngắn mô tả 6 hình ảnh minh họa phù hợp từng cảnh (bằng tiếng Việt có dấu), kèm caption kích thích bình luận/tương tác và 6 hashtags phù hợp định dạng.`,
      ]
        .filter(Boolean)
        .join("\n");

      const smartScanSchema = {
        type: "object",
        properties: {
          name: { type: "string" },
          price: { type: "string" },
          originalPrice: { type: "string" },
          soldCount: { type: "string" },
          rating: { type: "string" },
          reviewCount: { type: "string" },
          category: { type: "string" },
          artVariant: { type: "string" },
          description: { type: "string" },
          benefits: { type: "array", items: { type: "string" } },
          imageLabels: { type: "array", items: { type: "string" } },
          recommendedStyle: { type: "string" },
          recommendedTone: { type: "string" },
          recommendedVoice: { type: "string" },
          recommendedAvatarName: { type: "string" },
          scenes: {
            type: "array",
            items: {
              type: "object",
              properties: {
                label: { type: "string" },
                timeRange: { type: "string" },
                dialogue: { type: "string" },
                visualNote: { type: "string" },
              },
              required: ["label", "timeRange", "dialogue", "visualNote"],
            },
          },
          caption: { type: "string" },
          hashtags: { type: "array", items: { type: "string" } },
        },
        required: [
          "name",
          "price",
          "originalPrice",
          "soldCount",
          "rating",
          "reviewCount",
          "category",
          "artVariant",
          "description",
          "benefits",
          "imageLabels",
          "recommendedStyle",
          "recommendedTone",
          "recommendedVoice",
          "recommendedAvatarName",
          "scenes",
          "caption",
          "hashtags",
        ],
      };

      const isRetryableModelError = (err: unknown) => {
        const msg = err instanceof Error ? err.message : String(err);
        return (
          msg.includes("429") ||
          msg.includes("503") ||
          msg.includes("RESOURCE_EXHAUSTED") ||
          msg.includes("UNAVAILABLE") ||
          msg.includes("quota") ||
          msg.includes("high demand") ||
          msg.includes("SCAN_TIMEOUT")
        );
      };

      let interaction;
      try {
        const primaryCall = ai.interactions.create({
          model: "gemini-helium",
          input: prompt,
          system_instruction: systemRole,
          generation_config: {
            thinking_level: "low",
          },
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: smartScanSchema,
          },
          store: false,
        });
        const timeoutErr = new Promise<never>((_resolve, reject) => {
          setTimeout(() => reject(new Error("SCAN_TIMEOUT")), 16000);
        });
        interaction = await Promise.race([primaryCall, timeoutErr]);
      } catch (primaryErr: unknown) {
        if (!isRetryableModelError(primaryErr)) throw primaryErr;

        interaction = await ai.interactions.create({
          model: "gemini-3.5-flash-lite",
          input: prompt,
          system_instruction: systemRole,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: smartScanSchema,
          },
          store: false,
        });
      }

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "AI không trả về dữ liệu nội dung. Vui lòng thử lại." });
        return;
      }

      const jsonStr = extractJsonObject(rawText);
      const parsed = JSON.parse(jsonStr) as {
        name?: string;
        price?: string;
        originalPrice?: string;
        soldCount?: string;
        rating?: string;
        reviewCount?: string;
        category?: string;
        artVariant?: string;
        description?: string;
        benefits?: string[];
        imageLabels?: string[];
        recommendedStyle?: string;
        recommendedTone?: string;
        recommendedVoice?: string;
        recommendedAvatarName?: string;
        scenes?: Array<{
          label: string;
          timeRange: string;
          dialogue: string;
          visualNote: string;
        }>;
        caption?: string;
        hashtags?: string[];
      };

      const fallbackAccentedTitle = isEditorial
        ? `Bản tin nổi bật từ ${oembedMeta.author || pageMeta.author || "nguồn tin"}`
        : "Sản phẩm nổi bật hôm nay";
      const finalName = ensureAccentedVietnameseText(
        parsed.name?.trim() || bestExtractedTitle || fallbackAccentedTitle,
        fallbackAccentedTitle
      );

      const directRawImages = Array.from(
        new Set([...oembedMeta.images, ...pageMeta.images])
      );
      const cleanFlag = isEditorial ? "0" : "1";
      const proxiedDirectImages = directRawImages.map((u) =>
        u.startsWith("https://i.ytimg.com/")
          ? u
          : `/api/image-proxy?url=${encodeURIComponent(u)}&clean=${cleanFlag}&product=${encodeURIComponent(
              finalName
            )}`
      );

      let webImages = await earlyImageSearchPromise;
      const aiImageLabels = Array.isArray(parsed.imageLabels) ? parsed.imageLabels : [];
      if (proxiedDirectImages.length + webImages.length < 6 && finalName) {
        const needed = Math.max(2, 6 - (proxiedDirectImages.length + webImages.length));
        const extra = await searchProductImagesOnWeb(
          finalName,
          needed,
          isEditorial,
          aiImageLabels
        );
        webImages = [...webImages, ...extra];
      }
      const verifiedImageUrls = Array.from(
        new Set([...proxiedDirectImages, ...webImages])
      ).slice(0, 6);

      const allowedVariants = new Set([
        "sports",
        "tech",
        "fashion",
        "home",
        "beauty",
        "baby",
        "news",
        "summary",
      ]);
      const artVariant =
        parsed.artVariant && allowedVariants.has(parsed.artVariant)
          ? parsed.artVariant
          : isEditorial
            ? targetFormat
            : "tech";

      const allowedVoices = new Set([
        "Giọng Nữ Miền Bắc",
        "Giọng Nữ Miền Nam",
        "Giọng Nam Miền Bắc",
        "Giọng Nam Miền Nam",
      ]);
      const recommendedVoice =
        parsed.recommendedVoice && allowedVoices.has(parsed.recommendedVoice)
          ? parsed.recommendedVoice
          : "Giọng Nữ Miền Bắc";

      const allowedTones = new Set([
        "Hài Hước",
        "Chân Thật - Gần Gũi",
        "Sang Trọng - Chuyên Nghiệp",
        "Bản Tin Chuyên Nghiệp",
        "Chốt Sale Mạnh Mẽ",
        "Kể Chuyện Cuốn Hút",
      ]);
      const recommendedTone =
        parsed.recommendedTone && allowedTones.has(parsed.recommendedTone)
          ? parsed.recommendedTone
          : targetFormat === "news"
            ? "Bản Tin Chuyên Nghiệp"
            : targetFormat === "summary"
              ? "Kể Chuyện Cuốn Hút"
              : targetFormat === "sales"
                ? "Chốt Sale Mạnh Mẽ"
                : "Chân Thật - Gần Gũi";

      const benefits = Array.isArray(parsed.benefits) ? parsed.benefits : [];
      const imageLabels = Array.isArray(parsed.imageLabels) ? parsed.imageLabels : [];
      const normalizedScenes = (Array.isArray(parsed.scenes) ? parsed.scenes : [])
        .slice(0, 6)
        .map((sc, idx) => ({
          label: restoreVietnameseDiacritics(sc.label || `Cảnh ${idx + 1}`),
          timeRange: scanRanges[idx] || sc.timeRange || "52-60s",
          dialogue: restoreVietnameseDiacritics(sc.dialogue || ""),
          visualNote: restoreVietnameseDiacritics(sc.visualNote || ""),
        }));

      res.json({
        link: trimmedInput,
        sourcePlatform,
        sourceAuthor: oembedMeta.author || pageMeta.author || undefined,
        sourceExcerpt: pageMeta.excerpt ? pageMeta.excerpt.slice(0, 3600) : undefined,
        name: finalName,
        price:
          parsed.price?.trim() ||
          (targetFormat === "news"
            ? "Bản tin 60s+"
            : targetFormat === "summary"
              ? "Tóm tắt 60s+"
              : "149.000đ"),
        originalPrice: isEditorial ? "" : parsed.originalPrice?.trim() || "",
        soldCount: parsed.soldCount?.trim() || (isEditorial ? "Đang thịnh hành" : "1,5k"),
        rating: parsed.rating?.trim() || "4.9",
        reviewCount: parsed.reviewCount?.trim() || (isEditorial ? "Mới nhất" : "420"),
        category:
          restoreVietnameseDiacritics(parsed.category?.trim() || "") ||
          (targetFormat === "news"
            ? "Tin Tức"
            : targetFormat === "summary"
              ? "Tóm Tắt Kiến Thức"
              : "Sản Phẩm"),
        artVariant,
        description: restoreVietnameseDiacritics(
          parsed.description?.trim() || pageMeta.description || ""
        ),
        benefits: [
          restoreVietnameseDiacritics(
            benefits[0] || "Điểm nổi bật cốt lõi thu hút người xem ngay từ đầu"
          ),
          restoreVietnameseDiacritics(
            benefits[1] || "Dữ kiện và giá trị thực tế rõ ràng, dễ hiểu"
          ),
          restoreVietnameseDiacritics(
            benefits[2] || "Kết luận đáng nhớ giúp tăng tương tác và chuyển đổi"
          ),
        ],
        imageLabels: [
          restoreVietnameseDiacritics(imageLabels[0] || "Ảnh tiêu điểm chính"),
          restoreVietnameseDiacritics(imageLabels[1] || "Bối cảnh & chi tiết thực tế"),
          restoreVietnameseDiacritics(imageLabels[2] || "Điểm nhấn cốt lõi"),
          restoreVietnameseDiacritics(imageLabels[3] || "Góc nhìn bổ trợ"),
          restoreVietnameseDiacritics(imageLabels[4] || "Ảnh minh họa thêm"),
          restoreVietnameseDiacritics(imageLabels[5] || "Khung hình kết thúc"),
        ],
        verifiedImageUrls,
        recommendedStyle: targetFormat,
        recommendedTone,
        recommendedVoice,
        recommendedAvatarName: parsed.recommendedAvatarName?.trim() || "Linh Anh",
        scenes: normalizedScenes,
        caption: parsed.caption?.trim() || "",
        hashtags:
          Array.isArray(parsed.hashtags) && parsed.hashtags.length > 0
            ? parsed.hashtags
            : isEditorial
              ? ["#vidsale", "#tintuc", "#tomtat", "#kienthuc", "#xuhuong", "#videoai"]
              : ["#vidsale", "#affiliate", "#review", "#shopee", "#xuhuong", "#banhang"],
        sources: [],
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Không thể quét dữ liệu từ nguồn này.";
      console.error("[/api/scan-product] Error:", error);
      res.status(500).json({ error: `Lỗi quét nguồn nội dung: ${message}` });
    }
  });

  // Generate structured 6-scene multi-format script (>= 60s) via Gemini Interactions API
  app.post("/api/generate-script", async (req: Request, res: Response) => {
    try {
      const body = req.body as GenerateScriptBody;
      if (!body || !body.productName?.trim()) {
        res.status(400).json({ error: "Vui lòng cung cấp tiêu đề hoặc tên sản phẩm để tạo kịch bản." });
        return;
      }

      if (!process.env.GEMINI_API_KEY) {
        res.status(500).json({
          error: "Chưa cấu hình GEMINI_API_KEY trên máy chủ. Vui lòng kiểm tra mục Settings > Secrets.",
        });
        return;
      }

      const duration = normalizeServerDuration(body.duration);
      const ranges = getTimeRanges(duration);
      const benefitsText = (body.benefits || [])
        .filter((b) => b.trim().length > 0)
        .join("; ");

      const { formatKey, frameworkGuide, systemRole } = getFormatInstructionBlock(
        body.style,
        duration,
        ranges
      );
      const isEditorial = formatKey === "news" || formatKey === "summary";
      const toneLabel = body.tone || "Chân Thật - Gần Gũi";

      const minWords = Math.round(duration * 4.75);
      const maxWords = Math.round(duration * 5.35);
      const perSceneWords = Math.round(minWords / 6);

      const prompt = [
        frameworkGuide,
        `Chủ đề / Sản phẩm: ${restoreVietnameseDiacritics(body.productName)}.`,
        body.sourcePlatform ? `Nguồn nội dung: ${body.sourcePlatform.toUpperCase()}${body.sourceAuthor ? ` (${body.sourceAuthor})` : ""}.` : "",
        !isEditorial && body.price
          ? `Giá ưu đãi: ${body.price}${body.originalPrice ? ` (Giá gốc: ${body.originalPrice})` : ""}, đã bán ${body.soldCount || "nhiều lượt"}, đánh giá ${body.rating || "4.9"} sao.`
          : "",
        `3 ý cốt lõi / insight chính cần đào sâu: ${benefitsText || "giá trị rõ ràng, dữ kiện thực tế cụ thể"}.`,
        body.description ? `Tóm tắt bối cảnh: ${restoreVietnameseDiacritics(body.description)}.` : "",
        body.sourceExcerpt
          ? `NỘI DUNG GỐC TRÍCH TỪ ĐƯỜNG DẪN (BẮT BUỘC khai thác dữ kiện, con số, quy định, so sánh và chi tiết đắt giá trực tiếp từ đây — tuyệt đối không nói chung chung):\n"""\n${body.sourceExcerpt.slice(
              0,
              3600
            )}\n"""`
          : "",
        `Tông giọng kịch bản: ${toneLabel}.`,
        body.previousHook
          ? `YÊU CẦU LÀM MỚI KỊCH BẢN (phiên bản #${body.variationSeed || 2}): Hãy chọn một GÓC TIẾP CẬN MỚI HẲN từ bài gốc và viết câu mở đầu (Hook) HOÀN TOÀN KHÁC với câu cũ này: "${body.previousHook.slice(
              0,
              140
            )}". Thay đổi cách dẫn dắt, trọng tâm phân tích và câu hỏi tương tác cuối video.`
          : "",
        `Yêu cầu chất lượng biên kịch (BẮT BUỘC ĐẠT ĐỘ DÀI THỰC TẾ HƠN 1 PHÚT · ${duration} GIÂY TRỞ LÊN):`,
        `- Viết ĐÚNG 6 cảnh khớp chính xác các mốc thời gian: ${ranges.join(", ")}.`,
        `- 100% lời thoại và caption PHẢI viết bằng tiếng Việt CÓ DẤU ĐẦY ĐỦ, chuẩn chính tả, TUYỆT ĐỐI KHÔNG dùng tiếng Việt không dấu.`,
        `- Tổng lời thoại đạt khoảng ${minWords}–${maxWords} từ (trung bình ~${perSceneWords}–${perSceneWords + 10} từ mỗi cảnh, gồm 2–3 câu sắc nét, giàu dữ kiện, có câu nối mạch lạc) để khi giọng AI đọc thành tiếng video dài trọn vẹn từ ${duration} giây trở lên.`,
        `- CẤM lan man, CẤM câu đệm rỗng, CẤM liệt kê máy móc "Thứ nhất... Thứ hai... Thứ ba...". Ưu tiên diễn đạt bằng tiếng Việt tự nhiên thay vì chèn từ tiếng Anh không cần thiết.`,
        `- Không viết ký hiệu kỹ thuật thừa trong lời thoại (không ghi [nhạc], [cười], hay số cảnh bên trong dialogue).`,
        `- Kèm 1 caption gợi tương tác/bình luận mạnh và 6 hashtags tiếng Việt liên quan.`,
      ]
        .filter(Boolean)
        .join("\n");

      const scriptSchema = {
        type: "object",
        properties: {
          scenes: {
            type: "array",
            description: "Danh sách đúng 6 cảnh theo cấu trúc 60s-90s của định dạng video",
            items: {
              type: "object",
              properties: {
                label: { type: "string" },
                timeRange: { type: "string" },
                dialogue: { type: "string" },
                visualNote: { type: "string" },
              },
              required: ["label", "timeRange", "dialogue", "visualNote"],
            },
          },
          caption: { type: "string" },
          hashtags: {
            type: "array",
            items: { type: "string" },
          },
        },
        required: ["scenes", "caption", "hashtags"],
      };

      let interaction;
      try {
        const primaryCall = ai.interactions.create({
          model: "gemini-helium",
          input: prompt,
          system_instruction: systemRole,
          generation_config: {
            thinking_level: "low",
          },
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: scriptSchema,
          },
        });
        const timeoutErr = new Promise<never>((_resolve, reject) => {
          setTimeout(() => reject(new Error("SCRIPT_TIMEOUT")), 18000);
        });
        interaction = await Promise.race([primaryCall, timeoutErr]);
      } catch (primaryErr: unknown) {
        const msg = primaryErr instanceof Error ? primaryErr.message : String(primaryErr);
        const retryable =
          msg.includes("429") ||
          msg.includes("503") ||
          msg.includes("RESOURCE_EXHAUSTED") ||
          msg.includes("UNAVAILABLE") ||
          msg.includes("quota") ||
          msg.includes("high demand") ||
          msg.includes("SCRIPT_TIMEOUT") ||
          msg.includes("404");
        if (!retryable) throw primaryErr;

        interaction = await ai.interactions.create({
          model: "gemini-3.5-flash-lite",
          input: prompt,
          system_instruction: systemRole,
          store: false,
          response_format: {
            type: "text",
            mime_type: "application/json",
            schema: scriptSchema,
          },
        });
      }

      const rawText = interaction.output_text?.trim();
      if (!rawText) {
        res.status(502).json({ error: "Gemini không trả về nội dung kịch bản. Vui lòng thử lại." });
        return;
      }

      const parsed = JSON.parse(extractJsonObject(rawText)) as {
        scenes: Array<{
          label: string;
          timeRange: string;
          dialogue: string;
          visualNote: string;
        }>;
        caption: string;
        hashtags: string[];
      };

      const normalizedScenes = (parsed.scenes || []).slice(0, 6).map((scene, index) => ({
        label: restoreVietnameseDiacritics(scene.label || `Cảnh ${index + 1}`),
        timeRange: ranges[index] || scene.timeRange || `${index * 10}-${(index + 1) * 10}s`,
        dialogue: restoreVietnameseDiacritics(scene.dialogue || ""),
        visualNote: restoreVietnameseDiacritics(scene.visualNote || ""),
      }));

      res.json({
        scenes: normalizedScenes,
        caption: restoreVietnameseDiacritics(parsed.caption || ""),
        hashtags:
          Array.isArray(parsed.hashtags) && parsed.hashtags.length > 0
            ? parsed.hashtags
            : isEditorial
              ? ["#vidsale", "#tintuc", "#tomtat", "#kienthuc", "#xuhuong", "#videoai"]
              : ["#vidsale", "#affiliate", "#review", "#shopee", "#xuhuong", "#banhang"],
      });
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Không thể kết nối tới Gemini API.";
      console.error("[/api/generate-script] Error:", error);
      res.status(500).json({ error: `Lỗi tạo kịch bản AI: ${message}` });
    }
  });

  // In-memory TTS cache + Gemini TTS 429 cooldown tracker so playback never stalls
  const ttsCache = new Map<string, { audioBase64: string; mimeType: string; provider: string }>();
  let geminiTtsCooldownUntil = 0;

  const splitVietnameseTtsChunks = (input: string, maxLen = 170): string[] => {
    const cleaned = input.replace(/\s+/g, " ").trim();
    if (!cleaned) return [];
    const rawParts = cleaned
      .split(/(?<=[.!?;,\n])\s+/)
      .map((p) => p.trim())
      .filter(Boolean);

    const chunks: string[] = [];
    let current = "";
    for (const part of rawParts) {
      if (part.length > maxLen) {
        if (current) {
          chunks.push(current);
          current = "";
        }
        const words = part.split(" ");
        let buf = "";
        for (const w of words) {
          if ((buf + " " + w).trim().length > maxLen) {
            if (buf) chunks.push(buf);
            buf = w;
          } else {
            buf = (buf + " " + w).trim();
          }
        }
        if (buf) chunks.push(buf);
      } else if ((current + " " + part).trim().length > maxLen) {
        if (current) chunks.push(current);
        current = part;
      } else {
        current = (current + " " + part).trim();
      }
    }
    if (current) chunks.push(current);
    return chunks.slice(0, 14);
  };

  const synthesizeVietnameseMp3Fallback = async (
    text: string
  ): Promise<{ audioBase64: string; mimeType: string }> => {
    const chunks = splitVietnameseTtsChunks(text, 170);
    if (chunks.length === 0) {
      throw new Error("Không có nội dung để tổng hợp giọng đọc.");
    }
    const buffers = await Promise.all(
      chunks.map(async (chunk) => {
        const controller = new AbortController();
        const timer = setTimeout(() => controller.abort(), 5000);
        try {
          const url = `https://translate.googleapis.com/translate_tts?ie=UTF-8&client=gtx&tl=vi&q=${encodeURIComponent(
            chunk
          )}`;
          const resp = await fetch(url, {
            signal: controller.signal,
            headers: {
              "User-Agent":
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
            },
          });
          if (!resp.ok) {
            throw new Error(`HTTP ${resp.status}`);
          }
          const arr = await resp.arrayBuffer();
          return Buffer.from(arr);
        } finally {
          clearTimeout(timer);
        }
      })
    );
    const merged = Buffer.concat(buffers);
    if (merged.byteLength < 100) {
      throw new Error("Dữ liệu âm thanh trả về rỗng.");
    }
    return {
      audioBase64: merged.toString("base64"),
      mimeType: "audio/mpeg",
    };
  };

  // Synthesize Vietnamese voiceover via Gemini 3.8 Flash Lite TTS with automatic fast Vietnamese MP3 fallback
  app.post("/api/tts", async (req: Request, res: Response) => {
    try {
      const { text, voiceLabel, speed } = req.body as {
        text?: string;
        voiceLabel?: string;
        speed?: "slow" | "normal" | "fast";
      };

      const trimmedText = text?.trim().slice(0, 1400) || "";
      if (!trimmedText) {
        res.status(400).json({ error: "Thiếu nội dung lời thoại để đọc thử." });
        return;
      }

      // Dual-pipeline TTS normalization (on-screen subtitles/scripts stay authentic spelling!):
      // 1) geminiSpokenText: preserves natural English words/phrases so Gemini's multilingual neural voice
      //    pronounces Vietnamese-English code-switching smoothly & naturally.
      // 2) fallbackSpokenText: converts English terms/phrases/acronyms to smooth Vietnamese phonetics
      //    for monolingual Vietnamese fallback engines (BV074/BV075 & Google Translate vi).
      const geminiSpokenText = normalizeTextForGeminiTts(trimmedText);
      const fallbackSpokenText = normalizeVietnameseTtsText(trimmedText);
      const safeVoiceLabel = voiceLabel || "Giọng Nữ Miền Bắc";
      const safeSpeed = speed || "normal";
      const cacheKey = `v3|${geminiSpokenText}|${safeVoiceLabel}|${safeSpeed}`;

      const cached = ttsCache.get(cacheKey);
      if (cached) {
        res.json(cached);
        return;
      }

      const saveCache = (entry: { audioBase64: string; mimeType: string; provider: string }) => {
        if (ttsCache.size >= 120) {
          const firstKey = ttsCache.keys().next().value;
          if (firstKey) ttsCache.delete(firstKey);
        }
        ttsCache.set(cacheKey, entry);
      };

      // Attempt 1: Gemini 3.8 Flash Lite TTS (native multilingual code-switching, 9.5s budget for 60s+ scenes)
      if (process.env.GEMINI_API_KEY && Date.now() >= geminiTtsCooldownUntil) {
        try {
          const { voice, style } = mapVoiceToGeminiSpeaker(safeVoiceLabel);
          const paceInstruction =
            safeSpeed === "fast"
              ? "Speak at a brisk, lively TikTok pace."
              : safeSpeed === "slow"
                ? "Speak at a calm, unhurried, clear pace."
                : "Speak at a natural conversational pace.";
          const bilingualInstruction =
            "Speak fluent, expressive Vietnamese and pronounce any embedded English words, tech terms, or brand names smoothly and naturally with human cadence—never robotic, never spelling English words letter by letter.";

          const geminiPromise = audioAi.interactions.create({
            model: "gemini-3.8-flash-lite-tts",
            input: [
              {
                type: "text",
                text: geminiSpokenText,
                annotations: [
                  {
                    type: "speech_metadata",
                    style: `${style}. ${paceInstruction} ${bilingualInstruction}`,
                  },
                ],
              },
            ],
            response_format: { type: "audio" },
            generation_config: {
              speech_config: [
                {
                  language: "vi-VN",
                  voice,
                },
              ],
            },
            store: false,
          });

          const timeoutErr = new Promise<never>((_resolve, reject) => {
            setTimeout(() => reject(new Error("TTS_TIMEOUT")), 9500);
          });

          const interaction = await Promise.race([geminiPromise, timeoutErr]);
          const audio = interaction.output_audio;
          if (audio?.data) {
            const payload = {
              audioBase64: audio.data,
              mimeType: audio.mime_type || "audio/wav",
              provider: "gemini-tts",
            };
            saveCache(payload);
            res.json(payload);
            return;
          }
        } catch (geminiErr: unknown) {
          const msg = geminiErr instanceof Error ? geminiErr.message : String(geminiErr);
          if (
            msg.includes("429") ||
            msg.includes("Rate limit") ||
            msg.includes("RESOURCE_EXHAUSTED") ||
            msg.includes("quota")
          ) {
            // Brief 2-minute cooldown ONLY on genuine quota/rate-limit errors (never on transient timeout)
            geminiTtsCooldownUntil = Date.now() + 2 * 60 * 1000;
          }
          console.warn("[/api/tts] Gemini TTS unavailable, trying phoneticized neural Vietnamese voice:", msg);
        }
      }

      // Attempt 2: Voice-aware Vietnamese Neural TTS (distinct Male BV075 vs Female BV074 voices + phoneticized English!)
      try {
        const chunks = splitVietnameseTtsChunks(fallbackSpokenText, 175);
        const neuralVoiceCode = safeVoiceLabel.includes("Nam")
          ? "BV075_streaming"
          : "BV074_streaming";
        const chunkBuffers: Buffer[] = [];
        for (const chunk of chunks) {
          const controller = new AbortController();
          const timer = setTimeout(() => controller.abort(), 6500);
          try {
            const resp = await fetch("https://ottsy.weilbyte.dev/api/generation", {
              method: "POST",
              headers: { "Content-Type": "application/json" },
              body: JSON.stringify({ text: chunk, voice: neuralVoiceCode }),
              signal: controller.signal,
            });
            if (!resp.ok) throw new Error(`Neural TTS HTTP ${resp.status}`);
            const json = (await resp.json()) as { success?: boolean; data?: string | null };
            if (!json.success || !json.data) throw new Error("Empty neural TTS payload");
            const buf = Buffer.from(json.data, "base64");
            if (buf.byteLength < 256) throw new Error("Tiny neural TTS payload");
            chunkBuffers.push(buf);
          } finally {
            clearTimeout(timer);
          }
        }
        if (chunkBuffers.length > 0) {
          const payload = {
            audioBase64: Buffer.concat(chunkBuffers).toString("base64"),
            mimeType: "audio/mpeg",
            provider: safeVoiceLabel.includes("Nam") ? "neural-vi-male" : "neural-vi-female",
          };
          saveCache(payload);
          res.json(payload);
          return;
        }
      } catch (neuralErr: unknown) {
        const msg = neuralErr instanceof Error ? neuralErr.message : String(neuralErr);
        console.warn("[/api/tts] Neural fallback failed, switching to standard MP3:", msg);
      }

      // Attempt 3: Ultra-fast Vietnamese MP3 safety net with phoneticized English
      const fallbackAudio = await synthesizeVietnameseMp3Fallback(fallbackSpokenText);
      const payload = {
        ...fallbackAudio,
        provider: "vidsale-vi-tts",
      };
      saveCache(payload);
      res.json(payload);
    } catch (error: unknown) {
      const message = error instanceof Error ? error.message : "Lỗi tạo giọng đọc AI.";
      console.error("[/api/tts] Error:", error);
      res.status(500).json({ error: `Lỗi giọng đọc AI: ${message}` });
    }
  });

  if (!isProd) {
    const { createServer: createViteServer } = await import("vite");
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: "spa",
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, "dist");
    app.use(express.static(distPath));
    app.get("/{*splat}", (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, "index.html"));
    });
  }

  app.listen(PORT, "0.0.0.0", () => {
    console.log(`VidSale server listening on http://0.0.0.0:${PORT}`);
  });
}

createServer().catch((err) => {
  console.error("Failed to start server:", err);
  process.exit(1);
});
