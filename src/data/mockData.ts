import type {
  AIAvatar,
  AdTemplateHook,
  DashboardDayMetric,
  IdeaProduct,
  ProductInfo,
  SavedVideo,
  ScriptScene,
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

export const DEFAULT_SCANNED_PRODUCT: ProductInfo = {
  id: "prod-wide-pants-01",
  link: "https://shopee.vn/quan-ong-rong-nu-ong-suong-cap-cao-hack-dang-i.8829104.19283746",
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
    description: "Sang trọng, thanh lịch",
    voice: "Giọng Nữ Miền Bắc",
    imageUrl: IMG_AVATAR_MINH_ANH,
  },
  {
    id: "avatar-thao-nguyen",
    name: "Thảo Nguyên",
    age: 22,
    gender: "Nữ",
    description: "Gần gũi, thật thà",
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
    description: "Nam tính, mạnh mẽ",
    voice: "Giọng Nam Miền Bắc",
    imageUrl: IMG_AVATAR_QUOC_BAO,
  },
  {
    id: "avatar-duc-huy",
    name: "Đức Huy",
    age: 30,
    gender: "Nam",
    description: "Chuyên gia, đáng tin",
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
    description: "Gen Z, hài hước",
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
    id: "tpl-shock",
    tag: "Hook Sốc",
    title: "100% AI không lộ mặt",
    hookText:
      "Video Affiliate này mình không hề quay, không hề thu âm, AI làm hết 100%!",
    scenes: [
      {
        label: "HOOK",
        timeRange: "0-3s",
        dialogue:
          "Video Affiliate này mình không hề quay, không hề thu âm, AI làm hết 100%!",
        visualNote: "Cận cảnh sản phẩm chuyển động zoom nhẹ + phụ đề to nổi bật",
      },
      {
        label: "VẤN ĐỀ",
        timeRange: "3-10s",
        dialogue:
          "Trước đây cứ muốn làm review kiếm thêm là ngại đứng trước ống kính, ngồi edit 2 tiếng mà vẫn chẳng ai xem.",
        visualNote: "Chuyển cảnh ảnh chi tiết sản phẩm kèm so sánh thực tế",
      },
      {
        label: "GIẢI PHÁP + 3 LỢI ÍCH",
        timeRange: "10-25s",
        dialogue:
          "Từ ngày dùng [Tên sản phẩm] giá chỉ 30.000đ, cạp cao hack dáng, vải tuyết mưa mềm mát mà lại cực dễ phối đồ. Hơn 75,4k lượt bán và 4.8 sao đánh giá thực tế rồi đó!",
        visualNote: "Lướt lần lượt 3 góc ảnh đẹp nhất của sản phẩm kèm thông số đã bán",
      },
      {
        label: "CTA",
        timeRange: "25-30s",
        dialogue:
          "Deal hời chỉ còn số lượng ít, bấm ngay giỏ hàng màu vàng góc trái màn hình để chốt trước khi hết size nha!",
        visualNote: "Mũi tên chỉ vào giỏ hàng vàng nhấp nháy góc trái dưới",
      },
    ],
    caption:
      "Không lộ mặt vẫn chốt đơn đều tay với Quần Ống Rộng Nữ Cạp Cao chỉ 30k!\n- Cạp cao hack dáng cực đỉnh\n- Vải tuyết mưa mềm rủ không nhăn\n- Dễ phối đồ đi làm đi chơi\nBấm giỏ hàng góc trái kẻo hết ưu đãi hôm nay!",
  },
  {
    id: "tpl-question",
    tag: "Hook Hỏi Ngược",
    title: "Hỏi thẳng thu nhập 3 phút",
    hookText:
      "Bạn có biết 1 video Affiliate 30 giây này kiếm được bao nhiêu không? Mình làm nó trong 3 phút.",
    scenes: [
      {
        label: "HOOK",
        timeRange: "0-3s",
        dialogue:
          "Bạn có biết 1 video Affiliate 30 giây này kiếm được bao nhiêu không? Mình làm nó trong 3 phút.",
        visualNote: "Mở đầu bằng ảnh sản phẩm nổi bật + hiệu ứng chữ bật nhịp",
      },
      {
        label: "VẤN ĐỀ",
        timeRange: "3-10s",
        dialogue:
          "Nhiều bạn tưởng phải mua máy quay đắt tiền, học dựng video cả tháng mới gắn được giỏ hàng bán ra đơn.",
        visualNote: "Hiển thị ảnh cận cảnh chi tiết đường may và chất liệu",
      },
      {
        label: "GIẢI PHÁP + 3 LỢI ÍCH",
        timeRange: "10-25s",
        dialogue:
          "Bí quyết là chọn đúng sản phẩm quốc dân như em [Tên sản phẩm] này: giá mềm 30k, form cạp cao tôn eo, vải mát nhẹ không xù, đã bán hơn 75,4k chiếc với 4.8 sao.",
        visualNote: "Trình diễn ảnh phối đồ thực tế ngoài trời + đánh giá 4.8 sao",
      },
      {
        label: "CTA",
        timeRange: "25-30s",
        dialogue:
          "Ai đang tìm quần đẹp giá sinh viên thì nhấp ngay giỏ hàng vàng góc trái để săn mã freeship ngay hôm nay nhé!",
        visualNote: "Hiển thị giá sale nổi bật cạnh nút giỏ hàng góc trái",
      },
    ],
    caption:
      "3 phút ra ngay 1 video gắn giỏ hàng cực cuốn! Em Quần Ống Rộng Cạp Cao đang sale sập sàn chỉ 30.000đ.\n- Hack chân dài, giấu bụng tốt\n- Vải rủ nhẹ, giặt không xù\n- Hơn 75,4k lượt mua 4.8 sao\nChốt nhanh trong giỏ hàng góc trái!",
  },
  {
    id: "tpl-pain",
    tag: "Hook Nỗi Đau",
    title: "Cảnh báo đỡ tốn học phí",
    hookText:
      "Đừng mua khóa học Affiliate 5 triệu nếu bạn chưa xem video này, phí tiền!",
    scenes: [
      {
        label: "HOOK",
        timeRange: "0-3s",
        dialogue:
          "Đừng mua khóa học Affiliate 5 triệu nếu bạn chưa xem video này, phí tiền!",
        visualNote: "Góc ảnh mạnh mẽ, chữ trắng nền tím nổi bật giữa khung hình",
      },
      {
        label: "VẤN ĐỀ",
        timeRange: "3-10s",
        dialogue:
          "Người mới hay bị rối ở bước viết kịch bản, ngại nói trước camera nên mua khóa học xong vẫn bỏ xó không ra nổi 1 clip.",
        visualNote: "Chuyển sang ảnh cận chất vải và bảng màu đa dạng",
      },
      {
        label: "GIẢI PHÁP + 3 LỢI ÍCH",
        timeRange: "10-25s",
        dialogue:
          "Chỉ cần chọn sản phẩm dễ chốt như [Tên sản phẩm]: cạp cao tôn dáng, vải tuyết mưa mềm mịn, giá chỉ 30.000đ với hơn 75,4k đơn đã giao và 4.8 sao đánh giá tốt.",
        visualNote: "Lướt nhanh 3 lợi ích sản phẩm kèm ảnh mặc lên dáng",
      },
      {
        label: "CTA",
        timeRange: "25-30s",
        dialogue:
          "Bấm vào giỏ hàng góc trái kiểm tra xem còn màu đen và kem không nha, mã giảm giá hết nhanh lắm đó!",
        visualNote: "Nhấn mạnh giỏ hàng màu vàng góc trái",
      },
    ],
    caption:
      "Xem xong video này tiết kiệm ngay khối thời gian! Quần Ống Rộng Nữ Cạp Cao giá chỉ 30k:\n- Form đứng che khuyết điểm\n- Chất vải thoáng mát mặc quanh năm\n- Hơn 12,3k đánh giá 4.8 sao\nNhấn giỏ hàng góc trái xem ngay!",
  },
  {
    id: "tpl-result",
    tag: "Hook Kết Quả",
    title: "0 đồng quay dựng ra 47 đơn",
    hookText:
      "Đây là video mình làm bằng VidSale, 0 đồng quay dựng, nhưng ra 47 đơn Shopee.",
    scenes: [
      {
        label: "HOOK",
        timeRange: "0-3s",
        dialogue:
          "Đây là video mình làm bằng VidSale, 0 đồng quay dựng, nhưng ra 47 đơn Shopee.",
        visualNote: "Ảnh sản phẩm toàn thân kèm hiệu ứng chữ kết quả ấn tượng",
      },
      {
        label: "VẤN ĐỀ",
        timeRange: "3-10s",
        dialogue:
          "Mỗi ngày đi làm về đã mệt, lấy đâu ra thời gian set đèn quay phim hay thu âm đi thu âm lại từng câu.",
        visualNote: "Ảnh cận cảnh đường xếp ly cạp cao tinh tế",
      },
      {
        label: "GIẢI PHÁP + 3 LỢI ÍCH",
        timeRange: "10-25s",
        dialogue:
          "Mình dán link [Tên sản phẩm] vào là có ngay clip review cực mượt: giá 30k siêu hời, cạp cao kéo dài chân, vải mát không nhăn, đã có 75,4k người mua khen 4.8 sao.",
        visualNote: "Hiển thị liên hoàn ảnh street style và bảng màu",
      },
      {
        label: "CTA",
        timeRange: "25-30s",
        dialogue:
          "Mình ghim đúng link shop chính hãng ngay giỏ hàng vàng góc trái, bạn bấm vào tham khảo trước khi hết sale nhé!",
        visualNote: "Khung giá 30.000đ nổi bật cạnh giỏ hàng góc trái",
      },
    ],
    caption:
      "0 đồng quay dựng vẫn có video review siêu nét! Quần Ống Rộng Cạp Cao đang giảm từ 89k xuống chỉ 30k.\n- Tôn eo, hack chân dài\n- Vải tuyết mưa mềm rủ\n- 75,4k lượt bán, 4.8 sao\nLink shop uy tín ngay giỏ hàng góc trái!",
  },
  {
    id: "tpl-secret",
    tag: "Hook Bí Mật",
    title: "3 phút có video gắn giỏ hàng",
    hookText:
      "Người ta giấu bạn cách này: Dán link Shopee vào VidSale, 3 phút sau có video gắn giỏ hàng.",
    scenes: [
      {
        label: "HOOK",
        timeRange: "0-3s",
        dialogue:
          "Người ta giấu bạn cách này: Dán link Shopee vào VidSale, 3 phút sau có video gắn giỏ hàng.",
        visualNote: "Hiệu ứng chuyển cảnh nhanh như TikTok xu hướng",
      },
      {
        label: "VẤN ĐỀ",
        timeRange: "3-10s",
        dialogue:
          "Nhiều người làm Affiliate đăng cả chục clip vẫn lẹt đẹt vài trăm view vì mở đầu quá dài dòng, không giữ chân được người xem.",
        visualNote: "Cận cảnh form quần khi di chuyển ngoài trời",
      },
      {
        label: "GIẢI PHÁP + 3 LỢI ÍCH",
        timeRange: "10-25s",
        dialogue:
          "Thử ngay công thức 4 cảnh với [Tên sản phẩm]: cạp cao ôm eo, chất vải rủ mịn không xù, giá chỉ 30.000đ mà lượng bán đã chạm mốc 75,4k cùng 4.8 sao uy tín.",
        visualNote: "Zoom cận 3 điểm nổi bật: cạp cao, chất vải, dáng suông",
      },
      {
        label: "CTA",
        timeRange: "25-30s",
        dialogue:
          "Đừng lướt qua uổng lắm, nhấn ngay giỏ hàng vàng góc trái màn hình để giữ suất giá 30k hôm nay nhé!",
        visualNote: "CTA nổi bật với giỏ hàng vàng nhấp nháy",
      },
    ],
    caption:
      "Bí kíp làm video Affiliate siêu nhanh chỉ 3 phút! Quần Ống Rộng Nữ Cạp Cao 30.000đ:\n- Chuẩn form Hàn Quốc\n- Mặc mát cả ngày không nhăn\n- 75,4k lượt bán, 4.8 sao\nBấm giỏ hàng góc trái đặt ngay hôm nay!",
  },
];

export const IDEA_PRODUCTS: IdeaProduct[] = [
  {
    id: "idea-1",
    name: "Quần Ống Rộng Nữ Ống Suông Cạp Cao",
    category: "Thời Trang",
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
  {
    id: "idea-10",
    name: "Gối Chống Trào Ngược Cao Su Non Thoáng Khí Cho Bé",
    category: "Mẹ & Bé",
    price: "245.000đ",
    originalPrice: "420.000đ",
    commissionRate: "15%",
    commissionAmount: "36.750đ/đơn",
    soldCount: "23,5k",
    rating: "4.9",
    reviewCount: "5,2k",
    description:
      "Gối nghiêng 15 độ chuẩn khoa học hỗ trợ bé nằm bú và ngủ ngon hơn, vỏ cotton lưới 3D thoáng mồ hôi lưng.",
    benefits: [
      "Độ dốc 15 độ nâng đỡ phần thân trên êm ái sau khi bé bú",
      "Vỏ gối tháo rời giặt máy tiện lợi, chất liệu mềm dịu da bé",
      "Tặng kèm đai giữ an toàn, mẹ bỉm review cực dễ chạm tâm lý",
    ],
    artVariant: "baby",
    accentHex: "#FBBF24",
    link: "https://shopee.vn/goi-chong-trao-nguoc-cho-be",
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

export function buildDefaultScenes(product: ProductInfo, voice: SavedVideo["voice"], duration: 30 | 45 | 60 = 30): ScriptScene[] {
  const ranges =
    duration === 45
      ? ["0-4s", "4-14s", "14-37s", "37-45s"]
      : duration === 60
        ? ["0-5s", "5-18s", "18-50s", "50-60s"]
        : ["0-3s", "3-10s", "10-25s", "25-30s"];

  const selectedImgs = product.images.filter((img) => img.selected);
  const pickImg = (idx: number) =>
    selectedImgs[idx % Math.max(selectedImgs.length, 1)]?.id || product.images[0]?.id || "img-1";

  return [
    {
      id: "scene-1",
      label: "HOOK",
      timeRange: ranges[0],
      dialogue: `Đừng mua ${product.name.toLowerCase()} nếu bạn chưa xem hết 30 giây này!`,
      visualNote: "Mở đầu bằng góc toàn thân sắc nét, phụ đề vàng nổi bật",
      imageId: pickImg(0),
      voice,
    },
    {
      id: "scene-2",
      label: "VẤN ĐỀ",
      timeRange: ranges[1],
      dialogue:
        "Trước giờ mua đồ online giá rẻ mình hay sợ nhận về vải mỏng, form xấu, mặc lên bị lộ khuyết điểm lắm luôn.",
      visualNote: "Cận cảnh đường may và chất vải để tăng độ tin cậy",
      imageId: pickImg(1),
      voice,
    },
    {
      id: "scene-3",
      label: "GIẢI PHÁP + 3 LỢI ÍCH",
      timeRange: ranges[2],
      dialogue: `Nhưng thử em ${product.name} này bất ngờ thật sự: ${product.benefits[0]}; ${product.benefits[1]}; đặc biệt ${product.benefits[2]}. Đã bán hơn ${product.soldCount} lượt và đạt ${product.rating} sao đánh giá rồi nha!`,
      visualNote: "Hiển thị lần lượt 3 lợi ích + số liệu đã bán & đánh giá",
      imageId: pickImg(2),
      voice,
    },
    {
      id: "scene-4",
      label: "CTA",
      timeRange: ranges[3],
      dialogue: `Giá đang sale chỉ ${product.price}, số lượng ưu đãi có hạn. Bấm ngay giỏ hàng màu vàng góc trái màn hình để chốt kẻo hết size đẹp nhé!`,
      visualNote: "Chốt đơn cùng giỏ hàng vàng nhấp nháy góc trái dưới",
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
    style: "review",
    duration: 30,
    aspectRatio: "9:16",
    tone: "Chân Thật - Gần Gũi",
    avatarName: "Linh Anh",
    voice: "Giọng Nữ Miền Bắc",
    scenes: buildDefaultScenes(DEFAULT_SCANNED_PRODUCT, "Giọng Nữ Miền Bắc", 30),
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
    style: "unbox",
    duration: 30,
    aspectRatio: "9:16",
    tone: "Hài Hước",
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
      30
    ),
    caption:
      "Mở hộp thỏi son kem lì 89k bán hơn 92,1k cây!\n- Chất nhung mịn không khô môi\n- Màu MLBB cực tôn da\n- Đánh giá 4.9 sao\nChốt nhanh ở giỏ hàng góc trái nha!",
    hashtags: ["#vidsale", "#affiliate", "#review", "#shopee", "#xuhuong", "#kiemtienonline"],
    productSnapshot: DEFAULT_SCANNED_PRODUCT,
  },
];
