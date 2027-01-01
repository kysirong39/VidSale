import type { BgmMood } from "../types";

export interface BgmHandle {
  stop: () => void;
}

const CHORD_TABLES: Record<Exclude<BgmMood, "none">, number[][]> = {
  // Warm upbeat major-7 pop progression (Fmaj7 - G6 - Em7 - Am7)
  upbeat: [
    [174.61, 220.0, 261.63, 329.63],
    [196.0, 246.94, 293.66, 329.63],
    [164.81, 196.0, 246.94, 293.66],
    [220.0, 261.63, 293.66, 392.0],
  ],
  // Crisp modern newsroom pulse (Dm - Bb/D - C/D - A7sus4)
  news: [
    [146.83, 220.0, 293.66],
    [146.83, 233.08, 293.66],
    [146.83, 261.63, 329.63],
    [146.83, 220.0, 329.63],
  ],
  // Mellow lo-fi chill progression (Cmaj7 - Am7 - Fmaj7 - G6)
  chill: [
    [130.81, 196.0, 246.94, 329.63],
    [110.0, 164.81, 196.0, 261.63],
    [174.61, 220.0, 261.63, 329.63],
    [196.0, 246.94, 293.66, 329.63],
  ],
};

function scheduleStepOnContext(
  ctx: BaseAudioContext,
  filter: BiquadFilterNode,
  mood: Exclude<BgmMood, "none">,
  chords: number[][],
  stepMs: number,
  stepIdx: number,
  t: number,
  activeNodes?: Set<AudioNode>
) {
  const barIdx = Math.floor(stepIdx / 8) % chords.length;
  const beatInBar = stepIdx % 8;
  const chord = chords[barIdx];

  // 1. Warm pad on downbeat of each bar
  if (beatInBar === 0) {
    const padDur = (stepMs * 8) / 1000;
    chord.forEach((freq, idx) => {
      const osc = ctx.createOscillator();
      const g = ctx.createGain();
      osc.type = mood === "news" ? "triangle" : "sine";
      osc.frequency.setValueAtTime(freq, t);

      const peak = idx === 0 ? 0.28 : 0.16;
      g.gain.setValueAtTime(0.0001, t);
      g.gain.linearRampToValueAtTime(peak, t + 0.18);
      g.gain.exponentialRampToValueAtTime(0.0001, t + padDur + 0.15);

      osc.connect(g);
      g.connect(filter);
      if (activeNodes) {
        activeNodes.add(osc);
        osc.onended = () => activeNodes.delete(osc);
      }
      osc.start(t);
      osc.stop(t + padDur + 0.2);
    });
  }

  // 2. Rhythmic pulse / arpeggio accent (stays soft under speech)
  if (mood === "news") {
    const pulseOsc = ctx.createOscillator();
    const pulseGain = ctx.createGain();
    pulseOsc.type = "triangle";
    const noteFreq = beatInBar % 2 === 0 ? chord[0] : chord[1] || chord[0] * 1.5;
    pulseOsc.frequency.setValueAtTime(noteFreq, t);

    const accent = beatInBar === 0 || beatInBar === 4 ? 0.24 : 0.12;
    pulseGain.gain.setValueAtTime(0.0001, t);
    pulseGain.gain.linearRampToValueAtTime(accent, t + 0.012);
    pulseGain.gain.exponentialRampToValueAtTime(0.0001, t + 0.14);

    pulseOsc.connect(pulseGain);
    pulseGain.connect(filter);
    if (activeNodes) {
      activeNodes.add(pulseOsc);
      pulseOsc.onended = () => activeNodes.delete(pulseOsc);
    }
    pulseOsc.start(t);
    pulseOsc.stop(t + 0.17);
  } else if (mood === "upbeat") {
    if (beatInBar === 0 || beatInBar === 2 || beatInBar === 4 || beatInBar === 6) {
      const pluck = ctx.createOscillator();
      const pg = ctx.createGain();
      pluck.type = "triangle";
      const freq = chord[(beatInBar / 2) % chord.length] * 2;
      pluck.frequency.setValueAtTime(freq, t);

      pg.gain.setValueAtTime(0.0001, t);
      pg.gain.linearRampToValueAtTime(0.14, t + 0.015);
      pg.gain.exponentialRampToValueAtTime(0.0001, t + 0.22);

      pluck.connect(pg);
      pg.connect(filter);
      if (activeNodes) {
        activeNodes.add(pluck);
        pluck.onended = () => activeNodes.delete(pluck);
      }
      pluck.start(t);
      pluck.stop(t + 0.25);
    }
  } else if (mood === "chill") {
    if (beatInBar === 4) {
      const bell = ctx.createOscillator();
      const bg = ctx.createGain();
      bell.type = "sine";
      const freq = chord[chord.length - 1] * 2;
      bell.frequency.setValueAtTime(freq, t);

      bg.gain.setValueAtTime(0.0001, t);
      bg.gain.linearRampToValueAtTime(0.11, t + 0.03);
      bg.gain.exponentialRampToValueAtTime(0.0001, t + 0.65);

      bell.connect(bg);
      bg.connect(filter);
      if (activeNodes) {
        activeNodes.add(bell);
        bell.onended = () => activeNodes.delete(bell);
      }
      bell.start(t);
      bell.stop(t + 0.7);
    }
  }
}

/**
 * Schedules procedural background music across the entire duration of an OfflineAudioContext
 * for fast offline MP4 audio rendering.
 */
export function scheduleOfflineProceduralBgm(
  offlineCtx: OfflineAudioContext,
  destNode: AudioNode,
  mood: BgmMood | undefined,
  totalDurationSec: number,
  masterLevel = 0.075
): void {
  if (!mood || mood === "none" || totalDurationSec <= 0) return;

  const bgmGain = offlineCtx.createGain();
  const filter = offlineCtx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = mood === "news" ? 1150 : mood === "upbeat" ? 1350 : 950;
  filter.Q.value = 0.7;

  bgmGain.gain.setValueAtTime(0.0001, 0);
  bgmGain.gain.linearRampToValueAtTime(masterLevel, Math.min(0.45, totalDurationSec * 0.1));
  if (totalDurationSec > 0.6) {
    bgmGain.gain.setValueAtTime(masterLevel, Math.max(0.5, totalDurationSec - 0.5));
    bgmGain.gain.linearRampToValueAtTime(0.0001, totalDurationSec);
  }

  filter.connect(bgmGain);
  bgmGain.connect(destNode);

  const chords = CHORD_TABLES[mood];
  const stepMs = mood === "news" ? 250 : mood === "upbeat" ? 310 : 520;
  const stepSec = stepMs / 1000;
  const totalSteps = Math.ceil(totalDurationSec / stepSec);

  for (let stepIdx = 0; stepIdx < totalSteps; stepIdx++) {
    const t = stepIdx * stepSec;
    if (t >= totalDurationSec) break;
    scheduleStepOnContext(offlineCtx, filter, mood, chords, stepMs, stepIdx, t);
  }
}

/**
 * Starts a soft, voiceover-friendly procedural WebAudio background music bed
 * routed directly into `destNode` (works both in live preview and MediaRecorder fallback
 * with zero external audio CORS or network errors).
 */
export function startProceduralBgm(
  audioCtx: AudioContext,
  destNode: AudioNode,
  mood: BgmMood | undefined,
  masterLevel = 0.08
): BgmHandle {
  if (!mood || mood === "none") {
    return { stop: () => {} };
  }

  let stopped = false;
  const activeNodes = new Set<AudioNode>();

  const bgmGain = audioCtx.createGain();
  const filter = audioCtx.createBiquadFilter();
  filter.type = "lowpass";
  filter.frequency.value = mood === "news" ? 1150 : mood === "upbeat" ? 1350 : 950;
  filter.Q.value = 0.7;

  const now0 = audioCtx.currentTime;
  bgmGain.gain.setValueAtTime(0.0001, now0);
  bgmGain.gain.linearRampToValueAtTime(masterLevel, now0 + 0.45);

  filter.connect(bgmGain);
  bgmGain.connect(destNode);

  const chords = CHORD_TABLES[mood];
  const stepMs = mood === "news" ? 250 : mood === "upbeat" ? 310 : 520;
  let stepIdx = 0;

  const scheduleStep = () => {
    if (stopped || audioCtx.state === "closed") return;
    const t = audioCtx.currentTime + 0.02;
    scheduleStepOnContext(audioCtx, filter, mood, chords, stepMs, stepIdx, t, activeNodes);
    stepIdx++;
  };

  scheduleStep();
  const intervalId = window.setInterval(scheduleStep, stepMs);

  return {
    stop: () => {
      if (stopped) return;
      stopped = true;
      window.clearInterval(intervalId);
      try {
        const now = audioCtx.currentTime;
        bgmGain.gain.cancelScheduledValues(now);
        bgmGain.gain.setValueAtTime(Math.max(0.0001, bgmGain.gain.value), now);
        bgmGain.gain.linearRampToValueAtTime(0.0001, now + 0.16);
      } catch {
        // ignore audio context closed
      }
      window.setTimeout(() => {
        activeNodes.forEach((node) => {
          try {
            if ("stop" in node && typeof (node as OscillatorNode).stop === "function") {
              (node as OscillatorNode).stop();
            }
          } catch {
            // already stopped
          }
        });
        activeNodes.clear();
        try {
          filter.disconnect();
          bgmGain.disconnect();
        } catch {
          // ignore
        }
      }, 200);
    },
  };
}
