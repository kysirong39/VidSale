/**
 * Normalizes Vietnamese bank names, dates, financial/crypto acronyms, and common foreign brand names
 * into natural Vietnamese phonetic pronunciation ONLY for TTS audio synthesis.
 * On-screen subtitles and script text remain untouched with authentic spelling.
 */
import { restoreVietnameseDiacritics } from "./vietnameseText";

interface PronunciationRule {
  pattern: RegExp;
  replacement: string;
}

const VIETNAMESE_TTS_PRONUNCIATION_RULES: PronunciationRule[] = [
  // Vietnamese dates: 01/01/2027 -> ngày 1 tháng 1 năm 2027; (1/1) -> mùng 1 tháng 1
  {
    pattern: /\b0?([1-9]|[12]\d|3[01])\/0?([1-9]|1[0-2])\/(19\d{2}|20\d{2})\b/g,
    replacement: "ngày $1 tháng $2 năm $3",
  },
  {
    pattern: /\(\s*0?1\/0?([1-9]|1[0-2])\s*\)/g,
    replacement: " mùng 1 tháng $1 ",
  },
  {
    pattern: /\(\s*0?([2-9]|[12]\d|3[01])\/0?([1-9]|1[0-2])\s*\)/g,
    replacement: " ngày $1 tháng $2 ",
  },
  {
    pattern: /\b(ngày|từ|đến|hôm nay|sáng|chiều|tối)\s+0?1\/0?([1-9]|1[0-2])\b/gi,
    replacement: "$1 mùng 1 tháng $2",
  },
  {
    pattern: /\b(ngày|từ|đến|hôm nay|sáng|chiều|tối)\s+0?([2-9]|[12]\d|3[01])\/0?([1-9]|1[0-2])\b/gi,
    replacement: "$1 $2 tháng $3",
  },
  {
    pattern: /(?<!\d)0?1\/0?([1-9]|1[0-2])(?!\d|\/)/g,
    replacement: "mùng 1 tháng $1",
  },

  // Major Vietnamese Commercial & State-Owned Banks (longer / compound names first!)
  { pattern: /\bVietcombank\b/gi, replacement: "Việt com băng" },
  { pattern: /\bTechcombank\b/gi, replacement: "Tếch com băng" },
  { pattern: /\bVietinBank\b/gi, replacement: "Việt tin băng" },
  { pattern: /\bAgribank\b/gi, replacement: "A gờ ri băng" },
  { pattern: /\bSacombank\b/gi, replacement: "Sa com băng" },
  { pattern: /\bEximbank\b/gi, replacement: "Ê xim băng" },
  { pattern: /\bPVcomBank\b/gi, replacement: "Pê vê com băng" },
  { pattern: /\bKienlongBank\b/gi, replacement: "Kiên Long băng" },
  { pattern: /\bSaigonbank\b/gi, replacement: "Sài Gòn băng" },
  { pattern: /\bOceanBank\b/gi, replacement: "Ô sân băng" },
  { pattern: /\bVietABank\b/gi, replacement: "Việt Á băng" },
  { pattern: /\bVietBank\b/gi, replacement: "Việt băng" },
  { pattern: /\bHDBank\b|\bHD\s+Bank\b/gi, replacement: "Hát đê băng" },
  { pattern: /\bVPBank\b|\bVP\s+Bank\b/gi, replacement: "Vê pê băng" },
  { pattern: /\bMBBank\b|\bMB\s+Bank\b/gi, replacement: "Mờ bê băng" },
  { pattern: /\bTPBank\b|\bTP\s+Bank\b/gi, replacement: "Tê pê băng" },
  { pattern: /\bLPBank\b|\bLP\s+Bank\b/gi, replacement: "Lờ pê băng" },
  { pattern: /\bSeABank\b|\bSea\s+Bank\b/gi, replacement: "Xi băng" },
  { pattern: /\bBVBank\b|\bBV\s+Bank\b/gi, replacement: "Bê vê băng" },
  { pattern: /\bABBank\b|\bAB\s+Bank\b/gi, replacement: "A bê băng" },
  { pattern: /\bPGBank\b|\bPG\s+Bank\b/gi, replacement: "Pê gờ băng" },
  { pattern: /\bCBBank\b|\bCB\s+Bank\b/gi, replacement: "Xê bê băng" },
  { pattern: /\bGPBank\b|\bGP\s+Bank\b/gi, replacement: "Gờ pê băng" },
  { pattern: /\bNam\s*A\s*Bank\b/gi, replacement: "Nam Á băng" },
  { pattern: /\bBac\s*A\s*Bank\b/gi, replacement: "Bắc Á băng" },
  { pattern: /\bDongA\s*Bank\b|\bĐông\s*Á\s*Bank\b/gi, replacement: "Đông Á băng" },
  { pattern: /\bShinhan\s*Bank\b/gi, replacement: "Sin han băng" },
  { pattern: /\bWoori\s*Bank\b/gi, replacement: "U ri băng" },
  { pattern: /\bStandard\s*Chartered\b/gi, replacement: "Xtan đớt chác tơ" },

  // Case-sensitive Bank & Stock Tickers / Acronyms (uppercase only to avoid colliding with Vietnamese words)
  { pattern: /\bBIDV\b/g, replacement: "Bê i đê vê" },
  { pattern: /\bHSBC\b/g, replacement: "Hát ét bê xê" },
  { pattern: /\bACB\b/g, replacement: "A xê bê" },
  { pattern: /\bSHB\b/g, replacement: "Ét hát bê" },
  { pattern: /\bVIB\b/g, replacement: "Vê i bê" },
  { pattern: /\bOCB\b/g, replacement: "Ô xê bê" },
  { pattern: /\bMSB\b/g, replacement: "Mờ ét bê" },
  { pattern: /\bNCB\b/g, replacement: "En xê bê" },
  { pattern: /\bVCB\b/g, replacement: "Vê xê bê" },
  { pattern: /\bTCB\b/g, replacement: "Tê xê bê" },
  { pattern: /\bVPB\b/g, replacement: "Vê pê bê" },
  { pattern: /\bHDB\b/g, replacement: "Hát đê bê" },
  { pattern: /\bCTG\b/g, replacement: "Xê tê gờ" },
  { pattern: /\bUOB\b/g, replacement: "U ô bê" },
  { pattern: /\bMB\b/g, replacement: "Mờ bê" },
  { pattern: /\bNHNN\b/g, replacement: "Ngân hàng Nhà nước" },
  { pattern: /\bUBCKNN\b/g, replacement: "Ủy ban Chứng khoán Nhà nước" },
  { pattern: /\bTP\.?\s*HCM\b|\bTPHCM\b/gi, replacement: "Thành phố Hồ Chí Minh" },

  // Crypto, Blockchain, Finance & Corporate Names frequently appearing in Vietnamese News
  { pattern: /\bVN-?Index\b/gi, replacement: "Vê en in đếch" },
  { pattern: /\bHNX-?Index\b/gi, replacement: "Hát en ích in đếch" },
  { pattern: /\bHOSE\b/g, replacement: "Hô xê" },
  { pattern: /(?<![A-Za-zÀ-ỹ])VNĐ(?![A-Za-zÀ-ỹ])|\bVND\b/g, replacement: "Việt Nam đồng" },
  { pattern: /\bUSD\b/g, replacement: "đô la Mỹ" },
  { pattern: /\bUSDT\b/g, replacement: "U ét đê tê" },
  { pattern: /\bUSDC\b/g, replacement: "U ét đê xê" },
  { pattern: /\bBitcoin\b/gi, replacement: "Bít coi" },
  { pattern: /\bEthereum\b/gi, replacement: "Ê thê ri um" },
  { pattern: /\bBlockchain\b/gi, replacement: "bờ lốc chen" },
  { pattern: /\bCrypto\b/gi, replacement: "cờ ríp tô" },
  { pattern: /\bStablecoin\b/gi, replacement: "xờ tây bồ coi" },
  { pattern: /\bKYC\b/g, replacement: "ca y xê" },
  { pattern: /\bAML\b/g, replacement: "ây em eo" },
  { pattern: /\bP2P\b/gi, replacement: "pê hai pê" },
  { pattern: /\bDeFi\b/gi, replacement: "đi phai" },
  { pattern: /\bNFT\b/g, replacement: "en ép ti" },
  { pattern: /\bGDP\b/g, replacement: "Gê đê pê" },
  { pattern: /\bFDI\b/g, replacement: "Ép đê i" },
  { pattern: /\bIPO\b/g, replacement: "Ai pi ô" },
  { pattern: /\bM&A\b/g, replacement: "Em en ây" },
  { pattern: /\bCEO\b/g, replacement: "Xi i ô" },
  { pattern: /\bAI\b/g, replacement: "Ây ai" },
  { pattern: /\bVTV\b/g, replacement: "Vê tê vê" },
  { pattern: /\bVOV\b/g, replacement: "Vê ô vê" },
  { pattern: /\bPetrovietnam\b/gi, replacement: "Pê trô Việt Nam" },
  { pattern: /\bVingroup\b/gi, replacement: "Vin gờ rúp" },
  { pattern: /\bVinFast\b/gi, replacement: "Vin phát" },
  { pattern: /\bViettel\b/gi, replacement: "Việt theo" },
  { pattern: /\bFPT\b/g, replacement: "Ép pê tê" },
  { pattern: /\bVNPT\b/g, replacement: "Vê en pê tê" },
  { pattern: /\bCafeF\b/gi, replacement: "Ca phê ép" },
  { pattern: /\bCafeBiz\b/gi, replacement: "Ca phê bít" },
  { pattern: /\bVnExpress\b/gi, replacement: "Vê en ích pờ rét" },
  { pattern: /\bShopee\b/gi, replacement: "Sóp pi" },
  { pattern: /\bTikTok\b/gi, replacement: "Tích tốc" },
  { pattern: /\bYouTube\b/gi, replacement: "Diu túp" },
  { pattern: /\bFacebook\b/gi, replacement: "Phây búc" },
  { pattern: /\b5G\b/g, replacement: "năm gờ" },
  { pattern: /\b4G\b/g, replacement: "bốn gờ" },
  // Generic trailing "Bank" if any other bank name ends in Bank
  { pattern: /\bBank\b/g, replacement: "băng" },
];

export function normalizeVietnameseTtsText(rawText: string): string {
  // Final safety net: if any unaccented Vietnamese phrase ever reaches TTS, restore diacritics first
  let out = restoreVietnameseDiacritics(rawText.trim());
  if (!out) return "";

  for (const rule of VIETNAMESE_TTS_PRONUNCIATION_RULES) {
    out = out.replace(rule.pattern, rule.replacement);
  }

  return out.replace(/\s+/g, " ").trim();
}
