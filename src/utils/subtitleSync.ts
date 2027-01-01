export interface TimedWord {
  text: string;
  startRatio: number;
  endRatio: number;
}

export interface TimedSubtitleSegment {
  id: number;
  text: string;
  words: TimedWord[];
  /** Clean balanced 1-or-2 line indices (word indices per line) for crisp zero-truncation captions */
  lines: number[][];
  startRatio: number;
  endRatio: number;
}

export interface ActiveSubtitleState {
  segment: TimedSubtitleSegment | null;
  segmentIndex: number;
  totalSegments: number;
  /** Number of words lit up (1..segment.words.length) inside the active segment */
  litWordCount: number;
  /** 0-based index of the single word currently being spoken */
  activeWordIndex: number;
}

/**
 * Estimates realistic Vietnamese spoken duration weight for a word/token
 * (accounting for numbers/prices like "125.000đ", dates like "1/1", English brand terms, and punctuation pauses).
 */
function estimateWordSpeechWeight(word: string): { speakWeight: number; pauseWeight: number } {
  const trimmed = word.trim();
  if (!trimmed) return { speakWeight: 0.5, pauseWeight: 0 };

  let pauseWeight = 0;
  if (/[.!?…]["”’)]*$/.test(trimmed)) {
    pauseWeight = 2.0;
  } else if (/[,;:–—-]["”’)]*$/.test(trimmed)) {
    pauseWeight = 1.05;
  }

  const core = trimmed.replace(/^[^a-zA-Z0-9À-ỹ]+|[^a-zA-Z0-9À-ỹ]+$/g, "");
  if (!core) return { speakWeight: 0.5, pauseWeight };

  // Dates like 1/1 or 30/12 take ~3-4 Vietnamese syllables ("mùng một tháng một")
  if (/^\d{1,2}\/\d{1,2}(\/\d{2,4})?$/.test(core)) {
    return { speakWeight: 3.4, pauseWeight };
  }

  // Prices & large numbers take multiple Vietnamese syllables
  const digitCount = (core.match(/\d/g) || []).length;
  if (digitCount > 0) {
    const hasCurrency = /[đkK%]/.test(trimmed);
    const numWeight = Math.min(5.0, Math.max(1.2, digitCount * 0.65 + (hasCurrency ? 0.9 : 0)));
    return { speakWeight: numWeight, pauseWeight };
  }

  // Pure ASCII non-Vietnamese multi-syllable words (e.g. "Techcombank", "Blockchain", "Shopee")
  const isPureAscii = /^[a-zA-Z]+$/.test(core);
  if (isPureAscii && core.length >= 6) {
    const vowelGroups = (core.match(/[aeiouyAEIOUY]+/g) || []).length;
    const estSyllables = Math.min(4.2, Math.max(1.6, vowelGroups * 0.95));
    return { speakWeight: estSyllables, pauseWeight };
  }

  // Standard Vietnamese monosyllabic word
  const charBonus = Math.min(0.42, Math.max(0, (core.length - 3) * 0.075));
  return { speakWeight: 1.0 + charBonus, pauseWeight };
}

/**
 * Splits a segment's word indices into 1 or 2 visually balanced lines (never 3 lines, never orphan 1-word line 2).
 */
function splitWordIndicesIntoBalancedLines(
  words: string[],
  maxCharsPerLine: number
): number[][] {
  const fullText = words.join(" ");
  if (words.length <= 2 || fullText.length <= maxCharsPerLine) {
    return [words.map((_, i) => i)];
  }

  // Find the split point `k` (1..words.length-1) that minimizes line-length imbalance while keeping both lines readable
  let bestSplit = Math.ceil(words.length / 2);
  let bestScore = Number.POSITIVE_INFINITY;

  for (let k = 1; k < words.length; k++) {
    const l1 = words.slice(0, k).join(" ").length;
    const l2 = words.slice(k).join(" ").length;
    const overflowPenalty =
      Math.max(0, l1 - maxCharsPerLine) * 4 + Math.max(0, l2 - maxCharsPerLine) * 4;
    const orphanPenalty = k === 1 || words.length - k === 1 ? 10 : 0;
    const diff = Math.abs(l1 - l2);
    const score = diff + overflowPenalty + orphanPenalty;
    if (score < bestScore) {
      bestScore = score;
      bestSplit = k;
    }
  }

  const line1: number[] = [];
  const line2: number[] = [];
  for (let i = 0; i < words.length; i++) {
    if (i < bestSplit) line1.push(i);
    else line2.push(i);
  }
  return line2.length > 0 ? [line1, line2] : [line1];
}

/**
 * Splits a Vietnamese script scene into crisp 2-line broadcast/karaoke subtitle segments
 * with speech-weighted [startRatio, endRatio] timing (0..1) that tracks natural voice cadence.
 * `maxCharsPerSegment` is the total char budget across 2 balanced lines (e.g. 58 for portrait, 78 for landscape).
 */
export function buildTimedSubtitleSegments(
  dialogue: string,
  maxCharsPerSegment = 58,
  maxWordsPerSegment = 12
): TimedSubtitleSegment[] {
  const rawWords = dialogue.trim().split(/\s+/).filter(Boolean);
  if (rawWords.length === 0) return [];

  const maxCharsPerLine = Math.max(20, Math.ceil(maxCharsPerSegment * 0.54));

  // 1. Group words into natural readable 1-to-2-line broadcast phrases
  const rawGroups: string[][] = [];
  let current: string[] = [];
  let currentChars = 0;

  for (let i = 0; i < rawWords.length; i++) {
    const word = rawWords[i];
    const nextChars = current.length === 0 ? word.length : currentChars + 1 + word.length;
    const exceedsLimits =
      current.length > 0 &&
      (nextChars > maxCharsPerSegment || current.length >= maxWordsPerSegment);

    if (exceedsLimits) {
      rawGroups.push(current);
      current = [word];
      currentChars = word.length;
    } else {
      current.push(word);
      currentChars = nextChars;
    }

    // Prefer breaking cleanly right after sentence or clause punctuation once phrase feels full
    const endsSentence = /[.!?…]["”’)]*$/.test(word);
    const endsClause = /[,;:–—]["”’)]*$/.test(word);
    if (
      (endsSentence && current.length >= 3) ||
      (endsClause &&
        (current.length >= Math.max(5, Math.floor(maxWordsPerSegment * 0.55)) ||
          currentChars >= Math.floor(maxCharsPerSegment * 0.62)))
    ) {
      rawGroups.push(current);
      current = [];
      currentChars = 0;
    }
  }
  if (current.length > 0) {
    rawGroups.push(current);
  }

  // Rebalance tiny 1-2 word trailing fragments with previous group so captions never flicker
  if (rawGroups.length >= 2) {
    const last = rawGroups[rawGroups.length - 1];
    const prev = rawGroups[rawGroups.length - 2];
    if (last.length <= 2 && prev.length >= 4) {
      const candidateJoined = [...prev, ...last].join(" ");
      if (
        candidateJoined.length <= maxCharsPerSegment + 8 &&
        prev.length + last.length <= maxWordsPerSegment + 2
      ) {
        prev.push(...last);
        rawGroups.pop();
      } else if (last.length === 1) {
        const moved = prev.pop();
        if (moved) last.unshift(moved);
      }
    }
  }

  // 2. Compute speech-weighted cumulative timeline across all words
  const wordMeta = rawGroups.map((group) =>
    group.map((w) => ({
      text: w,
      ...estimateWordSpeechWeight(w),
    }))
  );

  let totalWeight = 0;
  for (const group of wordMeta) {
    for (const wm of group) {
      totalWeight += wm.speakWeight + wm.pauseWeight;
    }
  }
  if (totalWeight <= 0) totalWeight = 1;

  const segments: TimedSubtitleSegment[] = [];
  let cursor = 0;

  for (let gi = 0; gi < wordMeta.length; gi++) {
    const group = wordMeta[gi];
    const segStart = cursor / totalWeight;
    const timedWords: TimedWord[] = [];

    for (const wm of group) {
      const wStart = cursor / totalWeight;
      const wSpeakEnd = (cursor + wm.speakWeight) / totalWeight;
      timedWords.push({
        text: wm.text,
        startRatio: wStart,
        endRatio: wSpeakEnd,
      });
      cursor += wm.speakWeight + wm.pauseWeight;
    }

    const segEnd = gi === wordMeta.length - 1 ? 1 : cursor / totalWeight;
    const wordTexts = group.map((g) => g.text);
    segments.push({
      id: gi,
      text: wordTexts.join(" "),
      words: timedWords,
      lines: splitWordIndicesIntoBalancedLines(wordTexts, maxCharsPerLine),
      startRatio: segStart,
      endRatio: segEnd,
    });
  }

  return segments;
}

/**
 * Maps raw audio time (currentTime / duration) to tight speech-active progress (0..1),
 * compensating for small leading/trailing TTS silence padding.
 */
export function computeSyncedSpeechProgress(currentTimeSec: number, durationSec: number): number {
  if (!Number.isFinite(durationSec) || durationSec <= 0) return 0;
  const leadPad = Math.min(0.05, durationSec * 0.025);
  const tailPad = Math.min(0.15, durationSec * 0.05);
  const activeSpan = Math.max(0.25, durationSec - leadPad - tailPad);
  return Math.max(0, Math.min(1, (currentTimeSec - leadPad) / activeSpan));
}

/**
 * Resolves the active 2-line subtitle segment and exact word highlight index for a given progress (0..1).
 */
export function getActiveSubtitleState(
  segments: TimedSubtitleSegment[],
  progress01: number,
  isPlaying: boolean
): ActiveSubtitleState {
  if (segments.length === 0) {
    return {
      segment: null,
      segmentIndex: 0,
      totalSegments: 0,
      litWordCount: 0,
      activeWordIndex: 0,
    };
  }

  const p = Math.max(0, Math.min(1, progress01));

  // When paused right at the start, show Segment 1 clearly so the user immediately sees the opening script line
  if (!isPlaying && p <= 0.005) {
    return {
      segment: segments[0],
      segmentIndex: 0,
      totalSegments: segments.length,
      litWordCount: segments[0].words.length,
      activeWordIndex: 0,
    };
  }

  let segIdx = segments.length - 1;
  for (let i = 0; i < segments.length; i++) {
    if (p < segments[i].endRatio || i === segments.length - 1) {
      segIdx = i;
      break;
    }
  }

  const seg = segments[segIdx];
  let litWordCount = 1;
  for (let wi = 0; wi < seg.words.length; wi++) {
    if (p >= seg.words[wi].startRatio) {
      litWordCount = wi + 1;
    }
  }

  const clampedLit = Math.max(1, Math.min(seg.words.length, litWordCount));
  return {
    segment: seg,
    segmentIndex: segIdx,
    totalSegments: segments.length,
    litWordCount: clampedLit,
    activeWordIndex: clampedLit - 1,
  };
}
