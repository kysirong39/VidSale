import type {
  AIAvatar,
  AdTemplateHook,
  DashboardDayMetric,
  IdeaProduct,
  PrimaryVideoFormat,
  ProductInfo,
  SavedVideo,
  ScriptScene,
  SourcePlatform,
  VideoDuration,
  VideoFormatSpec,
  VideoStyleType,
} from "../types";

import imgPantsMain from "../assets/images/product_wide_pants_main_1797350346370.jpg";
import imgPantsDetail from "../assets/images/product_wide_pants_detail_1797350353009.jpg";
import imgPantsStreet from "../assets/images/product_wide_pants_street_1797350355422.jpg";
import imgAvatarLinhAnh from "../assets/images/avatar_linh_anh_1797350356639.jpg";
import imgAvatarMinhAnh from "../assets/images/avatar_minh_anh_1797350356677.jpg";
import imgAvatarQuocBao from "../assets/images/avatar_quoc_bao_1797350357663.jpg";

export const IMG_PANTS_MAIN = imgPantsMain;
export const IMG_PANTS_DETAIL = imgPantsDetail;
export const IMG_PANTS_STREET = imgPantsStreet;

export const IMG_AVATAR_LINH_ANH = imgAvatarLinhAnh;
export const IMG_AVATAR_MINH_ANH = imgAvatarMinhAnh;
export const IMG_AVATAR_QUOC_BAO = imgAvatarQuocBao;

export const VIDEO_FORMATS: VideoFormatSpec[] = [
  {
    id: "affiliate",
    name: "Video Affiliate",
    shortName: "Affiliate",
    tagline: "Tối ưu chuyển đổi gắn giỏ hàng Shopee / TikTok Shop, giữ chân 3 giây đầu.",
    framework: "Hook 3s → Nỗi đau → 3 Lợi ích + Social Proof → Giỏ hàng vàng",
    structureSteps: ["HOOK 3s", "VẤN ĐỀ", "3 LỢI ÍCH + BẰNG CHỨNG", "CTA GIỎ HÀNG"],
    bestFor: "Shopee, TikTok Shop, KOC gắn link",
    isEditorial: false,
    defaultTone: "Chân Thật - Gần Gũi",
    defaultBgm: "upbeat",
    defaultCaptionStyle: "highlight",
    defaultAspectRatio: "9:16",
    accentHex: "#FACC15",
  },
  {
    id: "review",
    name: "Review & Mở Hộp",
    shortName: "Review",
    tagline: "Trải nghiệm thật tay, đánh giá khách quan ưu & điểm lưu ý để tạo niềm tin cao.",
    framework: "Ấn tượng đầu → Test thực tế → Ưu điểm & Ai nên mua → Kết luận",
    structureSteps: ["MỞ HỘP / ẤN TƯỢNG", "TEST THỰC TẾ", "ƯU ĐIỂM NỔI BẬT", "KẾT LUẬN MUA"],
    bestFor: "TikTok, YouTube Shorts, Reels",
    isEditorial: false,
    defaultTone: "Chân Thật - Gần Gũi",
    defaultBgm: "chill",
    defaultCaptionStyle: "highlight",
    defaultAspectRatio: "9:16",
    accentHex: "#EC4899",
  },
  {
    id: "sales",
    name: "Bán Hàng / Marketing",
    shortName: "Bán Hàng",
    tagline: "Kịch bản PAS/AIDA đánh trúng nhu cầu khách hàng, nhấn ưu đãi và thúc đẩy inbox/đặt mua.",
    framework: "Đánh trúng nỗi đau → Hệ quả → Giải pháp & Offer → Thúc đẩy hành động",
    structureSteps: ["NỖI ĐAU KHÁCH HÀNG", "GIẢI PHÁP KHÁC BIỆT", "ƯU ĐÃI & CAM KẾT", "CHỐT ĐƠN NGAY"],
    bestFor: "Facebook Ads, Reels, Website bán hàng",
    isEditorial: false,
    defaultTone: "Chốt Sale Mạnh Mẽ",
    defaultBgm: "upbeat",
    defaultCaptionStyle: "highlight",
    defaultAspectRatio: "9:16",
    accentHex: "#7C3AED",
  },
  {
    id: "news",
    name: "Tin Tức / Điểm Tin",
    shortName: "Tin Tức",
    tagline: "Phong cách bản tin nhanh 5W1H sắc gọn, có thanh tiêu đề thời sự chuẩn truyền hình.",
    framework: "Tiêu điểm nóng → Diễn biến 5W1H → Tác động thực tế → Góc nhìn & Thảo luận",
    structureSteps: ["TIÊU ĐIỂM NÓNG", "DIỄN BIẾN 5W1H", "TÁC ĐỘNG & BỐI CẢNH", "GÓC NHÌN / BÌNH LUẬN"],
    bestFor: "Báo điện tử, Facebook Watch, TikTok News",
    isEditorial: true,
    defaultTone: "Bản Tin Chuyên Nghiệp",
    defaultBgm: "news",
    defaultCaptionStyle: "broadcast",
    defaultAspectRatio: "9:16",
    accentHex: "#38BDF8",
  },
  {
    id: "summary",
    name: "Tóm Tắt Nội Dung",
    shortName: "Tóm Tắt",
    tagline: "Cô đọng video YouTube dài, bài blog hoặc podcast thành 3–5 ý cốt lõi dễ nhớ.",
    framework: "Luận điểm chính → 3 Bài học cốt lõi → Ứng dụng thực tế → Kêu gọi lưu/follow",
    structureSteps: ["LUẬN ĐIỂM CHÍNH", "Ý CỐT LÕI 1 & 2", "BÀI HỌC ĐẮT GIÁ NHẤT", "ỨNG DỤNG & LƯU LẠI"],
    bestFor: "YouTube, Blog, Sách, Podcast, Web",
    isEditorial: true,
    defaultTone: "Kể Chuyện Cuốn Hút",
    defaultBgm: "chill",
    defaultCaptionStyle: "minimal",
    defaultAspectRatio: "9:16",
    accentHex: "#10B981",
  },
];

export function normalizeVideoFormat(style?: VideoStyleType): PrimaryVideoFormat {
  if (!style || style === "unbox") return "review";
  return style;
}

export function getVideoFormatSpec(style?: VideoStyleType): VideoFormatSpec {
  const normalized = normalizeVideoFormat(style);
  return VIDEO_FORMATS.find((f) => f.id === normalized) || VIDEO_FORMATS[0];
}

export function isEditorialFormat(style?: VideoStyleType): boolean {
  return getVideoFormatSpec(style).isEditorial;
}

export function normalizeVideoDuration(duration?: number): VideoDuration {
  if (duration && duration >= 85) return 90;
  if (duration && duration >= 70) return 75;
  return 60;
}

export function getSixSceneTimeRanges(
  duration?: number
): [string, string, string, string, string, string] {
  const safe = normalizeVideoDuration(duration);
  if (safe === 90) {
    return ["0-10s", "10-26s", "26-44s", "44-62s", "62-78s", "78-90s"];
  }
  if (safe === 75) {
    return ["0-8s", "8-22s", "22-37s", "37-52s", "52-65s", "65-75s"];
  }
  return ["0-7s", "7-18s", "18-30s", "30-42s", "42-52s", "52-60s"];
}

export interface SourcePlatformSpec {
  id: SourcePlatform;
  label: string;
  shortLabel: string;
  accentHex: string;
  sampleUrl: string;
  sampleFormat: PrimaryVideoFormat;
  sampleDescription: string;
}

export const SOURCE_PLATFORMS: SourcePlatformSpec[] = [
  {
    id: "shopee",
    label: "Shopee",
    shortLabel: "Shopee",
    accentHex: "#F97316",
    sampleUrl: "https://shopee.vn/quan-ong-rong-nu-ong-suong-cap-cao-hack-dang-i.8829104.19283746",
    sampleFormat: "affiliate",
    sampleDescription: "Quần Ống Rộng Cạp Cao · Affiliate",
  },
  {
    id: "tiktok",
    label: "TikTok / Shop",
    shortLabel: "TikTok",
    accentHex: "#EC4899",
    sampleUrl: "https://www.tiktok.com/@reviewcongnghe/video/7362819201948102913",
    sampleFormat: "review",
    sampleDescription: "Link TikTok · Review sản phẩm",
  },
  {
    id: "youtube",
    label: "YouTube",
    shortLabel: "YouTube",
    accentHex: "#EF4444",
    sampleUrl: "https://www.youtube.com/watch?v=dQw4w9WgXcQ",
    sampleFormat: "summary",
    sampleDescription: "Link YouTube · Tóm tắt nội dung",
  },
  {
    id: "facebook",
    label: "Facebook / Reels",
    shortLabel: "Facebook",
    accentHex: "#3B82F6",
    sampleUrl: "https://www.facebook.com/reel/1049283746192837",
    sampleFormat: "sales",
    sampleDescription: "Link Facebook · Video bán hàng",
  },
  {
    id: "web",
    label: "Web / Báo chí",
    shortLabel: "Web / Tin tức",
    accentHex: "#10B981",
    sampleUrl: "https://vnexpress.net/ai-tao-sinh-thay-doi-nganh-thuong-mai-dien-tu-2026-4829102.html",
    sampleFormat: "news",
    sampleDescription: "Bài báo Web · Bản tin nhanh",
  },
];

export const DEFAULT_SCANNED_PRODUCT: ProductInfo = {
  id: "prod-wide-pants-01",
  link: "https://shopee.vn/quan-ong-rong-nu-ong-suong-cap-cao-hack-dang-i.8829104.19283746",
  sourcePlatform: "shopee",
  sourceAuthor: "Shopee Mall",
  recommendedFormat: "affiliate",
  name: "Quần Ống Rộng Nữ Ống Suông Cạp Cao",
  price: "30.000đ",
  originalPrice: "89.000đ",
  soldCount: "75,4k",
  rating: "4.8",
  reviewCount: "12,3k",
  description:
    "Quần ống rộng nữ cạp cao 2 khuy chuẩn form Hàn Quốc, chất vải tuyết mưa mềm rủ mát nhẹ, mặc đi học, đi làm hay đi chơi đều tôn dáng che khuyết điểm chân cực tốt.",
  benefits: [
    "Cạp cao 2 khuy hack chân dài rõ rệt, giấu nhẹm bụng dưới và đùi to",
    "Chất vải tuyết mưa đứng form, mềm rủ thoáng mát, không nhăn xù sau khi giặt",
    "Giá sale chỉ 30.000đ nhưng đường may chắc chắn, cực dễ phối đồ mỗi ngày",
  ],
  category: "Thời Trang",
  commission: "15% (~4.500đ/đơn)",
  images: [
    {
      id: "img-1",
      label: "Dáng đứng toàn thân",
      imageUrl: IMG_PANTS_MAIN,
      artVariant: "fashion",
      accentHex: "#7C3AED",
      selected: true,
    },
    {
      id: "img-2",
      label: "Cận cảnh cạp cao xếp ly",
      imageUrl: IMG_PANTS_DETAIL,
      artVariant: "waistband",
      accentHex: "#EC4899",
      selected: true,
    },
    {
      id: "img-3",
      label: "Phối đồ dạo phố thực tế",
      imageUrl: IMG_PANTS_STREET,
      artVariant: "fashion",
      accentHex: "#FACC15",
      selected: true,
    },
    {
      id: "img-4",
      label: "Chất vải tuyết mưa mềm rủ",
      artVariant: "fabric",
      accentHex: "#A855F7",
      selected: true,
    },
    {
      id: "img-5",
      label: "Bảng 4 màu hot trend",
      artVariant: "colors",
      accentHex: "#EC4899",
      selected: true,
    },
    {
      id: "img-6",
      label: "Đo form chuẩn 40–65kg",
      artVariant: "waistband",
      accentHex: "#38BDF8",
      selected: true,
    },
  ],
};

export const INITIAL_AVATARS: AIAvatar[] = [
  {
    id: "avatar-linh-anh",
    name: "Linh Anh",
    age: 24,
    gender: "Nữ",
    description: "Trẻ trung, năng động",
    voice: "Giọng Nữ Miền Bắc",
    imageUrl: IMG_AVATAR_LINH_ANH,
  },
  {
    id: "avatar-minh-anh",
    name: "Minh Anh",
    age: 27,
    gender: "Nữ",
    description: "BTV bản tin, thanh lịch",
    voice: "Giọng Nữ Miền Bắc",
    imageUrl: IMG_AVATAR_MINH_ANH,
  },
  {
    id: "avatar-thao-nguyen",
    name: "Thảo Nguyên",
    age: 22,
    gender: "Nữ",
    description: "Gần gũi, review thật",
    voice: "Giọng Nữ Miền Nam",
    artStyle: {
      bgFrom: "#3B1D5A",
      bgTo: "#1E142D",
      skin: "#F4CBB2",
      hair: "#2A1B1A",
      outfit: "#EC4899",
      accent: "#FACC15",
    },
  },
  {
    id: "avatar-quoc-bao",
    name: "Quốc Bảo",
    age: 26,
    gender: "Nam",
    description: "Chốt sale, công nghệ",
    voice: "Giọng Nam Miền Bắc",
    imageUrl: IMG_AVATAR_QUOC_BAO,
  },
  {
    id: "avatar-duc-huy",
    name: "Đức Huy",
    age: 30,
    gender: "Nam",
    description: "Chuyên gia, tóm tắt",
    voice: "Giọng Nam Miền Nam",
    artStyle: {
      bgFrom: "#1E293B",
      bgTo: "#0F172A",
      skin: "#EABFA3",
      hair: "#1B1E28",
      outfit: "#7C3AED",
      accent: "#38BDF8",
    },
  },
  {
    id: "avatar-phuong-chi",
    name: "Phương Chi",
    age: 20,
    gender: "Nữ",
    description: "Gen Z, bắt trend",
    voice: "Giọng Nữ Miền Nam",
    artStyle: {
      bgFrom: "#4C1D4B",
      bgTo: "#1B1325",
      skin: "#F7D3BD",
      hair: "#3D232A",
      outfit: "#FACC15",
      accent: "#EC4899",
    },
  },
];

export const AD_TEMPLATE_HOOKS: AdTemplateHook[] = [
  {
    id: "tpl-affiliate-shock",
    format: "affiliate",
    tag: "Affiliate Giỏ Hàng 60s",
    title: "Hook 3 giây giữ chân KOC (1 phút)",
    hookText:
      "Đừng vội đặt mua [Tên sản phẩm] nếu bạn chưa xem hết 60 giây đánh giá thật từ trải nghiệm thực tế này!",
    scenes: [
      {
        label: "HOOK GIỮ CHÂN",
        timeRange: "0-7s",
        dialogue:
          "Đừng vội đặt mua [Tên sản phẩm] nếu bạn chưa xem hết 60 giây đánh giá thật này, vì có tới 3 chi tiết ít ai nói rõ trước khi chốt đơn!",
        visualNote: "Cận cảnh sản phẩm chuyển động zoom nhẹ + phụ đề vàng nổi bật",
      },
      {
        label: "NỖI LO MUA ONLINE",
        timeRange: "7-18s",
        dialogue:
          "Trước đây mỗi lần đặt hàng online giá mềm mình cũng rất ngại cảnh hình quảng cáo lung linh nhưng nhận về lại kém chất lượng, dùng vài hôm đã xuống cấp nên lần này mình đặt về kiểm tra thật kỹ từng chi tiết nhỏ nhất.",
        visualNote: "Chuyển cảnh ảnh chi tiết chất liệu và hoàn thiện thực tế",
      },
      {
        label: "LỢI ÍCH 1 · TRẢI NGHIỆM THẬT",
        timeRange: "18-30s",
        dialogue:
          "Điểm cộng đầu tiên ngay khi cầm [Tên sản phẩm] trên tay là độ hoàn thiện gọn gàng và cảm giác chắc chắn vượt xa tầm giá. Khi dùng trực tiếp hằng ngày thấy rất tiện lợi, giải quyết gọn ngay nhu cầu mà không cần thao tác rườm rà.",
        visualNote: "Góc quay cận cảnh điểm mạnh đầu tiên của sản phẩm",
      },
      {
        label: "LỢI ÍCH 2 · CHI TIẾT ĐÁNG TIỀN",
        timeRange: "30-42s",
        dialogue:
          "Thứ hai là phần chất liệu và thiết kế cực kỳ tinh tế, giúp bạn sử dụng bền bỉ thời gian dài mà vẫn giữ được vẻ đẹp như mới. Mình đã thử dùng liên tục suốt cả tuần trong nhiều tình huống khác nhau mà vẫn giữ phong độ rất ổn định.",
        visualNote: "Lướt góc ảnh thứ 4 khoe chất liệu và độ bền thực tế",
      },
      {
        label: "LỢI ÍCH 3 + SOCIAL PROOF",
        timeRange: "42-52s",
        dialogue:
          "Và điểm thuyết phục nhất chính là phản hồi thực tế từ cộng đồng: đã có hàng chục nghìn lượt đặt mua với mức đánh giá gần tuyệt đối, phần lớn khách hàng đều khen đúng mô tả và giao hàng rất nhanh.",
        visualNote: "Hiển thị số lượt bán và điểm đánh giá sao uy tín",
      },
      {
        label: "CTA GIỎ HÀNG VÀNG",
        timeRange: "52-60s",
        dialogue:
          "Hiện gian hàng đang mở mã ưu đãi số lượng có hạn trong hôm nay. Bạn bấm ngay vào giỏ hàng màu vàng góc trái màn hình để chốt trước khi hết suất giảm giá nhé!",
        visualNote: "Hiển thị giá sale nổi bật cạnh giỏ hàng góc trái",
      },
    ],
    caption:
      "Review thật 60 giây [Tên sản phẩm] đang cháy hàng trên sàn!\n- Thiết kế chuẩn đẹp, hoàn thiện chắc chắn\n- Trải nghiệm thực tế đúng như mô tả\n- Giá ưu đãi cực hời hôm nay\nBấm giỏ hàng góc trái để đặt ngay!",
  },
  {
    id: "tpl-news-flash",
    format: "news",
    tag: "Bản Tin Chuyên Sâu 60s",
    title: "Điểm tin thời sự 5W1H (1 phút)",
    hookText:
      "Tin nóng vừa cập nhật: [Tên sản phẩm] đang tạo ra bước chuyển lớn khiến thị trường đặc biệt chú ý trong 60 giây điểm tin hôm nay!",
    scenes: [
      {
        label: "TIÊU ĐIỂM NÓNG",
        timeRange: "0-7s",
        dialogue:
          "Tin nóng vừa cập nhật: [Tên sản phẩm] đang trở thành tâm điểm thảo luận lớn nhất hôm nay với hàng loạt diễn biến mới tác động trực tiếp đến thị trường.",
        visualNote: "Thanh tiêu đề bản tin sắc nét cùng ảnh hiện trường / chủ đề chính",
      },
      {
        label: "DIỄN BIẾN 5W1H",
        timeRange: "7-18s",
        dialogue:
          "Theo các thông tin chính thức mới công bố, sự việc bắt đầu nóng lên từ những bước đi chiến lược quy mô lớn, thu hút sự theo dõi sát sao của giới đầu tư, doanh nghiệp cũng như đông đảo người dùng trong nước.",
        visualNote: "Chuyển sang góc ảnh cận cảnh bối cảnh và dữ kiện chính",
      },
      {
        label: "PHÂN TÍCH ĐIỂM CHÍNH 1",
        timeRange: "18-30s",
        dialogue:
          "Nhìn sâu vào dữ kiện đầu tiên, động lực cốt lõi đến từ nhu cầu mở rộng hệ sinh thái và nâng cao năng lực cạnh tranh dài hạn. Các con số công bố cho thấy tốc độ triển khai đang diễn ra nhanh hơn nhiều so với dự báo trước đó.",
        visualNote: "Minh họa dữ kiện trọng tâm số 1 kèm phụ đề bản tin sắc gọn",
      },
      {
        label: "PHÂN TÍCH ĐIỂM CHÍNH 2",
        timeRange: "30-42s",
        dialogue:
          "Ở khía cạnh thứ hai, làn sóng dịch chuyển này không chỉ diễn ra đơn lẻ mà đang lan rộng thành xu hướng chung toàn ngành, buộc nhiều đơn vị liên quan phải nhanh chóng điều chỉnh kế hoạch để không bị bỏ lại phía sau.",
        visualNote: "Chuyển cảnh ảnh minh họa phản ứng thị trường & bối cảnh rộng",
      },
      {
        label: "TÁC ĐỘNG & XU HƯỚNG",
        timeRange: "42-52s",
        dialogue:
          "Giới chuyên gia nhận định trong thời gian tới, người dùng và khách hàng cuối cùng sẽ được hưởng lợi từ nhiều dịch vụ tối ưu hơn, tuy nhiên mức độ sàng lọc và tiêu chuẩn vận hành cũng sẽ khắt khe hơn rất nhiều.",
        visualNote: "Minh họa tác động thực tế đến người xem & xu hướng tương lai",
      },
      {
        label: "GÓC NHÌN & BÌNH LUẬN",
        timeRange: "52-60s",
        dialogue:
          "Bạn đánh giá thế nào về diễn biến đáng chú ý này? Hãy để lại góc nhìn của bạn ở phần bình luận bên dưới và bấm theo dõi kênh để cập nhật bản tin chuyên sâu mỗi ngày!",
        visualNote: "Tổng kết điểm tin và kêu gọi bình luận theo dõi kênh",
      },
    ],
    caption:
      "Điểm tin chuyên sâu 60s: [Tên sản phẩm]\n- Diễn biến mới nhất theo chuẩn 5W1H\n- Phân tích nguyên nhân & tác động thực tế\n- Bạn nghĩ sao về thông tin này? Bình luận ngay bên dưới!",
  },
  {
    id: "tpl-summary-yt",
    format: "summary",
    tag: "Tóm Tắt Chuyên Sâu 60s",
    title: "Cô đọng YouTube / Blog (1 phút)",
    hookText:
      "Tiết kiệm ngay 20 phút đọc và xem: mình đã chắt lọc trọn bộ [Tên sản phẩm] thành 3 bài học đắt giá nhất trong đúng 1 phút!",
    scenes: [
      {
        label: "LUẬN ĐIỂM CHÍNH",
        timeRange: "0-7s",
        dialogue:
          "Tiết kiệm ngay 20 phút đọc và xem: đây là bản tóm tắt đầy đủ và dễ nhớ nhất về [Tên sản phẩm] chỉ trong 60 giây dành riêng cho bạn.",
        visualNote: "Ảnh chủ đề sắc nét kèm chỉ mục điểm tóm tắt",
      },
      {
        label: "BỐI CẢNH & VẤN ĐỀ",
        timeRange: "7-18s",
        dialogue:
          "Rất nhiều người tiếp cận chủ đề này thường bị quá tải vì thông tin dàn trải, khó biết nên bắt đầu từ đâu và yếu tố nào thực sự tạo ra khác biệt lớn nhất trong thực tế công việc hằng ngày.",
        visualNote: "Ảnh bối cảnh trực quan giúp người xem đồng cảm vấn đề",
      },
      {
        label: "Ý CỐT LÕI 1",
        timeRange: "18-30s",
        dialogue:
          "Bài học cốt lõi đầu tiên bạn cần ghi nhớ là luôn tập trung nguồn lực vào giá trị trọng tâm thay vì ôm đồm quá nhiều đầu việc cùng lúc. Khi xác định đúng đòn bẩy chính, hiệu quả sẽ tăng rõ rệt ngay từ tuần đầu tiên.",
        visualNote: "Chuyển cảnh ảnh minh họa ý cốt lõi số 1 rõ ràng",
      },
      {
        label: "Ý CỐT LÕI 2",
        timeRange: "30-42s",
        dialogue:
          "Ý quan trọng thứ hai là chuẩn hóa mọi kiến thức thành quy trình từng bước nhỏ có thể đo lường được. Thay vì chờ hoàn hảo mới bắt đầu, hãy thử nghiệm nhanh, ghi nhận phản hồi thật và tối ưu liên tục sau mỗi vòng.",
        visualNote: "Minh họa ý cốt lõi số 2 với nhịp chuyển cảnh mượt mà",
      },
      {
        label: "Ý CỐT LÕI 3 ĐẮT GIÁ",
        timeRange: "42-52s",
        dialogue:
          "Và điểm đắt giá nhất ở ý thứ ba chính là kỷ luật duy trì đều đặn mỗi ngày. Sự tích lũy bền bỉ trong vài tháng luôn mang lại kết quả vượt trội so với những nỗ lực bộc phát trong chốc lát.",
        visualNote: "Khung hình nhấn mạnh bài học số 3 quan trọng nhất",
      },
      {
        label: "ỨNG DỤNG & LƯU LẠI",
        timeRange: "52-60s",
        dialogue:
          "Hãy bấm lưu ngay video 1 phút này để mở ra xem lại mỗi khi cần, và bình luận chủ đề hoặc đường link tiếp theo bạn muốn mình tóm tắt nhanh nhé!",
        visualNote: "Màn hình tổng kết kêu gọi lưu video và theo dõi",
      },
    ],
    caption:
      "Tóm tắt chuyên sâu trong 60 giây: [Tên sản phẩm]\n1. Nắm đúng tư duy cốt lõi\n2. Chuẩn hóa từng bước thực hành\n3. Duy trì đều đặn để tạo kết quả\nLưu lại để áp dụng ngay hôm nay!",
  },
  {
    id: "tpl-sales-pas",
    format: "sales",
    tag: "Bán Hàng PAS / AIDA 60s",
    title: "Chốt đơn chuyển đổi cao (1 phút)",
    hookText:
      "Nếu bạn vẫn đang tốn thời gian và chi phí vì vấn đề cũ, xem hết 1 phút này để thấy [Tên sản phẩm] xử lý triệt để ra sao!",
    scenes: [
      {
        label: "NỖI ĐAU KHÁCH HÀNG",
        timeRange: "0-7s",
        dialogue:
          "Có phải bạn từng tốn khá nhiều tiền mua đủ loại sản phẩm tương tự nhưng vẫn không giải quyết triệt để được vấn đề khó chịu mỗi ngày?",
        visualNote: "Mở đầu mạnh mẽ, khung ảnh sản phẩm sắc nét nổi bật",
      },
      {
        label: "HỆ QUẢ & NHU CẦU",
        timeRange: "7-18s",
        dialogue:
          "Càng dùng các lựa chọn đại trà kém chất lượng, bạn không chỉ mất thêm chi phí thay mới liên tục mà còn tốn thời gian và cảm thấy cực kỳ bất tiện mỗi khi cần sử dụng gấp trong sinh hoạt hằng ngày.",
        visualNote: "Khung hình cận cảnh làm rõ nhu cầu thực tế của khách hàng",
      },
      {
        label: "GIẢI PHÁP KHÁC BIỆT",
        timeRange: "18-30s",
        dialogue:
          "Đó chính là lý do [Tên sản phẩm] được nghiên cứu và tối ưu từ những chi tiết nhỏ nhất: xử lý thẳng vào gốc rễ vấn đề, thao tác đơn giản đến mức ai cũng có thể dùng hiệu quả ngay từ lần đầu tiên.",
        visualNote: "Cận cảnh công năng và chi tiết hoàn thiện cao cấp",
      },
      {
        label: "CHI TIẾT CÔNG NĂNG",
        timeRange: "30-42s",
        dialogue:
          "Điểm tạo nên sự khác biệt nằm ở độ bền vượt trội, chất liệu an toàn thân thiện và thiết kế thông minh tiết kiệm tối đa thời gian cho người dùng bận rộn. Mua một lần nhưng dùng bền bỉ suốt thời gian dài.",
        visualNote: "Trình diễn cận cảnh các ưu điểm sử dụng thực tế",
      },
      {
        label: "BẰNG CHỨNG & CAM KẾT",
        timeRange: "42-52s",
        dialogue:
          "Không phải lời quảng cáo suông, hàng chục nghìn khách hàng đã tin chọn và để lại đánh giá gần tuyệt đối, đi kèm chính sách kiểm tra hàng và hỗ trợ đổi trả minh bạch nên bạn hoàn toàn yên tâm.",
        visualNote: "Hiển thị bằng chứng khách hàng hài lòng & cam kết uy tín",
      },
      {
        label: "ƯU ĐÃI & CHỐT ĐƠN",
        timeRange: "52-60s",
        dialogue:
          "Đặc biệt trong hôm nay đang có mức giá ưu đãi cực tốt với số lượng suất giảm giá có hạn. Nhắn tin ngay hoặc bấm đặt hàng bên dưới để giữ suất giá hời nhất nhé!",
        visualNote: "Giá ưu đãi nổi bật + kêu gọi hành động rõ ràng",
      },
    ],
    caption:
      "Giải pháp tối ưu trong 60s cho bạn: [Tên sản phẩm]\n- Xử lý nhanh gọn vấn đề hằng ngày\n- Chất lượng bền bỉ, bảo hành rõ ràng\n- Ưu đãi đặc biệt trong hôm nay\nInbox hoặc bấm đặt hàng ngay bên dưới!",
  },
  {
    id: "tpl-review-honest",
    format: "review",
    tag: "Review Thực Tế 60s",
    title: "Đánh giá có tâm, tăng tin cậy (1 phút)",
    hookText:
      "Trải nghiệm thật [Tên sản phẩm] suốt 7 ngày qua: điều gì đáng khen và điều gì cần lưu ý trước khi mua?",
    scenes: [
      {
        label: "MỞ HỘP & ẤN TƯỢNG",
        timeRange: "0-7s",
        dialogue:
          "Mình vừa tự tay đặt mua và trải nghiệm [Tên sản phẩm] suốt 7 ngày qua — và đây là 60 giây đánh giá thật lòng không tâng bốc!",
        visualNote: "Cầm sản phẩm thực tế, chuyển động zoom mượt mà",
      },
      {
        label: "THIẾT KẾ & HOÀN THIỆN",
        timeRange: "7-18s",
        dialogue:
          "Ấn tượng đầu tiên ngay khi mở hộp là cách đóng gói rất cẩn thận, tổng thể sản phẩm nhìn gọn gàng, chắc tay và sắc nét hơn hẳn so với kỳ vọng ban đầu của mình trong phân khúc giá này.",
        visualNote: "Cận cảnh góc chi tiết kiểm chứng chất liệu & hoàn thiện",
      },
      {
        label: "TEST THỰC TẾ",
        timeRange: "18-30s",
        dialogue:
          "Khi đưa vào sử dụng thực tế hằng ngày, điểm mình hài lòng nhất là độ ổn định và sự tiện dụng. Mọi thao tác đều trơn tru, tiết kiệm thời gian rõ rệt và đáp ứng rất tốt đúng công năng mà hãng công bố.",
        visualNote: "Trình diễn trải nghiệm sử dụng trực tiếp trong thực tế",
      },
      {
        label: "ĐIỂM SÁNG VƯỢT TRỘI",
        timeRange: "30-42s",
        dialogue:
          "So sánh với vài sản phẩm cùng tầm tiền mình từng dùng trước đây, [Tên sản phẩm] ăn điểm ở độ bền sau nhiều lần sử dụng liên tục mà không bị xuống form hay giảm hiệu quả chút nào.",
        visualNote: "Góc cận cảnh làm nổi bật ưu điểm đáng tiền nhất",
      },
      {
        label: "AI NÊN MUA & LƯU Ý",
        timeRange: "42-52s",
        dialogue:
          "Một lưu ý nhỏ thật lòng là bạn nhớ xem kỹ phân loại và kích thước phù hợp đúng nhu cầu của mình trước khi đặt. Nếu bạn ưu tiên sự bền đẹp, thực dụng và tiết kiệm thì đây là lựa chọn rất hợp lý.",
        visualNote: "Hiển thị điểm đánh giá cao cùng lời khuyên chọn phân loại",
      },
      {
        label: "CHẤM ĐIỂM & KẾT LUẬN",
        timeRange: "52-60s",
        dialogue:
          "Tổng thể mình chấm 9 trên 10 điểm trong tầm giá hiện tại! Mình có để sẵn thông tin tham khảo chính hãng ngay bên dưới cho bạn nào đang tìm hiểu thêm nhé.",
        visualNote: "Tổng kết mức giá và lời khuyên mua sắm chân thành",
      },
    ],
    caption:
      "Review thật lòng 60s sau 7 ngày dùng [Tên sản phẩm]\n- Hoàn thiện tốt, dùng mượt trong tầm giá\n- Phù hợp nhu cầu sử dụng hằng ngày\n- Tổng điểm: 9/10 đáng trải nghiệm!\nXem chi tiết ngay bên dưới nhé.",
  },
];

export const IDEA_PRODUCTS: IdeaProduct[] = [
  {
    id: "idea-news-1",
    name: "AI Tạo Sinh Bùng Nổ Trong Thương Mại Điện Tử Việt Nam 2026",
    category: "Tin Tức",
    format: "news",
    sourcePlatform: "web",
    price: "Điểm tin 60s",
    originalPrice: "",
    commissionRate: "Viral cao",
    commissionAmount: "Kênh Tin Tức",
    soldCount: "128k lượt đọc",
    rating: "4.9",
    reviewCount: "2,4k bình luận",
    description:
      "Hàng loạt doanh nghiệp và nhà bán hàng tại Việt Nam đang ứng dụng video AI tự động để nhân gấp 5 tốc độ sản xuất nội dung bán hàng và bản tin ngắn.",
    benefits: [
      "Tốc độ sản xuất video ngắn tăng gấp 5 lần với chi phí giảm hơn 70%",
      "Hơn 65% nhà bán hàng trực tuyến ưu tiên video ngắn đa nền tảng",
      "Xu hướng kết hợp tin tức nhanh 60 giây thu hút lượng người xem tự nhiên cực lớn",
    ],
    artVariant: "news",
    accentHex: "#38BDF8",
    link: "https://vnexpress.net/ai-tao-sinh-thuong-mai-dien-tu-viet-nam-2026",
  },
  {
    id: "idea-summary-1",
    name: "Tóm Tắt 3 Nguyên Tắc Giữ Chân Người Xem 3 Giây Đầu Trên TikTok & YouTube",
    category: "Tóm Tắt",
    format: "summary",
    sourcePlatform: "youtube",
    price: "Tóm tắt 60s",
    originalPrice: "",
    commissionRate: "Giữ chân cao",
    commissionAmount: "Kênh Kiến Thức",
    soldCount: "89k lượt xem",
    rating: "4.9",
    reviewCount: "1,8k lưu",
    description:
      "Tổng hợp công thức biên tập video ngắn từ các kênh triệu view: mở đầu bằng câu hỏi ngược, cắt cảnh mỗi 3–5 giây và kết thúc bằng lời kêu gọi tự nhiên.",
    benefits: [
      "Mở đầu 3 giây bằng câu hỏi ngược hoặc con số gây tò mò trực diện",
      "Mỗi cảnh truyền tải duy nhất 1 ý rõ ràng kèm phụ đề chạy từng dòng",
      "Kết thúc gọn gàng kêu gọi bình luận hoặc lưu video để tăng đề xuất",
    ],
    artVariant: "summary",
    accentHex: "#10B981",
    link: "https://www.youtube.com/watch?v=shorts-retention-guide",
  },
  {
    id: "idea-sales-1",
    name: "Combo Chăm Sóc Da Sáng Mịn 3 Bước Chuẩn Spa Tại Nhà",
    category: "Bán Hàng",
    format: "sales",
    sourcePlatform: "facebook",
    price: "299.000đ",
    originalPrice: "540.000đ",
    commissionRate: "22%",
    commissionAmount: "65.780đ/đơn",
    soldCount: "34,2k",
    rating: "4.9",
    reviewCount: "7,1k",
    description:
      "Bộ 3 bước làm sạch - cấp ẩm - dưỡng sáng giúp tiết kiệm chi phí spa, phù hợp da dầu mụn và da xỉn màu do thức khuya.",
    benefits: [
      "Tối giản quy trình chăm da còn 3 phút sáng tối mà vẫn đủ ẩm sáng mịn",
      "Công thức dịu nhẹ không cồn khô, dùng êm cho cả làn da nhạy cảm",
      "Combo ưu đãi giảm 45% kèm quà tặng túi mỹ phẩm số lượng có hạn",
    ],
    artVariant: "beauty",
    accentHex: "#7C3AED",
    link: "https://www.facebook.com/reel/combo-cham-soc-da-3-buoc",
  },
  {
    id: "idea-1",
    name: "Quần Ống Rộng Nữ Ống Suông Cạp Cao",
    category: "Thời Trang",
    format: "affiliate",
    sourcePlatform: "shopee",
    price: "30.000đ",
    originalPrice: "89.000đ",
    commissionRate: "15%",
    commissionAmount: "4.500đ/đơn",
    soldCount: "75,4k",
    rating: "4.8",
    reviewCount: "12,3k",
    description:
      "Quần ống rộng cạp cao 2 khuy chuẩn dáng Hàn Quốc, vải tuyết mưa mềm rủ, mặc đi làm đi chơi đều đẹp.",
    benefits: [
      "Cạp cao hack chân dài, che khuyết điểm bụng dưới",
      "Chất vải tuyết mưa đứng form, không nhăn xù",
      "Giá siêu mềm 30.000đ, tỷ lệ chốt đơn cực cao",
    ],
    imageUrl: IMG_PANTS_MAIN,
    artVariant: "fashion",
    accentHex: "#7C3AED",
    link: "https://shopee.vn/quan-ong-rong-nu-ong-suong-cap-cao",
  },
  {
    id: "idea-2",
    name: "Nồi Chiên Không Dầu Mini 4.5L Kính Trong Suốt",
    category: "Gia Dụng",
    format: "review",
    sourcePlatform: "shopee",
    price: "499.000đ",
    originalPrice: "890.000đ",
    commissionRate: "12%",
    commissionAmount: "59.880đ/đơn",
    soldCount: "28,6k",
    rating: "4.9",
    reviewCount: "6,1k",
    description:
      "Nồi chiên không dầu mặt kính cường lực nhìn rõ đồ ăn chín vàng, công suất 1400W làm nóng nhanh, ít dầu mỡ.",
    benefits: [
      "Cửa kính trong suốt quan sát món ăn không cần mở nồi",
      "Giảm đến 85% lượng dầu mỡ, dễ vệ sinh khay chống dính",
      "Dung tích 4.5L gọn gàng cho gia đình 2-4 người",
    ],
    artVariant: "home",
    accentHex: "#F59E0B",
    link: "https://shopee.vn/noi-chien-khong-dau-kinh-trong-suot-4-5l",
  },
  {
    id: "idea-3",
    name: "Son Kem Lì Mịn Môi Không Khô Bảng Màu MLBB",
    category: "Làm Đẹp",
    format: "affiliate",
    sourcePlatform: "tiktok",
    price: "89.000đ",
    originalPrice: "165.000đ",
    commissionRate: "18%",
    commissionAmount: "16.020đ/đơn",
    soldCount: "92,1k",
    rating: "4.9",
    reviewCount: "19,4k",
    description:
      "Son kem nhung lì che rãnh môi tốt, tôn da châu Á, không gây nặng môi, giữ màu tự nhiên 6-8 tiếng.",
    benefits: [
      "Chất son nhung mịn che vân môi tự nhiên, không khô nứt",
      "Tông đỏ đất và cam cháy tôn da, hợp cả mặt mộc",
      "Hoa hồng 18% cao, dễ làm clip swatch màu lên xu hướng",
    ],
    artVariant: "beauty",
    accentHex: "#EC4899",
    link: "https://shopee.vn/son-kem-li-min-moi-mlbb",
  },
  {
    id: "idea-4",
    name: "Tai Nghe Bluetooth Chống Ồn Pin 30 Giờ Màn Hình LED",
    category: "Điện Tử",
    format: "review",
    sourcePlatform: "shopee",
    price: "159.000đ",
    originalPrice: "320.000đ",
    commissionRate: "14%",
    commissionAmount: "22.260đ/đơn",
    soldCount: "41,8k",
    rating: "4.8",
    reviewCount: "8,7k",
    description:
      "Tai nghe không dây Bluetooth 5.3 kết nối siêu nhanh, hộp sạc có màn hình báo phần trăm pin tiện lợi.",
    benefits: [
      "Màn hình LED hiển thị chính xác phần trăm pin từng tai",
      "Âm bass chắc khỏe, đàm thoại rõ tiếng khi đi ngoài đường",
      "Thời lượng pin tổng lên đến 30 giờ, sạc nhanh Type-C",
    ],
    artVariant: "tech",
    accentHex: "#38BDF8",
    link: "https://shopee.vn/tai-nghe-bluetooth-chong-on-led",
  },
  {
    id: "idea-5",
    name: "Máy Hâm Sữa Tiệt Trùng 6 Trong 1 Cho Bé Sơ Sinh",
    category: "Mẹ & Bé",
    format: "affiliate",
    sourcePlatform: "shopee",
    price: "285.000đ",
    originalPrice: "480.000đ",
    commissionRate: "13%",
    commissionAmount: "37.050đ/đơn",
    soldCount: "19,2k",
    rating: "4.9",
    reviewCount: "4,3k",
    description:
      "Máy hâm sữa giữ nhiệt ổn định 24h, tích hợp tiệt trùng hơi nước 2 bình cổ rộng cùng lúc, màn hình cảm ứng ban đêm.",
    benefits: [
      "Giữ ấm chuẩn nhiệt độ pha sữa đêm chỉ trong 30 giây",
      "Khoang rộng hâm được 2 bình cùng lúc, chất liệu nhựa không BPA",
      "Tích hợp tiệt trùng và rã đông sữa mẹ cực kỳ tiết kiệm thời gian",
    ],
    artVariant: "baby",
    accentHex: "#FB7185",
    link: "https://shopee.vn/may-ham-sua-tiet-trung-6in1",
  },
  {
    id: "idea-6",
    name: "Áo Khoác Chống Nắng UV Toàn Thân Vải Mát Lạnh",
    category: "Thời Trang",
    format: "affiliate",
    sourcePlatform: "shopee",
    price: "119.000đ",
    originalPrice: "229.000đ",
    commissionRate: "16%",
    commissionAmount: "19.040đ/đơn",
    soldCount: "64,9k",
    rating: "4.8",
    reviewCount: "11,2k",
    description:
      "Áo khoác chống nắng chỉ số UPF50+, chất thun lạnh thoáng khí có lỗ xỏ ngón và mũ che gáy rộng.",
    benefits: [
      "Chất vải thun lạnh mặc giữa trưa nắng vẫn mát dịu, thấm mồ hôi",
      "Thiết kế mũ sâu kéo khóa cao che kín cổ và mu bàn tay",
      "Form gọn đẹp thời trang, nhiều màu pastel dễ bán quanh năm",
    ],
    imageUrl: IMG_PANTS_STREET,
    artVariant: "fashion",
    accentHex: "#A855F7",
    link: "https://shopee.vn/ao-khoac-chong-nang-upf50-vai-mat",
  },
  {
    id: "idea-7",
    name: "Cây Lau Nhà Tự Vắt Thông Minh Xoay 360 Độ",
    category: "Gia Dụng",
    format: "sales",
    sourcePlatform: "tiktok",
    price: "125.000đ",
    originalPrice: "249.000đ",
    commissionRate: "15%",
    commissionAmount: "18.750đ/đơn",
    soldCount: "53,7k",
    rating: "4.8",
    reviewCount: "9,5k",
    description:
      "Bộ cây lau nhà 2 ngăn giặt sạch vắt khô riêng biệt, không cần đụng tay vào nước bẩn, bông lau sợi microfiber siêu thấm.",
    benefits: [
      "Tự vắt khô nhanh chỉ với 3 lần đẩy, không làm ướt hay bẩn tay",
      "Đầu lau phẳng xoay 360 độ luồn sạch gầm giường, gầm tủ",
      "Thùng chứa gọn nhẹ dễ cất góc phòng trọ hoặc chung cư",
    ],
    artVariant: "home",
    accentHex: "#10B981",
    link: "https://shopee.vn/cay-lau-nha-tu-vat-360",
  },
  {
    id: "idea-8",
    name: "Serum Vitamin C Dưỡng Sáng Mờ Thâm Lành Tính 30ml",
    category: "Làm Đẹp",
    format: "review",
    sourcePlatform: "shopee",
    price: "169.000đ",
    originalPrice: "295.000đ",
    commissionRate: "20%",
    commissionAmount: "33.800đ/đơn",
    soldCount: "38,4k",
    rating: "4.9",
    reviewCount: "7,8k",
    description:
      "Tinh chất Vitamin C dẫn xuất dịu nhẹ kết hợp Niacinamide giúp da đều màu, thấm nhanh không nhờn rít.",
    benefits: [
      "Kết cấu lỏng nhẹ thấm sau 10 giây, không gây bí da dầu mụn",
      "Hỗ trợ làm sáng vùng da xỉn màu và vết thâm sau mụn",
      "Mức hoa hồng 20% siêu hấp dẫn cho kênh làm đẹp",
    ],
    artVariant: "beauty",
    accentHex: "#F472B6",
    link: "https://shopee.vn/serum-vitamin-c-duong-sang-30ml",
  },
  {
    id: "idea-9",
    name: "Sạc Dự Phòng 20.000mAh Sạc Nhanh 22.5W Kèm 4 Dây",
    category: "Điện Tử",
    format: "affiliate",
    sourcePlatform: "shopee",
    price: "219.000đ",
    originalPrice: "399.000đ",
    commissionRate: "14%",
    commissionAmount: "30.660đ/đơn",
    soldCount: "47,3k",
    rating: "4.8",
    reviewCount: "10,1k",
    description:
      "Pin sạc dự phòng dung lượng cao tích hợp sẵn cáp Lightning & Type-C gắn liền thân máy, sạc nhanh 22.5W.",
    benefits: [
      "Tích hợp sẵn dây sạc trên thân, ra ngoài không sợ quên cáp",
      "Sạc nhanh 22.5W đầy 50% pin chỉ trong khoảng 30 phút",
      "Sạc cùng lúc nhiều thiết bị, màn hình LED báo pin rõ ràng",
    ],
    artVariant: "tech",
    accentHex: "#6366F1",
    link: "https://shopee.vn/sac-du-phong-20000mah-kem-day",
  },
];

export const INITIAL_DASHBOARD_METRICS: DashboardDayMetric[] = [
  { day: "T2", dateLabel: "09/12", videos: 2, views: 14200, orders: 19, commission: 315000 },
  { day: "T3", dateLabel: "10/12", videos: 3, views: 22800, orders: 31, commission: 540000 },
  { day: "T4", dateLabel: "11/12", videos: 2, views: 18500, orders: 24, commission: 410000 },
  { day: "T5", dateLabel: "12/12", videos: 4, views: 41600, orders: 58, commission: 1085000 },
  { day: "T6", dateLabel: "13/12", videos: 3, views: 36900, orders: 49, commission: 890000 },
  { day: "T7", dateLabel: "14/12", videos: 5, views: 62400, orders: 84, commission: 1560000 },
  { day: "CN", dateLabel: "15/12", videos: 4, views: 54100, orders: 73, commission: 1320000 },
];

export function buildDefaultScenes(
  product: ProductInfo,
  voice: SavedVideo["voice"],
  duration: VideoDuration = 60,
  style: VideoStyleType = product.recommendedFormat || "affiliate"
): ScriptScene[] {
  const safeDuration = normalizeVideoDuration(duration);
  const ranges = getSixSceneTimeRanges(safeDuration);

  const selectedImgs = product.images.filter((img) => img.selected);
  const pool = selectedImgs.length > 0 ? selectedImgs : product.images;
  const pickImg = (idx: number) =>
    pool[idx % Math.max(pool.length, 1)]?.id || product.images[0]?.id || "img-1";

  const format = normalizeVideoFormat(style);
  const b1 = product.benefits[0]?.trim() || "Điểm nổi bật thứ nhất rất đáng chú ý";
  const b2 = product.benefits[1]?.trim() || "Chi tiết quan trọng tiếp theo tạo sự khác biệt";
  const b3 = product.benefits[2]?.trim() || "Lợi ích cốt lõi mang lại giá trị rõ rệt";
  const desc = product.description?.trim() || "";
  const extraDepth =
    safeDuration >= 75
      ? " Nhờ đó người xem có được góc nhìn toàn diện, rõ ràng và dễ dàng áp dụng hoặc đưa ra quyết định chính xác hơn trong thực tế."
      : "";

  if (format === "news") {
    return [
      {
        id: "scene-1",
        label: "TIÊU ĐIỂM NÓNG",
        timeRange: ranges[0],
        dialogue: `Tin đáng chú ý hôm nay: ${product.name} đang thu hút sự quan tâm đặc biệt lớn của cộng đồng và giới chuyên môn trong bản tin ${safeDuration} giây ngay sau đây!`,
        visualNote: "Khung hình tin tức sắc nét kèm thanh tiêu đề thời sự nổi bật",
        imageId: pickImg(0),
        voice,
      },
      {
        id: "scene-2",
        label: "DIỄN BIẾN 5W1H",
        timeRange: ranges[1],
        dialogue:
          (desc
            ? `${desc.replace(/[.;]+$/, "")}. `
            : `Theo thông tin mới ghi nhận, ${product.name} đang ghi nhận nhiều diễn biến đáng chú ý ảnh hưởng trực tiếp tới thị trường và người dùng. `) +
          `Diễn biến này nhanh chóng trở thành chủ đề được thảo luận sôi nổi trên nhiều diễn đàn và mặt báo kinh tế.${extraDepth}`,
        visualNote: "Ảnh bối cảnh sự việc, chuyển động mượt tăng nhịp bản tin",
        imageId: pickImg(1),
        voice,
      },
      {
        id: "scene-3",
        label: "PHÂN TÍCH ĐIỂM CHÍNH 1",
        timeRange: ranges[2],
        dialogue: `Điểm trọng tâm đầu tiên cần nắm rõ: ${b1}. Đây được xem là yếu tố nền tảng lý giải vì sao câu chuyện lần này lại tạo ra sức hút mạnh mẽ và thay đổi nhanh đến vậy trên thị trường.`,
        visualNote: "Minh họa dữ kiện cốt lõi số 1 kèm phụ đề bản tin sắc gọn",
        imageId: pickImg(2),
        voice,
      },
      {
        id: "scene-4",
        label: "PHÂN TÍCH ĐIỂM CHÍNH 2",
        timeRange: ranges[3],
        dialogue: `Chưa dừng lại ở đó, diễn biến thứ hai đáng theo dõi là ${b2}. Các số liệu cập nhật mới nhất cho thấy quy mô và tốc độ triển khai đang vượt xa những dự báo trước đây.${extraDepth}`,
        visualNote: "Chuyển cảnh góc hình minh họa dữ kiện số 2 trực quan",
        imageId: pickImg(3),
        voice,
      },
      {
        id: "scene-5",
        label: "TÁC ĐỘNG & XU HƯỚNG",
        timeRange: ranges[4],
        dialogue: `Ở góc độ tác động dài hạn, ${b3}. Giới phân tích nhận định xu hướng này sẽ tiếp tục định hình lại cuộc chơi và mang tới nhiều thay đổi rõ rệt cho người dùng trong thời gian tới.`,
        visualNote: "Minh họa tác động thực tế và bức tranh xu hướng toàn cảnh",
        imageId: pickImg(4),
        voice,
      },
      {
        id: "scene-6",
        label: "GÓC NHÌN & BÌNH LUẬN",
        timeRange: ranges[5],
        dialogue: `Bạn nhìn nhận thế nào về diễn biến đáng chú ý này? Hãy để lại ý kiến ở phần bình luận phía dưới và bấm theo dõi kênh để cập nhật điểm tin chuyên sâu mỗi ngày!`,
        visualNote: "Tổng kết bản tin và kêu gọi bình luận tương tác",
        imageId: pickImg(5),
        voice,
      },
    ];
  }

  if (format === "summary") {
    return [
      {
        id: "scene-1",
        label: "LUẬN ĐIỂM CHÍNH",
        timeRange: ranges[0],
        dialogue: `Tiết kiệm ngay hàng chục phút đọc và nghiên cứu: đây là bản tóm tắt đầy đủ "${product.name}" gói gọn trong đúng ${safeDuration} giây!`,
        visualNote: "Ảnh chủ đề sắc nét kèm chỉ mục tóm tắt 6 phần",
        imageId: pickImg(0),
        voice,
      },
      {
        id: "scene-2",
        label: "BỐI CẢNH & VẤN ĐỀ",
        timeRange: ranges[1],
        dialogue:
          (desc
            ? `${desc.replace(/[.;]+$/, "")}. `
            : `Chủ đề ${product.name} chứa đựng rất nhiều thông tin giá trị nhưng nếu không hệ thống lại, người xem rất dễ bị rối và bỏ sót những bài học đắt giá nhất. `) +
          `Chúng ta hãy cùng đi qua 3 ý cốt lõi quan trọng nhất ngay sau đây.${extraDepth}`,
        visualNote: "Chuyển cảnh bối cảnh mở đầu mạch lạc dễ theo dõi",
        imageId: pickImg(1),
        voice,
      },
      {
        id: "scene-3",
        label: "Ý CỐT LÕI 1",
        timeRange: ranges[2],
        dialogue: `Điểm đầu tiên bạn cần nắm thật chắc: ${b1}. Đây là nền tảng quan trọng giúp hiểu rõ bản chất vấn đề ngay từ bước khởi đầu mà không bị lan man vào chi tiết phụ.`,
        visualNote: "Chuyển cảnh góc hình minh họa ý cốt lõi số 1",
        imageId: pickImg(2),
        voice,
      },
      {
        id: "scene-4",
        label: "Ý CỐT LÕI 2",
        timeRange: ranges[3],
        dialogue: `Chuyển sang ý cốt lõi thứ hai: ${b2}. Khi áp dụng đúng nguyên tắc này vào thực tế công việc hay đời sống, bạn sẽ thấy hiệu quả được cải thiện rõ rệt và bền vững hơn nhiều.${extraDepth}`,
        visualNote: "Minh họa rõ ràng ý số 2 theo đúng nhịp giọng đọc",
        imageId: pickImg(3),
        voice,
      },
      {
        id: "scene-5",
        label: "Ý CỐT LÕI 3 ĐẮT GIÁ",
        timeRange: ranges[4],
        dialogue: `Và bài học giá trị nhất nằm ở ý thứ ba: ${b3}. Đây chính là mảnh ghép quyết định giúp biến kiến thức thành kết quả cụ thể thay vì chỉ dừng lại ở lý thuyết.`,
        visualNote: "Khung hình nhấn mạnh bài học số 3 quan trọng nhất",
        imageId: pickImg(4),
        voice,
      },
      {
        id: "scene-6",
        label: "ỨNG DỤNG & LƯU LẠI",
        timeRange: ranges[5],
        dialogue: `Hãy bấm lưu ngay video ${safeDuration} giây này để xem lại bất cứ khi nào cần, và bình luận chủ đề hoặc đường link tiếp theo bạn muốn mình tóm tắt nhé!`,
        visualNote: "Kết thúc gọn gàng kêu gọi lưu và theo dõi kênh",
        imageId: pickImg(5),
        voice,
      },
    ];
  }

  if (format === "sales") {
    return [
      {
        id: "scene-1",
        label: "NỖI ĐAU KHÁCH HÀNG",
        timeRange: ranges[0],
        dialogue: `Bạn đang mất quá nhiều thời gian và chi phí tìm một giải pháp thật sự hiệu quả mà giá vẫn hợp lý? Dành đúng ${safeDuration} giây xem ngay ${product.name}!`,
        visualNote: "Mở đầu đánh thẳng vào vấn đề, ảnh sản phẩm nổi bật giữa khung hình",
        imageId: pickImg(0),
        voice,
      },
      {
        id: "scene-2",
        label: "HỆ QUẢ & NHU CẦU",
        timeRange: ranges[1],
        dialogue: `Rất nhiều khách hàng từng chia sẻ rằng họ đã mua thử không ít sản phẩm giá rẻ đại trà nhưng chỉ dùng vài hôm là xuống cấp, vừa tốn tiền thay mới lại vừa bực mình vì không giải quyết được nhu cầu thật sự.${extraDepth}`,
        visualNote: "Khung ảnh cận cảnh nhấn mạnh sự khác biệt về chất lượng",
        imageId: pickImg(1),
        voice,
      },
      {
        id: "scene-3",
        label: "GIẢI PHÁP KHÁC BIỆT",
        timeRange: ranges[2],
        dialogue: `Đó là lý do ${product.name} trở thành lựa chọn vượt trội ngay từ lần trải nghiệm đầu tiên nhờ ưu điểm nổi bật: ${b1}. Mọi chi tiết đều được hoàn thiện chỉn chu để phục vụ tốt nhất cho người dùng hằng ngày.`,
        visualNote: "Cận cảnh điểm khác biệt vượt trội của sản phẩm",
        imageId: pickImg(2),
        voice,
      },
      {
        id: "scene-4",
        label: "CHI TIẾT CÔNG NĂNG",
        timeRange: ranges[3],
        dialogue: `Chưa dừng lại ở đó, sản phẩm còn ghi điểm mạnh khi ${b2}; đồng thời ${b3}. Chỉ cần đầu tư một lần nhưng mang lại sự tiện lợi và bền bỉ trong thời gian dài.${extraDepth}`,
        visualNote: "Trình diễn cận cảnh công năng và độ bền thực tế",
        imageId: pickImg(3),
        voice,
      },
      {
        id: "scene-5",
        label: "BẰNG CHỨNG & CAM KẾT",
        timeRange: ranges[4],
        dialogue: `Minh chứng rõ nhất là hơn ${product.soldCount} khách hàng đã tin dùng và chấm mức đánh giá ${product.rating} sao, đi kèm chính sách kiểm tra hàng rõ ràng giúp bạn hoàn toàn an tâm khi đặt mua.`,
        visualNote: "Hiển thị lượt bán & điểm đánh giá uy tín từ khách hàng",
        imageId: pickImg(4),
        voice,
      },
      {
        id: "scene-6",
        label: "ƯU ĐÃI & CHỐT ĐƠN",
        timeRange: ranges[5],
        dialogue: `Ưu đãi đặc biệt hôm nay chỉ còn ${product.price || "mức giá cực tốt"}, số lượng suất giảm giá có hạn. Nhắn tin ngay hoặc bấm đặt hàng bên dưới để giữ suất giá tốt nhất nhé!`,
        visualNote: "Hiển thị giá ưu đãi nổi bật thúc đẩy chốt đơn ngay",
        imageId: pickImg(5),
        voice,
      },
    ];
  }

  if (format === "review") {
    return [
      {
        id: "scene-1",
        label: "MỞ HỘP & ẤN TƯỢNG",
        timeRange: ranges[0],
        dialogue: `Review thật lòng ${product.name} trong ${safeDuration} giây sau khi tự tay trải nghiệm trực tiếp: liệu có thật sự xứng đáng với mức giá ${product.price || "hiện tại"}?`,
        visualNote: "Mở hộp cận cảnh, chuyển động mượt tạo cảm giác chân thật",
        imageId: pickImg(0),
        voice,
      },
      {
        id: "scene-2",
        label: "THIẾT KẾ & HOÀN THIỆN",
        timeRange: ranges[1],
        dialogue: `Ấn tượng đầu tiên ngay khi mở hộp và cầm trên tay là độ hoàn thiện khá chỉn chu, không hề có cảm giác rẻ tiền: ${b1}. Tổng thể nhìn thực tế bên ngoài còn sắc nét hơn cả ảnh chụp.${extraDepth}`,
        visualNote: "Cận cảnh chất liệu, đường nét hoàn thiện thực tế",
        imageId: pickImg(1),
        voice,
      },
      {
        id: "scene-3",
        label: "TEST THỰC TẾ",
        timeRange: ranges[2],
        dialogue: `Khi đưa vào test trực tiếp trong sinh hoạt hằng ngày, mình đặc biệt hài lòng với trải nghiệm vận hành mượt mà: ${b2}. Cảm giác sử dụng thoải mái và đáp ứng tốt đúng như kỳ vọng ban đầu.`,
        visualNote: "Trình diễn trải nghiệm sử dụng trực tiếp trong đời sống",
        imageId: pickImg(2),
        voice,
      },
      {
        id: "scene-4",
        label: "ĐIỂM SÁNG VƯỢT TRỘI",
        timeRange: ranges[3],
        dialogue: `Điểm ăn tiền nhất khiến sản phẩm này nổi bật trong tầm giá chính là ${b3}. So với nhiều lựa chọn khác mình từng thử qua, đây thực sự là món đồ vừa bền đẹp vừa thực dụng.${extraDepth}`,
        visualNote: "Soi cận cảnh điểm sáng đáng tiền nhất của sản phẩm",
        imageId: pickImg(3),
        voice,
      },
      {
        id: "scene-5",
        label: "AI NÊN MUA & LƯU Ý",
        timeRange: ranges[4],
        dialogue: `Sản phẩm đã ghi nhận hơn ${product.soldCount} lượt mua cùng mức đánh giá ${product.rating} sao rất uy tín. Lưu ý nhỏ là bạn nhớ chọn đúng phân loại hoặc kích thước phù hợp để trải nghiệm hài lòng nhất nhé.`,
        visualNote: "Hiển thị điểm sao & lượt bán cùng lời khuyên khách quan",
        imageId: pickImg(4),
        voice,
      },
      {
        id: "scene-6",
        label: "CHẤM ĐIỂM & KẾT LUẬN",
        timeRange: ranges[5],
        dialogue: `Tổng kết mình đánh giá cực xứng đáng trải nghiệm ở mức giá ${product.price || "hời"}. Mình có ghim sẵn thông tin tham khảo chính hãng ngay bên dưới cho bạn nào đang tìm nhé!`,
        visualNote: "Hiển thị giá bán và kết luận khách quan đáng tin cậy",
        imageId: pickImg(5),
        voice,
      },
    ];
  }

  // Default: Affiliate (6 scenes, >= 60s)
  return [
    {
      id: "scene-1",
      label: "HOOK GIỮ CHÂN",
      timeRange: ranges[0],
      dialogue: `Đừng vội mua ${product.name.toLowerCase()} nếu bạn chưa xem hết ${safeDuration} giây đánh giá thật từ trải nghiệm trên tay này nhé!`,
      visualNote: "Mở đầu bằng góc toàn thân sắc nét, phụ đề vàng nổi bật",
      imageId: pickImg(0),
      voice,
    },
    {
      id: "scene-2",
      label: "NỖI LO MUA ONLINE",
      timeRange: ranges[1],
      dialogue: `Trước giờ săn đồ online giá tốt mình rất ngại cảnh nhận về không đúng mô tả, chất liệu kém dùng vài hôm là bỏ nên lần nào trước khi gắn giỏ hàng cho mọi người mình cũng phải kiểm tra thật kỹ.${extraDepth}`,
      visualNote: "Cận cảnh đường may và chất liệu để tăng độ tin cậy",
      imageId: pickImg(1),
      voice,
    },
    {
      id: "scene-3",
      label: "LỢI ÍCH 1 · TRẢI NGHIỆM THẬT",
      timeRange: ranges[2],
      dialogue: `Nhưng cầm thực tế ${product.name} trên tay thì bất ngờ thật sự: điểm cộng đầu tiên phải kể ngay đến ${b1}. Dùng trực tiếp hằng ngày cảm nhận rõ sự chỉn chu và tiện lợi ngay từ lần đầu.`,
      visualNote: "Khung ảnh cận cảnh điểm mạnh đầu tiên của sản phẩm",
      imageId: pickImg(2),
      voice,
    },
    {
      id: "scene-4",
      label: "LỢI ÍCH 2 · CHI TIẾT ĐÁNG TIỀN",
      timeRange: ranges[3],
      dialogue: `Tiếp theo là điểm mình thích mê ở chi tiết hoàn thiện: ${b2}. Cảm giác chắc chắn, dễ phối hợp và giữ phong độ rất tốt kể cả khi sử dụng thường xuyên mỗi ngày.${extraDepth}`,
      visualNote: "Chuyển cảnh góc ảnh khoe chất liệu và độ hoàn thiện",
      imageId: pickImg(3),
      voice,
    },
    {
      id: "scene-5",
      label: "LỢI ÍCH 3 + SOCIAL PROOF",
      timeRange: ranges[4],
      dialogue: `Đặc biệt nhất phải nhắc tới ${b3}. Không lạ gì khi sản phẩm đã bán hơn ${product.soldCount} lượt và đạt ${product.rating} sao đánh giá cực cao từ người mua thực tế!`,
      visualNote: "Hiển thị lợi ích thứ 3 kèm số liệu đã bán & điểm đánh giá sao",
      imageId: pickImg(4),
      voice,
    },
    {
      id: "scene-6",
      label: "CTA GIỎ HÀNG VÀNG",
      timeRange: ranges[5],
      dialogue: `Hiện giá đang sale chỉ còn ${product.price}, số lượng mã ưu đãi có hạn trong hôm nay. Bạn bấm ngay giỏ hàng màu vàng góc trái màn hình để chốt trước khi hết ưu đãi nhé!`,
      visualNote: "Chốt đơn cùng giỏ hàng vàng nổi bật góc trái",
      imageId: pickImg(5),
      voice,
    },
  ];
}

export const INITIAL_SAVED_VIDEOS: SavedVideo[] = [
  {
    id: "vid-demo-1",
    productName: DEFAULT_SCANNED_PRODUCT.name,
    price: DEFAULT_SCANNED_PRODUCT.price,
    thumbnailUrl: IMG_PANTS_MAIN,
    thumbnailVariant: "fashion",
    createdAt: "15/12/2026 · 09:42",
    status: "Đã Đăng",
    style: "affiliate",
    duration: 60,
    aspectRatio: "9:16",
    tone: "Chân Thật - Gần Gũi",
    bgmMood: "upbeat",
    captionStyle: "highlight",
    avatarName: "Linh Anh",
    voice: "Giọng Nữ Miền Bắc",
    scenes: buildDefaultScenes(DEFAULT_SCANNED_PRODUCT, "Giọng Nữ Miền Bắc", 60, "affiliate"),
    caption:
      "Quần Ống Rộng Nữ Cạp Cao giá chỉ 30.000đ đang làm mưa làm gió Shopee!\n- Cạp cao hack chân dài, che bụng dưới\n- Vải tuyết mưa mềm rủ không nhăn\n- Hơn 75,4k lượt bán, 4.8 sao\nBấm ngay giỏ hàng góc trái trước khi hết size nhé!",
    hashtags: ["#vidsale", "#affiliate", "#review", "#shopee", "#xuhuong", "#kiemtienonline"],
    productSnapshot: DEFAULT_SCANNED_PRODUCT,
  },
  {
    id: "vid-demo-2",
    productName: "Son Kem Lì Mịn Môi Không Khô Bảng Màu MLBB",
    price: "89.000đ",
    thumbnailVariant: "beauty",
    createdAt: "14/12/2026 · 20:15",
    status: "Đã Tải Xuống",
    style: "review",
    duration: 60,
    aspectRatio: "9:16",
    tone: "Hài Hước",
    bgmMood: "chill",
    captionStyle: "highlight",
    avatarName: "Phương Chi",
    voice: "Giọng Nữ Miền Nam",
    scenes: buildDefaultScenes(
      {
        ...DEFAULT_SCANNED_PRODUCT,
        id: "prod-lip-02",
        name: "Son Kem Lì Mịn Môi Không Khô Bảng Màu MLBB",
        price: "89.000đ",
        originalPrice: "165.000đ",
        soldCount: "92,1k",
        rating: "4.9",
        reviewCount: "19,4k",
        benefits: [
          "Chất son nhung mịn che rãnh môi cực tự nhiên",
          "Tông đỏ đất tôn da trắng răng ngay cả mặt mộc",
          "Giữ màu 6-8 tiếng, giá sale chỉ 89.000đ",
        ],
      },
      "Giọng Nữ Miền Nam",
      60,
      "review"
    ),
    caption:
      "Review thật 60s thỏi son kem lì 89k bán hơn 92,1k cây!\n- Chất nhung mịn không khô môi\n- Màu MLBB cực tôn da\n- Đánh giá 4.9 sao\nChốt nhanh ở giỏ hàng góc trái nha!",
    hashtags: ["#vidsale", "#affiliate", "#review", "#shopee", "#xuhuong", "#kiemtienonline"],
    productSnapshot: DEFAULT_SCANNED_PRODUCT,
  },
];
