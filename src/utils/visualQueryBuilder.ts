/**
 * Shared topic-locked visual query builder used by BOTH server.ts and clientApi.ts.
 *
 * Design principles:
 * 1. NEVER reduce a specific product/topic headline (e.g. "Tesla ra mắt robot hình người Optimus Gen 3")
 *    down to a bare parent-company query ("Tesla Việt Nam" -> returns unrelated cars!).
 * 2. Preserve full model names & proper nouns across the entire title (never chop off "Optimus Gen 3"
 *    by naively taking only the first 6 words).
 * 3. Pair secondary feature/action clauses from the headline (e.g. "đá bóng", "xoay bu-lông", "ghế sofa")
 *    with the core subject anchor so every scene gets distinct, 100% on-topic photos.
 * 4. Generate 14–16 clean, topic-locked queries so parallel image fetches reliably return 6 unique photos.
 */

const VIETNAMESE_BANKS_REGEX =
  /\b(?:Techcombank|Vietcombank|VietinBank|HDBank|VPBank|MBBank|MB\s*Bank|Agribank|Sacombank|BIDV|ACB|TPBank|LPBank|SHB|VIB|OCB|MSB|SeABank|Eximbank|Nam\s*A\s*Bank|Bac\s*A\s*Bank|PVcomBank|OCB|\bMB\b)\b/gi;

const LEADING_NEWS_FILLER_REGEX =
  /^(?:vì sao|tại sao|lần đầu tiên|bất ngờ|chấn động|nóng|tin nóng|tin nhanh|điểm tin|cận cảnh|chi tiết|chính thức|từ hôm nay|hôm nay|từ ngày|mới nhất|độc quyền|xôn xao|gây sốt|hé lộ|lộ diện|toàn cảnh)\s+/i;

const LEADING_DATE_REGEX = /^(?:ngày\s+)?\d{1,2}[/-]\d{1,2}(?:[/-]\d{2,4})?[\s,:-]*/i;

const GENERIC_LABEL_IGNORE_REGEX =
  /^(?:ảnh tiêu điểm|ảnh chính|bối cảnh|điểm nhấn|góc nhìn|ảnh minh họa|khung hình|bình luận|tổng kết|kết thúc|mở đầu|cảnh \d+|hook)/i;

const NEWS_NOISE_PHRASES_REGEX =
  /(?:^|\s)(?:ra mắt|công bố|giới thiệu|trình làng|tung ra|áp dụng|quy định mới về|liên quan trực tiếp đến|liên quan đến|khiến|gây|được|biết|có thể|mà không cần|không cần|người điều khiển|chính thức|bất ngờ|hàng loạt|ồ ạt)(?=\s|$|[.,:;!?])/gi;

const DOMAIN_SUBJECT_NOUNS_REGEX =
  /(?:robot hình người|robot|humanoid|xe điện|ô tô|xe máy|điện thoại|smartphone|laptop|máy tính bảng|đồng hồ thông minh|tai nghe|kính thực tế ảo|chip|bán dẫn|trí tuệ nhân tạo|\bAI\b|tài sản mã hóa|tiền mã hóa|crypto|bitcoin|blockchain|chứng khoán|cổ phiếu|vàng|bất động sản|ngân hàng con|ngân hàng|ứng dụng|phần mềm|tên lửa|vệ tinh|máy bay|năng lượng|điện mặt trời|camera|máy lọc không khí|máy hút bụi|nồi chiên|serum|kem chống nắng|son môi|váy|quần|áo|giày|túi xách)/gi;

function cleanFragment(text: string): string {
  return text
    .replace(/[?!.,;:()[\]"“”‘’/\\|—–]+/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Extracts a concise, high-precision topic anchor that keeps BOTH the brand/entity AND the
 * specific product/model/subject noun (e.g. "Tesla Optimus Gen 3 robot" instead of just "Tesla").
 */
function extractSubjectAnchors(rawTitle: string): {
  fullAnchor: string;
  shortAnchor: string;
  detailClauses: string[];
} {
  const normalized = rawTitle.replace(/\s+/g, " ").trim();

  // Split headline into primary clause (before : / — / – / |) and detail clauses after it
  const parts = normalized.split(/\s*[:|—–]\s*/);
  const primaryRaw = (parts[0] || normalized)
    .trim()
    .replace(LEADING_NEWS_FILLER_REGEX, "")
    .replace(LEADING_DATE_REGEX, "")
    .trim();
  const secondaryRaw = parts.slice(1).join(", ").trim();

  // Clean primary clause while keeping up to 10 words so model names ("Optimus Gen 3") are NEVER truncated
  const primaryClean = cleanFragment(primaryRaw.replace(NEWS_NOISE_PHRASES_REGEX, " "));
  const primaryWords = primaryClean.split(" ").filter(Boolean);
  const fullAnchor =
    primaryWords.slice(0, 10).join(" ") || cleanFragment(normalized).split(" ").slice(0, 9).join(" ");

  // Extract true uppercase proper-noun / alphanumeric / model tokens (Unicode \p{Lu} prevents matching lowercase accented Vietnamese!)
  const tokens = cleanFragment(primaryRaw).split(" ").filter(Boolean);
  const keyTokens: string[] = [];
  const seenTok = new Set<string>();
  const isTitleCaseHeadline =
    tokens.length >= 4 && tokens.filter((t) => /^\p{Lu}/u.test(t)).length >= Math.ceil(tokens.length * 0.7);

  for (let i = 0; i < tokens.length; i++) {
    const tok = tokens[i];
    const lower = tok.toLowerCase();
    const isProperOrModel = isTitleCaseHeadline
      ? /^[A-Z0-9][A-Za-z0-9-]{1,}$/.test(tok) && !/[À-ỹ]/i.test(tok)
      : /^\p{Lu}[\p{L}0-9-]{1,}$/u.test(tok) ||
        /^[A-Z0-9]{2,}$/.test(tok) ||
        /^\d+[A-Za-z]?$/.test(tok) ||
        /^(?:gen|pro|max|ultra|plus|mini|air|lite|neo|version|v\d+)$/i.test(tok);

    // Skip sentence-initial generic Vietnamese words or standalone tiny digits
    const isSentenceStartGeneric =
      (i === 0 &&
        /^(?:vì|tại|từ|khi|sau|trước|những|các|cách|điều|người|công|thị|giá|lần|bất|chính|việc|quy|một|hai|ba)$/i.test(
          lower
        )) ||
      (/^\d{1,2}$/.test(tok) && (i === 0 || !/^(?:gen|iPhone|series|s|v|m|pro|max|ultra|pixel|galaxy|model)$/i.test(tokens[i - 1] || "")));

    if (isProperOrModel && !isSentenceStartGeneric && !seenTok.has(lower)) {
      seenTok.add(lower);
      keyTokens.push(tok);
    }
  }

  // Always include the concrete domain subject noun (e.g. "robot", "tài sản mã hóa", "kính thực tế ảo")
  // so a brand like "Tesla" or "Apple" NEVER drifts to cars or phones when the topic is a robot/headset!
  const subjectMatches = normalized.match(DOMAIN_SUBJECT_NOUNS_REGEX) || [];
  const uniqueSubjects: string[] = [];
  for (const subj of subjectMatches) {
    const c = subj.trim().toLowerCase();
    if (!uniqueSubjects.includes(c)) uniqueSubjects.push(c);
  }

  const shortParts: string[] = [...keyTokens.slice(0, 5)];
  for (const subj of uniqueSubjects.slice(0, 2)) {
    const alreadyInShort = shortParts.join(" ").toLowerCase().includes(subj);
    if (!alreadyInShort) {
      shortParts.push(subj);
    }
  }

  // If shortAnchor has fewer than 2 meaningful words (or ONLY 1 bare brand word), fall back to fullAnchor
  const candidateShort = shortParts.join(" ").trim();
  const shortAnchor =
    !isTitleCaseHeadline && candidateShort.split(" ").filter(Boolean).length >= 2
      ? candidateShort
      : primaryWords.slice(0, 7).join(" ") || fullAnchor;

  // Extract distinct detail/action clauses (e.g. "đá bóng", "xoay bu lông", "ghế sofa")
  const detailClauses: string[] = [];
  if (secondaryRaw) {
    const rawPieces = secondaryRaw.split(/\s*[,;]\s*|\s+và\s+/i);
    for (const piece of rawPieces) {
      const cleaned = cleanFragment(
        piece
          .replace(/^(?:biết|có thể|giúp|với|cùng|từ|như|gồm|bao gồm)\s+/i, "")
          .replace(NEWS_NOISE_PHRASES_REGEX, " ")
      );
      const words = cleaned.split(" ").filter(Boolean);
      if (words.length >= 2 && words.length <= 6) {
        detailClauses.push(words.join(" "));
      } else if (words.length > 6) {
        detailClauses.push(words.slice(0, 5).join(" "));
      }
      if (detailClauses.length >= 5) break;
    }
  }

  return { fullAnchor, shortAnchor, detailClauses };
}

export function buildTopicLockedVisualQueries(
  rawQuery: string,
  isEditorial: boolean,
  extraLabels: string[] = [],
  seedOffset = 0
): string[] {
  const trimmedRaw = rawQuery.trim();
  if (!trimmedRaw) return [];

  const queries: string[] = [];
  const seen = new Set<string>();
  const pushQuery = (q: string) => {
    const cleaned = cleanFragment(q);
    if (!cleaned || cleaned.length < 3) return;
    const key = cleaned.toLowerCase();
    if (seen.has(key)) return;
    seen.add(key);
    queries.push(cleaned);
  };

  // 1. Multi-bank headline special case ONLY (e.g., "Techcombank, HDBank, VPBank, MB, Vietcombank")
  const isBankTopic =
    /(ngân hàng|bank|vietcombank|techcombank|hdbank|vpbank|vietinbank|bidv|agribank|sacombank|acb|tpbank|shb|vib|ocb|msb)/i.test(
      trimmedRaw
    );
  if (isBankTopic) {
    const bankMatches = trimmedRaw.match(VIETNAMESE_BANKS_REGEX) || [];
    const uniqueBanks = Array.from(new Set(bankMatches.map((b) => b.trim())));
    if (uniqueBanks.length >= 2) {
      for (const bank of uniqueBanks) {
        if (/^mb$/i.test(bank)) {
          pushQuery("MB Bank ngân hàng trụ sở");
        } else {
          pushQuery(`${bank} ngân hàng trụ sở`);
        }
      }
      pushQuery("ngân hàng Việt Nam trụ sở tài chính");
      pushQuery("giao dịch ngân hàng số Việt Nam");
    }
  }

  // 2. Topic-locked anchors (NEVER bare brand name alone!)
  const { fullAnchor, shortAnchor, detailClauses } = extractSubjectAnchors(trimmedRaw);
  const hasRobotTopic = /\b(robot|humanoid|optimus)\b/i.test(trimmedRaw);

  // Core full-subject queries first
  pushQuery(fullAnchor);
  if (shortAnchor.toLowerCase() !== fullAnchor.toLowerCase()) {
    pushQuery(shortAnchor);
  }

  // 3. Pair each concrete detail/action clause from the headline with the shortAnchor
  //    e.g. "Tesla Optimus Gen 3 đá bóng", "Tesla Optimus Gen 3 xoay bu lông", "Tesla Optimus Gen 3 ghế sofa"
  for (const clause of detailClauses) {
    pushQuery(`${shortAnchor} ${clause}`);
  }

  // 4. Pair meaningful Gemini scene labels WITH the subject anchor so generic labels never drift off-topic
  const anchorFirstToken = shortAnchor.split(" ")[0]?.toLowerCase() || "";
  for (const label of extraLabels) {
    const cleanedLabel = cleanFragment(label);
    if (
      cleanedLabel.length < 4 ||
      cleanedLabel.length > 55 ||
      GENERIC_LABEL_IGNORE_REGEX.test(cleanedLabel)
    ) {
      continue;
    }
    const alreadyAnchored =
      anchorFirstToken.length >= 3 && cleanedLabel.toLowerCase().includes(anchorFirstToken);
    pushQuery(alreadyAnchored ? cleanedLabel : `${shortAnchor} ${cleanedLabel}`);
  }

  // 5. Add clean, topic-locked visual angles (no generic off-topic fluff words!)
  const editorialAngles = hasRobotTopic
    ? [
        "humanoid robot",
        "robot demo",
        "autonomous robot",
        "factory",
        "AI robot",
        "cận cảnh",
        "thực tế",
        "video demo",
        "tech",
      ]
    : [
        "thực tế",
        "cận cảnh",
        "chi tiết",
        "toàn cảnh",
        "ảnh mới nhất",
        "photo",
        "event",
        "report",
        "news",
      ];

  const commercialAngles = [
    "ảnh thật",
    "cận cảnh",
    "review",
    "trên tay",
    "chi tiết",
    "chính hãng",
    "thực tế",
    "sử dụng",
    "unboxing",
    "product photo",
  ];

  const anglePool = isEditorial ? editorialAngles : commercialAngles;
  const baseForAngles = shortAnchor || fullAnchor;
  for (let i = 0; i < anglePool.length && queries.length < 16; i++) {
    const angle = anglePool[(i + seedOffset * 2) % anglePool.length];
    pushQuery(`${baseForAngles} ${angle}`);
  }

  // Also add fullAnchor + 2 angles as extra backup if still < 16
  if (queries.length < 16 && fullAnchor.toLowerCase() !== baseForAngles.toLowerCase()) {
    pushQuery(`${fullAnchor} thực tế`);
    pushQuery(`${fullAnchor} cận cảnh`);
  }

  return queries.slice(0, 16);
}
