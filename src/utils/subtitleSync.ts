export interface TimedWord {
  text: string;
  startRatio: number;
  endRatio: number;
}

export interface TimedSubtitleSegment {
  id: number;
  text: string;
  words: TimedWord[];
  startRatio: number;
  endRatio: number;
}

export interface ActiveSubtitleState {
  segment: TimedSubtitleSegment | null;
  segmentIndex: number;
  totalSegments: number;
  /** Number of words lit up (1..segment.words.length) inside the active single-line segment */
  litWordCount: number;
}

/**
 * Estimates realistic Vietnamese spoken duration weight for a word/token
 * (accounting for numbers/prices like "125.000đ", English brand terms, and punctuation pauses).
 */
function estimateWordSpeechWeight(word: string): { speakWeight: number; pauseWeight: number } {
  const trimmed = word.trim();
  if (!trimmed) return { speakWeight: 0.5, pauseWeight: 0 };

  let pauseWeight = 0;
  if (/[.!?…]["”’)]*$/.test(trimmed)) {
    pauseWeight = 2.1;
  } else if (/[,;:–—-]["”’)]*$/.test(trimmed)) {
    pauseWeight = 1.15;
  }

  const core = trimmed.replace(/^[^a-zA-Z0-9À-ỹ]+|[^a-zA-Z0-9À-ỹ]+$/g, "");
  if (!core) return { speakWeight: 0.5, pauseWeight };

  // Prices & large numbers take multiple Vietnamese syllables (e.g., "125.000đ" -> ~4.2 syllables)
  const digitCount = (core.match(/\d/g) || []).length;
  if (digitCount > 0) {
    const hasCurrency = /[đkK%]/.test(trimmed);
    const numWeight = Math.min(5.0, Math.max(1.2, digitCount * 0.65 + (hasCurrency ? 0.9 : 0)));
    return { speakWeight: numWeight, pauseWeight };
  }

  // Pure ASCII non-Vietnamese multi-syllable words (e.g. "GoodFit", "Armband", "Shopee", "TikTok")
  const isPureAscii = /^[a-zA-Z]+$/.test(core);
  if (isPureAscii && core.length >= 6) {
    const vowelGroups = (core.match(/[aeiouyAEIOUY]+/g) || []).length;
    const estSyllables = Math.min(4, Math.max(1.6, vowelGroups * 0.95));
    return { speakWeight: estSyllables, pauseWeight };
  }

  // Standard Vietnamese monosyllabic word (slight bump for longer consonant/diphthong clusters)
  const charBonus = Math.min(0.45, Math.max(0, (core.length - 3) * 0.08));
  return { speakWeight: 1.0 + charBonus, pauseWeight };
}

/**
 * Splits a Vietnamese script scene into crisp single-line subtitle segments
 * with speech-weighted [startRatio, endRatio] timing (0..1) that tracks natural voice cadence.
 */
export function buildTimedSubtitleSegments(
  dialogue: string,
  maxCharsPerLine = 32,
  maxWordsPerLine = 6
): TimedSubtitleSegment[] {
  const rawWords = dialogue.trim().split(/\s+/).filter(Boolean);
  if (rawWords.length === 0) return [];

  // 1. Group words into natural single-line chunks
  const rawGroups: string[][] = [];
  let current: string[] = [];
  let currentChars = 0;

  for (let i = 0; i < rawWords.length; i++) {
    const word = rawWords[i];
    const nextChars = current.length === 0 ? word.length : currentChars + 1 + word.length;
    const exceedsLimits =
      current.length > 0 && (nextChars > maxCharsPerLine || current.length >= maxWordsPerLine);

    if (exceedsLimits) {
      rawGroups.push(current);
      current = [word];
      currentChars = word.length;
    } else {
      current.push(word);
      currentChars = nextChars;
    }

    // Prefer breaking naturally right after sentence/clause punctuation when we already have a readable phrase
    const endsSentence = /[.!?…]["”’)]*$/.test(word);
    const endsClause = /[,;:–—]["”’)]*$/.test(word);
    if (
      (endsSentence && current.length >= 2) ||
      (endsClause && (current.length >= 3 || currentChars >= Math.floor(maxCharsPerLine * 0.55)))
    ) {
      rawGroups.push(current);
      current = [];
      currentChars = 0;
    }
  }
  if (current.length > 0) {
    rawGroups.push(current);
  }

  // Avoid ugly 1-word trailing orphan when we can cleanly rebalance with previous group
  if (rawGroups.length >= 2) {
    const last = rawGroups[rawGroups.length - 1];
    const prev = rawGroups[rawGroups.length - 2];
    if (last.length === 1 && prev.length >= 3) {
      const candidateJoined = [...prev, ...last].join(" ");
      if (candidateJoined.length <= maxCharsPerLine + 4 && prev.length + last.length <= maxWordsPerLine + 1) {
        prev.push(...last);
        rawGroups.pop();
      } else {
        // Borrow 1 word from prev so last segment has 2 balanced words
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
    segments.push({
      id: gi,
      text: group.map((g) => g.text).join(" "),
      words: timedWords,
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
  const leadPad = Math.min(0.06, durationSec * 0.03);
  const tailPad = Math.min(0.18, durationSec * 0.06);
  const activeSpan = Math.max(0.25, durationSec - leadPad - tailPad);
  return Math.max(0, Math.min(1, (currentTimeSec - leadPad) / activeSpan));
}

/**
 * Resolves the active single-line subtitle segment and active word highlight count for a given progress (0..1).
 */
export function getActiveSubtitleState(
  segments: TimedSubtitleSegment[],
  progress01: number,
  isPlaying: boolean
): ActiveSubtitleState {
  if (segments.length === 0) {
    return { segment: null, segmentIndex: 0, totalSegments: 0, litWordCount: 0 };
  }

  const p = Math.max(0, Math.min(1, progress01));

  // When paused right at the start, show Segment 1 cleanly on 1 line
  if (!isPlaying && p <= 0.005) {
    return {
      segment: segments[0],
      segmentIndex: 0,
      totalSegments: segments.length,
      litWordCount: segments[0].words.length,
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

  return {
    segment: seg,
    segmentIndex: segIdx,
    totalSegments: segments.length,
    litWordCount: Math.max(1, Math.min(seg.words.length, litWordCount)),
  };
}
