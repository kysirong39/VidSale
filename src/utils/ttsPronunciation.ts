/**
 * Bilingual Vietnamese-English TTS pronunciation normalizer.
 *
 * Two dedicated pipelines:
 * 1. `normalizeTextForGeminiTts`: Keeps natural English words/brands intact for Gemini's native
 *    multilingual TTS while clarifying Vietnamese dates, currencies, and local bank/agency acronyms.
 * 2. `normalizeVietnameseTtsText`: Converts English loanwords, brands, acronyms, and unlisted English
 *    tokens into smooth Vietnamese phonetic syllables for monolingual Vietnamese TTS fallbacks
 *    (BV074/BV075 Neural TTS, Google Translate `tl=vi`, and browser SpeechSynthesis).
 *
 * IMPORTANT: Applied ONLY to speech synthesis input — on-screen subtitles and script text always
 * retain authentic spelling.
 */
import { restoreVietnameseDiacritics } from "./vietnameseText";

interface PronunciationRule {
  pattern: RegExp;
  replacement: string;
}

/**
 * Rules shared by BOTH Gemini multilingual TTS and monolingual Vietnamese fallback TTS:
 * Vietnamese dates, currency/unit symbols, local Vietnamese banks, and Vietnamese-only acronyms
 * that even multilingual engines tend to mispronounce.
 */
const SHARED_VIETNAMESE_CORE_RULES: PronunciationRule[] = [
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
    pattern: /\b(ngày|từ|đến|hôm nay|sáng|chiều|tối|mốc|kể từ)\s+0?1\/0?([1-9]|1[0-2])\b/gi,
    replacement: "$1 mùng 1 tháng $2",
  },
  {
    pattern: /\b(ngày|từ|đến|hôm nay|sáng|chiều|tối|mốc|kể từ)\s+0?([2-9]|[12]\d|3[01])\/0?([1-9]|1[0-2])\b/gi,
    replacement: "$1 $2 tháng $3",
  },
  {
    pattern: /(?<!\d)0?1\/0?([1-9]|1[0-2])(?!\d|\/)/g,
    replacement: "mùng 1 tháng $1",
  },

  // Currency & shorthand Vietnamese numeric units
  { pattern: /(?<![A-Za-zÀ-ỹ])VNĐ(?![A-Za-zÀ-ỹ])|\bVND\b/g, replacement: "Việt Nam đồng" },
  { pattern: /\bUSD\b/g, replacement: "đô la Mỹ" },
  { pattern: /(\d+(?:[.,]\d+)?)\s*%/g, replacement: "$1 phần trăm" },
  { pattern: /\b(\d+(?:[.,]\d+)?)\s*k\b(?=\s|$|[.,!?;:])/gi, replacement: "$1 nghìn" },
  { pattern: /\b(\d+)\s*-\s*(\d+)\s*s\b/gi, replacement: "$1 đến $2 giây" },
  { pattern: /\b(\d+)\s*s\b(?=\s|$|[.,!?;:])/g, replacement: "$1 giây" },
  { pattern: /\b5W1H\b/gi, replacement: "năm vê kép một hát" },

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

  // Vietnamese agencies, stock exchanges, bank tickers, and local corporations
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
  { pattern: /\bCCCD\b/g, replacement: "căn cước công dân" },
  { pattern: /\bBHXH\b/g, replacement: "bảo hiểm xã hội" },
  { pattern: /\bGTGT\b/g, replacement: "giá trị gia tăng" },
  { pattern: /\bTMĐT\b/g, replacement: "thương mại điện tử" },
  { pattern: /\bTP\.?\s*HCM\b|\bTPHCM\b/gi, replacement: "Thành phố Hồ Chí Minh" },
  { pattern: /\bVN-?Index\b/gi, replacement: "Vê en in đếch" },
  { pattern: /\bHNX-?Index\b/gi, replacement: "Hát en ích in đếch" },
  { pattern: /\bHOSE\b/g, replacement: "Hô xê" },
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
  { pattern: /\b5G\b/g, replacement: "năm gờ" },
  { pattern: /\b4G\b/g, replacement: "bốn gờ" },
];

/**
 * Comprehensive English-to-Vietnamese phonetic lexicon for monolingual Vietnamese TTS engines
 * (BV074/BV075 Neural TTS, Google Translate vi, Web Speech vi-VN).
 * Multi-word phrases MUST come before single words.
 */
const ENGLISH_TO_VIETNAMESE_PHONETIC_RULES: PronunciationRule[] = [
  // Multi-word English phrases & brands first
  { pattern: /\bStandard\s*Chartered\b/gi, replacement: "Xtan đớt chác tơ" },
  { pattern: /\bTikTok\s*Shop\b/gi, replacement: "Tích tốc sóp" },
  { pattern: /\bYouTube\s*Shorts\b/gi, replacement: "Diu túp sót" },
  { pattern: /\bShopee\s*Mall\b/gi, replacement: "Sóp pi môn" },
  { pattern: /\bShopee\s*Video\b/gi, replacement: "Sóp pi vi đê ô" },
  { pattern: /\bFlash\s*Sale\b/gi, replacement: "phờ lát sêu" },
  { pattern: /\bMega\s*Sale\b/gi, replacement: "mê ga sêu" },
  { pattern: /\bBig\s*Sale\b/gi, replacement: "bích sêu" },
  { pattern: /\bHot\s*Trend\b/gi, replacement: "hót chen" },
  { pattern: /\bHot\s*Deal\b/gi, replacement: "hót điu" },
  { pattern: /\bBest\s*Seller\b/gi, replacement: "bét xêu lơ" },
  { pattern: /\bCase\s*Study\b/gi, replacement: "cây xờ ta đi" },
  { pattern: /\bPro\s*Max\b/gi, replacement: "pờ rô mắc" },
  { pattern: /\bAI\s*Agent\b/gi, replacement: "ây ai ây dần" },
  { pattern: /\bFast\s*Charge\b/gi, replacement: "phát chạc" },
  { pattern: /\bPower\s*Bank\b/gi, replacement: "pao ơ băng" },
  { pattern: /\bNoise\s*Cancell?ing\b/gi, replacement: "chống ồn chủ động" },
  { pattern: /\bSupply\s*Chain\b/gi, replacement: "chuỗi cung ứng" },
  { pattern: /\bCold\s*Wallet\b/gi, replacement: "ví lạnh" },
  { pattern: /\bSocial\s*Proof\b/gi, replacement: "bằng chứng xã hội" },
  { pattern: /\bCall\s*To\s*Action\b/gi, replacement: "kêu gọi hành động" },
  { pattern: /\bPre-?order\b/gi, replacement: "pờ ri o đơ" },
  { pattern: /\bCheck-?in\b/gi, replacement: "chếch in" },
  { pattern: /\bCheck-?out\b/gi, replacement: "chếch ao" },
  { pattern: /\bCo-?founder\b/gi, replacement: "cô phao đơ" },
  { pattern: /\bType-?C\b/gi, replacement: "tai xi" },
  { pattern: /\bWi-?Fi\b/gi, replacement: "oai phai" },
  { pattern: /\bGen\s*Z\b/gi, replacement: "gen dét" },
  { pattern: /\bSoft\s*Skills?\b/gi, replacement: "kỹ năng mềm" },
  { pattern: /\bTalk\s*Show\b/gi, replacement: "tóc sâu" },
  { pattern: /\bReal\s*Time\b/gi, replacement: "thời gian thực" },
  { pattern: /\bOpen\s*AI\b/gi, replacement: "Ô pần ây ai" },
  { pattern: /\bChat\s*GPT\b/gi, replacement: "Chát gi pi ti" },
  { pattern: /\bDeep\s*Fake\b/gi, replacement: "đíp phếch" },

  // Major Global Tech, Social, & E-Commerce Brands
  { pattern: /\bGoogle\b/gi, replacement: "Gu gồ" },
  { pattern: /\bGemini\b/gi, replacement: "Giê mi nai" },
  { pattern: /\bClaude\b/gi, replacement: "Cờ lót" },
  { pattern: /\bApple\b/gi, replacement: "Áp pồ" },
  { pattern: /\biPhone\b/gi, replacement: "Ai phôn" },
  { pattern: /\biPad\b/gi, replacement: "Ai pát" },
  { pattern: /\bMacBook\b/gi, replacement: "Mắc búc" },
  { pattern: /\bAirPods\b/gi, replacement: "E pót" },
  { pattern: /\bSamsung\b/gi, replacement: "Sam sung" },
  { pattern: /\bXiaomi\b/gi, replacement: "Si ao mi" },
  { pattern: /\bNvidia\b/gi, replacement: "En vi đi a" },
  { pattern: /\bTesla\b/gi, replacement: "Tét la" },
  { pattern: /\bMicrosoft\b/gi, replacement: "Mai cờ rô xóp" },
  { pattern: /\bAmazon\b/gi, replacement: "A ma zôn" },
  { pattern: /\bNetflix\b/gi, replacement: "Nét phờ lích" },
  { pattern: /\bSpotify\b/gi, replacement: "Xờ pót ti phai" },
  { pattern: /\bShopee\b/gi, replacement: "Sóp pi" },
  { pattern: /\bLazada\b/gi, replacement: "La za đa" },
  { pattern: /\bTikTok\b/gi, replacement: "Tích tốc" },
  { pattern: /\bYouTube\b/gi, replacement: "Diu túp" },
  { pattern: /\bFacebook\b/gi, replacement: "Phây búc" },
  { pattern: /\bInstagram\b/gi, replacement: "In xờ ta gờ ram" },
  { pattern: /\bThreads\b/gi, replacement: "Thờ rét" },
  { pattern: /\bTelegram\b/gi, replacement: "Tê lê gờ ram" },
  { pattern: /\bWhatsApp\b/gi, replacement: "Goát áp" },
  { pattern: /\bLinkedIn\b/gi, replacement: "Linh in" },
  { pattern: /\bBinance\b/gi, replacement: "Bai nen" },
  { pattern: /\bCoinbase\b/gi, replacement: "Coi bây" },
  { pattern: /\bPayPal\b/gi, replacement: "Pây pan" },
  { pattern: /\bVisa\b/gi, replacement: "Vi da" },
  { pattern: /\bMastercard\b/gi, replacement: "Mát tơ cát" },

  // Crypto, Finance, Business & Acronyms (case-sensitive for short uppercase)
  { pattern: /\bUSDT\b/g, replacement: "U ét đê tê" },
  { pattern: /\bUSDC\b/g, replacement: "U ét đê xê" },
  { pattern: /\bBTC\b/g, replacement: "Bít coi" },
  { pattern: /\bETH\b/g, replacement: "Ê thê ri um" },
  { pattern: /\bBitcoin\b/gi, replacement: "Bít coi" },
  { pattern: /\bEthereum\b/gi, replacement: "Ê thê ri um" },
  { pattern: /\bBlockchain\b/gi, replacement: "bờ lốc chen" },
  { pattern: /\bCrypto\b/gi, replacement: "cờ ríp tô" },
  { pattern: /\bStablecoins?\b/gi, replacement: "xờ tây bồ coi" },
  { pattern: /\bAltcoins?\b/gi, replacement: "an coi" },
  { pattern: /\bMemecoins?\b/gi, replacement: "miêm coi" },
  { pattern: /\bTokens?\b/gi, replacement: "tô kền" },
  { pattern: /\bAirdrops?\b/gi, replacement: "e đờ róp" },
  { pattern: /\bStaking\b/gi, replacement: "xờ tếch kinh" },
  { pattern: /\bTrading\b/gi, replacement: "chây đinh" },
  { pattern: /\bTraders?\b/gi, replacement: "chây đơ" },
  { pattern: /\bWallets?\b/gi, replacement: "goa lét" },
  { pattern: /\bExchanges?\b/gi, replacement: "ích chen" },
  { pattern: /\bMargin\b/gi, replacement: "ma gin" },
  { pattern: /\bFOMO\b/g, replacement: "phô mô" },
  { pattern: /\bKYC\b/g, replacement: "ca y xê" },
  { pattern: /\bAML\b/g, replacement: "ây em eo" },
  { pattern: /\bP2P\b/gi, replacement: "pê hai pê" },
  { pattern: /\bB2B\b/gi, replacement: "bi tu bi" },
  { pattern: /\bB2C\b/gi, replacement: "bi tu xi" },
  { pattern: /\bDeFi\b/gi, replacement: "đi phai" },
  { pattern: /\bNFTs?\b/g, replacement: "en ép ti" },
  { pattern: /\bETFs?\b/g, replacement: "i ti ép" },
  { pattern: /\bFED\b/g, replacement: "Phét" },
  { pattern: /\bGDP\b/g, replacement: "Gê đê pê" },
  { pattern: /\bCPI\b/g, replacement: "Xê pê i" },
  { pattern: /\bFDI\b/g, replacement: "Ép đê i" },
  { pattern: /\bIPO\b/g, replacement: "Ai pi ô" },
  { pattern: /\bM&A\b/g, replacement: "Em en ây" },
  { pattern: /\bR&D\b/g, replacement: "A en đi" },
  { pattern: /\bKPIs?\b/g, replacement: "kây pi ai" },
  { pattern: /\bROI\b/g, replacement: "a ô ai" },
  { pattern: /\bSMEs?\b/g, replacement: "ét em i" },
  { pattern: /\bESG\b/g, replacement: "i ét gi" },
  { pattern: /\bCEO\b/g, replacement: "Xi i ô" },
  { pattern: /\bCFO\b/g, replacement: "Xi ép ô" },
  { pattern: /\bCTO\b/g, replacement: "Xi ti ô" },
  { pattern: /\bCOO\b/g, replacement: "Xi ô ô" },
  { pattern: /\bCMO\b/g, replacement: "Xi em ô" },
  { pattern: /\bKOLs?\b/g, replacement: "ca ô eo" },
  { pattern: /\bKOCs?\b/g, replacement: "ca ô xê" },
  { pattern: /\bCTA\b/g, replacement: "xê tê a" },
  { pattern: /\bSEO\b/g, replacement: "ét i ô" },
  { pattern: /\bCRM\b/g, replacement: "xê rờ em" },
  { pattern: /\bERP\b/g, replacement: "i a pi" },
  { pattern: /\bOTP\b/g, replacement: "ô tê pê" },
  { pattern: /\bVAT\b/g, replacement: "vê a tê" },
  { pattern: /\bQR\b/g, replacement: "quy a" },
  { pattern: /\bPR\b/g, replacement: "pi a" },
  { pattern: /\bHR\b/g, replacement: "hát rờ" },
  { pattern: /\bAI\b/g, replacement: "ây ai" },
  { pattern: /\bIT\b/g, replacement: "ai ti" },
  { pattern: /\bUI\b/g, replacement: "iu ai" },
  { pattern: /\bUX\b/g, replacement: "iu ích" },
  { pattern: /\bAPI\b/g, replacement: "ây pi ai" },
  { pattern: /\bGPU\b/g, replacement: "gê pê u" },
  { pattern: /\bCPU\b/g, replacement: "xê pê u" },
  { pattern: /\bRAM\b/g, replacement: "ram" },
  { pattern: /\bSSD\b/g, replacement: "ét ét đê" },
  { pattern: /\bUSB\b/g, replacement: "u ét bê" },
  { pattern: /\bLED\b/g, replacement: "lét" },
  { pattern: /\bOLED\b/g, replacement: "ô lét" },
  { pattern: /\bAMOLED\b/g, replacement: "a mô lét" },
  { pattern: /\bLCD\b/g, replacement: "eo xi đi" },
  { pattern: /\bHD\b/g, replacement: "hát đê" },
  { pattern: /\bFull\s*HD\b/gi, replacement: "phun hát đê" },
  { pattern: /\b4K\b/g, replacement: "bốn ca" },
  { pattern: /\bFintech\b/gi, replacement: "phin tếch" },
  { pattern: /\bStartups?\b/gi, replacement: "xờ tát ắp" },
  { pattern: /\bSandbox\b/gi, replacement: "xan bốc" },
  { pattern: /\bFounders?\b/gi, replacement: "phao đơ" },
  { pattern: /\bInvestors?\b/gi, replacement: "in vét tơ" },
  { pattern: /\bPortfolio\b/gi, replacement: "pót phô li ô" },
  { pattern: /\bLogistics\b/gi, replacement: "lô gít tích" },
  { pattern: /\bHoldings?\b/gi, replacement: "hâu đinh" },
  { pattern: /\bGroup\b/gi, replacement: "gờ rúp" },
  { pattern: /\bGlobal\b/gi, replacement: "gờ lâu bồ" },
  { pattern: /\bLocal\b/gi, replacement: "lâu cồ" },
  { pattern: /\bAudit\b/gi, replacement: "o đít" },
  { pattern: /\bScale\b/gi, replacement: "xờ kêu" },
  { pattern: /\bImpact\b/gi, replacement: "im pắc" },
  { pattern: /\bStrategy\b/gi, replacement: "xờ cha tơ gi" },
  { pattern: /\bMarketing\b/gi, replacement: "ma két tinh" },
  { pattern: /\bBranding\b/gi, replacement: "bờ ren đinh" },
  { pattern: /\bBrands?\b/gi, replacement: "bờ ren" },
  { pattern: /\bTarget\b/gi, replacement: "ta ghét" },
  { pattern: /\bBudget\b/gi, replacement: "bát gét" },
  { pattern: /\bCampaigns?\b/gi, replacement: "cam pên" },
  { pattern: /\bTraffic\b/gi, replacement: "cha phích" },
  { pattern: /\bConversion\b/gi, replacement: "con vơ dần" },
  { pattern: /\bSeeding\b/gi, replacement: "xít đinh" },
  { pattern: /\bBooking\b/gi, replacement: "búc kinh" },

  // Social Media, Content, Affiliate & E-Commerce Terms
  { pattern: /\bAffiliate\b/gi, replacement: "ơ phi li ết" },
  { pattern: /\bLivestreams?\b/gi, replacement: "lai xờ trim" },
  { pattern: /\bStreaming\b/gi, replacement: "xờ trim minh" },
  { pattern: /\bReviewers?\b/gi, replacement: "ri viu ơ" },
  { pattern: /\bReviews?\b/gi, replacement: "ri viu" },
  { pattern: /\bUnboxing\b/gi, replacement: "ăn bốc xinh" },
  { pattern: /\bUnbox\b/gi, replacement: "ăn bốc" },
  { pattern: /\bContents?\b/gi, replacement: "con ten" },
  { pattern: /\bCreators?\b/gi, replacement: "cờ ri ây tơ" },
  { pattern: /\bViral\b/gi, replacement: "vai rồ" },
  { pattern: /\bTrending\b/gi, replacement: "chen đinh" },
  { pattern: /\bTrends?\b/gi, replacement: "chen" },
  { pattern: /\bFollowers?\b/gi, replacement: "pho lâu ơ" },
  { pattern: /\bFollow\b/gi, replacement: "pho lâu" },
  { pattern: /\bSubscribes?\b/gi, replacement: "xắp cờ rai" },
  { pattern: /\bLikes?\b/gi, replacement: "lai" },
  { pattern: /\bShares?\b/gi, replacement: "se" },
  { pattern: /\bComments?\b/gi, replacement: "com men" },
  { pattern: /\bInbox\b/gi, replacement: "in bốc" },
  { pattern: /\bHashtags?\b/gi, replacement: "hát tác" },
  { pattern: /\bCaptions?\b/gi, replacement: "cáp sần" },
  { pattern: /\bThumbnails?\b/gi, replacement: "thăm nêu" },
  { pattern: /\bHooks?\b/gi, replacement: "húc" },
  { pattern: /\bScripts?\b/gi, replacement: "xờ cờ ríp" },
  { pattern: /\bPodcasts?\b/gi, replacement: "pót cát" },
  { pattern: /\bReels?\b/gi, replacement: "riu" },
  { pattern: /\bShorts\b/gi, replacement: "sót" },
  { pattern: /\bStudios?\b/gi, replacement: "xờ tu đi ô" },
  { pattern: /\bFilters?\b/gi, replacement: "phin tơ" },
  { pattern: /\bStories\b/gi, replacement: "xờ to ri" },
  { pattern: /\bStory\b/gi, replacement: "xờ to ri" },
  { pattern: /\bFeedbacks?\b/gi, replacement: "phít bách" },
  { pattern: /\bInsights?\b/gi, replacement: "in sai" },
  { pattern: /\bBlogs?\b/gi, replacement: "bờ lốc" },
  { pattern: /\bVloggers?\b/gi, replacement: "vê lốc gơ" },
  { pattern: /\bVlogs?\b/gi, replacement: "vê lốc" },
  { pattern: /\bChannels?\b/gi, replacement: "chen nồ" },
  { pattern: /\bVideos?\b/gi, replacement: "vi đê ô" },
  { pattern: /\bAudios?\b/gi, replacement: "ao đi ô" },
  { pattern: /\bVoices?\b/gi, replacement: "voi" },
  { pattern: /\bViews?\b/gi, replacement: "viu" },
  { pattern: /\bVouchers?\b/gi, replacement: "vâu chờ" },
  { pattern: /\bFreeship\b/gi, replacement: "phờ ri síp" },
  { pattern: /\bShipping\b/gi, replacement: "síp pinh" },
  { pattern: /\bShip\b/gi, replacement: "síp" },
  { pattern: /\bCashback\b/gi, replacement: "cát bách" },
  { pattern: /\bCombos?\b/gi, replacement: "com bô" },
  { pattern: /\bDeals?\b/gi, replacement: "điu" },
  { pattern: /\bSales?\b/gi, replacement: "sêu" },
  { pattern: /\bOrders?\b/gi, replacement: "o đơ" },
  { pattern: /\bRefunds?\b/gi, replacement: "ri phân" },
  { pattern: /\bAuthentic\b/gi, replacement: "ao then tích" },
  { pattern: /\bFake\b/gi, replacement: "phếch" },
  { pattern: /\bOriginal\b/gi, replacement: "o ri gi nồ" },
  { pattern: /\bOfficial\b/gi, replacement: "óp phi sồ" },
  { pattern: /\bStores?\b/gi, replacement: "xờ to" },
  { pattern: /\bShops?\b/gi, replacement: "sóp" },
  { pattern: /\bMalls?\b/gi, replacement: "môn" },
  { pattern: /\bPremium\b/gi, replacement: "pờ ri mi ầm" },
  { pattern: /\bLuxury\b/gi, replacement: "lắc xơ ri" },
  { pattern: /\bBasic\b/gi, replacement: "bây xích" },
  { pattern: /\bClassic\b/gi, replacement: "cờ lát xích" },
  { pattern: /\bVintage\b/gi, replacement: "vin tệt" },
  { pattern: /\bMinimalist\b/gi, replacement: "mi ni ma lít" },
  { pattern: /\bOversized?\b/gi, replacement: "ô vơ sai" },
  { pattern: /\bFreesize\b/gi, replacement: "phờ ri sai" },
  { pattern: /\bUnisex\b/gi, replacement: "iu ni xếch" },
  { pattern: /\bLimited\b/gi, replacement: "li mít tựt" },
  { pattern: /\bBestsellers?\b/gi, replacement: "bét xêu lơ" },
  { pattern: /\bRatings?\b/gi, replacement: "rết tinh" },
  { pattern: /\bBonus\b/gi, replacement: "bô nút" },
  { pattern: /\bDiscounts?\b/gi, replacement: "đít cao" },
  { pattern: /\bItems?\b/gi, replacement: "ai tầm" },
  { pattern: /\bDesigns?\b/gi, replacement: "đi dai" },
  { pattern: /\bStyles?\b/gi, replacement: "xờ tai" },
  { pattern: /\bOutfits?\b/gi, replacement: "ao phít" },
  { pattern: /\bFashion\b/gi, replacement: "phát sần" },
  { pattern: /\bCotton\b/gi, replacement: "cốt tông" },
  { pattern: /\bDenim\b/gi, replacement: "đê nim" },
  { pattern: /\bLinen\b/gi, replacement: "li nần" },
  { pattern: /\bPolyester\b/gi, replacement: "pô li ét te" },
  { pattern: /\bSpandex\b/gi, replacement: "xờ pan đếch" },

  // Tech, Gadgets, Digital Life
  { pattern: /\bBluetooth\b/gi, replacement: "bờ lu tút" },
  { pattern: /\bSmartphones?\b/gi, replacement: "xờ mát phôn" },
  { pattern: /\bSmartwatch(?:es)?\b/gi, replacement: "xờ mát goát" },
  { pattern: /\bSmart\b/gi, replacement: "xờ mát" },
  { pattern: /\bLaptops?\b/gi, replacement: "láp tóp" },
  { pattern: /\bTablets?\b/gi, replacement: "táp lét" },
  { pattern: /\bDesktops?\b/gi, replacement: "đét tóp" },
  { pattern: /\bMobile\b/gi, replacement: "mô bai" },
  { pattern: /\bCameras?\b/gi, replacement: "ca mê ra" },
  { pattern: /\bSensors?\b/gi, replacement: "xen xơ" },
  { pattern: /\bWireless\b/gi, replacement: "oai lét" },
  { pattern: /\bWaterproof\b/gi, replacement: "chống nước" },
  { pattern: /\bApps?\b/gi, replacement: "áp" },
  { pattern: /\bSoftware\b/gi, replacement: "xóp que" },
  { pattern: /\bHardware\b/gi, replacement: "hát que" },
  { pattern: /\bCloud\b/gi, replacement: "cờ lao" },
  { pattern: /\bServers?\b/gi, replacement: "xơ vơ" },
  { pattern: /\bData\b/gi, replacement: "đa ta" },
  { pattern: /\bPrompts?\b/gi, replacement: "pờ rom" },
  { pattern: /\bChatbots?\b/gi, replacement: "chát bót" },
  { pattern: /\bUpdates?\b/gi, replacement: "ắp đết" },
  { pattern: /\bUpgrades?\b/gi, replacement: "ắp gờ rết" },
  { pattern: /\bFeatures?\b/gi, replacement: "phi chờ" },
  { pattern: /\bVersions?\b/gi, replacement: "vơ dần" },
  { pattern: /\bDevices?\b/gi, replacement: "đi vai" },
  { pattern: /\bSystems?\b/gi, replacement: "xít tầm" },
  { pattern: /\bDigital\b/gi, replacement: "đi gi tồ" },
  { pattern: /\bPlatforms?\b/gi, replacement: "pờ lát phom" },
  { pattern: /\bHackers?\b/gi, replacement: "hắc cơ" },
  { pattern: /\bScams?\b/gi, replacement: "xờ cam" },
  { pattern: /\bLinks?\b/gi, replacement: "linh" },
  { pattern: /\bClicks?\b/gi, replacement: "cờ lích" },
  { pattern: /\bWebsites?\b/gi, replacement: "goép xai" },
  { pattern: /\bOnline\b/gi, replacement: "on lai" },
  { pattern: /\bOffline\b/gi, replacement: "óp lai" },

  // Beauty, Health & Everyday English Loanwords
  { pattern: /\bSkincare\b/gi, replacement: "xờ kin ke" },
  { pattern: /\bMakeup\b/gi, replacement: "mếch ắp" },
  { pattern: /\bSerums?\b/gi, replacement: "sê rum" },
  { pattern: /\bToners?\b/gi, replacement: "tô nơ" },
  { pattern: /\bCleansers?\b/gi, replacement: "cờ len xơ" },
  { pattern: /\bRetinol\b/gi, replacement: "rê ti nôn" },
  { pattern: /\bNiacinamide\b/gi, replacement: "ni a xi na mai" },
  { pattern: /\bHyaluronic\b/gi, replacement: "hi a lu rô ních" },
  { pattern: /\bCollagen\b/gi, replacement: "cô la ghen" },
  { pattern: /\bPeptides?\b/gi, replacement: "pép tai" },
  { pattern: /\bCeramides?\b/gi, replacement: "xê ra mai" },
  { pattern: /\bVitamins?\b/gi, replacement: "vi ta min" },
  { pattern: /\bOrganic\b/gi, replacement: "o ga ních" },
  { pattern: /\bDetox\b/gi, replacement: "đê tốc" },
  { pattern: /\bWorkouts?\b/gi, replacement: "guốc ao" },
  { pattern: /\bFitness\b/gi, replacement: "phít nết" },
  { pattern: /\bCardio\b/gi, replacement: "ca đi ô" },
  { pattern: /\bProtein\b/gi, replacement: "pờ rô tê in" },
  { pattern: /\bHealthy\b/gi, replacement: "heo thì" },
  { pattern: /\bStress\b/gi, replacement: "xờ trét" },
  { pattern: /\bRelax\b/gi, replacement: "ri lắc" },
  { pattern: /\bClinics?\b/gi, replacement: "cờ li ních" },
  { pattern: /\bCheck\b/gi, replacement: "chếch" },
  { pattern: /\bTests?\b/gi, replacement: "tét" },
  { pattern: /\bTips?\b/gi, replacement: "típ" },
  { pattern: /\bTricks?\b/gi, replacement: "chích" },
  { pattern: /\bMindset\b/gi, replacement: "mai xét" },
  { pattern: /\bSkills?\b/gi, replacement: "xờ kiu" },
  { pattern: /\bDeadlines?\b/gi, replacement: "đét lai" },
  { pattern: /\bMeetings?\b/gi, replacement: "mít tinh" },
  { pattern: /\bReports?\b/gi, replacement: "ri pót" },
  { pattern: /\bPlans?\b/gi, replacement: "pờ len" },
  { pattern: /\bProjects?\b/gi, replacement: "pờ rô giếch" },
  { pattern: /\bTeamwork\b/gi, replacement: "tim guốc" },
  { pattern: /\bTeams?\b/gi, replacement: "tim" },
  { pattern: /\bLeaders?\b/gi, replacement: "lít đơ" },
  { pattern: /\bManagers?\b/gi, replacement: "ma na giơ" },
  { pattern: /\bMentors?\b/gi, replacement: "men tơ" },
  { pattern: /\bWorkshops?\b/gi, replacement: "guốc sóp" },
  { pattern: /\bWebinars?\b/gi, replacement: "goép bi na" },
  { pattern: /\bEvents?\b/gi, replacement: "i ven" },
  { pattern: /\bShows?\b/gi, replacement: "sâu" },
  { pattern: /\bGamers?\b/gi, replacement: "ghêm mơ" },
  { pattern: /\bGames?\b/gi, replacement: "ghêm" },
  { pattern: /\bEsports?\b/gi, replacement: "i xờ pót" },
  { pattern: /\bModels?\b/gi, replacement: "mô đen" },
  { pattern: /\bVibes?\b/gi, replacement: "vai" },
  { pattern: /\bChill\b/gi, replacement: "chiu" },
  { pattern: /\bFlex\b/gi, replacement: "phờ lếch" },
  { pattern: /\bDrama\b/gi, replacement: "đờ ra ma" },
  { pattern: /\bToxic\b/gi, replacement: "tóc xích" },
  { pattern: /\bHealing\b/gi, replacement: "hiu linh" },
  { pattern: /\bFocus\b/gi, replacement: "phô cát" },
  { pattern: /\bLevels?\b/gi, replacement: "le vồ" },
  { pattern: /\bOptions?\b/gi, replacement: "óp sần" },
  { pattern: /\bServices?\b/gi, replacement: "xơ vít" },
  { pattern: /\bSupport\b/gi, replacement: "xắp pót" },
  { pattern: /\bUsers?\b/gi, replacement: "iu dơ" },
  { pattern: /\bMembers?\b/gi, replacement: "mem bơ" },
  { pattern: /\bNetwork\b/gi, replacement: "nét guốc" },
  { pattern: /\bSolutions?\b/gi, replacement: "xơ lu sần" },
  { pattern: /\bValues?\b/gi, replacement: "va liu" },
  { pattern: /\bShock\b/gi, replacement: "sốc" },
  { pattern: /\bFull\b/gi, replacement: "phun" },
  { pattern: /\bFree\b/gi, replacement: "phờ ri" },
  { pattern: /\bPlus\b/gi, replacement: "pờ lát" },
  { pattern: /\bUltra\b/gi, replacement: "un tra" },
  { pattern: /\bSuper\b/gi, replacement: "xúp pơ" },
  { pattern: /\bPro\b/gi, replacement: "pờ rô" },
  { pattern: /\bMax\b/gi, replacement: "mắc" },
  { pattern: /\bMaster\b/gi, replacement: "mát tơ" },
  { pattern: /\bAuto\b/gi, replacement: "ao tô" },
  { pattern: /\bBank\b/g, replacement: "băng" },
];

const VIET_ACRONYM_LETTER_MAP: Record<string, string> = {
  A: "a",
  B: "bê",
  C: "xê",
  D: "đê",
  E: "e",
  F: "ép",
  G: "gờ",
  H: "hát",
  I: "i",
  J: "giây",
  K: "ca",
  L: "eo",
  M: "em",
  N: "en",
  O: "ô",
  P: "pê",
  Q: "quy",
  R: "a",
  S: "ét",
  T: "tê",
  U: "u",
  V: "vê",
  W: "đắp liu",
  X: "ích",
  Y: "y",
  Z: "dét",
};

/**
 * Strictly detects whether a plain ASCII word is unmistakably English/foreign
 * (never triggers on valid unaccented Vietnamese words!).
 */
function isUnmistakablyForeignToken(token: string): boolean {
  if (!/^[A-Za-z]{3,}$/.test(token)) return false;
  const lower = token.toLowerCase();

  // Letters that NEVER occur in native Vietnamese spelling
  if (/[fjwz]/.test(lower)) return true;

  // English-only consonant clusters & endings impossible in Vietnamese phonotactics
  if (
    /(?:sh|ck|wh|st|sp|sc|sk|sm|sn|sw|br|cr|dr|gr|pr|bl|cl|gl|pl|sl|str|spr|scr|tch|dge|tion|sion|ment|ness|able|ible|ship|ough|ight)/.test(
      lower
    )
  ) {
    return true;
  }

  // Double consonants (except rare loans, never native Vietnamese)
  if (/([bcdfghklmnprstvz])\1/.test(lower)) return true;

  // Native Vietnamese syllables can ONLY end in vowels or c/ch/m/n/ng/nh/p/t
  if (/[bdgklrsvx]$/.test(lower) && lower.length >= 4) return true;

  return false;
}

/**
 * Lightweight grapheme-to-phoneme fallback for any unlisted English word
 * so monolingual Vietnamese TTS reads it smoothly instead of robotically spelling or choking.
 */
function approximateEnglishToVietnamesePhonetics(word: string): string {
  let s = word.toLowerCase();

  // Common English suffixes & clusters first
  s = s
    .replace(/tion$/g, " sần")
    .replace(/sion$/g, " dần")
    .replace(/ment$/g, " mần")
    .replace(/ness$/g, " nết")
    .replace(/able$/g, " ây bồ")
    .replace(/ible$/g, " i bồ")
    .replace(/ing$/g, " inh")
    .replace(/igh/g, "ai")
    .replace(/eigh/g, "ây")
    .replace(/tch/g, "ch")
    .replace(/ck/g, "c")
    .replace(/ph/g, "ph")
    .replace(/sh/g, "s")
    .replace(/wh/g, "o")
    .replace(/qu/g, "qu")
    .replace(/oo/g, "u")
    .replace(/ee/g, "i")
    .replace(/ea/g, "i")
    .replace(/ou/g, "ao")
    .replace(/ow/g, "âu")
    .replace(/ai/g, "ây")
    .replace(/ay/g, "ây")
    .replace(/ey$/g, "ây")
    .replace(/er$/g, "ơ")
    .replace(/or$/g, "o")
    .replace(/ar/g, "a")
    .replace(/([a-z])e$/g, "$1")
    .replace(/f/g, "ph")
    .replace(/w/g, "o")
    .replace(/z/g, "d")
    .replace(/j/g, "gi")
    .replace(/x/g, "ích")
    .replace(/([bcdfghklmnprstvz])\1/g, "$1")
    // Break non-Vietnamese initial clusters gently
    .replace(/^st/g, "xờ t")
    .replace(/^sp/g, "xờ p")
    .replace(/^sc/g, "xờ c")
    .replace(/^sk/g, "xờ c")
    .replace(/^sm/g, "xờ m")
    .replace(/^sn/g, "xờ n")
    .replace(/^sl/g, "xờ l")
    .replace(/^br/g, "bờ r")
    .replace(/^cr/g, "cờ r")
    .replace(/^dr/g, "đờ r")
    .replace(/^gr/g, "gờ r")
    .replace(/^pr/g, "pờ r")
    .replace(/^bl/g, "bờ l")
    .replace(/^cl/g, "cờ l")
    .replace(/^gl/g, "gờ l")
    .replace(/^pl/g, "pờ l")
    // Soften non-Vietnamese final consonants
    .replace(/d$/g, "t")
    .replace(/b$/g, "p")
    .replace(/g$/g, "c")
    .replace(/v$/g, "p")
    .replace(/s$/g, "t")
    .replace(/l$/g, "ồ")
    .replace(/r$/g, "ơ");

  return s.replace(/\s+/g, " ").trim();
}

/**
 * Mode A: Normalization for Gemini 3.8 Flash Lite TTS (natively multilingual).
 * Preserves natural English words/phrases so Gemini pronounces them fluently with natural
 * bilingual code-switching, while fixing Vietnamese dates, currency symbols, and local banks/acronyms.
 */
export function normalizeTextForGeminiTts(rawText: string): string {
  let out = restoreVietnameseDiacritics(rawText.trim());
  if (!out) return "";

  for (const rule of SHARED_VIETNAMESE_CORE_RULES) {
    out = out.replace(rule.pattern, rule.replacement);
  }

  return out.replace(/\s+/g, " ").trim();
}

/**
 * Mode B: Normalization for monolingual Vietnamese TTS fallbacks
 * (Neural BV074/BV075, Google Translate `tl=vi`, browser Web Speech `vi-VN`).
 * Converts embedded English phrases, brands, acronyms, and unlisted English words into smooth
 * Vietnamese phonetic syllables so fallback audio never sounds robotic.
 */
export function normalizeVietnameseTtsText(rawText: string): string {
  let out = normalizeTextForGeminiTts(rawText);
  if (!out) return "";

  for (const rule of ENGLISH_TO_VIETNAMESE_PHONETIC_RULES) {
    out = out.replace(rule.pattern, rule.replacement);
  }

  // Fallback for any remaining unlisted ALL-CAPS acronyms (2-5 chars) or unmistakably English tokens
  out = out.replace(/(?<![A-Za-zÀ-ỹ])([A-Za-z]{2,20})(?![A-Za-zÀ-ỹ])/g, (match) => {
    // Unlisted short ALL-CAPS acronym (e.g. SEC, IMF, WTO, SOL, BNB)
    if (/^[A-Z]{2,5}$/.test(match)) {
      return match
        .split("")
        .map((ch) => VIET_ACRONYM_LETTER_MAP[ch] || ch)
        .join(" ");
    }

    if (isUnmistakablyForeignToken(match)) {
      return approximateEnglishToVietnamesePhonetics(match);
    }

    return match;
  });

  return out.replace(/\s+/g, " ").trim();
}
