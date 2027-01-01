/**
 * Shared Vietnamese diacritic detection & restoration utility used by BOTH server.ts and clientApi.ts.
 * Prevents unaccented URL slugs or broken metadata from leaking into on-screen text or Vietnamese TTS.
 */

const VIETNAMESE_DIACRITIC_RE =
  /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/i;

const VIETNAMESE_DIACRITIC_GLOBAL_RE =
  /[àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]/gi;

/**
 * Multi-word Vietnamese phrases ordered from longest/most-specific to shortest
 * so URL slugs & unaccented headlines restore into natural accented Vietnamese.
 */
const VIETNAMESE_PHRASE_MAP: Array<[RegExp, string]> = [
  // Dates, legal & regulatory news phrases
  [/\btu hom nay\b/gi, "từ hôm nay"],
  [/\bap dung quy dinh moi\b/gi, "áp dụng quy định mới"],
  [/\bquy dinh moi ve\b/gi, "quy định mới về"],
  [/\bquy dinh moi\b/gi, "quy định mới"],
  [/\bquy dinh\b/gi, "quy định"],
  [/\bap dung\b/gi, "áp dụng"],
  [/\btai san ma hoa\b/gi, "tài sản mã hóa"],
  [/\btai san so\b/gi, "tài sản số"],
  [/\btien ma hoa\b/gi, "tiền mã hóa"],
  [/\btien dien tu\b/gi, "tiền điện tử"],
  [/\btien ao\b/gi, "tiền ảo"],
  [/\btien so\b/gi, "tiền số"],
  [/\blien quan truc tiep den\b/gi, "liên quan trực tiếp đến"],
  [/\blien quan truc tiep\b/gi, "liên quan trực tiếp"],
  [/\blien quan den\b/gi, "liên quan đến"],
  [/\blien quan\b/gi, "liên quan"],
  [/\btruc tiep\b/gi, "trực tiếp"],
  [/\bso du va giao dich\b/gi, "số dư và giao dịch"],
  [/\bso du\b/gi, "số dư"],
  [/\bsan giao dich\b/gi, "sàn giao dịch"],
  [/\bgiao dich\b/gi, "giao dịch"],
  [/\bnha dau tu\b/gi, "nhà đầu tư"],
  [/\bdau tu\b/gi, "đầu tư"],
  [/\bbieu mau bao cao\b/gi, "biểu mẫu báo cáo"],
  [/\bbao cao\b/gi, "báo cáo"],
  [/\bcap phep\b/gi, "cấp phép"],
  [/\bchinh thuc\b/gi, "chính thức"],
  [/\bnghi dinh\b/gi, "nghị định"],
  [/\bthong tu\b/gi, "thông tư"],
  [/\bquyet dinh\b/gi, "quyết định"],
  [/\bchinh phu\b/gi, "Chính phủ"],
  [/\bquoc hoi\b/gi, "Quốc hội"],
  [/\bbo tai chinh\b/gi, "Bộ Tài chính"],
  [/\bphap ly\b/gi, "pháp lý"],
  [/\bkhung phap ly\b/gi, "khung pháp lý"],
  [/\bhanh lang phap ly\b/gi, "hành lang pháp lý"],
  [/\bthi diem\b/gi, "thí điểm"],
  [/\bhieu luc\b/gi, "hiệu lực"],
  [/\bco hieu luc\b/gi, "có hiệu lực"],

  // Banking, finance & macro economy
  [/\blan dau tien\b/gi, "lần đầu tiên"],
  [/\bdoanh nghiep viet nam\b/gi, "doanh nghiệp Việt Nam"],
  [/\bdoanh nghiep\b/gi, "doanh nghiệp"],
  [/\bviet nam\b/gi, "Việt Nam"],
  [/\bngan hang nha nuoc\b/gi, "Ngân hàng Nhà nước"],
  [/\bngan hang con\b/gi, "ngân hàng con"],
  [/\bngan hang so\b/gi, "ngân hàng số"],
  [/\bngan hang\b/gi, "ngân hàng"],
  [/\bo at thanh lap\b/gi, "ồ ạt thành lập"],
  [/\bthanh lap\b/gi, "thành lập"],
  [/\bvi sao\b/gi, "vì sao"],
  [/\btai sao\b/gi, "tại sao"],
  [/\btrieu ty dong\b/gi, "triệu tỷ đồng"],
  [/\bnghin ty dong\b/gi, "nghìn tỷ đồng"],
  [/\bty dong\b/gi, "tỷ đồng"],
  [/\btrieu dong\b/gi, "triệu đồng"],
  [/\bdat doanh thu\b/gi, "đạt doanh thu"],
  [/\bdoanh thu\b/gi, "doanh thu"],
  [/\bmoi ngay\b/gi, "mỗi ngày"],
  [/\blai gan\b/gi, "lãi gần"],
  [/\blai rong\b/gi, "lãi ròng"],
  [/\blai suat\b/gi, "lãi suất"],
  [/\bloi nhuan\b/gi, "lợi nhuận"],
  [/\bdat muc\b/gi, "đạt mức"],
  [/\btap doan\b/gi, "tập đoàn"],
  [/\bngan sach\b/gi, "ngân sách"],
  [/\bnha nuoc\b/gi, "nhà nước"],
  [/\bthi truong\b/gi, "thị trường"],
  [/\bchung khoan\b/gi, "chứng khoán"],
  [/\bco phieu\b/gi, "cổ phiếu"],
  [/\btrai phieu\b/gi, "trái phiếu"],
  [/\bbat dong san\b/gi, "bất động sản"],
  [/\bkinh te\b/gi, "kinh tế"],
  [/\btai chinh\b/gi, "tài chính"],
  [/\bty gia\b/gi, "tỷ giá"],
  [/\bthue thu nhap\b/gi, "thuế thu nhập"],
  [/\bnganh thue\b/gi, "ngành thuế"],
  [/\bdong thue\b/gi, "đóng thuế"],
  [/\btang truong\b/gi, "tăng trưởng"],
  [/\bvuot moc\b/gi, "vượt mốc"],
  [/\bky luc\b/gi, "kỷ lục"],
  [/\bdau tien\b/gi, "đầu tiên"],
  [/\btai khoan\b/gi, "tài khoản"],
  [/\btin dung\b/gi, "tín dụng"],
  [/\bthanh khoan\b/gi, "thanh khoản"],
  [/\bvon hoa\b/gi, "vốn hóa"],
  [/\bvon dieu le\b/gi, "vốn điều lệ"],
  [/\bxuat khau\b/gi, "xuất khẩu"],
  [/\bnhap khau\b/gi, "nhập khẩu"],
  [/\bkiem soat\b/gi, "kiểm soát"],
  [/\bquan ly\b/gi, "quản lý"],
  [/\bgiam sat\b/gi, "giám sát"],
  [/\bminh bach\b/gi, "minh bạch"],
  [/\bbien dong\b/gi, "biến động"],
  [/\bgia vang\b/gi, "giá vàng"],
  [/\bgia dau\b/gi, "giá dầu"],
  [/\bgia xang\b/gi, "giá xăng"],

  // Tech, AI, social & general news
  [/\bcong nghe\b/gi, "công nghệ"],
  [/\btri tue nhan tao\b/gi, "trí tuệ nhân tạo"],
  [/\bchuyen doi so\b/gi, "chuyển đổi số"],
  [/\bthuong mai dien tu\b/gi, "thương mại điện tử"],
  [/\bmang xa hoi\b/gi, "mạng xã hội"],
  [/\bnguoi dung\b/gi, "người dùng"],
  [/\bnguoi tieu dung\b/gi, "người tiêu dùng"],
  [/\bkhach hang\b/gi, "khách hàng"],
  [/\bsan pham\b/gi, "sản phẩm"],
  [/\bdich vu\b/gi, "dịch vụ"],
  [/\bhe thong\b/gi, "hệ thống"],
  [/\bung dung\b/gi, "ứng dụng"],
  [/\bnen tang\b/gi, "nền tảng"],
  [/\bdu lieu\b/gi, "dữ liệu"],
  [/\bbao mat\b/gi, "bảo mật"],
  [/\ban toan\b/gi, "an toàn"],
  [/\bthay doi\b/gi, "thay đổi"],
  [/\bphat trien\b/gi, "phát triển"],
  [/\bmo rong\b/gi, "mở rộng"],
  [/\bcong bo\b/gi, "công bố"],
  [/\bra mat\b/gi, "ra mắt"],
  [/\bmoi nhat\b/gi, "mới nhất"],
  [/\bhom nay\b/gi, "hôm nay"],
  [/\bngay mai\b/gi, "ngày mai"],
  [/\bnam nay\b/gi, "năm nay"],
  [/\bthang nay\b/gi, "tháng này"],
  [/\bxu huong\b/gi, "xu hướng"],
  [/\bthong tin\b/gi, "thông tin"],
  [/\bhuong dan\b/gi, "hướng dẫn"],
  [/\btom tat\b/gi, "tóm tắt"],
  [/\bdanh gia\b/gi, "đánh giá"],
  [/\bchi tiet\b/gi, "chi tiết"],
  [/\bquan trong\b/gi, "quan trọng"],
  [/\bdac biet\b/gi, "đặc biệt"],
  [/\bchu y\b/gi, "chú ý"],
  [/\bluuy\b|\bluu y\b/gi, "lưu ý"],
  [/\bcan biet\b/gi, "cần biết"],
  [/\bnen biet\b/gi, "nên biết"],
  [/\bcanh bao\b/gi, "cảnh báo"],
  [/\bchinh sach\b/gi, "chính sách"],
  [/\bco hoi\b/gi, "cơ hội"],
  [/\bthach thuc\b/gi, "thách thức"],
  [/\bthoi gian\b/gi, "thời gian"],
  [/\btac dong\b/gi, "tác động"],
  [/\banh huong\b/gi, "ảnh hưởng"],
  [/\bket qua\b/gi, "kết quả"],
  [/\bnguyen nhan\b/gi, "nguyên nhân"],
  [/\bgiai phap\b/gi, "giải pháp"],
  [/\bke hoach\b/gi, "kế hoạch"],
  [/\bchien luoc\b/gi, "chiến lược"],
  [/\bdu an\b/gi, "dự án"],
  [/\bha noi\b/gi, "Hà Nội"],
  [/\btp hcm\b/gi, "TP.HCM"],
  [/\bsai gon\b/gi, "Sài Gòn"],

  // E-commerce / products
  [/\bkhuyen mai\b/gi, "khuyến mãi"],
  [/\bgiam gia\b/gi, "giảm giá"],
  [/\bgia re\b/gi, "giá rẻ"],
  [/\bgia tot\b/gi, "giá tốt"],
  [/\bchinh hang\b/gi, "chính hãng"],
  [/\bcao cap\b/gi, "cao cấp"],
  [/\bchat luong\b/gi, "chất lượng"],
  [/\bthiet ke\b/gi, "thiết kế"],
  [/\bthoi trang\b/gi, "thời trang"],
  [/\bquan ong rong\b/gi, "quần ống rộng"],
  [/\bcap cao\b/gi, "cạp cao"],
  [/\bao khoac\b/gi, "áo khoác"],
  [/\bgiay the thao\b/gi, "giày thể thao"],
  [/\btui deo\b/gi, "túi đeo"],
  [/\bdien thoai\b/gi, "điện thoại"],
  [/\bmay tinh\b/gi, "máy tính"],
  [/\btai nghe\b/gi, "tai nghe"],
  [/\bkhong day\b/gi, "không dây"],
  [/\bchong nuoc\b/gi, "chống nước"],
  [/\bchay bo\b/gi, "chạy bộ"],
  [/\bthe thao\b/gi, "thể thao"],
  [/\bgia dung\b/gi, "gia dụng"],
  [/\bmy pham\b/gi, "mỹ phẩm"],
  [/\bsuc khoe\b/gi, "sức khỏe"],
  [/\blam dep\b/gi, "làm đẹp"],

  // Common Vietnamese connectors & short words ONLY when surrounded by Vietnamese context (handled carefully in restore)
  [/\bcua\b/gi, "của"],
  [/\bva\b/gi, "và"],
  [/\bve\b/gi, "về"],
  [/\bden\b/gi, "đến"],
  [/\bkhong\b/gi, "không"],
  [/\bduoc\b/gi, "được"],
  [/\bnhung\b/gi, "nhưng"],
  [/\bnhieu\b/gi, "nhiều"],
  [/\bnguoi\b/gi, "người"],
  [/\btrong\b/gi, "trong"],
  [/\bngay\b/gi, "ngày"],
  [/\bthang\b/gi, "tháng"],
  [/(?<!Việt\s)\bnam\b/gi, "năm"],
  [/\bmoi\b/gi, "mới"],
  [/\btai\b/gi, "tại"],
  [/\bvoi\b/gi, "với"],
  [/\bcho\b/gi, "cho"],
  [/\bkhi\b/gi, "khi"],
  [/\bnhu\b/gi, "như"],
  [/\bse\b/gi, "sẽ"],
  [/\bda\b/gi, "đã"],
  [/\bdang\b/gi, "đang"],
  [/(?<!hôm\s)\bnay\b/gi, "này"],
  [/\bdo\b/gi, "đó"],
  [/\bgi\b/gi, "gì"],
  [/\bra\b/gi, "ra"],
  [/\bvao\b/gi, "vào"],
  [/\btren\b/gi, "trên"],
  [/\bduoi\b/gi, "dưới"],
  [/\bgiua\b/gi, "giữa"],
  [/\btruoc\b/gi, "trước"],
  [/\bsau\b/gi, "sau"],
  [/\bthem\b/gi, "thêm"],
  [/\bhon\b/gi, "hơn"],
  [/\bnhat\b/gi, "nhất"],
  [/\btu\b/gi, "từ"],
];

// High-confidence unaccented Vietnamese words that NEVER exist as valid English words
const UNACCENTED_VI_SIGNATURE_WORDS = new Set([
  "khong", "duoc", "nhung", "nhieu", "nguoi", "chinh", "thuong", "truong", "huong",
  "quyet", "thong", "thang", "nganh", "doanh", "nghiep", "ngan", "hang", "thanh",
  "chung", "khoan", "phieu", "nhuan", "trieu", "nghin", "nuoc", "chuyen", "dien",
  "duong", "phuong", "luong", "cuoc", "buoc", "muon", "tuyen", "quyen", "nguy",
  "thue", "quoc", "hoach", "chien", "luoc", "phap", "nghi", "dinh", "giao", "dich",
  "lien", "quan", "truc", "tiep", "nha", "dau", "tu", "tai", "san", "hoa", "bieu",
  "bao", "cap", "phep", "viet", "nam", "hom", "nay", "moi", "cua", "den", "ve",
  "voi", "cac", "nhu", "khi", "theo", "trong", "ngoai", "truoc", "sau", "giua",
  "cung", "cang", "dang", "tung", "dung", "thay", "doi", "phat", "trien", "tang",
  "giam", "vuot", "muc", "ngay", "thoi", "gian", "diem", "kien", "thuc", "huong",
  "dan", "tom", "tat", "danh", "gia", "san", "pham", "khach", "mua", "ban", "dong",
  "lai", "von", "no", "thu", "chi", "tiet", "quan", "trong", "dac", "biet", "canh",
]);

export function hasVietnameseDiacritics(text: string): boolean {
  return VIETNAMESE_DIACRITIC_RE.test(text);
}

/**
 * Returns true if the text contains a clear run of unaccented Vietnamese
 * (e.g. a raw CafeF URL slug like "tu hom nay 1 1 viet nam ap dung quy dinh moi...")
 * that would sound mispronounced in Vietnamese TTS.
 */
export function hasUnaccentedVietnameseRun(text: string): boolean {
  if (!text || text.trim().length < 10) return false;
  const words = text
    .toLowerCase()
    .replace(/[^a-zA-Z0-9àáảãạăắằẳẵặâấầẩẫậèéẻẽẹêếềểễệìíỉĩịòóỏõọôốồổỗộơớờởỡợùúủũụưứừửữựỳýỷỹỵđ]+/g, " ")
    .trim()
    .split(/\s+/)
    .filter(Boolean);

  if (words.length < 3) return false;

  let consecutiveAsciiVi = 0;
  let totalSignatureHits = 0;
  let totalAccentedWords = 0;

  for (const w of words) {
    if (VIETNAMESE_DIACRITIC_RE.test(w)) {
      totalAccentedWords++;
      consecutiveAsciiVi = 0;
      continue;
    }
    if (/^\d+$/.test(w)) {
      continue;
    }
    if (UNACCENTED_VI_SIGNATURE_WORDS.has(w)) {
      consecutiveAsciiVi++;
      totalSignatureHits++;
      if (consecutiveAsciiVi >= 3) return true;
    } else {
      // Allow 1 short neutral token inside a run if already at 2 hits
      if (consecutiveAsciiVi < 2) consecutiveAsciiVi = 0;
    }
  }

  // Also flag if text has >= 3 unaccented Vietnamese signature words and almost zero diacritics
  const diacriticCount = (text.match(VIETNAMESE_DIACRITIC_GLOBAL_RE) || []).length;
  if (totalSignatureHits >= 3 && totalAccentedWords <= 1 && diacriticCount <= 2) {
    return true;
  }

  return false;
}

/**
 * Restores Vietnamese diacritics on unaccented URL slugs or hybrid unaccented strings.
 * Safe on already-accented Vietnamese strings (leaves properly accented text untouched!).
 */
export function restoreVietnameseDiacritics(rawText: string): string {
  const trimmed = rawText.trim();
  if (!trimmed) return "";

  // If the text already has rich Vietnamese diacritics and no unaccented Vietnamese runs, leave untouched
  if (hasVietnameseDiacritics(trimmed) && !hasUnaccentedVietnameseRun(trimmed)) {
    return trimmed;
  }

  let out = trimmed;

  // Format date slugs like "tu hom nay 1 1 viet nam" -> "tu hom nay 1/1 viet nam"
  out = out.replace(
    /\b(hom nay|ngay|tu)\s+([1-9]|[12]\d|3[01])\s+([1-9]|1[0-2])\b/gi,
    "$1 $2/$3"
  );

  for (const [pattern, replacement] of VIETNAMESE_PHRASE_MAP) {
    out = out.replace(pattern, replacement);
  }

  out = out.replace(/\s+/g, " ").trim();
  return out.charAt(0).toUpperCase() + out.slice(1);
}

/**
 * Guarantees a string is clean accented Vietnamese before putting it in titles, scripts, or TTS.
 * If even after restoration it STILL has severe unaccented Vietnamese runs, uses the clean accented fallback.
 */
export function ensureAccentedVietnameseText(
  candidate: string,
  fallbackAccented: string
): string {
  const trimmed = candidate.trim();
  if (!trimmed) return fallbackAccented;

  if (!hasUnaccentedVietnameseRun(trimmed)) {
    return trimmed;
  }

  const restored = restoreVietnameseDiacritics(trimmed);
  if (!hasUnaccentedVietnameseRun(restored)) {
    return restored;
  }

  // Count how many words in the restored text actually got accented
  const words = restored.split(/\s+/).filter((w) => /[a-zA-ZÀ-ỹ]/.test(w));
  const accentedWords = words.filter((w) => VIETNAMESE_DIACRITIC_RE.test(w)).length;
  if (words.length > 0 && accentedWords / words.length >= 0.45) {
    return restored;
  }

  return fallbackAccented;
}
