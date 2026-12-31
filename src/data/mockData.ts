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
      selected: false,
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
    tag: "Affiliate Giỏ Hàng",
    title: "Hook 3 giây giữ chân KOC",
    hookText:
      "Đừng mua [Tên sản phẩm] nếu bạn chưa xem hết 3 điểm thật trong 30 giây này!",
    scenes: [
      {
        label: "HOOK",
        timeRange: "0-3s",
        dialogue:
          "Đừng mua [Tên sản phẩm] nếu bạn chưa xem hết 3 điểm thật trong 30 giây này!",
        visualNote: "Cận cảnh sản phẩm chuyển động zoom nhẹ + phụ đề vàng nổi bật",
      },
      {
        label: "VẤN ĐỀ",
        timeRange: "3-10s",
        dialogue:
          "Trước đây mua đồ online mình rất sợ hình một đằng hàng một nẻo, dùng vài hôm là xuống cấp nên lần này kiểm tra cực kỹ.",
        visualNote: "Chuyển cảnh ảnh chi tiết chất liệu và hoàn thiện thực tế",
      },
      {
        label: "3 LỢI ÍCH + BẰNG CHỨNG",
        timeRange: "10-25s",
        dialogue:
          "Nhưng cầm [Tên sản phẩm] trên tay thì bất ngờ thật sự: thiết kế đẹp chuẩn form, chất liệu bền mát, dùng cực tiện hằng ngày. Đã bán hàng chục nghìn lượt với đánh giá gần tuyệt đối!",
        visualNote: "Lướt lần lượt 3 góc ảnh đẹp nhất kèm số lượt bán và điểm sao",
      },
      {
        label: "CTA GIỎ HÀNG",
        timeRange: "25-30s",
        dialogue:
          "Deal ưu đãi đang còn số lượng ít, bấm ngay giỏ hàng màu vàng góc trái màn hình để chốt trước khi hết mã nhé!",
        visualNote: "Hiển thị giá sale nổi bật cạnh giỏ hàng góc trái",
      },
    ],
    caption:
      "Review nhanh [Tên sản phẩm] đang cháy hàng trên sàn!\n- Thiết kế chuẩn đẹp, hoàn thiện chắc chắn\n- Trải nghiệm thực tế đúng như mô tả\n- Giá ưu đãi cực hời hôm nay\nBấm giỏ hàng góc trái để đặt ngay!",
  },
  {
    id: "tpl-news-flash",
    format: "news",
    tag: "Bản Tin Nhanh 60s",
    title: "Điểm tin thời sự 5W1H",
    hookText:
      "Tin nóng vừa cập nhật: [Tên sản phẩm] đang tạo ra thay đổi lớn khiến ai cũng phải chú ý!",
    scenes: [
      {
        label: "TIÊU ĐIỂM",
        timeRange: "0-4s",
        dialogue:
          "Tin nóng vừa cập nhật: [Tên sản phẩm] đang trở thành tâm điểm chú ý với nhiều thay đổi đáng kể trong hôm nay.",
        visualNote: "Thanh tiêu đề bản tin sắc nét cùng ảnh hiện trường / chủ đề chính",
      },
      {
        label: "DIỄN BIẾN 5W1H",
        timeRange: "4-12s",
        dialogue:
          "Theo thông tin mới ghi nhận, sự việc bắt đầu thu hút làn sóng quan tâm mạnh mẽ nhờ các con số và chính sách cập nhật trực tiếp ảnh hưởng tới người dùng.",
        visualNote: "Chuyển sang góc ảnh cận cảnh bối cảnh và dữ kiện chính",
      },
      {
        label: "TÁC ĐỘNG THỰC TẾ",
        timeRange: "12-25s",
        dialogue:
          "Giới chuyên gia nhận định đây là bước ngoặt quan trọng: giúp tối ưu hiệu quả rõ rệt, mở ra cơ hội mới nhưng cũng đặt ra tiêu chuẩn cao hơn trong thời gian tới.",
        visualNote: "Minh họa tác động đa chiều kèm phụ đề bản tin rõ ràng",
      },
      {
        label: "KẾT LUẬN & THẢO LUẬN",
        timeRange: "25-30s",
        dialogue:
          "Bạn đánh giá thế nào về diễn biến này? Để lại ý kiến ở phần bình luận và bấm theo dõi kênh để cập nhật tin nhanh mỗi ngày!",
        visualNote: "Tổng kết điểm tin và kêu gọi bình luận theo dõi kênh",
      },
    ],
    caption:
      "Điểm tin nhanh: [Tên sản phẩm]\n- Diễn biến mới nhất theo chuẩn 5W1H\n- Tác động trực tiếp đến người dùng\n- Bạn nghĩ sao về thông tin này? Bình luận ngay bên dưới!",
  },
  {
    id: "tpl-summary-yt",
    format: "summary",
    tag: "Tóm Tắt 3 Ý Cốt Lõi",
    title: "Cô đọng YouTube / Blog",
    hookText:
      "Mình đã xem hết nội dung về [Tên sản phẩm] và rút gọn đúng 3 ý đắt giá nhất cho bạn trong 30 giây!",
    scenes: [
      {
        label: "LUẬN ĐIỂM CHÍNH",
        timeRange: "0-4s",
        dialogue:
          "Tiết kiệm ngay 20 phút đọc và xem: đây là 3 ý đắt giá nhất từ chủ đề [Tên sản phẩm] bạn cần nắm ngay hôm nay.",
        visualNote: "Ảnh chủ đề sắc nét kèm chỉ mục điểm tóm tắt",
      },
      {
        label: "Ý CỐT LÕI 1",
        timeRange: "4-11s",
        dialogue:
          "Điểm đầu tiên cần nhớ là tư duy tập trung vào giá trị cốt lõi thay vì chạy theo số lượng dàn trải không hiệu quả.",
        visualNote: "Chuyển cảnh ảnh minh họa ý 1 rõ ràng",
      },
      {
        label: "Ý CỐT LÕI 2 & 3",
        timeRange: "11-24s",
        dialogue:
          "Thứ hai, hãy chuẩn hóa quy trình thành từng bước nhỏ để đo lường được ngay. Và thứ ba — điểm quan trọng nhất — là duy trì sự đều đặn mỗi ngày để tạo sức bật dài hạn.",
        visualNote: "Lần lượt minh họa ý 2 và ý 3 với nhịp chuyển cảnh mượt",
      },
      {
        label: "ỨNG DỤNG & LƯU LẠI",
        timeRange: "24-30s",
        dialogue:
          "Lưu ngay video này để xem lại khi cần, và bình luận chủ đề tiếp theo bạn muốn mình tóm tắt nhanh nhé!",
        visualNote: "Màn hình tổng kết kêu gọi lưu video và theo dõi",
      },
    ],
    caption:
      "Tóm tắt siêu gọn trong 30 giây: [Tên sản phẩm]\n1. Nắm đúng tư duy cốt lõi\n2. Chuẩn hóa từng bước thực hành\n3. Duy trì đều đặn để tạo kết quả\nLưu lại để áp dụng ngay hôm nay!",
  },
  {
    id: "tpl-sales-pas",
    format: "sales",
    tag: "Bán Hàng PAS / AIDA",
    title: "Chốt đơn chuyển đổi cao",
    hookText:
      "Nếu bạn vẫn đang mất thời gian vì vấn đề cũ, [Tên sản phẩm] chính là giải pháp giúp xử lý gọn trong 1 phút!",
    scenes: [
      {
        label: "NỖI ĐAU KHÁCH HÀNG",
        timeRange: "0-4s",
        dialogue:
          "Có phải bạn từng tốn rất nhiều tiền mua đủ loại giải pháp nhưng vẫn không giải quyết triệt để được vấn đề hằng ngày?",
        visualNote: "Mở đầu mạnh mẽ, khung ảnh sản phẩm sắc nét nổi bật",
      },
      {
        label: "GIẢI PHÁP KHÁC BIỆT",
        timeRange: "4-12s",
        dialogue:
          "Đó là lý do [Tên sản phẩm] được thiết kế tối ưu từ chi tiết nhỏ nhất: giải quyết thẳng gốc rễ vấn đề, thao tác đơn giản ai cũng dùng hiệu quả ngay lần đầu.",
        visualNote: "Cận cảnh công năng và chi tiết hoàn thiện cao cấp",
      },
      {
        label: "ƯU ĐÃI & CAM KẾT",
        timeRange: "12-24s",
        dialogue:
          "Không chỉ bền đẹp vượt trội, sản phẩm còn đi kèm chính sách đổi trả minh bạch và mức giá ưu đãi cực tốt dành riêng cho khách đặt trong hôm nay.",
        visualNote: "Hiển thị bằng chứng khách hàng hài lòng & giá ưu đãi",
      },
      {
        label: "CHỐT ĐƠN NGAY",
        timeRange: "24-30s",
        dialogue:
          "Số lượng ưu đãi hôm nay có hạn. Nhắn tin ngay hoặc bấm đặt hàng bên dưới để giữ suất giá tốt nhất nhé!",
        visualNote: "Giá ưu đãi nổi bật + kêu gọi hành động rõ ràng",
      },
    ],
    caption:
      "Giải pháp tối ưu cho bạn: [Tên sản phẩm]\n- Xử lý nhanh gọn vấn đề hằng ngày\n- Chất lượng bền bỉ, bảo hành rõ ràng\n- Ưu đãi đặc biệt trong hôm nay\nInbox hoặc bấm đặt hàng ngay bên dưới!",
  },
  {
    id: "tpl-review-honest",
    format: "review",
    tag: "Review Thực Tế",
    title: "Đánh giá có tâm, tăng tin cậy",
    hookText:
      "Trải nghiệm thật [Tên sản phẩm] sau 7 ngày dùng: điều gì khen và điều gì cần lưu ý?",
    scenes: [
      {
        label: "MỞ HỘP & ẤN TƯỢNG",
        timeRange: "0-4s",
        dialogue:
          "Mình vừa tự tay trải nghiệm [Tên sản phẩm] suốt 7 ngày qua — và đây là đánh giá thật lòng không tâng bốc!",
        visualNote: "Cầm sản phẩm thực tế, chuyển động zoom mượt mà",
      },
      {
        label: "TEST THỰC TẾ",
        timeRange: "4-12s",
        dialogue:
          "Điểm cộng đầu tiên ngay khi mở hộp là độ hoàn thiện rất chỉn chu, cảm giác cầm nắm chắc chắn và vận hành mượt hơn mong đợi trong tầm giá.",
        visualNote: "Cận cảnh góc chi tiết kiểm chứng chất liệu",
      },
      {
        label: "ƯU ĐIỂM & AI NÊN MUA",
        timeRange: "12-24s",
        dialogue:
          "Dùng thực tế thấy cực hợp cho những bạn cần sự gọn gàng, hiệu quả và tiết kiệm. Lưu ý nhỏ là nhớ chọn đúng phân loại phù hợp nhu cầu để dùng sướng nhất nhé.",
        visualNote: "Trình diễn trải nghiệm thực tế kèm điểm đánh giá cao",
      },
      {
        label: "KẾT LUẬN",
        timeRange: "24-30s",
        dialogue:
          "Chấm tổng thể 9 trên 10 điểm trong tầm giá này! Mình để sẵn thông tin tham khảo bên dưới cho bạn nào đang tìm nhé.",
        visualNote: "Tổng kết mức giá và lời khuyên mua sắm chân thành",
      },
    ],
    caption:
      "Review thật lòng sau 7 ngày dùng [Tên sản phẩm]\n- Hoàn thiện tốt, dùng mượt trong tầm giá\n- Phù hợp nhu cầu sử dụng hằng ngày\n- Tổng điểm: 9/10 đáng trải nghiệm!\nXem chi tiết ngay bên dưới nhé.",
  },
];

export const IDEA_PRODUCTS: IdeaProduct[] = [
  {
    id: "idea-news-1",
    name: "AI Tạo Sinh Bùng Nổ Trong Thương Mại Điện Tử Việt Nam 2026",
    category: "Tin Tức",
    format: "news",
    sourcePlatform: "web",
    price: "Điểm tin 45s",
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
    price: "Tóm tắt 45s",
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
  duration: 30 | 45 | 60 = 30,
  style: VideoStyleType = product.recommendedFormat || "affiliate"
): ScriptScene[] {
  const ranges =
    duration === 45
      ? ["0-4s", "4-14s", "14-37s", "37-45s"]
      : duration === 60
        ? ["0-5s", "5-18s", "18-50s", "50-60s"]
        : ["0-3s", "3-10s", "10-25s", "25-30s"];

  const selectedImgs = product.images.filter((img) => img.selected);
  const pickImg = (idx: number) =>
    selectedImgs[idx % Math.max(selectedImgs.length, 1)]?.id || product.images[0]?.id || "img-1";

  const format = normalizeVideoFormat(style);
  const b1 = product.benefits[0]?.trim() || "Điểm nổi bật thứ nhất rất đáng chú ý";
  const b2 = product.benefits[1]?.trim() || "Chi tiết quan trọng tiếp theo tạo sự khác biệt";
  const b3 = product.benefits[2]?.trim() || "Lợi ích cốt lõi mang lại giá trị rõ rệt";

  if (format === "news") {
    return [
      {
        id: "scene-1",
        label: "TIÊU ĐIỂM NÓNG",
        timeRange: ranges[0],
        dialogue: `Tin đáng chú ý hôm nay: ${product.name} đang thu hút sự quan tâm lớn của cộng đồng!`,
        visualNote: "Khung hình tin tức sắc nét kèm thanh tiêu đề thời sự nổi bật",
        imageId: pickImg(0),
        voice,
      },
      {
        id: "scene-2",
        label: "DIỄN BIẾN 5W1H",
        timeRange: ranges[1],
        dialogue:
          product.description?.trim() ||
          `Theo thông tin mới cập nhật, ${product.name} ghi nhận nhiều diễn biến đáng chú ý ảnh hưởng trực tiếp tới người dùng.`,
        visualNote: "Ảnh bối cảnh sự việc, chuyển động mượt tăng nhịp bản tin",
        imageId: pickImg(1),
        voice,
      },
      {
        id: "scene-3",
        label: "TÁC ĐỘNG & BỐI CẢNH",
        timeRange: ranges[2],
        dialogue: `Cụ thể có 3 điểm chính cần nắm: thứ nhất, ${b1}; thứ hai, ${b2}; và quan trọng nhất, ${b3}.`,
        visualNote: "Lần lượt minh họa 3 dữ kiện chính kèm phụ đề bản tin sắc gọn",
        imageId: pickImg(2),
        voice,
      },
      {
        id: "scene-4",
        label: "GÓC NHÌN & BÌNH LUẬN",
        timeRange: ranges[3],
        dialogue: `Bạn nhìn nhận thế nào về thông tin này? Hãy để lại bình luận phía dưới và theo dõi kênh để cập nhật điểm tin nhanh mỗi ngày!`,
        visualNote: "Tổng kết bản tin và kêu gọi bình luận tương tác",
        imageId: pickImg(3),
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
        dialogue: `Tóm tắt trọn vẹn "${product.name}" chỉ trong ${duration} giây với 3 ý đắt giá nhất!`,
        visualNote: "Ảnh chủ đề sắc nét kèm chỉ mục tóm tắt 3 điểm",
        imageId: pickImg(0),
        voice,
      },
      {
        id: "scene-2",
        label: "Ý CỐT LÕI 1",
        timeRange: ranges[1],
        dialogue: `Điểm đầu tiên bạn cần nắm rõ: ${b1}. Đây là nền tảng giúp hiểu nhanh toàn bộ vấn đề mà không mất hàng chục phút.`,
        visualNote: "Chuyển cảnh góc hình minh họa ý cốt lõi số 1",
        imageId: pickImg(1),
        voice,
      },
      {
        id: "scene-3",
        label: "Ý CỐT LÕI 2 & 3",
        timeRange: ranges[2],
        dialogue: `Tiếp theo, ý thứ hai là ${b2}. Và bài học giá trị nhất ở ý thứ ba: ${b3}.`,
        visualNote: "Minh họa rõ ràng ý số 2 và số 3 theo đúng nhịp giọng đọc",
        imageId: pickImg(2),
        voice,
      },
      {
        id: "scene-4",
        label: "ỨNG DỤNG & LƯU LẠI",
        timeRange: ranges[3],
        dialogue: `Lưu ngay video này để xem lại khi cần, và bình luận link hoặc chủ đề bạn muốn mình tóm tắt tiếp theo nhé!`,
        visualNote: "Kết thúc gọn gàng kêu gọi lưu và theo dõi kênh",
        imageId: pickImg(3),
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
        dialogue: `Bạn đang mất thời gian tìm giải pháp chất lượng nhưng giá vẫn phải hợp lý? Xem ngay ${product.name}!`,
        visualNote: "Mở đầu đánh thẳng vào vấn đề, ảnh sản phẩm nổi bật giữa khung hình",
        imageId: pickImg(0),
        voice,
      },
      {
        id: "scene-2",
        label: "GIẢI PHÁP KHÁC BIỆT",
        timeRange: ranges[1],
        dialogue: `Khác với các lựa chọn đại trà dễ hỏng, ${product.name} nổi bật ngay nhờ ${b1}.`,
        visualNote: "Cận cảnh điểm khác biệt vượt trội của sản phẩm",
        imageId: pickImg(1),
        voice,
      },
      {
        id: "scene-3",
        label: "ƯU ĐÃI & CAM KẾT",
        timeRange: ranges[2],
        dialogue: `Không chỉ vậy, ${b2}; đồng thời ${b3}. Hơn ${product.soldCount} khách hàng đã tin dùng và đánh giá ${product.rating} sao!`,
        visualNote: "Trình diễn lợi ích kèm bằng chứng tin cậy từ khách hàng",
        imageId: pickImg(2),
        voice,
      },
      {
        id: "scene-4",
        label: "CHỐT ĐƠN NGAY",
        timeRange: ranges[3],
        dialogue: `Ưu đãi hôm nay chỉ ${product.price || "giá cực tốt"}, số lượng có hạn. Bấm đặt hàng hoặc nhắn tin ngay để giữ suất ưu đãi nhé!`,
        visualNote: "Hiển thị giá ưu đãi nổi bật thúc đẩy chốt đơn ngay",
        imageId: pickImg(3),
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
        dialogue: `Review thật lòng ${product.name} sau khi trải nghiệm trực tiếp: liệu có xứng đáng với tầm giá ${product.price || "hiện tại"}?`,
        visualNote: "Mở hộp cận cảnh, chuyển động mượt tạo cảm giác chân thật",
        imageId: pickImg(0),
        voice,
      },
      {
        id: "scene-2",
        label: "TEST THỰC TẾ",
        timeRange: ranges[1],
        dialogue: `Cảm nhận đầu tiên khi cầm trên tay là độ hoàn thiện rất ổn áp: ${b1}.`,
        visualNote: "Cận cảnh chất liệu, chi tiết sử dụng thực tế",
        imageId: pickImg(1),
        voice,
      },
      {
        id: "scene-3",
        label: "ƯU ĐIỂM & AI NÊN MUA",
        timeRange: ranges[2],
        dialogue: `Dùng thực tế ghi nhận thêm 2 điểm sáng: ${b2}; đặc biệt ${b3}. Rất hợp cho bạn nào thích sự bền đẹp và thực dụng.`,
        visualNote: "Soi rõ ưu điểm và đối tượng sử dụng phù hợp nhất",
        imageId: pickImg(2),
        voice,
      },
      {
        id: "scene-4",
        label: "KẾT LUẬN MUA",
        timeRange: ranges[3],
        dialogue: `Tổng kết cực xứng đáng trải nghiệm với mức giá ${product.price || "hời"}, hơn ${product.soldCount} lượt mua đạt ${product.rating} sao. Xem ngay thông tin mình ghim bên dưới nhé!`,
        visualNote: "Hiển thị giá bán và kết luận khách quan đáng tin cậy",
        imageId: pickImg(3),
        voice,
      },
    ];
  }

  // Default: Affiliate
  return [
    {
      id: "scene-1",
      label: "HOOK",
      timeRange: ranges[0],
      dialogue: `Đừng mua ${product.name.toLowerCase()} nếu bạn chưa xem hết ${duration} giây này!`,
      visualNote: "Mở đầu bằng góc toàn thân sắc nét, phụ đề vàng nổi bật",
      imageId: pickImg(0),
      voice,
    },
    {
      id: "scene-2",
      label: "VẤN ĐỀ",
      timeRange: ranges[1],
      dialogue:
        "Trước giờ mua đồ online giá tốt mình hay sợ nhận về không đúng mô tả, dùng vài bữa là chán nên lần này phải soi cực kỹ.",
      visualNote: "Cận cảnh đường may và chất liệu để tăng độ tin cậy",
      imageId: pickImg(1),
      voice,
    },
    {
      id: "scene-3",
      label: "3 LỢI ÍCH + BẰNG CHỨNG",
      timeRange: ranges[2],
      dialogue: `Nhưng thử em ${product.name} này bất ngờ thật sự: ${b1}; ${b2}; đặc biệt ${b3}. Đã bán hơn ${product.soldCount} lượt và đạt ${product.rating} sao đánh giá rồi nha!`,
      visualNote: "Hiển thị lần lượt 3 lợi ích + số liệu đã bán & đánh giá",
      imageId: pickImg(2),
      voice,
    },
    {
      id: "scene-4",
      label: "CTA GIỎ HÀNG",
      timeRange: ranges[3],
      dialogue: `Giá đang sale chỉ ${product.price}, số lượng ưu đãi có hạn. Bấm ngay giỏ hàng màu vàng góc trái màn hình để chốt kẻo hết ưu đãi nhé!`,
      visualNote: "Chốt đơn cùng giỏ hàng vàng nổi bật góc trái",
      imageId: pickImg(3),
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
    duration: 30,
    aspectRatio: "9:16",
    tone: "Chân Thật - Gần Gũi",
    bgmMood: "upbeat",
    captionStyle: "highlight",
    avatarName: "Linh Anh",
    voice: "Giọng Nữ Miền Bắc",
    scenes: buildDefaultScenes(DEFAULT_SCANNED_PRODUCT, "Giọng Nữ Miền Bắc", 30, "affiliate"),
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
    duration: 30,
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
      30,
      "review"
    ),
    caption:
      "Review thật thỏi son kem lì 89k bán hơn 92,1k cây!\n- Chất nhung mịn không khô môi\n- Màu MLBB cực tôn da\n- Đánh giá 4.9 sao\nChốt nhanh ở giỏ hàng góc trái nha!",
    hashtags: ["#vidsale", "#affiliate", "#review", "#shopee", "#xuhuong", "#kiemtienonline"],
    productSnapshot: DEFAULT_SCANNED_PRODUCT,
  },
];
